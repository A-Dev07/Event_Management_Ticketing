/**
 * Process entry point.
 *
 * Kept separate from app.js so tests can import the Express app without
 * binding a port or opening a database connection.
 */
import app from './app.js';
import { env, logIntegrationStatus } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { startExpirySweeper, releaseExpiredBookings } from './services/seat.service.js';

await connectDB();

/*
 * Reclaim seats from abandoned checkouts.
 *
 * Runs once at boot — a crash or redeploy can leave holds stranded past their
 * expiry with no sweeper running — and then on an interval.
 */
await releaseExpiredBookings().catch((err) =>
  console.error('Initial expiry sweep failed:', err.message),
);
startExpirySweeper();

const server = app.listen(env.PORT, () => {
  console.log(`\n  EventHub API`);
  console.log(`   environment   ${env.NODE_ENV}`);
  console.log(`   listening     http://localhost:${env.PORT}`);
  console.log(`   health        http://localhost:${env.PORT}/api/health`);
  console.log(`   cors origins  ${env.allowedOrigins.join(', ')}`);
  logIntegrationStatus();
  console.log('');
});

/**
 * Graceful shutdown.
 *
 * Render sends SIGTERM before replacing a container. Without this the process
 * is killed mid-request and in-flight bookings can be left half-written.
 */
async function shutdown(signal) {
  console.log(`\n${signal} received — shutting down`);
  server.close(async () => {
    await disconnectDB();
    console.log('   closed cleanly');
    process.exit(0);
  });

  // Don't hang forever if a connection refuses to drain.
  setTimeout(() => {
    console.error('   forced exit after 10s');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('✖ Unhandled promise rejection:', reason);
  shutdown('unhandledRejection');
});

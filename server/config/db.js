import mongoose from 'mongoose';
import { env } from './env.js';

/**
 * Connect to MongoDB.
 *
 * Mongoose buffers queries by default, which means a bad connection string
 * surfaces as requests that hang for 30s rather than an error at boot. We
 * disable buffering and fail fast instead.
 */
export async function connectDB() {
  mongoose.set('strictQuery', true);
  mongoose.set('bufferCommands', false);

  mongoose.connection.on('connected', () => {
    console.log(`   mongodb       connected → ${redact(env.MONGO_URI)}`);
  });

  mongoose.connection.on('error', (err) => {
    console.error('   mongodb       error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('   mongodb       disconnected');
  });

  try {
    await mongoose.connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 10_000,
      socketTimeoutMS: 45_000,
      maxPoolSize: 10,
    });
  } catch (err) {
    console.error(
      `\n✖ Could not connect to MongoDB.\n  ${err.message}\n\n` +
        `  Local?  docker compose up -d mongo\n` +
        `  Atlas?  check the password is URL-encoded and your IP is allowlisted\n`,
    );
    process.exit(1);
  }
}

export async function disconnectDB() {
  await mongoose.connection.close();
}

/** Strips credentials so a connection string is safe to print. */
function redact(uri) {
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
}

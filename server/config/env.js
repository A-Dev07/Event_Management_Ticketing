/**
 * Environment loading and validation.
 *
 * Every env var is read here and nowhere else — the rest of the codebase
 * imports `env` rather than touching process.env. That keeps the full list of
 * required configuration visible in one file, and lets us fail loudly at boot
 * instead of discovering a missing secret when a user tries to check out.
 */
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().default('http://localhost:5173'),

  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 chars'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 chars'),
  JWT_ACCESS_EXPIRES: z.string().default('15m'),
  JWT_REFRESH_EXPIRES: z.string().default('7d'),
  TICKET_SECRET: z.string().min(32, 'TICKET_SECRET must be at least 32 chars'),

  // Optional integrations — blank means "run in stub mode"
  STRIPE_SECRET_KEY: z.string().default(''),
  STRIPE_PUBLISHABLE_KEY: z.string().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().default(''),
  CURRENCY: z.string().default('inr'),

  CLOUDINARY_CLOUD_NAME: z.string().default(''),
  CLOUDINARY_API_KEY: z.string().default(''),
  CLOUDINARY_API_SECRET: z.string().default(''),

  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  MAIL_FROM: z.string().default('EventHub <no-reply@eventhub.test>'),

  MAX_FILE_SIZE_MB: z.coerce.number().positive().default(5),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  • ${i.path.join('.')}: ${i.message}`)
    .join('\n');
  console.error(
    `\n✖ Invalid environment configuration:\n${issues}\n\n` +
      `  Did you copy the template?   cp server/.env.example server/.env\n` +
      `  Generate secrets with:       openssl rand -base64 48\n`,
  );
  process.exit(1);
}

const raw = parsed.data;

/**
 * Reject the placeholder secrets from .env.example. Without this check a team
 * can deploy with the committed placeholder as their signing key, which means
 * anyone reading the repo can mint valid admin tokens.
 */
const PLACEHOLDER = /^replace-me/i;
const secrets = { JWT_ACCESS_SECRET: raw.JWT_ACCESS_SECRET, JWT_REFRESH_SECRET: raw.JWT_REFRESH_SECRET, TICKET_SECRET: raw.TICKET_SECRET };

for (const [name, value] of Object.entries(secrets)) {
  if (PLACEHOLDER.test(value)) {
    console.error(
      `\n✖ ${name} is still the placeholder from .env.example.\n` +
        `  Generate a real one:  openssl rand -base64 48\n`,
    );
    process.exit(1);
  }
}

if (raw.JWT_ACCESS_SECRET === raw.JWT_REFRESH_SECRET) {
  console.error(
    '\n✖ JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different.\n' +
      '  Sharing them lets an access token be replayed as a refresh token.\n',
  );
  process.exit(1);
}

const isProd = raw.NODE_ENV === 'production';

export const env = {
  ...raw,
  isProd,
  isDev: raw.NODE_ENV === 'development',

  /** Origins allowed by CORS. Supports a comma-separated CLIENT_URL. */
  allowedOrigins: raw.CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean),

  /** Integrations degrade to stub mode when unconfigured, so the app still boots. */
  stripeEnabled: Boolean(raw.STRIPE_SECRET_KEY),
  cloudinaryEnabled: Boolean(raw.CLOUDINARY_CLOUD_NAME && raw.CLOUDINARY_API_KEY && raw.CLOUDINARY_API_SECRET),
  mailEnabled: Boolean(raw.SMTP_HOST && raw.SMTP_USER && raw.SMTP_PASS),

  /**
   * Refresh-cookie options.
   *
   * In production the frontend (Vercel) and API (Render) are different sites,
   * so the cookie must be SameSite=None; Secure or the browser silently drops
   * it and every session dies on refresh. Locally both are localhost, where
   * SameSite=None would require HTTPS — hence Lax in dev.
   */
  cookie: {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7d — keep in sync with JWT_REFRESH_EXPIRES
  },
};

/** Prints which optional integrations are live. Called once at boot. */
export function logIntegrationStatus() {
  const status = (on) => (on ? '\x1b[32mlive\x1b[0m' : '\x1b[33mstub\x1b[0m');
  console.log(
    `   integrations  stripe:${status(env.stripeEnabled)}  ` +
      `cloudinary:${status(env.cloudinaryEnabled)}  mail:${status(env.mailEnabled)}`,
  );
}

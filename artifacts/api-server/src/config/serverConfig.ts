/**
 * serverConfig.ts  (backend/config)
 * ───────────────────────────────────
 * Central configuration for the RespiraLoop API server.
 *
 * WHERE TO EDIT
 *   • Database settings   → DATABASE_URL env var (set in Replit Secrets)
 *   • CORS origins        → SERVER_CONFIG.cors.origins
 *   • Rate limiting       → SERVER_CONFIG.rateLimit
 *   • Session validation  → SERVER_CONFIG.session
 */

export const SERVER_CONFIG = {

  // ── Server ──────────────────────────────────────────────────────────────────
  port: Number(process.env.PORT ?? 3001),
  nodeEnv: process.env.NODE_ENV ?? 'development',

  // ── CORS ────────────────────────────────────────────────────────────────────
  cors: {
    /** Allow all origins in development; restrict in production via env var. */
    origins: process.env.ALLOWED_ORIGINS?.split(',') ?? ['*'],
    credentials: false,
  },

  // ── Session validation ───────────────────────────────────────────────────────
  session: {
    /** Minimum session duration (seconds) accepted — rejects accidental 0-s sessions. */
    minDurationSeconds: 1,
    /** Maximum session duration (seconds) stored — caps unrealistic values. */
    maxDurationSeconds: 7200, // 2 hours
    /** Accepted breathing mode names — must match frontend's CreateSessionMode enum. */
    validModes: [
      'focus', 'sleep', 'yoga', 'panic',
      'hrv', 'driverAlert', 'singing', 'swimming',
    ] as const,
  },

  // ── Database ─────────────────────────────────────────────────────────────────
  db: {
    /** Connection string from environment. Never hard-code credentials here. */
    url: process.env.DATABASE_URL,
    /** Max simultaneous connections in the pool. */
    poolMax: 10,
    /** Idle timeout before a connection is released (ms). */
    idleTimeoutMs: 30_000,
  },

  // ── Logging ──────────────────────────────────────────────────────────────────
  log: {
    /** pino log level: 'trace'|'debug'|'info'|'warn'|'error'|'fatal' */
    level: process.env.LOG_LEVEL ?? 'info',
  },

} as const;

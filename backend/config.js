/**
 * Application Configuration
 * In production, load these from environment variables (.env file).
 * Never hardcode secrets in real deployments.
 */

module.exports = {
  PORT: process.env.PORT || 3000,

  // Access Token: short-lived (15 minutes)
  ACCESS_TOKEN_SECRET:
    process.env.ACCESS_TOKEN_SECRET || 'access_secret_key_please_change_in_prod_2024!',
  ACCESS_TOKEN_EXPIRY: '15m',

  // Refresh Token: longer-lived (7 days)
  REFRESH_TOKEN_SECRET:
    process.env.REFRESH_TOKEN_SECRET || 'refresh_secret_key_please_change_in_prod_2024!',
  REFRESH_TOKEN_EXPIRY: '7d',

  // bcrypt salt rounds (higher = slower but more secure)
  BCRYPT_SALT_ROUNDS: 12,

  // CORS: set to your frontend origin in production
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
};

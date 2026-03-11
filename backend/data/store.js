/**
 * In-Memory Data Store
 * Acts as the application's database during runtime.
 * Data resets on server restart (no external DB required).
 */

const store = {
  users: [],          // { id, username, email, passwordHash, createdAt }
  tasks: [],          // { id, userId, title, description, status, priority, dueDate, createdAt, updatedAt }
  refreshTokens: new Set(), // Active refresh tokens (invalidated on logout)
};

module.exports = store;

/**
 * JWT Authentication Middleware
 * Protects all /api/tasks routes.
 * Validates Bearer token from Authorization header.
 */

const jwt = require('jsonwebtoken');
const { ACCESS_TOKEN_SECRET } = require('../config');

const authenticate = (req, res, next) => {
  const authHeader = req.headers['authorization'];

  // Header must exist and follow "Bearer <token>" format
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No token provided.',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET);
    req.user = decoded; // Attach { id, username, email } to request
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired. Please refresh your session.',
        code: 'TOKEN_EXPIRED',
      });
    }
    return res.status(403).json({
      success: false,
      message: 'Invalid token.',
    });
  }
};

module.exports = authenticate;

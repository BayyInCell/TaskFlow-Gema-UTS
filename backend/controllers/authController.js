/**
 * Auth Controller
 * Handles: Register, Login, Refresh Token, Logout
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const store = require('../data/store');
const {
  ACCESS_TOKEN_SECRET,
  ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN_SECRET,
  REFRESH_TOKEN_EXPIRY,
  BCRYPT_SALT_ROUNDS,
} = require('../config');

// ─── Helpers ─────────────────────────────────────────────────────────────────

const generateAccessToken = (user) =>
  jwt.sign(
    { id: user.id, username: user.username, email: user.email },
    ACCESS_TOKEN_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  );

const generateRefreshToken = (user) =>
  jwt.sign(
    { id: user.id },
    REFRESH_TOKEN_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRY }
  );

const sanitizeUser = (user) => ({
  id: user.id,
  username: user.username,
  email: user.email,
  createdAt: user.createdAt,
});

// ─── Input Validators ─────────────────────────────────────────────────────────

const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const validatePassword = (password) =>
  typeof password === 'string' && password.length >= 6;

// ─── Handlers ────────────────────────────────────────────────────────────────

/**
 * POST /api/auth/register
 */
const register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // ── Validation
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'All fields (username, email, password) are required.',
      });
    }

    const trimmedUsername = String(username).trim();
    const trimmedEmail = String(email).trim().toLowerCase();

    if (trimmedUsername.length < 3 || trimmedUsername.length > 30) {
      return res.status(400).json({
        success: false,
        message: 'Username must be between 3 and 30 characters.',
      });
    }

    if (!validateEmail(trimmedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    if (!validatePassword(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    // ── Uniqueness check
    const emailExists = store.users.find((u) => u.email === trimmedEmail);
    if (emailExists) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const usernameExists = store.users.find(
      (u) => u.username.toLowerCase() === trimmedUsername.toLowerCase()
    );
    if (usernameExists) {
      return res.status(409).json({
        success: false,
        message: 'This username is already taken.',
      });
    }

    // ── Create user
    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const newUser = {
      id: uuidv4(),
      username: trimmedUsername,
      email: trimmedEmail,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);

    // ── Issue tokens
    const accessToken = generateAccessToken(newUser);
    const refreshToken = generateRefreshToken(newUser);
    store.refreshTokens.add(refreshToken);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      user: sanitizeUser(newUser),
      accessToken,
      refreshToken,
    });
  } catch (error) {
    console.error('[authController.register]', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error. Please try again.',
    });
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const trimmedEmail = String(email).trim().toLowerCase();

    // ── Find user
    const user = store.users.find((u) => u.email === trimmedEmail);
    if (!user) {
      // Generic message to prevent user enumeration
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // ── Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // ── Issue tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    store.refreshTokens.add(refreshToken);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user: sanitizeUser(user),
      accessToken,
      refreshToken,
    });
  } catch (error) {
    console.error('[authController.login]', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error. Please try again.',
    });
  }
};

/**
 * POST /api/auth/refresh
 * Issues a new access token using a valid refresh token.
 */
const refresh = (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token is required.',
      });
    }

    // ── Check if token is in active set (not logged out)
    if (!store.refreshTokens.has(refreshToken)) {
      return res.status(403).json({
        success: false,
        message: 'Refresh token is invalid or has been revoked.',
      });
    }

    // ── Verify token signature and expiry
    jwt.verify(refreshToken, REFRESH_TOKEN_SECRET, (err, decoded) => {
      if (err) {
        store.refreshTokens.delete(refreshToken); // Clean up expired token
        return res.status(403).json({
          success: false,
          message: 'Refresh token has expired. Please log in again.',
        });
      }

      // ── Find user to embed fresh data
      const user = store.users.find((u) => u.id === decoded.id);
      if (!user) {
        return res.status(403).json({
          success: false,
          message: 'User not found.',
        });
      }

      const newAccessToken = generateAccessToken(user);

      return res.status(200).json({
        success: true,
        accessToken: newAccessToken,
      });
    });
  } catch (error) {
    console.error('[authController.refresh]', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.',
    });
  }
};

/**
 * POST /api/auth/logout
 * Revokes the refresh token (invalidates the session).
 */
const logout = (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      store.refreshTokens.delete(refreshToken);
    }

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    console.error('[authController.logout]', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error.',
    });
  }
};

module.exports = { register, login, refresh, logout };

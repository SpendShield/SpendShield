import express from 'express';
import db from '../config/db.js';
import { hashPassword, comparePassword, signToken } from '../utils/authUtils.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

// -------------------------------------------------------------
// POST /api/auth/register
// -------------------------------------------------------------
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Name is required' });
    }
    if (!email || !email.trim()) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check if user already exists
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Insert user
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash)
      VALUES (@name, @email, @password_hash)
    `);

    const result = insertUser.run({
      name: name.trim(),
      email: cleanEmail,
      password_hash: passwordHash,
    });

    const userId = Number(result.lastInsertRowid);

    // Initialize per-user notification settings
    db.prepare(`
      INSERT INTO notification_settings (user_id, email, whatsapp_number, enable_price_hike, enable_7day)
      VALUES (@user_id, @email, '', 1, 1)
    `).run({
      user_id: userId,
      email: cleanEmail,
    });

    const user = {
      id: userId,
      name: name.trim(),
      email: cleanEmail,
    };

    const token = signToken(user);

    res.status(201).json({
      token,
      user,
      message: 'Account created successfully',
    });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

// -------------------------------------------------------------
// POST /api/auth/login
// -------------------------------------------------------------
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const cleanEmail = email.trim().toLowerCase();

    const user = db.prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?').get(cleanEmail);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isValid = await comparePassword(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userData = {
      id: user.id,
      name: user.name,
      email: user.email,
    };

    const token = signToken(userData);

    res.json({
      token,
      user: userData,
      message: 'Logged in successfully',
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ error: err.message || 'Login failed' });
  }
});

// -------------------------------------------------------------
// GET /api/auth/me
// -------------------------------------------------------------
router.get('/me', authMiddleware, (req, res) => {
  res.json({
    user: req.user,
  });
});

export default router;

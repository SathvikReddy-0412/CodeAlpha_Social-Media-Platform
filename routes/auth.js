const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { dbAsync } = require('../db/database');
const { authenticateToken, JWT_SECRET } = require('../middleware/authMiddleware');

const router = express.Router();

// Register new user
router.post('/register', async (req, res) => {
  const { username, email, password, name } = req.body;

  if (!username || !email || !password || !name) {
    return res.status(400).json({ error: 'All fields (username, email, password, name) are required.' });
  }

  try {
    const existingUser = await dbAsync.get(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username.trim().toLowerCase(), email.trim().toLowerCase()]
    );

    if (existingUser) {
      return res.status(400).json({ error: 'Username or Email is already registered.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=7c3aed&color=fff&bold=true`;
    const cover = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80';

    const result = await dbAsync.run(
      `INSERT INTO users (username, email, password, name, avatar, cover, bio, location, website) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [username.trim().toLowerCase(), email.trim().toLowerCase(), hashedPassword, name.trim(), avatar, cover, 'Hello! I am new on Pulse Social 🚀', 'Earth', '']
    );

    const newUser = await dbAsync.get(
      'SELECT id, username, email, name, avatar, cover, bio, location, website, created_at FROM users WHERE id = ?',
      [result.id]
    );

    const token = jwt.sign({ id: newUser.id, username: newUser.username }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      message: 'User registered successfully!',
      token,
      user: newUser
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Server error registering user' });
  }
});

// Login user
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username/Email and password are required.' });
  }

  try {
    const user = await dbAsync.get(
      'SELECT * FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?',
      [username.trim().toLowerCase(), username.trim().toLowerCase()]
    );

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const { password: _, ...userWithoutPassword } = user;
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      message: 'Login successful!',
      token,
      user: userWithoutPassword
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error logging in' });
  }
});

// Get current user profile from token
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await dbAsync.get(
      'SELECT id, username, email, name, avatar, cover, bio, location, website, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ error: 'Server error fetching user profile' });
  }
});

// Get all demo accounts for instant user switcher
router.get('/accounts', async (req, res) => {
  try {
    const users = await dbAsync.all(
      'SELECT id, username, email, name, avatar, bio FROM users ORDER BY id ASC'
    );
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching demo accounts' });
  }
});

module.exports = router;

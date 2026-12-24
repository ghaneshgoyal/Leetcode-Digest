import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { pool } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = express.Router();

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  leetcode_username: user.leetcode_username,
  github_repo: user.github_repo,
  sync_token: user.sync_token,
  created_at: user.created_at,
});

function newToken() {
  return crypto.randomBytes(32).toString('hex');
}

router.post('/register', async (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';

  if (!name || !email || password.length < 6) {
    return res.status(400).json({ error: 'Name, email and a password of at least 6 characters are required' });
  }

  const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length) return res.status(409).json({ error: 'That email is already registered' });

  const hash = await bcrypt.hash(password, 10);
  const [result] = await pool.query(
    'INSERT INTO users (name, email, password_hash, sync_token) VALUES (?, ?, ?, ?)',
    [name, email, hash, newToken()],
  );

  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
  res.status(201).json({ token: signToken(result.insertId), user: publicUser(rows[0]) });
});

router.post('/login', async (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';

  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }

  res.json({ token: signToken(user.id), user: publicUser(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  res.json(publicUser(rows[0]));
});

router.put('/settings', requireAuth, async (req, res) => {
  const { leetcode_username, github_repo, regenerate_token } = req.body;
  const updates = [];
  const values = [];

  if (leetcode_username !== undefined) {
    updates.push('leetcode_username = ?');
    values.push(String(leetcode_username).trim() || null);
  }
  if (github_repo !== undefined) {
    updates.push('github_repo = ?');
    values.push(String(github_repo).trim() || null);
  }
  if (regenerate_token) {
    updates.push('sync_token = ?');
    values.push(newToken());
  }

  if (!updates.length) return res.status(400).json({ error: 'Nothing to update' });

  values.push(req.user.id);
  await pool.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);

  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json(publicUser(rows[0]));
});

export default router;

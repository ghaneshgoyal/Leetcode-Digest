import { pool } from '../db.js';

export async function requireSyncToken(req, res, next) {
  const token = req.headers['x-sync-token'];
  if (!token) return res.status(401).json({ error: 'Missing X-Sync-Token header' });

  try {
    const [users] = await pool.query('SELECT id FROM users WHERE sync_token = ?', [token]);
    if (!users[0]) return res.status(401).json({ error: 'Unknown sync token' });
    req.user = { id: users[0].id };
    next();
  } catch (error) {
    next(error);
  }
}

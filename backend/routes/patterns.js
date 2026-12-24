import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.id, p.name, p.description, COUNT(DISTINCT q.id) AS question_count
     FROM patterns p
     LEFT JOIN question_patterns qp ON qp.pattern_id = p.id
     LEFT JOIN questions q ON q.id = qp.question_id AND q.user_id = ?
     GROUP BY p.id
     ORDER BY question_count DESC, p.name ASC`,
    [req.user.id],
  );
  res.json(rows);
});

export default router;

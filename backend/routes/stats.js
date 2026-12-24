import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

function computeStreak(days) {
  if (!days.length) return 0;
  const seen = new Set(days);
  const today = new Date();
  const key = (date) => date.toISOString().slice(0, 10);

  let cursor = new Date(today);
  if (!seen.has(key(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!seen.has(key(cursor))) return 0;
  }

  let streak = 0;
  while (seen.has(key(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

router.get('/', async (req, res) => {
  const userId = req.user.id;

  const [[totals]] = await pool.query(
    `SELECT
       COUNT(*) AS totalSolved,
       SUM(difficulty = 'Easy') AS easy,
       SUM(difficulty = 'Medium') AS medium,
       SUM(difficulty = 'Hard') AS hard,
       SUM(next_review_date <= CURDATE()) AS dueToday
     FROM questions WHERE user_id = ?`,
    [userId],
  );

  const [activeDays] = await pool.query(
    `SELECT DISTINCT d FROM (
       SELECT DATE(reviewed_at) AS d FROM revision_logs WHERE user_id = ?
       UNION
       SELECT DATE(solved_at) AS d FROM questions WHERE user_id = ?
     ) AS activity ORDER BY d DESC LIMIT 400`,
    [userId, userId],
  );

  const weekQuery = `SELECT p.name AS pattern, COUNT(DISTINCT q.id) AS count
     FROM patterns p
     JOIN question_patterns qp ON qp.pattern_id = p.id
     JOIN questions q ON q.id = qp.question_id AND q.user_id = ?
     WHERE q.solved_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
     GROUP BY p.id
     ORDER BY count DESC
     LIMIT 8`;

  let [weekly] = await pool.query(weekQuery, [userId]);
  if (!weekly.length) {
    [weekly] = await pool.query(
      `SELECT p.name AS pattern, COUNT(DISTINCT q.id) AS count
       FROM patterns p
       JOIN question_patterns qp ON qp.pattern_id = p.id
       JOIN questions q ON q.id = qp.question_id AND q.user_id = ?
       GROUP BY p.id
       ORDER BY count DESC
       LIMIT 8`,
      [userId],
    );
  }

  res.json({
    totalSolved: Number(totals.totalSolved) || 0,
    byDifficulty: {
      Easy: Number(totals.easy) || 0,
      Medium: Number(totals.medium) || 0,
      Hard: Number(totals.hard) || 0,
    },
    dueToday: Number(totals.dueToday) || 0,
    streak: computeStreak(activeDays.map((row) => (row.d instanceof Date ? row.d.toISOString().slice(0, 10) : String(row.d).slice(0, 10)))),
    weeklyByPattern: weekly.map((row) => ({ pattern: row.pattern, count: Number(row.count) })),
  });
});

export default router;

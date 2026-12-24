import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { generateDigest, aiEnabled } from '../services/geminiService.js';
import {
  dueDateFrom,
  getQuestionPatterns,
  nextIntervalDays,
  parseList,
  setQuestionPatterns,
  toJson,
} from '../services/questionService.js';

const router = express.Router();
router.use(requireAuth);

function shapeQuestion(row) {
  return {
    ...row,
    approach_steps: parseList(row.approach_steps),
    common_mistakes: parseList(row.common_mistakes),
    patterns: row.pattern_names ? row.pattern_names.split('||').filter(Boolean) : [],
    pattern_names: undefined,
  };
}

async function loadQuestion(userId, id) {
  const [rows] = await pool.query(
    `SELECT q.*, GROUP_CONCAT(DISTINCT p.name ORDER BY p.name SEPARATOR '||') AS pattern_names
     FROM questions q
     LEFT JOIN question_patterns qp ON qp.question_id = q.id
     LEFT JOIN patterns p ON p.id = qp.pattern_id
     WHERE q.id = ? AND q.user_id = ?
     GROUP BY q.id`,
    [id, userId],
  );
  return rows[0] ? shapeQuestion(rows[0]) : null;
}

async function saveDigest(userId, question, digest) {
  await pool.query(
    `UPDATE questions SET lc_number = COALESCE(lc_number, ?), summary = ?, core_trick = ?,
       approach_steps = ?, common_mistakes = ?, time_complexity = ?, space_complexity = ?
     WHERE id = ? AND user_id = ?`,
    [
      digest.lc_number,
      digest.summary,
      digest.core_trick,
      toJson(digest.approach_steps),
      toJson(digest.common_mistakes),
      digest.time_complexity,
      digest.space_complexity,
      question.id,
      userId,
    ],
  );

  const names = digest.patterns.length
    ? digest.patterns
    : question.patterns.map((pattern) => pattern.name);
  if (names.length) await setQuestionPatterns(question.id, names);
}

router.get('/', async (req, res) => {
  const { search, difficulty, pattern, confidence, dueToday, sort } = req.query;
  const where = ['q.user_id = ?'];
  const values = [req.user.id];

  if (search) {
    where.push('(q.title LIKE ? OR CAST(q.lc_number AS CHAR) = ?)');
    values.push(`%${search}%`, String(search).trim());
  }
  if (difficulty) {
    where.push('q.difficulty = ?');
    values.push(difficulty);
  }
  if (confidence) {
    where.push('q.confidence = ?');
    values.push(confidence);
  }
  if (pattern) {
    where.push(
      `q.id IN (SELECT qp2.question_id FROM question_patterns qp2
               JOIN patterns p2 ON p2.id = qp2.pattern_id WHERE p2.name = ?)`,
    );
    values.push(pattern);
  }
  if (dueToday === 'true') {
    where.push('q.next_review_date <= CURDATE()');
  }

  const orderBy =
    { oldest: 'q.created_at ASC', review_date: 'q.next_review_date ASC' }[sort] || 'q.created_at DESC';

  const [rows] = await pool.query(
    `SELECT q.*, GROUP_CONCAT(DISTINCT p.name ORDER BY p.name SEPARATOR '||') AS pattern_names
     FROM questions q
     LEFT JOIN question_patterns qp ON qp.question_id = q.id
     LEFT JOIN patterns p ON p.id = qp.pattern_id
     WHERE ${where.join(' AND ')}
     GROUP BY q.id
     ORDER BY ${orderBy}`,
    values,
  );

  res.json(rows.map(shapeQuestion));
});

router.get('/:id', async (req, res) => {
  const question = await loadQuestion(req.user.id, req.params.id);
  if (!question) return res.status(404).json({ error: 'Question not found' });

  const [logs] = await pool.query(
    'SELECT id, confidence, reviewed_at FROM revision_logs WHERE question_id = ? AND user_id = ? ORDER BY reviewed_at DESC',
    [req.params.id, req.user.id],
  );

  res.json({ ...question, patterns: await getQuestionPatterns(req.params.id), revision_logs: logs });
});

router.post('/', async (req, res) => {
  const { title, lc_number, url, difficulty, language, summary, my_code, my_notes } = req.body;
  if (!title || !String(title).trim()) return res.status(400).json({ error: 'Title is required' });

  const cleanTitle = String(title).trim();
  const [dupe] = await pool.query('SELECT id FROM questions WHERE user_id = ? AND title = ?', [
    req.user.id,
    cleanTitle,
  ]);
  if (dupe.length) return res.status(409).json({ error: 'You already track this question' });

  // A preview built on the Add page can be sent back so we do not pay for a second AI call.
  let digest = req.body.digest && typeof req.body.digest === 'object' ? req.body.digest : null;
  let aiNote = null;
  if (!digest && req.body.autoDigest && aiEnabled()) {
    try {
      const result = await generateDigest({
        title: cleanTitle,
        difficulty,
        lc_number,
        language,
        statement: summary || my_notes,
        code: my_code,
      });
      digest = result.digest;
    } catch (error) {
      aiNote = error.message;
    }
  } else if (!digest && req.body.autoDigest) {
    aiNote = 'GEMINI_API_KEY is not set, so the digest was skipped.';
  }

  const [result] = await pool.query(
    `INSERT INTO questions
       (user_id, lc_number, title, difficulty, url, source, summary, core_trick, approach_steps,
        common_mistakes, time_complexity, space_complexity, language, my_code, my_notes,
        next_review_date, confidence)
     VALUES (?, ?, ?, ?, ?, 'manual', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      req.user.id,
      lc_number || digest?.lc_number || null,
      cleanTitle,
      difficulty || digest?.difficulty || 'Medium',
      url || null,
      digest?.summary || summary || null,
      digest?.core_trick || null,
      toJson(digest?.approach_steps?.length ? digest.approach_steps : null),
      toJson(digest?.common_mistakes?.length ? digest.common_mistakes : null),
      digest?.time_complexity || null,
      digest?.space_complexity || null,
      language || 'C++',
      my_code || null,
      my_notes || null,
      dueDateFrom(1),
      req.body.confidence || 'Okay',
    ],
  );

  if (digest?.patterns?.length) await setQuestionPatterns(result.insertId, digest.patterns);

  const question = await loadQuestion(req.user.id, result.insertId);
  res.status(201).json({ ...question, aiNote });
});

router.put('/:id', async (req, res) => {
  const current = await loadQuestion(req.user.id, req.params.id);
  if (!current) return res.status(404).json({ error: 'Question not found' });

  const fields = [
    'title',
    'lc_number',
    'difficulty',
    'url',
    'summary',
    'core_trick',
    'time_complexity',
    'space_complexity',
    'language',
    'my_code',
    'my_notes',
    'confidence',
    'next_review_date',
  ];

  const updates = [];
  const values = [];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      updates.push(`${field} = ?`);
      values.push(req.body[field] === '' ? null : req.body[field]);
    }
  }
  if (req.body.approach_steps !== undefined) {
    updates.push('approach_steps = ?');
    values.push(toJson(req.body.approach_steps));
  }
  if (req.body.common_mistakes !== undefined) {
    updates.push('common_mistakes = ?');
    values.push(toJson(req.body.common_mistakes));
  }

  if (updates.length) {
    values.push(req.params.id, req.user.id);
    await pool.query(`UPDATE questions SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, values);
  }
  if (Array.isArray(req.body.patterns)) {
    await setQuestionPatterns(req.params.id, req.body.patterns);
  }

  res.json(await loadQuestion(req.user.id, req.params.id));
});

router.delete('/:id', async (req, res) => {
  const [result] = await pool.query('DELETE FROM questions WHERE id = ? AND user_id = ?', [
    req.params.id,
    req.user.id,
  ]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Question not found' });
  res.json({ ok: true });
});

router.post('/:id/review', async (req, res) => {
  const confidence = req.body.confidence;
  if (!['Forgot', 'Okay', 'Solid'].includes(confidence)) {
    return res.status(400).json({ error: 'confidence must be Forgot, Okay or Solid' });
  }

  const [rows] = await pool.query('SELECT review_count FROM questions WHERE id = ? AND user_id = ?', [
    req.params.id,
    req.user.id,
  ]);
  if (!rows[0]) return res.status(404).json({ error: 'Question not found' });

  const reviewCount = rows[0].review_count || 0;
  const days = nextIntervalDays(confidence, reviewCount);
  const nextDate = dueDateFrom(days);

  await pool.query(
    'UPDATE questions SET confidence = ?, review_count = review_count + 1, next_review_date = ? WHERE id = ? AND user_id = ?',
    [confidence, nextDate, req.params.id, req.user.id],
  );
  await pool.query(
    'INSERT INTO revision_logs (user_id, question_id, confidence) VALUES (?, ?, ?)',
    [req.user.id, req.params.id, confidence],
  );

  const question = await loadQuestion(req.user.id, req.params.id);
  res.json({ ...question, next_interval_days: days });
});

router.post('/:id/digest', async (req, res) => {
  const question = await loadQuestion(req.user.id, req.params.id);
  if (!question) return res.status(404).json({ error: 'Question not found' });
  if (!aiEnabled()) {
    return res.json({
      aiEnabled: false,
      message: 'GEMINI_API_KEY is not set, so AI digest is turned off.',
    });
  }

  const { digest } = await generateDigest({
    title: question.title,
    difficulty: question.difficulty,
    lc_number: question.lc_number,
    language: question.language,
    statement: question.summary || question.my_notes,
    code: question.my_code,
  });

  await saveDigest(req.user.id, question, digest);

  res.json({ aiEnabled: true, question: await loadQuestion(req.user.id, req.params.id) });
});

router.post('/digest-missing', async (req, res) => {
  if (!aiEnabled()) {
    return res.json({
      aiEnabled: false,
      generated: 0,
      failed: 0,
      remaining: 0,
      message: 'GEMINI_API_KEY is not set, so AI digest is turned off.',
    });
  }

  const requested = Number(req.body?.limit) || 5;
  const limit = Math.min(Math.max(requested, 1), 10);

  const [missing] = await pool.query(
    `SELECT id FROM questions
     WHERE user_id = ? AND (summary IS NULL OR TRIM(summary) = '')
     ORDER BY created_at DESC`,
    [req.user.id],
  );

  const batch = missing.slice(0, limit);
  let generated = 0;
  let failed = 0;
  let lastError = null;

  for (const row of batch) {
    try {
      const question = await loadQuestion(req.user.id, row.id);
      if (!question) continue;

      const { digest } = await generateDigest({
        title: question.title,
        difficulty: question.difficulty,
        lc_number: question.lc_number,
        language: question.language,
        statement: question.summary || question.my_notes,
        code: question.my_code,
      });

      await saveDigest(req.user.id, question, digest);
      generated += 1;
    } catch (error) {
      failed += 1;
      lastError = error.message;
    }
  }

  res.json({
    aiEnabled: true,
    generated,
    failed,
    remaining: Math.max(missing.length - generated, 0),
    message: lastError,
  });
});

export default router;

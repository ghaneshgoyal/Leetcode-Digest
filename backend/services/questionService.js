import { pool } from '../db.js';

export function dueDateFrom(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function toJson(value) {
  if (value == null) return null;
  return JSON.stringify(value);
}

export function parseList(value) {
  if (value == null) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function patternIdsFor(names) {
  const ids = [];
  for (const raw of names) {
    const name = String(raw).trim().slice(0, 100);
    if (!name) continue;
    await pool.query('INSERT IGNORE INTO patterns (name) VALUES (?)', [name]);
    const [rows] = await pool.query('SELECT id FROM patterns WHERE name = ?', [name]);
    if (rows[0]) ids.push(rows[0].id);
  }
  return ids;
}

export async function setQuestionPatterns(questionId, names) {
  const ids = await patternIdsFor(names);
  await pool.query('DELETE FROM question_patterns WHERE question_id = ?', [questionId]);
  for (const patternId of ids) {
    await pool.query('INSERT IGNORE INTO question_patterns (question_id, pattern_id) VALUES (?, ?)', [questionId, patternId]);
  }
  return ids;
}

export async function addQuestionPatterns(questionId, names) {
  const ids = await patternIdsFor(names);
  for (const patternId of ids) {
    await pool.query('INSERT IGNORE INTO question_patterns (question_id, pattern_id) VALUES (?, ?)', [questionId, patternId]);
  }
  return ids;
}

export async function getQuestionPatterns(questionId) {
  const [rows] = await pool.query(
    `SELECT p.id, p.name, p.description
     FROM question_patterns qp
     JOIN patterns p ON p.id = qp.pattern_id
     WHERE qp.question_id = ?
     ORDER BY p.name`,
    [questionId],
  );
  return rows;
}

export async function findQuestionByTitle(userId, title) {
  const [rows] = await pool.query('SELECT * FROM questions WHERE user_id = ? AND title = ?', [userId, title]);
  return rows[0] || null;
}

// Insert or update one question. Used by manual create, extension capture and both syncs.
export async function upsertQuestion(userId, data, source) {
  const existing = data.title ? await findQuestionByTitle(userId, data.title) : null;
  const nextReviewDate = data.next_review_date || dueDateFrom(1);

  if (existing) {
    await pool.query(
      `UPDATE questions SET
         lc_number = COALESCE(?, lc_number),
         difficulty = COALESCE(?, difficulty),
         url = COALESCE(?, url),
         summary = COALESCE(NULLIF(?, ''), summary),
         my_code = COALESCE(NULLIF(?, ''), my_code),
         language = COALESCE(?, language),
         source = ?
       WHERE id = ? AND user_id = ?`,
      [
        data.lc_number ?? null,
        data.difficulty || null,
        data.url || null,
        data.summary || '',
        data.my_code || '',
        data.language || null,
        source,
        existing.id,
        userId,
      ],
    );
    if (data.patterns?.length) await setQuestionPatterns(existing.id, data.patterns);
    return { id: existing.id, created: false };
  }

  const [result] = await pool.query(
    `INSERT INTO questions
       (user_id, lc_number, title, difficulty, url, source, summary, core_trick,
        approach_steps, common_mistakes, time_complexity, space_complexity,
        language, my_code, next_review_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      data.lc_number ?? null,
      data.title,
      data.difficulty || 'Medium',
      data.url || null,
      source,
      data.summary || null,
      data.core_trick || null,
      toJson(data.approach_steps || null),
      toJson(data.common_mistakes || null),
      data.time_complexity || null,
      data.space_complexity || null,
      data.language || 'C++',
      data.my_code || null,
      nextReviewDate,
    ],
  );

  if (data.patterns?.length) await setQuestionPatterns(result.insertId, data.patterns);
  return { id: result.insertId, created: true };
}

// Next interval follows the review ladder described in the README.
export function nextIntervalDays(confidence, reviewCount) {
  if (confidence === 'Forgot') return 1;
  if (confidence === 'Okay') return reviewCount >= 2 ? 7 : 3;
  if (reviewCount >= 4) return 30;
  if (reviewCount >= 2) return 14;
  return 7;
}

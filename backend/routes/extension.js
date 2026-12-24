import express from 'express';
import { upsertQuestion, addQuestionPatterns } from '../services/questionService.js';
import { requireSyncToken } from '../middleware/syncToken.js';

const router = express.Router();
router.use(requireSyncToken);

router.post('/capture', async (req, res) => {
  const { title, lc_number, url, difficulty, language, code } = req.body;
  if (!title || !String(title).trim()) return res.status(400).json({ error: 'Title is required' });

  const result = await upsertQuestion(
    req.user.id,
    {
      title: String(title).trim(),
      lc_number: lc_number ? Number(lc_number) : null,
      url: url || null,
      difficulty: ['Easy', 'Medium', 'Hard'].includes(difficulty) ? difficulty : 'Medium',
      language: language || 'C++',
      my_code: code || null,
    },
    'extension',
  );

  res.status(result.created ? 201 : 200).json({ ok: true, id: result.id, created: result.created });
});

router.post('/bulk-sync', async (req, res) => {
  const questions = Array.isArray(req.body?.questions) ? req.body.questions : [];
  if (!questions.length) return res.json({ imported: 0, updated: 0, total: 0 });

  let imported = 0;
  let updated = 0;

  for (const item of questions) {
    const title = String(item?.title || '').trim();
    if (!title) continue;

    const result = await upsertQuestion(
      req.user.id,
      {
        title,
        lc_number: item.lc_number ? Number(item.lc_number) : null,
        url: item.url || null,
        difficulty: ['Easy', 'Medium', 'Hard'].includes(item.difficulty) ? item.difficulty : 'Medium',
        language: item.language || null,
        my_code: item.my_code || null,
      },
      'extension',
    );
    if (result.created) imported += 1;
    else updated += 1;

    const patterns = Array.isArray(item.patterns)
      ? item.patterns.map((name) => String(name).trim()).filter(Boolean)
      : [];
    if (patterns.length) {
      try {
        await addQuestionPatterns(result.id, patterns);
      } catch (error) {
        console.error(`Could not link patterns for "${title}":`, error.message);
      }
    }
  }

  res.json({ imported, updated, total: imported + updated });
});

export default router;

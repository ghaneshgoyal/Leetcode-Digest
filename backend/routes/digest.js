import express from 'express';
import { generateDigest, aiEnabled } from '../services/geminiService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.post('/preview', async (req, res) => {
  if (!aiEnabled()) {
    return res.json({
      aiEnabled: false,
      message: 'GEMINI_API_KEY is not set. Add it to backend/.env to turn on AI digests.',
    });
  }

  const { title, difficulty, lc_number, language, statement, code } = req.body;
  if (!title && !statement && !code) {
    return res.status(400).json({ aiEnabled: true, error: 'Add a title, statement or code first' });
  }

  try {
    const { digest } = await generateDigest({ title, difficulty, lc_number, language, statement, code });
    res.json({ aiEnabled: true, digest });
  } catch (error) {
    res.status(502).json({ aiEnabled: true, error: error.message });
  }
});

export default router;

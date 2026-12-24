import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import questionRoutes from './routes/questions.js';
import digestRoutes from './routes/digest.js';
import patternRoutes from './routes/patterns.js';
import statsRoutes from './routes/stats.js';
import extensionRoutes from './routes/extension.js';
import syncRoutes from './routes/sync.js';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api/auth', authRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/digest', digestRoutes);
app.use('/api/patterns', patternRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/extension', extensionRoutes);
app.use('/api/sync', syncRoutes);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: error.message || 'Server error' });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`LeetCode Digest API listening on http://localhost:${port}`));

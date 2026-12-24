import express from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { upsertQuestion } from '../services/questionService.js';

const router = express.Router();

const UA = 'Mozilla/5.0 (compatible; LeetCodeDigest/1.0)';

async function leetcodeQuery(query, variables) {
  const response = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com', 'User-Agent': UA },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`LeetCode returned ${response.status}`);
  const body = await response.json();
  if (body.errors?.length) throw new Error(body.errors[0].message);
  return body.data;
}

router.post('/leetcode', requireAuth, async (req, res) => {
  const [users] = await pool.query('SELECT leetcode_username FROM users WHERE id = ?', [req.user.id]);
  const username = users[0]?.leetcode_username;
  if (!username) return res.status(400).json({ error: 'Save your LeetCode username in Settings first' });

  try {
    const data = await leetcodeQuery(
      `query recent($username: String!) {
         recentAcSubmissionList(username: $username, limit: 12) {
           title
           titleSlug
           timestamp
         }
       }`,
      { username },
    );

    const submissions = data?.recentAcSubmissionList || [];
    if (!submissions.length) return res.json({ imported: 0, skipped: 0, total: 0 });

    let imported = 0;
    let skipped = 0;

    for (const item of submissions) {
      let difficulty = 'Medium';
      let lcNumber = null;
      try {
        const detail = await leetcodeQuery(
          `query question($slug: String!) {
             question(titleSlug: $slug) { questionFrontendId difficulty }
           }`,
          { slug: item.titleSlug },
        );
        lcNumber = Number(detail?.question?.questionFrontendId) || null;
        if (detail?.question?.difficulty) difficulty = detail.question.difficulty;
      } catch {
        // A missing detail should not stop the whole sync.
      }

      const result = await upsertQuestion(
        req.user.id,
        {
          title: item.title,
          lc_number: lcNumber,
          difficulty,
          url: `https://leetcode.com/problems/${item.titleSlug}/`,
        },
        'leetcode_sync',
      );
      if (result.created) imported += 1;
      else skipped += 1;
    }

    res.json({ imported, skipped, total: submissions.length });
  } catch (error) {
    res.status(502).json({ error: error.message });
  }
});

const LANGUAGE_BY_EXT = {
  cpp: 'C++', cc: 'C++', c: 'C', py: 'Python', java: 'Java', js: 'JavaScript',
  ts: 'TypeScript', go: 'Go', rs: 'Rust', cs: 'C#', rb: 'Ruby', kt: 'Kotlin', swift: 'Swift',
};

function parseRepo(input) {
  const cleaned = String(input).trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
  const [owner, repo] = cleaned.split('/');
  return owner && repo ? { owner, repo } : null;
}

function fileToQuestion(path) {
  const fileName = path.split('/').pop();
  const ext = fileName.split('.').pop().toLowerCase();
  const language = LANGUAGE_BY_EXT[ext];
  if (!language) return null;

  const base = fileName.slice(0, -(ext.length + 1));
  const match = base.match(/^(\d+)[-_ ]+(.*)$/);
  const lcNumber = match ? Number(match[1]) : null;
  const slug = match ? match[2] : base;

  const title = slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());

  if (!title) return null;

  return {
    title,
    lc_number: lcNumber,
    difficulty: 'Medium',
    language,
    url: lcNumber ? `https://leetcode.com/problems/${slug.toLowerCase().replace(/\s+/g, '-')}/` : null,
    path,
  };
}

router.post('/github', requireAuth, async (req, res) => {
  const [users] = await pool.query('SELECT github_repo FROM users WHERE id = ?', [req.user.id]);
  const repo = parseRepo(users[0]?.github_repo || '');
  if (!repo) return res.status(400).json({ error: 'Save a GitHub repo as owner/repo in Settings first' });

  const headers = { 'User-Agent': UA, Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    const treeResponse = await fetch(
      `https://api.github.com/repos/${repo.owner}/${repo.repo}/git/trees/HEAD?recursive=1`,
      { headers },
    );
    if (!treeResponse.ok) throw new Error(`GitHub returned ${treeResponse.status}. Check the repo name and that it is public.`);
    const tree = await treeResponse.json();

    const files = (tree.tree || [])
      .filter((entry) => entry.type === 'blob' && !entry.path.startsWith('.'))
      .map((entry) => fileToQuestion(entry.path))
      .filter(Boolean)
      .slice(0, 40);

    let imported = 0;
    let skipped = 0;

    for (const file of files) {
      const rawUrl = `https://raw.githubusercontent.com/${repo.owner}/${repo.repo}/HEAD/${file.path.split('/').map(encodeURIComponent).join('/')}`;
      let code = null;
      try {
        const raw = await fetch(rawUrl, { headers: { 'User-Agent': UA } });
        if (raw.ok) code = (await raw.text()).slice(0, 100000);
      } catch {
        // Keep the entry even if the raw file fails.
      }

      const { path, ...question } = file;
      const result = await upsertQuestion(req.user.id, { ...question, my_code: code }, 'github_sync');
      if (result.created) imported += 1;
      else skipped += 1;
    }

    res.json({ imported, skipped, total: files.length });
  } catch (error) {
    res.status(502).json({ error: error.message });
  }
});

export default router;

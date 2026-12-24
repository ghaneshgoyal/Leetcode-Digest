const el = (id) => document.getElementById(id);
const statusBox = el('status');
const BATCH_SIZE = 50;

function say(message, kind = '') {
  statusBox.hidden = false;
  statusBox.className = `status ${kind}`.trim();
  statusBox.textContent = message;
}

async function loadSettings() {
  const { backendUrl, syncToken } = await chrome.storage.local.get(['backendUrl', 'syncToken']);
  el('backend').value = backendUrl || 'http://localhost:5000';
  el('token').value = syncToken || '';
}

async function saveSettings() {
  await chrome.storage.local.set({
    backendUrl: el('backend').value.trim().replace(/\/+$/, '') || 'http://localhost:5000',
    syncToken: el('token').value.trim(),
  });
  say('Connection saved.', 'ok');
}

function fillFromTab(tab) {
  if (!tab?.url) return;
  el('url').value = tab.url;
  const match = tab.url.match(/problems\/([^/?#]+)/);
  const slug = match ? match[1] : '';
  const title = slug ? slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : tab.title || '';
  if (!el('title').value) el('title').value = title.replace(/\s*-\s*LeetCode\s*$/i, '').trim();
}

async function readPage(tab) {
  if (!tab?.id) return;
  try {
    const data = await chrome.tabs.sendMessage(tab.id, { type: 'capture' });
    if (!data) return;
    if (data.title) el('title').value = data.title;
    if (data.lc_number) el('lc').value = data.lc_number;
    if (data.difficulty) el('difficulty').value = data.difficulty;
    if (data.language) el('language').value = data.language;
    if (data.url) el('url').value = data.url;
    if (data.code) el('code').value = data.code;
    say(data.code ? 'Read title, difficulty and code from the page.' : 'Read the page. Code is empty, so paste it manually.');
  } catch {
    say('This tab is not a LeetCode problem page. Paste the details manually.', 'error');
  }
}

async function saveToDigest() {
  const title = el('title').value.trim();
  const token = el('token').value.trim();
  const backend = (el('backend').value.trim() || 'http://localhost:5000').replace(/\/+$/, '');

  if (!title) return say('Add a title first.', 'error');
  if (!token) return say('Add your sync token from the Settings page.', 'error');

  try {
    const response = await fetch(`${backend}/api/extension/capture`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Sync-Token': token },
      body: JSON.stringify({
        title,
        lc_number: el('lc').value ? Number(el('lc').value) : null,
        url: el('url').value.trim() || null,
        difficulty: el('difficulty').value,
        language: el('language').value.trim() || 'C++',
        code: el('code').value,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) return say(data.error || `Server error ${response.status}`, 'error');

    await chrome.storage.local.set({ backendUrl: backend, syncToken: token });
    say(data.created ? 'Saved as a new question.' : 'Updated the existing question.', 'ok');
  } catch {
    say('Could not reach the backend. Check the URL and that the server runs.', 'error');
  }
}

function readSolvedProblems() {
  return fetch('https://leetcode.com/api/problems/all/', { credentials: 'include' })
    .then((response) => {
      if (!response.ok) throw new Error(`LeetCode returned ${response.status}. Log in and try again.`);
      return response.json();
    })
    .then((data) => {
      const levels = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
      return (data.stat_status_pairs || [])
        .filter((item) => item.status === 'ac' && item.stat && item.stat.question__title)
        .map((item) => ({
          lc_number: item.stat.frontend_question_id || item.stat.question_id || null,
          title: item.stat.question__title,
          difficulty: levels[item.difficulty?.level] || 'Medium',
          url: item.stat.question__title_slug ? `https://leetcode.com/problems/${item.stat.question__title_slug}/` : null,
        }));
    });
}

function slugFromUrl(url) {
  const match = String(url || '').match(/\/problems\/([^/?#]+)/);
  return match ? match[1] : '';
}

async function fetchTopicTags(slugs) {
  const tagsBySlug = {};
  const query = 'query questionTags($titleSlug: String!) { question(titleSlug: $titleSlug) { topicTags { name } } }';

  for (let index = 0; index < slugs.length; index += 5) {
    const batch = slugs.slice(index, index + 5);
    await Promise.all(
      batch.map(async (slug) => {
        try {
          const response = await fetch('https://leetcode.com/graphql', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query, variables: { titleSlug: slug } }),
          });
          if (!response.ok) return;
          const data = await response.json();
          const tags = data?.data?.question?.topicTags || [];
          tagsBySlug[slug] = tags.map((tag) => tag.name).filter(Boolean);
        } catch {
          tagsBySlug[slug] = [];
        }
      }),
    );
    if (index + 5 < slugs.length) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  return tagsBySlug;
}

async function fetchLatestCode(slugs) {
  const langNames = {
    cpp: 'C++',
    c: 'C',
    java: 'Java',
    python: 'Python',
    python3: 'Python',
    csharp: 'C#',
    javascript: 'JavaScript',
    typescript: 'TypeScript',
    golang: 'Go',
    rust: 'Rust',
    kotlin: 'Kotlin',
    swift: 'Swift',
    ruby: 'Ruby',
    scala: 'Scala',
    php: 'PHP',
    dart: 'Dart',
  };
  const codeBySlug = {};

  const decode = (text) =>
    String(text)
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');

  for (let index = 0; index < slugs.length; index += 5) {
    const batch = slugs.slice(index, index + 5);
    await Promise.all(
      batch.map(async (slug) => {
        try {
          const response = await fetch(
            `https://leetcode.com/api/submissions/${encodeURIComponent(slug)}/?offset=0&limit=5`,
            { credentials: 'include' },
          );
          if (!response.ok) return;
          const data = await response.json();
          const accepted = (data.submissions_dump || []).find((item) => item.status_display === 'Accepted');
          if (!accepted || !accepted.code) return;
          codeBySlug[slug] = {
            code: decode(accepted.code),
            language: langNames[String(accepted.lang || '').toLowerCase()] || accepted.lang || 'C++',
          };
        } catch {
          // Keep going without code for this problem.
        }
      }),
    );
    if (index + 5 < slugs.length) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  return codeBySlug;
}

async function syncAllSolved() {
  const token = el('token').value.trim();
  const backend = (el('backend').value.trim() || 'http://localhost:5000').replace(/\/+$/, '');
  if (!token) return say('Add your sync token from the Settings page.', 'error');

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !/^https:\/\/leetcode\.com\//.test(tab.url)) {
    return say('Open a leetcode.com tab first. Sync reads your solved list from that tab.', 'error');
  }

  const button = el('syncAll');
  button.disabled = true;
  say('Reading your solved list from LeetCode...');

  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: readSolvedProblems,
    });
    const questions = injection?.result || [];
    if (!questions.length) return say('No solved questions found in this LeetCode session.', 'error');

    const slugs = [...new Set(questions.map((question) => slugFromUrl(question.url)).filter(Boolean))];
    const tagsBySlug = {};
    const TAG_CHUNK_SIZE = 50;

    for (let index = 0; index < slugs.length; index += TAG_CHUNK_SIZE) {
      const chunk = slugs.slice(index, index + TAG_CHUNK_SIZE);
      say(`Reading topic tags ${Math.min(index + chunk.length, slugs.length)}/${slugs.length}...`);
      try {
        const [tagInjection] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: fetchTopicTags,
          args: [chunk],
        });
        Object.assign(tagsBySlug, tagInjection?.result || {});
      } catch {
        // Skip tags for this chunk and keep the sync running.
      }
    }

    const codeBySlug = {};
    const CODE_CHUNK_SIZE = 20;

    for (let index = 0; index < slugs.length; index += CODE_CHUNK_SIZE) {
      const chunk = slugs.slice(index, index + CODE_CHUNK_SIZE);
      say(`Fetching code ${Math.min(index + chunk.length, slugs.length)}/${slugs.length}...`);
      try {
        const [codeInjection] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: fetchLatestCode,
          args: [chunk],
        });
        Object.assign(codeBySlug, codeInjection?.result || {});
      } catch {
        // Skip code for this chunk and keep the sync running.
      }
      if (index + CODE_CHUNK_SIZE < slugs.length) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }

    for (const question of questions) {
      const slug = slugFromUrl(question.url);
      question.patterns = tagsBySlug[slug] || [];
      const latest = codeBySlug[slug];
      if (latest) {
        question.my_code = latest.code;
        question.language = latest.language;
      }
    }

    const batches = Math.ceil(questions.length / BATCH_SIZE);
    let imported = 0;
    let updated = 0;
    let processed = 0;

    for (let index = 0; index < questions.length; index += BATCH_SIZE) {
      const chunk = questions.slice(index, index + BATCH_SIZE);
      const batchNumber = Math.floor(index / BATCH_SIZE) + 1;
      say(`Syncing ${processed}/${questions.length} (batch ${batchNumber} of ${batches})...`);

      const response = await fetch(`${backend}/api/extension/bulk-sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Sync-Token': token },
        body: JSON.stringify({ questions: chunk }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Server error ${response.status}`);

      imported += data.imported || 0;
      updated += data.updated || 0;
      processed += chunk.length;
      say(`Syncing ${processed}/${questions.length} (batch ${batchNumber} of ${batches})...`);
    }

    await chrome.storage.local.set({ backendUrl: backend, syncToken: token });
    say(`Synced ${processed}: ${imported} new, ${updated} updated.`, 'ok');
  } catch (error) {
    say(error?.message || 'Could not read LeetCode or reach the backend. Reload the tab and try again.', 'error');
  } finally {
    button.disabled = false;
  }
}

async function init() {
  await loadSettings();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  fillFromTab(tab);

  el('capture').addEventListener('click', () => readPage(tab));
  el('save').addEventListener('click', saveToDigest);
  el('syncAll').addEventListener('click', syncAllSolved);
  el('saveSettings').addEventListener('click', saveSettings);
}

init();

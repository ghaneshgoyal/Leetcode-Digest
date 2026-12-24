const MODEL = 'gemini-2.0-flash';
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

export function aiEnabled() {
  return Boolean(process.env.GEMINI_API_KEY);
}

const PROMPT = `You are a competitive programming coach writing a revision digest.
Return only JSON. No markdown fences, no extra text.
Use this exact shape:
{
  "lc_number": 1,
  "title": "Two Sum",
  "difficulty": "Easy",
  "summary": "2-3 sentence plain explanation of the problem idea",
  "patterns": ["Hash Map"],
  "core_trick": "one line that unlocks the problem",
  "approach_steps": ["step 1", "step 2"],
  "common_mistakes": ["mistake 1"],
  "time_complexity": "O(n)",
  "space_complexity": "O(n)"
}
lc_number must be an integer or null. difficulty must be Easy, Medium or Hard.`;

function buildPrompt(input) {
  const parts = [
    PROMPT,
    `Title: ${input.title || 'unknown'}`,
    input.difficulty ? `Difficulty (user reported): ${input.difficulty}` : '',
    input.lc_number ? `LeetCode number: ${input.lc_number}` : '',
    input.language ? `Language: ${input.language}` : '',
    input.statement ? `Problem statement / notes:\n${input.statement}` : '',
    input.code ? `My accepted code:\n${input.code}` : '',
  ];
  return parts.filter(Boolean).join('\n\n');
}

function stripFences(text) {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

export async function generateDigest(input) {
  if (!aiEnabled()) {
    return { aiEnabled: false, message: 'GEMINI_API_KEY is not set, so AI digest is turned off.' };
  }

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(input) }] }],
      generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Gemini request failed (${response.status}): ${detail.slice(0, 300)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') || '';
  if (!text) throw new Error('Gemini returned an empty response');

  let digest;
  try {
    digest = JSON.parse(stripFences(text));
  } catch {
    throw new Error('Gemini did not return valid JSON');
  }

  return {
    aiEnabled: true,
    digest: {
      lc_number: Number.isFinite(Number(digest.lc_number)) ? Number(digest.lc_number) : null,
      title: digest.title || input.title || '',
      difficulty: ['Easy', 'Medium', 'Hard'].includes(digest.difficulty) ? digest.difficulty : input.difficulty || 'Medium',
      summary: digest.summary || '',
      patterns: Array.isArray(digest.patterns) ? digest.patterns.filter((p) => typeof p === 'string') : [],
      core_trick: digest.core_trick || '',
      approach_steps: Array.isArray(digest.approach_steps) ? digest.approach_steps : [],
      common_mistakes: Array.isArray(digest.common_mistakes) ? digest.common_mistakes : [],
      time_complexity: digest.time_complexity || '',
      space_complexity: digest.space_complexity || '',
    },
  };
}

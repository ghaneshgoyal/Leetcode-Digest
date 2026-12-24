function readEditorCode() {
  const textarea = document.querySelector('#editor textarea, .monaco-editor textarea');
  if (textarea && textarea.value && textarea.value.trim()) return textarea.value;

  const lines = document.querySelectorAll('.monaco-editor .view-lines .view-line');
  if (lines.length) {
    return Array.from(lines)
      .map((line) => line.innerText.replace(/\u00a0/g, ' '))
      .join('\n')
      .trim();
  }
  return '';
}

function readDifficulty() {
  const labels = ['Easy', 'Medium', 'Hard'];
  for (const label of labels) {
    const node = Array.from(document.querySelectorAll('div, span')).find(
      (element) => element.children.length === 0 && element.textContent.trim() === label,
    );
    if (node) return label;
  }
  return 'Medium';
}

function readLanguage() {
  const button = Array.from(document.querySelectorAll('button')).find((element) =>
    /C\+\+|Java|Python3?|JavaScript|TypeScript|Go|Rust|C#/.test(element.textContent.trim()),
  );
  const text = button?.textContent?.trim() || 'C++';
  return text === 'Python3' ? 'Python' : text;
}

function readTitle() {
  const heading = document.querySelector('[data-cy="question-title"], .text-title-large')?.innerText || document.title;
  const cleaned = heading.replace(/\s*-\s*LeetCode\s*$/i, '').trim();
  const match = cleaned.match(/^(\d+)\.\s*(.+)$/);
  return {
    lc_number: match ? Number(match[1]) : null,
    title: match ? match[2].trim() : cleaned,
  };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'capture') return;
  const { lc_number, title } = readTitle();
  sendResponse({
    url: location.href,
    title,
    lc_number,
    difficulty: readDifficulty(),
    language: readLanguage(),
    code: readEditorCode(),
  });
});

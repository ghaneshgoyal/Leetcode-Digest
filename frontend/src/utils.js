export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function isDue(value) {
  if (!value) return false;
  const today = new Date();
  const local = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return String(value).slice(0, 10) <= local;
}

export function oneLine(text, max = 90) {
  if (!text) return '—';
  const first = String(text).split(/(?<=\.)\s/)[0].trim();
  const cut = first.length > max ? `${first.slice(0, max - 1)}…` : first;
  return cut;
}

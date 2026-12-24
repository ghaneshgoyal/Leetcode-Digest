import { useState } from 'react';
import { Copy, RefreshCw, DownloadCloud } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';

export default function Settings() {
  const { user, setUser } = useAuth();
  const [leetcode, setLeetcode] = useState(user?.leetcode_username || '');
  const [github, setGithub] = useState(user?.github_repo || '');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  async function saveSettings(body, successMessage) {
    setError('');
    setStatus('');
    setBusy('save');
    try {
      const updated = await api('/auth/settings', { method: 'PUT', body });
      setUser(updated);
      setStatus(successMessage);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function runSync(kind) {
    setError('');
    setStatus('');
    setBusy(kind);
    try {
      const result = await api(`/sync/${kind}`, { method: 'POST' });
      setStatus(`Imported ${result.imported} new, skipped ${result.skipped} already tracked (${result.total} found).`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function copyToken() {
    try {
      await navigator.clipboard.writeText(user.sync_token);
      setStatus('Sync token copied.');
    } catch {
      setError('Copy failed. Select the token text and copy it manually.');
    }
  }

  return (
    <div className="stack">
      <div>
        <h1>Settings</h1>
        <p className="muted small">Connect your accounts and the browser extension.</p>
      </div>

      {error && <div className="alert error">{error}</div>}
      {status && <div className="alert ok">{status}</div>}

      <div className="card">
        <h2>LeetCode</h2>
        <p className="small muted">Public profile only. No password, no cookie.</p>
        <div className="field">
          <label htmlFor="leetcode">LeetCode username</label>
          <input id="leetcode" value={leetcode} onChange={(e) => setLeetcode(e.target.value)} placeholder="your-handle" />
        </div>
        <div className="row">
          <button
            className="btn"
            disabled={busy === 'save'}
            onClick={() => saveSettings({ leetcode_username: leetcode }, 'LeetCode username saved.')}
          >
            Save username
          </button>
          <button className="btn btn-primary" disabled={busy === 'leetcode'} onClick={() => runSync('leetcode')}>
            <DownloadCloud size={15} />
            {busy === 'leetcode' ? 'Syncing...' : 'Sync recent accepted'}
          </button>
        </div>
      </div>

      <div className="card">
        <h2>GitHub</h2>
        <p className="small muted">Use a public repo with files like 0001-two-sum.cpp.</p>
        <div className="field">
          <label htmlFor="github">Repository (owner/repo)</label>
          <input id="github" value={github} onChange={(e) => setGithub(e.target.value)} placeholder="yourname/leetcode" />
        </div>
        <div className="row">
          <button
            className="btn"
            disabled={busy === 'save'}
            onClick={() => saveSettings({ github_repo: github }, 'GitHub repo saved.')}
          >
            Save repo
          </button>
          <button className="btn btn-primary" disabled={busy === 'github'} onClick={() => runSync('github')}>
            <DownloadCloud size={15} />
            {busy === 'github' ? 'Importing...' : 'Import repo'}
          </button>
        </div>
      </div>

      <div className="card">
        <h2>Chrome extension</h2>
        <p className="small muted">
          Paste this token in the extension popup. Keep it private: it writes to your account.
        </p>
        <div className="row">
          <code
            className="code-block"
            style={{ flex: 1, minWidth: 240, padding: '9px 12px', fontSize: 12, wordBreak: 'break-all', whiteSpace: 'normal' }}
          >
            {user?.sync_token}
          </code>
          <button className="btn btn-sm" onClick={copyToken}>
            <Copy size={14} /> Copy
          </button>
          <button
            className="btn btn-sm"
            disabled={busy === 'save'}
            onClick={() => saveSettings({ regenerate_token: true }, 'New token generated. Update the extension.')}
          >
            <RefreshCw size={14} /> Regenerate
          </button>
        </div>
      </div>
    </div>
  );
}

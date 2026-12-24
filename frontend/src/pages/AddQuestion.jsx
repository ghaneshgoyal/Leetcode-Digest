import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Loader2 } from 'lucide-react';
import { api } from '../api';

const initial = {
  title: '',
  lc_number: '',
  url: '',
  difficulty: 'Medium',
  language: 'C++',
  summary: '',
  my_code: '',
  my_notes: '',
};

export default function AddQuestion() {
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [digest, setDigest] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  async function generate() {
    setError('');
    setNote('');
    setAiBusy(true);
    try {
      const data = await api('/digest/preview', {
        method: 'POST',
        body: {
          title: form.title,
          difficulty: form.difficulty,
          lc_number: form.lc_number,
          language: form.language,
          statement: form.summary || form.my_notes,
          code: form.my_code,
        },
      });
      if (!data.aiEnabled) {
        setNote(data.message);
        setDigest(null);
      } else {
        setDigest(data.digest);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAiBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const question = await api('/questions', {
        method: 'POST',
        body: {
          ...form,
          lc_number: form.lc_number ? Number(form.lc_number) : null,
          digest: digest || undefined,
          autoDigest: !digest && Boolean(form.my_code),
        },
      });
      navigate(`/questions/${question.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={save}>
      <div>
        <h1>Add question</h1>
        <p className="muted small">Write what you remember, not the whole statement.</p>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        <div className="grid-2">
          <div className="field">
            <label htmlFor="title">Title</label>
            <input id="title" value={form.title} onChange={update('title')} required />
          </div>
          <div className="field">
            <label htmlFor="lc">LeetCode number</label>
            <input id="lc" type="number" min="1" value={form.lc_number} onChange={update('lc_number')} />
          </div>
        </div>

        <div className="field">
          <label htmlFor="url">URL</label>
          <input id="url" type="url" placeholder="https://leetcode.com/problems/..." value={form.url} onChange={update('url')} />
        </div>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="difficulty">Difficulty</label>
            <select id="difficulty" value={form.difficulty} onChange={update('difficulty')}>
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="language">Language</label>
            <input id="language" value={form.language} onChange={update('language')} />
          </div>
        </div>

        <div className="field">
          <label htmlFor="summary">Problem statement</label>
          <textarea id="summary" value={form.summary} onChange={update('summary')} placeholder="Short version in your own words" />
        </div>

        <div className="field">
          <label htmlFor="code">My code</label>
          <textarea
            id="code"
            style={{ minHeight: 180, fontFamily: 'Consolas, monospace' }}
            value={form.my_code}
            onChange={update('my_code')}
            placeholder="Paste your accepted solution"
          />
        </div>

        <div className="field">
          <label htmlFor="notes">My notes</label>
          <textarea id="notes" value={form.my_notes} onChange={update('my_notes')} placeholder="Where you got stuck, what to remember" />
        </div>
      </div>

      <div className="card">
        <div className="row spread">
          <h2 style={{ margin: 0 }}>AI digest</h2>
          <button type="button" className="btn" onClick={generate} disabled={aiBusy}>
            {aiBusy ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
            {aiBusy ? 'Generating...' : 'Generate AI digest'}
          </button>
        </div>

        {note && (
          <p className="alert" style={{ marginTop: 12, marginBottom: 0 }}>
            {note}
          </p>
        )}

        {digest && (
          <div className="stack" style={{ marginTop: 14 }}>
            <div className="core-trick">{digest.core_trick}</div>
            <p className="muted small">{digest.summary}</p>
            {digest.approach_steps?.length > 0 && (
              <div>
                <h3>Approach</h3>
                <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
                  {digest.approach_steps.map((step, index) => (
                    <li key={index} style={{ marginBottom: 4 }}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
            <div className="row">
              <span className="badge">{digest.time_complexity || '—'}</span>
              <span className="badge">{digest.space_complexity || '—'}</span>
              {digest.patterns?.map((pattern) => (
                <span className="pattern-tag" key={pattern}>{pattern}</span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="row">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving...' : 'Save question'}
        </button>
        <button type="button" className="btn" onClick={() => navigate('/questions')}>
          Cancel
        </button>
      </div>
    </form>
  );
}

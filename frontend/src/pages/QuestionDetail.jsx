import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Sparkles, Loader2, Trash2 } from 'lucide-react';
import { api } from '../api';
import ReviewButtons from '../components/ReviewButtons';
import { formatDate } from '../utils';

export default function QuestionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [question, setQuestion] = useState(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  async function load() {
    try {
      const data = await api(`/questions/${id}`);
      setQuestion(data);
      setNotes(data.my_notes || '');
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function review(confidence) {
    setBusy(true);
    try {
      const updated = await api(`/questions/${id}/review`, { method: 'POST', body: { confidence } });
      setQuestion((current) => ({ ...current, ...updated }));
      setNote(`Next review in ${updated.next_interval_days} day(s), on ${formatDate(updated.next_review_date)}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveNotes() {
    setBusy(true);
    try {
      const updated = await api(`/questions/${id}`, { method: 'PUT', body: { my_notes: notes } });
      setQuestion((current) => ({ ...current, ...updated }));
      setNote('Notes saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function generateDigest() {
    setError('');
    setAiBusy(true);
    try {
      const data = await api(`/questions/${id}/digest`, { method: 'POST' });
      if (!data.aiEnabled) {
        setNote(data.message);
      } else {
        await load();
        setNote('Digest refreshed.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAiBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm('Delete this question and its revision history?')) return;
    try {
      await api(`/questions/${id}`, { method: 'DELETE' });
      navigate('/questions');
    } catch (err) {
      setError(err.message);
    }
  }

  if (!question) {
    return error ? <div className="alert error">{error}</div> : <div className="empty">Loading...</div>;
  }

  return (
    <div className="stack">
      <div className="row spread">
        <Link to="/questions" className="row small muted">
          <ArrowLeft size={15} /> Back to questions
        </Link>
        <div className="row">
          <button className="btn btn-sm" onClick={generateDigest} disabled={aiBusy}>
            {aiBusy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
            {aiBusy ? 'Generating...' : 'Generate AI digest'}
          </button>
          <button className="btn btn-sm" onClick={remove}>
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </div>

      <div>
        <h1>
          {question.lc_number ? `${question.lc_number}. ` : ''}
          {question.title}
        </h1>
        <div className="row">
          <span className={`badge ${question.difficulty}`}>{question.difficulty}</span>
          <span className={`badge ${question.confidence}`}>{question.confidence}</span>
          <span className="small muted">Reviews: {question.review_count}</span>
          <span className="small muted">Next: {formatDate(question.next_review_date)}</span>
          {question.url && (
            <a className="small" style={{ color: 'var(--accent)' }} href={question.url} target="_blank" rel="noreferrer">
              Open on LeetCode
            </a>
          )}
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {note && <div className="alert ok">{note}</div>}

      {question.core_trick && <div className="core-trick">{question.core_trick}</div>}

      <div className="card">
        <h2>Summary</h2>
        <p className="muted">{question.summary || 'No summary yet.'}</p>

        {question.approach_steps?.length > 0 && (
          <>
            <h2 style={{ marginTop: 18 }}>Approach</h2>
            <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
              {question.approach_steps.map((step, index) => (
                <li key={index} style={{ marginBottom: 6 }}>{step}</li>
              ))}
            </ol>
          </>
        )}

        {question.common_mistakes?.length > 0 && (
          <>
            <h2 style={{ marginTop: 18 }}>Common mistakes</h2>
            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
              {question.common_mistakes.map((mistake, index) => (
                <li key={index} style={{ marginBottom: 6 }}>{mistake}</li>
              ))}
            </ul>
          </>
        )}

        <div className="row" style={{ marginTop: 18 }}>
          <span className="badge">Time: {question.time_complexity || '—'}</span>
          <span className="badge">Space: {question.space_complexity || '—'}</span>
          {question.patterns.map((pattern) => (
            <span className="pattern-tag" key={pattern.id}>{pattern.name}</span>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="row spread">
          <h2 style={{ margin: 0 }}>My notes</h2>
          <button className="btn btn-sm" onClick={saveNotes} disabled={busy}>
            Save notes
          </button>
        </div>
        <textarea
          style={{ marginTop: 10, minHeight: 120 }}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="What tripped you up last time?"
        />
      </div>

      <div className="card">
        <h2>Code ({question.language})</h2>
        {question.my_code ? (
          <pre className="code-block">{question.my_code}</pre>
        ) : (
          <p className="muted small">No code saved for this question.</p>
        )}
      </div>

      <div className="card">
        <h2>Revise</h2>
        <ReviewButtons current={question.confidence} busy={busy} onReview={review} />
        {question.revision_logs?.length > 0 && (
          <div className="small muted" style={{ marginTop: 14 }}>
            {question.revision_logs.slice(0, 6).map((log) => (
              <div key={log.id}>
                {formatDate(log.reviewed_at)} — {log.confidence}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

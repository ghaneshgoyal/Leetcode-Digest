import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { oneLine } from '../utils';

export default function Patterns() {
  const [tab, setTab] = useState('patterns');
  const [patterns, setPatterns] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/patterns').then(setPatterns).catch((err) => setError(err.message));
    api('/questions?sort=newest').then(setQuestions).catch((err) => setError(err.message));
  }, []);

  async function openPattern(pattern) {
    if (selected?.id === pattern.id) {
      setSelected(null);
      setSelectedQuestions([]);
      return;
    }
    setSelected(pattern);
    try {
      setSelectedQuestions(await api(`/questions?pattern=${encodeURIComponent(pattern.name)}&sort=newest`));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="stack">
      <div>
        <h1>Patterns</h1>
        <p className="muted small">Group questions by the idea, not the problem statement.</p>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="tabs">
        <button className={`tab${tab === 'patterns' ? ' active' : ''}`} onClick={() => setTab('patterns')}>
          Patterns
        </button>
        <button className={`tab${tab === 'cheat' ? ' active' : ''}`} onClick={() => setTab('cheat')}>
          Cheat Sheet
        </button>
      </div>

      {tab === 'patterns' && (
        <>
          <div className="stat-grid">
            {patterns.map((pattern) => (
              <div
                key={pattern.id}
                className={`card pattern-card${selected?.id === pattern.id ? ' selected' : ''}`}
                onClick={() => openPattern(pattern)}
              >
                <div className="row spread">
                  <h3 style={{ margin: 0 }}>{pattern.name}</h3>
                  <span className="small muted">{pattern.question_count}</span>
                </div>
                <p className="small muted" style={{ marginTop: 8, marginBottom: 0 }}>
                  {pattern.description || 'No description yet.'}
                </p>
              </div>
            ))}
            {patterns.length === 0 && <div className="empty">No patterns yet.</div>}
          </div>

          {selected && (
            <div className="card">
              <div className="row spread">
                <h2>{selected.name}</h2>
                <span className="small muted">{selectedQuestions.length} question(s)</span>
              </div>
              {selectedQuestions.length === 0 ? (
                <p className="empty">No solved questions with this pattern.</p>
              ) : (
                selectedQuestions.map((question) => (
                  <div key={question.id} className="question-item">
                    <div>
                      <Link to={`/questions/${question.id}`} style={{ fontWeight: 500 }}>
                        {question.lc_number ? `${question.lc_number}. ` : ''}
                        {question.title}
                      </Link>
                      <div className="small muted">{question.core_trick || 'No core trick saved.'}</div>
                    </div>
                    <span className={`badge ${question.difficulty}`}>{question.difficulty}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {tab === 'cheat' && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>LC#</th>
                <th>Title</th>
                <th>Pattern</th>
                <th>1-Line Core Trick</th>
                <th>Time / Space</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((question) => (
                <tr key={question.id}>
                  <td className="muted">{question.lc_number ?? '—'}</td>
                  <td>
                    <Link to={`/questions/${question.id}`}>{question.title}</Link>
                  </td>
                  <td className="small">{question.patterns.join(', ') || '—'}</td>
                  <td className="small">{oneLine(question.core_trick)}</td>
                  <td className="small muted">
                    {question.time_complexity || '—'} / {question.space_complexity || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {questions.length === 0 && <div className="empty">Nothing to revise yet.</div>}
        </div>
      )}
    </div>
  );
}

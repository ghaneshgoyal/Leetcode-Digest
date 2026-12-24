import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame } from 'lucide-react';
import { api } from '../api';
import ReviewButtons from '../components/ReviewButtons';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [due, setDue] = useState([]);
  const [patterns, setPatterns] = useState([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function load() {
    try {
      const [statsData, dueData, patternData] = await Promise.all([
        api('/stats'),
        api('/questions?dueToday=true&sort=review_date'),
        api('/patterns'),
      ]);
      setStats(statsData);
      setDue(dueData);
      setPatterns(patternData);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function review(question, confidence) {
    setBusyId(question.id);
    try {
      await api(`/questions/${question.id}/review`, { method: 'POST', body: { confidence } });
      setDue((list) => list.filter((item) => item.id !== question.id));
      const fresh = await api('/stats');
      setStats(fresh);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const topPattern = stats?.weeklyByPattern?.[0];
  const maxCount = Math.max(1, ...patterns.map((pattern) => Number(pattern.question_count)));

  return (
    <div className="stack">
      <div>
        <h1>Dashboard</h1>
        <p className="muted small">Your revision state at a glance.</p>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total solved</div>
          <div className="stat-value">{stats?.totalSolved ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Due today</div>
          <div className="stat-value">{stats?.dueToday ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Easy</div>
          <div className="stat-value easy">{stats?.byDifficulty?.Easy ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Medium</div>
          <div className="stat-value medium">{stats?.byDifficulty?.Medium ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Hard</div>
          <div className="stat-value hard">{stats?.byDifficulty?.Hard ?? '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Top pattern</div>
          <div className="stat-value" style={{ fontSize: 18 }}>{topPattern?.pattern || '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Streak</div>
          <div className="stat-value">
            {stats ? `${stats.streak}d` : '—'} <Flame size={16} style={{ color: 'var(--medium)' }} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row spread">
          <h2>Revise today</h2>
          <span className="small muted">{due.length} in queue</span>
        </div>
        {due.length === 0 ? (
          <p className="empty">Nothing due. Add a question or come back tomorrow.</p>
        ) : (
          due.map((question) => (
            <div key={question.id} className="question-item">
              <div>
                <Link to={`/questions/${question.id}`} style={{ fontWeight: 500 }}>
                  {question.lc_number ? `${question.lc_number}. ` : ''}
                  {question.title}
                </Link>
                <div className="small muted">
                  <span className={`badge ${question.difficulty}`}>{question.difficulty}</span>{' '}
                  {question.patterns?.join(', ') || 'No pattern'}
                </div>
              </div>
              <ReviewButtons
                current={question.confidence}
                busy={busyId === question.id}
                onReview={(confidence) => review(question, confidence)}
              />
            </div>
          ))
        )}
      </div>

      <div className="card">
        <h2>Pattern coverage</h2>
        {patterns.length === 0 ? (
          <p className="empty">Patterns show up as you add questions.</p>
        ) : (
          <div className="bars">
            {patterns.map((pattern) => (
              <div className="bar-row" key={pattern.id}>
                <span className="muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {pattern.name}
                </span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${(Number(pattern.question_count) / maxCount) * 100}%` }}
                  />
                </div>
                <span className="small muted">{pattern.question_count}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

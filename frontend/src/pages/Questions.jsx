import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { formatDate } from '../utils';

const emptyFilters = { search: '', difficulty: '', pattern: '', confidence: '', sort: 'newest' };

export default function Questions() {
  const [filters, setFilters] = useState(emptyFilters);
  const [rows, setRows] = useState([]);
  const [patterns, setPatterns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [digesting, setDigesting] = useState(false);
  const [digestNote, setDigestNote] = useState('');

  useEffect(() => {
    api('/patterns').then(setPatterns).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });

    setLoading(true);
    const timer = setTimeout(() => {
      api(`/questions?${params.toString()}`)
        .then(setRows)
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }, 180);

    return () => clearTimeout(timer);
  }, [filters, version]);

  const change = (key) => (event) => setFilters({ ...filters, [key]: event.target.value });

  const generateMissingDigests = async () => {
    setDigesting(true);
    setDigestNote('');
    try {
      const data = await api('/questions/digest-missing', { method: 'POST', body: { limit: 5 } });
      if (data.aiEnabled === false) {
        setDigestNote(data.message);
      } else {
        const failed = data.failed ? `, ${data.failed} failed` : '';
        setDigestNote(`Generated ${data.generated} digest(s)${failed}. ${data.remaining} still missing.`);
        if (data.generated > 0) setVersion((value) => value + 1);
      }
    } catch (err) {
      setDigestNote(err.message);
    } finally {
      setDigesting(false);
    }
  };

  return (
    <div className="stack">
      <div className="row spread">
        <div>
          <h1>Questions</h1>
          <p className="muted small">Everything you solved, with the pattern and next review.</p>
        </div>
        <div className="row">
          <button className="btn btn-sm" onClick={generateMissingDigests} disabled={digesting}>
            {digesting ? 'Generating...' : 'Generate missing digests (batch of 5)'}
          </button>
          <Link className="btn btn-primary" to="/add">
            Add question
          </Link>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {digestNote && <div className="alert">{digestNote}</div>}

      <div className="card">
        <div className="grid-2" style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr' }}>
          <div>
            <label htmlFor="search">Search</label>
            <input id="search" placeholder="Title or LC number" value={filters.search} onChange={change('search')} />
          </div>
          <div>
            <label htmlFor="difficulty">Difficulty</label>
            <select id="difficulty" value={filters.difficulty} onChange={change('difficulty')}>
              <option value="">All</option>
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
          </div>
          <div>
            <label htmlFor="pattern">Pattern</label>
            <select id="pattern" value={filters.pattern} onChange={change('pattern')}>
              <option value="">All</option>
              {patterns.map((pattern) => (
                <option key={pattern.id} value={pattern.name}>
                  {pattern.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="confidence">Confidence</label>
            <select id="confidence" value={filters.confidence} onChange={change('confidence')}>
              <option value="">All</option>
              <option>Forgot</option>
              <option>Okay</option>
              <option>Solid</option>
            </select>
          </div>
          <div>
            <label htmlFor="sort">Sort</label>
            <select id="sort" value={filters.sort} onChange={change('sort')}>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="review_date">Review date</option>
            </select>
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>LC#</th>
              <th>Title</th>
              <th>Patterns</th>
              <th>Difficulty</th>
              <th>Confidence</th>
              <th>Next review</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((question) => (
              <tr key={question.id}>
                <td className="muted">{question.lc_number ?? '—'}</td>
                <td>
                  <Link to={`/questions/${question.id}`}>{question.title}</Link>
                </td>
                <td>
                  {question.patterns.map((pattern) => (
                    <span className="pattern-tag" key={pattern}>
                      {pattern}
                    </span>
                  ))}
                </td>
                <td>
                  <span className={`badge ${question.difficulty}`}>{question.difficulty}</span>
                </td>
                <td>
                  <span className={`badge ${question.confidence}`}>{question.confidence}</span>
                </td>
                <td className="small muted">{formatDate(question.next_review_date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 && <div className="empty">No questions match these filters.</div>}
        {loading && <div className="empty">Loading...</div>}
      </div>
    </div>
  );
}

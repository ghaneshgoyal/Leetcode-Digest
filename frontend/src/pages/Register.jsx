import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <h1>Create your digest</h1>
        <p className="tagline">One place for every trick, mistake and review date.</p>

        {error && <div className="alert error" style={{ marginBottom: 14 }}>{error}</div>}

        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" value={form.name} onChange={update('name')} required />
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={form.email} onChange={update('email')} required />
        </div>
        <div className="field">
          <label htmlFor="password">Password (6+ characters)</label>
          <input id="password" type="password" minLength={6} value={form.password} onChange={update('password')} required />
        </div>

        <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={busy}>
          {busy ? 'Creating...' : 'Create account'}
        </button>

        <p className="small muted" style={{ marginTop: 14, marginBottom: 0 }}>
          Already have one? <Link to="/login" style={{ color: 'var(--accent)' }}>Sign in</Link>
        </p>
      </form>
    </div>
  );
}

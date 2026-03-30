import React, { useState } from 'react';

function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('http://localhost:5000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (res.ok) {
        onLogin(data.token, data.user);
      } else {
        setError(data.error || 'Login failed');
      }
    } catch (err) {
      setError('Connection error. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="glass-card login-card">
        <div className="login-brand">
          <div className="login-brand-icon">⟁</div>
          <h1>Threat Weave-AI</h1>
        </div>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2.5rem', fontSize: '0.85rem' }}>
          Centralized Vulnerability Detection & Intelligence
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input
            className="input-field"
            type="text"
            placeholder="Username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            autoComplete="username"
            id="login-username"
          />
          <input
            className="input-field"
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete="current-password"
            id="login-password"
          />
          {error && (
            <p style={{ color: 'var(--severity-critical)', fontSize: '0.85rem', margin: 0 }}>{error}</p>
          )}
          <button
            className="btn-primary"
            type="submit"
            disabled={loading}
            id="login-submit"
            style={{ padding: '0.85rem', fontSize: '0.9rem', marginTop: '0.5rem' }}
          >
            {loading ? (
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }}></span>
                Authenticating...
              </span>
            ) : 'Sign In'}
          </button>
        </form>

        <p style={{ marginTop: '2rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          Default: <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>admin</span> / <span className="font-mono" style={{ color: 'var(--text-secondary)' }}>password</span>
        </p>
      </div>
    </div>
  );
}

export default Login;

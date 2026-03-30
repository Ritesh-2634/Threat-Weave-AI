import React, { useState } from 'react';
import './index.css';
import Login from './pages/Login';
import Scanner from './pages/Scanner';
import Dashboard from './pages/Dashboard';
import NetworkView from './pages/NetworkView';
import AIAnalyst from './pages/AIAnalyst';
import Reports from './pages/Reports';

function App() {
  const [user, setUser] = useState(localStorage.getItem('user'));
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [view, setView] = useState('scanner');

  const handleLogin = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', newUser);
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  if (!token) {
    return <Login onLogin={handleLogin} />;
  }

  const navItems = [
    { section: 'Operations', items: [
      { id: 'scanner', icon: '⚡', label: 'Scanner' },
      { id: 'dashboard', icon: '📊', label: 'Dashboard' },
      { id: 'network', icon: '🌐', label: 'Network' },
    ]},
    { section: 'Intelligence', items: [
      { id: 'ai', icon: '🤖', label: 'AI Analyst' },
      { id: 'reports', icon: '📋', label: 'Reports' },
    ]},
  ];

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">⟁</div>
          <div>
            <h2>Threat Weave-AI</h2>
            <div className="subtitle">Vulnerability Platform</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(group => (
            <React.Fragment key={group.section}>
              <div className="nav-section-title">{group.section}</div>
              {group.items.map(item => (
                <div
                  key={item.id}
                  className={`nav-item ${view === item.id ? 'active' : ''}`}
                  onClick={() => setView(item.id)}
                  id={`nav-${item.id}`}
                >
                  <span className="nav-icon">{item.icon}</span>
                  {item.label}
                </div>
              ))}
            </React.Fragment>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem', marginBottom: '0.5rem' }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              background: 'var(--accent-gradient)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.8rem', fontWeight: 700
            }}>
              {user?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{user || 'User'}</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Administrator</div>
            </div>
          </div>
          <div
            className="nav-item"
            onClick={handleLogout}
            id="nav-logout"
            style={{ color: 'var(--text-muted)' }}
          >
            <span className="nav-icon">↩</span>
            Sign Out
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {view === 'scanner' && <Scanner />}
        {view === 'dashboard' && <Dashboard />}
        {view === 'network' && <NetworkView />}
        {view === 'ai' && <AIAnalyst />}
        {view === 'reports' && <Reports />}
      </main>
    </div>
  );
}

export default App;

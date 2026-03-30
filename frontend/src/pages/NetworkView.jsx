import React, { useState, useEffect } from 'react';

const API = 'http://localhost:5000';

function NetworkView() {
  const [ports, setPorts] = useState([]);
  const [vulns, setVulns] = useState([]);
  const [selectedVuln, setSelectedVuln] = useState(null);
  const [attackPath, setAttackPath] = useState('');
  const [loadingPath, setLoadingPath] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [vulnRes, networkRes] = await Promise.all([
        fetch(`${API}/api/vulnerabilities`),
        fetch(`${API}/api/vulnerabilities/network`)
      ]);
      const vulnData = await vulnRes.json();
      const networkData = await networkRes.json();
      setVulns(vulnData);
      setPorts(networkData || []);
    } catch (err) {
      console.error('Network data fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getAttackPath = async (vuln) => {
    setSelectedVuln(vuln);
    setLoadingPath(true);
    setAttackPath('');
    try {
      const res = await fetch(`${API}/api/chat/attack-path`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vuln)
      });
      const data = await res.json();
      setAttackPath(data.response);
    } catch (err) {
      setAttackPath('Failed to generate attack path. Ensure the AI service is configured.');
    } finally {
      setLoadingPath(false);
    }
  };

  // Group vulns by port
  const portVulns = {};
  vulns.forEach(v => {
    if (v.port) {
      if (!portVulns[v.port]) portVulns[v.port] = [];
      portVulns[v.port].push(v);
    }
  });

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1>Network <span>Insights</span></h1>
          <p className="text-secondary" style={{ marginTop: '0.25rem', fontSize: '0.85rem' }}>
            Open ports, services, and attack path visualization
          </p>
        </div>
      </div>

      {/* Open Ports Grid */}
      <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
        <h3 style={{ marginBottom: '1rem' }}>Discovered Ports & Services</h3>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <div className="spinner spinner-lg"></div>
          </div>
        ) : ports.length > 0 ? (
          <div className="port-grid">
            {ports.map((p, i) => (
              <div key={i} className="port-card" id={`port-card-${p.port}`}>
                <div className="port-number">:{p.port}</div>
                <div className="port-service">{p.service}</div>
                <div className="port-version">{p.version || 'unknown'}</div>
                <div style={{ marginTop: '0.5rem' }}>
                  <span className={`vuln-badge ${p.state === 'open' ? 'badge-high' : 'badge-low'}`} style={{ fontSize: '0.6rem' }}>
                    {p.state}
                  </span>
                </div>
                {portVulns[p.port] && (
                  <div style={{ marginTop: '0.4rem', fontSize: '0.7rem', color: 'var(--severity-critical)' }}>
                    {portVulns[p.port].length} vuln{portVulns[p.port].length > 1 ? 's' : ''}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state" style={{ padding: '2rem' }}>
            <div className="empty-state-icon">🌐</div>
            <p className="empty-state-text">No port data available. Run an Nmap scan to discover network services.</p>
          </div>
        )}
      </div>

      {/* Attack Path Section */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        {/* Vulnerability list for path generation */}
        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>Generate Attack Path</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
            Select a vulnerability to visualize the attacker's exploitation path
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: 400, overflowY: 'auto' }}>
            {vulns.filter(v => v.severity === 'Critical' || v.severity === 'High').map((v, i) => (
              <div
                key={v.id || i}
                className={`finding-card ${selectedVuln?.id === v.id ? 'selected' : ''}`}
                onClick={() => getAttackPath(v)}
                style={selectedVuln?.id === v.id ? { borderColor: 'var(--accent-indigo)', background: 'rgba(99,102,241,0.08)' } : {}}
                id={`attack-path-vuln-${i}`}
              >
                <span className={`vuln-badge badge-${v.severity?.toLowerCase()}`}>{v.severity}</span>
                <span className="finding-title">{v.title}</span>
              </div>
            ))}
            {vulns.filter(v => v.severity === 'Critical' || v.severity === 'High').length === 0 && (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', padding: '1rem' }}>
                No high/critical vulnerabilities found.
              </p>
            )}
          </div>
        </div>

        {/* Attack Path Visualization */}
        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>Attacker Path Map</h3>
          {loadingPath ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem', gap: '1rem' }}>
              <div className="spinner spinner-lg"></div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Generating attack path with AI...</p>
            </div>
          ) : attackPath ? (
            <div style={{ maxHeight: 450, overflowY: 'auto' }}>
              <div className="attack-path">
                {attackPath.split('\n').filter(l => l.trim()).map((line, i) => (
                  <div key={i} className="attack-step glass-card-inset" style={{ animationDelay: `${i * 0.1}s` }}>
                    <p style={{ fontSize: '0.85rem', lineHeight: 1.7, color: 'var(--text-secondary)' }}>{line}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '2rem' }}>
              <div className="empty-state-icon">🗺️</div>
              <p className="empty-state-text">Select a vulnerability from the left panel to generate an attacker path visualization.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default NetworkView;

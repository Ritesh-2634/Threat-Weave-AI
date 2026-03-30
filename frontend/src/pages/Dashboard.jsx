import React, { useState, useEffect } from 'react';

const API = 'http://localhost:5000';

function Dashboard({ onViewVuln }) {
  const [vulns, setVulns] = useState([]);
  const [stats, setStats] = useState({ total: 0, critical: 0, high: 0, medium: 0, low: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedVuln, setSelectedVuln] = useState(null);
  const [latestOnly, setLatestOnly] = useState(true);

  const fetchData = async () => {
    try {
      const [vulnRes, statsRes] = await Promise.all([
        fetch(`${API}/api/vulnerabilities?latest=${latestOnly}`),
        fetch(`${API}/api/vulnerabilities/stats?latest=${latestOnly}`)
      ]);
      const vulnData = await vulnRes.json();
      const statsData = await statsRes.json();
      setVulns(vulnData);
      setStats(statsData);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [latestOnly]);

  const maxCount = Math.max(stats.critical, stats.high, stats.medium, stats.low, 1);

  const severityOrder = { 'Critical': 0, 'High': 1, 'Medium': 2, 'Low': 3 };
  const sortedVulns = [...vulns].sort((a, b) =>
    (severityOrder[a.severity] ?? 4) - (severityOrder[b.severity] ?? 4)
  );

  const threatLevel = stats.critical > 0 ? 'Critical' : stats.high > 0 ? 'High' : stats.medium > 0 ? 'Moderate' : 'Low';
  const threatColor = stats.critical > 0 ? 'var(--severity-critical)' : stats.high > 0 ? 'var(--severity-high)' : stats.medium > 0 ? 'var(--severity-medium)' : 'var(--severity-low)';

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1>Vulnerability <span>Dashboard</span></h1>
          <p className="text-secondary" style={{ marginTop: '0.25rem', fontSize: '0.85rem' }}>
            {latestOnly ? 'Viewing results from the most recent completed scan' : 'Viewing aggregated results from all scans'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div className="glass-card-inset" style={{ padding: '0.35rem 0.75rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
             <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>VIEW:</span>
             <button 
                className={`btn-toggle ${latestOnly ? 'active' : ''}`}
                onClick={() => setLatestOnly(true)}
                style={{ fontSize: '0.7rem', padding: '0.2rem 0.6rem', background: latestOnly ? 'var(--accent-indigo)' : 'transparent', color: latestOnly ? 'white' : 'var(--text-secondary)', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
             >
                LATEST
             </button>
             <button 
                className={`btn-toggle ${!latestOnly ? 'active' : ''}`}
                onClick={() => setLatestOnly(false)}
                style={{ fontSize: '0.7rem', padding: '0.2rem 0.6rem', background: !latestOnly ? 'var(--accent-indigo)' : 'transparent', color: !latestOnly ? 'white' : 'var(--text-secondary)', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
             >
                ALL TIME
             </button>
          </div>
          <button className="btn-secondary" onClick={fetchData} id="dashboard-refresh-btn">
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stat-grid">
        <div className="glass-card stat-card total">
          <div className="stat-label">Total Findings</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="glass-card stat-card critical">
          <div className="stat-label">Critical</div>
          <div className="stat-value">{stats.critical}</div>
        </div>
        <div className="glass-card stat-card high">
          <div className="stat-label">High</div>
          <div className="stat-value">{stats.high}</div>
        </div>
        <div className="glass-card stat-card medium">
          <div className="stat-label">Medium</div>
          <div className="stat-value">{stats.medium}</div>
        </div>
      </div>

      {/* Two-column layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Severity Chart */}
        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <h3 style={{ marginBottom: '0.5rem' }}>Severity Distribution</h3>
          <div className="severity-chart">
            {[
              { key: 'critical', label: 'CRIT', count: stats.critical },
              { key: 'high', label: 'HIGH', count: stats.high },
              { key: 'medium', label: 'MED', count: stats.medium },
              { key: 'low', label: 'LOW', count: stats.low },
            ].map(s => (
              <div key={s.key} className="severity-bar-wrapper">
                <span className="severity-bar-count" style={{ color: `var(--severity-${s.key})` }}>{s.count}</span>
                <div
                  className={`severity-bar ${s.key}`}
                  style={{ height: `${Math.max((s.count / maxCount) * 100, 5)}%` }}
                ></div>
                <span className="severity-bar-label">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Threat Level */}
        <div className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
          <h4 style={{ marginBottom: '1rem' }}>Overall Threat Level</h4>
          <div style={{
            width: 120, height: 120, borderRadius: '50%',
            border: `3px solid ${threatColor}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexDirection: 'column',
            boxShadow: `0 0 30px ${threatColor}33`,
            animation: stats.critical > 0 ? 'pulse-glow 2s infinite' : 'none'
          }}>
            <span style={{ fontSize: '1.5rem', fontWeight: 800, color: threatColor }}>{threatLevel}</span>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Risk Level
            </span>
          </div>
          <div style={{ marginTop: '1rem', textAlign: 'center' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: 220 }}>
              Based on {stats.total} findings across {stats.critical + stats.high} critical/high severity issues
            </p>
          </div>
        </div>
      </div>

      {/* Live Vulnerability Feed */}
      <div className="glass-card" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3>Live Vulnerability Feed</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="status-dot running"></span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Auto-updating</span>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <div className="spinner spinner-lg"></div>
          </div>
        ) : sortedVulns.length === 0 ? (
          <div className="empty-state" style={{ padding: '2rem' }}>
            <p className="empty-state-text">No vulnerabilities detected yet. Run a scan to populate findings.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Tool</th>
                <th>CVE</th>
                <th>Severity</th>
                <th>CVSS</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {sortedVulns.map((v, i) => (
                <tr key={v.id || i} onClick={() => setSelectedVuln(v)} id={`vuln-row-${i}`}>
                  <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{v.title || v.description?.substring(0, 50)}</td>
                  <td><span className={`tool-badge tool-${v.tool || 'manual'}`}>{v.tool || 'manual'}</span></td>
                  <td><span className="font-mono" style={{ fontSize: '0.8rem' }}>{v.cve_id || '—'}</span></td>
                  <td><span className={`vuln-badge badge-${v.severity?.toLowerCase()}`}>{v.severity}</span></td>
                  <td><span className="font-mono">{v.cvss || '—'}</span></td>
                  <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {v.detected_at ? new Date(v.detected_at).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Vulnerability Detail Modal */}
      {selectedVuln && (
        <div className="modal-overlay" onClick={() => setSelectedVuln(null)}>
          <div className="glass-card-elevated modal-content" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedVuln(null)} id="modal-close-btn">×</button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
              <span className={`vuln-badge badge-${selectedVuln.severity?.toLowerCase()}`}>{selectedVuln.severity}</span>
              <h2 style={{ fontSize: '1.15rem' }}>{selectedVuln.title || 'Vulnerability Details'}</h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {selectedVuln.cve_id && (
                <div className="detail-row">
                  <span className="detail-label">CVE ID</span>
                  <span className="detail-value font-mono">{selectedVuln.cve_id}</span>
                </div>
              )}
              <div className="detail-row">
                <span className="detail-label">Tool</span>
                <span className="detail-value"><span className={`tool-badge tool-${selectedVuln.tool || 'manual'}`}>{selectedVuln.tool || 'manual'}</span></span>
              </div>
              <div className="detail-row">
                <span className="detail-label">CVSS Score</span>
                <span className="detail-value font-mono" style={{ fontWeight: 700 }}>{selectedVuln.cvss || 'N/A'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Target</span>
                <span className="detail-value font-mono">{selectedVuln.target || selectedVuln.asset || 'N/A'}</span>
              </div>
              {selectedVuln.port && (
                <div className="detail-row">
                  <span className="detail-label">Port</span>
                  <span className="detail-value font-mono">{selectedVuln.port}</span>
                </div>
              )}
              <div className="detail-row">
                <span className="detail-label">Description</span>
                <span className="detail-value">{selectedVuln.description}</span>
              </div>
              {selectedVuln.evidence && (
                <>
                  <div className="detail-label" style={{ marginTop: '0.5rem' }}>Evidence</div>
                  <div className="evidence-block">{selectedVuln.evidence}</div>
                </>
              )}
              {selectedVuln.remediation && (
                <>
                  <div className="detail-label" style={{ marginTop: '0.5rem' }}>Remediation</div>
                  <div className="detail-value" style={{ lineHeight: 1.7, fontSize: '0.85rem' }}>{selectedVuln.remediation}</div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;

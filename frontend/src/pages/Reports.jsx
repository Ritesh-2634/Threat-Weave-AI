import React, { useState, useEffect } from 'react';

const API = 'http://localhost:5000';

function Reports() {
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedScan, setSelectedScan] = useState(null);
  const [scanResults, setScanResults] = useState(null);
  const [loadingResults, setLoadingResults] = useState(false);

  useEffect(() => {
    fetchScans();
    const interval = setInterval(fetchScans, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchScans = async () => {
    try {
      const res = await fetch(`${API}/api/scan/history`);
      const data = await res.json();
      setScans(data);
    } catch (err) {
      console.error('Failed to fetch scan history:', err);
    } finally {
      setLoading(false);
    }
  };

  const viewScanDetails = async (scan) => {
    setSelectedScan(scan);
    setLoadingResults(true);
    try {
      const res = await fetch(`${API}/api/scan/results/${scan.id}`);
      const data = await res.json();
      setScanResults(data.results);
    } catch (err) {
      console.error('Failed to fetch scan results:', err);
    } finally {
      setLoadingResults(false);
    }
  };

  const downloadReport = (scanId) => {
    const link = document.createElement('a');
    link.href = `${API}/api/scan/export/${scanId}`;
    link.setAttribute('download', `threat_weave_report_${scanId}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1>Scan <span>Reports</span></h1>
          <p className="text-secondary" style={{ marginTop: '0.25rem', fontSize: '0.85rem' }}>
            Scan history and exportable reports
          </p>
        </div>
      </div>

      {/* Scan History */}
      <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
        <h3 style={{ marginBottom: '1rem' }}>Scan History</h3>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <div className="spinner spinner-lg"></div>
          </div>
        ) : scans.length === 0 ? (
          <div className="empty-state" style={{ padding: '2rem' }}>
            <div className="empty-state-icon">📋</div>
            <p className="empty-state-text">No scans have been run yet. Go to the Scanner page to start your first scan.</p>
          </div>
        ) : (
          <div>
            {[...scans].reverse().map((scan, i) => (
              <div key={scan.id || i} className="glass-card report-card" id={`report-card-${i}`}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                    <span className={`status-dot ${scan.status}`}></span>
                    <h3 style={{ fontSize: '1rem', margin: 0 }}>{scan.target}</h3>
                    <span style={{
                      fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase',
                      padding: '0.2rem 0.5rem', borderRadius: '4px',
                      background: scan.status === 'completed' ? 'rgba(99,102,241,0.15)' : 'rgba(16,185,129,0.15)',
                      color: scan.status === 'completed' ? 'var(--accent-indigo)' : 'var(--status-success)',
                    }}>
                      {scan.status}
                    </span>
                  </div>
                  <div className="report-meta">
                    <div className="report-meta-item">
                      <span className="report-meta-label">Scan ID</span>
                      <span className="report-meta-value font-mono" style={{ fontSize: '0.8rem' }}>{scan.id}</span>
                    </div>
                    <div className="report-meta-item">
                      <span className="report-meta-label">Tools</span>
                      <span className="report-meta-value">
                        {scan.tools?.map(t => (
                          <span key={t} className={`tool-badge tool-${t}`} style={{ marginRight: '0.3rem' }}>{t}</span>
                        ))}
                      </span>
                    </div>
                    <div className="report-meta-item">
                      <span className="report-meta-label">Findings</span>
                      <span className="report-meta-value font-mono">{scan.findings_count || 0}</span>
                    </div>
                    <div className="report-meta-item">
                      <span className="report-meta-label">Started</span>
                      <span className="report-meta-value" style={{ fontSize: '0.8rem' }}>
                        {scan.started_at ? new Date(scan.started_at).toLocaleString() : '—'}
                      </span>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                  <button
                    className="btn-secondary"
                    onClick={() => viewScanDetails(scan)}
                    id={`view-report-${i}`}
                  >
                    View Details
                  </button>
                  {scan.status === 'completed' && (
                    <button
                      className="btn-primary"
                      onClick={() => downloadReport(scan.id)}
                      id={`download-report-${i}`}
                    >
                      📥 Export JSON
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scan Detail Modal */}
      {selectedScan && (
        <div className="modal-overlay" onClick={() => { setSelectedScan(null); setScanResults(null); }}>
          <div className="glass-card-elevated modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 750 }}>
            <button className="modal-close" onClick={() => { setSelectedScan(null); setScanResults(null); }}>×</button>

            <h2 style={{ marginBottom: '0.5rem' }}>Scan Report: {selectedScan.target}</h2>
            <p className="text-muted" style={{ fontSize: '0.8rem', marginBottom: '1.5rem' }}>
              ID: {selectedScan.id} · Status: {selectedScan.status}
            </p>

            {loadingResults ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
                <div className="spinner spinner-lg"></div>
              </div>
            ) : scanResults ? (
              <>
                {/* Summary Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1.5rem' }}>
                  {['Critical', 'High', 'Medium', 'Low'].map(sev => {
                    const count = scanResults.vulnerabilities?.filter(v => v.severity === sev).length || 0;
                    return (
                      <div key={sev} className="glass-card-inset" style={{ padding: '0.75rem', textAlign: 'center' }}>
                        <div className="font-mono" style={{
                          fontSize: '1.5rem', fontWeight: 800,
                          color: `var(--severity-${sev.toLowerCase()})`
                        }}>{count}</div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{sev}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Open Ports */}
                {scanResults.ports?.length > 0 && (
                  <div style={{ marginBottom: '1.5rem' }}>
                    <h4 style={{ marginBottom: '0.5rem' }}>Open Ports ({scanResults.ports.length})</h4>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {scanResults.ports.map((p, i) => (
                        <span key={i} className="tool-badge tool-nmap">
                          :{p.port} {p.service}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Vulnerability List */}
                <h4 style={{ marginBottom: '0.5rem' }}>Vulnerabilities ({scanResults.vulnerabilities?.length || 0})</h4>
                <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                  {scanResults.vulnerabilities?.map((v, i) => (
                    <div key={v.id || i} className="finding-card" style={{ marginBottom: '0.5rem' }}>
                      <span className={`vuln-badge badge-${v.severity?.toLowerCase()}`}>{v.severity}</span>
                      <span className="finding-title">{v.title}</span>
                      <span className={`tool-badge tool-${v.tool}`}>{v.tool}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-muted">No results available.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Reports;

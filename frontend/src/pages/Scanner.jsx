import React, { useState, useEffect, useRef } from 'react';

const API = 'http://localhost:5000';

function Scanner({ onScanComplete }) {
  const [target, setTarget] = useState('');
  const [selectedTools, setSelectedTools] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [liveFindings, setLiveFindings] = useState([]);
  const [scanId, setScanId] = useState(null);
  const [scanDone, setScanDone] = useState(false);
  const eventSourceRef = useRef(null);

  const tools = [
    { id: 'nmap', label: 'Nmap', desc: 'Network Discovery' },
    { id: 'nuclei', label: 'Nuclei', desc: 'Template Scanner' },
    { id: 'openvas', label: 'OpenVAS', desc: 'Vuln Assessment' },
    { id: 'all', label: '⟁ All Tools', desc: 'Complete Scan' }
  ];

  const toggleTool = (id) => {
    if (id === 'all') {
      setSelectedTools(selectedTools.includes('all') ? [] : ['all']);
      return;
    }
    setSelectedTools(prev => {
      const filtered = prev.filter(t => t !== 'all');
      return filtered.includes(id) ? filtered.filter(t => t !== id) : [...filtered, id];
    });
  };

  const startScan = async () => {
    if (!target.trim() || selectedTools.length === 0) return;
    setScanning(true);
    setScanDone(false);
    setLiveFindings([]);
    setProgress({ phase: 'Initializing', percent: 0, message: 'Starting scan...', findings_count: 0 });

    try {
      const res = await fetch(`${API}/api/scan/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: target.trim(), tools: selectedTools })
      });
      const data = await res.json();
      setScanId(data.scan_id);

      // Connect to SSE for progress
      const es = new EventSource(`${API}/api/scan/progress/${data.scan_id}`);
      eventSourceRef.current = es;

      es.onmessage = (e) => {
        const event = JSON.parse(e.data);
        setProgress(event);
        if (event.done) {
          es.close();
          setScanning(false);
          setScanDone(true);
          fetchResults(data.scan_id);
        }
      };

      es.onerror = () => {
        es.close();
        setScanning(false);
        setScanDone(true);
        fetchResults(data.scan_id);
      };
    } catch (err) {
      setProgress({ phase: 'Error', percent: 0, message: 'Failed to start scan. Is the backend running?', findings_count: 0 });
      setScanning(false);
    }
  };

  const fetchResults = async (id) => {
    try {
      const res = await fetch(`${API}/api/scan/results/${id}`);
      const data = await res.json();
      setLiveFindings(data.results?.vulnerabilities || []);
      if (onScanComplete) onScanComplete(data);
    } catch (err) {
      console.error('Failed to fetch results:', err);
    }
  };

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) eventSourceRef.current.close();
    };
  }, []);

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1><span>Scanner</span> Interface</h1>
          <p className="text-secondary" style={{ marginTop: '0.25rem', fontSize: '0.85rem' }}>
            Configure and launch vulnerability scans
          </p>
        </div>
      </div>

      {/* Scan Config */}
      <div className="glass-card scan-config" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ marginBottom: '1rem' }}>Target Configuration</h3>
        <div className="scan-target-input">
          <input
            className="input-field"
            type="text"
            placeholder="Enter target URL or IP (e.g., testfire.net)"
            value={target}
            onChange={e => setTarget(e.target.value)}
            disabled={scanning}
            id="scan-target-input"
          />
          <button
            className="btn-primary"
            onClick={startScan}
            disabled={scanning || !target.trim() || selectedTools.length === 0}
            id="scan-start-btn"
            style={{ whiteSpace: 'nowrap', padding: '0.75rem 2rem' }}
          >
            {scanning ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }}></span>
                Scanning...
              </span>
            ) : '▶ Start Scan'}
          </button>
        </div>

        <h4 style={{ marginBottom: '0.75rem' }}>Select Tools</h4>
        <div className="tool-chips">
          {tools.map(t => (
            <div
              key={t.id}
              className={`tool-chip ${selectedTools.includes(t.id) ? 'selected' : ''}`}
              onClick={() => !scanning && toggleTool(t.id)}
              id={`tool-chip-${t.id}`}
            >
              <strong>{t.label}</strong>
              <span style={{ color: 'var(--text-muted)', marginLeft: '0.4rem', fontSize: '0.8rem' }}>{t.desc}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Progress */}
      {progress && (
        <div className="glass-card animate-fade-in-up" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
                {progress.phase}
              </span>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                {progress.message}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className="font-mono" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-indigo)' }}>
                {progress.percent}%
              </span>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                {progress.findings_count} findings
              </p>
            </div>
          </div>
          <div className="progress-bar-container">
            <div className="progress-bar-fill" style={{ width: `${progress.percent}%` }}></div>
          </div>
        </div>
      )}

      {/* Live Findings */}
      {(liveFindings.length > 0) && (
        <div className="glass-card animate-fade-in-up" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3>Scan Results</h3>
            <span className="font-mono text-secondary" style={{ fontSize: '0.8rem' }}>
              {liveFindings.length} vulnerabilities found
            </span>
          </div>
          <div className="scan-results-live">
            {liveFindings.map((f, i) => (
              <div key={f.id || i} className="finding-card">
                <span className={`vuln-badge badge-${f.severity?.toLowerCase()}`}>{f.severity}</span>
                <span className="finding-title">{f.title}</span>
                <div className="finding-meta">
                  <span className={`tool-badge tool-${f.tool}`}>{f.tool}</span>
                  {f.cve_id && <span className="font-mono text-muted" style={{ fontSize: '0.75rem' }}>{f.cve_id}</span>}
                </div>
              </div>
            ))}
          </div>
          {scanDone && scanId && (
            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.75rem' }}>
              <a
                href={`${API}/api/scan/export/${scanId}`}
                className="btn-secondary"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                download
                id="export-scan-btn"
              >
                📥 Export JSON Report
              </a>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!progress && !scanning && liveFindings.length === 0 && (
        <div className="glass-card">
          <div className="empty-state">
            <div className="empty-state-icon">🔍</div>
            <p className="empty-state-text">
              Enter a target URL and select scanning tools to begin vulnerability assessment.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Scanner;

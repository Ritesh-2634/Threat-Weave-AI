import React, { useState, useRef, useEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const API = 'http://localhost:5000';

function AIAnalyst() {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hello! I\'m your AI Security Analyst powered by Google Gemini. Ask me about vulnerabilities, remediation strategies, or security best practices. I have access to your scan data for context-aware responses.' }
  ]);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const quickActions = [
    { label: '🛡️ How to fix SQL injection?', query: 'How to fix SQL injection vulnerabilities? Provide detailed steps.' },
    { label: '🔍 Summarize findings', query: 'Summarize all current vulnerability findings with their severity levels.' },
    { label: '⚠️ Critical vulns overview', query: 'List and explain all critical severity vulnerabilities found.' },
    { label: '🔐 Security hardening tips', query: 'What are the top security hardening recommendations based on current findings?' },
    { label: '📊 Risk assessment', query: 'Provide a risk assessment based on the current vulnerability data.' },
    { label: '🌐 Network security advice', query: 'What network security improvements should be made based on open ports found?' },
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (text) => {
    const q = typeof text === 'string' ? text : query;
    if (!q.trim()) return;

    const newMessages = [...messages, { role: 'user', content: q }];
    setMessages([...newMessages, { role: 'assistant', content: "", pending: true }]);
    setQuery('');
    setLoading(true);

    try {
      const res = await fetch(`${API}/api/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, history: newMessages.slice(-6) })
      });
      
      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let assistantMessage = "";
      let buffer = "";
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        
        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
            const msg = buffer.substring(0, boundary);
            buffer = buffer.substring(boundary + 2);
            
            const lines = msg.split('\n');
            for (const line of lines) {
                 if (line.startsWith('data: ')) {
                     const dataStr = line.substring(6).trim();
                     if (!dataStr) continue;
                     try {
                         const data = JSON.parse(dataStr);
                         if (data.type === 'chunk' || data.type === 'error' || data.type === 'retry') {
                             if (data.type === 'retry') {
                                 assistantMessage += `\n\n*Rate limit reached. Retrying in ${data.wait} seconds (Attempt ${data.attempt} of ${data.max})...*\n\n`;
                             } else {
                                 assistantMessage += data.content;
                             }
                             setMessages(prev => {
                                 const updated = [...prev];
                                 updated[updated.length - 1] = { role: 'assistant', content: assistantMessage, pending: true };
                                 return updated;
                             });
                         } else if (data.type === 'done') {
                             setMessages(prev => {
                                 const updated = [...prev];
                                 updated[updated.length - 1] = { role: 'assistant', content: assistantMessage, pending: false };
                                 return updated;
                             });
                         }
                     } catch (e) {}
                 }
            }
            boundary = buffer.indexOf('\n\n');
        }
      }
    } catch (err) {
      setMessages(prev => {
         const updated = [...prev];
         updated[updated.length - 1] = { role: 'assistant', content: 'Error connecting to AI stream.', pending: false };
         return updated;
      });
    } finally {
      setLoading(false);
      setMessages(prev => {
         const updated = [...prev];
         if (updated[updated.length - 1].pending) {
             updated[updated.length - 1].pending = false;
         }
         return updated;
      });
    }
  };

  const handleRemediation = async (title) => {
    const remMsg = `Get detailed remediation steps for: ${title}`;
    const newMessages = [...messages, { role: 'user', content: remMsg }];
    setMessages(newMessages);
    setLoading(true);

    try {
      const res = await fetch(`${API}/api/chat/remediation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title })
      });
      const data = await res.json();
      setMessages([...newMessages, { role: 'assistant', content: data.response }]);
    } catch (err) {
      setMessages([...newMessages, { role: 'assistant', content: 'Failed to get remediation guidance.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1>AI <span>Analyst</span></h1>
          <p className="text-secondary" style={{ marginTop: '0.25rem', fontSize: '0.85rem' }}>
            Intelligent security guidance powered by Google Gemini
          </p>
        </div>
      </div>

      <div className="glass-card chat-container">
        {/* Messages */}
        <div className="chat-messages" id="chat-messages">
          {messages.map((m, i) => (
            <div key={i} className={`chat-bubble ${m.role}`}>
              {m.role === 'user' ? (
                <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.content}</div>
              ) : (
                <div className="markdown-content">
                  <Markdown remarkPlugins={[remarkGfm]}>
                    {m.content || ' '}
                  </Markdown>
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="chat-bubble assistant" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }}></div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>AI is analyzing...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Actions */}
        <div className="quick-actions" style={{ paddingBottom: '0.5rem' }}>
          {quickActions.map((qa, i) => (
            <button
              key={i}
              className="quick-action-btn"
              onClick={() => handleSend(qa.query)}
              disabled={loading}
              id={`quick-action-${i}`}
            >
              {qa.label}
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="chat-input-area">
          <input
            className="input-field"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Ask about vulnerabilities, remediation, or security best practices..."
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
            disabled={loading}
            id="ai-chat-input"
          />
          <button
            className="btn-primary"
            onClick={() => handleSend()}
            disabled={loading || !query.trim()}
            id="ai-chat-send"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

export default AIAnalyst;

import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { MarkdownBlock } from './MarkdownBlock';

export function TransitAssistant({ journey }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState(null);
  const endRef = useRef(null);

  const defaultGreeting = `Hello! I am your MetriGo AI assistant for **${journey.city}**. I have calculated the rates for your ride from **${journey.originName}** to **${journey.destName}**. Ask me anything about the routes, bus numbers, metro directions, traffic status, or cab/auto cost details!`;

  useEffect(() => {
    let active = true;
    setLoadingHistory(true);

    api
      .listChat(journey.id)
      .then((rows) => {
        if (active) setMessages(rows);
      })
      .catch(() => {
        if (active) setMessages([]);
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [journey.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const sendText = async (text) => {
    const clean = text.trim();
    if (!clean || loading) return;

    setInput('');
    setLoading(true);
    setError(null);

    const optimisticUser = {
      id: `temp_${Date.now()}`,
      workspaceId: journey.workspaceId,
      journeyId: journey.id,
      role: 'user',
      content: clean,
      provider: 'local-engine',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await api.sendChat({
        journeyId: journey.id,
        message: clean,
      });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        res.userMessage,
        res.assistantMessage,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setError(err.message || 'Failed to get assistant response.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    try {
      setError(null);
      await api.clearChat(journey.id);
      setMessages([]);
    } catch (err) {
      setError(err.message || 'Failed to clear chat history.');
    }
  };

  return (
    <div className="negotiator-panel">
      <div className="chat-header" style={{ background: 'rgba(191, 90, 242, 0.08)' }}>
        <div
          className="driver-avatar"
          style={{ background: 'var(--accent-cyan)', border: '2px solid var(--accent-cyan)' }}
        >
          🤖
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ fontSize: '15px', color: 'var(--accent-cyan)' }}>MetriGo AI Travel Assistant</h3>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            Ask routes, bus route details, metro stops, or dynamic fares
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="canvas-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Trash2 size={11} /> Clear
            </button>
          )}
        </div>
      </div>

      <div className="chat-messages">
        {!loadingHistory && messages.length === 0 && (
          <div className="chat-bubble driver">
            <MarkdownBlock text={defaultGreeting} />
          </div>
        )}

        {loadingHistory ? (
          <div className="chat-bubble driver" style={{ opacity: 0.7 }}>
            Loading saved messages...
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`chat-bubble ${m.role === 'user' ? 'user' : 'driver'}`}>
              {m.role === 'user' ? <p>{m.content}</p> : <MarkdownBlock text={m.content} />}
            </div>
          ))
        )}

        {loading && (
          <div className="chat-bubble driver" style={{ display: 'flex', gap: '6px', opacity: 0.75 }}>
            <Sparkles size={14} className="spin" style={{ color: 'var(--accent-cyan)' }} />
            <span>Analyzing transit routes...</span>
          </div>
        )}

        {error && (
          <div style={{ color: 'var(--accent-red)', fontSize: '12.5px' }}>⚠️ {error}</div>
        )}
        <div ref={endRef} />
      </div>

      {messages.length === 0 && !loadingHistory && (
        <div style={{ padding: '0 20px', display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
          <button
            type="button"
            className="ai-tab"
            onClick={() => sendText('How do I go by Metro or Local train?')}
          >
            🚇 Metro Route?
          </button>
          <button
            type="button"
            className="ai-tab"
            onClick={() => sendText('Which local bus options run between here?')}
          >
            🚌 Local Buses?
          </button>
          <button
            type="button"
            className="ai-tab"
            onClick={() => sendText('Give me a brief cost comparison between auto and cab.')}
          >
            💰 Compare Costs
          </button>
          <button
            type="button"
            className="ai-tab"
            onClick={() => sendText('How do current traffic delays or weather affect this route?')}
          >
            ⚠️ Traffic &amp; Weather
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendText(input);
        }}
        className="chat-input-area"
      >
        <input
          type="text"
          className="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question about your route or fares..."
          disabled={loading}
          required
        />
        <button
          type="submit"
          className="btn-send"
          style={{ background: 'var(--accent-cyan)', color: '#fff' }}
          disabled={loading || !input.trim()}
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

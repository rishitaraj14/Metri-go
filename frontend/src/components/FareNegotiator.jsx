import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { RotateCcw, Send, UserCheck, XCircle } from 'lucide-react';
import { api, formatCurrency } from '../services/api';

function getBargainVerdict(score) {
  if (score >= 90) {
    return {
      label: 'Street Master!',
      color: 'var(--accent-green)',
      text: 'Fantastic deal! You bargained smoothly right down to the fair street rate.',
    };
  }
  if (score >= 70) {
    return {
      label: 'Bargain Pro',
      color: 'var(--accent-cyan)',
      text: 'Good job! You paid a very fair street rate. Solid negotiation success.',
    };
  }
  if (score >= 50) {
    return {
      label: 'Average Commuter',
      color: 'var(--accent-yellow)',
      text: 'Not bad, though pushing closer to the meter baseline saves even more.',
    };
  }
  return {
    label: 'Tourist Tax Paid',
    color: 'var(--accent-red)',
    text: 'You settled well above the local range! Try negotiating harder next round.',
  };
}

export function FareNegotiator({ journey }) {
  const [session, setSession] = useState(null);
  const [offerText, setOfferText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const endRef = useRef(null);

  const startNewSession = async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await api.negotiate({ journeyId: journey.id, reset: true });
      setSession(s);
    } catch (err) {
      setError(err.message || 'Failed to start negotiation practice session.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    startNewSession();
  }, [journey.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.messages.length, loading]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!session || !offerText.trim() || loading || session.status !== 'negotiating') return;
    const text = offerText.trim();
    setOfferText('');
    setLoading(true);
    setError(null);

    try {
      const updated = await api.negotiate({
        journeyId: journey.id,
        sessionId: session.sessionId,
        offerText: text,
      });
      setSession(updated);
      if (updated.status === 'accepted') {
        confetti({
          particleCount: 120,
          spread: 75,
          origin: { y: 0.6 },
        });
      }
    } catch (err) {
      setError(err.message || 'Failed to submit counter-offer.');
    } finally {
      setLoading(false);
    }
  };

  const f = journey.fares;
  const sym = f.currencySymbol;
  const cc = f.currencyCode;
  const verdict =
    session?.bargainScore !== null && session?.bargainScore !== undefined
      ? getBargainVerdict(session.bargainScore)
      : null;

  return (
    <div className="negotiator-panel">
      <div className="chat-header">
        <div className="driver-avatar">🛺</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ fontSize: '15px', color: 'var(--accent-yellow)' }}>
            {session?.driverName || 'Auto Fare Coach'}
          </h3>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            {session?.status === 'accepted'
              ? '🤝 Deal Locked!'
              : session?.status === 'rejected'
              ? '❌ Driver Walked Away'
              : `🟢 Meter: ${formatCurrency(f.auto.official, sym, cc)} · Fair range: ${formatCurrency(f.auto.streetMin, sym, cc)}–${formatCurrency(f.auto.streetMax, sym, cc)}`}
          </span>
        </div>
        <button
          type="button"
          onClick={startNewSession}
          disabled={loading}
          className="canvas-btn"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
        >
          <RotateCcw size={12} /> Reset
        </button>
      </div>

      {(!session || session.status === 'negotiating') && (
        <>
          <div className="chat-messages">
            {session?.messages.map((m, idx) => (
              <div key={idx} className={`chat-bubble ${m.role === 'user' ? 'user' : 'driver'}`}>
                {m.content}
              </div>
            ))}
            {loading && (
              <div className="chat-bubble driver" style={{ opacity: 0.6 }}>
                Thinking...
              </div>
            )}
            {error && <div style={{ color: 'var(--accent-red)', fontSize: '12px' }}>⚠️ {error}</div>}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSubmit} className="chat-input-area">
            <input
              type="text"
              className="chat-input"
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              placeholder={`Offer an amount (e.g. ${Math.round(f.auto.streetMin)})`}
              disabled={loading}
              required
            />
            <button type="submit" className="btn-send" disabled={loading || !offerText.trim()}>
              <Send size={16} />
            </button>
          </form>
        </>
      )}

      {session?.status === 'accepted' && (
        <div className="chat-messages" style={{ justifyContent: 'center' }}>
          <div className="negotiation-result glass-panel" style={{ padding: '30px', margin: '20px' }}>
            <div style={{ color: 'var(--accent-green)', display: 'flex', justifyContent: 'center' }}>
              <UserCheck size={48} />
            </div>
            <h2 style={{ fontSize: '20px', margin: '10px 0' }}>Deal Accepted!</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Final agreed fare for your trip:
            </p>
            <div style={{ fontSize: '32px', fontWeight: '800', margin: '5px 0' }}>
              {formatCurrency(session.finalFare, sym, cc)}
            </div>

            {verdict && (
              <>
                <div className="score-badge">{session.bargainScore}%</div>
                <div style={{ fontWeight: '600', color: verdict.color, fontSize: '15px' }}>
                  {verdict.label}
                </div>
                <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '5px' }}>
                  {verdict.text}
                </p>
              </>
            )}

            <button
              type="button"
              onClick={startNewSession}
              className="btn-primary"
              style={{
                marginTop: '20px',
                background: 'rgba(255,255,255,0.05)',
                color: 'var(--text-primary)',
                border: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <RotateCcw size={16} /> Negotiate Again
            </button>
          </div>
        </div>
      )}

      {session?.status === 'rejected' && (
        <div className="chat-messages" style={{ justifyContent: 'center' }}>
          <div className="negotiation-result glass-panel" style={{ padding: '30px', margin: '20px' }}>
            <div style={{ color: 'var(--accent-red)', display: 'flex', justifyContent: 'center' }}>
              <XCircle size={48} />
            </div>
            <h2 style={{ fontSize: '20px', margin: '10px 0' }}>Driver Walked Away!</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '0 10px' }}>
              You bargained too low relative to the official meter rate. Reset and try a closer offer.
            </p>

            <button
              type="button"
              onClick={startNewSession}
              className="btn-primary"
              style={{ marginTop: '20px', background: 'var(--accent-yellow)', color: '#000' }}
            >
              <RotateCcw size={16} /> Try Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

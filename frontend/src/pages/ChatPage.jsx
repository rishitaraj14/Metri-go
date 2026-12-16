import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bot, Handshake, MapPin, Navigation } from 'lucide-react';
import { FareNegotiator } from '../components/FareNegotiator';
import { TransitAssistant } from '../components/TransitAssistant';
import { useTransit } from '../context/TransitContext';
import { formatCurrency } from '../services/api';

export function ChatPage() {
  const { activeJourney: journey, journeys, setActiveJourney } = useTransit();
  const [panelTab, setPanelTab] = useState('copilot');

  const getCleanName = (query) => (query || '').split(',')[0].trim();

  if (!journey) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 'calc(100vh - 80px)',
          gap: '15px',
          padding: '20px',
          textAlign: 'center',
        }}
      >
        <h2>No Active Journey Planned</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px' }}>
          Please go to Plan Journey and calculate a route first.
        </p>
        <Link to="/plan" className="btn-primary" style={{ textDecoration: 'none' }}>
          <ArrowLeft size={16} /> Plan a Commute
        </Link>
      </div>
    );
  }

  const f = journey.fares;
  const sym = f.currencySymbol;
  const cc = f.currencyCode;

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[400px_1fr]"
      style={{
        gap: '20px',
        maxWidth: '1600px',
        margin: '0 auto',
        padding: '20px',
        height: 'calc(100vh - 20px)',
      }}
    >
      {/* Left Column: Commute Summary */}
      <div
        className="glass-panel"
        style={{
          padding: '25px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
          height: '100%',
          overflowY: 'auto',
        }}
      >
        <Link
          to="/results"
          style={{
            textDecoration: 'none',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '13px',
          }}
        >
          <ArrowLeft size={14} /> Back to Fares &amp; Map
        </Link>

        <div>
          <h2 style={{ fontSize: '20px', color: 'var(--accent-cyan)' }}>Commute Summary</h2>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Reference values for AI context</p>
        </div>

        {journeys.length > 1 && (
          <div className="input-group">
            <label>Active Journey</label>
            <select
              className="search-input"
              style={{ paddingLeft: '12px', fontSize: '12.5px', background: 'rgba(9,9,15,0.9)' }}
              value={journey.id}
              onChange={(e) => {
                const found = journeys.find((j) => j.id === e.target.value);
                if (found) setActiveJourney(found);
              }}
            >
              {journeys.map((j) => (
                <option key={j.id} value={j.id} style={{ background: '#12121e' }}>
                  {j.city}: {j.originName} → {j.destName}
                </option>
              ))}
            </select>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '15px',
            background: 'rgba(255,255,255,0.02)',
            padding: '15px',
            borderRadius: '10px',
            border: '1px solid rgba(255,255,255,0.04)',
          }}
        >
          <div style={{ display: 'flex', gap: '10px' }}>
            <MapPin size={16} style={{ color: 'var(--accent-cyan)', marginTop: '2px', flexShrink: 0 }} />
            <div>
              <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>STARTING POINT</span>
              <p style={{ fontSize: '13px', fontWeight: '500' }}>{getCleanName(journey.originName)}</p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <Navigation size={16} style={{ color: '#ff4757', marginTop: '2px', flexShrink: 0 }} />
            <div>
              <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>DESTINATION</span>
              <p style={{ fontSize: '13px', fontWeight: '500' }}>{getCleanName(journey.destName)}</p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h3
            style={{
              fontSize: '13px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'var(--text-secondary)',
            }}
          >
            Computed Rates ({journey.distanceKm} km · {journey.durationMin}m)
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '13px',
                borderBottom: '1px solid rgba(255,255,255,0.05)',
                paddingBottom: '6px',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>🛺 {f.auto.label}:</span>
              <strong>
                {formatCurrency(f.auto.streetMin, sym, cc)} - {formatCurrency(f.auto.streetMax, sym, cc)}
              </strong>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '13px',
                borderBottom: '1px solid rgba(255,255,255,0.05)',
                paddingBottom: '6px',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>🚗 Cab (Standard):</span>
              <strong>{formatCurrency(f.cab.hatchback, sym, cc)}</strong>
            </div>

            {f.hasMetro && f.public.metro !== null && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '13px',
                  borderBottom: '1px solid rgba(255,255,255,0.05)',
                  paddingBottom: '6px',
                }}
              >
                <span style={{ color: 'var(--text-secondary)' }}>🚇 Metro Ticket:</span>
                <strong>{formatCurrency(f.public.metro, sym, cc)}</strong>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '13px',
                borderBottom: '1px solid rgba(255,255,255,0.05)',
                paddingBottom: '6px',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>🚌 {f.public.busSystem}:</span>
              <strong>{formatCurrency(f.public.bus, sym, cc)}</strong>
            </div>
          </div>
        </div>

        {/* Mode Switch */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto' }}>
          <button
            type="button"
            onClick={() => setPanelTab('copilot')}
            className={`sidebar-link ${panelTab === 'copilot' ? 'active' : ''}`}
            style={{ width: '100%', cursor: 'pointer', border: '1px solid var(--panel-border)' }}
          >
            <Bot size={16} /> AI Travel Assistant
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('negotiator')}
            className={`sidebar-link ${panelTab === 'negotiator' ? 'active' : ''}`}
            style={{ width: '100%', cursor: 'pointer', border: '1px solid var(--panel-border)' }}
          >
            <Handshake size={16} /> Auto Negotiation Coach
          </button>
        </div>
      </div>

      {/* Right Column: AI Travel Assistant OR Negotiation Coach */}
      <div className="glass-panel" style={{ height: '100%', overflow: 'hidden', minHeight: '500px' }}>
        {panelTab === 'copilot' ? (
          <TransitAssistant journey={journey} />
        ) : (
          <FareNegotiator journey={journey} />
        )}
      </div>
    </div>
  );
}

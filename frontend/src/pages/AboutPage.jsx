import React, { useMemo, useState } from 'react';
import { Bot, Cpu, Globe, RefreshCw, Search, Zap } from 'lucide-react';
import { useTransit } from '../context/TransitContext';

export function AboutPage() {
  const { cities, health, refreshHealth } = useTransit();
  const [query, setQuery] = useState('');
  const [metroOnly, setMetroOnly] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cities.filter((c) => {
      if (metroOnly && !c.hasMetro) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.currencyCode.toLowerCase().includes(q) ||
        (c.metroSystemName || '').toLowerCase().includes(q)
      );
    });
  }, [cities, query, metroOnly]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshHealth();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: '1050px',
        margin: '0 auto',
        padding: '40px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '28px',
      }}
    >
      <div className="glass-panel" style={{ padding: '36px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <h1
            style={{
              fontSize: '32px',
              fontWeight: '800',
              background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-blue))',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            About MetriGo
          </h1>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="canvas-btn"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px' }}
          >
            <RefreshCw size={12} className={refreshing ? 'spin' : ''} />
            <span>{health?.status === 'ok' ? 'Live Stack Healthy' : 'Refresh Health'}</span>
          </button>
        </div>
        <p style={{ fontSize: '15px', color: '#d1d5db', lineHeight: '1.6' }}>
          MetriGo is a full-stack MERN transit intelligence platform built for Indian and global
          cities. It compares official public transit metrics and real-world street negotiation
          fares with live spatial routing, weather pricing adjustments, and conversational AI.
        </p>
      </div>

      <h2 style={{ fontSize: '22px', borderBottom: '1px solid var(--panel-border)', paddingBottom: '10px' }}>
        Core Engineering Features
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-panel" style={{ padding: '25px', display: 'flex', gap: '15px' }}>
          <div style={{ color: 'var(--accent-cyan)' }}>
            <Globe size={28} />
          </div>
          <div>
            <h4 style={{ fontSize: '16px', marginBottom: '6px' }}>Spatial Routing &amp; GIS</h4>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Uses Google Places &amp; Routes API v2 with Photon/Nominatim + OSRM fallbacks for
              accurate coordinates, live traffic delays, and transit legs.
            </p>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '25px', display: 'flex', gap: '15px' }}>
          <div style={{ color: 'var(--accent-cyan)' }}>
            <Cpu size={28} />
          </div>
          <div>
            <h4 style={{ fontSize: '16px', marginBottom: '6px' }}>Generative AI Orchestration</h4>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Uses the configured Gemini API for route analysis and Q&amp;A, with a deterministic
              local transit engine as a fallback.
            </p>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '25px', display: 'flex', gap: '15px' }}>
          <div style={{ color: 'var(--accent-cyan)' }}>
            <Zap size={28} />
          </div>
          <div>
            <h4 style={{ fontSize: '16px', marginBottom: '6px' }}>Three.js 3D WebGL Drive</h4>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Renders interactive Three.js low-poly auto-rickshaws and cabs driving on a continuous
              physical loop with live speed controls.
            </p>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '25px', display: 'flex', gap: '15px' }}>
          <div style={{ color: 'var(--accent-cyan)' }}>
            <Bot size={28} />
          </div>
          <div>
            <h4 style={{ fontSize: '16px', marginBottom: '6px' }}>Multi-Modal Fare Matrices</h4>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Calculates hatchback/sedan/SUV cabs, official meters vs street auto ranges, metro
              rail slabs, municipal buses, and Open-Meteo weather surges.
            </p>
          </div>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
        <h3 style={{ fontSize: '16px' }}>MERN Stack Details</h3>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {[
            'MongoDB Atlas + Mongoose',
            'Express.js MVC',
            'React 18 + Context',
            'Node.js 20+',
            'Vite',
            'Three.js (WebGL)',
            'Leaflet Map',
          ].map((tag) => (
            <span
              key={tag}
              style={{
                fontSize: '12px',
                background: 'rgba(255,255,255,0.05)',
                padding: '4px 12px',
                borderRadius: '15px',
                border: '1px solid var(--panel-border)',
              }}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* City Directory */}
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div>
            <h3 style={{ fontSize: '16px', color: 'var(--accent-cyan)' }}>
              Calibrated City Coverage ({filteredCities.length})
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Other global cities can also be resolved dynamically inside Plan Journey
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={metroOnly}
                onChange={(e) => setMetroOnly(e.target.checked)}
                style={{ accentColor: '#bf5af2' }}
              />
              Metro only
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={13}
                style={{
                  position: 'absolute',
                  left: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-secondary)',
                }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search city..."
                className="search-input"
                style={{ padding: '7px 12px 7px 30px', fontSize: '12px', width: '190px' }}
              />
            </div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--panel-border)', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '8px 6px' }}>City</th>
                <th style={{ padding: '8px 6px' }}>Country</th>
                <th style={{ padding: '8px 6px' }}>Currency</th>
                <th style={{ padding: '8px 6px' }}>Metro / Rail</th>
                <th style={{ padding: '8px 6px' }}>Bus Network</th>
              </tr>
            </thead>
            <tbody>
              {filteredCities.map((c) => (
                <tr key={c.name} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  <td style={{ padding: '9px 6px', fontWeight: 600 }}>{c.name}</td>
                  <td style={{ padding: '9px 6px', color: 'var(--text-secondary)' }}>{c.country}</td>
                  <td style={{ padding: '9px 6px', color: 'var(--text-secondary)' }}>
                    {c.currencyCode} ({c.currencySymbol.trim()})
                  </td>
                  <td style={{ padding: '9px 6px' }}>
                    {c.hasMetro ? (
                      <span style={{ color: 'var(--accent-cyan)' }}>{c.metroSystemName}</span>
                    ) : (
                      <span style={{ color: 'rgba(255,255,255,0.3)' }}>None</span>
                    )}
                  </td>
                  <td style={{ padding: '9px 6px', color: 'var(--text-secondary)' }}>{c.busSystemName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

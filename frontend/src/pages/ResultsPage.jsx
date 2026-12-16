import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Car, CloudRain, Flame, Loader, MessageSquareCode, Sparkles, Sun } from 'lucide-react';
import { InteractiveMap } from '../components/InteractiveMap';
import { MarkdownBlock } from '../components/MarkdownBlock';
import { useTransit } from '../context/TransitContext';
import { formatCurrency } from '../services/api';

export function ResultsPage() {
  const navigate = useNavigate();
  const { activeJourney: journey, health, selectMode, refreshInsights } = useTransit();

  const [activeTab, setActiveTab] = useState('transit');
  const [mapMode, setMapMode] = useState('drive');
  const [enhancingAi, setEnhancingAi] = useState(false);
  const [aiError, setAiError] = useState(null);

  useEffect(() => {
    setActiveTab('transit');
    setMapMode('drive');
    setAiError(null);
  }, [journey?.id]);

  useEffect(() => {
    if (
      !journey ||
      journey.insights.provider === 'gemini' ||
      !health?.geminiConfigured
    ) {
      return;
    }

    let active = true;
    setEnhancingAi(true);
    refreshInsights(journey.id)
      .catch((err) => {
        if (active) setAiError(err.message || 'Could not refresh the Gemini AI brief.');
      })
      .finally(() => {
        if (active) setEnhancingAi(false);
      });

    return () => {
      active = false;
    };
  }, [journey?.id, health?.geminiConfigured, refreshInsights]);

  const handleRefreshInsights = async () => {
    if (!journey || enhancingAi) return;
    setEnhancingAi(true);
    setAiError(null);
    try {
      await refreshInsights(journey.id);
    } catch (err) {
      setAiError(err.message || 'Could not refresh the Gemini AI brief.');
    } finally {
      setEnhancingAi(false);
    }
  };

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
  const transitItinerary = journey.route.transitItinerary ?? null;
  const displayedPath =
    mapMode === 'transit' && transitItinerary && transitItinerary.path.length > 0
      ? transitItinerary.path
      : journey.route.path;

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[480px_1fr]"
      style={{
        gap: '20px',
        maxWidth: '1600px',
        margin: '0 auto',
        padding: '20px',
        height: 'calc(100vh - 20px)',
      }}
    >
      {/* Left panel: Fares breakdown & AI guide */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%' }}>
        <div style={{ padding: '18px 20px 12px 20px', borderBottom: '1px solid var(--panel-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <button
              type="button"
              onClick={() => navigate('/plan')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '13px',
              }}
            >
              <ArrowLeft size={14} /> Back to Search
            </button>
            {journey.weather && (
              <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                {journey.weather.isRainy ? (
                  <CloudRain size={13} style={{ color: 'var(--accent-cyan)' }} />
                ) : (
                  <Sun size={13} style={{ color: 'var(--accent-yellow)' }} />
                )}
                {journey.weather.temperatureC}°C {journey.weather.condition}
              </span>
            )}
          </div>

          <div style={{ fontSize: '12px', color: 'var(--accent-cyan)', marginBottom: '6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {journey.originName} ➔ {journey.destName}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Est. Distance
              </span>
              <h4 style={{ fontSize: '18px', fontWeight: 'bold' }}>{journey.distanceKm} km</h4>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontSize: '10px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Est. Travel Time
              </span>
              <h4 style={{ fontSize: '18px', fontWeight: 'bold' }}>
                {journey.durationMin} mins
                {f.trafficDelayMin ? (
                  <span style={{ fontSize: '11px', color: 'var(--accent-yellow)', marginLeft: '6px' }}>
                    (+{f.trafficDelayMin}m delay)
                  </span>
                ) : null}
              </h4>
            </div>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <h3 style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--accent-cyan)' }}>
            Estimated Fares ({f.timeSlotApplied} · {f.surgeMultiplier}x)
          </h3>

          <div className="fare-grid">
            <button
              type="button"
              className={`fare-card ${journey.selectedMode === 'auto' ? 'auto-active' : ''}`}
              onClick={() => selectMode(journey.id, 'auto')}
            >
              <div className="fare-header">
                <span className="fare-name">{f.auto.label}</span>
                <span style={{ fontSize: '16px' }}>🛺</span>
              </div>
              <div className="fare-price">
                {formatCurrency(f.auto.streetMin, sym, cc)} - {formatCurrency(f.auto.streetMax, sym, cc)}
              </div>
              <span className="fare-desc">Govt. meter: {formatCurrency(f.auto.official, sym, cc)}</span>
            </button>

            <button
              type="button"
              className={`fare-card ${journey.selectedMode === 'cab' ? 'active' : ''}`}
              onClick={() => selectMode(journey.id, 'cab')}
            >
              <div className="fare-header">
                <span className="fare-name">Cab (Standard)</span>
                <Car size={16} style={{ color: 'var(--accent-cyan)' }} />
              </div>
              <div className="fare-price">{formatCurrency(f.cab.hatchback, sym, cc)}</div>
              <span className="fare-desc">
                Sedan: {formatCurrency(f.cab.sedan, sym, cc)} | SUV: {formatCurrency(f.cab.suv, sym, cc)}
              </span>
            </button>

            {f.hasMetro && f.public.metro !== null && (
              <button
                type="button"
                className={`fare-card ${journey.selectedMode === 'metro' ? 'active' : ''}`}
                onClick={() => selectMode(journey.id, 'metro')}
              >
                <div className="fare-header">
                  <span className="fare-name">{f.public.metroSystem || 'Metro Rail'}</span>
                  <span style={{ fontSize: '16px' }}>🚇</span>
                </div>
                <div className="fare-price">{formatCurrency(f.public.metro, sym, cc)}</div>
                <span className="fare-desc">Single journey fare</span>
              </button>
            )}

            <button
              type="button"
              className={`fare-card ${journey.selectedMode === 'bus' ? 'active' : ''}`}
              onClick={() => selectMode(journey.id, 'bus')}
            >
              <div className="fare-header">
                <span className="fare-name">{f.public.busSystem}</span>
                <span style={{ fontSize: '16px' }}>🚌</span>
              </div>
              <div className="fare-price">{formatCurrency(f.public.bus, sym, cc)}</div>
              <span className="fare-desc">Local bus route ticketing</span>
            </button>
          </div>

          {!f.hasMetro && (
            <div
              style={{
                padding: '12px 16px',
                background: 'rgba(255,255,255,0.04)',
                borderRadius: '12px',
                border: '1px solid rgba(255,255,255,0.08)',
                color: 'var(--text-secondary)',
                fontSize: '13px',
              }}
            >
              {journey.city} does not currently have metro service. Bus, street taxi/auto, and
              rideshare estimates are shown.
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate('/chat')}
            className="btn-primary"
            style={{
              background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-blue))',
              border: 'none',
              color: '#fff',
              fontWeight: 'bold',
            }}
          >
            <MessageSquareCode size={18} /> Ask AI Travel Assistant
          </button>

          <div className="glass-panel ai-section" style={{ margin: '4px 0 0 0' }}>
            <div className="ai-header" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Flame size={18} style={{ color: 'var(--accent-cyan)' }} />
                <h3 style={{ fontSize: '14px' }}>MetriGo Smart Insights</h3>
              </div>
              {health?.geminiConfigured && (
                <button
                  type="button"
                  onClick={handleRefreshInsights}
                  disabled={enhancingAi}
                  className="canvas-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  {enhancingAi ? <Loader size={11} className="spin" /> : <Sparkles size={11} />}
                  <span>
                    {enhancingAi
                      ? 'Generating...'
                      : journey.insights.provider === 'gemini'
                      ? 'Refresh Gemini'
                      : 'Gemini Brief'}
                  </span>
                </button>
              )}
            </div>

            <div className="ai-tabs">
              <button
                type="button"
                className={`ai-tab ${activeTab === 'transit' ? 'active' : ''}`}
                onClick={() => setActiveTab('transit')}
              >
                Transit Guide
              </button>
              <button
                type="button"
                className={`ai-tab ${activeTab === 'road' ? 'active' : ''}`}
                onClick={() => setActiveTab('road')}
              >
                Road/Traffic
              </button>
              <button
                type="button"
                className={`ai-tab ${activeTab === 'tips' ? 'active' : ''}`}
                onClick={() => setActiveTab('tips')}
              >
                Local Tips
              </button>
              {transitItinerary && transitItinerary.legs.length > 0 && (
                <button
                  type="button"
                  className={`ai-tab ${activeTab === 'legs' ? 'active' : ''}`}
                  onClick={() => setActiveTab('legs')}
                >
                  Transit Steps
                </button>
              )}
              <button
                type="button"
                className={`ai-tab ${activeTab === 'steps' ? 'active' : ''}`}
                onClick={() => setActiveTab('steps')}
              >
                Directions ({journey.route.steps.length})
              </button>
            </div>

            {aiError && (
              <div style={{ color: 'var(--accent-yellow)', fontSize: '12px', marginBottom: '10px' }}>
                {aiError}
              </div>
            )}

            {activeTab === 'transit' && <MarkdownBlock text={journey.insights.localTransitGuide} />}
            {activeTab === 'road' && <MarkdownBlock text={journey.insights.roadAdvisory} />}
            {activeTab === 'tips' && <MarkdownBlock text={journey.insights.timeSensitiveTips} />}
            {activeTab === 'legs' && transitItinerary && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {transitItinerary.legs.map((leg, i) => (
                  <div
                    key={i}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: 'rgba(255,255,255,0.03)',
                      fontSize: '12px',
                    }}
                  >
                    <strong style={{ color: 'var(--accent-cyan)' }}>
                      {leg.mode === 'TRANSIT' ? leg.lineName || leg.vehicleType : 'WALK'}
                    </strong>
                    {' · '}
                    <span>{leg.instruction}</span>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {leg.durationMin}m · {leg.distanceMeters} m
                    </div>
                  </div>
                ))}
              </div>
            )}
            {activeTab === 'steps' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto' }}>
                {journey.route.steps.map((s, idx) => (
                  <div key={idx} style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                    <span>
                      <strong style={{ color: 'var(--accent-cyan)' }}>{idx + 1}.</strong> {s.instruction}
                    </span>
                    <span style={{ flexShrink: 0 }}>{s.distanceMeters} m</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right panel: Route map */}
      <div className="glass-panel" style={{ overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column', minHeight: '420px' }}>
        {transitItinerary && transitItinerary.path.length > 0 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '10px 16px',
              borderBottom: '1px solid var(--panel-border)',
              fontSize: '12px',
            }}
          >
            <span style={{ color: 'var(--text-secondary)' }}>Route Layer</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setMapMode('drive')}
                className={`ai-tab ${mapMode === 'drive' ? 'active' : ''}`}
              >
                Driving ({journey.durationMin}m)
              </button>
              <button
                type="button"
                onClick={() => setMapMode('transit')}
                className={`ai-tab ${mapMode === 'transit' ? 'active' : ''}`}
              >
                Transit ({transitItinerary.durationMin}m)
              </button>
            </div>
          </div>
        )}
        <div style={{ flex: 1, minHeight: 0 }}>
          <InteractiveMap
            startCoords={journey.originCoords}
            endCoords={journey.destCoords}
            originLabel={journey.originName}
            destLabel={journey.destName}
            routePath={displayedPath}
            nearbyStops={journey.route.nearbyStops}
          />
        </div>
      </div>
    </div>
  );
}

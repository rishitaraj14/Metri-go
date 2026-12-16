import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Download, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { useTransit } from '../context/TransitContext';
import { formatCurrency } from '../services/api';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    workspace,
    updateWorkspace,
    journeys,
    analytics,
    cities,
    city,
    bootstrapping,
    selectJourneyToView,
    togglePin,
    deleteJourney,
  } = useTransit();

  const [filterText, setFilterText] = useState('');
  const [wsName, setWsName] = useState(workspace?.name || 'Commute Workspace');
  const [defaultCity, setDefaultCity] = useState(workspace?.defaultCity || 'Chennai');
  const [savingWs, setSavingWs] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [wsError, setWsError] = useState(null);

  useEffect(() => {
    if (workspace) {
      setWsName(workspace.name);
      setDefaultCity(workspace.defaultCity);
    }
  }, [workspace]);

  const getCleanName = (query) => (query || '').split(',')[0].trim();

  const formatDate = (isoString) =>
    new Date(isoString).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const filteredJourneys = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return journeys;
    return journeys.filter(
      (j) =>
        j.city.toLowerCase().includes(q) ||
        j.originName.toLowerCase().includes(q) ||
        j.destName.toLowerCase().includes(q)
    );
  }, [journeys, filterText]);

  const totalCommutes = analytics.totalJourneys;
  const activeCurrencySymbol = journeys[0]?.currencySymbol || '₹';
  const activeCurrencyCode = journeys[0]?.currencyCode || 'INR';

  const averageAutoFare = useMemo(() => {
    if (!journeys.length) return 0;
    return Math.round(
      journeys.reduce((acc, curr) => acc + (curr.fares?.auto?.streetMin || 0), 0) / journeys.length
    );
  }, [journeys]);

  const totalSavings = useMemo(() => {
    if (!journeys.length) return 0;
    return Math.round(
      journeys.reduce((acc, curr) => acc + (curr.fares?.savingsVsCab || 0), 0)
    );
  }, [journeys]);

  const openJourney = (item) => {
    selectJourneyToView(item);
    navigate('/results');
  };

  const escapeCsvCell = (val) => {
    const str = String(val ?? '');
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportCsv = () => {
    if (!journeys.length) return;
    const headers = [
      'Date',
      'City',
      'Country',
      'Origin',
      'Destination',
      'DistanceKm',
      'DurationMin',
      'Currency',
      'RecommendedMode',
      'CabStandard',
      'AutoStreetMin',
      'Metro',
      'Bus',
    ];
    const rows = journeys.map((j) => [
      j.createdAt,
      escapeCsvCell(j.city),
      escapeCsvCell(j.country),
      escapeCsvCell(j.originName),
      escapeCsvCell(j.destName),
      j.distanceKm,
      j.durationMin,
      j.currencyCode,
      j.recommendedMode,
      j.fares.cab.hatchback,
      j.fares.auto.streetMin,
      j.fares.public.metro ?? '',
      j.fares.public.bus,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `metrigo-routes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleWorkspaceSave = async (e) => {
    e.preventDefault();
    setSavingWs(true);
    setWsError(null);
    try {
      await updateWorkspace({ name: wsName, defaultCity });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch (err) {
      setWsError(err.message || 'Failed to save workspace preferences.');
    } finally {
      setSavingWs(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: '1400px',
        margin: '0 auto',
        padding: '30px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '30px',
      }}
    >
      {/* Dashboard Title & Headline */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
        <div>
          <h1
            style={{
              fontSize: '28px',
              fontWeight: '800',
              background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-blue))',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Transit Analytics Dashboard
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Overview of saved commutes, average transit fares, and shortcut intelligence.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/plan')}
          className="btn-primary"
          style={{ padding: '10px 20px', fontSize: '14px', borderRadius: '8px' }}
        >
          <Plus size={16} /> Plan New Journey
        </button>
      </div>

      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            Total Journeys Analysed
          </span>
          <div
            style={{
              fontSize: '32px',
              fontWeight: '800',
              fontFamily: 'var(--font-display)',
              color: 'var(--accent-cyan)',
            }}
          >
            {totalCommutes}
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            {analytics.totalDistanceKm} km stored in MongoDB
          </span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            Avg. Auto Rickshaw Cost
          </span>
          <div
            style={{
              fontSize: '32px',
              fontWeight: '800',
              fontFamily: 'var(--font-display)',
              color: 'var(--accent-yellow)',
            }}
          >
            {formatCurrency(averageAutoFare, activeCurrencySymbol, activeCurrencyCode)}
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Realistic street rate average</span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            Potential Transit Savings
          </span>
          <div
            style={{
              fontSize: '32px',
              fontWeight: '800',
              fontFamily: 'var(--font-display)',
              color: 'var(--accent-green)',
            }}
          >
            {formatCurrency(totalSavings, activeCurrencySymbol, activeCurrencyCode)}
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            Savings by choosing public transit over cabs
          </span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            Active City Context
          </span>
          <div
            style={{
              fontSize: '28px',
              fontWeight: '800',
              fontFamily: 'var(--font-display)',
              color: '#fff',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {city}
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Current localized routing rules</span>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-7 items-start">
        {/* Left Column: Saved Journeys Table */}
        <div className="glass-panel" style={{ padding: '25px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <h3 style={{ fontSize: '16px', color: 'var(--accent-cyan)' }}>Saved Journeys History</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ position: 'relative' }}>
                <Search
                  size={13}
                  style={{
                    position: 'absolute',
                    left: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-secondary)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter routes..."
                  className="search-input"
                  style={{ padding: '6px 10px 6px 30px', fontSize: '12px', width: '165px' }}
                />
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!journeys.length}
                className="canvas-btn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px' }}
              >
                <Download size={12} /> CSV
              </button>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            {bootstrapping ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
                Loading saved commutes...
              </div>
            ) : filteredJourneys.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
                📂 {journeys.length === 0 ? 'No saved commutes found. Select "Plan New Journey" to get started!' : 'No commutes match your filter.'}
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--panel-border)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '10px 5px' }}>City</th>
                    <th style={{ padding: '10px 5px' }}>Origin ➔ Destination</th>
                    <th style={{ padding: '10px 5px' }}>Distance</th>
                    <th style={{ padding: '10px 5px' }}>Fares (Auto / Cab)</th>
                    <th style={{ padding: '10px 5px' }}>Date</th>
                    <th style={{ padding: '10px 5px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJourneys.slice(0, 8).map((item) => (
                    <tr key={item.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                      <td style={{ padding: '12px 5px' }}>
                        <span
                          style={{
                            fontSize: '10.5px',
                            background: 'rgba(255,255,255,0.06)',
                            padding: '2px 7px',
                            borderRadius: '4px',
                          }}
                        >
                          {item.city}
                        </span>
                      </td>
                      <td style={{ padding: '12px 5px', fontWeight: '500' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {item.isPinned && <Pin size={11} style={{ color: 'var(--accent-yellow)', flexShrink: 0 }} />}
                          <span>
                            {getCleanName(item.originName)} ➔ {getCleanName(item.destName)}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '12px 5px', color: 'var(--text-secondary)' }}>{item.distanceKm} km</td>
                      <td style={{ padding: '12px 5px', color: 'var(--accent-cyan)' }}>
                        {formatCurrency(item.fares.auto.streetMin, item.currencySymbol, item.currencyCode)} /{' '}
                        {formatCurrency(item.fares.cab.hatchback, item.currencySymbol, item.currencyCode)}
                      </td>
                      <td style={{ padding: '12px 5px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                        {formatDate(item.createdAt)}
                      </td>
                      <td style={{ padding: '12px 5px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            onClick={() => openJourney(item)}
                            className="canvas-btn"
                            style={{
                              padding: '3px 8px',
                              borderRadius: '4px',
                              borderColor: 'var(--accent-cyan)',
                              color: 'var(--accent-cyan)',
                            }}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={(e) => togglePin(item, e)}
                            className="canvas-btn"
                            title={item.isPinned ? 'Unpin' : 'Pin'}
                            style={{
                              padding: '3px 6px',
                              borderRadius: '4px',
                              borderColor: item.isPinned ? 'var(--accent-yellow)' : undefined,
                              color: item.isPinned ? 'var(--accent-yellow)' : undefined,
                            }}
                          >
                            <Pin size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => deleteJourney(item.id, e)}
                            className="canvas-btn"
                            style={{
                              padding: '3px 8px',
                              borderRadius: '4px',
                              borderColor: 'var(--accent-red)',
                              color: 'var(--accent-red)',
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right Column: Cost Efficiency & Workspace Preferences */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="glass-panel" style={{ padding: '25px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <h3 style={{ fontSize: '16px', color: 'var(--accent-cyan)' }}>Commute Cost Efficiency</h3>

            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              Comparison of transport modes on cost efficiency metrics for your mapped routes.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                  <span>🚇 Metro Train</span>
                  <strong style={{ color: 'var(--accent-green)' }}>95% Efficient</strong>
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: '95%',
                      background: 'linear-gradient(90deg, #10b981, #059669)',
                      borderRadius: '4px',
                    }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                  <span>🚌 Local Municipal Bus</span>
                  <strong style={{ color: 'var(--accent-green)' }}>85% Efficient</strong>
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: '85%',
                      background: 'linear-gradient(90deg, #10b981, #bf5af2)',
                      borderRadius: '4px',
                    }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                  <span>🛺 Auto-Rickshaw (Negotiated)</span>
                  <strong style={{ color: 'var(--accent-yellow)' }}>60% Efficient</strong>
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: '60%',
                      background: 'linear-gradient(90deg, var(--accent-yellow), #d97706)',
                      borderRadius: '4px',
                    }}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                  <span>🚕 Cab Hatchback</span>
                  <strong style={{ color: 'var(--accent-red)' }}>40% Efficient</strong>
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: '40%',
                      background: 'linear-gradient(90deg, var(--accent-red), #b91c1c)',
                      borderRadius: '4px',
                    }}
                  />
                </div>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(191, 90, 242, 0.06)',
                border: '1px solid rgba(191, 90, 242, 0.2)',
                borderRadius: '8px',
                padding: '14px',
                display: 'flex',
                gap: '10px',
              }}
            >
              <div style={{ color: 'var(--accent-cyan)', fontSize: '20px' }}>💡</div>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                <strong>MetriGo AI Suggestion:</strong> In <strong>{city}</strong>, choosing Metro or
                public bus on mid-to-long corridors yields substantial savings over rideshare cabs.
              </p>
            </div>
          </div>

          {/* Workspace Preferences */}
          <form
            onSubmit={handleWorkspaceSave}
            className="glass-panel"
            style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}
          >
            <h3 style={{ fontSize: '15px', color: 'var(--accent-cyan)' }}>Workspace Preferences</h3>
            <div className="input-group">
              <label>Workspace Name</label>
              <input
                type="text"
                className="search-input"
                style={{ paddingLeft: '12px' }}
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                required
              />
            </div>

            <div className="input-group">
              <label>Default Map City</label>
              <select
                className="search-input"
                style={{ paddingLeft: '12px', background: 'rgba(9, 9, 15, 0.9)' }}
                value={defaultCity}
                onChange={(e) => setDefaultCity(e.target.value)}
              >
                {cities.map((c) => (
                  <option key={c.name} value={c.name} style={{ background: '#12121e' }}>
                    {c.name} ({c.currencyCode})
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" disabled={savingWs} className="btn-secondary">
              {savedNotice ? (
                <>
                  <Check size={14} style={{ color: 'var(--accent-green)' }} /> Saved
                </>
              ) : (
                <span>{savingWs ? 'Saving...' : 'Save Preferences'}</span>
              )}
            </button>

            {wsError && (
              <div style={{ color: 'var(--accent-red)', fontSize: '12px' }}>⚠️ {wsError}</div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

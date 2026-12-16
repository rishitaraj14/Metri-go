import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  Loader,
  MapPin,
  Navigation,
  Trash2,
} from 'lucide-react';
import { ThreeCanvas } from '../components/ThreeCanvas';
import { useTransit } from '../context/TransitContext';
import { api } from '../services/api';

const TIME_SLOTS = [
  { id: 'now', label: 'Leave Now' },
  { id: 'offpeak', label: 'Off-Peak' },
  { id: 'peak', label: 'Peak Rush' },
  { id: 'night', label: 'Night (1.25x)' },
];

export function PlanPage() {
  const navigate = useNavigate();
  const {
    cities,
    city,
    setCity,
    originQuery,
    setOriginQuery,
    destQuery,
    setDestQuery,
    originCoords,
    setOriginCoords,
    destCoords,
    setDestCoords,
    savedPlaces,
    createPlace,
    deletePlace,
    planRoute,
    planning: loading,
    planError: error,
    setPlanError,
  } = useTransit();

  const clearError = () => setPlanError(null);

  const [cityInput, setCityInput] = useState(city);
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [resolvingCity, setResolvingCity] = useState(false);
  const [activeCityProfile, setActiveCityProfile] = useState(
    () => cities.find((c) => c.name.toLowerCase() === city.toLowerCase()) || null
  );

  const [timeSlot, setTimeSlot] = useState('now');
  const [originSuggestions, setOriginSuggestions] = useState([]);
  const [destSuggestions, setDestSuggestions] = useState([]);
  const [showOriginMenu, setShowOriginMenu] = useState(false);
  const [showDestMenu, setShowDestMenu] = useState(false);
  const [originPlaceId, setOriginPlaceId] = useState(null);
  const [destPlaceId, setDestPlaceId] = useState(null);
  const [localError, setLocalError] = useState(null);

  const [placeLabel, setPlaceLabel] = useState('Office');
  const [savingPlace, setSavingPlace] = useState(false);

  const originTimer = useRef(null);
  const destTimer = useRef(null);

  useEffect(() => {
    const matched = cities.find((c) => c.name.toLowerCase() === city.toLowerCase());
    if (matched) {
      setActiveCityProfile(matched);
    } else {
      setActiveCityProfile((prev) =>
        prev && prev.name.toLowerCase() === city.toLowerCase() ? prev : null
      );
    }
    setCityInput(city);
  }, [city, cities]);

  useEffect(() => {
    return () => {
      if (originTimer.current) window.clearTimeout(originTimer.current);
      if (destTimer.current) window.clearTimeout(destTimer.current);
    };
  }, []);

  const filteredCities = cities.filter(
    (c) =>
      c.name.toLowerCase().includes(cityInput.toLowerCase()) ||
      c.country.toLowerCase().includes(cityInput.toLowerCase())
  );

  const handleCitySelect = (c) => {
    clearError();
    setCity(c.name);
    setCityInput(c.name);
    setActiveCityProfile(c);
    setOriginQuery(c.defaultStart);
    setDestQuery(c.defaultEnd);
    setOriginCoords(null);
    setDestCoords(null);
    setOriginPlaceId(null);
    setDestPlaceId(null);
    setOriginSuggestions([]);
    setDestSuggestions([]);
    setShowCityDropdown(false);
    setLocalError(null);
  };

  const handleDynamicCityResolve = async (name) => {
    if (!name.trim()) return;
    setResolvingCity(true);
    setLocalError(null);
    try {
      const resolved = await api.resolveCity(name.trim());
      setCity(resolved.name);
      setCityInput(resolved.name);
      setActiveCityProfile(resolved);
      setOriginQuery(resolved.defaultStart);
      setDestQuery(resolved.defaultEnd);
      setOriginCoords(null);
      setDestCoords(null);
      setOriginPlaceId(null);
      setDestPlaceId(null);
    } catch (err) {
      setLocalError(err.message || 'Unable to locate city on map.');
    } finally {
      setResolvingCity(false);
      setShowCityDropdown(false);
    }
  };

  const triggerGeocode = (query, target, timerRef) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      if (target === 'origin') setOriginSuggestions([]);
      else setDestSuggestions([]);
      return;
    }

    timerRef.current = window.setTimeout(async () => {
      try {
        const results = await api.geocode({
          q: trimmed,
          city,
          lat: activeCityProfile?.lat,
          lon: activeCityProfile?.lon,
          limit: 6,
        });
        if (target === 'origin') setOriginSuggestions(results);
        else setDestSuggestions(results);
      } catch {
        // Ignore transient autocomplete error
      }
    }, 280);
  };

  const handlePickSuggestion = async (target, s) => {
    const formatted = s.subtitle ? `${s.label}, ${s.subtitle}` : s.label;
    if (target === 'origin') {
      setOriginQuery(formatted);
      setOriginPlaceId(s.placeId || null);
      setShowOriginMenu(false);
      if (Number.isFinite(s.lat) && Number.isFinite(s.lon)) {
        setOriginCoords([s.lat, s.lon]);
      } else if (s.placeId) {
        setOriginCoords(null);
        try {
          const details = await api.resolvePlace(s.placeId);
          setOriginCoords([details.lat, details.lon]);
        } catch {
          // Resolved on submit
        }
      }
    } else {
      setDestQuery(formatted);
      setDestPlaceId(s.placeId || null);
      setShowDestMenu(false);
      if (Number.isFinite(s.lat) && Number.isFinite(s.lon)) {
        setDestCoords([s.lat, s.lon]);
      } else if (s.placeId) {
        setDestCoords(null);
        try {
          const details = await api.resolvePlace(s.placeId);
          setDestCoords([details.lat, details.lon]);
        } catch {
          // Resolved on submit
        }
      }
    }
  };

  const handleSwapEndpoints = () => {
    clearError();
    const prevQ = originQuery;
    const prevC = originCoords;
    const prevP = originPlaceId;
    setOriginQuery(destQuery);
    setOriginCoords(destCoords);
    setOriginPlaceId(destPlaceId);
    setDestQuery(prevQ);
    setDestCoords(prevC);
    setDestPlaceId(prevP);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const cleanOrigin = originQuery.trim();
    const cleanDest = destQuery.trim();
    if (!cleanOrigin || !cleanDest) {
      setLocalError('Both starting point and destination are required.');
      return;
    }

    let finalCity = city;
    const query = cityInput.trim();
    if (query.toLowerCase() !== city.toLowerCase()) {
      const match = cities.find((c) => c.name.toLowerCase() === query.toLowerCase());
      if (match) {
        finalCity = match.name;
        setCity(match.name);
        setActiveCityProfile(match);
      } else {
        setResolvingCity(true);
        try {
          const resolved = await api.resolveCity(query);
          finalCity = resolved.name;
          setCity(resolved.name);
          setActiveCityProfile(resolved);
        } catch (err) {
          setLocalError(err.message || `City "${query}" could not be located.`);
          setResolvingCity(false);
          return;
        }
        setResolvingCity(false);
      }
    }

    try {
      await planRoute({
        city: finalCity,
        originName: originQuery,
        destName: destQuery,
        originCoords,
        destCoords,
        originPlaceId,
        destPlaceId,
        timeSlot,
      });
      navigate('/results');
    } catch {
      // Surface via context error
    }
  };

  const handleSaveDestinationAsPlace = async () => {
    if (!destQuery.trim() || !placeLabel.trim()) return;
    setSavingPlace(true);
    setLocalError(null);
    try {
      await createPlace({
        label: placeLabel.trim(),
        city,
        address: destQuery.trim(),
        lat: destCoords?.[0],
        lon: destCoords?.[1],
      });
    } catch (err) {
      setLocalError(err.message || 'Could not save map stop.');
    } finally {
      setSavingPlace(false);
    }
  };

  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr]"
      style={{
        gap: '32px',
        maxWidth: '1600px',
        margin: '0 auto',
        padding: '24px 20px',
        minHeight: 'calc(100vh - 40px)',
        alignItems: 'center',
      }}
    >
      {/* Left Panel: Search Form */}
      <div className="glass-panel" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
          <div>
            <h1
              style={{
                fontSize: '32px',
                fontWeight: '800',
                background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-blue))',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Navigate Smart.
            </h1>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '5px', lineHeight: 1.5 }}>
              Calculate transport fares, check Metro/Bus routes, and compare live traffic and
              weather estimates.
            </p>
          </div>
          {activeCityProfile && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '4px 9px',
                borderRadius: '8px',
                border: '1px solid var(--panel-border)',
                background: 'rgba(255,255,255,0.04)',
                color: 'var(--accent-cyan)',
                flexShrink: 0,
              }}
            >
              {activeCityProfile.currencyCode} ({activeCityProfile.currencySymbol.trim()})
            </span>
          )}
        </div>

        <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* City select dropdown input */}
          <div className="input-group">
            <label>Select City</label>
            <div className="input-wrapper">
              <Navigation className="input-icon" size={16} style={{ transform: 'rotate(45deg)' }} />
              <input
                type="text"
                className="search-input"
                style={{ paddingRight: '38px' }}
                value={cityInput}
                onChange={(e) => {
                  clearError();
                  setLocalError(null);
                  setCityInput(e.target.value);
                  setShowCityDropdown(true);
                }}
                onFocus={() => setShowCityDropdown(true)}
                onBlur={() =>
                  window.setTimeout(() => {
                    const query = cityInput.trim();
                    if (query) {
                      const match = cities.find((c) => c.name.toLowerCase() === query.toLowerCase());
                      if (match && match.name !== city) handleCitySelect(match);
                    } else {
                      setCityInput(city);
                    }
                    setShowCityDropdown(false);
                  }, 200)
                }
                placeholder="Type to search city... (e.g. Chennai)"
                required
                disabled={resolvingCity}
              />
              {resolvingCity ? (
                <Loader className="input-icon spin" size={16} style={{ left: 'auto', right: '12px' }} />
              ) : (
                <ChevronDown
                  size={16}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                  onClick={() => setShowCityDropdown(!showCityDropdown)}
                />
              )}
            </div>

            {showCityDropdown && (
              <div className="autocomplete-dropdown">
                {filteredCities.map((c) => (
                  <div
                    key={c.name}
                    className="autocomplete-item"
                    onMouseDown={() => handleCitySelect(c)}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <span>
                      {c.name}{' '}
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>({c.country})</span>
                    </span>
                    {city === c.name && <Check size={14} style={{ color: 'var(--accent-cyan)' }} />}
                  </div>
                ))}

                {cityInput.trim().length > 0 &&
                  !filteredCities.some((c) => c.name.toLowerCase() === cityInput.trim().toLowerCase()) && (
                    <div
                      className="autocomplete-item"
                      onMouseDown={() => handleDynamicCityResolve(cityInput.trim())}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: 'var(--accent-cyan)',
                        fontWeight: 'bold',
                      }}
                    >
                      🔍 Search &amp; calculate for &quot;{cityInput.trim()}&quot;...
                    </div>
                  )}
              </div>
            )}
          </div>

          {/* Starting Point */}
          <div className="input-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label>Starting Point</label>
              <button
                type="button"
                onClick={handleSwapEndpoints}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  fontSize: '11.5px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <ArrowUpDown size={11} /> Swap
              </button>
            </div>
            <div className="input-wrapper">
              <MapPin className="input-icon" size={16} />
              <input
                type="text"
                className="search-input"
                value={originQuery}
                onChange={(e) => {
                  const v = e.target.value;
                  clearError();
                  setLocalError(null);
                  setOriginQuery(v);
                  setOriginCoords(null);
                  setOriginPlaceId(null);
                  setShowOriginMenu(true);
                  triggerGeocode(v, 'origin', originTimer);
                }}
                onFocus={() => setShowOriginMenu(true)}
                onBlur={() => window.setTimeout(() => setShowOriginMenu(false), 200)}
                placeholder={`E.g., Station, ${city}`}
                required
              />
            </div>

            {showOriginMenu && originSuggestions.length > 0 && (
              <div className="autocomplete-dropdown" style={{ zIndex: 1001 }}>
                {originSuggestions.map((s) => (
                  <div
                    key={s.id}
                    className="autocomplete-item"
                    onMouseDown={() => handlePickSuggestion('origin', s)}
                  >
                    <div>📍 {s.label}</div>
                    {s.subtitle && (
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{s.subtitle}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Destination */}
          <div className="input-group">
            <label>Destination</label>
            <div className="input-wrapper">
              <Navigation className="input-icon" size={16} />
              <input
                type="text"
                className="search-input"
                value={destQuery}
                onChange={(e) => {
                  const v = e.target.value;
                  clearError();
                  setLocalError(null);
                  setDestQuery(v);
                  setDestCoords(null);
                  setDestPlaceId(null);
                  setShowDestMenu(true);
                  triggerGeocode(v, 'dest', destTimer);
                }}
                onFocus={() => setShowDestMenu(true)}
                onBlur={() => window.setTimeout(() => setShowDestMenu(false), 200)}
                placeholder={`E.g., Bus Stand, ${city}`}
                required
              />
            </div>

            {showDestMenu && destSuggestions.length > 0 && (
              <div className="autocomplete-dropdown" style={{ zIndex: 1001 }}>
                {destSuggestions.map((s) => (
                  <div
                    key={s.id}
                    className="autocomplete-item"
                    onMouseDown={() => handlePickSuggestion('dest', s)}
                  >
                    <div>📍 {s.label}</div>
                    {s.subtitle && (
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{s.subtitle}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Departure Time Window */}
          <div className="input-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Clock size={12} /> Departure Time
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setTimeSlot(slot.id)}
                  className={`ai-tab ${timeSlot === slot.id ? 'active' : ''}`}
                  style={{ borderRadius: '8px', padding: '7px 6px', textAlign: 'center' }}
                >
                  {slot.label}
                </button>
              ))}
            </div>
          </div>

          {/* Popular Places Quick Chips */}
          {activeCityProfile && activeCityProfile.popularPlaces.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {activeCityProfile.popularPlaces.slice(0, 5).map((place) => (
                <button
                  key={place}
                  type="button"
                  onClick={() => {
                    setDestQuery(`${place}, ${activeCityProfile.name}`);
                    setDestCoords(null);
                    setDestPlaceId(null);
                  }}
                  className="canvas-btn"
                  style={{ borderRadius: '14px', padding: '4px 10px' }}
                >
                  {place}
                </button>
              ))}
            </div>
          )}

          <button type="submit" className="btn-primary" style={{ padding: '16px' }} disabled={loading || resolvingCity}>
            {loading ? 'Analyzing Routes...' : 'Calculate Transit Fares'} <ArrowRight size={18} />
          </button>

          {(localError || error) && (
            <div
              style={{
                color: 'var(--accent-red)',
                fontSize: '13px',
                textAlign: 'center',
                background: 'rgba(239, 68, 68, 0.12)',
                padding: '10px',
                borderRadius: '8px',
              }}
            >
              ⚠️ {localError || error}
            </div>
          )}
        </form>
      </div>

      {/* Right Panel: 3D Scene, Why MetriGo, and Saved Stops */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <ThreeCanvas mode="auto" />

        <div className="glass-panel" style={{ padding: '26px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h3 style={{ color: 'var(--accent-cyan)', fontSize: '18px' }}>Why MetriGo?</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            <p>
              🚦 <strong style={{ color: 'var(--text-primary)' }}>Dynamic street fare engines:</strong>{' '}
              MetriGo projects realistic negotiated street prices alongside official meter rates and
              rideshare estimates.
            </p>
            <p>
              🚇 <strong style={{ color: 'var(--text-primary)' }}>Cross-modal transit advice:</strong>{' '}
              Computes cabs, autos, metro connections, and municipal bus fares concurrently.
            </p>
            <p>
              🤖 <strong style={{ color: 'var(--text-primary)' }}>AI Chat &amp; Coach:</strong> Ask
              route queries in natural language or practice bargaining before you ride.
            </p>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#fff' }}>Saved Map Stops</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="text"
                value={placeLabel}
                onChange={(e) => setPlaceLabel(e.target.value)}
                placeholder="Label"
                className="search-input"
                style={{ padding: '6px 10px', width: '105px', fontSize: '12px' }}
              />
              <button
                type="button"
                onClick={handleSaveDestinationAsPlace}
                disabled={savingPlace || !destQuery.trim()}
                className="canvas-btn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px' }}
              >
                <Bookmark size={12} /> {savingPlace ? 'Saving...' : 'Save Dest'}
              </button>
            </div>
          </div>

          {savedPlaces.length === 0 ? (
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Save frequent places (Home, Office, Airport) for quick origin/destination fill.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px' }}>
              {savedPlaces.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--panel-border)',
                    fontSize: '12px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {p.label} <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>· {p.city}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {p.address}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                    <button
                      type="button"
                      className="canvas-btn"
                      onClick={() => {
                        setCity(p.city);
                        setOriginQuery(p.address);
                        setOriginCoords([p.lat, p.lon]);
                        setOriginPlaceId(null);
                      }}
                    >
                      From
                    </button>
                    <button
                      type="button"
                      className="canvas-btn"
                      onClick={() => {
                        setCity(p.city);
                        setDestQuery(p.address);
                        setDestCoords([p.lat, p.lon]);
                        setDestPlaceId(null);
                      }}
                    >
                      To
                    </button>
                    <button
                      type="button"
                      className="canvas-btn"
                      style={{ color: 'var(--accent-red)' }}
                      onClick={() => deletePlace(p.id)}
                      title="Delete saved stop"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

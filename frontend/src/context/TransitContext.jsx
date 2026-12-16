import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

const TransitContext = createContext(null);

const EMPTY_ANALYTICS = {
  totalJourneys: 0,
  totalDistanceKm: 0,
  avgDurationMin: 0,
  modeCounts: {},
};

export function TransitProvider({ children }) {
  const [workspace, setWorkspace] = useState(null);
  const [health, setHealth] = useState(null);
  const [cities, setCities] = useState([]);
  const [journeys, setJourneys] = useState([]);
  const [analytics, setAnalytics] = useState(EMPTY_ANALYTICS);
  const [savedPlaces, setSavedPlaces] = useState([]);
  const [activeJourney, setActiveJourney] = useState(null);

  const [city, setCity] = useState('Chennai');
  const [originQuery, setOriginQuery] = useState('Anna Nagar, Chennai');
  const [destQuery, setDestQuery] = useState('T Nagar, Chennai');
  const [originCoords, setOriginCoords] = useState(null);
  const [destCoords, setDestCoords] = useState(null);

  const [bootstrapping, setBootstrapping] = useState(true);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState(null);
  const [actionError, setActionError] = useState(null);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await api.getHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }, []);

  const refreshJourneys = useCallback(async () => {
    const res = await api.listJourneys();
    setJourneys(res.journeys);
    setAnalytics(res.analytics);
    return res.journeys;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setBootstrapping(true);

    Promise.all([
      api.getWorkspace(),
      api.getCities(),
      api.listJourneys(),
      api.listPlaces(),
      api.getHealth().catch(() => null),
    ])
      .then(([ws, cityList, journeyPayload, places, h]) => {
        if (cancelled) return;
        setWorkspace(ws);
        setCities(cityList);
        setJourneys(journeyPayload.journeys);
        setAnalytics(journeyPayload.analytics);
        setSavedPlaces(places);
        setHealth(h);

        const defaultProfile = cityList.find(
          (c) => c.name.toLowerCase() === ws.defaultCity.toLowerCase()
        );
        if (defaultProfile) {
          setCity(defaultProfile.name);
          setOriginQuery(defaultProfile.defaultStart);
          setDestQuery(defaultProfile.defaultEnd);
        }

        setActiveJourney(journeyPayload.journeys[0] || null);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Failed to initialize workspace:', err);
        setActionError('Unable to reach the transit server. Check your connection.');
      })
      .finally(() => {
        if (!cancelled) setBootstrapping(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const updateWorkspace = useCallback(async (updates) => {
    const updated = await api.updateWorkspace(updates);
    setWorkspace(updated);
    return updated;
  }, []);

  const planRoute = useCallback(
    async (params) => {
      setPlanning(true);
      setPlanError(null);
      setActionError(null);
      try {
        const created = await api.planRoute(params);
        setActiveJourney(created);
        setOriginCoords(created.originCoords);
        setDestCoords(created.destCoords);
        await Promise.all([refreshJourneys(), refreshHealth()]);
        return created;
      } catch (err) {
        setPlanError(err.message || 'Unable to calculate route.');
        throw err;
      } finally {
        setPlanning(false);
      }
    },
    [refreshHealth, refreshJourneys]
  );

  const selectJourneyToView = useCallback((journey) => {
    setActiveJourney(journey);
    setCity(journey.city);
    setOriginQuery(journey.originName);
    setDestQuery(journey.destName);
    setOriginCoords(journey.originCoords);
    setDestCoords(journey.destCoords);
    setPlanError(null);
  }, []);

  const togglePin = useCallback(
    async (journey, e) => {
      e?.stopPropagation?.();
      try {
        setActionError(null);
        const updated = await api.updateJourney(journey.id, { isPinned: !journey.isPinned });
        if (activeJourney?.id === updated.id) setActiveJourney(updated);
        await refreshJourneys();
      } catch (err) {
        setActionError(err.message || 'Failed to update pinned route.');
      }
    },
    [activeJourney?.id, refreshJourneys]
  );

  const deleteJourney = useCallback(
    async (id, e) => {
      e?.stopPropagation?.();
      try {
        setActionError(null);
        await api.deleteJourney(id);
        const updatedList = await refreshJourneys();
        if (activeJourney?.id === id) {
          setActiveJourney(updatedList[0] || null);
        }
        await refreshHealth();
      } catch (err) {
        setActionError(err.message || 'Failed to delete route.');
      }
    },
    [activeJourney?.id, refreshHealth, refreshJourneys]
  );

  const selectMode = useCallback(
    async (journeyId, mode) => {
      try {
        setActionError(null);
        const updated = await api.updateJourney(journeyId, { selectedMode: mode });
        if (activeJourney?.id === updated.id) setActiveJourney(updated);
        await refreshJourneys();
      } catch (err) {
        setActionError(err.message || 'Failed to update selected mode.');
      }
    },
    [activeJourney?.id, refreshJourneys]
  );

  const refreshInsights = useCallback(
    async (journeyId) => {
      try {
        setActionError(null);
        const updated = await api.refreshJourneyInsights(journeyId);
        if (activeJourney?.id === updated.id) setActiveJourney(updated);
        await refreshJourneys();
        return updated;
      } catch (err) {
        setActionError(err.message || 'Failed to save AI route brief.');
        throw err;
      }
    },
    [activeJourney?.id, refreshJourneys]
  );

  const createPlace = useCallback(async (payload) => {
    await api.createPlace(payload);
    const places = await api.listPlaces();
    setSavedPlaces(places);
  }, []);

  const deletePlace = useCallback(async (id) => {
    try {
      setActionError(null);
      await api.deletePlace(id);
      const places = await api.listPlaces();
      setSavedPlaces(places);
    } catch (err) {
      setActionError(err.message || 'Failed to remove saved stop.');
    }
  }, []);

  return (
    <TransitContext.Provider
      value={{
        workspace,
        updateWorkspace,
        health,
        cities,
        journeys,
        analytics,
        savedPlaces,
        activeJourney,
        setActiveJourney,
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
        bootstrapping,
        planning,
        planError,
        setPlanError,
        actionError,
        setActionError,
        refreshHealth,
        refreshJourneys,
        planRoute,
        selectJourneyToView,
        togglePin,
        deleteJourney,
        selectMode,
        refreshInsights,
        createPlace,
        deletePlace,
      }}
    >
      {children}
    </TransitContext.Provider>
  );
}

export function useTransit() {
  const ctx = useContext(TransitContext);
  if (!ctx) {
    throw new Error('useTransit must be used inside TransitProvider');
  }
  return ctx;
}

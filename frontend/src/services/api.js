const API_BASE = (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '');
const WORKSPACE_STORAGE_KEY = 'metrigo_workspace_id';

export function getWorkspaceId() {
  let id = localStorage.getItem(WORKSPACE_STORAGE_KEY);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ws_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(WORKSPACE_STORAGE_KEY, id);
  }
  return id;
}

async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('x-workspace-id', getWorkspaceId());
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || `Request failed (${res.status})`);
  }
  return payload;
}

export function formatCurrency(amount, symbol, currencyCode) {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  if (currencyCode === 'INR' || currencyCode === 'JPY') {
    return `${symbol}${Math.round(amount).toLocaleString('en-US')}`;
  }
  return `${symbol}${Number(amount).toFixed(2)}`;
}

export function formatRelativeTime(iso) {
  const date = new Date(iso);
  const diffMin = Math.round((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const api = {
  getHealth: () => apiFetch('/api/health'),

  getWorkspace: () => apiFetch('/api/workspace'),
  updateWorkspace: (data) =>
    apiFetch('/api/workspace', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  getCities: () => apiFetch('/api/cities'),
  resolveCity: (q) => apiFetch(`/api/cities/resolve?q=${encodeURIComponent(q)}`),

  geocode: ({ q, city, lat, lon, limit }) => {
    const qs = new URLSearchParams({ q });
    if (city) qs.set('city', city);
    if (lat !== undefined) qs.set('lat', String(lat));
    if (lon !== undefined) qs.set('lon', String(lon));
    if (limit !== undefined) qs.set('limit', String(limit));
    return apiFetch(`/api/geocode?${qs.toString()}`);
  },

  resolvePlace: (placeId) => apiFetch(`/api/geocode/place?placeId=${encodeURIComponent(placeId)}`),

  planRoute: (payload) =>
    apiFetch('/api/plan', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listJourneys: () => apiFetch('/api/journeys'),

  updateJourney: (id, updates) =>
    apiFetch(`/api/journeys/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),

  refreshJourneyInsights: (id) =>
    apiFetch(`/api/journeys/${encodeURIComponent(id)}/insights/refresh`, {
      method: 'POST',
    }),

  deleteJourney: (id) =>
    apiFetch(`/api/journeys/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listPlaces: () => apiFetch('/api/places'),
  createPlace: (payload) =>
    apiFetch('/api/places', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePlace: (id) =>
    apiFetch(`/api/places/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listChat: (journeyId) => {
    const qs = journeyId ? `?journeyId=${encodeURIComponent(journeyId)}` : '';
    return apiFetch(`/api/chat${qs}`);
  },
  sendChat: (payload) =>
    apiFetch('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  clearChat: (journeyId) => {
    const qs = journeyId ? `?journeyId=${encodeURIComponent(journeyId)}` : '';
    return apiFetch(`/api/chat${qs}`, { method: 'DELETE' });
  },

  negotiate: (payload) =>
    apiFetch('/api/negotiate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

import { buildDynamicCityProfile, findCatalogCity } from '../data/cities.js';
import {
  googleGetPlaceDetails,
  googleNearbyTransitStops,
  googlePlacesAutocomplete,
  googlePlacesSearchText,
  isGoogleMapsConfigured,
} from './googleMapsService.js';

const PHOTON_URL = 'https://photon.komoot.io/api/';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const USER_AGENT = 'MetriGo-SaaS/2.0 (transit-intelligence)';

const geocodeCache = new Map();
const placeDetailsCache = new Map();
const cityCache = new Map();
const stopsCache = new Map();

const CACHE_TTL_MS = 15 * 60 * 1000;

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatPhotonSuggestion(feature) {
  const coords = feature?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lon = Number(coords[0]);
  const lat = Number(coords[1]);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;

  const props = feature.properties || {};
  const label = props.name || props.street || props.district || props.city || 'Location';
  const subtitleParts = [
    props.street && props.street !== label ? props.street : null,
    props.district && props.district !== label ? props.district : null,
    props.city && props.city !== label ? props.city : null,
    props.state,
    props.country,
  ].filter(Boolean);

  const displayName = [label, ...subtitleParts].join(', ');
  return {
    id: `${lat.toFixed(5)},${lon.toFixed(5)}`,
    label,
    subtitle: subtitleParts.join(', '),
    displayName,
    lat,
    lon,
    city: props.city || props.county || props.state,
    state: props.state,
    country: props.country,
    countryCode: props.countrycode ? String(props.countrycode).toUpperCase() : undefined,
    category: props.osm_value || props.osm_key,
    provider: 'photon',
  };
}

function deduplicateSuggestions(items) {
  const result = [];
  for (const item of items) {
    const duplicate = result.some(
      (existing) =>
        (item.placeId && existing.placeId === item.placeId) ||
        existing.displayName.toLowerCase() === item.displayName.toLowerCase() ||
        (Number.isFinite(item.lat) &&
          Number.isFinite(existing.lat) &&
          haversineKm(existing.lat, existing.lon, item.lat, item.lon) < 0.08)
    );
    if (!duplicate) result.push(item);
  }
  return result;
}

export async function resolvePlaceById(placeId) {
  const cached = placeDetailsCache.get(placeId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const resolved = await googleGetPlaceDetails(placeId);
  if (resolved) {
    placeDetailsCache.set(placeId, { expiresAt: Date.now() + CACHE_TTL_MS, value: resolved });
  }
  return resolved;
}

export async function searchLocations({
  query,
  city,
  lat,
  lon,
  countryCode,
  limit: rawLimit,
  requireCoords,
}) {
  const rawQuery = query.trim();
  if (!rawQuery) return [];

  const limit = Math.min(Math.max(rawLimit ?? 6, 1), 12);
  const fullQuery =
    city && !rawQuery.toLowerCase().includes(city.toLowerCase())
      ? `${rawQuery}, ${city}`
      : rawQuery;

  const cacheKey = `${fullQuery.toLowerCase()}|${lat?.toFixed(2) ?? ''}|${lon?.toFixed(2) ?? ''}|${limit}|${Boolean(requireCoords)}|${isGoogleMapsConfigured()}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let suggestions = [];

  if (isGoogleMapsConfigured()) {
    if (requireCoords) {
      const textResults = await googlePlacesSearchText({
        query: fullQuery,
        lat,
        lon,
        limit,
      });
      if (textResults && textResults.length > 0) {
        suggestions = textResults;
      }
    } else {
      const autoResults = await googlePlacesAutocomplete({
        query: fullQuery,
        lat,
        lon,
        limit,
      });
      if (autoResults && autoResults.length > 0) {
        suggestions = autoResults;
      }
    }
  }

  if (suggestions.length === 0) {
    try {
      const url = new URL(PHOTON_URL);
      url.searchParams.set('q', fullQuery);
      url.searchParams.set('limit', String(limit + 3));
      url.searchParams.set('lang', 'en');
      if (lat !== undefined && lon !== undefined) {
        url.searchParams.set('lat', String(lat));
        url.searchParams.set('lon', String(lon));
      }

      const res = await fetch(url.toString(), {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(4500),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.features)) {
          suggestions = data.features.map(formatPhotonSuggestion).filter(Boolean);

          if (lat !== undefined && lon !== undefined) {
            const nearby = suggestions.filter((s) => haversineKm(lat, lon, s.lat, s.lon) <= 120);
            if (nearby.length > 0) {
              suggestions = nearby;
            }
          }
        }
      }
    } catch {
      // Fallback to Nominatim below
    }
  }

  if (suggestions.length === 0) {
    try {
      const url = new URL(NOMINATIM_URL);
      url.searchParams.set('q', fullQuery);
      url.searchParams.set('format', 'json');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('limit', String(limit));
      if (countryCode) {
        url.searchParams.set('countrycodes', countryCode.toLowerCase());
      }
      if (lat !== undefined && lon !== undefined) {
        const delta = 0.6;
        url.searchParams.set(
          'viewbox',
          `${lon - delta},${lat + delta},${lon + delta},${lat - delta}`
        );
      }

      const res = await fetch(url.toString(), {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          suggestions = data.map((item) => {
            const addr = item.address || {};
            const parts = String(item.display_name || '')
              .split(',')
              .map((s) => s.trim());
            const label = parts[0] || rawQuery;
            return {
              id: `${Number(item.lat).toFixed(5)},${Number(item.lon).toFixed(5)}`,
              label,
              subtitle: parts.slice(1, 4).join(', '),
              displayName: String(item.display_name || label),
              lat: Number(item.lat),
              lon: Number(item.lon),
              city: addr.city || addr.town || addr.village || addr.state_district,
              state: addr.state,
              country: addr.country,
              countryCode: addr.country_code ? String(addr.country_code).toUpperCase() : undefined,
              category: item.type,
              provider: 'nominatim',
            };
          });
        }
      }
    } catch {
      // Return empty if all providers fail
    }
  }

  const deduped = deduplicateSuggestions(suggestions).slice(0, limit);
  geocodeCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, value: deduped });
  return deduped;
}

export async function resolveCityProfile(cityName) {
  const clean = cityName.trim();
  const catalogMatch = findCatalogCity(clean);
  if (catalogMatch) return catalogMatch;

  const key = clean.toLowerCase();
  const cached = cityCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const results = await searchLocations({ query: clean, limit: 3, requireCoords: true });
  const best = results[0];
  if (!best) {
    throw new Error(
      `Could not locate city "${cityName}". Try selecting a city from the catalog or entering "City, Country".`
    );
  }

  const resolvedName = best.city || best.label || clean;
  const catalogByResolved = findCatalogCity(resolvedName);
  if (catalogByResolved) {
    cityCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value: catalogByResolved });
    return catalogByResolved;
  }

  const dynamicProfile = buildDynamicCityProfile({
    name: resolvedName,
    country: best.country,
    countryCode: best.countryCode,
    lat: best.lat,
    lon: best.lon,
  });

  cityCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value: dynamicProfile });
  return dynamicProfile;
}

async function queryBoundedNominatimStops(lat, lon, query, kind, near) {
  const delta = 0.03;
  const url = new URL(NOMINATIM_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', '4');
  url.searchParams.set('bounded', '1');
  url.searchParams.set('viewbox', `${lon - delta},${lat + delta},${lon + delta},${lat - delta}`);

  const res = await fetch(url.toString(), {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(3500),
  });
  if (!res.ok) return [];

  const data = await res.json();
  if (!Array.isArray(data)) return [];

  return data
    .filter((item) => {
      const typeStr = String(item.type || '').toLowerCase();
      const clsStr = String(item.class || '').toLowerCase();
      const nameStr = String(item.display_name || '').toLowerCase();
      return !(
        typeStr === 'construction' ||
        clsStr === 'construction' ||
        nameStr.includes('phase-2') ||
        nameStr.includes('under construction')
      );
    })
    .map((item) => {
      const sLat = Number(item.lat);
      const sLon = Number(item.lon);
      const shortName = String(item.display_name || '').split(',')[0].trim();
      return {
        name: shortName,
        kind,
        lat: sLat,
        lon: sLon,
        distanceKm: Number(haversineKm(lat, lon, sLat, sLon).toFixed(2)),
        near,
      };
    })
    .filter((s) => Boolean(s.name) && s.distanceKm <= 4.0)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 2);
}

export async function findNearbyTransitStops(origin, dest, hasMetro) {
  const key = `${origin[0].toFixed(3)},${origin[1].toFixed(3)}|${dest[0].toFixed(3)},${dest[1].toFixed(3)}|${hasMetro}|${isGoogleMapsConfigured()}`;
  const cached = stopsCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  if (isGoogleMapsConfigured()) {
    const [gOrigin, gDest] = await Promise.all([
      googleNearbyTransitStops(origin[0], origin[1], hasMetro, 'origin', haversineKm),
      googleNearbyTransitStops(dest[0], dest[1], hasMetro, 'destination', haversineKm),
    ]);
    const combined = [...(gOrigin || []), ...(gDest || [])];
    if (combined.length > 0) {
      stopsCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value: combined });
      return combined;
    }
  }

  const tasks = [];
  if (hasMetro) {
    tasks.push(queryBoundedNominatimStops(origin[0], origin[1], 'metro station', 'metro', 'origin'));
    tasks.push(queryBoundedNominatimStops(dest[0], dest[1], 'metro station', 'metro', 'destination'));
  } else {
    tasks.push(queryBoundedNominatimStops(origin[0], origin[1], 'railway station', 'rail', 'origin'));
    tasks.push(queryBoundedNominatimStops(dest[0], dest[1], 'bus station', 'bus', 'destination'));
  }

  const settled = await Promise.allSettled(tasks);
  const stops = [];
  for (const item of settled) {
    if (item.status === 'fulfilled') {
      for (const stop of item.value) {
        if (!stops.some((s) => s.name === stop.name && s.near === stop.near)) {
          stops.push(stop);
        }
      }
    }
  }

  stopsCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value: stops });
  return stops;
}

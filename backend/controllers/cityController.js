import { CITY_CATALOG } from '../data/cities.js';
import {
  resolveCityProfile,
  resolvePlaceById,
  searchLocations,
} from '../services/geocodingService.js';

function serializeCity(c) {
  return {
    name: c.name,
    stateOrRegion: c.stateOrRegion,
    country: c.country,
    countryCode: c.countryCode,
    currencyCode: c.currencyCode,
    currencySymbol: c.currencySymbol,
    timezone: c.timezone,
    lat: c.lat,
    lon: c.lon,
    hasMetro: c.hasMetro,
    metroSystemName: c.metroSystemName ?? null,
    hasAutoRickshaw: c.hasAutoRickshaw,
    busSystemName: c.busSystemName,
    defaultStart: c.defaultStart,
    defaultEnd: c.defaultEnd,
    popularPlaces: c.popularPlaces,
  };
}

export function listCities(_req, res) {
  res.json(CITY_CATALOG.map(serializeCity));
}

export async function resolveCity(req, res) {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Query parameter "q" is required.' });

  try {
    const profile = await resolveCityProfile(q);
    res.json(serializeCity(profile));
  } catch (error) {
    res.status(404).json({ error: error.message || 'Unable to resolve city.' });
  }
}

export async function geocodeLocations(req, res) {
  const q = String(req.query.q || '').trim();
  const cityName = typeof req.query.city === 'string' ? req.query.city.trim() : undefined;
  const rawLat = req.query.lat !== undefined ? String(req.query.lat).trim() : '';
  const rawLon = req.query.lon !== undefined ? String(req.query.lon).trim() : '';
  const lat = rawLat !== '' ? Number(rawLat) : NaN;
  const lon = rawLon !== '' ? Number(rawLon) : NaN;
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : 6;

  if (!q) return res.status(400).json({ error: 'Query parameter "q" is required.' });

  try {
    let biasLat = Number.isFinite(lat) ? lat : undefined;
    let biasLon = Number.isFinite(lon) ? lon : undefined;
    let countryCode;

    if (cityName && (biasLat === undefined || biasLon === undefined)) {
      try {
        const cityProfile = await resolveCityProfile(cityName);
        biasLat = cityProfile.lat;
        biasLon = cityProfile.lon;
        countryCode = cityProfile.countryCode;
      } catch {
        // Proceed without bias
      }
    }

    const suggestions = await searchLocations({
      query: q,
      city: cityName,
      lat: biasLat,
      lon: biasLon,
      countryCode,
      limit,
    });

    res.json(suggestions);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Geocoding failed.' });
  }
}

export async function geocodePlace(req, res) {
  const placeId = String(req.query.placeId || '').trim();
  if (!placeId) return res.status(400).json({ error: 'placeId query parameter is required.' });

  try {
    const details = await resolvePlaceById(placeId);
    if (!details) return res.status(404).json({ error: 'Place details not found.' });
    res.json(details);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Place lookup failed.' });
  }
}

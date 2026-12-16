import { ChatMessage } from '../models/ChatMessage.js';
import { Journey } from '../models/Journey.js';
import { NegotiationSession } from '../models/NegotiationSession.js';
import { generateRouteInsights } from '../services/aiService.js';
import { computeAccurateFares } from '../services/fareService.js';
import {
  findNearbyTransitStops,
  haversineKm,
  resolveCityProfile,
  resolvePlaceById,
  searchLocations,
} from '../services/geocodingService.js';
import { calculateDrivingRoute } from '../services/routingService.js';
import { fetchLiveWeather } from '../services/weatherService.js';
import { parseValidLatLon } from '../utils/coordinates.js';

async function resolveEndpoint(name, providedCoords, providedPlaceId, cityProfile) {
  if (Array.isArray(providedCoords) && providedCoords.length === 2) {
    const parsed = parseValidLatLon(providedCoords[0], providedCoords[1]);
    if (parsed) {
      return {
        coords: parsed,
        display: name,
        label: name.split(',')[0].trim(),
      };
    }
  }

  if (typeof providedPlaceId === 'string' && providedPlaceId.trim()) {
    const byId = await resolvePlaceById(providedPlaceId.trim());
    if (byId) {
      return {
        coords: [byId.lat, byId.lon],
        display: byId.displayName,
        label: byId.label,
      };
    }
  }

  const matches = await searchLocations({
    query: name,
    city: cityProfile.name,
    lat: cityProfile.lat,
    lon: cityProfile.lon,
    countryCode: cityProfile.countryCode,
    limit: 5,
    requireCoords: true,
  });

  if (!matches.length) {
    throw new Error(
      `Could not locate "${name}" in ${cityProfile.name}. Try selecting from autocomplete suggestions.`
    );
  }

  const withinMetro = matches.find(
    (m) => haversineKm(cityProfile.lat, cityProfile.lon, m.lat, m.lon) <= 150
  );
  const chosen = withinMetro || matches[0];
  const distFromCity = haversineKm(cityProfile.lat, cityProfile.lon, chosen.lat, chosen.lon);
  if (distFromCity > 180) {
    throw new Error(
      `"${name}" resolved ${Math.round(distFromCity)} km away from ${cityProfile.name}. Choose a location inside ${cityProfile.name} or change the city.`
    );
  }

  return {
    coords: [chosen.lat, chosen.lon],
    display: chosen.displayName,
    label: chosen.label,
  };
}

export async function planJourney(req, res) {
  const workspaceId = req.workspace.id;
  const {
    city: rawCity,
    originName: rawOriginName,
    destName: rawDestName,
    originCoords: rawOriginCoords,
    destCoords: rawDestCoords,
    originPlaceId,
    destPlaceId,
    timeSlot = 'now',
  } = req.body || {};

  const cleanCity = String(rawCity || '').trim();
  const cleanOrigin = String(rawOriginName || '').trim();
  const cleanDest = String(rawDestName || '').trim();

  if (!cleanCity || !cleanOrigin || !cleanDest) {
    return res.status(400).json({
      error: 'City, origin location, and destination location are required.',
    });
  }

  const validSlots = ['now', 'peak', 'night', 'offpeak'];
  const normalizedSlot = validSlots.includes(timeSlot) ? timeSlot : 'now';

  try {
    const cityProfile = await resolveCityProfile(cleanCity);

    const [origin, dest] = await Promise.all([
      resolveEndpoint(cleanOrigin, rawOriginCoords, originPlaceId, cityProfile),
      resolveEndpoint(cleanDest, rawDestCoords, destPlaceId, cityProfile),
    ]);

    const directKm = haversineKm(origin.coords[0], origin.coords[1], dest.coords[0], dest.coords[1]);
    if (directKm > 150) {
      throw new Error(
        `Origin and destination are ${Math.round(directKm)} km apart, which exceeds urban commute range (150 km).`
      );
    }

    const [routeCalc, weather, nearbyStops] = await Promise.all([
      calculateDrivingRoute(origin.coords, dest.coords),
      fetchLiveWeather(cityProfile.lat, cityProfile.lon),
      findNearbyTransitStops(origin.coords, dest.coords, cityProfile.hasMetro),
    ]);

    const fares = computeAccurateFares({
      city: cityProfile,
      distanceKm: routeCalc.distanceKm,
      durationMin: routeCalc.durationMin,
      staticDurationMin: routeCalc.staticDurationMin,
      trafficDelayMin: routeCalc.trafficDelayMin,
      walkingMin: routeCalc.walkingMin,
      timeSlot: normalizedSlot,
      weather,
      transitItinerary: routeCalc.transitItinerary,
    });

    const insights = await generateRouteInsights({
      city: cityProfile,
      originName: origin.label,
      destName: dest.label,
      fares,
      weather,
      nearbyStops,
      transitItinerary: routeCalc.transitItinerary,
    });

    const saved = await Journey.create({
      workspaceId,
      city: cityProfile.name,
      country: cityProfile.country,
      originName: origin.label,
      destName: dest.label,
      originCoords: origin.coords,
      destCoords: dest.coords,
      distanceKm: fares.distanceKm,
      durationMin: fares.durationMin,
      timeSlot: normalizedSlot,
      selectedMode: fares.recommendedMode,
      recommendedMode: fares.recommendedMode,
      currencyCode: cityProfile.currencyCode,
      currencySymbol: cityProfile.currencySymbol,
      isPinned: false,
      weather,
      fares,
      route: {
        provider: routeCalc.provider,
        path: routeCalc.path,
        steps: routeCalc.steps,
        nearbyStops,
        transitItinerary: routeCalc.transitItinerary,
        alternativeSummary: routeCalc.alternativeSummary,
      },
      insights,
    });

    res.status(201).json(saved.toJSON());
  } catch (error) {
    const msg = error?.message || 'Unable to compute route.';
    const status =
      msg.includes('Could not locate') ||
      msg.includes('No drivable') ||
      msg.includes('same point') ||
      msg.includes('away from') ||
      msg.includes('exceeds urban commute')
        ? 400
        : 500;
    res.status(status).json({ error: msg });
  }
}

export async function listJourneys(req, res) {
  try {
    const docs = await Journey.find({ workspaceId: req.workspace.id })
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(100);
    const journeys = docs.map((d) => d.toJSON());

    const totalJourneys = journeys.length;
    const totalDistanceKm = Number(journeys.reduce((acc, j) => acc + j.distanceKm, 0).toFixed(1));
    const avgDurationMin = totalJourneys
      ? Math.round(journeys.reduce((acc, j) => acc + j.durationMin, 0) / totalJourneys)
      : 0;

    const modeCounts = journeys.reduce((acc, j) => {
      acc[j.recommendedMode] = (acc[j.recommendedMode] || 0) + 1;
      return acc;
    }, {});

    res.json({
      journeys,
      analytics: {
        totalJourneys,
        totalDistanceKm,
        avgDurationMin,
        modeCounts,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Failed to load journeys.' });
  }
}

export async function updateJourney(req, res) {
  const { selectedMode, isPinned } = req.body || {};
  const validModes = ['auto', 'cab', 'metro', 'bus', 'walk'];

  if (selectedMode !== undefined && !validModes.includes(selectedMode)) {
    return res.status(400).json({ error: 'Invalid transport mode.' });
  }

  try {
    const doc = await Journey.findOne({ _id: req.params.id, workspaceId: req.workspace.id });
    if (!doc) return res.status(404).json({ error: 'Journey not found.' });

    if (selectedMode !== undefined) doc.selectedMode = selectedMode;
    if (typeof isPinned === 'boolean') doc.isPinned = isPinned;

    await doc.save();
    res.json(doc.toJSON());
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Failed to update journey.' });
  }
}

export async function refreshJourneyInsights(req, res) {
  try {
    const doc = await Journey.findOne({ _id: req.params.id, workspaceId: req.workspace.id });
    if (!doc) return res.status(404).json({ error: 'Journey not found.' });

    const city = await resolveCityProfile(doc.city);
    doc.insights = await generateRouteInsights({
      city,
      originName: doc.originName,
      destName: doc.destName,
      fares: doc.fares,
      weather: doc.weather,
      nearbyStops: doc.route.nearbyStops || [],
      transitItinerary: doc.route.transitItinerary || null,
    });
    await doc.save();
    res.json(doc.toJSON());
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Failed to refresh route insights.' });
  }
}

export async function deleteJourney(req, res) {
  try {
    const deleted = await Journey.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspace.id,
    });
    if (!deleted) return res.status(404).json({ error: 'Journey not found.' });
    await Promise.all([
      ChatMessage.deleteMany({ workspaceId: req.workspace.id, journeyId: req.params.id }),
      NegotiationSession.deleteMany({ workspaceId: req.workspace.id, journeyId: req.params.id }),
    ]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Failed to delete journey.' });
  }
}

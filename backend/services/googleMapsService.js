export function getGoogleMapsKey() {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim();
  return key || null;
}

export function isGoogleMapsConfigured() {
  return Boolean(getGoogleMapsKey());
}

export function decodePolyline(encoded) {
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

function parseGoogleDurationSeconds(durationStr) {
  if (typeof durationStr !== 'string') return 0;
  const match = durationStr.match(/^(\d+(?:\.\d+)?)s$/);
  return match ? Math.round(Number(match[1])) : 0;
}

function extractAddressPart(components, targetType) {
  if (!Array.isArray(components)) return {};
  const found = components.find(
    (c) => Array.isArray(c.types) && c.types.includes(targetType)
  );
  return found ? { longText: found.longText, shortText: found.shortText } : {};
}

export async function googlePlacesAutocomplete({ query, lat, lon, limit }) {
  const key = getGoogleMapsKey();
  if (!key) return null;

  try {
    const body = {
      input: query,
      languageCode: 'en',
    };

    if (lat !== undefined && lon !== undefined) {
      body.locationBias = {
        circle: {
          center: { latitude: lat, longitude: lon },
          radius: 45000.0,
        },
      };
    }

    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data?.suggestions) ? data.suggestions : [];

    return list
      .slice(0, limit ?? 6)
      .map((item) => {
        const pred = item?.placePrediction;
        if (!pred?.placeId) return null;
        const mainText = pred.structuredFormat?.mainText?.text || pred.text?.text || 'Location';
        const secondaryText = pred.structuredFormat?.secondaryText?.text || '';
        const fullText = pred.text?.text || [mainText, secondaryText].filter(Boolean).join(', ');

        return {
          id: `gplace:${pred.placeId}`,
          placeId: pred.placeId,
          label: mainText,
          subtitle: secondaryText,
          displayName: fullText,
          lat: NaN,
          lon: NaN,
          category: Array.isArray(pred.types) ? pred.types[0] : undefined,
          provider: 'google-places',
        };
      })
      .filter(Boolean);
  } catch {
    return null;
  }
}

export async function googleGetPlaceDetails(placeId) {
  const key = getGoogleMapsKey();
  if (!key || !placeId) return null;

  try {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en`,
      {
        headers: {
          'X-Goog-Api-Key': key,
          'X-Goog-FieldMask': 'id,displayName,formattedAddress,location,addressComponents',
        },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!res.ok) return null;
    const p = await res.json();
    const lat = Number(p?.location?.latitude);
    const lon = Number(p?.location?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

    const cityComp =
      extractAddressPart(p.addressComponents, 'locality') ||
      extractAddressPart(p.addressComponents, 'administrative_area_level_2');
    const stateComp = extractAddressPart(p.addressComponents, 'administrative_area_level_1');
    const countryComp = extractAddressPart(p.addressComponents, 'country');
    const label = p.displayName?.text || String(p.formattedAddress || '').split(',')[0].trim();

    return {
      id: `gplace:${p.id || placeId}`,
      placeId: p.id || placeId,
      label,
      subtitle: String(p.formattedAddress || ''),
      displayName: String(p.formattedAddress || label),
      lat,
      lon,
      city: cityComp.longText,
      state: stateComp.longText,
      country: countryComp.longText,
      countryCode: countryComp.shortText,
      provider: 'google-places',
    };
  } catch {
    return null;
  }
}

export async function googlePlacesSearchText({ query, lat, lon, limit }) {
  const key = getGoogleMapsKey();
  if (!key) return null;

  try {
    const body = {
      textQuery: query,
      languageCode: 'en',
      maxResultCount: Math.min(limit ?? 5, 10),
    };
    if (lat !== undefined && lon !== undefined) {
      body.locationBias = {
        circle: {
          center: { latitude: lat, longitude: lon },
          radius: 45000.0,
        },
      };
    }

    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.addressComponents,places.types',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const places = Array.isArray(data?.places) ? data.places : [];

    return places
      .map((p) => {
        const pLat = Number(p?.location?.latitude);
        const pLon = Number(p?.location?.longitude);
        if (!Number.isFinite(pLat) || !Number.isFinite(pLon)) return null;

        const cityComp = extractAddressPart(p.addressComponents, 'locality');
        const stateComp = extractAddressPart(p.addressComponents, 'administrative_area_level_1');
        const countryComp = extractAddressPart(p.addressComponents, 'country');
        const label = p.displayName?.text || String(p.formattedAddress || '').split(',')[0].trim();

        return {
          id: `gplace:${p.id}`,
          placeId: p.id,
          label,
          subtitle: String(p.formattedAddress || ''),
          displayName: String(p.formattedAddress || label),
          lat: pLat,
          lon: pLon,
          city: cityComp.longText,
          state: stateComp.longText,
          country: countryComp.longText,
          countryCode: countryComp.shortText,
          category: Array.isArray(p.types) ? p.types[0] : undefined,
          provider: 'google-places',
        };
      })
      .filter(Boolean);
  } catch {
    return null;
  }
}

export async function googleNearbyTransitStops(lat, lon, hasMetro, near, haversineFn) {
  const key = getGoogleMapsKey();
  if (!key) return null;

  try {
    const includedTypes = hasMetro
      ? ['subway_station', 'train_station', 'bus_station']
      : ['train_station', 'bus_station', 'transit_station'];

    const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.displayName,places.location,places.types',
      },
      body: JSON.stringify({
        includedTypes,
        maxResultCount: 4,
        languageCode: 'en',
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lon },
            radius: 2500.0,
          },
        },
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const places = Array.isArray(data?.places) ? data.places : [];

    return places
      .map((p) => {
        const sLat = Number(p?.location?.latitude);
        const sLon = Number(p?.location?.longitude);
        const name = p?.displayName?.text;
        if (!name || !Number.isFinite(sLat) || !Number.isFinite(sLon)) return null;
        const types = Array.isArray(p.types) ? p.types : [];
        const kind = types.includes('subway_station')
          ? 'metro'
          : types.includes('train_station')
          ? 'rail'
          : 'bus';

        return {
          name,
          kind,
          lat: sLat,
          lon: sLon,
          distanceKm: Number(haversineFn(lat, lon, sLat, sLon).toFixed(2)),
          near,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 2);
  } catch {
    return null;
  }
}

export async function googleComputeDriveRoute(start, end) {
  const key = getGoogleMapsKey();
  if (!key) return null;

  try {
    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask':
          'routes.distanceMeters,routes.duration,routes.staticDuration,routes.polyline.encodedPolyline,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters,routes.legs.steps.staticDuration',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: start[0], longitude: start[1] } } },
        destination: { location: { latLng: { latitude: end[0], longitude: end[1] } } },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
        computeAlternativeRoutes: true,
        languageCode: 'en',
      }),
      signal: AbortSignal.timeout(6500),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const primary = data?.routes?.[0];
    if (!primary) return null;

    const distanceKm = Number((Number(primary.distanceMeters || 0) / 1000).toFixed(2));
    const durSec = parseGoogleDurationSeconds(primary.duration);
    const staticSec = parseGoogleDurationSeconds(primary.staticDuration) || durSec;

    const durationMin = Math.max(1, Math.round(durSec / 60));
    const staticDurationMin = Math.max(1, Math.round(staticSec / 60));
    const trafficDelayMin = Math.max(0, durationMin - staticDurationMin);

    const path = primary.polyline?.encodedPolyline
      ? decodePolyline(primary.polyline.encodedPolyline)
      : [start, end];

    const rawSteps = primary.legs?.[0]?.steps || [];
    const steps = rawSteps.slice(0, 20).map((s) => ({
      instruction: String(s.navigationInstruction?.instructions || 'Continue on route').replace(
        /\n/g,
        ' · '
      ),
      streetName: '',
      distanceMeters: Math.round(Number(s.distanceMeters || 0)),
      durationSeconds: parseGoogleDurationSeconds(s.staticDuration),
    }));

    const alt = data.routes?.[1];
    const alternativeSummary = alt
      ? {
          distanceKm: Number((Number(alt.distanceMeters || 0) / 1000).toFixed(2)),
          durationMin: Math.max(1, Math.round(parseGoogleDurationSeconds(alt.duration) / 60)),
        }
      : null;

    return {
      distanceKm,
      durationMin,
      staticDurationMin,
      trafficDelayMin,
      path,
      steps,
      alternativeSummary,
    };
  } catch {
    return null;
  }
}

export async function googleComputeTransitRoute(start, end) {
  const key = getGoogleMapsKey();
  if (!key) return null;

  try {
    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask':
          'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.travelAdvisory.transitFare,routes.legs.steps.travelMode,routes.legs.steps.transitDetails,routes.legs.steps.navigationInstruction,routes.legs.steps.distanceMeters,routes.legs.steps.staticDuration',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: start[0], longitude: start[1] } } },
        destination: { location: { latLng: { latitude: end[0], longitude: end[1] } } },
        travelMode: 'TRANSIT',
        languageCode: 'en',
      }),
      signal: AbortSignal.timeout(6500),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route) return null;

    const distanceKm = Number((Number(route.distanceMeters || 0) / 1000).toFixed(2));
    const durationMin = Math.max(1, Math.round(parseGoogleDurationSeconds(route.duration) / 60));
    const path = route.polyline?.encodedPolyline
      ? decodePolyline(route.polyline.encodedPolyline)
      : [];

    const transitFare = route.travelAdvisory?.transitFare;
    const fareCurrency = transitFare?.currencyCode ? String(transitFare.currencyCode) : null;
    const fareAmount =
      transitFare && (transitFare.units !== undefined || transitFare.nanos !== undefined)
        ? Number(transitFare.units || 0) + Number(transitFare.nanos || 0) / 1e9
        : null;

    const rawSteps = route.legs?.[0]?.steps || [];
    const legs = rawSteps
      .map((s) => {
        const mode = s.travelMode === 'TRANSIT' ? 'TRANSIT' : 'WALK';
        const td = s.transitDetails;
        const lineName = td?.transitLine?.nameShort || td?.transitLine?.name || null;
        const vehicleType = td?.transitLine?.vehicle?.type || null;
        const departureStop = td?.stopDetails?.departureStop?.name || null;
        const arrivalStop = td?.stopDetails?.arrivalStop?.name || null;
        const stopCount = td?.stopCount !== undefined ? Number(td.stopCount) : null;
        const instr = String(s.navigationInstruction?.instructions || '').replace(/\n/g, ' · ');
        const dist = Math.round(Number(s.distanceMeters || 0));
        const durMin = Math.max(1, Math.round(parseGoogleDurationSeconds(s.staticDuration) / 60));

        if (!instr && !lineName && dist < 25) return null;
        return {
          mode,
          instruction: instr || (mode === 'WALK' ? 'Walk to connection' : `Take ${lineName || 'transit'}`),
          lineName,
          vehicleType,
          departureStop,
          arrivalStop,
          stopCount,
          distanceMeters: dist,
          durationMin: durMin,
        };
      })
      .filter(Boolean);

    return {
      distanceKm,
      durationMin,
      fareCurrency,
      fareAmount,
      path,
      legs,
    };
  } catch {
    return null;
  }
}

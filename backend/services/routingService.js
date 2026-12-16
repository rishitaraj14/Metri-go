import { haversineKm } from './geocodingService.js';
import {
  googleComputeDriveRoute,
  googleComputeTransitRoute,
  isGoogleMapsConfigured,
} from './googleMapsService.js';

function formatManeuverInstruction(step) {
  const maneuver = step?.maneuver || {};
  const type = String(maneuver.type || 'continue');
  const modifier = maneuver.modifier ? ` ${String(maneuver.modifier)}` : '';
  const road = step?.name ? ` onto ${step.name}` : '';

  if (type === 'depart') return `Start${road || ' on route'}`;
  if (type === 'arrive') return 'Arrive at destination';
  if (type === 'roundabout' || type === 'rotary') {
    const exit = maneuver.exit ? ` (exit ${maneuver.exit})` : '';
    return `Enter roundabout${exit}${road}`;
  }
  if (type === 'turn') return `Turn${modifier}${road}`;
  if (type === 'merge') return `Merge${modifier}${road}`;
  if (type === 'fork') return `Keep${modifier} at fork${road}`;
  return `${type.charAt(0).toUpperCase() + type.slice(1)}${modifier}${road}`;
}

export async function calculateDrivingRoute(start, end) {
  const straightKm = haversineKm(start[0], start[1], end[0], end[1]);
  if (straightKm < 0.05) {
    throw new Error('Origin and destination resolve to the same point. Choose distinct locations.');
  }

  if (isGoogleMapsConfigured()) {
    const [gDrive, gTransit] = await Promise.all([
      googleComputeDriveRoute(start, end),
      googleComputeTransitRoute(start, end),
    ]);

    if (gDrive) {
      const walkingMin =
        gDrive.distanceKm <= 4.0
          ? Math.max(2, Math.round((gDrive.distanceKm / 4.8) * 60))
          : null;

      return {
        provider: 'google-routes',
        distanceKm: gDrive.distanceKm,
        durationMin: gDrive.durationMin,
        staticDurationMin: gDrive.staticDurationMin,
        trafficDelayMin: gDrive.trafficDelayMin,
        walkingMin,
        path: gDrive.path,
        steps: gDrive.steps,
        transitItinerary: gTransit,
        alternativeSummary: gDrive.alternativeSummary,
      };
    }
  }

  const url = `https://router.project-osrm.org/route/v1/driving/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson&steps=true&alternatives=true`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });

  if (!res.ok) {
    throw new Error('Routing service temporarily unavailable.');
  }

  const data = await res.json();
  if (!data?.routes || data.routes.length === 0) {
    throw new Error('No drivable road route was found between these two locations.');
  }

  const primary = data.routes[0];
  const distanceKm = Number(((Number(primary.distance) || 0) / 1000).toFixed(2));
  const durationMin = Math.max(1, Math.round((Number(primary.duration) || 0) / 60));
  const walkingMin = distanceKm <= 4.0 ? Math.max(2, Math.round((distanceKm / 4.8) * 60)) : null;

  const coords = Array.isArray(primary.geometry?.coordinates)
    ? primary.geometry.coordinates.map((c) => [c[1], c[0]])
    : [start, end];

  const rawSteps = primary.legs?.[0]?.steps || [];
  const steps = rawSteps
    .filter(
      (s) =>
        Number(s.distance) > 20 || s.maneuver?.type === 'arrive' || s.maneuver?.type === 'depart'
    )
    .slice(0, 18)
    .map((s) => ({
      instruction: formatManeuverInstruction(s),
      streetName: String(s.name || ''),
      distanceMeters: Math.round(Number(s.distance || 0)),
      durationSeconds: Math.round(Number(s.duration || 0)),
    }));

  const alt = data.routes[1];
  const alternativeSummary = alt
    ? {
        distanceKm: Number(((Number(alt.distance) || 0) / 1000).toFixed(2)),
        durationMin: Math.max(1, Math.round((Number(alt.duration) || 0) / 60)),
      }
    : null;

  return {
    provider: 'osrm',
    distanceKm,
    durationMin,
    staticDurationMin: null,
    trafficDelayMin: null,
    walkingMin,
    path: coords,
    steps,
    transitItinerary: null,
    alternativeSummary,
  };
}

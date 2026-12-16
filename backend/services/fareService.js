function resolveLocalTimeSlot(timezone, requestedSlot) {
  if (requestedSlot === 'peak' || requestedSlot === 'night' || requestedSlot === 'offpeak') {
    return requestedSlot;
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || 'UTC',
      hour: 'numeric',
      hour12: false,
    });
    const hour = Number(formatter.format(new Date()));
    if (hour >= 22 || hour < 5) return 'night';
    if ((hour >= 8 && hour <= 10) || (hour >= 17 && hour <= 20)) return 'peak';
    return 'offpeak';
  } catch {
    return 'offpeak';
  }
}

function roundCurrency(value, currencyCode) {
  if (currencyCode === 'JPY') {
    return Math.round(value / 10) * 10;
  }
  if (currencyCode === 'INR') {
    return Math.round(value);
  }
  return Number(value.toFixed(2));
}

function lookupSlab(distanceKm, slabs) {
  for (const slab of slabs) {
    if (distanceKm <= slab.maxKm) return slab.fare;
  }
  return slabs[slabs.length - 1]?.fare ?? 0;
}

export function computeAccurateFares({
  city,
  distanceKm,
  durationMin,
  staticDurationMin = null,
  trafficDelayMin = null,
  walkingMin,
  timeSlot = 'now',
  weather = null,
  transitItinerary = null,
}) {
  const pricing = city.pricing;
  const effectiveSlot = resolveLocalTimeSlot(city.timezone, timeSlot);

  const weatherMultiplier = weather?.isSevere ? 1.25 : weather?.isRainy ? 1.15 : 1.0;
  const timeMultiplier = effectiveSlot === 'night' ? 1.25 : effectiveSlot === 'peak' ? 1.15 : 1.0;

  const liveTrafficRatio =
    staticDurationMin && staticDurationMin > 0 ? durationMin / staticDurationMin : 1.0;
  const congestionFactor =
    trafficDelayMin !== null && trafficDelayMin >= 6 && liveTrafficRatio >= 1.25 ? 1.1 : 1.0;

  const surgeMultiplier = Number(
    (weatherMultiplier * timeMultiplier * congestionFactor).toFixed(2)
  );

  const effectiveDurationMin =
    staticDurationMin !== null
      ? durationMin
      : effectiveSlot === 'peak'
      ? Math.round(durationMin * 1.25)
      : durationMin;

  // 1. Cab / Rideshare
  const rawHatch =
    (pricing.cabBase + distanceKm * pricing.cabPerKm + effectiveDurationMin * pricing.cabPerMin) *
    surgeMultiplier;
  const cabHatch = roundCurrency(Math.max(pricing.cabMinFare, rawHatch), city.currencyCode);
  const cabSedan = roundCurrency(cabHatch * pricing.sedanMultiplier, city.currencyCode);
  const cabSUV = roundCurrency(cabHatch * pricing.suvMultiplier, city.currencyCode);

  // 2. Auto-Rickshaw (India) OR Metered Street Taxi (International)
  const extraKm = Math.max(0, distanceKm - pricing.autoBaseKm);
  const nightAutoFactor = effectiveSlot === 'night' ? 1.25 : 1.0;
  const weatherAutoFactor = weather?.isRainy ? 1.15 : 1.0;

  const officialAuto = roundCurrency(
    (pricing.autoBaseFare + extraKm * pricing.autoPerKm) * nightAutoFactor,
    city.currencyCode
  );
  const streetBaseCalc =
    (pricing.autoStreetBase + distanceKm * pricing.autoStreetPerKm) *
    nightAutoFactor *
    weatherAutoFactor *
    congestionFactor;
  const streetMin = roundCurrency(Math.max(officialAuto, streetBaseCalc * 0.92), city.currencyCode);
  const streetMax = roundCurrency(Math.max(streetMin, streetBaseCalc * 1.15), city.currencyCode);

  // 3. Public Transit
  let metroFare = city.hasMetro
    ? roundCurrency(lookupSlab(distanceKm, pricing.metroSlabs), city.currencyCode)
    : null;
  let busFare = roundCurrency(lookupSlab(distanceKm, pricing.busSlabs), city.currencyCode);

  if (
    transitItinerary?.fareAmount !== null &&
    transitItinerary?.fareAmount !== undefined &&
    transitItinerary.fareCurrency === city.currencyCode
  ) {
    const hasRailLeg = transitItinerary.legs.some(
      (l) =>
        l.mode === 'TRANSIT' &&
        (l.vehicleType === 'SUBWAY' || l.vehicleType === 'HEAVY_RAIL' || l.vehicleType === 'RAIL')
    );
    const hasBusLeg = transitItinerary.legs.some(
      (l) => l.mode === 'TRANSIT' && l.vehicleType === 'BUS'
    );
    if (hasRailLeg && metroFare !== null) {
      metroFare = roundCurrency(transitItinerary.fareAmount, city.currencyCode);
    } else if (hasBusLeg) {
      busFare = roundCurrency(transitItinerary.fareAmount, city.currencyCode);
    }
  }

  // 4. Objective mode recommendation
  let recommendedMode = 'bus';
  let recommendationReason = '';

  if (walkingMin !== null && distanceKm <= 1.1 && !weather?.isRainy) {
    recommendedMode = 'walk';
    recommendationReason = `Short ${distanceKm} km trip (${walkingMin} min walk) saves 100% on transit fares.`;
  } else if (city.hasMetro && metroFare !== null && distanceKm >= 3.0) {
    recommendedMode = 'metro';
    const pctSaved = Math.round(((cabHatch - metroFare) / Math.max(1, cabHatch)) * 100);
    const delayNote =
      trafficDelayMin && trafficDelayMin >= 5
        ? ` (avoids +${trafficDelayMin} min live road traffic delay)`
        : '';
    recommendationReason = `${city.metroSystemName} saves ~${Math.max(0, pctSaved)}% vs rideshare cabs${delayNote}.`;
  } else if (city.hasAutoRickshaw && distanceKm <= 5.5 && !weather?.isSevere) {
    recommendedMode = 'auto';
    recommendationReason = `Point-to-point auto-rickshaw avoids transfers on ${distanceKm} km local corridors.`;
  } else if (!weather?.isSevere && busFare < cabHatch * 0.5) {
    recommendedMode = 'bus';
    recommendationReason = `${city.busSystemName} delivers the lowest cost per km on this ${distanceKm} km corridor.`;
  } else {
    recommendedMode = 'cab';
    recommendationReason = weather?.isSevere
      ? 'Closed-cabin cab recommended due to current severe weather.'
      : 'Rideshare cab offers reliable door-to-door speed on this corridor.';
  }

  const benchmarkPublic = metroFare ?? busFare;
  const savingsVsCab = roundCurrency(Math.max(0, cabHatch - benchmarkPublic), city.currencyCode);

  return {
    distanceKm,
    durationMin: effectiveDurationMin,
    staticDurationMin,
    trafficDelayMin,
    walkingMin,
    currencyCode: city.currencyCode,
    currencySymbol: city.currencySymbol,
    timeSlotApplied: effectiveSlot,
    surgeMultiplier,
    weatherSurchargeApplied: weather?.isRainy ?? false,
    hasMetro: city.hasMetro,
    hasAutoRickshaw: city.hasAutoRickshaw,
    cab: {
      hatchback: cabHatch,
      sedan: cabSedan,
      suv: cabSUV,
    },
    auto: {
      label: city.hasAutoRickshaw ? 'Auto-Rickshaw' : 'Metered Street Taxi',
      official: officialAuto,
      streetMin,
      streetMax,
    },
    public: {
      metro: metroFare,
      metroSystem: city.metroSystemName ?? null,
      bus: busFare,
      busSystem: city.busSystemName,
    },
    recommendedMode,
    recommendationReason,
    savingsVsCab,
  };
}

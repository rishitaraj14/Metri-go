const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';
const GEMINI_TIMEOUT_MS = 5500;
const FAILED_MODEL_TTL_MS = 5 * 60 * 1000;
const failedGeminiModels = new Map();

export function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || null;
  const baseUrl = (process.env.GEMINI_BASE_URL?.trim() || DEFAULT_GEMINI_BASE_URL).replace(/\/$/, '');
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return { apiKey, baseUrl, model };
}

export function isGeminiConfigured() {
  return Boolean(getGeminiConfig().apiKey);
}

export function formatMoney(amount, symbol, currencyCode) {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return 'N/A';
  if (currencyCode === 'INR' || currencyCode === 'JPY') {
    return `${symbol}${Math.round(amount).toLocaleString('en-US')}`;
  }
  return `${symbol}${Number(amount).toFixed(2)}`;
}

async function generateWithGeminiNative(baseUrl, modelName, apiKey, prompt) {
  const url = `${baseUrl}/models/${encodeURIComponent(modelName)}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    }),
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;
  const text = parts
    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
    .join('')
    .trim();
  return text || null;
}

async function generateWithOpenAICompat(baseUrl, modelName, apiKey, prompt) {
  const url = `${baseUrl}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelName,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
  });

  if (!res.ok) return null;
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  return typeof content === 'string' ? content.trim() || null : null;
}

async function generateWithGemini(prompt) {
  const { apiKey, baseUrl, model } = getGeminiConfig();
  if (!apiKey) return null;

  const candidates = Array.from(new Set([model, 'gemini-2.5-flash', 'gemini-2.0-flash']));
  const isGoogleNativeBase = baseUrl.includes('generativelanguage.googleapis.com');

  for (const modelName of candidates) {
    const cooldownUntil = failedGeminiModels.get(modelName) || 0;
    if (cooldownUntil > Date.now()) continue;

    try {
      const nativeText = await generateWithGeminiNative(baseUrl, modelName, apiKey, prompt);
      if (nativeText) return nativeText;
    } catch (err) {
      console.warn(`Gemini native (${modelName}) failed:`, err?.message || err);
      if (!isGoogleNativeBase) {
        try {
          const openaiText = await generateWithOpenAICompat(baseUrl, modelName, apiKey, prompt);
          if (openaiText) return openaiText;
        } catch {
          // Continue to cooldown + next candidate
        }
      }
      failedGeminiModels.set(modelName, Date.now() + FAILED_MODEL_TTL_MS);
    }
  }
  return null;
}

function summarizeTransitLegs(itinerary) {
  if (!itinerary || !itinerary.legs?.length) return [];
  return itinerary.legs
    .filter((l) => l.mode === 'TRANSIT')
    .map((l) => {
      const line = l.lineName ? `Line **${l.lineName}**` : l.vehicleType || 'Transit';
      const stops =
        l.departureStop && l.arrivalStop
          ? ` from **${l.departureStop}** to **${l.arrivalStop}**`
          : '';
      const count = l.stopCount ? ` (${l.stopCount} stops)` : '';
      return `* **Live Transit Connection (${l.vehicleType || 'TRANSIT'}):** ${line}${stops}${count}.`;
    });
}

function buildDeterministicInsights({
  city,
  originName,
  destName,
  fares,
  weather,
  nearbyStops,
  transitItinerary,
}) {
  const sym = city.currencySymbol;
  const cc = city.currencyCode;

  const originStops = nearbyStops.filter((s) => s.near === 'origin');
  const destStops = nearbyStops.filter((s) => s.near === 'destination');

  const guideLines = [];
  const liveTransitBullets = summarizeTransitLegs(transitItinerary);
  if (liveTransitBullets.length > 0) {
    guideLines.push(
      `* **Public Transit Route:** Total transit journey time ~**${transitItinerary.durationMin} mins** (${transitItinerary.distanceKm} km).`
    );
    guideLines.push(...liveTransitBullets);
  }

  if (city.hasMetro && fares.public.metro !== null) {
    guideLines.push(
      `* **${city.metroSystemName}:** Estimated single-journey fare is ${formatMoney(fares.public.metro, sym, cc)}.`
    );
    if (originStops.length > 0 || destStops.length > 0) {
      const originLabel = originStops[0]
        ? `${originStops[0].name} (${originStops[0].distanceKm} km from origin)`
        : 'nearest station';
      const destLabel = destStops[0]
        ? `${destStops[0].name} (${destStops[0].distanceKm} km from destination)`
        : 'destination station';
      guideLines.push(`* **Nearest Stations:** Board near **${originLabel}** and exit near **${destLabel}**.`);
    }
  } else {
    guideLines.push(
      `* **Rapid Rail Status:** ${city.name} does not have an active metro rail line; use ${city.busSystemName} or road transit.`
    );
  }

  guideLines.push(
    `* **${city.busSystemName}:** Estimated public bus fare is ${formatMoney(fares.public.bus, sym, cc)} for ${fares.distanceKm} km.`
  );

  if (city.hasAutoRickshaw) {
    guideLines.push(
      `* **Auto-Rickshaw Guidance:** Official meter rate is ${formatMoney(fares.auto.official, sym, cc)}; realistic street negotiation target is ${formatMoney(fares.auto.streetMin, sym, cc)}–${formatMoney(fares.auto.streetMax, sym, cc)}.`
    );
  } else {
    guideLines.push(
      `* **Metered Taxi / Rideshare:** Standard taxi estimate is ${formatMoney(fares.auto.streetMin, sym, cc)}–${formatMoney(fares.auto.streetMax, sym, cc)}; rideshare standard starts around ${formatMoney(fares.cab.hatchback, sym, cc)}.`
    );
  }

  if (fares.walkingMin !== null) {
    guideLines.push(
      `* **Walkable Distance:** At ${fares.distanceKm} km (~${fares.walkingMin} mins on foot), walking is a viable zero-cost option in clear weather.`
    );
  }

  city.corridorNotes.slice(0, 2).forEach((note) => {
    guideLines.push(`* ${note}`);
  });

  const trafficInfo =
    fares.trafficDelayMin !== null && fares.staticDurationMin !== null
      ? fares.trafficDelayMin > 0
        ? `Live traffic adds **+${fares.trafficDelayMin} min** over free-flow baseline (${fares.staticDurationMin} min baseline → ${fares.durationMin} min live ETA).`
        : `Roads are flowing smoothly (${fares.durationMin} min live ETA vs ${fares.staticDurationMin} min baseline).`
      : `${fares.durationMin} mins estimated driving duration (${fares.timeSlotApplied} traffic profile).`;

  const roadLines = [
    `* **Route & Live Traffic:** ${fares.distanceKm} km driving corridor — ${trafficInfo}`,
    ...city.trafficBottlenecks.map((b) => `* **Corridor Watch:** ${b}`),
  ];

  if (weather) {
    roadLines.push(
      `* **Live Weather (${weather.temperatureC}°C, ${weather.condition}):** ${
        weather.isRainy
          ? `Precipitation (${weather.precipitationMm} mm) increases road congestion and triggers a ~${Math.round((fares.surgeMultiplier - 1) * 100)}% surge factor.`
          : 'Dry road conditions with no weather-related surface delays.'
      }`
    );
  }

  const timingLines = [
    `* **Recommended Mode:** **${fares.recommendedMode.toUpperCase()}** — ${fares.recommendationReason}`,
    `* **Active Tariff Window:** Computed under **${fares.timeSlotApplied.toUpperCase()}** pricing (${fares.surgeMultiplier}x multiplier).`,
    ...city.timingAdvice.map((t) => `* ${t}`),
  ];

  return {
    localTransitGuide: `### Transit Brief: ${originName} → ${destName}\n${guideLines.join('\n')}`,
    roadAdvisory: roadLines.join('\n'),
    timeSensitiveTips: timingLines.join('\n'),
    provider: 'local-engine',
  };
}

export async function generateRouteInsights(params) {
  const fallback = buildDeterministicInsights(params);
  if (!isGeminiConfigured()) return fallback;

  const { city, originName, destName, fares, weather, nearbyStops, transitItinerary } = params;
  const sym = city.currencySymbol;
  const cc = city.currencyCode;

  const transitSummary = transitItinerary
    ? transitItinerary.legs
        .filter((l) => l.mode === 'TRANSIT')
        .map((l) => `${l.vehicleType} ${l.lineName || ''} (${l.departureStop} -> ${l.arrivalStop})`)
        .join('; ')
    : 'None';

  const prompt = `You are MetriGo Transit Intelligence, an accurate, concise urban mobility analyst.
Route: "${originName}" to "${destName}" in ${city.name}, ${city.country} (${cc}).
Distance: ${fares.distanceKm} km | Live Traffic Time: ${fares.durationMin} min (baseline ${fares.staticDurationMin ?? 'N/A'} min) | Time Profile: ${fares.timeSlotApplied} (${fares.surgeMultiplier}x).
Weather: ${weather ? `${weather.condition}, ${weather.temperatureC}°C, precip ${weather.precipitationMm}mm` : 'Unavailable'}.
Active Systems: Metro=${city.hasMetro ? city.metroSystemName : 'None'}, Bus=${city.busSystemName}, AutoRickshaw=${city.hasAutoRickshaw}.
Live Google Transit Legs: ${transitSummary || 'None'}.
Nearby Stops: ${nearbyStops.length ? nearbyStops.map((s) => `${s.name} (${s.kind}, ${s.distanceKm}km from ${s.near})`).join('; ') : 'None'}.
Calculated Fares:
- Cab Standard/Sedan/SUV: ${formatMoney(fares.cab.hatchback, sym, cc)} / ${formatMoney(fares.cab.sedan, sym, cc)} / ${formatMoney(fares.cab.suv, sym, cc)}
- ${fares.auto.label}: Official ${formatMoney(fares.auto.official, sym, cc)}, Street ${formatMoney(fares.auto.streetMin, sym, cc)}-${formatMoney(fares.auto.streetMax, sym, cc)}
- Metro: ${fares.public.metro !== null ? formatMoney(fares.public.metro, sym, cc) : 'Unavailable'} | Bus: ${formatMoney(fares.public.bus, sym, cc)}

Return ONLY valid raw JSON (no markdown fences) with keys:
{
  "localTransitGuide": "3-5 concise markdown bullet points using exact currency ${sym}",
  "roadAdvisory": "2-3 concise markdown bullet points on corridors, traffic delay, and weather impact",
  "timeSensitiveTips": "2-3 concise markdown bullet points on timing, peak/night surcharges, and best mode"
}`;

  const raw = await generateWithGemini(prompt);
  if (!raw) return fallback;

  try {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    if (parsed.localTransitGuide && parsed.roadAdvisory && parsed.timeSensitiveTips) {
      return {
        localTransitGuide: String(parsed.localTransitGuide),
        roadAdvisory: String(parsed.roadAdvisory),
        timeSensitiveTips: String(parsed.timeSensitiveTips),
        provider: 'gemini',
      };
    }
  } catch {
    // Fallback cleanly
  }
  return fallback;
}

export async function generateCopilotReply({ journey, history, userInput }) {
  if (isGeminiConfigured() && journey) {
    const f = journey.fares;
    const sym = f.currencySymbol;
    const cc = f.currencyCode;
    const recentTurns = history
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n');

    const transitLegs =
      journey.route.transitItinerary?.legs
        .filter((l) => l.mode === 'TRANSIT')
        .map((l) => `${l.vehicleType} ${l.lineName || ''} (${l.departureStop} -> ${l.arrivalStop})`)
        .join('; ') || 'None';

    const prompt = `You are MetriGo Copilot, a concise and practical SaaS transit advisor.
Active Journey: ${journey.originName} -> ${journey.destName} in ${journey.city}, ${journey.country}.
Distance: ${journey.distanceKm} km | Live ETA: ${journey.durationMin} mins (traffic delay +${f.trafficDelayMin ?? 0}m) | Time Profile: ${f.timeSlotApplied} (${f.surgeMultiplier}x).
Weather: ${journey.weather ? `${journey.weather.condition}, ${journey.weather.temperatureC}°C` : 'Unknown'}.
Live Transit Itinerary: ${transitLegs}.
Nearby Stops: ${journey.route.nearbyStops.map((s) => `${s.name} (${s.distanceKm}km from ${s.near})`).join(', ') || 'None'}.
Fares (${cc}):
- Cab: Standard ${formatMoney(f.cab.hatchback, sym, cc)}, Sedan ${formatMoney(f.cab.sedan, sym, cc)}, SUV ${formatMoney(f.cab.suv, sym, cc)}
- ${f.auto.label}: Official ${formatMoney(f.auto.official, sym, cc)}, Street ${formatMoney(f.auto.streetMin, sym, cc)}-${formatMoney(f.auto.streetMax, sym, cc)}
- Metro: ${f.public.metro !== null ? `${formatMoney(f.public.metro, sym, cc)} (${f.public.metroSystem})` : 'Not available'}
- Bus: ${formatMoney(f.public.bus, sym, cc)} (${f.public.busSystem})
Recommended: ${f.recommendedMode} (${f.recommendationReason})

Conversation so far:
${recentTurns}

User: ${userInput}
Reply clearly in 2-5 concise sentences or short bullets using exact figures above.`;

    const aiText = await generateWithGemini(prompt);
    if (aiText) {
      return { content: aiText, provider: 'gemini' };
    }
  }

  if (!journey) {
    return {
      content:
        'No route is currently active. Plan a journey in Route Planner to ask route-specific questions about fares, metro stops, weather impact, and local corridors.',
      provider: 'local-engine',
    };
  }

  const f = journey.fares;
  const sym = f.currencySymbol;
  const cc = f.currencyCode;
  const q = userInput.toLowerCase();
  const transitLegs = journey.route.transitItinerary?.legs.filter((l) => l.mode === 'TRANSIT') || [];

  if (q.includes('metro') || q.includes('subway') || q.includes('train') || q.includes('station')) {
    const legDetail =
      transitLegs.length > 0
        ? ` Google Transit route: ${transitLegs
            .map((l) => `${l.lineName || l.vehicleType} (${l.departureStop} → ${l.arrivalStop})`)
            .join(' → ')}.`
        : '';

    if (!f.hasMetro || f.public.metro === null) {
      return {
        content: `${journey.city} does not have an active metro system in this route profile. For public transit between ${journey.originName} and ${journey.destName}, use **${f.public.busSystem}** (~${formatMoney(f.public.bus, sym, cc)}).${legDetail}`,
        provider: 'local-engine',
      };
    }
    const stops = journey.route.nearbyStops;
    const stopText =
      stops.length > 0
        ? ` Nearest stations: ${stops.map((s) => `${s.name} (${s.distanceKm} km from ${s.near})`).join('; ')}.`
        : '';
    return {
      content: `**${f.public.metroSystem}** is estimated at **${formatMoney(f.public.metro, sym, cc)}** for this ${journey.distanceKm} km corridor, saving **${formatMoney(f.savingsVsCab, sym, cc)}** compared to a standard cab.${legDetail}${stopText}`,
      provider: 'local-engine',
    };
  }

  if (q.includes('bus') || q.includes('cheap') || q.includes('budget') || q.includes('save')) {
    const busLegs = transitLegs
      .filter((l) => l.vehicleType === 'BUS')
      .map((l) => `Bus **${l.lineName || 'Local'}** (${l.departureStop} → ${l.arrivalStop})`)
      .join(', ');
    return {
      content: `The most economical option is **${f.public.busSystem}** at **${formatMoney(f.public.bus, sym, cc)}**${
        busLegs ? ` (${busLegs})` : ''
      }${
        f.hasMetro && f.public.metro !== null
          ? `, or **${f.public.metroSystem}** at **${formatMoney(f.public.metro, sym, cc)}**`
          : ''
      }. Recommended option overall: **${f.recommendedMode.toUpperCase()}** (${f.recommendationReason}).`,
      provider: 'local-engine',
    };
  }

  if (q.includes('auto') || q.includes('rickshaw') || q.includes('bargain') || q.includes('negotiate') || q.includes('meter')) {
    return {
      content: `${f.auto.label} pricing for ${journey.distanceKm} km in ${journey.city}: official meter baseline is **${formatMoney(f.auto.official, sym, cc)}**, and realistic street range is **${formatMoney(f.auto.streetMin, sym, cc)}–${formatMoney(f.auto.streetMax, sym, cc)}** (${f.timeSlotApplied} profile). Aim near ${formatMoney(f.auto.streetMin, sym, cc)} when negotiating.`,
      provider: 'local-engine',
    };
  }

  if (q.includes('cab') || q.includes('taxi') || q.includes('uber') || q.includes('ola') || q.includes('car')) {
    return {
      content: `Cab estimates for ${journey.originName} → ${journey.destName} (${journey.distanceKm} km, ${journey.durationMin} mins live ETA): Standard/Hatchback **${formatMoney(f.cab.hatchback, sym, cc)}**, Sedan **${formatMoney(f.cab.sedan, sym, cc)}**, SUV **${formatMoney(f.cab.suv, sym, cc)}** (surge factor ${f.surgeMultiplier}x).`,
      provider: 'local-engine',
    };
  }

  if (q.includes('weather') || q.includes('rain') || q.includes('traffic') || q.includes('time') || q.includes('peak')) {
    const wText = journey.weather
      ? `Current weather in ${journey.city}: **${journey.weather.condition}** (${journey.weather.temperatureC}°C, ${journey.weather.precipitationMm} mm rain). `
      : '';
    const tText =
      f.trafficDelayMin !== null && f.staticDurationMin !== null
        ? `Live traffic adds **+${f.trafficDelayMin} min** over ${f.staticDurationMin} min baseline (${journey.durationMin} min total).`
        : `Estimated driving duration is **${journey.durationMin} mins**.`;
    return {
      content: `${wText}${tText} Active pricing window: **${f.timeSlotApplied}** (${f.surgeMultiplier}x factor).`,
      provider: 'local-engine',
    };
  }

  return {
    content: `Summary for **${journey.originName} → ${journey.destName}** (${journey.distanceKm} km, ~${journey.durationMin} mins): Recommended mode is **${f.recommendedMode.toUpperCase()}** — ${f.recommendationReason} Cab starts at **${formatMoney(f.cab.hatchback, sym, cc)}**, ${f.auto.label} is **${formatMoney(f.auto.streetMin, sym, cc)}–${formatMoney(f.auto.streetMax, sym, cc)}**, and Bus is **${formatMoney(f.public.bus, sym, cc)}**.`,
    provider: 'local-engine',
  };
}

export function getDriverPersona(cityName) {
  const c = cityName.toLowerCase();
  if (c.includes('chennai')) return 'Chennai Auto Driver (Meter Baseline)';
  if (c.includes('bengaluru') || c.includes('bangalore')) return 'Bengaluru Auto Driver';
  if (c.includes('mumbai')) return 'Mumbai Suburban Auto (Metered)';
  if (c.includes('delhi')) return 'Delhi NCR Auto Driver';
  return `${cityName} Local Street Driver`;
}

function roundFareForCurrency(amount, currencyCode) {
  if (currencyCode === 'JPY') return Math.round(amount / 10) * 10;
  if (currencyCode === 'INR') return Math.round(amount);
  return Number(amount.toFixed(2));
}

export function evaluateNegotiationTurn({ session, fares, userOfferText }) {
  if (session.status !== 'negotiating') return session;

  const sym = fares.currencySymbol;
  const cc = fares.currencyCode;
  const official = fares.auto.official;
  const minFair = fares.auto.streetMin;
  const maxFair = fares.auto.streetMax;

  const updatedMessages = [...session.messages, { role: 'user', content: userOfferText }];
  const hasNegative = /(?:^|[\s₹$£€¥])-\s*\d/.test(userOfferText);
  const numbers = userOfferText.match(/(\d+(?:\.\d+)?)/g);
  const offer = hasNegative ? -1 : numbers ? Number(numbers[numbers.length - 1]) : null;

  if (offer === null || Number.isNaN(offer) || offer <= 0) {
    return {
      ...session,
      messages: [
        ...updatedMessages,
        {
          role: 'assistant',
          content: `Please enter a positive fare amount. Official meter is ${formatMoney(official, sym, cc)} and fair street range is ${formatMoney(minFair, sym, cc)}–${formatMoney(maxFair, sym, cc)}.`,
        },
      ],
    };
  }

  const userTurns = updatedMessages.filter((m) => m.role === 'user').length;
  const walkAwayFloor = Math.max(0.5, official * 0.72);

  if (offer < walkAwayFloor) {
    if (userTurns >= 2) {
      return {
        ...session,
        status: 'rejected',
        messages: [
          ...updatedMessages,
          {
            role: 'assistant',
            content: `${formatMoney(offer, sym, cc)} does not cover base meter cost (${formatMoney(official, sym, cc)}). Ride declined.`,
          },
        ],
      };
    }
    const counter = roundFareForCurrency((minFair + maxFair) / 2, cc);
    return {
      ...session,
      messages: [
        ...updatedMessages,
        {
          role: 'assistant',
          content: `That's well below the ${formatMoney(official, sym, cc)} meter baseline. I can come down to ${formatMoney(counter, sym, cc)} for ${fares.distanceKm} km.`,
        },
      ],
    };
  }

  if (offer >= minFair) {
    const scoreRaw =
      maxFair > minFair
        ? 100 - ((offer - minFair) / Math.max(0.01, maxFair - minFair)) * 28
        : 92;
    const clampedScore = Math.round(Math.max(40, Math.min(100, scoreRaw)));
    return {
      ...session,
      status: 'accepted',
      finalFare: roundFareForCurrency(offer, cc),
      bargainScore: clampedScore,
      messages: [
        ...updatedMessages,
        {
          role: 'assistant',
          content: `Deal agreed at ${formatMoney(offer, sym, cc)}. (${
            offer <= maxFair ? 'Within fair local range' : 'Above typical street range'
          }).`,
        },
      ],
    };
  }

  if (offer >= official && userTurns >= 2) {
    return {
      ...session,
      status: 'accepted',
      finalFare: roundFareForCurrency(offer, cc),
      bargainScore: 98,
      messages: [
        ...updatedMessages,
        {
          role: 'assistant',
          content: `Alright, ${formatMoney(offer, sym, cc)} is close to the official meter (${formatMoney(official, sym, cc)}). Deal accepted.`,
        },
      ],
    };
  }

  const counter = roundFareForCurrency((offer + minFair) / 2, cc);
  return {
    ...session,
    messages: [
      ...updatedMessages,
      {
        role: 'assistant',
        content: `Meet me halfway at ${formatMoney(counter, sym, cc)}? Traffic on this ${fares.distanceKm} km stretch takes ~${fares.durationMin} mins.`,
      },
    ],
  };
}

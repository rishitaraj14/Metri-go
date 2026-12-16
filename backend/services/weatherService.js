const weatherCache = new Map();
const WEATHER_TTL_MS = 10 * 60 * 1000;

function describeWeatherCode(code) {
  if (code === 0) return { condition: 'Clear sky', isRainy: false, isSevere: false };
  if (code >= 1 && code <= 3) return { condition: 'Partly cloudy', isRainy: false, isSevere: false };
  if (code === 45 || code === 48) return { condition: 'Fog / Low visibility', isRainy: false, isSevere: false };
  if (code >= 51 && code <= 57) return { condition: 'Drizzle', isRainy: true, isSevere: false };
  if (code >= 61 && code <= 65) return { condition: 'Rain', isRainy: true, isSevere: code === 65 };
  if (code >= 66 && code <= 77) return { condition: 'Snow / Sleet', isRainy: true, isSevere: true };
  if (code >= 80 && code <= 82) return { condition: 'Rain showers', isRainy: true, isSevere: code === 82 };
  if (code >= 95) return { condition: 'Thunderstorm', isRainy: true, isSevere: true };
  return { condition: 'Variable conditions', isRainy: false, isSevere: false };
}

export async function fetchLiveWeather(lat, lon) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = weatherCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', String(lat));
    url.searchParams.set('longitude', String(lon));
    url.searchParams.set('current', 'temperature_2m,precipitation,rain,weather_code,wind_speed_10m');

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(3500) });
    if (!res.ok) return null;

    const data = await res.json();
    const cur = data?.current;
    if (!cur) return null;

    const code = Number(cur.weather_code ?? 0);
    const precipitation = Number(cur.precipitation ?? cur.rain ?? 0);
    const meta = describeWeatherCode(code);
    const isRainy = meta.isRainy || precipitation > 0.2;

    const weather = {
      temperatureC: Number(cur.temperature_2m ?? 25),
      precipitationMm: Number(precipitation.toFixed(1)),
      windKmh: Number(cur.wind_speed_10m ?? 0),
      weatherCode: code,
      condition: meta.condition,
      isRainy,
      isSevere: meta.isSevere || precipitation >= 5,
      fetchedAt: new Date().toISOString(),
    };

    weatherCache.set(key, { expiresAt: Date.now() + WEATHER_TTL_MS, value: weather });
    return weather;
  } catch {
    return null;
  }
}

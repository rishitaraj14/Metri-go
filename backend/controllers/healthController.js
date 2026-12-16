import { checkDatabaseHealth } from '../config/db.js';
import { CITY_CATALOG } from '../data/cities.js';
import { getGeminiConfig, isGeminiConfigured } from '../services/aiService.js';
import { isGoogleMapsConfigured } from '../services/googleMapsService.js';

export async function getHealth(_req, res) {
  try {
    const dbStatus = await checkDatabaseHealth();
    const googleMaps = isGoogleMapsConfigured();
    const gemini = getGeminiConfig();
    res.json({
      status: 'ok',
      database: dbStatus,
      googleMapsConfigured: googleMaps,
      geminiConfigured: isGeminiConfigured(),
      geminiModel: gemini.model,
      geminiBaseUrl: gemini.baseUrl,
      catalogCities: CITY_CATALOG.length,
      providers: {
        geocoding: googleMaps ? 'Google Places API (New) + Photon/OSM' : 'Photon + OSM Nominatim',
        routing: googleMaps ? 'Google Routes API v2 (Traffic + Transit) + OSRM' : 'OSRM Driving Profile',
        weather: 'Open-Meteo Live Forecast',
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message });
  }
}

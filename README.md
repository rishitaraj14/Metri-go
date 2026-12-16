# MetriGo — Transit Intelligence Platform (MERN Stack)

MetriGo is a full-stack MERN transit intelligence platform for calculating multi-modal commute fares, planning routes on Google Maps / OpenStreetMap road graphs, factoring in live weather and time-of-day surcharges, and storing user journeys, saved corridors, and copilot history in MongoDB Atlas.

**Live app:** [https://metri-goo.onrender.com/](https://metri-goo.onrender.com/)

## Languages
- JavaScript
- CSS
- HTML

## Features
- **Direct Workspace Access (No Login/Signup Gate):** Opens straight into the Transit Analytics Dashboard (`/`) with automatic browser-scoped workspace persistence in MongoDB Atlas (`workspaces` collection via `x-workspace-id`).
- **Original MetriGo Dark Glass UI + 3D Drive View:** Translucent dark glassmorphism workspace over `city_night_wallpaper.jpg`, Three.js 3D vehicle simulation (`ThreeCanvas`), Leaflet dark street map, and Negotiation Coach with confetti.
- **Global Geocoding & Routing:** Powered by Google Maps Platform (Places API New + Routes API v2) with Photon/OSM Nominatim & OSRM fallbacks, turn-by-turn steps, and alternative route summaries.
- **Weather & Time-Aware Fare Engine:** Integrates Open-Meteo live weather and local city timezone rush/night rules across 30 calibrated Indian and international cities (plus dynamic global city resolution) with accurate local currencies.
- **MongoDB Atlas Persistence (Mongoose ODM):** Stores workspaces, route journeys, saved places, copilot chat history, and negotiation logs in MongoDB (`metrigo_saas` database by default).
- **AI Copilot & Fare Negotiator:** Uses the configured Gemini API for route insights and chat, with an automatic deterministic local transit engine fallback.

## Project Structure (MERN Stack — ES Modules JavaScript)
- `frontend/` — React 18 (`.jsx`/`.js`), React Context (`TransitContext`), Vite, Tailwind CSS, Three.js, and Leaflet
- `backend/` — Node + Express + Mongoose MVC API (`server.js`, `config/db.js`, `models/*`, `controllers/*`, `routes/*`, `middleware/*`, `services/*`, `data/cities.js`)

## Local Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Environment Configuration
Copy `backend/.env.example` to `backend/.env` and set your MongoDB connection string:
```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
MONGODB_DB=metrigo_saas
GOOGLE_MAPS_API_KEY=your_optional_google_maps_api_key
GEMINI_API_KEY=your_optional_gemini_api_key
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
GEMINI_MODEL=gemini-3.6-flash
```
If `GEMINI_API_KEY` is omitted, the backend uses its deterministic transit engine for route insights and chat.

### 3. Run in Development
```bash
npm run dev
```
- Backend API runs on `http://localhost:5000`
- Frontend Vite dev server runs on `http://127.0.0.1:3000` and proxies `/api` to the backend.

### 4. Production Build & Start
```bash
npm run build
npm start
```

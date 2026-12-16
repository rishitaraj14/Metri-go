import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB } from './config/db.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import apiRouter from './routes/index.js';
import { isGeminiConfigured } from './services/aiService.js';
import { isGoogleMapsConfigured } from './services/googleMapsService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Ensure MongoDB connection is ready in serverless runtimes too
app.use('/api', async (_req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api', apiRouter);

app.get('/', (_req, res) => {
  res.json({
    service: 'MetriGo MERN SaaS Transit Intelligence API',
    status: 'running',
    geminiConfigured: isGeminiConfigured(),
    healthEndpoint: '/api/health',
  });
});

app.use(notFound);
app.use(errorHandler);

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  connectDB()
    .then(() => {
      console.log('Connected to MongoDB Atlas via Mongoose.');
      app.listen(PORT, () => {
        console.log(`MetriGo MERN API server listening on http://localhost:${PORT}`);
        console.log(
          isGoogleMapsConfigured()
            ? 'Google Maps Platform (Places New + Routes v2) enabled.'
            : 'GOOGLE_MAPS_API_KEY not set — using Photon/Nominatim + OSRM.'
        );
        console.log(
          isGeminiConfigured()
            ? 'Gemini AI provider configured via GEMINI_API_KEY.'
            : 'GEMINI_API_KEY not set — running with deterministic local transit engine.'
        );
      });
    })
    .catch((err) => {
      console.error('Failed to connect to MongoDB:', err?.message || err);
      process.exit(1);
    });
}

export default app;

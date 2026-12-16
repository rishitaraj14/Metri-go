import { SavedPlace } from '../models/SavedPlace.js';
import { searchLocations } from '../services/geocodingService.js';
import { parseValidLatLon } from '../utils/coordinates.js';

export async function listPlaces(req, res) {
  try {
    const docs = await SavedPlace.find({ workspaceId: req.workspace.id }).sort({ createdAt: -1 });
    res.json(docs.map((d) => d.toJSON()));
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Failed to list saved places.' });
  }
}

export async function createPlace(req, res) {
  const { label, city, address, lat, lon } = req.body || {};

  if (!label || !String(label).trim() || !city || !String(city).trim() || !address || !String(address).trim()) {
    return res.status(400).json({ error: 'Label, city, and address are required.' });
  }

  try {
    const parsedCoords = parseValidLatLon(lat, lon);
    let resolvedLat;
    let resolvedLon;

    if (parsedCoords) {
      [resolvedLat, resolvedLon] = parsedCoords;
    } else {
      const matches = await searchLocations({
        query: String(address).trim(),
        city: String(city).trim(),
        limit: 1,
        requireCoords: true,
      });
      if (!matches.length) {
        return res.status(400).json({ error: `Could not locate "${address}" in ${city}.` });
      }
      resolvedLat = matches[0].lat;
      resolvedLon = matches[0].lon;
    }

    const placeDoc = await SavedPlace.create({
      workspaceId: req.workspace.id,
      label: String(label).trim(),
      city: String(city).trim(),
      address: String(address).trim(),
      lat: resolvedLat,
      lon: resolvedLon,
    });

    res.status(201).json(placeDoc.toJSON());
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to save place.' });
  }
}

export async function deletePlace(req, res) {
  try {
    const deleted = await SavedPlace.findOneAndDelete({
      _id: req.params.id,
      workspaceId: req.workspace.id,
    });
    if (!deleted) return res.status(404).json({ error: 'Saved place not found.' });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Failed to delete saved place.' });
  }
}

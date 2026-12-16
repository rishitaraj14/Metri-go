import { Workspace } from '../models/Workspace.js';

export async function getWorkspace(req, res) {
  res.json(req.workspace);
}

export async function updateWorkspace(req, res) {
  const { name, defaultCity } = req.body || {};
  if (typeof name === 'string' && !name.trim()) {
    return res.status(400).json({ error: 'Workspace name cannot be empty.' });
  }

  try {
    const doc = await Workspace.findById(req.workspace.id);
    if (!doc) {
      return res.status(404).json({ error: 'Workspace not found.' });
    }

    if (typeof name === 'string') {
      doc.name = name.trim().slice(0, 60);
    }
    if (typeof defaultCity === 'string' && defaultCity.trim()) {
      doc.defaultCity = defaultCity.trim().slice(0, 60);
    }
    await doc.save();

    res.json(doc.toJSON());
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Failed to update workspace.' });
  }
}

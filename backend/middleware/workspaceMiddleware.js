import { connectDB } from '../config/db.js';
import { Workspace } from '../models/Workspace.js';

export async function resolveWorkspace(req, res, next) {
  const rawHeader = req.headers['x-workspace-id'];
  const cleanId =
    typeof rawHeader === 'string' && rawHeader.trim()
      ? rawHeader.trim().slice(0, 80)
      : 'default-workspace';

  try {
    await connectDB();
    const doc = await Workspace.findOneAndUpdate(
      { _id: cleanId },
      {
        $setOnInsert: {
          _id: cleanId,
          name: 'Commute Workspace',
          defaultCity: 'Chennai',
        },
      },
      { upsert: true, new: true }
    );
    req.workspace = doc.toJSON();
    next();
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Workspace resolution failed.' });
  }
}

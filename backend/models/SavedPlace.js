import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { buildJsonTransform } from './schemaHelpers.js';

const savedPlaceSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: () => randomUUID(),
    },
    workspaceId: {
      type: String,
      required: true,
      index: true,
    },
    label: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    lat: { type: Number, required: true },
    lon: { type: Number, required: true },
  },
  {
    collection: 'saved_places',
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: buildJsonTransform(),
    toObject: buildJsonTransform(),
  }
);

savedPlaceSchema.index({ workspaceId: 1, createdAt: -1 });

export const SavedPlace = mongoose.model('SavedPlace', savedPlaceSchema);

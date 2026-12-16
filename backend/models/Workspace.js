import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { buildJsonTransform } from './schemaHelpers.js';

const workspaceSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: () => randomUUID(),
    },
    name: {
      type: String,
      default: 'Commute Workspace',
      trim: true,
      maxlength: 60,
    },
    defaultCity: {
      type: String,
      default: 'Chennai',
      trim: true,
      maxlength: 60,
    },
  },
  {
    collection: 'workspaces',
    timestamps: true,
    toJSON: buildJsonTransform(),
    toObject: buildJsonTransform(),
  }
);

export const Workspace = mongoose.model('Workspace', workspaceSchema);

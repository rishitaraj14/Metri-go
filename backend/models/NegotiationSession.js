import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { buildJsonTransform } from './schemaHelpers.js';

const messageEntrySchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
  },
  { _id: false }
);

const negotiationSessionSchema = new mongoose.Schema(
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
    journeyId: {
      type: String,
      default: null,
    },
    city: { type: String, required: true },
    driverName: { type: String, required: true },
    askingFare: { type: Number, required: true },
    finalFare: { type: Number, default: null },
    status: {
      type: String,
      enum: ['negotiating', 'accepted', 'rejected'],
      default: 'negotiating',
    },
    bargainScore: { type: Number, default: null },
    messages: { type: [messageEntrySchema], default: [] },
  },
  {
    collection: 'negotiation_logs',
    timestamps: true,
    toJSON: buildJsonTransform(),
    toObject: buildJsonTransform(),
  }
);

negotiationSessionSchema.index({ workspaceId: 1, updatedAt: -1 });

export const NegotiationSession = mongoose.model('NegotiationSession', negotiationSessionSchema);

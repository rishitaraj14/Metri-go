import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { buildJsonTransform } from './schemaHelpers.js';

const journeySchema = new mongoose.Schema(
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
    city: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    originName: { type: String, required: true, trim: true },
    destName: { type: String, required: true, trim: true },
    originCoords: { type: [Number], required: true },
    destCoords: { type: [Number], required: true },
    distanceKm: { type: Number, required: true },
    durationMin: { type: Number, required: true },
    timeSlot: {
      type: String,
      enum: ['now', 'peak', 'night', 'offpeak'],
      default: 'now',
    },
    selectedMode: {
      type: String,
      enum: ['auto', 'cab', 'metro', 'bus', 'walk'],
      required: true,
    },
    recommendedMode: {
      type: String,
      enum: ['auto', 'cab', 'metro', 'bus', 'walk'],
      required: true,
    },
    currencyCode: { type: String, required: true },
    currencySymbol: { type: String, required: true },
    isPinned: { type: Boolean, default: false },
    weather: { type: mongoose.Schema.Types.Mixed, default: null },
    fares: { type: mongoose.Schema.Types.Mixed, required: true },
    route: { type: mongoose.Schema.Types.Mixed, required: true },
    insights: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  {
    collection: 'journeys',
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: buildJsonTransform(),
    toObject: buildJsonTransform(),
  }
);

journeySchema.index({ workspaceId: 1, isPinned: -1, createdAt: -1 });

export const Journey = mongoose.model('Journey', journeySchema);

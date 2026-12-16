import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { buildJsonTransform } from './schemaHelpers.js';

const chatMessageSchema = new mongoose.Schema(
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
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: { type: String, required: true },
    provider: {
      type: String,
      enum: ['gemini', 'local-engine'],
      default: 'local-engine',
    },
  },
  {
    collection: 'chat_messages',
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: buildJsonTransform(),
    toObject: buildJsonTransform(),
  }
);

chatMessageSchema.index({ workspaceId: 1, journeyId: 1, createdAt: 1 });

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);

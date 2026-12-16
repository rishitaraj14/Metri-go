import { randomUUID } from 'node:crypto';
import { ChatMessage } from '../models/ChatMessage.js';
import { Journey } from '../models/Journey.js';
import { NegotiationSession } from '../models/NegotiationSession.js';
import {
  evaluateNegotiationTurn,
  formatMoney,
  generateCopilotReply,
  getDriverPersona,
} from '../services/aiService.js';

function toNegotiationResponse(doc) {
  return {
    sessionId: doc._id,
    driverName: doc.driverName,
    status: doc.status,
    askingFare: doc.askingFare,
    finalFare: doc.finalFare,
    bargainScore: doc.bargainScore,
    messages: doc.messages,
  };
}

export async function listChat(req, res) {
  const journeyId = typeof req.query.journeyId === 'string' ? req.query.journeyId : null;
  const filter = journeyId
    ? { workspaceId: req.workspace.id, journeyId }
    : { workspaceId: req.workspace.id, journeyId: null };
  try {
    const docs = await ChatMessage.find(filter).sort({ createdAt: 1 }).limit(100);
    res.json(docs.map((d) => d.toJSON()));
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Failed to load chat history.' });
  }
}

export async function sendChat(req, res) {
  const workspaceId = req.workspace.id;
  const { journeyId, message } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Message is required.' });
  }

  try {
    const cleanJourneyId = journeyId ? String(journeyId) : null;
    const journeyDoc = cleanJourneyId
      ? await Journey.findOne({ _id: cleanJourneyId, workspaceId })
      : null;
    const journey = journeyDoc ? journeyDoc.toJSON() : null;

    const historyDocs = await ChatMessage.find(
      cleanJourneyId ? { workspaceId, journeyId: cleanJourneyId } : { workspaceId, journeyId: null }
    )
      .sort({ createdAt: 1 })
      .limit(100);
    const history = historyDocs.map((d) => d.toJSON());

    const userMsgDoc = await ChatMessage.create({
      workspaceId,
      journeyId: cleanJourneyId,
      role: 'user',
      content: String(message).trim(),
      provider: 'local-engine',
    });

    const reply = await generateCopilotReply({
      journey,
      history,
      userInput: String(message).trim(),
    });

    const assistantMsgDoc = await ChatMessage.create({
      workspaceId,
      journeyId: cleanJourneyId,
      role: 'assistant',
      content: reply.content,
      provider: reply.provider,
    });

    res.status(201).json({
      userMessage: userMsgDoc.toJSON(),
      assistantMessage: assistantMsgDoc.toJSON(),
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Chat failed.' });
  }
}

export async function clearChat(req, res) {
  const journeyId = typeof req.query.journeyId === 'string' ? req.query.journeyId : null;
  try {
    if (journeyId) {
      await ChatMessage.deleteMany({ workspaceId: req.workspace.id, journeyId });
    } else {
      await ChatMessage.deleteMany({ workspaceId: req.workspace.id });
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Failed to clear chat.' });
  }
}

export async function negotiateFare(req, res) {
  const workspaceId = req.workspace.id;
  const { journeyId, sessionId, offerText, reset } = req.body || {};

  if (!journeyId) {
    return res.status(400).json({ error: 'journeyId is required.' });
  }

  try {
    const journeyDoc = await Journey.findOne({ _id: String(journeyId), workspaceId });
    if (!journeyDoc) {
      return res.status(404).json({ error: 'Journey not found.' });
    }
    const journey = journeyDoc.toJSON();
    const fares = journey.fares;
    const sym = fares.currencySymbol;
    const cc = fares.currencyCode;

    if (!sessionId || reset) {
      const rawAsk = fares.auto.streetMax * 1.25;
      const initialAsk =
        cc === 'INR' || cc === 'JPY' ? Math.round(rawAsk) : Number(rawAsk.toFixed(2));
      const newDoc = await NegotiationSession.create({
        _id: randomUUID(),
        workspaceId,
        journeyId: journey.id,
        city: journey.city,
        driverName: getDriverPersona(journey.city),
        status: 'negotiating',
        askingFare: initialAsk,
        finalFare: null,
        bargainScore: null,
        messages: [
          {
            role: 'assistant',
            content: `Route ${journey.originName} to ${journey.destName} (${journey.distanceKm} km). Asking ${formatMoney(initialAsk, sym, cc)} for this ride. What is your counter-offer?`,
          },
        ],
      });
      return res.status(201).json(toNegotiationResponse(newDoc));
    }

    const existingDoc = await NegotiationSession.findOne({ _id: String(sessionId), workspaceId });
    if (!existingDoc) {
      return res.status(404).json({ error: 'Negotiation session not found.' });
    }

    const existingSession = toNegotiationResponse(existingDoc);
    if (!offerText || !String(offerText).trim()) {
      return res.json(existingSession);
    }

    const updated = evaluateNegotiationTurn({
      session: existingSession,
      fares,
      userOfferText: String(offerText).trim(),
    });

    existingDoc.status = updated.status;
    existingDoc.finalFare = updated.finalFare;
    existingDoc.bargainScore = updated.bargainScore;
    existingDoc.messages = updated.messages;
    await existingDoc.save();

    return res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Negotiation failed.' });
  }
}

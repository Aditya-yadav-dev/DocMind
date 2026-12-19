import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import Chat from '../models/chatModel.js';
import { retrieve, streamAnswer } from '../ai/rag.js';

const MAX_MESSAGES = 200;
const MAX_QUESTION_LENGTH = 2000;

const findChat = async (req, res) => {
  const { chatId } = req.params;
  const chat = mongoose.isValidObjectId(chatId)
    ? await Chat.findOne({ _id: chatId, workspace: req.workspace._id, owner: req.user._id })
    : null;
  if (!chat) {
    res.status(404);
    throw new Error('Chat not found');
  }
  return chat;
};

const friendlyError = (err) => {
  const status = err?.status ?? err?.response?.status;
  if (status === 429) return 'The AI service is rate-limited right now. Please try again in a minute.';
  if (/model/i.test(err?.message || '') && /(not found|decommission|deprecat|does not exist)/i.test(err.message)) {
    return 'The configured AI model is unavailable. Check GROQ_MODEL on the server.';
  }
  return 'Something went wrong while generating the answer.';
};

// GET /api/workspaces/:workspaceId/chats
export const listChats = asyncHandler(async (req, res) => {
  const chats = await Chat.find({ workspace: req.workspace._id, owner: req.user._id })
    .select('title createdAt updatedAt')
    .sort({ updatedAt: -1 });
  res.json(chats);
});

// POST /api/workspaces/:workspaceId/chats
export const createChat = asyncHandler(async (req, res) => {
  const chat = await Chat.create({ workspace: req.workspace._id, owner: req.user._id });
  res.status(201).json(chat);
});

// GET /api/workspaces/:workspaceId/chats/:chatId
export const getChat = asyncHandler(async (req, res) => {
  res.json(await findChat(req, res));
});

// DELETE /api/workspaces/:workspaceId/chats/:chatId
export const deleteChat = asyncHandler(async (req, res) => {
  const chat = await findChat(req, res);
  await chat.deleteOne();
  res.json({ message: 'Chat deleted' });
});

// POST /api/workspaces/:workspaceId/chats/:chatId/messages  (Server-Sent Events)
export const sendMessage = asyncHandler(async (req, res) => {
  const chat = await findChat(req, res);

  const question = typeof req.body.question === 'string' ? req.body.question.trim() : '';
  if (!question) {
    res.status(400);
    throw new Error('Question is required');
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    res.status(400);
    throw new Error(`Question is too long (max ${MAX_QUESTION_LENGTH} characters)`);
  }
  if (chat.messages.length >= MAX_MESSAGES) {
    res.status(400);
    throw new Error('This chat is full. Please start a new chat.');
  }

  // From here on we are streaming
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // stop proxies from buffering the stream
  res.flushHeaders();

  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  // If the browser disconnects (Stop button, tab closed), cancel the LLM call
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const chunks = await retrieve(question, req.workspace._id);

    const sources = chunks.map((c) => ({
      index: c.index,
      filename: c.filename,
      page: c.page,
      text: c.text.slice(0, 600),
      score: c.score,
    }));
    send('sources', sources);

    let answer = '';
    for await (const token of streamAnswer({
      question,
      chunks,
      history: chat.messages,
      signal: controller.signal,
    })) {
      answer += token;
      send('token', { text: token });
    }

    if (!answer.trim()) throw new Error('The model returned an empty answer');

    // Save both messages only once the turn has fully succeeded
    chat.messages.push(
      { role: 'user', content: question },
      { role: 'assistant', content: answer, sources }
    );
    if (chat.title === 'New chat') chat.title = question.slice(0, 60);
    await chat.save();

    send('done', { messageCount: chat.messages.length });
  } catch (err) {
    if (!controller.signal.aborted) {
      console.error('Chat stream failed:', err.message);
      send('error', { message: friendlyError(err) });
    }
  } finally {
    res.end();
  }
});
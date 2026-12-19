import fs from 'fs/promises';
import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import DocumentModel from '../models/documentModel.js';
import { ingestFile } from '../ai/ingest/ingestDocument.js';
import { deleteVectors, searchChunks } from '../ai/vectorStore.js';

const processInBackground = async (doc, filePath) => {
  try {
    const { chunkCount, pageCount } = await ingestFile({
      filePath,
      originalName: doc.originalName,
      workspaceId: doc.workspace,
      documentId: doc._id,
    });
    doc.status = 'ready';
    doc.chunkCount = chunkCount;
    doc.pageCount = pageCount;
    await doc.save();
  } catch (err) {
    console.error(`Ingestion failed for ${doc._id}: ${err.message}`);
    await deleteVectors('documentId', doc._id).catch(() => {}); // remove partial vectors
    doc.status = 'failed';
    doc.errorMessage = (err.message || 'Unknown error').slice(0, 300);
    await doc.save().catch(() => {});
  } finally {
    await fs.unlink(filePath).catch(() => {}); // always remove the temp file
  }
};

// POST /api/workspaces/:workspaceId/documents
export const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error('No file uploaded');
  }

  const doc = await DocumentModel.create({
    workspace: req.workspace._id,
    owner: req.user._id,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
  });

  res.status(202).json(doc);
  processInBackground(doc, req.file.path); // intentionally not awaited
});

// GET /api/workspaces/:workspaceId/documents
export const listDocuments = asyncHandler(async (req, res) => {
  const docs = await DocumentModel.find({
    workspace: req.workspace._id,
    owner: req.user._id,
  }).sort({ createdAt: -1 });
  res.json(docs);
});

// DELETE /api/workspaces/:workspaceId/documents/:docId
export const deleteDocument = asyncHandler(async (req, res) => {
  const { docId } = req.params;
  const doc = mongoose.isValidObjectId(docId)
    ? await DocumentModel.findOne({ _id: docId, workspace: req.workspace._id, owner: req.user._id })
    : null;

  if (!doc) {
    res.status(404);
    throw new Error('Document not found');
  }
  if (doc.status === 'processing') {
    res.status(409);
    throw new Error('Document is still processing. Try again in a moment.');
  }

  await deleteVectors('documentId', doc._id);
  await doc.deleteOne();
  res.json({ message: 'Document deleted' });
});

// GET /api/workspaces/:workspaceId/documents/search?q=...
// Temporary testing endpoint; Phase 4 turns this into a real chat.
export const searchDocuments = asyncHandler(async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) {
    res.status(400);
    throw new Error('Query (q) is required');
  }
  const k = Math.min(Number(req.query.k) || 4, 10);
  res.json(await searchChunks(q, req.workspace._id, k));
});
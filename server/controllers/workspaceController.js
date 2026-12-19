import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import Workspace from '../models/workspaceModel.js';
import DocumentModel from '../models/documentModel.js';
import { deleteVectors } from '../ai/vectorStore.js';
import Chat from '../models/chatModel.js';

// // DELETE /api/workspaces/:id
// export const deleteWorkspace = asyncHandler(async (req, res) => {
//   const workspace = await findOwned(req, res);

//   // Vectors first: if Qdrant fails, nothing is orphaned
//   await deleteVectors('workspaceId', workspace._id);
//   await DocumentModel.deleteMany({ workspace: workspace._id });
//   await workspace.deleteOne();

//   res.json({ message: 'Workspace deleted' });
// });

const findOwned = async (req, res) => {
  const { id } = req.params;
  const workspace = mongoose.isValidObjectId(id)
    ? await Workspace.findOne({ _id: id, owner: req.user._id })
    : null;
  if (!workspace) {
    res.status(404);
    throw new Error('Workspace not found');
  }
  return workspace;
};

// GET /api/workspaces
export const getWorkspaces = asyncHandler(async (req, res) => {
  console.log('Fetching workspaces for user:', req.user._id);
  const workspaces = await Workspace.find({ owner: req.user._id }).sort({ createdAt: -1 });
  res.json(workspaces);
});

// POST /api/workspaces
export const createWorkspace = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name || !name.trim()) {
    res.status(400);
    throw new Error('Workspace name is required');
  }
  const workspace = await Workspace.create({ owner: req.user._id, name, description });
  res.status(201).json(workspace);
});

// GET /api/workspaces/:id
export const getWorkspace = asyncHandler(async (req, res) => {
  res.json(await findOwned(req, res));
});

// PUT /api/workspaces/:id
export const updateWorkspace = asyncHandler(async (req, res) => {
  const workspace = await findOwned(req, res);
  if (req.body.name !== undefined) workspace.name = req.body.name;
  if (req.body.description !== undefined) workspace.description = req.body.description;
  res.json(await workspace.save());
});

// DELETE /api/workspaces/:id
// Phase 3 will extend this to also delete the workspace's documents and vectors.
// export const deleteWorkspace = asyncHandler(async (req, res) => {
//   const workspace = await findOwned(req, res);

//   // Vectors first: if Qdrant fails, nothing is orphaned
//   await deleteVectors('workspaceId', workspace._id);
//   await DocumentModel.deleteMany({ workspace: workspace._id });
//   await workspace.deleteOne();

//   res.json({ message: 'Workspace deleted' });
// });

export const deleteWorkspace = asyncHandler(async (req, res) => {
  console.log('Deleting workspace:');
  const workspace = await findOwned(req, res);
  console.log('Found workspace:', workspace);
  await deleteVectors('workspaceId', workspace._id);
  await DocumentModel.deleteMany({ workspace: workspace._id });
  await Chat.deleteMany({ workspace: workspace._id });
  await workspace.deleteOne();
  console.log('Workspace deleted:', workspace._id);
  res.json({ message: 'Workspace deleted' });
});
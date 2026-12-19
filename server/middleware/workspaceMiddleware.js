import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import Workspace from '../models/workspaceModel.js';

export const requireWorkspace = asyncHandler(async (req, res, next) => {
  const { workspaceId } = req.params;
  const workspace = mongoose.isValidObjectId(workspaceId)
    ? await Workspace.findOne({ _id: workspaceId, owner: req.user._id })
    : null;

  if (!workspace) {
    res.status(404);
    throw new Error('Workspace not found');
  }

  req.workspace = workspace;
  next();
});
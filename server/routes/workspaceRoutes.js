import express from 'express';
import {
  getWorkspaces,
  createWorkspace,
  getWorkspace,
  updateWorkspace,
  deleteWorkspace,
} from '../controllers/workspaceController.js';
import documentRoutes from './documentRoutes.js';
import { protect } from '../middleware/authMiddleware.js';
import chatRoutes from './chatRoutes.js';

const router = express.Router();

router.use(protect); // every workspace route requires login

router.use('/:workspaceId/documents', documentRoutes);
router.route('/').get(getWorkspaces).post(createWorkspace);
router.route('/:id').get(getWorkspace).put(updateWorkspace).delete(deleteWorkspace);

router.use('/:workspaceId/documents', documentRoutes);
router.use('/:workspaceId/chats', chatRoutes);

export default router;
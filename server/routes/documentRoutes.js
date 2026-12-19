import express from 'express';
import {
  uploadDocument,
  listDocuments,
  deleteDocument,
  searchDocuments,
} from '../controllers/documentController.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';
import { uploadSingleDocument } from '../middleware/uploadMiddleware.js';

const router = express.Router({ mergeParams: true }); // gives access to :workspaceId

router.use(requireWorkspace);

router.route('/').get(listDocuments).post(uploadSingleDocument, uploadDocument);
router.get('/search', searchDocuments);
router.delete('/:docId', deleteDocument);

export default router;
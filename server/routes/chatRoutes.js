import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  listChats,
  createChat,
  getChat,
  deleteChat,
  sendMessage,
} from '../controllers/chatController.js';
import { requireWorkspace } from '../middleware/workspaceMiddleware.js';

const router = express.Router({ mergeParams: true });

const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15, // questions per user per minute
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  handler: (req, res, next) => {
    res.status(429);
    next(new Error('Too many questions. Please wait a minute.'));
  },
});

router.use(requireWorkspace);

router.route('/').get(listChats).post(createChat);
router.route('/:chatId').get(getChat).delete(deleteChat);
router.post('/:chatId/messages', askLimiter, sendMessage);

export default router;
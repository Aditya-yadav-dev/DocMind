import mongoose from 'mongoose';

const sourceSchema = new mongoose.Schema(
  {
    index: Number,
    filename: String,
    page: Number,
    text: String,
    score: Number,
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    sources: { type: [sourceSchema], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const chatSchema = new mongoose.Schema(
  {
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'New chat', maxlength: 80 },
    messages: { type: [messageSchema], default: [] },
    summary: { type: String, default: '' }, // running summary of older messages
    summarizedCount: { type: Number, default: 0 }, // how many messages the summary covers
  },
  { timestamps: true }
);

export default mongoose.model('Chat', chatSchema);
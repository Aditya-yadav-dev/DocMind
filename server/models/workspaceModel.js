import mongoose from 'mongoose';

const workspaceSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 200, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Workspace', workspaceSchema);
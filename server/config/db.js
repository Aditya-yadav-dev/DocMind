import mongoose from 'mongoose';
import DocumentModel from '../models/documentModel.js';

const connectDB = async () => {
  try {
    console.log('Connecting to MongoDB...', process.env.MONGO_URI);
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    await DocumentModel.updateMany(
      { status: 'processing' },
      { status: 'failed', errorMessage: 'Interrupted by a server restart. Please re-upload.' }
    );
    
  } catch (error) {
    console.error(`MongoDB error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
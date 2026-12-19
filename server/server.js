import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/authRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import connectDB from './config/db.js';
import { errorHandler } from './middleware/errorMiddleware.js';
import { initVectorStore } from './ai/vectorStore.js';
import { rateLimit } from 'express-rate-limit';


dotenv.config();
connectDB();
// initVectorStore()
//   .then(() => console.log('Qdrant ready'))
//   .catch((err) => console.error('Qdrant init failed:', err.message));

const app = express();
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
}));

const allowedOrigins = ['http://localhost:5173'];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) callback(null, true);
      else callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRoutes);
app.use('/api/workspaces', workspaceRoutes);

app.get('/', (req, res) => res.send('DocMind API is running...'));

app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
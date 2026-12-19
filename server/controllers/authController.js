import asyncHandler from 'express-async-handler';
import { z } from 'zod';
import User from '../models/userModel.js';
import generateToken from '../utils/generateToken.js';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const sendUser = (res, user, status = 200) =>
  res.status(status).json({ _id: user._id, name: user.name, email: user.email });

// POST /api/auth/register
export const registerUser = asyncHandler(async (req, res) => {
    console.log('Registering user with data:', req.body); // Debugging line
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400);
    throw new Error(parsed.error.issues[0].message);
  }
  const { name, email, password } = parsed.data;

  if (await User.findOne({ email })) {
    res.status(400);
    throw new Error('User already exists');
  }

  const user = await User.create({ name, email, password });
  generateToken(res, user._id);
  sendUser(res, user, 201);
});

// POST /api/auth/login
export const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email?.toLowerCase().trim() });

  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error('Invalid email or password');
  }

  generateToken(res, user._id);
  sendUser(res, user);
});

// POST /api/auth/logout
export const logoutUser = (req, res) => {
  res.cookie('jwt', '', { httpOnly: true, expires: new Date(0) });
  res.json({ message: 'Logged out' });
};

// GET /api/auth/profile
export const getProfile = (req, res) => sendUser(res, req.user);
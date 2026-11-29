import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://tayush2601_db_user:1EPPCeftNaE0OBod@cluster0.t8jp6dd.mongodb.net/signsetu?retryWrites=true&w=majority';
const JWT_SECRET = process.env.JWT_SECRET || 'signsetu_jwt_super_secret_production_key_2026_auth';

// User Schema cached across serverless invocations
let cachedDb = null;
async function connectToDatabase() {
  if (cachedDb && mongoose.connection.readyState === 1) {
    return cachedDb;
  }
  cachedDb = await mongoose.connect(MONGODB_URI, {
    bufferCommands: false,
  });
  return cachedDb;
}

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    await connectToDatabase();
  } catch (dbErr) {
    console.error('Database connection failed:', dbErr);
    return res.status(500).json({ error: 'Database connection failed. Please try again later.' });
  }

  const { path } = req.query;
  const action = Array.isArray(path) ? path.join('/') : path || '';

  // POST /api/auth/signup
  if (req.method === 'POST' && (action === 'signup' || req.url.includes('/signup'))) {
    try {
      const { name, email, password } = req.body || {};

      if (!name || !email || !password) {
        return res.status(400).json({ error: 'Name, email, and password are required.' });
      }

      const trimmedName = typeof name === 'string' ? name.trim() : '';
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

      if (trimmedName.length < 2 || trimmedName.length > 80) {
        return res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(normalizedEmail) || normalizedEmail.length > 254) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
      }

      if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      }

      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) {
        return res.status(409).json({ error: 'Email is already registered.' });
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      const user = await User.create({
        name: trimmedName,
        email: normalizedEmail,
        password: hashedPassword,
      });

      return res.status(201).json({
        message: 'Account created successfully! Please sign in.',
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
      });
    } catch (error) {
      if (error && error.code === 11000) {
        return res.status(409).json({ error: 'Email is already registered.' });
      }
      console.error('Signup error:', error);
      return res.status(500).json({ error: 'An unexpected error occurred during signup.' });
    }
  }

  // POST /api/auth/login
  if (req.method === 'POST' && (action === 'login' || req.url.includes('/login'))) {
    try {
      const { email, password } = req.body || {};

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const user = await User.findOne({ email: normalizedEmail }).select('+password');
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = jwt.sign({}, JWT_SECRET, {
        subject: user._id.toString(),
        expiresIn: '7d',
      });

      return res.status(200).json({
        message: 'Login successful.',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      return res.status(500).json({ error: 'An unexpected error occurred during login.' });
    }
  }

  // GET /api/auth/health
  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'ok',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    });
  }

  return res.status(404).json({ error: 'Auth endpoint not found.' });
}

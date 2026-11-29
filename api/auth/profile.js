import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://tayush2601_db_user:1EPPCeftNaE0OBod@cluster0.t8jp6dd.mongodb.net/signsetu?retryWrites=true&w=majority';
const JWT_SECRET = process.env.JWT_SECRET || 'signsetu_jwt_super_secret_production_key_2026_auth';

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
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    bio: { type: String, default: '' },
    avatar: { type: String, default: '' }
  },
  { timestamps: true, versionKey: false }
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST,PUT,PATCH');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    await connectToDatabase();

    const authHeader = req.headers.authorization;
    let userId = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
        userId = decoded.sub;
      } catch (err) {
        return res.status(401).json({ error: 'Session expired. Please log in again.' });
      }
    }

    // GET /api/auth/profile - Fetch fresh user profile
    if (req.method === 'GET') {
      const email = (req.query.email || '').toLowerCase().trim();
      let query = userId ? { _id: userId } : (email ? { email } : null);
      if (!query) {
        return res.status(400).json({ error: 'User identifier or email required.' });
      }

      const u = await User.findOne(query);
      if (!u) {
        return res.status(404).json({ error: 'User not found.' });
      }

      return res.status(200).json({
        user: {
          id: u._id,
          name: u.name,
          email: u.email,
          bio: u.bio || '',
          avatar: u.avatar || ''
        }
      });
    }

    // PUT /api/auth/profile - update profile
    if (req.method === 'PUT' || req.method === 'PATCH' || req.method === 'POST') {
      const { email, name, bio, avatar } = req.body || {};

      // Identify user either by token or email
      let query = userId ? { _id: userId } : (email ? { email: email.toLowerCase() } : null);
      if (!query) {
        return res.status(400).json({ error: 'User identifier or email required.' });
      }

      const updateFields = {};
      if (name) updateFields.name = name.trim();
      if (bio !== undefined) updateFields.bio = bio.trim();
      if (avatar !== undefined) updateFields.avatar = avatar;

      const updated = await User.findOneAndUpdate(query, { $set: updateFields }, { new: true });
      if (!updated) {
        return res.status(404).json({ error: 'User not found in database.' });
      }

      return res.status(200).json({
        message: 'Profile updated successfully!',
        user: {
          id: updated._id,
          name: updated.name,
          email: updated.email,
          bio: updated.bio || '',
          avatar: updated.avatar || ''
        }
      });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (error) {
    console.error('Profile update error:', error);
    return res.status(500).json({ error: 'Could not update profile.' });
  }
}

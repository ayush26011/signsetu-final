import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://tayush2601_db_user:1EPPCeftNaE0OBod@cluster0.t8jp6dd.mongodb.net/signsetu?retryWrites=true&w=majority';

let cachedDb = null;
async function connectToDatabase() {
  if (cachedDb && mongoose.connection.readyState === 1) {
    return cachedDb;
  }
  cachedDb = await mongoose.connect(MONGODB_URI, {
    bufferCommands: false,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  });
  return cachedDb;
}

const messageSchema = new mongoose.Schema(
  {
    senderEmail: { type: String, required: true, lowercase: true, trim: true },
    senderName: { type: String, default: 'Community Member' },
    senderAvatar: { type: String, default: '' },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    recipientName: { type: String, default: 'Community Member' },
    text: { type: String, required: true, trim: true },
    read: { type: Boolean, default: false }
  },
  { timestamps: true }
);

messageSchema.index({ senderEmail: 1, recipientEmail: 1, createdAt: 1 });

const Message = mongoose.models.Message || mongoose.model('Message', messageSchema);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    await connectToDatabase();

    // 1. GET /api/messages?user1=...&user2=...
    if (req.method === 'GET') {
      const user1 = (req.query.user1 || '').toLowerCase().trim();
      const user2 = (req.query.user2 || '').toLowerCase().trim();

      if (!user1 || !user2) {
        return res.status(400).json({ error: 'user1 and user2 query parameters are required.' });
      }

      const messages = await Message.find({
        $or: [
          { senderEmail: user1, recipientEmail: user2 },
          { senderEmail: user2, recipientEmail: user1 }
        ]
      })
        .sort({ createdAt: 1 })
        .limit(100)
        .lean();

      return res.status(200).json({
        messages: messages.map(m => ({
          id: m._id,
          senderEmail: m.senderEmail,
          senderName: m.senderName,
          senderAvatar: m.senderAvatar,
          recipientEmail: m.recipientEmail,
          recipientName: m.recipientName,
          text: m.text,
          createdAt: m.createdAt
        }))
      });
    }

    // 2. POST /api/messages - Send a direct message
    if (req.method === 'POST') {
      const {
        senderEmail,
        senderName,
        senderAvatar,
        recipientEmail,
        recipientName,
        text
      } = req.body || {};

      if (!senderEmail || !recipientEmail || !text || !text.trim()) {
        return res.status(400).json({ error: 'senderEmail, recipientEmail, and non-empty text are required.' });
      }

      const newMsg = await Message.create({
        senderEmail: senderEmail.toLowerCase().trim(),
        senderName: senderName || 'Community Member',
        senderAvatar: senderAvatar || '',
        recipientEmail: recipientEmail.toLowerCase().trim(),
        recipientName: recipientName || 'Community Member',
        text: text.trim()
      });

      return res.status(201).json({
        success: true,
        message: {
          id: newMsg._id,
          senderEmail: newMsg.senderEmail,
          senderName: newMsg.senderName,
          senderAvatar: newMsg.senderAvatar,
          recipientEmail: newMsg.recipientEmail,
          recipientName: newMsg.recipientName,
          text: newMsg.text,
          createdAt: newMsg.createdAt
        }
      });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    console.error('Messages API error:', err);
    return res.status(500).json({ error: 'Internal Server Error', details: err.message });
  }
}

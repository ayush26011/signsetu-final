import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://tayush2601_db_user:1EPPCeftNaE0OBod@cluster0.t8jp6dd.mongodb.net/signsetu?retryWrites=true&w=majority';

let cachedDb = null;
async function connectToDatabase() {
  if (cachedDb && mongoose.connection.readyState === 1) {
    return cachedDb;
  }
  cachedDb = await mongoose.connect(MONGODB_URI, { bufferCommands: false });
  return cachedDb;
}

const notificationSchema = new mongoose.Schema(
  {
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    senderName: { type: String, default: 'SignSetu Member' },
    senderAvatar: { type: String, default: '' },
    type: { type: String, enum: ['like', 'comment', 'friend_request', 'message', 'achievement'], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: '/community' },
    read: { type: Boolean, default: false }
  },
  { timestamps: true }
);

const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);

// Schema references for automatic activity notifications
const friendshipSchema = new mongoose.Schema(
  {
    recipientEmail: String,
    requesterName: String,
    requesterAvatar: String,
    status: String,
    createdAt: Date
  }
);
const Friendship = mongoose.models.Friendship || mongoose.model('Friendship', friendshipSchema);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST,PUT');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    await connectToDatabase();
    const userEmail = (req.query.userEmail || req.body?.userEmail || '').toLowerCase().trim();

    if (!userEmail) {
      return res.status(200).json({ notifications: [], unreadCount: 0 });
    }

    // 1. GET - Fetch user notifications (persisted notifications + real-time pending friend requests)
    if (req.method === 'GET') {
      const [customNotifs, pendingRequests] = await Promise.all([
        Notification.find({ recipientEmail: userEmail }).sort({ createdAt: -1 }).limit(30),
        Friendship.find({ recipientEmail: userEmail, status: 'pending' }).sort({ createdAt: -1 })
      ]);

      // Map pending requests into instant notifications
      const requestNotifs = pendingRequests.map(r => ({
        id: `req-${r._id}`,
        type: 'friend_request',
        senderName: r.requesterName,
        senderAvatar: r.requesterAvatar,
        title: 'New Friend Request',
        message: `${r.requesterName} wants to connect with you on SignSetu.`,
        link: '/friends',
        read: false,
        createdAt: r.createdAt
      }));

      // Combine both
      const combined = [...requestNotifs, ...customNotifs.map(n => ({
        id: n._id,
        type: n.type,
        senderName: n.senderName,
        senderAvatar: n.senderAvatar,
        title: n.title,
        message: n.message,
        link: n.link,
        read: n.read,
        createdAt: n.createdAt
      }))];

      const unreadCount = combined.filter(n => !n.read).length;
      return res.status(200).json({ notifications: combined, unreadCount });
    }

    // 2. POST - Create a notification (like, comment, message)
    if (req.method === 'POST') {
      const { recipientEmail, senderName, senderAvatar, type, title, message, link } = req.body;
      if (!recipientEmail || !title) {
        return res.status(400).json({ error: 'recipientEmail and title are required.' });
      }

      const notif = await Notification.create({
        recipientEmail: recipientEmail.toLowerCase().trim(),
        senderName: senderName || 'SignSetu Member',
        senderAvatar: senderAvatar || '',
        type: type || 'like',
        title,
        message: message || '',
        link: link || '/community',
        read: false
      });

      return res.status(201).json({ success: true, notification: notif });
    }

    // 3. PUT - Mark notifications as read
    if (req.method === 'PUT') {
      const { notificationId, markAll } = req.body;
      if (markAll) {
        await Notification.updateMany({ recipientEmail: userEmail }, { $set: { read: true } });
        return res.status(200).json({ success: true, message: 'All marked as read.' });
      }

      if (notificationId && mongoose.isValidObjectId(notificationId)) {
        await Notification.findByIdAndUpdate(notificationId, { $set: { read: true } });
        return res.status(200).json({ success: true });
      }

      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (error) {
    console.error('API /api/notifications error:', error);
    return res.status(500).json({ error: 'Database operation failed.' });
  }
}

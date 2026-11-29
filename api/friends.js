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
    socketTimeoutMS: 10000,
  });
  return cachedDb;
}

// Friendship / Friend Request Schema
const friendshipSchema = new mongoose.Schema(
  {
    requesterEmail: { type: String, required: true, lowercase: true, trim: true },
    requesterName: { type: String, default: 'Community Member' },
    requesterAvatar: { type: String, default: '' },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    recipientName: { type: String, default: 'Community Member' },
    recipientAvatar: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' }
  },
  { timestamps: true }
);

friendshipSchema.index({ requesterEmail: 1, recipientEmail: 1 }, { unique: true });

const Friendship = mongoose.models.Friendship || mongoose.model('Friendship', friendshipSchema);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    avatar: { type: String, default: '' }
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST,PUT,DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    await connectToDatabase();
    const userEmail = (req.query.userEmail || req.body?.userEmail || '').toLowerCase().trim();

    // 1. GET - Fetch friends, incoming requests, and discoverable users
    if (req.method === 'GET') {
      const search = (req.query.search || '').trim().toLowerCase();

      // Cache response slightly for quick consecutive tabs
      res.setHeader('Cache-Control', 's-maxage=2, stale-while-revalidate=10');

      // Find accepted friendships
      const [acceptedDocs, pendingRequests, sentRequests] = await Promise.all([
        userEmail
          ? Friendship.find({
              $or: [
                { requesterEmail: userEmail, status: 'accepted' },
                { recipientEmail: userEmail, status: 'accepted' }
              ]
            }).sort({ updatedAt: -1 }).lean()
          : Promise.resolve([]),
        userEmail
          ? Friendship.find({
              recipientEmail: userEmail,
              status: 'pending'
            }).sort({ createdAt: -1 }).lean()
          : Promise.resolve([]),
        userEmail
          ? Friendship.find({
              requesterEmail: userEmail,
              status: 'pending'
            }).select('recipientEmail').lean()
          : Promise.resolve([])
      ]);

      const friendEmails = acceptedDocs.map(f =>
        f.requesterEmail === userEmail ? f.recipientEmail : f.requesterEmail
      );
      const sentRecipientEmails = sentRequests.map(s => s.recipientEmail);

      // Registered users
      const query = { email: { $ne: userEmail || 'none' } };
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } }
        ];
      }

      const allUsers = await User.find(query, 'name email avatar createdAt')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();

      // Create a fast lookup map for fresh avatars from the User collection
      const userAvatarMap = {};
      const userNameMap = {};
      allUsers.forEach(u => {
        if (u.email) {
          userAvatarMap[u.email.toLowerCase()] = u.avatar || '';
          userNameMap[u.email.toLowerCase()] = u.name;
        }
      });

      // Also ensure we have avatar lookup for any friends not in the top 50 users
      const missingEmails = friendEmails.filter(e => e && !userAvatarMap[e.toLowerCase()]);
      if (missingEmails.length > 0) {
        const extraUsers = await User.find({ email: { $in: missingEmails } }, 'name email avatar').lean();
        extraUsers.forEach(u => {
          if (u.email) {
            userAvatarMap[u.email.toLowerCase()] = u.avatar || '';
            userNameMap[u.email.toLowerCase()] = u.name;
          }
        });
      }

      // Map accepted friendships to friendly user structures using fresh avatars
      const friends = acceptedDocs.map(f => {
        const isRequester = f.requesterEmail === userEmail;
        const targetEmail = (isRequester ? f.recipientEmail : f.requesterEmail)?.toLowerCase();
        const storedAvatar = isRequester ? f.recipientAvatar : f.requesterAvatar;
        const freshAvatar = userAvatarMap[targetEmail] || storedAvatar || '';
        const displayName = userNameMap[targetEmail] || (isRequester ? f.recipientName : f.requesterName);

        return {
          id: f._id,
          name: displayName,
          email: targetEmail,
          avatar: freshAvatar,
          status: 'Online',
          friendshipId: f._id,
          since: f.updatedAt
        };
      });

      const formattedRequests = pendingRequests.map(r => {
        const reqEmail = r.requesterEmail?.toLowerCase();
        const freshAvatar = userAvatarMap[reqEmail] || r.requesterAvatar || '';
        const reqName = userNameMap[reqEmail] || r.requesterName;
        return {
          id: r._id,
          name: reqName,
          email: reqEmail,
          avatar: freshAvatar,
          createdAt: r.createdAt
        };
      });

      return res.status(200).json({
        friends,
        requests: formattedRequests,
        discoverableUsers: allUsers.map(u => ({
          id: u._id,
          name: u.name,
          email: u.email,
          avatar: u.avatar || '',
          isFriend: friendEmails.includes(u.email),
          isPendingSent: sentRecipientEmails.includes(u.email)
        }))
      });
    }

    // 2. POST - Send a friend request
    if (req.method === 'POST') {
      const {
        requesterEmail,
        requesterName,
        requesterAvatar,
        recipientEmail,
        recipientName,
        recipientAvatar
      } = req.body;

      if (!requesterEmail || !recipientEmail) {
        return res.status(400).json({ error: 'Both requesterEmail and recipientEmail are required.' });
      }

      if (requesterEmail.toLowerCase() === recipientEmail.toLowerCase()) {
        return res.status(400).json({ error: 'You cannot send a friend request to yourself.' });
      }

      // Check if friendship already exists
      const existing = await Friendship.findOne({
        $or: [
          { requesterEmail: requesterEmail.toLowerCase(), recipientEmail: recipientEmail.toLowerCase() },
          { requesterEmail: recipientEmail.toLowerCase(), recipientEmail: requesterEmail.toLowerCase() }
        ]
      });

      if (existing) {
        if (existing.status === 'accepted') {
          return res.status(400).json({ error: 'You are already friends!' });
        }
        if (existing.status === 'pending') {
          // If the other party had already requested, auto-accept
          if (existing.recipientEmail === requesterEmail.toLowerCase()) {
            existing.status = 'accepted';
            await existing.save();
            return res.status(200).json({ success: true, status: 'accepted', message: 'Friend request accepted!' });
          }
          return res.status(400).json({ error: 'Friend request already pending.' });
        }
        // If rejected previously, reactivate to pending
        existing.status = 'pending';
        existing.requesterEmail = requesterEmail.toLowerCase();
        existing.requesterName = requesterName || 'Community Member';
        existing.requesterAvatar = requesterAvatar || '';
        existing.recipientEmail = recipientEmail.toLowerCase();
        existing.recipientName = recipientName || 'Community Member';
        existing.recipientAvatar = recipientAvatar || '';
        await existing.save();
        return res.status(200).json({ success: true, message: 'Friend request sent!' });
      }

      const newFriendship = await Friendship.create({
        requesterEmail: requesterEmail.toLowerCase(),
        requesterName: requesterName || 'Community Member',
        requesterAvatar: requesterAvatar || '',
        recipientEmail: recipientEmail.toLowerCase(),
        recipientName: recipientName || 'Community Member',
        recipientAvatar: recipientAvatar || '',
        status: 'pending'
      });

      return res.status(201).json({ success: true, friendship: newFriendship });
    }

    // 3. PUT - Accept or Reject a request
    if (req.method === 'PUT') {
      const { requestId, action } = req.body; // action: 'accept' | 'reject'
      if (!requestId || !['accept', 'reject'].includes(action)) {
        return res.status(400).json({ error: 'Valid requestId and action (accept/reject) required.' });
      }

      const friendship = await Friendship.findById(requestId);
      if (!friendship) {
        return res.status(404).json({ error: 'Request not found.' });
      }

      if (action === 'accept') {
        friendship.status = 'accepted';
        await friendship.save();
        return res.status(200).json({ success: true, message: 'Friend request accepted!' });
      } else {
        await Friendship.findByIdAndDelete(requestId);
        return res.status(200).json({ success: true, message: 'Friend request declined.' });
      }
    }

    // 4. DELETE - Remove Friend
    if (req.method === 'DELETE') {
      const { friendshipId } = req.body;
      if (!friendshipId) {
        return res.status(400).json({ error: 'friendshipId is required.' });
      }
      await Friendship.findByIdAndDelete(friendshipId);
      return res.status(200).json({ success: true, message: 'Friend removed.' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('API /api/friends error:', error);
    return res.status(500).json({ error: 'Internal server error', details: error.message });
  }
}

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

const postSchema = new mongoose.Schema(
  {
    author: { type: String, required: true },
    authorEmail: { type: String, default: '' },
    avatar: { type: String, default: '' },
    content: { type: String, required: true },
    tag: { type: String, default: '#General' },
    likes: { type: Number, default: 0 },
    comments: { type: Number, default: 0 },
    mockComments: [{ type: String }],
    hasVideo: { type: Boolean, default: false }
  },
  { timestamps: true }
);

const Post = mongoose.models.Post || mongoose.model('Post', postSchema);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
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

    // GET /api/posts - Fetch real community posts, registered users, and accurate counts
    if (req.method === 'GET') {
      const [posts, memberCount, users] = await Promise.all([
        Post.find({}).sort({ createdAt: -1 }).limit(50),
        User.countDocuments({}),
        User.find({}, 'name avatar email createdAt').sort({ createdAt: -1 }).limit(10)
      ]);

      return res.status(200).json({
        posts,
        stats: {
          activeMembers: Math.max(memberCount, 1),
          liveRooms: 0,
          postsToday: posts.length
        },
        members: users
      });
    }

    // POST /api/posts - Create a new community post
    if (req.method === 'POST') {
      const { author, authorEmail, avatar, content, tag, hasVideo } = req.body || {};
      if (!content || !content.trim()) {
        return res.status(400).json({ error: 'Post content is required.' });
      }

      const newPost = await Post.create({
        author: author || 'Community Member',
        authorEmail: authorEmail || '',
        avatar: avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
        content: content.trim(),
        tag: tag || '#General',
        likes: 0,
        comments: 0,
        mockComments: [],
        hasVideo: Boolean(hasVideo)
      });

      return res.status(201).json({ message: 'Post created successfully!', post: newPost });
    }

    // PUT /api/posts - Like post
    if (req.method === 'PUT') {
      const { id, likeDelta } = req.body || {};
      if (id && mongoose.isValidObjectId(id)) {
        const updated = await Post.findByIdAndUpdate(
          id,
          { $inc: { likes: likeDelta || 1 } },
          { new: true }
        );
        return res.status(200).json({ post: updated });
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (error) {
    console.error('Community Posts API error:', error);
    return res.status(500).json({ error: 'Database operation failed.' });
  }
}

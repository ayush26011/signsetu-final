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

const commentSchema = new mongoose.Schema(
  {
    author: { type: String, required: true },
    authorEmail: { type: String, default: '' },
    avatar: { type: String, default: '' },
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  }
);

const postSchema = new mongoose.Schema(
  {
    author: { type: String, required: true },
    authorEmail: { type: String, default: '' },
    avatar: { type: String, default: '' },
    content: { type: String, required: true },
    tag: { type: String, default: '#General' },
    likes: { type: Number, default: 0 },
    likedBy: [{ type: String }], // Array of user emails who liked
    comments: { type: Number, default: 0 },
    commentsList: [commentSchema],
    image: { type: String, default: '' },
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

    // 1. GET /api/posts - Fetch real community posts, registered users, and accurate counts
    if (req.method === 'GET') {
      const [rawPosts, memberCount, users] = await Promise.all([
        Post.find({}).sort({ createdAt: -1 }).limit(50),
        User.countDocuments({}),
        User.find({}, 'name avatar email createdAt').sort({ createdAt: -1 }).limit(20)
      ]);

      // Create quick email-to-avatar map from registered users to ensure up-to-date photo is ALWAYS shown
      const avatarMap = {};
      users.forEach(u => {
        if (u.email && u.avatar) avatarMap[u.email.toLowerCase()] = u.avatar;
      });

      const posts = rawPosts.map(p => {
        const obj = p.toObject();
        if (obj.authorEmail && avatarMap[obj.authorEmail.toLowerCase()]) {
          obj.avatar = avatarMap[obj.authorEmail.toLowerCase()];
        }
        return obj;
      });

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

    // 2. POST /api/posts - Create a new community post
    if (req.method === 'POST') {
      const { author, authorEmail, avatar, content, tag, hasVideo, image } = req.body || {};
      if (!content || !content.trim()) {
        return res.status(400).json({ error: 'Post content is required.' });
      }

      const newPost = await Post.create({
        author: author || 'Community Member',
        authorEmail: authorEmail || '',
        avatar: avatar || '',
        content: content.trim(),
        tag: tag || '#General',
        likes: 0,
        likedBy: [],
        comments: 0,
        commentsList: [],
        image: image || '',
        hasVideo: Boolean(hasVideo)
      });

      return res.status(201).json({ message: 'Post created successfully!', post: newPost });
    }

    // 3. PUT /api/posts - Handle Likes (1 per email) or Adding a Comment
    if (req.method === 'PUT') {
      const { id, action, userEmail, commentText, authorName, authorAvatar } = req.body || {};
      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ error: 'Valid post ID required.' });
      }

      const post = await Post.findById(id);
      if (!post) {
        return res.status(404).json({ error: 'Post not found.' });
      }

      // ACTION: LIKE / UNLIKE (Strictly 1 like per user ID/email)
      if (action === 'toggle-like') {
        const email = (userEmail || '').toLowerCase().trim();
        if (!email) {
          return res.status(400).json({ error: 'User email is required to like a post.' });
        }

        const hasLiked = post.likedBy && post.likedBy.includes(email);
        if (hasLiked) {
          post.likedBy = post.likedBy.filter(e => e !== email);
          post.likes = Math.max(0, (post.likes || 1) - 1);
        } else {
          if (!post.likedBy) post.likedBy = [];
          post.likedBy.push(email);
          post.likes = (post.likes || 0) + 1;
        }

        await post.save();
        return res.status(200).json({ post, hasLiked: !hasLiked });
      }

      // ACTION: ADD COMMENT (Unlimited, displayed & stored)
      if (action === 'comment') {
        if (!commentText || !commentText.trim()) {
          return res.status(400).json({ error: 'Comment text cannot be empty.' });
        }

        const newComment = {
          author: authorName || 'Community Member',
          authorEmail: userEmail || '',
          avatar: authorAvatar || '',
          text: commentText.trim(),
          createdAt: new Date()
        };

        if (!post.commentsList) post.commentsList = [];
        post.commentsList.push(newComment);
        post.comments = post.commentsList.length;

        await post.save();
        return res.status(200).json({ post, comment: newComment });
      }

      return res.status(400).json({ error: 'Unsupported action.' });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (error) {
    console.error('Community Posts API error:', error);
    return res.status(500).json({ error: 'Database operation failed.' });
  }
}

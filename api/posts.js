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
    likedBy: [{ type: String }],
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

    // 1. GET /api/posts - Lightning fast lean queries
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 's-maxage=2, stale-while-revalidate=10');

      const [posts, memberCount, users] = await Promise.all([
        Post.find({}).lean().sort({ createdAt: -1 }).limit(30),
        User.estimatedDocumentCount(),
        User.find({}, 'name avatar email').lean().sort({ createdAt: -1 }).limit(10)
      ]);

      // Build quick user avatar lookup map so posts always display the author's real latest avatar
      const userMap = {};
      users.forEach(u => {
        if (u.email) userMap[u.email.toLowerCase()] = u.avatar;
      });

      // Also ensure any post authors not in top 10 users have their latest avatar
      const postAuthorEmails = posts.map(p => p.authorEmail?.toLowerCase()).filter(e => e && !userMap[e]);
      if (postAuthorEmails.length > 0) {
        const extraAuthors = await User.find({ email: { $in: postAuthorEmails } }, 'email avatar').lean();
        extraAuthors.forEach(u => {
          if (u.email) userMap[u.email.toLowerCase()] = u.avatar;
        });
      }

      const enrichedPosts = posts.map(p => {
        const freshAvatar = (p.authorEmail && userMap[p.authorEmail.toLowerCase()]) || p.avatar || '';
        return {
          ...p,
          avatar: freshAvatar
        };
      });

      return res.status(200).json({
        posts: enrichedPosts,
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

      // If user has uploaded avatar in DB, fetch to ensure it matches
      let authorAvatar = avatar || '';
      if (!authorAvatar && authorEmail) {
        const u = await User.findOne({ email: authorEmail.toLowerCase() }, 'avatar').lean();
        if (u?.avatar) authorAvatar = u.avatar;
      }

      const newPost = await Post.create({
        author: author || 'Community Member',
        authorEmail: authorEmail || '',
        avatar: authorAvatar,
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

    // 3. PUT /api/posts - Likes (1 per email) or Adding a Comment
    if (req.method === 'PUT') {
      const { id, action, userEmail, commentText, authorName, authorAvatar } = req.body || {};
      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ error: 'Valid post ID required.' });
      }

      const post = await Post.findById(id);
      if (!post) {
        return res.status(404).json({ error: 'Post not found.' });
      }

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

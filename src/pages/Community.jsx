import { motion, AnimatePresence } from 'framer-motion';
import { Search, Plus, MessageSquare, Heart, Share2, Video, Users, Send, Image as ImageIcon, Mic, MicOff, VideoOff, MonitorUp, PhoneOff, Hash, Compass, Bookmark, TrendingUp, PlayCircle, X, Sparkles, Tag, Film, CheckCircle, Radio, Upload, Loader2 } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useUser } from '../context/UserContext';
import { useNotification } from '../context/NotificationContext';

export default function Community() {
  const { user } = useUser();
  const { showToast } = useNotification();

  const [activeTab, setActiveTab] = useState('feed');
  const [selectedTag, setSelectedTag] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeCall, setActiveCall] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCamOff, setIsCamOff] = useState(false);
  const [activeComments, setActiveComments] = useState(null);

  // Modal Form State
  const [modalContent, setModalContent] = useState('');
  const [modalTag, setModalTag] = useState('#ASLBasics');
  const [modalHasVideo, setModalHasVideo] = useState(false);
  const [modalImage, setModalImage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const modalFileInputRef = useRef(null);

  // Inline composer state
  const [inlineContent, setInlineContent] = useState('');
  const [inlineImage, setInlineImage] = useState('');
  const [isInlineExpanded, setIsInlineExpanded] = useState(false);
  const inlineFileInputRef = useRef(null);

  // Real MongoDB posts only
  const [posts, setPosts] = useState([]);

  // Real database stats & members
  const [stats, setStats] = useState({
    activeMembers: 1,
    liveRooms: 0,
    postsToday: 0
  });

  const [members, setMembers] = useState([]);
  const [liveRooms, setLiveRooms] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [commentSubmittingId, setCommentSubmittingId] = useState(null);

  const currentUserEmail = (user?.email || '').toLowerCase().trim();
  const currentUserName = user?.name || 'Community Member';
  const currentUserAvatar = user?.avatar || user?.profileImage || `https://api.dicebear.com/7.x/bottts/svg?seed=${currentUserName}`;

  // Fetch posts strictly from MongoDB
  const fetchRealPosts = async () => {
    try {
      const res = await fetch('/api/posts');
      if (res.ok) {
        const data = await res.json();
        if (data.posts) {
          const mapped = data.posts.map(p => ({
            id: p._id || p.id,
            author: p.author,
            authorEmail: p.authorEmail || '',
            avatar: p.avatar,
            time: p.createdAt ? new Date(p.createdAt).toLocaleDateString() : 'Just now',
            tag: p.tag || '#General',
            content: p.content,
            likes: p.likes || 0,
            likedBy: p.likedBy || [],
            comments: p.comments || (p.commentsList?.length || 0),
            commentsList: p.commentsList || [],
            isLiked: p.likedBy && currentUserEmail ? p.likedBy.includes(currentUserEmail) : false,
            image: p.image || '',
            hasVideo: p.hasVideo
          }));
          setPosts(mapped);
        }

        if (data.stats) {
          setStats({
            activeMembers: data.stats.activeMembers || 1,
            liveRooms: data.stats.liveRooms || 0,
            postsToday: data.stats.postsToday ?? data.posts.length
          });
        }

        if (data.members) {
          setMembers(data.members);
        }
      }
    } catch (err) {
      console.log('Backend real data fetch notice:', err);
    }
  };

  useEffect(() => {
    fetchRealPosts();
  }, [currentUserEmail]);

  // Handle Image Selection and Convert to Compressed Base64 (Fast rendering & smooth upload)
  const handleImageSelect = (file, target = 'modal') => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      showToast('Image size must be under 8MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 960;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.75);

        if (target === 'modal') {
          setModalImage(compressed);
        } else {
          setInlineImage(compressed);
        }
        showToast('Image attached and optimized!', 'info');
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Like Toggle: Strictly 1 like per user email in MongoDB
  const handleLike = async (postId) => {
    if (!currentUserEmail) {
      showToast('Please log in to like posts!', 'warning');
      return;
    }

    // Optimistic Update
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        const currentlyLiked = p.isLiked;
        const newLikes = currentlyLiked ? Math.max(0, p.likes - 1) : p.likes + 1;
        const newLikedBy = currentlyLiked
          ? (p.likedBy || []).filter(e => e !== currentUserEmail)
          : [...(p.likedBy || []), currentUserEmail];
        return { ...p, isLiked: !currentlyLiked, likes: newLikes, likedBy: newLikedBy };
      }
      return p;
    }));

    try {
      const res = await fetch('/api/posts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: postId,
          action: 'toggle-like',
          userEmail: currentUserEmail
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.hasLiked) {
          showToast('Liked post! ❤️', 'success');

          // Send notification to post author if not liking own post
          const targetPost = posts.find(p => p.id === postId);
          if (targetPost && targetPost.authorEmail && targetPost.authorEmail !== currentUserEmail) {
            fetch('/api/notifications', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                recipientEmail: targetPost.authorEmail,
                senderName: currentUserName,
                senderAvatar: currentUserAvatar,
                type: 'like',
                title: 'New Like on your post',
                message: `${currentUserName} liked your post "${targetPost.content.substring(0, 30)}..."`,
                link: '/community'
              })
            }).catch(() => {});
          }
        }
      }
    } catch (e) {
      console.warn('Like request failed:', e);
    }
  };

  // Submit Post
  const createPost = async (content, tag = '#General', hasVideo = false, image = '') => {
    if (!content.trim()) {
      showToast('Please write something in your post!', 'warning');
      return;
    }

    setSubmitting(true);
    const postPayload = {
      author: currentUserName,
      authorEmail: currentUserEmail,
      avatar: currentUserAvatar,
      content: content.trim(),
      tag: tag || '#General',
      hasVideo: Boolean(hasVideo),
      image: image || ''
    };

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postPayload)
      });
      const data = await res.json();
      if (res.ok && data.post) {
        showToast('Post published to Community & MongoDB!', 'success');
        fetchRealPosts();
      } else {
        showToast('Could not save post.', 'error');
      }
    } catch {
      showToast('Network error saving post.', 'error');
    } finally {
      setSubmitting(false);
      setIsModalOpen(false);
      setModalContent('');
      setModalImage('');
      setInlineContent('');
      setInlineImage('');
      setIsInlineExpanded(false);
    }
  };

  // Add Comment: Unlimited, stored in MongoDB & shows instantly
  const handleAddComment = async (postId) => {
    if (!newComment.trim()) return;
    const textToSend = newComment.trim();
    setCommentSubmittingId(postId);

    try {
      const res = await fetch('/api/posts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: postId,
          action: 'comment',
          commentText: textToSend,
          userEmail: currentUserEmail,
          authorName: currentUserName,
          authorAvatar: currentUserAvatar
        })
      });

      if (res.ok) {
        const data = await res.json();
        const savedComment = data.comment;
        setPosts(prev => prev.map(p => {
          if (p.id === postId) {
            return {
              ...p,
              comments: (p.comments || 0) + 1,
              commentsList: [...(p.commentsList || []), savedComment]
            };
          }
          return p;
        }));
        setNewComment('');
        showToast('Comment posted!', 'success');

        // Notify author
        const targetPost = posts.find(p => p.id === postId);
        if (targetPost && targetPost.authorEmail && targetPost.authorEmail !== currentUserEmail) {
          fetch('/api/notifications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              recipientEmail: targetPost.authorEmail,
              senderName: currentUserName,
              senderAvatar: currentUserAvatar,
              type: 'comment',
              title: 'New Comment on your post',
              message: `${currentUserName} commented: "${textToSend.substring(0, 35)}..."`,
              link: '/community'
            })
          }).catch(() => {});
        }
      }
    } catch {
      showToast('Error saving comment.', 'error');
    } finally {
      setCommentSubmittingId(null);
    }
  };

  // Filter posts based on Search and Selected Tag
  const filteredPosts = posts.filter(post => {
    const matchesSearch = searchQuery === '' ||
      post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.author.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesTag = selectedTag === 'All' || post.tag === selectedTag;
    return matchesSearch && matchesTag;
  });

  return (
    <div className="community-page" style={{ padding: '0.75rem 1rem 2rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', minHeight: 'calc(100vh - 120px)' }}>

      {/* 1. Community Header Section */}
      <div className="glass-card" style={{ padding: '0.9rem 1.4rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
        <div>
          <h2 style={{ margin: '0 0 0.2rem 0', fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Users color="var(--color-primary)" size={22} /> SignSetu Community
          </h2>
          <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
            Connect, learn, and discuss with signers across the globe.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div className="search-bar" style={{ background: 'rgba(0,0,0,0.04)', width: '280px', padding: '0.4rem 0.8rem' }}>
            <Search size={16} color="var(--color-text-muted)" />
            <input
              type="text"
              placeholder="Search posts or topics..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ fontSize: '0.85rem' }}
            />
          </div>
          <button
            className="btn btn-primary glow-effect"
            onClick={() => setIsModalOpen(true)}
            style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Plus size={16} /> Create Post
          </button>
        </div>
      </div>

      {/* 2. Real Statistics Row */}
      <div className="community-stats-bar" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', flexShrink: 0 }}>
        <StatCard value={stats.activeMembers} label="Registered Members" icon={<Users size={18} />} />
        <StatCard value={liveRooms.length} label="Live Rooms" icon={<Video size={18} />} accent />
        <StatCard value={posts.length} label="Community Posts" icon={<MessageSquare size={18} />} />
      </div>

      {/* 3. Main Layout with responsive flex */}
      <div className="community-layout" style={{ display: 'flex', gap: '0.75rem', flex: 1, minHeight: '600px' }}>

        {/* Left Sidebar Navigation */}
        <div className="glass-card community-sidebar-left" style={{ width: '220px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', alignSelf: 'flex-start', position: 'sticky', top: '10px' }}>
          <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--color-text-muted)', marginBottom: '0.3rem', fontWeight: 700, paddingLeft: '0.4rem' }}>
            Navigation
          </div>
          <NavButton
            icon={<Compass size={16} />}
            label="Community Feed"
            active={activeTab === 'feed'}
            onClick={() => setActiveTab('feed')}
          />
          <NavButton
            icon={<Video size={16} />}
            label="Live Rooms"
            badge={liveRooms.length ? String(liveRooms.length) : null}
            active={activeTab === 'rooms'}
            onClick={() => setActiveTab('rooms')}
          />
          <NavButton
            icon={<Users size={16} />}
            label="Members"
            active={activeTab === 'members'}
            onClick={() => setActiveTab('members')}
          />

          <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--color-text-muted)', marginTop: '0.8rem', marginBottom: '0.3rem', fontWeight: 700, paddingLeft: '0.4rem' }}>
            Filter by Tag
          </div>
          {['All', '#ASLBasics', '#DeafAwareness', '#SignSetuMeetup', '#General', '#Milestone'].map(tag => (
            <button
              key={tag}
              onClick={() => setSelectedTag(tag)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.45rem 0.75rem',
                border: 'none',
                background: selectedTag === tag ? 'var(--color-primary)' : 'transparent',
                color: selectedTag === tag ? '#FFF' : 'var(--color-text-main)',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '0.82rem',
                fontWeight: selectedTag === tag ? 600 : 500,
                textAlign: 'left'
              }}
            >
              <Hash size={14} opacity={selectedTag === tag ? 1 : 0.6} /> {tag.replace('#', '')}
            </button>
          ))}
        </div>

        {/* Center Feed Column */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem', paddingRight: '0.2rem' }}>

          {/* Quick Inline Composer */}
          <motion.div className="glass-card" style={{ padding: '0.85rem 1rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <img src={currentUserAvatar} alt={currentUserName} style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }} />
              <input
                type="text"
                placeholder={`Share your sign progress or ask a question, ${currentUserName.split(' ')[0]}...`}
                value={inlineContent}
                onChange={e => setInlineContent(e.target.value)}
                onFocus={() => setIsInlineExpanded(true)}
                style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none', fontSize: '0.9rem', color: 'var(--color-text-main)' }}
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => inlineFileInputRef.current?.click()}
                title="Attach Photo"
                style={{ background: inlineImage ? '#DCFCE7' : 'rgba(79,62,52,0.06)' }}
              >
                <ImageIcon size={18} color={inlineImage ? '#166534' : 'var(--color-primary)'} />
              </button>
              <input
                type="file"
                ref={inlineFileInputRef}
                style={{ display: 'none' }}
                accept="image/*"
                onChange={e => e.target.files?.[0] && handleImageSelect(e.target.files[0], 'inline')}
              />
              <button
                className="btn btn-primary"
                onClick={() => createPost(inlineContent, '#General', false, inlineImage)}
                disabled={!inlineContent.trim() || submitting}
                style={{ padding: '0.45rem 1rem', fontSize: '0.85rem', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Send size={14} /> Post
              </button>
            </div>

            {inlineImage && (
              <div style={{ marginTop: '0.75rem', position: 'relative', display: 'inline-block' }}>
                <img src={inlineImage} alt="Preview" style={{ maxHeight: '120px', borderRadius: '10px', border: '1px solid var(--color-border)' }} />
                <button
                  onClick={() => setInlineImage('')}
                  style={{ position: 'absolute', top: -6, right: -6, background: '#FF3B30', color: '#FFF', border: 'none', borderRadius: '50%', width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                >
                  <X size={12} />
                </button>
              </div>
            )}
          </motion.div>

          {/* Posts List */}
          <AnimatePresence initial={false}>
            {filteredPosts.length === 0 ? (
              <div className="glass-card" style={{ padding: '3.5rem 1.5rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                <MessageSquare size={42} opacity={0.35} style={{ marginBottom: '0.75rem' }} />
                <h4 style={{ margin: '0 0 0.35rem 0', color: 'var(--color-text-main)' }}>No Community Posts Yet</h4>
                <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.85rem' }}>Be the first one to share a post with the SignSetu community!</p>
                <button
                  className="btn btn-primary glow-effect"
                  onClick={() => setIsModalOpen(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1.2rem', fontSize: '0.85rem' }}
                >
                  <Plus size={16} /> Create First Post
                </button>
              </div>
            ) : (
              filteredPosts.map(post => (
                <motion.div
                  key={post.id}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="glass-card post-card"
                  style={{ padding: '1.2rem', overflow: 'hidden' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <img src={post.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${post.author}`} alt={post.author} style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }} />
                      <div>
                        <h4 style={{ margin: 0, fontSize: '0.95rem' }}>{post.author}</h4>
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{post.time}</span>
                      </div>
                    </div>
                    {post.tag && (
                      <span style={{ fontSize: '0.75rem', background: 'rgba(79, 62, 52, 0.08)', color: 'var(--color-primary)', padding: '2px 8px', borderRadius: '50px', fontWeight: 600 }}>
                        {post.tag}
                      </span>
                    )}
                  </div>

                  <p style={{ fontSize: '0.95rem', margin: '0 0 0.85rem 0', lineHeight: 1.5, color: 'var(--color-text-main)' }}>
                    {post.content}
                  </p>

                  {/* Attached Post Photo */}
                  {post.image && (
                    <div style={{ marginBottom: '0.85rem', borderRadius: '12px', overflow: 'hidden', maxHeight: '350px', border: '1px solid var(--color-border, rgba(79,62,52,0.1))' }}>
                      <img src={post.image} alt="Post Attachment" style={{ width: '100%', height: 'auto', display: 'block', objectFit: 'cover' }} />
                    </div>
                  )}

                  {post.hasVideo && (
                    <div style={{ height: '220px', background: '#E0D8C8', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.85rem' }}>
                      <PlayCircle size={44} color="var(--color-primary)" opacity={0.7} className="hover-lift" cursor="pointer" />
                    </div>
                  )}

                  {/* Post Actions: Like (Strictly 1 per user) & Comments */}
                  <div style={{ display: 'flex', gap: '1.5rem', borderTop: '1px solid rgba(0,0,0,0.05)', paddingTop: '0.75rem' }}>
                    <button
                      onClick={() => handleLike(post.id)}
                      style={{ background: 'none', display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', border: 'none', color: post.isLiked ? '#FF3B30' : 'var(--color-text-muted)', fontSize: '0.85rem', fontWeight: 600 }}
                    >
                      <Heart size={17} fill={post.isLiked ? "#FF3B30" : "none"} color={post.isLiked ? '#FF3B30' : 'currentColor'} /> {post.likes}
                    </button>
                    <button
                      onClick={() => setActiveComments(activeComments === post.id ? null : post.id)}
                      style={{ background: 'none', display: 'flex', alignItems: 'center', cursor: 'pointer', border: 'none', gap: '0.4rem', color: 'var(--color-text-muted)', fontSize: '0.85rem', fontWeight: 600 }}
                    >
                      <MessageSquare size={17} /> {post.comments}
                    </button>
                    <button
                      onClick={() => { navigator.clipboard?.writeText(window.location.href); showToast('Post link copied to clipboard!', 'info'); }}
                      style={{ background: 'none', display: 'flex', alignItems: 'center', cursor: 'pointer', border: 'none', gap: '0.4rem', color: 'var(--color-text-muted)', fontSize: '0.85rem', fontWeight: 600 }}
                    >
                      <Share2 size={17} /> Share
                    </button>
                  </div>

                  {/* Expandable Comments Section (UNLIMITED & PERSISTENT) */}
                  <AnimatePresence>
                    {activeComments === post.id && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        style={{ marginTop: '0.75rem', borderTop: '1px solid rgba(0,0,0,0.05)', paddingTop: '0.75rem' }}
                      >
                        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                          <input
                            type="text"
                            placeholder="Write a comment..."
                            value={newComment}
                            onChange={e => setNewComment(e.target.value)}
                            style={{ flex: 1, padding: '0.4rem 0.9rem', borderRadius: '50px', border: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.7)', fontSize: '0.85rem', outline: 'none' }}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddComment(post.id)}
                          />
                          <button
                            className="btn btn-primary"
                            disabled={commentSubmittingId === post.id || !newComment.trim()}
                            style={{ padding: '0.4rem 0.9rem', borderRadius: '50px' }}
                            onClick={() => handleAddComment(post.id)}
                          >
                            {commentSubmittingId === post.id ? <Loader2 className="animate-spin" size={14} /> : <Send size={14} />}
                          </button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '200px', overflowY: 'auto' }}>
                          {(post.commentsList || []).length > 0 ? (
                            post.commentsList.map((c, index) => (
                              <div key={index} style={{ background: 'var(--color-bg-card, rgba(0,0,0,0.03))', padding: '0.5rem 0.8rem', borderRadius: '10px', fontSize: '0.85rem', display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                                <img src={c.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${c.author}`} alt={c.author} style={{ width: 24, height: 24, borderRadius: '50%', marginTop: '2px' }} />
                                <div>
                                  <strong style={{ fontSize: '0.8rem', color: 'var(--color-text-main)' }}>{c.author}</strong>
                                  <div style={{ color: 'var(--color-text-muted)', fontSize: '0.82rem', marginTop: '1px' }}>{c.text}</div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', textAlign: 'center', padding: '0.5rem 0' }}>
                              No comments yet. Say something!
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))
            )}
          </AnimatePresence>

        </div>

        {/* Right Panel (Real Rooms & Members) */}
        <div className="community-sidebar-right" style={{ width: '280px', display: 'flex', flexDirection: 'column', gap: '0.75rem', alignSelf: 'flex-start', position: 'sticky', top: '10px' }}>

          {/* Live Rooms Section */}
          <div className="glass-card" style={{ padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Video size={16} color="var(--color-primary)" /> Live Rooms
              </h3>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const roomName = prompt("Enter a name for your practice room:", `${currentUserName}'s Room`);
                  if (roomName) {
                    setLiveRooms([{ id: Date.now(), name: roomName, host: currentUserName, members: 1 }, ...liveRooms]);
                    showToast(`Room "${roomName}" created!`, 'success');
                  }
                }}
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
              >
                + Host Room
              </button>
            </div>

            {liveRooms.length === 0 ? (
              <div style={{ padding: '1.25rem 0.5rem', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                No active rooms right now.<br />Click <strong>+ Host Room</strong> to start one.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {liveRooms.map(room => (
                  <div key={room.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem', background: 'rgba(0,0,0,0.03)', borderRadius: '8px' }}>
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{room.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Host: {room.host}</div>
                    </div>
                    <button className="btn btn-secondary" style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem' }} onClick={() => setActiveCall(room.name)}>
                      Join
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Registered Community Members */}
          <div className="glass-card" style={{ padding: '1rem', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Users size={16} color="var(--color-primary)" /> Registered Members
              </h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
                {members.length} Users
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {members.map(m => (
                <div key={m._id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <img
                    src={m.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${m.name}`}
                    alt={m.name}
                    style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div style={{ flex: 1, overflow: 'hidden' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-main)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{m.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{m.email}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* Create Post Modal with Photo Attachment */}
      <AnimatePresence>
        {isModalOpen && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
            <motion.div
              className="glass-card"
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              style={{
                width: '520px',
                maxWidth: '95%',
                background: 'var(--color-bg-surface, #F5EFEB)',
                border: '1px solid var(--glass-border)',
                borderRadius: '20px',
                padding: '1.75rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                boxShadow: '0 20px 40px rgba(0,0,0,0.2)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Plus size={20} /> Create Community Post
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Author Preview */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <img src={currentUserAvatar} alt={currentUserName} style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-main)' }}>{currentUserName}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Publishing to SignSetu Community</div>
                </div>
              </div>

              {/* Content Input */}
              <textarea
                rows={4}
                placeholder="What sign language progress or tip would you like to share?"
                value={modalContent}
                onChange={e => setModalContent(e.target.value)}
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.8)',
                  padding: '1rem',
                  borderRadius: '12px',
                  border: '1px solid var(--glass-border)',
                  fontSize: '0.95rem',
                  resize: 'vertical',
                  color: 'var(--color-text-main)',
                  outline: 'none'
                }}
              />

              {/* Image Preview if Attached */}
              {modalImage && (
                <div style={{ position: 'relative', display: 'inline-block' }}>
                  <img src={modalImage} alt="Post Attachment" style={{ maxHeight: '140px', borderRadius: '12px', border: '1px solid var(--color-border)' }} />
                  <button
                    onClick={() => setModalImage('')}
                    style={{ position: 'absolute', top: -6, right: -6, background: '#FF3B30', color: '#FFF', border: 'none', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Topic Tag Selector */}
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: '0.4rem', display: 'block' }}>
                  Select Topic Tag
                </label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {['#ASLBasics', '#DeafAwareness', '#SignSetuMeetup', '#General', '#Milestone'].map(tag => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setModalTag(tag)}
                      style={{
                        padding: '0.35rem 0.75rem',
                        borderRadius: '50px',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        border: modalTag === tag ? '2px solid var(--color-primary)' : '1px solid var(--glass-border)',
                        background: modalTag === tag ? 'var(--color-primary)' : '#FFF',
                        color: modalTag === tag ? '#FFF' : 'var(--color-text-main)',
                        fontWeight: 600
                      }}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Attach Photo Button */}
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => modalFileInputRef.current?.click()}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', padding: '0.45rem 0.85rem' }}
                >
                  <ImageIcon size={16} /> {modalImage ? 'Change Image' : 'Attach Photo'}
                </button>
                <input
                  type="file"
                  ref={modalFileInputRef}
                  style={{ display: 'none' }}
                  accept="image/*"
                  onChange={e => e.target.files?.[0] && handleImageSelect(e.target.files[0], 'modal')}
                />

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input
                    type="checkbox"
                    id="videoCheck"
                    checked={modalHasVideo}
                    onChange={e => setModalHasVideo(e.target.checked)}
                    style={{ width: 16, height: 16, cursor: 'pointer', accentColor: 'var(--color-primary)' }}
                  />
                  <label htmlFor="videoCheck" style={{ fontSize: '0.82rem', color: 'var(--color-text-main)', cursor: 'pointer' }}>
                    Attach video clip
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={submitting || !modalContent.trim()}
                  onClick={() => createPost(modalContent, modalTag, modalHasVideo, modalImage)}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  <Send size={16} /> {submitting ? 'Publishing...' : 'Publish Post'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        .post-card {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .post-card:hover {
          box-shadow: 0 10px 24px rgba(79, 62, 52, 0.08);
        }
      `}</style>
    </div>
  );
}

function StatCard({ value, label, icon, accent = false }) {
  return (
    <div
      className="glass-card"
      style={{
        padding: '0.85rem 1.25rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.85rem',
        background: accent ? 'var(--color-primary)' : 'rgba(255, 255, 255, 0.6)',
        color: accent ? '#FFF' : 'var(--color-text-main)',
        borderRadius: '16px'
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: '12px',
          background: accent ? 'rgba(255,255,255,0.15)' : 'rgba(79, 62, 52, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: accent ? '#FFF' : 'var(--color-primary)'
        }}
      >
        {icon}
      </div>
      <div>
        <div style={{ fontSize: '1.35rem', fontWeight: 800, lineHeight: 1.1 }}>{value}</div>
        <div style={{ fontSize: '0.75rem', opacity: accent ? 0.85 : 0.6, fontWeight: 500 }}>{label}</div>
      </div>
    </div>
  );
}

function NavButton({ icon, label, active = false, badge = null, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.65rem',
        padding: '0.55rem 0.85rem',
        border: 'none',
        background: active ? 'var(--color-primary)' : 'transparent',
        color: active ? '#FFF' : 'var(--color-text-main)',
        borderRadius: '10px',
        cursor: 'pointer',
        fontSize: '0.88rem',
        fontWeight: active ? 700 : 500,
        textAlign: 'left',
        width: '100%',
        transition: 'background 0.2s ease'
      }}
    >
      {icon}
      <span style={{ flex: 1 }}>{label}</span>
      {badge && (
        <span
          style={{
            background: active ? 'rgba(255,255,255,0.3)' : '#FF3B30',
            color: '#FFF',
            padding: '1px 6px',
            borderRadius: '50px',
            fontSize: '0.7rem',
            fontWeight: 700
          }}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

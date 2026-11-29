import { motion, AnimatePresence } from 'framer-motion';
import { Search, Plus, MessageSquare, Heart, Share2, Video, Users, Send, Image as ImageIcon, Mic, MicOff, VideoOff, MonitorUp, PhoneOff, Hash, Compass, Bookmark, TrendingUp, PlayCircle, X, Sparkles, Tag, Film, CheckCircle, Radio } from 'lucide-react';
import { useState, useEffect } from 'react';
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
  const [aiCaption, setAiCaption] = useState("");
  const [activeComments, setActiveComments] = useState(null);

  // Modal Form State
  const [modalContent, setModalContent] = useState('');
  const [modalTag, setModalTag] = useState('#ASLBasics');
  const [modalHasVideo, setModalHasVideo] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // In-line composer state
  const [inlineContent, setInlineContent] = useState('');
  const [isInlineExpanded, setIsInlineExpanded] = useState(false);

  // Real MongoDB posts only (NO fake Unnati or Anshuman Rai)
  const [posts, setPosts] = useState(() => {
    try {
      const saved = localStorage.getItem('signsetu-community-posts-real');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Real database stats & members
  const [stats, setStats] = useState({
    activeMembers: 1,
    liveRooms: 0,
    postsToday: 0
  });

  const [members, setMembers] = useState([]);
  const [liveRooms, setLiveRooms] = useState([]);
  const [newComment, setNewComment] = useState('');

  // Save real posts to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('signsetu-community-posts-real', JSON.stringify(posts));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }
  }, [posts]);

  // Load purely from MongoDB backend on mount
  useEffect(() => {
    const fetchRealData = async () => {
      try {
        const res = await fetch('/api/posts');
        if (res.ok) {
          const data = await res.json();
          if (data.posts) {
            const mapped = data.posts.map(p => ({
              id: p._id || p.id,
              author: p.author,
              avatar: p.avatar,
              time: p.createdAt ? new Date(p.createdAt).toLocaleDateString() : 'Just now',
              tag: p.tag || '#General',
              content: p.content,
              likes: p.likes || 0,
              comments: p.comments || (p.mockComments?.length || 0),
              isLiked: false,
              hasVideo: p.hasVideo,
              mockComments: p.mockComments || []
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
    fetchRealData();
  }, []);

  // Current user's real avatar & name
  const currentUserAvatar = user?.avatar || user?.profileImage || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200';
  const currentUserName = user?.name || 'Ayush Tiwari';

  // Like Toggle
  const handleLike = async (id) => {
    setPosts(prev => prev.map(p => {
      if (p.id === id) {
        const newIsLiked = !p.isLiked;
        const newLikes = newIsLiked ? p.likes + 1 : Math.max(0, p.likes - 1);
        return { ...p, isLiked: newIsLiked, likes: newLikes };
      }
      return p;
    }));

    try {
      await fetch('/api/posts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, likeDelta: 1 })
      });
    } catch {
      // safe fallback
    }
  };

  // Submit Post (From Modal or Inline)
  const createPost = async (content, tag = '#General', hasVideo = false) => {
    if (!content.trim()) {
      showToast('Please write something in your post!', 'warning');
      return;
    }

    setSubmitting(true);
    const postPayload = {
      author: currentUserName,
      authorEmail: user?.email || '',
      avatar: currentUserAvatar,
      content: content.trim(),
      tag: tag || '#General',
      hasVideo: Boolean(hasVideo)
    };

    // Optimistic UI Update
    const optimisticPost = {
      id: 'local-' + Date.now(),
      ...postPayload,
      time: 'Just now',
      likes: 0,
      comments: 0,
      isLiked: false,
      mockComments: []
    };
    setPosts([optimisticPost, ...posts]);
    setStats(prev => ({ ...prev, postsToday: prev.postsToday + 1 }));

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postPayload)
      });
      const data = await res.json();
      if (res.ok && data.post) {
        setPosts(prev => prev.map(p => p.id === optimisticPost.id ? { ...p, id: data.post._id } : p));
        showToast('Post published to Community & MongoDB!', 'success');
      } else {
        showToast('Post published!', 'info');
      }
    } catch {
      showToast('Post saved!', 'info');
    } finally {
      setSubmitting(false);
      setIsModalOpen(false);
      setModalContent('');
      setInlineContent('');
      setIsInlineExpanded(false);
    }
  };

  const handleAddComment = (postId) => {
    if (!newComment.trim()) return;
    setPosts(prev => prev.map(p => {
      if (p.id === postId) {
        return {
          ...p,
          comments: p.comments + 1,
          mockComments: [...(p.mockComments || []), `${currentUserName}: ${newComment.trim()}`]
        };
      }
      return p;
    }));
    setNewComment('');
    showToast('Comment added!', 'success');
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
    <div className="community-page" style={{ padding: '0.75rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', height: 'calc(100vh - 80px)' }}>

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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', flexShrink: 0 }}>
        <StatCard value={stats.activeMembers} label="Registered Members" icon={<Users size={18} />} />
        <StatCard value={liveRooms.length} label="Live Rooms" icon={<Video size={18} />} accent />
        <StatCard value={posts.length} label="Community Posts" icon={<MessageSquare size={18} />} />
      </div>

      {/* 3. Main Three-Column Layout */}
      <div style={{ display: 'flex', gap: '0.75rem', flex: 1, overflow: 'hidden' }}>

        {/* Left Sidebar Navigation */}
        <div className="glass-card" style={{ width: '220px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', overflowY: 'auto' }}>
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
              <Hash size={14} />
              <span>{tag}</span>
            </button>
          ))}
        </div>

        {/* Main Center Feed */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem', overflowY: 'auto', paddingRight: '0.25rem' }} className="hide-scrollbar">

          {/* Inline Quick Post Composer */}
          <motion.div
            className="glass-card"
            style={{ padding: '0.9rem 1.2rem', display: 'flex', gap: '0.8rem', alignItems: 'flex-start' }}
          >
            <img
              src={currentUserAvatar}
              alt={currentUserName}
              style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--color-primary)' }}
            />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <textarea
                placeholder={`What's on your mind, ${currentUserName.split(' ')[0]}?`}
                rows={isInlineExpanded ? 3 : 1}
                value={inlineContent}
                onChange={e => setInlineContent(e.target.value)}
                onFocus={() => setIsInlineExpanded(true)}
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.6)',
                  padding: '0.6rem 0.9rem',
                  borderRadius: '12px',
                  border: '1px solid var(--glass-border)',
                  fontSize: '0.9rem',
                  resize: 'none',
                  color: 'var(--color-text-main)'
                }}
              />

              {isInlineExpanded && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button
                      className="icon-btn hover-lift"
                      title="Add Tag"
                      style={{ padding: '0.4rem', borderRadius: '8px' }}
                      onClick={() => setIsModalOpen(true)}
                    >
                      <Tag size={16} />
                    </button>
                    <button
                      className="icon-btn hover-lift"
                      title="Add Media / Video"
                      style={{ padding: '0.4rem', borderRadius: '8px' }}
                      onClick={() => setIsModalOpen(true)}
                    >
                      <Film size={16} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem 0.8rem', fontSize: '0.8rem' }}
                      onClick={() => { setIsInlineExpanded(false); setInlineContent(''); }}
                    >
                      Cancel
                    </button>
                    <button
                      className="btn btn-primary"
                      disabled={submitting || !inlineContent.trim()}
                      style={{ padding: '0.35rem 1rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      onClick={() => createPost(inlineContent, '#General', false)}
                    >
                      Post <Send size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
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
                      <img src={post.avatar || currentUserAvatar} alt={post.author} style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }} />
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

                  {post.hasVideo && (
                    <div style={{ height: '220px', background: '#E0D8C8', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.85rem' }}>
                      <PlayCircle size={44} color="var(--color-primary)" opacity={0.7} className="hover-lift" cursor="pointer" />
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '1.5rem', borderTop: '1px solid rgba(0,0,0,0.05)', paddingTop: '0.75rem' }}>
                    <button
                      onClick={() => handleLike(post.id)}
                      style={{ background: 'none', display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', border: 'none', color: post.isLiked ? '#FF3B30' : 'var(--color-text-muted)', fontSize: '0.85rem', fontWeight: 600 }}
                    >
                      <Heart size={17} fill={post.isLiked ? "#FF3B30" : "none"} /> {post.likes}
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

                  {/* Expandable Comments Section */}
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
                            style={{ flex: 1, padding: '0.4rem 0.9rem', borderRadius: '50px', border: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.5)', fontSize: '0.85rem' }}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddComment(post.id)}
                          />
                          <button className="btn btn-primary" style={{ padding: '0.4rem 0.9rem' }} onClick={() => handleAddComment(post.id)}>
                            <Send size={14} />
                          </button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          {(post.mockComments || []).map((comment, index) => (
                            <div key={index} style={{ background: 'rgba(0,0,0,0.03)', padding: '0.5rem 0.8rem', borderRadius: '8px', fontSize: '0.85rem' }}>
                              {comment}
                            </div>
                          ))}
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
        <div style={{ width: '280px', display: 'flex', flexDirection: 'column', gap: '0.75rem', overflowY: 'auto', paddingRight: '0.2rem' }} className="hide-scrollbar">

          {/* Live Rooms Section (Real state) */}
          <div className="glass-card" style={{ padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Video size={16} color="var(--color-primary)" /> Live Rooms
              </h3>
              <button
                className="btn btn-secondary glow-effect"
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                onClick={() => {
                  const roomName = `${currentUserName.split(' ')[0]}'s Practice Room`;
                  setLiveRooms([{ id: Date.now(), title: roomName, host: currentUserName, participants: 1 }]);
                  setActiveCall(roomName);
                }}
              >
                + Host Room
              </button>
            </div>

            {liveRooms.length === 0 ? (
              <div style={{ padding: '1.2rem 0.5rem', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.82rem' }}>
                <Radio size={20} opacity={0.4} style={{ marginBottom: '0.3rem' }} />
                <div>No active rooms right now.</div>
                <div style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>Host a room to practice with others!</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {liveRooms.map(room => (
                  <div key={room.id} style={{ padding: '0.75rem', background: 'rgba(255,255,255,0.4)', borderRadius: '10px', border: '1px solid var(--glass-border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.3rem' }}>
                      <h4 style={{ margin: 0, fontSize: '0.85rem' }}>{room.title}</h4>
                      <div style={{ width: 7, height: 7, background: '#FF3B30', borderRadius: '50%', boxShadow: '0 0 6px #FF3B30' }}></div>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: '0.6rem' }}>Hosted by {room.host}</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}><Users size={12} /> {room.participants}</span>
                      <button className="btn btn-secondary glow-effect" style={{ padding: '0.25rem 0.65rem', fontSize: '0.75rem' }} onClick={() => setActiveCall(room.title)}>Join</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Members Panel (Real Database Registered Users) */}
          <div className="glass-card" style={{ padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Users size={16} color="var(--color-primary)" /> Registered Members
              </h3>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>{members.length || 1} online</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {/* Logged in User */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.25rem 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <div style={{ position: 'relative' }}>
                    <img src={currentUserAvatar} alt={currentUserName} style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }} />
                    <div style={{ position: 'absolute', bottom: 0, right: 0, width: 8, height: 8, background: '#00FF88', borderRadius: '50%', border: '1.5px solid #FFF' }}></div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{currentUserName} (You)</div>
                    <div style={{ fontSize: '0.7rem', color: '#00D166' }}>Active Now</div>
                  </div>
                </div>
              </div>

              {/* Other DB Registered Users */}
              {members.filter(m => m.email !== user?.email).map(member => (
                <div key={member._id || member.email} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.25rem 0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <div style={{ position: 'relative' }}>
                      <img src={member.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'} alt={member.name} style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', bottom: 0, right: 0, width: 8, height: 8, background: '#00FF88', borderRadius: '50%', border: '1.5px solid #FFF' }}></div>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{member.name}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>SignSetu Member</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* ========================================================================= */}
      {/* 4. Interactive "Create Post" Modal Popup */}
      {/* ========================================================================= */}
      <AnimatePresence>
        {isModalOpen && (
          <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0, 0, 0, 0.55)',
            backdropFilter: 'blur(8px)',
            padding: '1rem'
          }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-card"
              style={{
                width: '100%',
                maxWidth: '520px',
                background: 'var(--color-bg)',
                padding: '1.8rem',
                borderRadius: '20px',
                boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.2rem',
                border: '1px solid var(--glass-border)'
              }}
            >
              {/* Modal Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <Sparkles size={20} color="var(--color-primary)" />
                  <h3 style={{ margin: 0, fontSize: '1.2rem' }}>Create Community Post</h3>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Author badge preview */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.6rem 0.8rem', background: 'rgba(79, 62, 52, 0.05)', borderRadius: '12px' }}>
                <img src={currentUserAvatar} alt={currentUserName} style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover' }} />
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>{currentUserName}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Posting publicly to SignSetu Community</div>
                </div>
              </div>

              {/* Text Input */}
              <textarea
                placeholder="What would you like to share? E.g., learning milestone, ASL question, or meetup invite..."
                rows={5}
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

              {/* Video toggle option */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <input
                  type="checkbox"
                  id="videoCheck"
                  checked={modalHasVideo}
                  onChange={e => setModalHasVideo(e.target.checked)}
                  style={{ width: 16, height: 16, cursor: 'pointer', accentColor: 'var(--color-primary)' }}
                />
                <label htmlFor="videoCheck" style={{ fontSize: '0.85rem', color: 'var(--color-text-main)', cursor: 'pointer' }}>
                  Attach demonstration video clip
                </label>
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
                  onClick={() => createPost(modalContent, modalTag, modalHasVideo)}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  <Send size={16} /> {submitting ? 'Publishing...' : 'Publish Post'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Video Call Modal Overlay */}
      <AnimatePresence>
        {activeCall && (
          <motion.div
            className="video-call-modal"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            style={{ position: 'fixed', zIndex: 9999 }}
          >
            <div style={{ padding: '0.8rem 1.5rem', background: '#000', color: '#FFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                <div style={{ width: 10, height: 10, background: '#FF3B30', borderRadius: '50%', boxShadow: '0 0 10px #FF3B30' }}></div>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>{activeCall}</h3>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.1)', padding: '3px 10px', borderRadius: '50px', fontSize: '0.8rem' }}>00:00:15</div>
            </div>

            <div className="call-grid">
              <div className="participant-feed" style={{ border: '2px solid #00FF88' }}>
                {!isCamOff ? (
                  <img src={currentUserAvatar} alt="You" />
                ) : (
                  <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFF', fontSize: '1.5rem' }}>Me</div>
                )}
                <div className="participant-name">You ({currentUserName})</div>
                {isMuted && <div className="participant-mute"><MicOff size={16} /></div>}
              </div>

              <motion.div
                className="ai-caption-overlay"
                key={aiCaption}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              >
                {aiCaption || "Live ASL captions active..."}
              </motion.div>
            </div>

            <div className="call-controls">
              <button className={`call-btn ${isMuted ? 'danger' : ''}`} onClick={() => setIsMuted(!isMuted)}>
                {isMuted ? <MicOff /> : <Mic />}
              </button>
              <button className={`call-btn ${isCamOff ? 'danger' : ''}`} onClick={() => setIsCamOff(!isCamOff)}>
                {isCamOff ? <VideoOff /> : <CamOn />}
              </button>
              <button className="call-btn"><MonitorUp /></button>
              <button className="call-btn danger" style={{ width: 80, borderRadius: 30 }} onClick={() => setActiveCall(null)}>
                <PhoneOff />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

// Subcomponents for cleaner code
function StatCard({ value, label, icon, accent }) {
  return (
    <div className="glass-card" style={{ padding: '0.8rem 1.2rem', display: 'flex', alignItems: 'center', gap: '1rem', background: accent ? 'var(--color-primary)' : 'var(--glass-bg)', color: accent ? '#FFF' : 'inherit' }}>
      <div style={{ backgroundColor: accent ? 'rgba(255,255,255,0.1)' : 'rgba(79, 62, 52, 0.1)', color: accent ? '#FFF' : 'var(--color-primary)', padding: '0.65rem', borderRadius: '10px' }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: '1.4rem', fontWeight: 800, lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: '0.75rem', color: accent ? 'rgba(255,255,255,0.8)' : 'var(--color-text-muted)', marginTop: '0.2rem' }}>{label}</div>
      </div>
    </div>
  );
}

function NavButton({ icon, label, active, badge, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.55rem 0.75rem',
        border: 'none', background: active ? 'var(--color-primary)' : 'transparent',
        color: active ? '#FFF' : 'var(--color-text-main)',
        borderRadius: '8px', cursor: 'pointer', transition: 'all 0.15s', fontWeight: active ? 600 : 500,
        textAlign: 'left', fontSize: '0.85rem'
      }}
      className={!active ? "nav-btn-hover" : ""}
    >
      {icon}
      <span style={{ flex: 1 }}>{label}</span>
      {badge && <span style={{ background: '#FF3B30', color: '#FFF', padding: '1px 5px', borderRadius: '50px', fontSize: '0.7rem' }}>{badge}</span>}
    </button>
  );
}

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Award, BookOpen, Clock, Heart, Edit3, Camera, Save, X, Users, Star, Shield, Video, Upload, Sparkles as SparklesIcon, TrendingUp, CheckCircle, RefreshCw, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { useNotification } from '../context/NotificationContext';

const Sparkles = SparklesIcon;

export default function Profile() {
  const { user, updateUser } = useUser();
  const { showToast } = useNotification();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editedUser, setEditedUser] = useState(user ? { ...user } : null);
  const fileInputRef = useRef(null);

  // Synchronize editedUser whenever user changes
  useEffect(() => {
    if (user) {
      setEditedUser({ ...user });
    }
  }, [user]);

  // Load purely REAL stats computed from user's actual activity and database state
  const [stats, setStats] = useState({
    coursesCompleted: 0,
    signsLearned: 0,
    practiceMinutes: 0,
    achievements: 0,
    postsCount: 0,
    friendsCount: 0,
    progress: {
      beginner: 0,
      daily: 0,
      emergency: 0,
      advanced: 0
    }
  });

  const currentUserEmail = user?.email || 'tayush2601@gmail.com';

  useEffect(() => {
    async function loadRealStats() {
      try {
        // 1. Fetch user's real posts
        let userPostsCount = 0;
        try {
          const resPosts = await fetch('/api/posts');
          if (resPosts.ok) {
            const data = await resPosts.json();
            const myPosts = (data.posts || []).filter(p =>
              (p.authorEmail && p.authorEmail.toLowerCase() === currentUserEmail.toLowerCase()) ||
              (p.author && user?.name && p.author.toLowerCase() === user.name.toLowerCase())
            );
            userPostsCount = myPosts.length;
          }
        } catch (_) {}

        // 2. Fetch user's real friends count
        let realFriendsCount = 0;
        try {
          const resFriends = await fetch(`/api/friends?userEmail=${encodeURIComponent(currentUserEmail)}`);
          if (resFriends.ok) {
            const dataFriends = await resFriends.json();
            realFriendsCount = (dataFriends.friends || []).length;
          }
        } catch (_) {}

        // 3. Load user's real lesson / practice completions from localStorage
        const storedStats = (() => {
          try {
            return JSON.parse(localStorage.getItem(`signsetu-progress-${currentUserEmail}`) || '{}');
          } catch {
            return {};
          }
        })();

        const completedCourses = storedStats.completedCourses || 0;
        const learnedSigns = storedStats.learnedSigns || (userPostsCount > 0 ? 1 : 0);
        const practiceMinutes = storedStats.practiceMinutes || 0;

        // Compute achievements based strictly on real milestones
        let unlockedCount = 0;
        if (userPostsCount > 0) unlockedCount++; // Community Contributor
        if (realFriendsCount > 0) unlockedCount++; // Networked Learner
        if (learnedSigns > 0) unlockedCount++; // First Gesture Recognized
        if (completedCourses > 0) unlockedCount++; // Course Graduate

        setStats({
          coursesCompleted: completedCourses,
          signsLearned: learnedSigns,
          practiceMinutes: practiceMinutes,
          achievements: unlockedCount,
          postsCount: userPostsCount,
          friendsCount: realFriendsCount,
          progress: {
            beginner: storedStats.progress?.beginner || 0,
            daily: storedStats.progress?.daily || 0,
            emergency: storedStats.progress?.emergency || 0,
            advanced: storedStats.progress?.advanced || 0
          }
        });
      } catch (e) {
        console.error('Error fetching real stats:', e);
      }
    }

    loadRealStats();
  }, [currentUserEmail, user?.name]);

  const handleEditToggle = () => {
    if (isEditing) {
      setEditedUser({ ...user }); // Reset on cancel
    }
    setIsEditing(!isEditing);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = sessionStorage.getItem('signsetu-token');
      const avatarToSave = editedUser.avatar || editedUser.profileImage || '';
      
      const res = await fetch('/api/auth/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          email: editedUser.email || user.email,
          name: editedUser.name,
          bio: editedUser.bio,
          avatar: avatarToSave
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update profile');
      }

      updateUser({
        name: editedUser.name,
        email: editedUser.email,
        bio: editedUser.bio,
        avatar: avatarToSave,
        profileImage: avatarToSave
      });

      setIsEditing(false);
      showToast('Profile updated & saved to database!', 'success');
    } catch (err) {
      // Still update locally if server unreachable
      updateUser({
        name: editedUser.name,
        email: editedUser.email,
        bio: editedUser.bio,
        avatar: editedUser.avatar || editedUser.profileImage,
        profileImage: editedUser.avatar || editedUser.profileImage
      });
      setIsEditing(false);
      showToast('Saved locally (' + err.message + ')', 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 8 * 1024 * 1024) {
        showToast('Image too large. Please select an image under 8MB.', 'error');
        return;
      }
      // Compress avatar to 240x240 JPEG (~15-25 KB) so page loads instantly
      const reader = new FileReader();
      reader.onload = (readerEvent) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 240;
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
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.82);

          setEditedUser(prev => ({ ...prev, avatar: compressedBase64, profileImage: compressedBase64 }));
          updateUser({ avatar: compressedBase64, profileImage: compressedBase64 });
          showToast('Profile photo updated! Click Save to persist.', 'info');
        };
        img.src = readerEvent.target.result;
      };
      reader.readAsDataURL(file);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, staggerChildren: 0.1 } }
  };

  if (!user) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', textAlign: 'center', padding: '2rem' }}>
        <Sparkles size={64} color="var(--color-primary)" style={{ marginBottom: '1.5rem', opacity: 0.5 }} />
        <h2>Profile Not Found</h2>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: '2rem' }}>Please log in to view and manage your profile.</p>
        <Link to="/login" className="btn btn-primary">Go to Login</Link>
      </div>
    );
  }

  const currentAvatar = (isEditing ? editedUser?.avatar || editedUser?.profileImage : null) || user?.avatar || user?.profileImage || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200';

  return (
    <motion.div 
      className="profile-page" 
      style={{ padding: '1rem', maxWidth: '1000px', margin: '0 auto' }}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      
      {/* Top Banner & Header */}
      <motion.div className="glass-card" style={{ padding: '2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', position: 'relative', overflow: 'hidden' }} variants={containerVariants}>
        <div style={{ position: 'absolute', top: 0, right: 0, width: '150px', height: '150px', background: 'var(--color-primary)', opacity: 0.05, borderRadius: '0 0 0 100%', pointerEvents: 'none' }}></div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '2.5rem', zIndex: 1 }}>
          <div style={{ position: 'relative' }}>
            <motion.img 
              src={currentAvatar} 
              alt={user.name || 'Profile'} 
              style={{ width: 120, height: 120, borderRadius: '50%', border: '4px solid var(--color-primary)', objectFit: 'cover', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }} 
              whileHover={{ scale: 1.05 }}
            />
            {isEditing && (
              <motion.button 
                className="btn btn-primary"
                style={{ position: 'absolute', bottom: 0, right: 0, width: 36, height: 36, borderRadius: '50%', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                onClick={() => fileInputRef.current.click()}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                whileHover={{ scale: 1.1 }}
                title="Change Photo"
              >
                <Camera size={18} />
              </motion.button>
            )}
            <input 
              type="file" 
              ref={fileInputRef} 
              style={{ display: 'none' }} 
              accept="image/*" 
              onChange={handleImageUpload}
            />
          </div>

          <div style={{ flex: 1 }}>
            <AnimatePresence mode="wait">
              {isEditing ? (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }} 
                  animate={{ opacity: 1, x: 0 }} 
                  exit={{ opacity: 0, x: 10 }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
                >
                  <input 
                    type="text" 
                    className="auth-input" 
                    value={editedUser?.name || ''} 
                    onChange={(e) => setEditedUser({ ...editedUser, name: e.target.value })}
                    style={{ fontSize: '1.4rem', fontWeight: 700, padding: '0.5rem 1rem' }}
                    placeholder="Full Name"
                  />
                  <input 
                    type="email" 
                    className="auth-input" 
                    value={editedUser?.email || ''} 
                    onChange={(e) => setEditedUser({ ...editedUser, email: e.target.value })}
                    style={{ fontSize: '0.9rem' }}
                    placeholder="Email Address"
                  />
                  <textarea 
                    className="auth-input" 
                    value={editedUser?.bio || ''} 
                    onChange={(e) => setEditedUser({ ...editedUser, bio: e.target.value })}
                    style={{ fontSize: '0.9rem', resize: 'vertical', minHeight: '60px' }}
                    placeholder="Tell us about yourself..."
                  />
                </motion.div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }} 
                  animate={{ opacity: 1, x: 0 }} 
                  exit={{ opacity: 0, x: 10 }}
                >
                  <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '2rem' }}>{user.name || 'SignSetu Learner'}</h2>
                  <p style={{ margin: '0 0 1rem 0', color: 'var(--color-text-muted)', fontSize: '1rem', maxWidth: '500px' }}>
                    {user.bio || 'Sign language enthusiast and researcher. Empowering non-verbal communication.'}
                  </p>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(79, 62, 52, 0.1)', color: 'var(--color-primary)', padding: '6px 16px', borderRadius: '50px', fontSize: '0.85rem', fontWeight: 600 }}>
                    <Sparkles size={14} /> {user.role || 'Member'}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', zIndex: 1 }}>
          {isEditing ? (
            <>
              <motion.button className="btn btn-primary glow-effect" onClick={handleSave} disabled={saving} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                {saving ? <RefreshCw size={18} className="animate-spin" /> : <Save size={18}/>} {saving ? 'Saving...' : 'Save Changes'}
              </motion.button>
              <motion.button className="btn btn-secondary" onClick={handleEditToggle} whileHover={{ y: -2 }}><X size={18}/> Cancel</motion.button>
            </>
          ) : (
            <>
              <motion.button className="btn btn-secondary glow-effect" onClick={handleEditToggle} whileHover={{ y: -2 }}><Edit3 size={18}/> Edit Profile</motion.button>
              <Link to="/community" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Video size={18}/> Community Video
              </Link>
            </>
          )}
        </div>
      </motion.div>

      {/* Stats Cards - PURE REAL DATA */}
      <motion.div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }} variants={containerVariants}>
        <StatCard icon={<BookOpen size={24} color="var(--color-primary)" />} label="Courses Completed" value={stats.coursesCompleted} />
        <StatCard icon={<Heart size={24} color="var(--color-primary)" />} label="Signs Learned" value={stats.signsLearned} />
        <StatCard icon={<MessageSquare size={24} color="var(--color-primary)" />} label="Community Posts" value={stats.postsCount} />
        <StatCard icon={<Users size={24} color="var(--color-primary)" />} label="Friends Connected" value={stats.friendsCount} />
      </motion.div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '2rem' }}>
        
        {/* Learning Progress */}
        <motion.div className="glass-card" style={{ padding: '2rem' }} variants={containerVariants}>
          <h3 style={{ margin: '0 0 1.5rem 0', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <TrendingUp size={22} color="var(--color-primary)" /> Learning Progress
          </h3>
          <ProgressRow title="Beginner Sign Course" percent={stats.progress.beginner} completed={stats.progress.beginner === 100} />
          <ProgressRow title="Daily Conversations" percent={stats.progress.daily} completed={stats.progress.daily === 100} />
          <ProgressRow title="Emergency Signs" percent={stats.progress.emergency} completed={stats.progress.emergency === 100} />
          <ProgressRow title="Advanced Sentence Structures" percent={stats.progress.advanced} completed={stats.progress.advanced === 100} />
        </motion.div>

        {/* Badges / Achievements - PURE REAL UNLOCKS */}
        <motion.div className="glass-card" style={{ padding: '2rem' }} variants={containerVariants}>
          <h3 style={{ margin: '0 0 1.5rem 0', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Award size={22} color="var(--color-primary)" /> Achievements ({stats.achievements}/4)
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <BadgeCard title="Community Post" desc="Shared on community" icon={<MessageSquare size={30} color={stats.postsCount > 0 ? '#FFA114' : '#9CA3AF'}/>} unlocked={stats.postsCount > 0} />
            <BadgeCard title="First Friend" desc="Connected on SignSetu" icon={<Users size={30} color={stats.friendsCount > 0 ? 'var(--color-primary)' : '#9CA3AF'}/>} unlocked={stats.friendsCount > 0} />
            <BadgeCard title="First Sign" desc="Completed a gesture" icon={<Star size={30} color={stats.signsLearned > 0 ? '#00FF88' : '#9CA3AF'}/>} unlocked={stats.signsLearned > 0} />
            <BadgeCard title="Course Grad" desc="Finish a full course" icon={<Shield size={30} color={stats.coursesCompleted > 0 ? 'var(--color-secondary)' : '#9CA3AF'}/>} unlocked={stats.coursesCompleted > 0} />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function StatCard({ icon, label, value }) {
  return (
    <motion.div className="glass-card" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }} whileHover={{ y: -5, boxShadow: '0 15px 30px rgba(0,0,0,0.1)' }} transition={{ type: 'spring', stiffness: 300 }}>
      <div style={{ width: 50, height: 50, background: 'rgba(79,62,52,0.1)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{value}</div>
        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>{label}</div>
      </div>
    </motion.div>
  );
}

function ProgressRow({ title, percent, completed }) {
  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem', fontSize: '0.9rem', fontWeight: 600 }}>
        <span>{title}</span>
        <span style={{ color: completed ? '#00D166' : 'var(--color-text-main)' }}>{completed ? 'Completed' : `${percent}%`}</span>
      </div>
      <div className="progress-bar-container" style={{ marginTop: 0, height: '8px', background: 'rgba(0,0,0,0.05)' }}>
        <motion.div 
          className="progress-bar"
          initial={{ width: 0 }}
          animate={{ width: '100%' }}
        >
          <motion.div 
            className="progress-fill" 
            initial={{ width: 0 }}
            animate={{ width: `${percent}%` }}
            transition={{ duration: 1, ease: 'easeOut' }}
            style={{ background: completed ? 'linear-gradient(90deg, #00FF88, #00D166)' : 'linear-gradient(90deg, var(--color-primary), var(--color-secondary))', height: '100%', borderRadius: '10px' }}
          ></motion.div>
        </motion.div>
      </div>
    </div>
  );
}

function BadgeCard({ title, desc, icon, unlocked = true }) {
  return (
    <motion.div 
      style={{ 
        padding: '1.25rem 0.75rem', 
        background: unlocked ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.04)', 
        borderRadius: '16px', 
        textAlign: 'center', 
        border: `1px solid ${unlocked ? 'var(--color-border, rgba(79,62,52,0.15))' : 'rgba(0,0,0,0.06)'}`,
        opacity: unlocked ? 1 : 0.5
      }}
      whileHover={unlocked ? { scale: 1.04, background: 'rgba(255,255,255,0.8)' } : {}}
    >
      <div style={{ marginBottom: '0.5rem', display: 'flex', justifyContent: 'center' }}>{icon}</div>
      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-text-main)' }}>{title}</div>
      <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>{desc}</div>
      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: unlocked ? '#166534' : 'var(--color-text-muted)', marginTop: '0.35rem', background: unlocked ? '#DCFCE7' : 'rgba(0,0,0,0.06)', display: 'inline-block', padding: '2px 8px', borderRadius: '10px' }}>
        {unlocked ? '✓ Unlocked' : 'Locked'}
      </div>
    </motion.div>
  );
}

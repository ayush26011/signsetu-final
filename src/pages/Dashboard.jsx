import { motion } from 'framer-motion';
import { Camera, TrendingUp, Users, BookOpen, Star, PlayCircle, MessageSquare, Award } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useUser } from '../context/UserContext';

export default function Dashboard() {
  const { user } = useUser();
  const currentUserEmail = user?.email || 'tayush2601@gmail.com';

  const [dbData, setDbData] = useState({
    posts: [],
    stats: { activeMembers: 1, postsToday: 0 }
  });

  const [realLearning, setRealLearning] = useState({
    completedCourses: 0,
    signsLearned: 0,
    progressPct: 0
  });

  // Fetch real MongoDB data & real user learning progress
  useEffect(() => {
    async function fetchRealData() {
      try {
        const res = await fetch('/api/posts');
        if (res.ok) {
          const data = await res.json();
          setDbData({
            posts: data.posts || [],
            stats: data.stats || { activeMembers: 1, postsToday: (data.posts || []).length }
          });
        }
      } catch (err) {
        console.error('Error fetching dashboard community posts:', err);
      }

      try {
        const progressData = JSON.parse(localStorage.getItem(`signsetu-learning-progress-${currentUserEmail}`) || '{}');
        const values = Object.values(progressData);
        const completed = values.filter(v => v >= 100).length;
        const totalPct = values.length > 0 ? Math.round(values.reduce((a, b) => a + b, 0) / (8 * 100) * 100) : 0;
        
        setRealLearning({
          completedCourses: completed,
          signsLearned: completed * 15,
          progressPct: totalPct
        });
      } catch (_) {}
    }

    fetchRealData();
  }, [currentUserEmail]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0, scale: 0.98 },
    visible: { y: 0, opacity: 1, scale: 1, transition: { duration: 0.4, ease: 'easeOut' } }
  };

  return (
    <motion.div 
      className="dashboard-container"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.25rem', paddingBottom: '2.5rem' }}
    >
      {/* Welcome Banner */}
      <div style={{ gridColumn: 'span 12', marginBottom: '0.25rem' }}>
        <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: '0 0 0.35rem 0', color: 'var(--color-primary)' }}>
          Welcome back, {user?.name?.split(' ')[0] || 'Learner'}! 👋
        </h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem', margin: 0 }}>
          {realLearning.completedCourses > 0
            ? `You have completed ${realLearning.completedCourses} course module${realLearning.completedCourses > 1 ? 's' : ''}. Keep up the great progress!`
            : 'Explore interactive courses or start live AI detection to begin learning signs.'}
        </p>
      </div>

      {/* Card 1: Quick Start Detection */}
      <motion.div className="glass-card" variants={itemVariants} style={{ gridColumn: 'span 8', padding: '2rem 2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'linear-gradient(135deg, var(--color-primary, #4A3B32), #2C221C)', color: '#FFF', borderRadius: '20px' }}>
        <div>
          <h3 style={{ color: '#FFF', fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>AI Live Detection Ready</h3>
          <p style={{ opacity: 0.85, marginBottom: '1.5rem', maxWidth: '420px', fontSize: '0.9rem', lineHeight: 1.5 }}>
            Start your camera to translate real-world sign language or practice gestures with real-time AI computer vision feedback.
          </p>
          <Link to="/detection" className="btn" style={{ background: '#FFF', color: 'var(--color-primary, #4A3B32)', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, borderRadius: '12px', padding: '0.65rem 1.25rem' }}>
            <Camera size={18} /> Start Camera Detection
          </Link>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div className="animate-float" style={{ width: '100px', height: '100px', borderRadius: '50%', background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Camera size={44} color="#FFA114" />
          </div>
        </div>
      </motion.div>

      {/* Card 2: Real Learning Progress */}
      <motion.div className="glass-card" variants={itemVariants} style={{ gridColumn: 'span 4', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '1.75rem', borderRadius: '20px' }}>
        <div>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-primary)' }}>
            <TrendingUp size={20} color="var(--color-primary)" /> Learning Progress
          </h3>
          <div style={{ marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 600 }}>
              <span style={{ color: 'var(--color-text-main)' }}>Overall Mastery</span>
              <span style={{ color: 'var(--color-primary)', fontWeight: 700 }}>{realLearning.progressPct}%</span>
            </div>
            <div style={{ height: '8px', background: 'rgba(0,0,0,0.06)', borderRadius: '10px', overflow: 'hidden' }}>
              <div style={{ width: `${realLearning.progressPct}%`, height: '100%', background: realLearning.progressPct > 0 ? 'linear-gradient(90deg, #00FF88, #10B981)' : 'var(--color-primary)', transition: 'width 0.4s ease' }} />
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <div style={{ flex: 1, padding: '0.85rem', background: 'var(--color-bg-card, rgba(79,62,52,0.05))', borderRadius: '14px', textAlign: 'center', border: '1px solid var(--color-border, rgba(79,62,52,0.1))' }}>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--color-primary)' }}>{realLearning.signsLearned}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>Signs Mastered</div>
          </div>
          <div style={{ flex: 1, padding: '0.85rem', background: 'var(--color-bg-card, rgba(79,62,52,0.05))', borderRadius: '14px', textAlign: 'center', border: '1px solid var(--color-border, rgba(79,62,52,0.1))' }}>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--color-primary)' }}>{realLearning.completedCourses}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>Courses Completed</div>
          </div>
        </div>
      </motion.div>

      {/* Card 3: Daily Learning Suggestions */}
      <motion.div className="glass-card" variants={itemVariants} style={{ gridColumn: 'span 8', padding: '1.75rem', borderRadius: '20px' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-primary)' }}>
          <BookOpen size={20} color="var(--color-primary)" /> Recommended Modules
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Link to="/learning" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ display: 'flex', gap: '1rem', padding: '1rem', border: '1px solid var(--color-border, rgba(79,62,52,0.12))', borderRadius: '14px', alignItems: 'center', background: 'var(--color-bg-card, rgba(255,255,255,0.6))', cursor: 'pointer' }}>
              <div style={{ width: '48px', height: '48px', background: 'rgba(79,62,52,0.08)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <PlayCircle size={24} color="var(--color-primary)" />
              </div>
              <div>
                <h4 style={{ margin: '0 0 0.2rem 0', fontSize: '0.98rem', fontWeight: 700 }}>Alphabet Mastery (A-Z)</h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', margin: 0 }}>15 mins • Beginner</p>
              </div>
            </div>
          </Link>

          <Link to="/learning" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ display: 'flex', gap: '1rem', padding: '1rem', border: '1px solid var(--color-border, rgba(79,62,52,0.12))', borderRadius: '14px', alignItems: 'center', background: 'var(--color-bg-card, rgba(255,255,255,0.6))', cursor: 'pointer' }}>
              <div style={{ width: '48px', height: '48px', background: 'rgba(79,62,52,0.08)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Star size={24} color="#FFA114" />
              </div>
              <div>
                <h4 style={{ margin: '0 0 0.2rem 0', fontSize: '0.98rem', fontWeight: 700 }}>Emergency & Medical Signs</h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', margin: 0 }}>16 mins • Essential</p>
              </div>
            </div>
          </Link>
        </div>
      </motion.div>

      {/* Card 4: Real Community Activity from MongoDB */}
      <motion.div className="glass-card" variants={itemVariants} style={{ gridColumn: 'span 4', padding: '1.75rem', borderRadius: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-primary)' }}>
            <Users size={20} color="var(--color-primary)" /> Real Community Feed
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {dbData.posts.length > 0 ? (
              dbData.posts.slice(0, 2).map(p => (
                <div key={p._id} style={{ padding: '0.65rem 0.85rem', background: 'var(--color-bg-card, rgba(79,62,52,0.04))', borderRadius: '12px', border: '1px solid var(--color-border, rgba(79,62,52,0.1))' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-text-main)' }}>{p.author}</span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--color-primary)', fontWeight: 600 }}>{p.tag || '#General'}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--color-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.content}
                  </p>
                </div>
              ))
            ) : (
              <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', textAlign: 'center', padding: '1rem 0' }}>
                No community discussions yet.
              </div>
            )}
          </div>
        </div>

        <Link to="/community" className="btn btn-secondary w-100" style={{ marginTop: '1rem', fontSize: '0.85rem', padding: '0.55rem', borderRadius: '10px', textAlign: 'center' }}>
          Open Community Hub ({dbData.posts.length} Posts)
        </Link>
      </motion.div>
    </motion.div>
  );
}

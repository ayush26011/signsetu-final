import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  Home,
  Phone,
  LayoutDashboard,
  Camera,
  BookOpen,
  Users,
  User,
  Settings,
  Bell,
  Search,
  Sparkles,
  Network,
  Languages,
  Check,
  Heart,
  MessageSquare,
  UserPlus,
  X,
  Menu
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import Chatbot from './Chatbot';
import Footer from './Footer';
import { useUser } from '../../context/UserContext';

export default function DashboardLayout() {
  const { user } = useUser();
  const location = useLocation();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef(null);

  const currentUserEmail = user?.email || '';

  // Fetch real notifications from MongoDB
  const fetchNotifications = async () => {
    if (!currentUserEmail) return;
    try {
      const res = await fetch(`/api/notifications?userEmail=${encodeURIComponent(currentUserEmail)}`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (_) {}
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000); // Poll every 15s for new notifications
    return () => clearInterval(interval);
  }, [currentUserEmail]);

  // Click outside listener for notification dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    setUnreadCount(0);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    try {
      await fetch('/api/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: currentUserEmail, markAll: true })
      });
    } catch (_) {}
  };

  const sidebarLinks = [
    { icon: <Home size={20} />, label: 'Home', path: '/' },
    { icon: <LayoutDashboard size={20} />, label: 'Dashboard', path: '/dashboard' },
    { icon: <Camera size={20} />, label: 'Live Detection', path: '/detection' },
    { icon: <BookOpen size={20} />, label: 'Learning', path: '/learning' },
    { icon: <Languages size={20} />, label: 'Avatar Translation', path: '/avatar-translation' },
    { icon: <Users size={20} />, label: 'Community', path: '/community' },
    { icon: <Network size={20} />, label: 'Friends', path: '/friends' },
    { icon: <User size={20} />, label: 'My Profile', path: '/profile' },
    { icon: <Sparkles size={20} />, label: 'Subscription Plans', path: '/subscription' },
    { icon: <Settings size={20} />, label: 'Settings', path: '/settings' },
    { icon: <Phone size={20} />, label: 'Contact Us', path: '/contact' },
  ];

  const userAvatar = user?.avatar || user?.profileImage || `https://api.dicebear.com/7.x/bottts/svg?seed=${user?.name || 'Guest'}`;

  return (
    <div className="dashboard-layout">
      {/* Mobile Backdrop */}
      {isMobileMenuOpen && (
        <div
          className="mobile-backdrop"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`dashboard-sidebar glass-card ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-logo" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sparkles color="var(--color-secondary)" />
            <span>SignSetu AI</span>
          </div>
          <button
            className="mobile-close-btn"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close Menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sidebarLinks.map(link => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setIsMobileMenuOpen(false)}
              className={`sidebar-link ${location.pathname === link.path ? 'active' : ''}`}
            >
              {link.icon}
              <span>{link.label}</span>
            </Link>
          ))}
        </nav>
      </aside>

      <div className="dashboard-main">
        {/* Topbar */}
        <header className="dashboard-topbar glass-card" style={{ position: 'relative' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {/* Hamburger menu button for mobile screens */}
            <button
              className="mobile-menu-toggle"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open Navigation Menu"
            >
              <Menu size={22} color="var(--color-primary)" />
            </button>

            <div className="search-bar">
              <Search size={18} color="var(--color-text-muted)" />
              <input type="text" placeholder="Search courses, users..." />
            </div>
          </div>

          <div className="topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            {/* Notification Bell Dropdown */}
            <div style={{ position: 'relative' }} ref={notifRef}>
              <button
                className="icon-btn"
                onClick={() => {
                  setIsNotifOpen(!isNotifOpen);
                  if (!isNotifOpen && unreadCount > 0) handleMarkAllRead();
                }}
                style={{ position: 'relative', background: isNotifOpen ? 'rgba(79,62,52,0.1)' : 'transparent', border: 'none', cursor: 'pointer', padding: '8px', borderRadius: '50%' }}
                aria-label="Notifications"
              >
                <Bell size={20} color="var(--color-text-main)" />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '4px',
                      right: '4px',
                      background: '#FF3B30',
                      color: '#FFF',
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 0 6px rgba(255,59,48,0.5)'
                    }}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Popover Dropdown */}
              <AnimatePresence>
                {isNotifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.96 }}
                    transition={{ duration: 0.2 }}
                    className="glass-card"
                    style={{
                      position: 'absolute',
                      top: '48px',
                      right: '-10px',
                      width: '360px',
                      maxWidth: '90vw',
                      maxHeight: '440px',
                      borderRadius: '18px',
                      background: 'var(--color-bg-surface, #F5EFEB)',
                      border: '1px solid var(--color-border, rgba(79,62,52,0.15))',
                      boxShadow: '0 16px 40px rgba(0,0,0,0.18)',
                      zIndex: 2000,
                      display: 'flex',
                      flexDirection: 'column',
                      overflow: 'hidden'
                    }}
                  >
                    <div style={{ padding: '0.9rem 1.15rem', borderBottom: '1px solid var(--color-border, rgba(79,62,52,0.1))', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Bell size={16} color="var(--color-primary)" />
                        <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text-main)' }}>Notifications</h4>
                      </div>
                      {notifications.length > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          style={{ background: 'none', border: 'none', fontSize: '0.75rem', color: 'var(--color-primary)', fontWeight: 600, cursor: 'pointer' }}
                        >
                          Mark all as read
                        </button>
                      )}
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {notifications.length > 0 ? (
                        notifications.map(n => (
                          <Link
                            key={n.id}
                            to={n.link || '/community'}
                            onClick={() => setIsNotifOpen(false)}
                            style={{
                              textDecoration: 'none',
                              color: 'inherit',
                              padding: '0.75rem',
                              borderRadius: '12px',
                              background: n.read ? 'transparent' : 'var(--color-bg-card, rgba(255,255,255,0.7))',
                              border: '1px solid var(--color-border, rgba(79,62,52,0.08))',
                              display: 'flex',
                              gap: '0.75rem',
                              alignItems: 'flex-start',
                              transition: 'background 0.2s ease'
                            }}
                          >
                            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(79,62,52,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              {n.type === 'like' && <Heart size={18} color="#FF3B30" fill="#FF3B30" />}
                              {n.type === 'comment' && <MessageSquare size={18} color="var(--color-primary)" />}
                              {n.type === 'friend_request' && <UserPlus size={18} color="#166534" />}
                              {n.type === 'message' && <MessageSquare size={18} color="#0284C7" />}
                              {!['like', 'comment', 'friend_request', 'message'].includes(n.type) && <Sparkles size={18} color="#FFA114" />}
                            </div>

                            <div style={{ flex: 1, overflow: 'hidden' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-text-main)' }}>{n.title}</span>
                                {!n.read && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#FF3B30' }} />}
                              </div>
                              <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: 'var(--color-text-muted)', lineHeight: 1.35 }}>
                                {n.message}
                              </p>
                            </div>
                          </Link>
                        ))
                      ) : (
                        <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--color-text-muted)' }}>
                          <Bell size={36} opacity={0.3} style={{ marginBottom: '0.5rem' }} />
                          <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>No Notifications Yet</div>
                          <div style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>Likes, comments, and friend requests will appear here in real time.</div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Avatar & Info */}
            <Link to="/profile" className="topbar-user-profile" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none', color: 'inherit' }}>
              <div className="user-avatar" style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--color-primary)', flexShrink: 0 }}>
                <img 
                  src={userAvatar} 
                  alt={user?.name || 'User'} 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div className="topbar-user-text" style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-text-main)', whiteSpace: 'nowrap' }}>{user?.name || 'Guest'}</span>
                <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>Pro Member</span>
              </div>
            </Link>

            <Link to="/detection" className="btn btn-primary topbar-quick-start" style={{ padding: '0.5rem 1.1rem', fontSize: '0.85rem', borderRadius: '10px', textDecoration: 'none', whiteSpace: 'nowrap' }}>
              Quick Start
            </Link>
          </div>
        </header>

        {/* Content Area */}
        <div className="dashboard-content" style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
                style={{ width: '100%', display: 'flex', flexDirection: 'column' }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
          <Footer />
        </div>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="mobile-bottom-nav">
          <Link to="/dashboard" className={`bottom-nav-item ${location.pathname === '/dashboard' ? 'active' : ''}`}>
            <LayoutDashboard size={20} />
            <span>Home</span>
          </Link>
          <Link to="/detection" className={`bottom-nav-item ${location.pathname === '/detection' ? 'active' : ''}`}>
            <Camera size={20} />
            <span>Detect</span>
          </Link>
          <Link to="/learning" className={`bottom-nav-item ${location.pathname === '/learning' ? 'active' : ''}`}>
            <BookOpen size={20} />
            <span>Learn</span>
          </Link>
          <Link to="/community" className={`bottom-nav-item ${location.pathname === '/community' ? 'active' : ''}`}>
            <Users size={20} />
            <span>Community</span>
          </Link>
          <Link to="/friends" className={`bottom-nav-item ${location.pathname === '/friends' ? 'active' : ''}`}>
            <Network size={20} />
            <span>Friends</span>
          </Link>
          <Link to="/profile" className={`bottom-nav-item ${location.pathname === '/profile' ? 'active' : ''}`}>
            <User size={20} />
            <span>Profile</span>
          </Link>
        </nav>
      </div>

      <Chatbot />
    </div>
  );
}

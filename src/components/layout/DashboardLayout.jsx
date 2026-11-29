import { Outlet, Link, useLocation } from 'react-router-dom';
import { Home, Phone, LayoutDashboard, Camera, BookOpen, Users, User, Settings, Bell, Search, Sparkles, Network, Languages } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import Chatbot from './Chatbot';
import Footer from './Footer';
import { useUser } from '../../context/UserContext';

export default function DashboardLayout() {
  const { user } = useUser();
  const location = useLocation();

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

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <aside className="dashboard-sidebar glass-card">
        <div className="sidebar-logo">
          <Sparkles color="var(--color-secondary)" />
          <span>SignSetu AI</span>
        </div>

        <nav className="sidebar-nav">
          {sidebarLinks.map(link => (
            <Link
              key={link.path}
              to={link.path}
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
        <header className="dashboard-topbar glass-card">
          <div className="search-bar">
            <Search size={18} color="var(--color-text-muted)" />
            <input type="text" placeholder="Search courses, users, rooms..." />
          </div>

          <div className="topbar-actions">
            <button className="icon-btn"><Bell size={20} /></button>
            <div className="user-avatar" style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--color-primary)' }}>
              <img 
                src={user?.avatar || user?.profileImage || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'} 
                alt="User" 
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{user?.name || 'Guest'}</span>
              <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>Pro Member</span>
            </div>
            <button className="btn btn-primary">Quick Start</button>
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
      </div>

      <Chatbot />
    </div>
  );
}
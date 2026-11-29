import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, Menu, X, LogOut } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useUser } from '../../context/UserContext';

export default function Navbar() {
  const { user, logout } = useUser();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Live Detection', path: '/detection' },
    { name: 'Learning', path: '/learning' },
    { name: 'Community', path: '/community' },
    { name: 'About Us', path: '/#about' },
    { name: 'Dashboard', path: '/dashboard' }
  ];

  return (
    <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="container nav-container">
        <Link to="/" className="logo">
          <Sparkles color="var(--color-secondary)" />
          SignSetu AI
        </Link>

        {/* Desktop Nav */}
        <ul className="nav-links desktop-only">
          {navLinks.map((link) => (
            <li key={link.name}>
              {link.path.startsWith('/#') ? (
                <a 
                  href={link.path}
                  className={location.hash === link.path.replace('/', '') ? 'active' : ''}
                >
                  {link.name}
                </a>
              ) : (
                <Link 
                  to={link.path}
                  className={location.pathname === link.path ? 'active' : ''}
                >
                  {link.name}
                </Link>
              )}
            </li>
          ))}
        </ul>

        <div className="nav-actions desktop-only">
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>Welcome, {user.name.split(' ')[0]}</span>
              <Link to="/profile">
                <img src={user.avatar || user.profileImage || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'} alt="User" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--color-primary)' }} />
              </Link>
              <button onClick={logout} className="icon-btn" title="Logout"><LogOut size={20} /></button>
            </div>
          ) : (
            <>
              <Link to="/login" state={{ isSignup: false }} className="btn btn-secondary">Login</Link>
              <Link to="/signup" state={{ isSignup: true }} className="btn btn-primary glow-effect">Sign Up</Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button 
          className="mobile-menu-btn"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* Mobile Nav */}
      {mobileMenuOpen && (
        <div 
          className="mobile-nav open"
          style={{
            position: 'fixed',
            top: '70px',
            left: 0,
            right: 0,
            bottom: 0,
            background: 'var(--color-bg, #F5F5DC)',
            overflowY: 'auto',
            padding: '1.5rem 2rem 3rem 2rem',
            zIndex: 99999
          }}
        >
          <ul className="mobile-nav-links">
            {navLinks.map((link) => (
              <li key={link.name} style={{ width: '100%' }}>
                {link.path.startsWith('/#') ? (
                  <a 
                    href={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    style={{ display: 'block', width: '100%', padding: '0.75rem 0', fontSize: '1.2rem', fontWeight: 700 }}
                  >
                    {link.name}
                  </a>
                ) : (
                  <Link 
                    to={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    style={{ display: 'block', width: '100%', padding: '0.75rem 0', fontSize: '1.2rem', fontWeight: 700 }}
                  >
                    {link.name}
                  </Link>
                )}
              </li>
            ))}
            {user ? (
              <>
                <li>
                  <div style={{ padding: '1rem 0', display: 'flex', alignItems: 'center', gap: '0.8rem', borderTop: '1px solid var(--glass-border)', marginTop: '1rem' }}>
                    <img src={user.avatar || user.profileImage || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'} alt="User" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }} />
                    <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>{user.name}</span>
                  </div>
                </li>
                <li><button onClick={() => { logout(); setMobileMenuOpen(false); }} className="btn btn-secondary w-100 mt-2" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.75rem' }}><LogOut size={18}/> Logout</button></li>
              </>
            ) : (
              <>
                <li style={{ marginTop: '1.5rem' }}><Link to="/login" state={{ isSignup: false }} onClick={() => setMobileMenuOpen(false)} className="btn btn-secondary w-100" style={{ padding: '0.75rem', fontSize: '1rem' }}>Login</Link></li>
                <li style={{ marginTop: '0.75rem' }}><Link to="/signup" state={{ isSignup: true }} onClick={() => setMobileMenuOpen(false)} className="btn btn-primary w-100" style={{ padding: '0.75rem', fontSize: '1rem' }}>Sign Up</Link></li>
              </>
            )}
          </ul>
        </div>
      )}
    </nav>
  );
}

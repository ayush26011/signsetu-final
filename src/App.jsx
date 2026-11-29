import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
import MainLayout from './components/layout/MainLayout';
import DashboardLayout from './components/layout/DashboardLayout';
import { NotificationProvider, useNotification } from './context/NotificationContext';
import { UserProvider } from './context/UserContext';
import UltraBackground from './components/ui/UltraBackground';

// Pages
import Home from './pages/Home';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import LiveDetection from './pages/LiveDetection';
import Learning from './pages/Learning';
import Community from './pages/Community';
import Profile from './pages/Profile';
import Friends from './pages/Friends';
import Pricing from './pages/Pricing';
import Settings from './pages/Settings';
import ThemeCustomization from './pages/ThemeCustomization';
import Support from './pages/Support';
import About from './pages/About';
import ContactUs from './pages/ContactUs';
import SubscriptionPlans from './pages/SubscriptionPlans';
import AvatarTranslation from './pages/AvatarTranslation';

function App() {

  // Global Theme Hydration hook
  useEffect(() => {
    const applyTheme = () => {
      const activeTheme = localStorage.getItem('signsetu-theme') || 'default';
      const accentColor = localStorage.getItem('signsetu-accent') || '#DED1B6';

      const root = document.documentElement;

      // Set data-theme attribute on root
      root.setAttribute('data-theme', activeTheme);

      if (activeTheme === 'dark') {
        root.style.setProperty('--color-primary', '#DED1B6');
        root.style.setProperty('--color-secondary', '#C6AC8F');
        root.style.setProperty('--color-bg', '#121620');
        root.style.setProperty('--glass-bg', 'rgba(26, 32, 44, 0.75)');
        root.style.setProperty('--glass-border', 'rgba(255, 255, 255, 0.12)');
        root.style.setProperty('--color-text-main', '#F3F4F6');
        root.style.setProperty('--color-text-muted', '#9CA3AF');
        root.style.setProperty('--gradient-card', 'linear-gradient(135deg, rgba(30, 41, 59, 0.7), rgba(15, 23, 42, 0.6))');
      } else if (activeTheme === 'hc') {
        root.style.setProperty('--color-primary', '#FFD700');
        root.style.setProperty('--color-secondary', '#FFFFFF');
        root.style.setProperty('--color-bg', '#000000');
        root.style.setProperty('--glass-bg', 'rgba(20, 20, 20, 0.95)');
        root.style.setProperty('--glass-border', '#FFD700');
        root.style.setProperty('--color-text-main', '#FFFFFF');
        root.style.setProperty('--color-text-muted', '#DDDDDD');
        root.style.setProperty('--gradient-card', 'linear-gradient(135deg, #111111, #000000)');
      } else {
        // Reset to Default Phase 1 state
        root.style.setProperty('--color-primary', '#4F3E34');
        root.style.setProperty('--color-secondary', '#C6AC8F');
        root.style.setProperty('--color-bg', '#F5F5DC');
        root.style.setProperty('--glass-bg', 'rgba(245, 245, 220, 0.65)');
        root.style.setProperty('--glass-border', 'rgba(255, 255, 255, 0.5)');
        root.style.setProperty('--color-text-main', '#2A211B');
        root.style.setProperty('--color-text-muted', '#6B5547');
        root.style.setProperty('--gradient-card', 'linear-gradient(135deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.6))');
      }

      // Override accent color
      root.style.setProperty('--color-accent', accentColor);
    };

    // Apply on Mount
    applyTheme();

    // Re-apply if ThemeCustomization page triggers custom event
    window.addEventListener('themeChanged', applyTheme);
    window.addEventListener('storage', applyTheme);

    return () => {
      window.removeEventListener('themeChanged', applyTheme);
      window.removeEventListener('storage', applyTheme);
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (cursorDot.parentNode) cursorDot.parentNode.removeChild(cursorDot);
    };
  }, []);

  return (
    <UserProvider>
      <NotificationProvider>
        <Router>
          <UltraBackground />
          {/* Global Floating Shapes for Premium UI */}
          <div className="bg-blob" style={{ top: '-10%', left: '-10%', background: 'var(--color-primary)' }}></div>
          <div className="bg-blob" style={{ bottom: '10%', right: '-5%', background: 'var(--color-secondary)' }}></div>
          <div className="bg-blob" style={{ top: '40%', left: '70%', background: 'var(--color-accent)' }}></div>

          <Routes>
            {/* Public Marketing Layout */}
            <Route element={<MainLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/support" element={<Support />} />
              <Route path="/about" element={<About />} />
            </Route>

            {/* Auth Layout (No Navbar/Footer) */}
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Login />} />

            {/* Authenticated Dashboard Layout */}
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/detection" element={<LiveDetection />} />
              <Route path="/learning" element={<Learning />} />
              <Route path="/avatar-translation" element={<AvatarTranslation />} />
              <Route path="/community" element={<Community />} />
              <Route path="/friends" element={<Friends />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/settings/theme" element={<ThemeCustomization />} />
              <Route path="/subscription" element={<SubscriptionPlans />} />
              <Route path="/contact" element={<ContactUs />} />
            </Route>
          </Routes>
        </Router>
      </NotificationProvider>
    </UserProvider>
  );
}

export default App;
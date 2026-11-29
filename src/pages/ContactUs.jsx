import { motion } from 'framer-motion';
import { Mail, Phone, Instagram, Send, MapPin, CheckCircle } from 'lucide-react';
import { useState } from 'react';
import { useNotification } from '../context/NotificationContext';
import { useUser } from '../context/UserContext';

export default function ContactUs() {
  const { showToast } = useNotification();
  const { user } = useUser();

  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    message: ''
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const fadeInRules = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      showToast('Please fill in all fields.', 'error');
      return;
    }

    setLoading(true);
    try {
      // 1. Save query directly to MongoDB Atlas
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to send message');
      }

      setSubmitted(true);
      showToast('Message sent to support.signnsetu@gmail.com! We will reply soon.', 'success');

      // 2. Also trigger pre-filled mail client for instant email delivery to support.signnsetu@gmail.com
      const mailtoUrl = `mailto:support.signnsetu@gmail.com?subject=${encodeURIComponent(`SignSetu Query from ${formData.name}`)}&body=${encodeURIComponent(`Name: ${formData.name}\nEmail: ${formData.email}\n\nMessage:\n${formData.message}`)}`;
      window.open(mailtoUrl, '_blank');

      setFormData({ name: user?.name || '', email: user?.email || '', message: '' });
    } catch (err) {
      // Fallback mailto if network error
      const mailtoUrl = `mailto:support.signnsetu@gmail.com?subject=${encodeURIComponent(`SignSetu Query from ${formData.name}`)}&body=${encodeURIComponent(`Name: ${formData.name}\nEmail: ${formData.email}\n\nMessage:\n${formData.message}`)}`;
      window.location.href = mailtoUrl;
      showToast('Opening your email client to send query to support.signnsetu@gmail.com', 'info');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="contact-page" style={{ padding: '2rem', height: '100%', overflowY: 'auto' }}>
      <motion.div initial="hidden" animate="visible" variants={fadeInRules}>
        <h2 style={{ marginBottom: '0.5rem' }}>Contact Us</h2>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: '2.5rem' }}>
          We love hearing from our community. Get in touch with us!
        </p>
      </motion.div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>

        {/* Contact Info Items */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          <motion.div className="glass-card flex-center tilt-card" style={{ padding: '1.5rem', justifyContent: 'flex-start', gap: '1.5rem' }} initial="hidden" animate="visible" variants={fadeInRules} transition={{ delay: 0.1 }}>
            <div className="icon-wrapper" style={{ padding: '1rem', background: 'rgba(var(--color-primary-rgb), 0.1)', borderRadius: '50%' }}>
              <Phone size={28} color="var(--color-primary)" />
            </div>
            <div>
              <h3 style={{ margin: '0 0 0.25rem 0' }}>Customer Support</h3>
              <p style={{ margin: 0, color: 'var(--color-text-muted)' }}>+1 (800) 123-4567</p>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Available 24/7 for you.</p>
            </div>
          </motion.div>

          <motion.div className="glass-card flex-center tilt-card" style={{ padding: '1.5rem', justifyContent: 'flex-start', gap: '1.5rem' }} initial="hidden" animate="visible" variants={fadeInRules} transition={{ delay: 0.2 }}>
            <div className="icon-wrapper" style={{ padding: '1rem', background: 'rgba(var(--color-primary-rgb), 0.1)', borderRadius: '50%' }}>
              <Mail size={28} color="var(--color-primary)" />
            </div>
            <div>
              <h3 style={{ margin: '0 0 0.25rem 0' }}>Official Email</h3>
              <a href="mailto:support.signnsetu@gmail.com" style={{ margin: 0, color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'none' }}>
                support.signnsetu@gmail.com
              </a>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Direct support & queries</p>
            </div>
          </motion.div>

          <motion.div className="glass-card flex-center tilt-card" style={{ padding: '1.5rem', justifyContent: 'flex-start', gap: '1.5rem' }} initial="hidden" animate="visible" variants={fadeInRules} transition={{ delay: 0.3 }}>
            <div className="icon-wrapper" style={{ padding: '1rem', background: 'rgba(var(--color-primary-rgb), 0.1)', borderRadius: '50%' }}>
              <Instagram size={28} color="#E1306C" />
            </div>
            <div>
              <h3 style={{ margin: '0 0 0.25rem 0' }}>Instagram</h3>
              <a href="https://instagram.com/signsetu.ai" target="_blank" rel="noreferrer" style={{ color: 'var(--color-primary)' }}>signsetu.ai</a>
            </div>
          </motion.div>

        </div>

        {/* Contact Form */}
        <motion.div className="glass-card tilt-card" style={{ padding: '2rem' }} initial="hidden" animate="visible" variants={fadeInRules} transition={{ delay: 0.4 }}>
          <h3 style={{ marginBottom: '1.5rem' }}>Send us a message</h3>
          <form style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} onSubmit={handleSubmit}>

            <div className="input-group">
              <label style={{ fontWeight: 600, marginBottom: '0.25rem', display: 'block' }}>Your Name</label>
              <input 
                type="text" 
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="John Doe" 
                required 
                style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.3)', fontSize: '1rem' }} 
              />
            </div>

            <div className="input-group">
              <label style={{ fontWeight: 600, marginBottom: '0.25rem', display: 'block' }}>Email Address</label>
              <input 
                type="email" 
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                placeholder="you@example.com" 
                required 
                style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.3)', fontSize: '1rem' }} 
              />
            </div>

            <div className="input-group">
              <label style={{ fontWeight: 600, marginBottom: '0.25rem', display: 'block' }}>Message</label>
              <textarea 
                rows="5" 
                value={formData.message}
                onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
                placeholder="How can we help you? Type your query here..." 
                required 
                style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.3)', fontSize: '1rem', resize: 'vertical' }}
              ></textarea>
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="btn btn-primary w-100 glow-effect" 
              style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', padding: '0.85rem' }}
            >
              {loading ? 'Sending Query…' : <>{'Send Message'} <Send size={18} /></>}
            </button>

            {submitted && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#16A34A', fontSize: '0.9rem', justifyContent: 'center' }}>
                <CheckCircle size={18} /> Query dispatched to support.signnsetu@gmail.com
              </div>
            )}

          </form>
        </motion.div>

      </div>
    </div>
  );
}

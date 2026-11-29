import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Download, X, Loader2, CreditCard, Building2, ShieldCheck } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import upiQrImage from '../../assets/upi-qr.png';

export default function PaymentModal({ isOpen, onClose, plan, onClearPlan }) {
  const { showToast } = useNotification();
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState('payment'); // 'payment' or 'success'

  const upiId = 'tayush2601@oksbi';

  const handleCopyUPI = () => {
    navigator.clipboard.writeText(upiId);
    showToast('UPI ID copied: ' + upiId, 'success');
  };

  const handleDownloadQR = () => {
    const a = document.createElement('a');
    a.href = upiQrImage;
    a.download = 'SignSetu-UPI-QR.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('QR code downloaded!', 'success');
  };

  const handlePayment = () => {
    setIsLoading(true);
    showToast('Verifying payment...', 'info');
    
    setTimeout(() => {
      setIsLoading(false);
      setStep('success');
      localStorage.setItem('signsetu-subscription', JSON.stringify({
        active: true,
        planName: plan?.name || 'Pro Plan',
        expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      }));
      showToast('Payment Successful 🎉', 'success');
    }, 2500);
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <motion.div 
        className="modal-content glass-card"
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        style={{
          background: 'var(--color-bg-surface, #F5EFEB)',
          borderRadius: '24px',
          border: '1px solid rgba(79, 62, 52, 0.15)',
          boxShadow: '0 24px 60px rgba(79, 62, 52, 0.25)',
          maxWidth: '560px',
          width: '92%',
          padding: '2rem',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        <button
          className="close-modal"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '1.25rem',
            right: '1.25rem',
            background: 'rgba(79, 62, 52, 0.08)',
            border: 'none',
            borderRadius: '50%',
            width: '34px',
            height: '34px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: 'var(--color-text-main)'
          }}
        >
          <X size={18} />
        </button>

        {step === 'payment' ? (
          <div className="payment-flow" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                <ShieldCheck size={22} color="var(--color-primary, #4A3B32)" />
                <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--color-text-main)' }}>
                  Secure Payment
                </h2>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--color-text-muted)' }}>
                Complete payment for <strong style={{ color: 'var(--color-primary)' }}>{plan?.name} ({plan?.price})</strong> via UPI.
              </p>
            </div>
            
            <div className="payment-grid" style={{ display: 'grid', gridTemplateColumns: '190px 1fr', gap: '1.25rem', alignItems: 'stretch' }}>
              {/* QR Section */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '16px',
                    padding: '0.75rem',
                    border: '1px solid rgba(79, 62, 52, 0.12)',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.06)',
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <img
                    src={upiQrImage}
                    alt="Ayush Tiwari UPI QR Code"
                    style={{
                      width: '100%',
                      height: 'auto',
                      aspectRatio: '1/1',
                      borderRadius: '8px',
                      display: 'block'
                    }}
                  />
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#4A3B32', marginTop: '0.4rem', letterSpacing: '0.2px' }}>
                    Scan with any UPI App
                  </span>
                </div>

                <button
                  className="btn btn-secondary"
                  onClick={handleDownloadQR}
                  style={{
                    width: '100%',
                    padding: '0.5rem 0.75rem',
                    fontSize: '0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <Download size={14} /> Download QR
                </button>
              </div>

              {/* Bank & UPI Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', justifyContent: 'center' }}>
                {/* Beneficiary Name & UPI ID Card */}
                <div
                  style={{
                    background: 'rgba(79, 62, 52, 0.05)',
                    borderRadius: '14px',
                    padding: '0.85rem 1rem',
                    border: '1px solid rgba(79, 62, 52, 0.1)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.4rem' }}>
                    <CreditCard size={15} />
                    <span>Beneficiary & UPI</span>
                  </div>
                  <div style={{ fontSize: '0.86rem', color: 'var(--color-text-main)', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <div><strong>Payee:</strong> Ayush Tiwari</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#FFF', padding: '0.35rem 0.65rem', borderRadius: '8px', border: '1px solid rgba(79,62,52,0.1)', marginTop: '0.25rem' }}>
                      <span style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: '0.85rem', color: '#4A3B32' }}>{upiId}</span>
                      <button
                        onClick={handleCopyUPI}
                        title="Copy UPI ID"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', display: 'flex', alignItems: 'center', color: 'var(--color-primary)' }}
                      >
                        <Copy size={15} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bank Account Details */}
                <div
                  style={{
                    background: 'rgba(79, 62, 52, 0.05)',
                    borderRadius: '14px',
                    padding: '0.85rem 1rem',
                    border: '1px solid rgba(79, 62, 52, 0.1)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.4rem' }}>
                    <Building2 size={15} />
                    <span>Bank Transfer</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--color-text-main)', lineHeight: 1.5 }}>
                    <div><strong>A/C:</strong> 987654321012</div>
                    <div><strong>IFSC:</strong> SBIN0001234</div>
                    <div><strong>Bank:</strong> State Bank of India (SBI)</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Confirm Button */}
            <div style={{ marginTop: '0.5rem' }}>
              <button 
                className="btn btn-primary"
                onClick={handlePayment}
                disabled={isLoading}
                style={{
                  width: '100%',
                  padding: '0.85rem',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  borderRadius: '12px'
                }}
              >
                {isLoading ? <><Loader2 className="animate-spin" size={18} /> Verifying Transaction...</> : 'I Have Paid'}
              </button>
            </div>
          </div>
        ) : (
          <div className="success-flow" style={{ textAlign: 'center', padding: '1.5rem 0' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <Check size={36} color="#166534" />
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 0.5rem', color: 'var(--color-text-main)' }}>Payment Successful 🎉</h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', maxWidth: '380px', margin: '0 auto 1.5rem' }}>
              Your subscription for <strong>{plan?.name}</strong> is now verified and active. Enjoy all premium AI tools!
            </p>
            <button
              className="btn btn-primary"
              onClick={() => { onClose(); onClearPlan?.(); }}
              style={{ padding: '0.75rem 2rem', borderRadius: '12px', fontWeight: 700 }}
            >
              Continue to Dashboard
            </button>
          </div>
        )}
      </motion.div>

      <style>{`
        .modal-overlay {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          backdrop-filter: blur(8px);
          z-index: 10000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @media (max-width: 520px) {
          .payment-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}

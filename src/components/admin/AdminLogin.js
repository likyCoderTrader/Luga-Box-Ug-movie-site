"use client";

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import styles from './AdminLogin.module.css';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [initScanning, setInitScanning] = useState(true);
  const [error, setError] = useState('');
  const { signInWithEmail } = useAuth();
  const router = useRouter();

  // Simulate console initialization
  useEffect(() => {
    const timer = setTimeout(() => setInitScanning(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    // Slight delay to feel like a 'System Check'
    await new Promise(r => setTimeout(r, 600));

    try {
      await signInWithEmail(email, password);
      router.push('/admin');
    } catch (err) {
      setError('System authentication failed. Please verify credentials.');
      setLoading(false);
    }
  };

  return (
    <div className={styles.loginContainer}>
      {/* ─── INTERACTIVE TECH GRID ─── */}
      <div className={styles.techGrid}></div>

      {initScanning ? (
        <div className={styles.scanningOverlay}>
            <div className={styles.scanningLine}></div>
            <p>INITIATING SECURE CONSOLE...</p>
            <span>LugaBox Protocol v4.2.0</span>
        </div>
      ) : (
        <div className={styles.loginCard}>
          <div className={styles.cardHeader}>
          <div className={styles.shieldIcon}>
            <i className="ri-shield-keyhole-line"></i>
          </div>
          <h1>Platform Console</h1>
          <p>Administrative Access Required</p>
        </div>

        <form className={styles.loginForm} onSubmit={handleLogin}>
          <div className={styles.inputGroup}>
            <label>Staff Identifier</label>
            <div className={styles.inputWrap}>
              <i className="ri-user-follow-line"></i>
              <input 
                type="email" 
                placeholder="email@lugabox.com" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className={styles.inputGroup}>
            <label>Security Key</label>
            <div className={styles.inputWrap}>
              <i className="ri-lock-password-line"></i>
              <input 
                type="password" 
                placeholder="••••••••" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          {error && <div className={styles.errorBanner}>{error}</div>}

          <button className={styles.loginBtn} type="submit" disabled={loading}>
            {loading ? (
              <span className={styles.loader}></span>
            ) : (
              <>Initiate Console Access <i className="ri-terminal-box-line"></i></>
            )}
          </button>
        </form>

        <div className={styles.cardFooter}>
          <p>&copy; 2026 LugaBox Infrastructure Control</p>
          <div className={styles.footerLinks}>
             <span>Security Protocol v4.2.0</span>
             <a href="/" className={styles.backLink}>Public Site <i className="ri-external-link-line"></i></a>
          </div>
        </div>
        </div>
      )}

      <div className={styles.bgGlow}></div>
    </div>
  );
}

"use client";

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import styles from './AuthModal.module.css';

export default function AuthModal({ isOpen, onClose, initialSignUp = false, onToast }) {
  const { signInWithEmail, signUpWithEmail, loginWithGoogle } = useAuth();
  const [isSignUp, setIsSignUp] = useState(initialSignUp);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isSignUp) {
        await signUpWithEmail(email, password, fullName);
        onToast?.('Registration successful! Please sign in.');
        setIsSignUp(false);
      } else {
        await signInWithEmail(email, password);
        onToast?.('Welcome back!');
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    try {
      setLoading(true);
      await loginWithGoogle();
      onClose();
    } catch (err) {
      setError(err.message || 'Google login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div className={styles.authModalBox} onClick={e => e.stopPropagation()}>
        <button className={styles.modalClose} onClick={onClose} aria-label="Close">
          <i className="ri-close-line"></i>
        </button>
        
        <div className={styles.authContent}>
          <div className={styles.brandHeader}>
            <div className={styles.logoWrapper}>
              <img src="/icon.png" alt="LugaBox" className={styles.brandIcon} />
            </div>
            <span className={styles.brandName}>LugaBox</span>
          </div>

          <div className={styles.headerText}>
            <h2>{isSignUp ? 'Join the Cinema' : 'Welcome Back'}</h2>
            <p>{isSignUp ? 'Create a free account to unlock premium features.' : 'Sign in to sync your watch history and favorites.'}</p>
          </div>

          {error && (
            <div className={styles.errorAlert}>
              <i className="ri-error-warning-line"></i>
              <span>{error}</span>
            </div>
          )}

          <form className={styles.authForm} onSubmit={handleSubmit}>
            {isSignUp && (
              <div className={styles.formGroup}>
                <div className={styles.inputWrapper}>
                  <i className="ri-user-3-line"></i>
                  <input 
                    type="text" 
                    placeholder="Full Name" 
                    value={fullName} 
                    onChange={e => setFullName(e.target.value)} 
                    required 
                  />
                </div>
              </div>
            )}
            
            <div className={styles.formGroup}>
              <div className={styles.inputWrapper}>
                <i className="ri-mail-line"></i>
                <input 
                  type="email" 
                  placeholder="Email Address" 
                  value={email} 
                  onChange={e => setEmail(e.target.value)} 
                  required 
                />
              </div>
            </div>

            <div className={styles.formGroup}>
              <div className={styles.inputWrapper}>
                <i className="ri-lock-2-line"></i>
                <input 
                  type={showPassword ? "text" : "password"} 
                  placeholder="Password" 
                  value={password} 
                  onChange={e => setPassword(e.target.value)} 
                  required 
                />
                <button 
                  type="button" 
                  className={styles.eyeBtn} 
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex="-1"
                >
                  <i className={showPassword ? "ri-eye-off-line" : "ri-eye-line"}></i>
                </button>
              </div>
            </div>

            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? (
                <div className={styles.btnLoader}></div>
              ) : (
                isSignUp ? 'Create Account' : 'Sign In'
              )}
            </button>
          </form>

          <div className={styles.divider}>
            <span>Or continue with</span>
          </div>

          <button className={styles.googleBtn} onClick={handleGoogleAuth} disabled={loading}>
            <div className={styles.googleIconWrapper}>
              <svg viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
            </div>
            <span>Google</span>
          </button>

          <div className={styles.toggleFooter}>
            <p>
              {isSignUp ? 'Already have an account?' : "Don't have an account?"}
              <button 
                type="button" 
                onClick={() => { setIsSignUp(!isSignUp); setError(''); }}
              >
                {isSignUp ? 'Sign In' : 'Join Now'}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

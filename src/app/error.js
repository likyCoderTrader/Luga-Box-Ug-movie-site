"use client";

import { useEffect } from 'react';
import styles from '@/components/MovieApp.module.css';

export default function Error({ error, reset }) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error('LugaBox global error boundary caught:', error);
  }, [error]);

  return (
    <div className={styles.app} style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0a0a' }}>
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <i className="ri-error-warning-fill" style={{ fontSize: '80px', color: '#ef4444', opacity: 0.8 }}></i>
        <h1 style={{ color: '#fff', fontSize: '36px', marginTop: '20px', marginBottom: '10px' }}>Playback Error</h1>
        <p style={{ color: '#aaa', fontSize: '18px', maxWidth: '400px', margin: '0 auto 30px' }}>
          We encountered an unexpected glitch while trying to serve the content.
        </p>
        <button 
          onClick={() => reset()}
          style={{
            cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px',
            background: 'rgba(239, 68, 68, 0.2)', border: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#f87171', padding: '12px 24px', borderRadius: '30px', fontWeight: 'bold'
          }}
        >
          <i className="ri-refresh-line"></i> Try refreshing
        </button>
      </div>
    </div>
  );
}

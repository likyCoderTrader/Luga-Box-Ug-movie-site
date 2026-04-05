import Link from 'next/link';
import styles from '@/components/MovieApp.module.css';

export const metadata = {
  title: 'Content Not Found - LugaBox',
};

export default function NotFound() {
  return (
    <div className={styles.app} style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0a0a' }}>
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <i className="ri-ghost-line" style={{ fontSize: '80px', color: '#a78bfa', opacity: 0.8 }}></i>
        <h1 style={{ color: '#fff', fontSize: '36px', marginTop: '20px', marginBottom: '10px' }}>404 - Translated Movie Not Found</h1>
        <p style={{ color: '#aaa', fontSize: '18px', maxWidth: '400px', margin: '0 auto 30px' }}>
          We could not find the cinematic content you were looking for. The VJ might have taken it down.
        </p>
        <Link href="/" style={{
          display: 'inline-flex', alignItems: 'center', gap: '8px',
          background: 'linear-gradient(135deg, #7c3aed 0%, #c084fc 100%)',
          color: '#fff', textDecoration: 'none', padding: '12px 24px', borderRadius: '30px', fontWeight: 'bold'
        }}>
          <i className="ri-home-line"></i> Return to Homepage
        </Link>
      </div>
    </div>
  );
}

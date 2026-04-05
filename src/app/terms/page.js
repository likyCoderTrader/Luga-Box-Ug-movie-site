import styles from '@/components/MovieApp.module.css';

export const metadata = {
  title: 'Terms of Service - LugaBox',
  description: 'Terms and conditions for using the LugaBox streaming platform.',
};

export default function TermsPage() {
  return (
    <div className={styles.app} style={{ minHeight: '100vh', padding: '40px 20px', background: '#0a0a0a' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto', background: '#111', padding: '40px', borderRadius: '12px', border: '1px solid #222' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '30px' }}>
          <i className="ri-play-circle-fill" style={{ color: '#a78bfa', fontSize: '32px', marginRight: '12px' }}></i>
          <h1 style={{ color: '#fff', fontSize: '28px', margin: 0 }}>Terms of Service</h1>
        </div>
        
        <div style={{ color: '#aaa', lineHeight: '1.8', fontSize: '15px' }}>
          <p style={{ marginBottom: '20px' }}>Last updated: April 5, 2026</p>
          
          <h2 style={{ color: '#fff', fontSize: '20px', marginTop: '30px', marginBottom: '15px' }}>1. Acceptance of Terms</h2>
          <p style={{ marginBottom: '20px' }}>By accessing and using LugaBox, you accept and agree to be bound by the terms and provision of this agreement. The platform is designed to provide streaming services for translated content.</p>

          <h2 style={{ color: '#fff', fontSize: '20px', marginTop: '30px', marginBottom: '15px' }}>2. Content Disclaimer</h2>
          <p style={{ marginBottom: '20px' }}>LugaBox operates as an aggregator and platform for VJ translated content. We do not host or upload any media files on our own servers. All content is indexed from third-party sources. LugaBox is not responsible for the accuracy, compliance, copyright, legality, decency, or any other aspect of the content from third-party linked sites.</p>

          <h2 style={{ color: '#fff', fontSize: '20px', marginTop: '30px', marginBottom: '15px' }}>3. User Accounts</h2>
          <p style={{ marginBottom: '20px' }}>To access premium features, you may need to register an account. You are responsible for maintaining the confidentiality of your account credentials. We reserve the right to suspend or terminate accounts that engage in abusive or unauthorized behavior.</p>

          <h2 style={{ color: '#fff', fontSize: '20px', marginTop: '30px', marginBottom: '15px' }}>4. Premium Subscriptions</h2>
          <p style={{ marginBottom: '20px' }}>Premium access grants ad-free viewing and high-definition access where available. Subscriptions are billed automatically. You may cancel at any time, but no refunds will be provided for partial billing periods.</p>

          <div style={{ marginTop: '50px', paddingTop: '20px', borderTop: '1px solid #222' }}>
             <a href="/" style={{ color: '#a78bfa', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px' }}>
               <i className="ri-arrow-left-line"></i> Back to LugaBox
             </a>
          </div>
        </div>
      </div>
    </div>
  );
}

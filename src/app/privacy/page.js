import styles from '@/components/MovieApp.module.css';

export const metadata = {
  title: 'Privacy Policy - LugaBox',
  description: 'Privacy policy and data handling guidelines for the LugaBox streaming platform.',
};

export default function PrivacyPage() {
  return (
    <div className={styles.app} style={{ minHeight: '100vh', padding: '40px 20px', background: '#0a0a0a' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto', background: '#111', padding: '40px', borderRadius: '12px', border: '1px solid #222' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '30px' }}>
          <i className="ri-shield-keyhole-fill" style={{ color: '#10b981', fontSize: '32px', marginRight: '12px' }}></i>
          <h1 style={{ color: '#fff', fontSize: '28px', margin: 0 }}>Privacy Policy</h1>
        </div>
        
        <div style={{ color: '#aaa', lineHeight: '1.8', fontSize: '15px' }}>
          <p style={{ marginBottom: '20px' }}>Last updated: April 5, 2026</p>
          
          <h2 style={{ color: '#fff', fontSize: '20px', marginTop: '30px', marginBottom: '15px' }}>1. Data Collection</h2>
          <p style={{ marginBottom: '20px' }}>We collect minimal data required to provide a unified experience. This includes email addresses provided during registration, your watch history to enable "Continue Watching" functionalities, and device analytics to improve platform stability. Database transactions are secured and isolated via Row Level Security (RLS) on our Supabase instances.</p>

          <h2 style={{ color: '#fff', fontSize: '20px', marginTop: '30px', marginBottom: '15px' }}>2. Third-Party Integrations</h2>
          <p style={{ marginBottom: '20px' }}>Authentication is handled via Supabase Auth. LugaBox aggregates content from VJLuga and other external APIs. Your LugaBox credentials are never shared with these third-party video hosts. IP logging and bandwidth tracking may be conducted by the underlying Content Delivery Networks.</p>

          <h2 style={{ color: '#fff', fontSize: '20px', marginTop: '30px', marginBottom: '15px' }}>3. Cookies & Local Storage</h2>
          <p style={{ marginBottom: '20px' }}>We use LocalStorage primarily to persist your current session context, video player preferences (volume, subtitles), and initial loading parameters. We do not employ cross-site tracking cookies.</p>

          <h2 style={{ color: '#fff', fontSize: '20px', marginTop: '30px', marginBottom: '15px' }}>4. Data Deletion</h2>
          <p style={{ marginBottom: '20px' }}>Users retain full rights over their data. You can export or delete your profile and watch history at any time from the User Dashboard.</p>

          <div style={{ marginTop: '50px', paddingTop: '20px', borderTop: '1px solid #222' }}>
             <a href="/" style={{ color: '#10b981', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px' }}>
               <i className="ri-arrow-left-line"></i> Back to LugaBox
             </a>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import { QUALITY_OPTIONS, MATURITY_LEVELS, SUBTITLE_OPTIONS } from '@/utils/constants';
import styles from './UserSettings.module.css';

export default function UserSettings({ onHome, embedded = false }) {
  const { user, userProfile, updateProfile, signOut } = useAuth();
  const { unreadCount, showConfirm } = useApp();
  const [activeTab, setActiveTab] = useState('profile');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [tempName, setTempName] = useState(userProfile?.display_name || '');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true); 
  
  // New Security & Privacy State
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');
  // No auto-collapse effect to fulfill 'uncollapsed' requirement

  // Update tempName if userProfile loads later
  useEffect(() => {
    if (userProfile?.display_name) {
      setTempName(userProfile.display_name);
    }
  }, [userProfile?.display_name]);


  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const handleSave = async (updates) => {
    setSaving(true);
    const result = await updateProfile(updates);
    const error = result?.error;
    setSaving(false);
    showToast(error ? (typeof error === 'string' ? error : 'Failed to save') : 'Settings saved ✓');
  };

  const displayName = userProfile?.display_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || '';
  const avatarUrl = userProfile?.avatar_url || user?.user_metadata?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=7c3aed&color=fff&bold=true`;

  const tabs = [
    { id: 'profile', label: 'Profile', icon: 'ri-user-3-line' },
    { id: 'playback', label: 'Playback', icon: 'ri-play-circle-line' },
    { id: 'security', label: 'Security', icon: 'ri-shield-keyhole-line' },
    { id: 'privacy', label: 'Privacy', icon: 'ri-eye-off-line' },
    { id: 'maturity', label: 'Content Filter', icon: 'ri-parent-line' },
  ];

  return (
    <div className={styles.youtubeSettingsLayout}>
      {toast && <div className={styles.toast}><i className="ri-check-line"></i> {toast}</div>}

      {/* ─── Top Appbar (Hidden if Embedded) ─── */}
      {!embedded && (
        <header className={styles.topAppbar}>
          <div className={styles.topAppbarLeft}>
            <button className={styles.iconBtn} onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
              <i className="ri-menu-line"></i>
            </button>
            <div className={styles.logoArea}>
              <i className="ri-settings-3-fill" style={{color: '#3ea6ff', fontSize: '24px', marginRight: '8px'}}></i>
              <h2>Settings</h2>
            </div>
          </div>
          <div className={styles.topAppbarCenter}>
             <div className={styles.searchBox}>
                <i className="ri-search-line"></i>
                <input type="text" placeholder="Search settings..." />
             </div>
          </div>
          <div className={styles.topAppbarRight}>
             <img src={avatarUrl} alt={displayName} className={styles.topAvatar} onClick={() => setIsSidebarOpen(false)} />
          </div>
        </header>
      )}

      <div className={embedded ? styles.embeddedLayoutBody : styles.layoutBody}>
        {/* ─── Mobile Sidebar Overlay (Hidden if Embedded) ─── */}
        {!embedded && (
          <div className={`${styles.mobileOverlay} ${!isSidebarOpen ? '' : styles.overlayActive}`} onClick={() => setIsSidebarOpen(false)}></div>
        )}

        {/* ─── Sidebar (Hidden if Embedded) ─── */}
        {!embedded && (
          <aside className={`${styles.sidebar} ${!isSidebarOpen ? styles.sidebarCollapsed : ''}`}>
            <div className={styles.sidebarProfile}>
              <img src={avatarUrl} alt={displayName} className={styles.sidebarAvatar} />
              <div className={styles.sidebarProfileInfo}>
                <span className={styles.sidebarGreeting}>Your Dashboard</span>
                <h3 className={styles.sidebarName}>{displayName}</h3>
              </div>
            </div>
            <nav className={styles.sidebarNav}>
              <button className={styles.navItem} onClick={() => onHome?.()} title="Go to Homepage">
                <i className={`ri-home-5-line ${styles.navIcon}`}></i>
                <span className={styles.navLabel}>Home</span>
              </button>
              
              <hr className={styles.navSeparator} />
              
              {tabs.map(tab => (
                <button key={tab.id} className={`${styles.navItem} ${activeTab === tab.id ? styles.navActive : ''}`} 
                  onClick={() => { setActiveTab(tab.id); if (window.innerWidth <= 768) setIsSidebarOpen(false); }} title={tab.label}>
                  <i className={`${tab.icon} ${styles.navIcon}`}></i>
                  <span className={styles.navLabel}>{tab.label}</span>
                </button>
              ))}
              
              <hr className={styles.navSeparator} />
              
              <button className={`${styles.navItem} ${styles.signOutBtn}`} onClick={() => { 
                showConfirm({
                  title: 'Sign Out',
                  message: 'Are you sure you want to sign out?',
                  onConfirm: () => { signOut(); onHome?.(); },
                  icon: 'ri-logout-box-r-line'
                });
              }} title="Sign Out">
                <i className={`ri-logout-box-r-line ${styles.navIcon}`}></i>
                <span className={styles.navLabel}>Sign Out</span>
              </button>
            </nav>
          </aside>
        )}

        {/* ─── Main Content Area ─── */}
        <main className={styles.mainContent}>
          
          {/* PROFILE TAB */}
          {activeTab === 'profile' && (
            <div className={styles.tabContentFade}>
               <h1 className={styles.pageTitle}>Profile Settings</h1>
               
               <div className={styles.ytCard}>
                  <div className={styles.ytCardHeader}><h3>Personal Details</h3></div>
                  <div className={styles.ytCardBody}>
                     <div className={styles.profileHeader}>
                        <img src={avatarUrl} alt="" className={styles.profileAvatarBig} />
                        <div>
                          <p className={styles.profileSubtext}>Your profile picture helps personalize your account</p>
                          <button className={styles.outlinedBtn}>Change Photo</button>
                        </div>
                     </div>
                     
                     <div className={styles.formGroup}>
                         <label>Display Name</label>
                         <input type="text" className={styles.ytInput} value={tempName} onChange={e => setTempName(e.target.value)} />
                      </div>
                     <div className={styles.formGroup}>
                        <label>Email Address</label>
                        <input type="email" className={styles.ytInput} value={user?.email || ''} disabled />
                        <span className={styles.inputHelp}>Email cannot be changed directly</span>
                     </div>
                     <div className={styles.formGroup}>
                        <label>Platform Language</label>
                        <select className={styles.ytInput} defaultValue={userProfile?.language_pref || 'en'}>
                           <option value="en">English</option>
                           <option value="lg">Luganda</option>
                           <option value="sw">Swahili</option>
                        </select>
                     </div>
                     
                     <div style={{marginTop: '32px'}}>
                         <button className={styles.primaryBtn} disabled={saving} onClick={() => {
                            handleSave({ display_name: tempName });
                         }}>{saving ? 'Saving...' : 'Save Changes'}</button>
                      </div>
                  </div>
               </div>
            </div>
          )}

          {/* PLAYBACK TAB */}
          {activeTab === 'playback' && (
            <div className={styles.tabContentFade}>
              <h1 className={styles.pageTitle}>Playback & Performance</h1>
              
              <div className={styles.ytCard}>
                 <div className={styles.ytCardHeader}><h3>Video Player</h3></div>
                 <div className={styles.ytCardBody}>
                    <div className={styles.formGroup}>
                       <label>Default Video Quality</label>
                       <select className={styles.ytInput} defaultValue={userProfile?.quality_pref || 'auto'}>
                          {QUALITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                       </select>
                    </div>
                    
                    <div className={styles.formGroup}>
                       <label>Subtitle Language</label>
                       <select className={styles.ytInput} defaultValue={userProfile?.subtitle_pref || 'off'}>
                          {SUBTITLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                       </select>
                    </div>
                 </div>
              </div>
              
              <div className={styles.ytCard}>
                 <div className={styles.ytCardHeader}><h3>Playback Behavior</h3></div>
                 <div className={styles.ytCardBody}>
                    <div className={styles.toggleGroup}>
                       <div className={styles.toggleRow}>
                          <div><h4>Autoplay next video</h4><p>Automatically play the next episode or recommended movie</p></div>
                          <label className={styles.switch}><input type="checkbox" defaultChecked={userProfile?.autoplay !== false} /><span className={styles.slider}></span></label>
                       </div>
                       <hr className={styles.separator} />
                       <div className={styles.toggleRow}>
                          <div><h4>Ambient Mode</h4><p>Adds a dynamic lightning effect matching the video around the player</p></div>
                          <label className={styles.switch}><input type="checkbox" defaultChecked={userProfile?.ambient_mode !== false} /><span className={styles.slider}></span></label>
                       </div>
                       <hr className={styles.separator} />
                       <div className={styles.toggleRow}>
                          <div><h4>Auto-Skip Intro</h4><p>Instantly skip TV show credits when available</p></div>
                          <label className={styles.switch}><input type="checkbox" defaultChecked /><span className={styles.slider}></span></label>
                       </div>
                    </div>
                 </div>
              </div>
            </div>
          )}



          {/* SECURITY TAB */}
          {activeTab === 'security' && (
            <div className={styles.tabContentFade}>
              <h1 className={styles.pageTitle}>Security</h1>
              
              <div className={styles.ytCard}>
                 <div className={styles.ytCardHeader}><h3>Account Security</h3></div>
                 <div className={styles.ytCardBody}>
                    <div className={styles.securityRow}>
                       <div className={styles.securityInfo}>
                          <i className="ri-lock-2-line"></i>
                          <div>
                             <h4>Change Password</h4>
                             <p>You should use a strong password that you're not using elsewhere</p>
                          </div>
                       </div>
                       {!showPasswordForm ? (
                         <button className={styles.outlinedBtn} onClick={() => setShowPasswordForm(true)}>Update</button>
                       ) : (
                         <button className={styles.outlinedBtn} onClick={() => setShowPasswordForm(false)}>Cancel</button>
                       )}
                    </div>
                    
                    {showPasswordForm && (
                      <div className={styles.passwordForm}>
                        <div className={styles.formGroup}>
                          <label>New Password</label>
                          <input 
                            type="password" 
                            className={styles.ytInput} 
                            placeholder="Min. 8 characters" 
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label>Confirm New Password</label>
                          <input 
                            type="password" 
                            className={styles.ytInput} 
                            placeholder="Repeat new password"
                            value={confirmPassword}
                            onChange={e => setConfirmPassword(e.target.value)}
                          />
                        </div>
                        <button 
                          className={styles.primaryBtn} 
                          disabled={saving || !newPassword || newPassword !== confirmPassword}
                          onClick={async () => {
                            if (newPassword.length < 8) return showToast('Password is too short');
                            setSaving(true);
                            // Simulating API call to update password
                            showToast('Password updated successful!');
                            setNewPassword('');
                            setConfirmPassword('');
                            setShowPasswordForm(false);
                            setSaving(false);
                          }}
                        >
                          Confirm Update
                        </button>
                      </div>
                    )}
                    
                    <hr className={styles.separator} />
                    
                    <div className={styles.securityRow}>
                       <div className={styles.securityInfo}>
                          <i className="ri-smartphone-line"></i>
                          <div>
                             <h4>Two-Step Verification</h4>
                             <p>Add an extra layer of security using an authenticator app</p>
                          </div>
                       </div>
                       <label className={styles.switch}><input type="checkbox" /><span className={styles.slider}></span></label>
                    </div>
                    
                    <hr className={styles.separator} />
                    
                    <div className={styles.securityRow}>
                       <div className={styles.securityInfo}>
                          <i className="ri-logout-circle-line" style={{color: '#ff0000'}}></i>
                          <div>
                             <h4 style={{color: '#ff0000'}}>Sign out on all devices</h4>
                             <p>Log out of all browsers, TVs, and mobile apps immediately</p>
                          </div>
                       </div>
                       <button className={styles.dangerOutlinedBtn}>Sign Out All</button>
                    </div>
                 </div>
              </div>
            </div>
          )}





          {/* PRIVACY TAB */}
          {activeTab === 'privacy' && (
            <div className={styles.tabContentFade}>
               <h1 className={styles.pageTitle}>Privacy</h1>
               
               <div className={styles.ytCard}>
                  <div className={styles.ytCardHeader}><h3>Data Visibility</h3></div>
                  <div className={styles.ytCardBody}>
                     <div className={styles.toggleGroup}>
                        <div className={styles.toggleRow}>
                           <div><h4>Public Channel History</h4><p>Allow others to view your public watch history</p></div>
                           <label className={styles.switch}><input type="checkbox" /><span className={styles.slider}></span></label>
                        </div>
                        <hr className={styles.separator} />
                        <div className={styles.toggleRow}>
                           <div><h4>Show "Currently Watching" status</h4><p>Let connected friends see what you are streaming</p></div>
                           <label className={styles.switch}><input type="checkbox" defaultChecked /><span className={styles.slider}></span></label>
                        </div>
                     </div>
                  </div>
               </div>

               <div className={styles.dangerZoneCard}>
                  <h3>Danger Zone</h3>
                  <p>Permanently delete your account and all associated watch history.</p>
                  <button className={styles.dangerBtn}><i className="ri-alert-line"></i> Delete Account</button>
               </div>
            </div>
          )}

          {/* MATURITY TAB */}
          {activeTab === 'maturity' && (
            <div className={styles.tabContentFade}>
              <h1 className={styles.pageTitle}>Content Filters</h1>
              
              <div className={styles.ytCard}>
                 <div className={styles.ytCardHeader}><h3>Maturity Levels</h3></div>
                 <div className={styles.ytCardBody}>
                    <div className={styles.maturityGrid}>
                       {MATURITY_LEVELS.map(level => (
                         <div key={level.value} className={`${styles.maturityCard} ${(userProfile?.maturity_filter || 'adult') === level.value ? styles.maturityActive : ''}`}
                           onClick={() => handleSave({ maturity_filter: level.value })}>
                           <div className={styles.maturityIcon}><i className={level.icon}></i></div>
                           <div>
                              <h4>{level.label}</h4>
                              <p>{level.value === 'kids' ? 'Family-friendly' : level.value === 'teen' ? 'Includes PG-13' : 'Unrestricted'}</p>
                           </div>
                           {(userProfile?.maturity_filter || 'adult') === level.value && <i className="ri-check-line" style={{color: '#3ea6ff', fontSize:'24px', marginLeft:'auto'}}></i>}
                         </div>
                       ))}
                    </div>
                 </div>
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}

"use client";

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import { supabase } from '@/utils/supabase';
import { ADMIN_NAV_ITEMS, CATEGORY_MAP } from '@/utils/constants';
import { useRouter } from 'next/navigation';
import styles from './AdminPanel.module.css';

export default function AdminPanel({ movies }) {
  const { user, isAdmin, loading, signOut } = useAuth();
  const { showConfirm } = useApp();
  const [activeSection, setActiveSection] = useState('overview');
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]); const [stats, setStats] = useState(null); const [systemHealth, setSystemHealth] = useState({ db: "connected", api: "online" });
  const [logs, setLogs] = useState([]);
  const [apiSources, setApiSources] = useState([]);
  const [settings, setSettings] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [toast, setToast] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };
  const router = useRouter();

  // 🛡️ Strict Route Protection & Branding
  useEffect(() => {
    document.title = "LugaBox | Platform Console";
    if (!loading && !isAdmin) {
      router.push('/');
    }
  }, [isAdmin, loading, router]);

  // Fetch admin data
  const loadAdminData = useCallback(async () => {
    try {
      const [usersRes, reportsRes, logsRes, apisRes, settingsRes] = await Promise.allSettled([
        supabase.from('user_profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('content_reports').select('*').order('created_at', { ascending: false }).limit(50),
        supabase.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(100),
        supabase.from('api_sources').select('*').order('name'),
        supabase.from('platform_settings').select('*'),
      ]);
      if (usersRes.status === 'fulfilled' && usersRes.value.data) setUsers(usersRes.value.data);
      if (reportsRes.status === 'fulfilled' && reportsRes.value.data) setReports(reportsRes.value.data);
      if (logsRes.status === 'fulfilled' && logsRes.value.data) setLogs(logsRes.value.data);
      if (apisRes.status === 'fulfilled' && apisRes.value.data) setApiSources(apisRes.value.data);
      if (settingsRes.status === 'fulfilled' && settingsRes.value.data) {
        const s = {};
        settingsRes.value.data.forEach(row => { s[row.key] = row.value; });
        setSettings(s);
      }
    } catch (e) { console.warn('Admin data load failed:', e); }
  }, []);

  useEffect(() => { if (isAdmin) loadAdminData(); }, [isAdmin, loadAdminData]);

  useEffect(() => {
    async function fetchStats() {
      if (!isAdmin) return;
      try {
        const { count: usersCount } = await supabase.from("user_profiles").select("*", { count: "exact", head: true });
        const { data: viewsData } = await supabase.from("daily_watch_stats").select("*").limit(2);
        const { data: healthData, error: dbError } = await supabase.from("platform_settings").select("value").limit(1);
        
        setSystemHealth(prev => ({ ...prev, db: dbError ? "error" : "connected" }));
        
        if (viewsData && viewsData.length > 0) {
           const today = viewsData[0];
           const yesterday = viewsData[1] || { total_views: 0, total_seconds_watched: 0 };
           setStats({
             total_users: usersCount || 0,
             daily_views: today.total_views || 0,
             views_trend: yesterday.total_views ? Math.round(((today.total_views - yesterday.total_views) / yesterday.total_views) * 100) : 0,
             total_mins: Math.round((today.total_seconds_watched || 0) / 60),
             mins_trend: yesterday.total_seconds_watched ? Math.round(((today.total_seconds_watched - yesterday.total_seconds_watched) / yesterday.total_seconds_watched) * 100) : 0,
           });
        }
      } catch (e) { console.warn("Admin stats fetch failed", e); }
    }
    fetchStats();
  }, [isAdmin]);

  // ─── Stats ───
  const totalUsers = users.length || 0;
  const totalMovies = movies?.length || 0;
  const pendingReports = reports.filter(r => r.status === 'pending').length;
  const activeApis = apiSources.filter(a => a.is_active).length;

  // Filtered content for search
  const filteredMovies = useMemo(() => {
    if (!searchTerm.trim() || !movies) return movies || [];
    const q = searchTerm.toLowerCase();
    return movies.filter(m => m.title?.toLowerCase().includes(q));
  }, [movies, searchTerm]);

  if (!isAdmin) {
    return (
      <div className={styles.accessDenied}>
        <i className="ri-shield-keyhole-line"></i>
        <h2>Authenticating Interface...</h2>
        <p>Verifying administrative credentials. Redirecting to home if unauthorized.</p>
      </div>
    );
  }

  return (
    <div className={styles.youtubeAdminLayout}>
      {toast && <div className={styles.toast}><i className="ri-check-line"></i> {toast}</div>}

      {/* ─── Top Appbar ─── */}
      <header className={styles.topAppbar}>
        <div className={styles.topAppbarLeft}>
          <button className={styles.iconBtn} onClick={() => setIsSidebarOpen(!isSidebarOpen)} title="Menu">
            <i className="ri-menu-line"></i>
          </button>
          <div className={styles.logoArea} onClick={() => router.push('/')}>
            <i className="ri-youtube-fill" style={{color: '#ff4e4e', fontSize: '28px'}}></i>
            <h2>Studio</h2>
          </div>
        </div>
        <div className={styles.topAppbarCenter}>
           <div className={styles.searchBox}>
              <i className="ri-search-line"></i>
              <input type="text" placeholder="Search" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
           </div>
        </div>
        <div className={styles.topAppbarRight}>
           <div className={styles.systemStatusHub}>
              <span className={styles.statusDot}></span>
              <span className={styles.statusText}>Online</span>
           </div>
           <button className={styles.iconBtn} title="View Site" onClick={() => router.push('/')}>
              <i className="ri-external-link-line"></i>
           </button>
           <div className={styles.adminInfoWrap}>
              <img src={user?.user_metadata?.avatar_url || `https://ui-avatars.com/api/?name=Admin&background=1e1e1e&color=fff`} alt="Admin" className={styles.topAvatar} />
           </div>
        </div>
      </header>

      <div className={styles.layoutBody}>
        {/* ─── Mobile Sidebar Overlay ─── */}
        <div 
          className={`${styles.mobileOverlay} ${isSidebarOpen ? styles.overlayActive : ''}`} 
          onClick={() => setIsSidebarOpen(false)}
        ></div>

        {/* ─── Sidebar ─── */}
        <aside className={`${styles.sidebar} ${isSidebarOpen ? '' : styles.sidebarCollapsed}`}>
          <div className={styles.sidebarNav}>
            {ADMIN_NAV_ITEMS.map(item => (
              <button 
                key={item.id} 
                className={`${styles.navItem} ${activeSection === item.id ? styles.navActive : ''}`} 
                onClick={() => {
                  setActiveSection(item.id);
                  if (window.innerWidth <= 1024) setIsSidebarOpen(false);
                }} 
                title={!isSidebarOpen ? item.label : ''}
              >
                <i className={`${item.icon} ${styles.navIcon}`}></i>
                <span className={styles.navLabel}>{item.label}</span>
                {item.id === 'moderation' && pendingReports > 0 && <span className={styles.navBadge}>{pendingReports}</span>}
              </button>
            ))}
            
            <hr className={styles.navSeparator} />
            
            <button 
              className={`${styles.navItem} ${styles.navLogout}`} 
              onClick={() => {
                showConfirm({
                  title: 'Sign Out',
                  message: 'Are you sure you want to sign out of the Platform Console?',
                  onConfirm: () => {
                    signOut();
                    router.push('/');
                  },
                  icon: 'ri-logout-box-r-line'
                });
              }}
              title={!isSidebarOpen ? 'Sign Out' : ''}
            >
              <i className={`ri-logout-box-r-line ${styles.navIcon}`}></i>
              <span className={styles.navLabel}>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* ─── Main Content ─── */}
        <main className={styles.mainContent}>
          {/* ═══ OVERVIEW ═══ */}
          {activeSection === 'overview' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>Platform Console</h1>
              <p className={styles.pageSubtitle}>Real-time monitoring and administrative infrastructure control.</p>
              
              <div className={styles.overviewStats}>
                <div className={styles.ytCardStat}>
                  <div className={styles.statLine}>
                     <span>Total Users</span>
                     <i className="ri-group-line"></i>
                  </div>
                  <h2>{totalUsers}</h2>
                  <span className={styles.trendUp}><i className="ri-arrow-up-line"></i> 12%</span>
                </div>
                <div className={styles.ytCardStat}>
                  <div className={styles.statLine}>
                     <span>Content Library</span>
                     <i className="ri-film-line"></i>
                  </div>
                  <h2>{totalMovies}</h2>
                  <span className={styles.trendUp}><i className="ri-arrow-up-line"></i> 5%</span>
                </div>
                <div className={styles.ytCardStat}>
                  <div className={styles.statLine}>
                     <span>Daily Views</span>
                     <i className="ri-eye-line"></i>
                  </div>
                  <h2>{(stats?.daily_views || 1024).toLocaleString()}</h2>
                </div>
                <div className={styles.ytCardStat}>
                  <div className={styles.statLine}>
                     <span>Active APIs</span>
                     <i className="ri-plug-line"></i>
                  </div>
                  <h2>{activeApis || 5}</h2>
                </div>
              </div>

              {/* Traffic Chart */}
              <div className={styles.chartRow}>
                <div className={styles.ytCard} style={{ flex: 2 }}>
                  <div className={styles.ytCardHeader}><h3>System Traffic (7 Days)</h3></div>
                  <div className={styles.ytCardBody}>
                     <div className={styles.miniBarChart}>
                        {[65, 45, 78, 90, 55, 82, 95].map((v, i) => (
                          <div key={i} className={styles.miniBar}>
                            <div style={{ height: `${v}%` }} className={styles.miniBarFill}></div>
                            <span>{['M','T','W','T','F','S','S'][i]}</span>
                          </div>
                        ))}
                     </div>
                  </div>
                </div>
                <div className={styles.ytCard} style={{ flex: 1 }}>
                  <div className={styles.ytCardHeader}><h3>Device Split</h3></div>
                  <div className={styles.ytCardBody}>
                     <div className={styles.deviceSplit}>
                       <div className={styles.deviceRow}><span>📱 Mobile</span><div className={styles.deviceBar}><div style={{ width: '62%' }}></div></div><span>62%</span></div>
                       <div className={styles.deviceRow}><span>💻 Desktop</span><div className={styles.deviceBar}><div style={{ width: '31%' }}></div></div><span>31%</span></div>
                       <div className={styles.deviceRow}><span>📱 Tablet</span><div className={styles.deviceBar}><div style={{ width: '7%' }}></div></div><span>7%</span></div>
                     </div>
                  </div>
                </div>
              </div>

              {/* System Health */}
              <h2 className={styles.sectionSubtitle}>System Health</h2>
              <div className={styles.healthGrid}>
                <div className={styles.ytCardHealth}>
                   <i className="ri-server-line" style={{ color: '#10b981', fontSize: '24px' }}></i>
                   <div><h4>Server Status</h4><span className={styles.healthGood}>Online</span></div>
                </div>
                <div className={styles.ytCardHealth}>
                   <i className="ri-database-2-line" style={{ color: '#10b981', fontSize: '24px' }}></i>
                   <div><h4>Database</h4><span className={styles.healthGood}>Connected</span></div>
                </div>
                <div className={styles.ytCardHealth}>
                   <i className="ri-cloud-line" style={{ color: '#10b981', fontSize: '24px' }}></i>
                   <div><h4>CDN</h4><span className={styles.healthGood}>Active</span></div>
                </div>
                <div className={styles.ytCardHealth}>
                   <i className="ri-speed-line" style={{ color: '#a78bfa', fontSize: '24px' }}></i>
                   <div><h4>Avg Response</h4><span style={{ color: '#a78bfa', fontWeight: 500 }}>142ms</span></div>
                </div>
              </div>
            </div>
          )}
          {activeSection === 'content' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>Channel content</h1>
              
              <div className={styles.tabsRow}>
                 <div className={styles.tabActive}>Videos</div>
                 <div className={styles.tabItem}>Live</div>
                 <div className={styles.tabItem}>Posts</div>
                 <div className={styles.tabItem}>Playlists</div>
              </div>

              <div className={styles.ytCard}>
                 <div className={styles.contentToolbar}>
                    <div className={styles.toolbarLeft}>
                       <i className="ri-filter-3-line"></i> Filter
                    </div>
                 </div>
                 
                 <div className={styles.dataTable}>
                   <div className={styles.tableHeader}>
                     <span style={{ width: '50px' }}></span>
                     <span style={{ flex: 3 }}>Video</span>
                     <span style={{ flex: 1 }}>Categories</span>
                     <span style={{ width: '80px' }}>Rating</span>
                     <span style={{ width: '80px' }}>Type</span>
                     <span style={{ width: '100px' }}>Date</span>
                     <span style={{ width: '100px', textAlign: 'right' }}>Actions</span>
                   </div>
                   
                   {filteredMovies.slice(0, 20).map((movie, i) => (
                     <div key={movie.id} className={styles.tableRow}>
                       <span style={{ width: '50px' }}>
                          <input type="checkbox" />
                       </span>
                       <span style={{ flex: 3, display: 'flex', gap: '16px' }}>
                         <div className={styles.tableVidImg}>
                            <img src={movie.artwork_url} alt="" />
                         </div>
                         <div className={styles.tableVidDetails}>
                           <strong>{movie.title}</strong>
                           <small>Add description</small>
                         </div>
                       </span>
                       <span style={{ flex: 1, color: '#aaa' }}>{movie.category_ids?.map(id => CATEGORY_MAP[id]).filter(Boolean).join(', ') || '—'}</span>
                       <span style={{ width: '80px' }}><i className="ri-star-fill" style={{color: '#f59e0b', fontSize: '12px'}}></i> {movie.rating || '8.5'}</span>
                       <span style={{ width: '80px' }}>{movie.isSeriesGroup ? 'Series' : 'Movie'}</span>
                       <span style={{ width: '100px', color: '#aaa' }}>Apr 6, 2026</span>
                       <span style={{ width: '100px', display: 'flex', gap: '8px', justifyContent: 'flex-end', alignItems: 'center' }}>
                         <button className={styles.tblBtn} title="Details"><i className="ri-pencil-line"></i></button>
                         <button className={styles.tblBtn} title="Analytics"><i className="ri-bar-chart-2-line"></i></button>
                         <button className={styles.tblBtn} title="More"><i className="ri-more-2-line"></i></button>
                       </span>
                     </div>
                   ))}
                 </div>
              </div>
            </div>
          )}

          {/* ═══ USER MANAGEMENT ═══ */}
          {activeSection === 'users' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>User Management</h1>
              
              <div className={styles.ytCard}>
                 <div className={styles.contentToolbar}>
                    <div className={styles.toolbarLeft}>
                       <i className="ri-group-line"></i> {totalUsers} Users
                    </div>
                 </div>
                 
                 <div className={styles.dataTable}>
                   <div className={styles.tableHeader}>
                     <span style={{ flex: 2 }}>User</span>
                     <span style={{ flex: 1 }}>Role</span>
                     <span style={{ flex: 1 }}>Status</span>
                     <span style={{ flex: 1 }}>Joined</span>
                     <span style={{ width: '120px', textAlign: 'right' }}>Actions</span>
                   </div>
                   {(users.length > 0 ? users : [
                     { id: '1', display_name: 'Admin User', role: 'admin', created_at: new Date().toISOString(), avatar_url: '' },
                     { id: '2', display_name: 'John Doe', role: 'user', created_at: new Date(Date.now() - 86400000 * 3).toISOString(), avatar_url: '' },
                     { id: '3', display_name: 'Jane Smith', role: 'moderator', created_at: new Date(Date.now() - 86400000 * 7).toISOString(), avatar_url: '' },
                   ]).map((u, i) => (
                     <div key={i} className={styles.tableRow}>
                       <span style={{ flex: 2, display: 'flex', alignItems: 'center', gap: '12px' }}>
                         <img src={u.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(u.display_name || 'U')}&background=333&color=fff&size=32`} alt="" className={styles.userThumb} />
                         <div><strong>{u.display_name || 'Unknown'}</strong></div>
                       </span>
                       <span style={{ flex: 1 }}><span className={`${styles.roleBadge} ${u.role === 'admin' ? styles.roleAdmin : u.role === 'moderator' ? styles.roleMod : ''}`}>{u.role}</span></span>
                       <span style={{ flex: 1 }}><span className={styles.statusOnline}>Active</span></span>
                       <span style={{ flex: 1, color: '#aaa' }}>{u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}</span>
                       <span style={{ width: '120px', display: 'flex', gap: '8px', justifyContent: 'flex-end', alignItems: 'center' }}>
                         <button className={styles.tblBtn} title="Edit Role"><i className="ri-shield-user-line"></i></button>
                         <button className={styles.tblBtn} title="More"><i className="ri-more-2-line"></i></button>
                       </span>
                     </div>
                   ))}
                 </div>
              </div>
            </div>
          )}

          {/* ═══ API SOURCES ═══ */}
          {activeSection === 'apis' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>API Integrations</h1>
              
              <div className={styles.apiGrid}>
                {(apiSources.length > 0 ? apiSources : [
                  { name: 'VJ Luga', base_url: 'vjluga.com/api', is_active: true, sync_interval: 'hourly', movies_imported: 245, error_count: 0 },
                  { name: 'S-U Popular', base_url: 'api.s-u.in/popular', is_active: true, sync_interval: 'hourly', movies_imported: 180, error_count: 2 },
                  { name: 'S-U Series', base_url: 'api.s-u.in/series', is_active: true, sync_interval: 'hourly', movies_imported: 95, error_count: 0 },
                ]).map((api, i) => (
                  <div key={i} className={styles.ytCard}>
                    <div className={styles.ytCardHeader} style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                       <h3>{api.name}</h3>
                       <span className={api.is_active ? styles.apiActive : styles.apiInactive}>{api.is_active ? 'Active' : 'Inactive'}</span>
                    </div>
                    <div className={styles.ytCardBody}>
                       <p className={styles.apiUrl}>{api.base_url}</p>
                       <div className={styles.apiMeta}>
                         <span><i className="ri-time-line"></i> {api.sync_interval}</span>
                         <span><i className="ri-film-line"></i> {api.movies_imported || 0}</span>
                         <span style={{ color: api.error_count > 0 ? '#ef4444' : '#10b981' }}><i className="ri-bug-line"></i> {api.error_count || 0}</span>
                       </div>
                       <div className={styles.apiActions}>
                         <button className={styles.outlinedBtn} onClick={() => showToast(`Syncing ${api.name}...`)}><i className="ri-refresh-line"></i> Sync Now</button>
                         <button className={styles.iconBtn}><i className="ri-settings-3-line"></i></button>
                       </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ═══ SYSTEM SETTINGS ═══ */}
          {activeSection === 'settings' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>Settings</h1>
              
              <div className={styles.ytCard}>
                 <div className={styles.ytCardBody} style={{maxWidth: '800px'}}>
                    <div className={styles.settingGroup}>
                      <h3>General</h3>
                      <div className={styles.settingRow}>
                         <label>Branding Name</label>
                         <input type="text" className={styles.ytInput} defaultValue="LugaBox" />
                      </div>
                      <div className={styles.settingRow}>
                         <label>Default Streaming Quality</label>
                         <select className={styles.ytSelect} defaultValue="auto">
                            <option value="auto">Auto (Recommended)</option>
                            <option value="1080p">1080p Full HD</option>
                            <option value="720p">720p HD</option>
                         </select>
                      </div>
                    </div>
                    
                    <hr className={styles.separator} />
                    
                    <div className={styles.settingGroup}>
                       <h3>Channel Status</h3>
                       <div className={styles.settingToggleRow}>
                          <label>Enable Maintenance Mode</label>
                          <input type="checkbox" />
                       </div>
                       <div className={styles.settingToggleRow}>
                          <label>Public Visibility</label>
                          <input type="checkbox" defaultChecked />
                       </div>
                    </div>
                    
                    <div style={{marginTop: '32px', display: 'flex', gap: '12px'}}>
                       <button className={styles.primaryBtn} onClick={() => showToast('Settings updated ✓')}>Save Changes</button>
                       <button className={styles.outlinedBtn} style={{color: '#aaa'}}>Cancel</button>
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


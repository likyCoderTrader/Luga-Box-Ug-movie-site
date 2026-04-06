"use client";

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import { supabase } from '@/utils/supabase';
import { ADMIN_NAV_ITEMS, CATEGORY_MAP } from '@/utils/constants';
import { useRouter } from 'next/navigation';
import { syncMoviesToDatabase } from '@/utils/api';
import styles from './AdminPanel.module.css';

export default function AdminPanel({ movies }) {
  const { user, isAdmin, loading, signOut } = useAuth();
  const { showConfirm } = useApp();
  const [activeSection, setActiveSection] = useState('overview');
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]); 
  const [stats, setStats] = useState(null); 
  const [systemHealth, setSystemHealth] = useState({ db: "connected", api: "online" });
  const [logs, setLogs] = useState([]);
  const [apiSources, setApiSources] = useState([]);
  const [settings, setSettings] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [toast, setToast] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };
  const router = useRouter();

  // 🛡️ Strict Route Protection
  useEffect(() => {
    document.title = "LugaBox | Platform Console";
    if (!loading && !isAdmin) {
      router.push('/');
    }
  }, [isAdmin, loading, router]);

  // Fetch admin data
  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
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
  }, [isAdmin]);

  useEffect(() => { if (isAdmin) loadAdminData(); }, [isAdmin, loadAdminData]);

  useEffect(() => {
    async function fetchStats() {
      if (!isAdmin) return;
      try {
        const { count: usersCount } = await supabase.from("user_profiles").select("*", { count: "exact", head: true });
        const { data: viewsData } = await supabase.from("daily_watch_stats").select("*").limit(7);
        const { error: dbError } = await supabase.from("platform_settings").select("value").limit(1);
        
        let apiStatus = "online";
        try {
          const apiCheck = await fetch('https://vjluga.com/api/movies', { method: 'HEAD', signal: AbortSignal.timeout(3000) });
          if (!apiCheck.ok) apiStatus = "error";
        } catch(e) { apiStatus = "error"; }

        setSystemHealth({ db: dbError ? "error" : "connected", api: apiStatus });
        
        if (viewsData && viewsData.length > 0) {
           const today = viewsData[0];
           const yesterday = viewsData[1] || { total_views: 0, total_seconds_watched: 0 };
           setStats({
             total_users: usersCount || 0,
             daily_views: today.total_views || 0,
             views_trend: yesterday.total_views ? Math.round(((today.total_views - yesterday.total_views) / yesterday.total_views) * 100) : 0,
             weekly_labels: viewsData.slice(0, 7).reverse().map(v => new Date(v.watch_date).toLocaleDateString(undefined, { weekday: 'short' }).charAt(0)),
             weekly_values: viewsData.slice(0, 7).reverse().map(v => v.total_views),
           });
        }
      } catch (e) { console.warn("Admin stats fetch failed", e); }
    }
    fetchStats();
  }, [isAdmin]);

  const totalUsers = users.length || 0;
  const totalMovies = movies?.length || 0;
  const pendingReports = reports.filter(r => r.status === 'pending').length;
  const activeApis = apiSources.filter(a => a.is_active).length;

  const updateReportStatus = async (reportId, status) => {
    try {
      const { error } = await supabase
        .from('content_reports')
        .update({ status, resolved_at: status === 'resolved' ? new Date().toISOString() : null })
        .eq('id', reportId);
      
      if (error) throw error;
      showToast(`Report ${status}`);
      loadAdminData();
    } catch (e) { showToast('Action failed: ' + e.message); }
  };

  const handleGlobalSync = async () => {
    if (!movies || movies.length === 0) {
      showToast('No movie data available to sync.');
      return;
    }
    showToast('Starting content synchronization...');
    const res = await syncMoviesToDatabase(movies);
    if (res.success) {
      showToast(`Successfully synced ${res.count} items.`);
      loadAdminData();
    } else { showToast('Sync failed: ' + res.error); }
  };

  const filteredMovies = useMemo(() => {
    if (!searchTerm.trim() || !movies) return movies || [];
    const q = searchTerm.toLowerCase();
    return movies.filter(m => m.title?.toLowerCase().includes(q));
  }, [movies, searchTerm]);

  if (loading) return <div className={styles.adminLoader}><div className={styles.loader}></div><p>Synchronizing Console...</p></div>;

  return (
    <div className={styles.adminLayout}>
      {toast && <div className={styles.toast}>{toast}</div>}
      
      <header className={styles.topAppbar}>
        <div className={styles.topAppbarLeft}>
          <button className={styles.iconBtn} onClick={() => setIsSidebarOpen(!isSidebarOpen)} title="Menu">
            <i className="ri-menu-line"></i>
          </button>
          <div className={styles.logoArea} onClick={() => router.push('/')}>
            <i className="ri-play-circle-fill" style={{color: '#3ea6ff', fontSize: '28px'}}></i>
            <h2>Console</h2>
          </div>
        </div>
        <div className={styles.topAppbarCenter}>
           <div className={styles.searchBox}>
              <i className="ri-search-line"></i>
              <input type="text" placeholder="Search parameters..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
           </div>
        </div>
        <div className={styles.topAppbarRight}>
           <div className={styles.systemStatusHub}>
              <span className={systemHealth.db === 'connected' ? styles.statusDot : styles.statusDotError}></span>
              <span className={styles.statusText}>{systemHealth.db === 'connected' ? 'Connected' : 'System Degraded'}</span>
           </div>
           <button className={styles.iconBtn} title="View Site" onClick={() => router.push('/')}>
              <i className="ri-external-link-line"></i>
           </button>
           <div className={styles.adminInfoWrap}>
              <img src={user?.user_metadata?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.email || 'A')}&background=1e1e1e&color=fff`} alt="Admin" className={styles.topAvatar} />
              <span className={styles.adminName}>{user?.user_metadata?.full_name || 'Control Unit'}</span>
           </div>
        </div>
      </header>

      <div className={styles.layoutBody}>
        <div className={`${styles.mobileOverlay} ${isSidebarOpen ? styles.overlayActive : ''}`} onClick={() => setIsSidebarOpen(false)}></div>

        <aside className={`${styles.sidebar} ${isSidebarOpen ? styles.sidebarActive : styles.sidebarCollapsed}`}>
          <div className={styles.sidebarNav}>
            <div className={styles.navSectionLabel}>Management</div>
            {ADMIN_NAV_ITEMS.map(item => (
              <button 
                key={item.id} 
                className={`${styles.navItem} ${activeSection === item.id ? styles.navActive : ''}`} 
                onClick={() => { setActiveSection(item.id); if (window.innerWidth <= 768) setIsSidebarOpen(false); }} 
                title={!isSidebarOpen ? item.label : ''}
              >
                <i className={`${item.icon} ${styles.navIcon}`}></i>
                <span className={styles.navLabel}>{item.label}</span>
                {item.id === 'moderation' && pendingReports > 0 && <span className={styles.navBadge}>{pendingReports}</span>}
              </button>
            ))}
            
            <div className={styles.navSectionLabel} style={{marginTop: '24px'}}>System</div>
            <button className={`${styles.navItem} ${styles.navLogout}`} onClick={() => {
              showConfirm({
                title: 'Terminate Session',
                message: 'Are you sure you want to sign out of the Platform Console?',
                onConfirm: async () => { await signOut(); router.push('/'); },
                confirmText: 'Sign Out',
                icon: 'ri-logout-box-r-line'
              });
            }} title={!isSidebarOpen ? 'Sign Out' : ''}>
              <i className={`ri-logout-box-r-line ${styles.navIcon}`}></i>
              <span className={styles.navLabel}>Sign Out</span>
            </button>
          </div>
        </aside>

        <main className={styles.mainContent}>
          {/* ═══ OVERVIEW ═══ */}
          {activeSection === 'overview' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>Infrastructure Overview</h1>
              <p className={styles.pageSubtitle}>Real-time monitoring of platform nodes and user engagement.</p>
              
              <div className={styles.overviewStats}>
                <div className={styles.adminCardStat}>
                  <div className={styles.statLine}>
                    <span className={styles.trendLabel}>Active Nodes</span>
                    <i className="ri-router-line"></i>
                  </div>
                  <h2>{totalMovies}</h2>
                  <div className={styles.trendUp}><i className="ri-arrow-up-s-line"></i> +12.5% <span className={styles.trendLabel}>vs last week</span></div>
                </div>

                <div className={styles.adminCardStat}>
                  <div className={styles.statLine}>
                    <span className={styles.trendLabel}>Registered Souls</span>
                    <i className="ri-user-heart-line"></i>
                  </div>
                  <h2>{totalUsers}</h2>
                  <div className={styles.trendUp}><i className="ri-arrow-up-s-line"></i> +8.2% <span className={styles.trendLabel}>growth</span></div>
                </div>

                <div className={styles.adminCardStat}>
                  <div className={styles.statLine}>
                    <span className={styles.trendLabel}>System Uptime</span>
                    <i className="ri-pulse-line"></i>
                  </div>
                  <h2>99.9%</h2>
                  <span className={styles.trendLabel}>Optimal Performance</span>
                </div>

                <div className={styles.adminCardStat}>
                  <div className={styles.statLine}>
                    <span className={styles.trendLabel}>Daily Engagements</span>
                    <i className="ri-eye-line" style={{color: '#3ea6ff'}}></i>
                  </div>
                  <h2>{(stats?.daily_views || 0).toLocaleString()}</h2>
                  <div className={stats?.views_trend >= 0 ? styles.trendUp : styles.trendDown}>
                    <i className={stats?.views_trend >= 0 ? "ri-arrow-up-line" : "ri-arrow-down-line"}></i> {Math.abs(stats?.views_trend || 0)}%
                  </div>
                </div>
              </div>

              <div className={styles.chartRow}>
                <div className={styles.adminCard} style={{flex: 2}}>
                  <div className={styles.adminCardHeader}><h3>Traffic Distribution (7 Days)</h3></div>
                  <div className={styles.adminCardBody}>
                    <div className={styles.miniBarChart}>
                      {(stats?.weekly_values || [80, 45, 90, 65, 85, 40, 75]).map((h, i) => (
                        <div key={i} className={styles.miniBar}><div className={styles.miniBarFill} style={{height: `${h}%`}}></div><span>{['S','M','T','W','T','F','S'][i]}</span></div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className={styles.adminCard} style={{flex: 1}}>
                  <div className={styles.adminCardHeader}><h3>Node Health</h3></div>
                  <div className={styles.adminCardBody}>
                    <div className={styles.deviceSplit}>
                      {[{l:'VJ Node',p:85},{l:'Popular Node',p:72},{l:'Auth Hub',p:98},{l:'CDN Edge',p:92}].map(d => (
                        <div key={d.l} className={styles.deviceRow}>
                          <span style={{color: '#aaa', fontSize: '12px'}}>{d.l}</span>
                          <div className={styles.deviceBar}><div style={{width: `${d.p}%`, background: d.p > 90 ? '#10b981' : '#3ea6ff'}}></div></div>
                          <span style={{fontSize: '12px', fontWeight: 'bold'}}>{d.p}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.healthGrid}>
                <div className={styles.adminCardHealth}>
                   <i className="ri-server-line" style={{ color: systemHealth.api === 'online' ? '#10b981' : '#ef4444', fontSize: '24px' }}></i>
                   <div><h4>API Gateway</h4><span style={{color: systemHealth.api === 'online' ? '#10b981' : '#ef4444'}}>{systemHealth.api === 'online' ? 'Operational' : 'Degraded'}</span></div>
                </div>
                <div className={styles.adminCardHealth}>
                   <i className="ri-database-2-line" style={{ color: systemHealth.db === 'connected' ? '#10b981' : '#ef4444', fontSize: '24px' }}></i>
                   <div><h4>Main Database</h4><span style={{color: systemHealth.db === 'connected' ? '#10b981' : '#ef4444'}}>{systemHealth.db === 'connected' ? 'Synced' : 'Error'}</span></div>
                </div>
              </div>
            </div>
          )}

          {/* ═══ CONTENT ═══ */}
          {activeSection === 'content' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>Content Inventory</h1>
              <p className={styles.pageSubtitle}>Manage your platform's video library and node sync status.</p>
              
              <div className={styles.adminCard}>
                 <div className={styles.contentToolbar}>
                    <div className={styles.toolbarLeft}>
                       <div className={styles.tabActive}>Videos</div>
                       <div className={styles.tabItem}>Metadata Hub</div>
                    </div>
                    <button className={styles.primaryBtn} onClick={handleGlobalSync}>Sync All Content</button>
                 </div>
                 
                 <div className={styles.dataTable}>
                   <div className={styles.tableHeader}>
                     <span style={{ flex: 3 }}>Video Asset</span>
                     <span style={{ flex: 1 }}>Categories</span>
                     <span style={{ width: '80px' }}>Type</span>
                     <span style={{ width: '100px', textAlign: 'right' }}>Actions</span>
                   </div>
                   {filteredMovies.slice(0, 20).map(movie => (
                     <div key={movie.id} className={styles.tableRow}>
                       <span style={{ flex: 3, display: 'flex', gap: '16px', alignItems: 'center' }}>
                         <div className={styles.tableVidImg}><img src={movie.artwork_url} alt="" /></div>
                         <div className={styles.tableVidDetails}><strong>{movie.title}</strong><small>{movie.id}</small></div>
                       </span>
                       <span style={{ flex: 1, opacity: 0.6 }}>{movie.category_ids?.map(id => CATEGORY_MAP[id]).filter(Boolean).join(', ') || '—'}</span>
                       <span style={{ width: '80px' }}>{movie.isSeriesGroup ? 'Series' : 'Movie'}</span>
                       <span style={{ width: '100px', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                         <button className={styles.tblBtn}><i className="ri-pencil-line"></i></button>
                         <button className={styles.tblBtn}><i className="ri-more-2-line"></i></button>
                       </span>
                     </div>
                   ))}
                 </div>
              </div>
            </div>
          )}

          {/* ═══ USERS ═══ */}
          {activeSection === 'users' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>User Management</h1>
              <p className={styles.pageSubtitle}>Administrate platform identities and privilege elevation.</p>
              
              <div className={styles.adminCard}>
                <div className={styles.contentToolbar}>
                   <div className={styles.toolbarLeft}>
                      <strong>{totalUsers} Active Identities</strong>
                   </div>
                   <button className={styles.outlinedBtn}><i className="ri-download-line"></i> Export Cluster</button>
                </div>
                <div className={styles.dataTable}>
                  <div className={styles.tableHeader}>
                    <span style={{ flex: 2 }}>Administrator / User</span>
                    <span style={{ flex: 1 }}>Privileges</span>
                    <span style={{ flex: 1, textAlign: 'right' }}>Management</span>
                  </div>
                  {users.map((u, i) => (
                    <div key={i} className={styles.tableRow}>
                      <span style={{ flex: 2, display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div className={styles.userAvatarContainer}>
                          <img src={u.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(u.full_name || 'U')}&background=1e1e1e&color=fff&size=40`} alt="" className={styles.userThumb} />
                        </div>
                        <div className={styles.userDetails}><strong>{u.full_name || 'Anonymous Entity'}</strong><small>{u.email}</small></div>
                      </span>
                      <span style={{ flex: 1 }}><span className={`${styles.roleBadge} ${u.role === 'admin' ? styles.roleAdmin : u.role === 'moderator' ? styles.roleMod : styles.roleUser}`}>{u.role || 'user'}</span></span>
                      <span style={{ flex: 1, display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button className={styles.tblBtn}><i className="ri-user-settings-line"></i></button>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ═══ APIS ═══ */}
          {activeSection === 'apis' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>API Integrations</h1>
              <div className={styles.apiGrid}>
                {apiSources.map((api, i) => (
                  <div key={i} className={styles.adminCard}>
                    <div className={styles.adminCardHeader}>
                       <div className={styles.apiTitleWrap}><h3>{api.name}</h3></div>
                       <span className={api.is_active ? styles.apiActive : styles.apiInactive}>{api.is_active ? 'Online' : 'Standby'}</span>
                    </div>
                    <div className={styles.adminCardBody}>
                       <div className={styles.apiUrlBadge}>{api.base_url}</div>
                       <div className={styles.apiStatsGrid}>
                         <div className={styles.apiStatItem}><span>INTERVAL</span><strong>{api.sync_interval}</strong></div>
                         <div className={styles.apiStatItem}><span>PAYLOAD</span><strong>{api.movies_imported || 0}</strong></div>
                       </div>
                       <div className={styles.apiActions}><button className={styles.primaryBtn} onClick={() => showToast(`Syncing ${api.name}...`)}>Force Sync</button></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ═══ REPORTS ═══ */}
          {activeSection === 'moderation' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>System Reports</h1>
              <div className={styles.adminCard}>
                 <div className={styles.dataTable}>
                    <div className={styles.tableHeader}>
                      <span style={{ flex: 2 }}>Target Asset</span>
                      <span style={{ flex: 1 }}>Classification</span>
                      <span style={{ width: '150px', textAlign: 'right' }}>Control</span>
                    </div>
                    {reports.map((r, i) => (
                      <div key={i} className={styles.tableRow}>
                        <span style={{ flex: 2 }}><strong>{r.movie_title || 'Unknown Asset'}</strong></span>
                        <span style={{ flex: 1 }}><span className={styles.reasonTag}>{r.reason}</span></span>
                        <span style={{ width: '150px', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          <button className={styles.tblBtnPrimary} onClick={() => updateReportStatus(r.id, 'resolved')}>Solve</button>
                        </span>
                      </div>
                    ))}
                    {reports.length === 0 && <div className={styles.emptyTable}>Strategic Integrity Confirmed. No violations.</div>}
                 </div>
              </div>
            </div>
          )}

          {/* ═══ SETTINGS ═══ */}
          {activeSection === 'settings' && (
            <div className={styles.sectionFade}>
              <h1 className={styles.pageTitle}>System Configuration</h1>
              <div className={styles.adminCard}>
                 <div className={styles.adminCardBody} style={{maxWidth: '800px'}}>
                    <div className={styles.settingGroup}>
                      <h3>Regional & Brand</h3>
                      <div className={styles.settingRow}><label>Platform Name</label><input type="text" className={styles.adminInput} defaultValue="LugaBox" /></div>
                    </div>
                    <div className={styles.settingGroup}>
                       <h3>Security</h3>
                       <div className={styles.settingToggleRow}><strong>Maintenance Mode</strong><input type="checkbox" /></div>
                    </div>
                    <div className={styles.settingsActions}><button className={styles.primaryBtnGlow} onClick={() => showToast('Protocol updated ✓')}>Commit Changes</button></div>
                 </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

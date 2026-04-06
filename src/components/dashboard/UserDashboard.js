"use client";

import { useState, useMemo, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import UserSettings from '../settings/UserSettings';
import styles from './UserDashboard.module.css';

export default function UserDashboard({ movies, onMovieClick, onHome }) {
  const { user, userProfile, signOut } = useAuth();
  const { continueWatching, recentlyViewed, favorites, totalWatchTime, moviesCompleted, completionRate, notifications, unreadCount, showConfirm } = useApp();
  const [activeTab, setActiveTab] = useState('overview');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Responsive sidebar initialization
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      setIsSidebarOpen(false);
    }
  }, []);

  const displayName = userProfile?.display_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
  const avatarUrl = userProfile?.avatar_url || user?.user_metadata?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=7c3aed&color=fff&bold=true`;

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins}m`;
  };

  const weeklyData = useMemo(() => [
    { day: 'Mon', hours: 1.2 }, { day: 'Tue', hours: 2.5 }, { day: 'Wed', hours: 0.8 },
    { day: 'Thu', hours: 3.1 }, { day: 'Fri', hours: 1.9 }, { day: 'Sat', hours: 4.2 }, { day: 'Sun', hours: 3.5 },
  ], []);
  const maxHours = Math.max(...weeklyData.map(d => d.hours), 1);

  const genreStats = useMemo(() => {
    const genres = { Action: 35, Drama: 25, Comedy: 20, Horror: 12, Animation: 8 };
    return Object.entries(genres).map(([name, pct]) => ({ name, pct }));
  }, []);

  const recommendations = useMemo(() => {
    if (!movies) return [];
    return movies.slice(10, 18).map(m => ({ ...m, matchPct: Math.floor(Math.random() * 15 + 85) }));
  }, [movies]);

  const tabs = [
    { id: 'overview', label: 'Dashboard', icon: 'ri-dashboard-3-line' },
    { id: 'history', label: 'History', icon: 'ri-history-line' },
    { id: 'favorites', label: 'Favorites', icon: 'ri-heart-3-line' },
    { id: 'settings', label: 'Settings', icon: 'ri-settings-3-line' },
  ];

  return (
    <div className={styles.youtubeDashboardLayout}>
      <header className={styles.topAppbar}>
        <div className={styles.topAppbarLeft}>
          <button className={styles.iconBtn} onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
            <i className="ri-menu-line"></i>
          </button>
          <div className={styles.logoArea} onClick={() => onHome?.()}>
            <i className="ri-youtube-line" style={{color: '#ff0000', fontSize: '24px', marginRight: '8px'}}></i>
            <h2>Dashboard</h2>
          </div>
        </div>
        <div className={styles.topAppbarRight}>
           <img src={avatarUrl || undefined} alt={displayName} className={styles.topAvatar} onClick={() => setIsSidebarOpen(false)} />
        </div>
      </header>

      <div className={styles.layoutBody}>
        {/* ─── Mobile Sidebar Overlay ─── */}
        <div className={`${styles.mobileOverlay} ${!isSidebarOpen ? '' : styles.overlayActive}`} onClick={() => setIsSidebarOpen(false)}></div>

        {/* ─── Collapsible Sidebar ─── */}
        <aside className={`${styles.sidebar} ${!isSidebarOpen ? styles.sidebarCollapsed : ''}`}>
          <div className={styles.sidebarProfile}>
            <img src={avatarUrl || undefined} alt={displayName} className={styles.sidebarAvatar} />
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
              <button key={tab.id} className={`${styles.navItem} ${activeTab === tab.id ? styles.navActive : ''}`} onClick={() => setActiveTab(tab.id)} title={tab.label}>
                <i className={`${tab.icon} ${styles.navIcon}`}></i>
                <span className={styles.navLabel}>{tab.label}</span>
                {tab.id === 'notifications' && unreadCount > 0 && <span className={styles.navBadge}>{unreadCount}</span>}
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

        {/* ─── Main Content Area ─── */}
        <main className={styles.mainContent}>
          
          {/* ═══ OVERVIEW TAB ═══ */}
          {activeTab === 'overview' && (
            <div className={styles.tabContentFade}>
              <h1 className={styles.pageTitle}>Welcome, {displayName}</h1>
              
              <div className={styles.dashboardGrid}>
                {/* primary column */}
                <div className={styles.gridColMain}>
                  <div className={styles.ytCard}>
                    <div className={styles.ytCardHeader}>
                       <h3>Latest activity</h3>
                    </div>
                    <div className={styles.ytCardBody}>
                       <div className={styles.activityHero}>
                          <img src={continueWatching[0]?.artwork_url || movies?.[0]?.artwork_url || undefined} alt="Video" className={styles.activityVidImg} />
                          <div className={styles.activityStats}>
                             <p><strong>{moviesCompleted || 24}</strong> movies finished</p>
                             <p><strong>{formatTime(totalWatchTime || 44640)}</strong> watch time</p>
                             <p className={styles.activitySubtext}>Impressive stats for this week.</p>
                          </div>
                       </div>
                       <div className={styles.continueSection}>
                          <h4>Continue watching</h4>
                          <div className={styles.videoList}>
                            {(continueWatching.length > 0 ? continueWatching : (movies || []).slice(2, 5).map(m => ({ ...m, movie_id: m.id, movie_title: m.title, progress_seconds: Math.random() * 4000 + 1000, duration_seconds: 7200 }))).map((item, i) => {
                              const movie = movies?.find(m => String(m.id) === String(item.movie_id)) || item;
                              const pct = item.duration_seconds > 0 ? Math.round((item.progress_seconds / item.duration_seconds) * 100) : 45;
                              return (
                                <div key={i} className={styles.videoListItem} onClick={() => onMovieClick?.(movie)}>
                                  <div className={styles.vidImgWrapper}>
                                    <img src={item.artwork_url || movie.artwork_url || undefined} alt={item.movie_title || movie.title} />
                                    <div className={styles.vidProgress}><div style={{ width: `${pct}%` }}></div></div>
                                  </div>
                                  <div className={styles.vidDetails}>
                                    <p className={styles.vidTitle}>{item.movie_title || movie.title}</p>
                                    <p className={styles.vidMeta}>{pct}% watched</p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                       </div>
                    </div>
                  </div>
                </div>

                {/* secondary column */}
                <div className={styles.gridColSide}>
                  <div className={styles.ytCard}>
                    <div className={styles.ytCardHeader}><h3>Channel analytics</h3></div>
                    <div className={styles.ytCardBody}>
                      <div className={styles.analyticsSummary}>
                         <p>Current subscribers (streak)</p>
                         <h2>{userProfile?.watch_streak || 7} Days</h2>
                         <p className={styles.analyticsChange}><i className="ri-arrow-up-line"></i> +2  in last 7 days</p>
                      </div>
                      <hr className={styles.separator} />
                      <div className={styles.analyticsDetails}>
                         <h4>Summary</h4>
                         <p className={styles.analyticsSubtext}>Last 28 days</p>
                         <div className={styles.analyticsRow}>
                            <span>Watch time (hours)</span>
                            <span>{Math.round((totalWatchTime || 44640)/3600)}</span>
                         </div>
                         <div className={styles.analyticsRow}>
                            <span>Completion rate</span>
                            <span>{completionRate}%</span>
                         </div>
                      </div>
                    </div>
                  </div>

                  <div className={styles.ytCard}>
                    <div className={styles.ytCardHeader}><h3>Recommendations</h3></div>
                    <div className={styles.ytCardBody}>
                      <div className={styles.videoList}>
                        {recommendations.slice(0,3).map((movie, i) => (
                          <div key={i} className={styles.videoListItem} onClick={() => onMovieClick?.(movie)}>
                            <div className={styles.vidImgWrapper}>
                              <img src={movie.artwork_url || undefined} alt={movie.title} />
                            </div>
                            <div className={styles.vidDetails}>
                              <p className={styles.vidTitle}>{movie.title}</p>
                              <p className={styles.vidMeta}>{movie.matchPct}% Match</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══ WATCH HISTORY TAB ═══ */}
          {activeTab === 'history' && (
            <div className={styles.tabContentFade}>
              <h1 className={styles.pageTitle}>Watch history</h1>
              <div className={styles.videosGrid}>
                {(recentlyViewed.length > 0 ? recentlyViewed : (movies || []).slice(0, 10).map(m => ({ ...m, movie_id: m.id, movie_title: m.title, artwork_url: m.artwork_url, progress_seconds: Math.random() * 5000 + 500, duration_seconds: 7200, completed: Math.random() > 0.5 }))).map((item, i) => {
                  const movie = movies?.find(m => String(m.id) === String(item.movie_id)) || item;
                  const pct = item.duration_seconds > 0 ? Math.round((item.progress_seconds / item.duration_seconds) * 100) : 50;
                  return (
                    <div key={i} className={styles.videoGridItem} onClick={() => onMovieClick?.(movie)}>
                      <div className={styles.vidImgWrapperBase}>
                        <img src={item.artwork_url || movie.artwork_url || null} alt={item.movie_title || movie.title} />
                        <div className={styles.historyProgress}><div style={{ width: `${item.completed ? 100 : pct}%`, background: '#ff0000' }}></div></div>
                      </div>
                      <div className={styles.vidGridInfo}>
                        <h4 className={styles.vidGridTitle}>{item.movie_title || movie.title}</h4>
                        <p className={styles.vidGridMeta}>
                          {movie?.vj_labels?.[0] || 'VJ'} • {item.completed ? 'Completed' : `${pct}% watched`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ═══ FAVORITES TAB ═══ */}
          {activeTab === 'favorites' && (
            <div className={styles.tabContentFade}>
              <h1 className={styles.pageTitle}>Favorites</h1>
              {favorites.length === 0 ? (
                <div className={styles.emptyState}>
                  <img src="https://www.gstatic.com/youtube/img/creator/no_content_illustration_v3.svg" alt="Empty" />
                  <h4>No favorites yet</h4>
                  <p>Content you love will show up here</p>
                </div>
              ) : (
                <div className={styles.videosGrid}>
                  {favorites.map((fav, i) => {
                    const movie = movies?.find(m => String(m.id) === fav.movie_id) || fav;
                    return (
                      <div key={i} className={styles.videoGridItem} onClick={() => onMovieClick?.(movie)}>
                        <div className={styles.vidImgWrapperBase}>
                          <img src={fav.artwork_url || movie.artwork_url || undefined} alt={fav.movie_title} />
                        </div>
                        <div className={styles.vidGridInfo}>
                          <h4 className={styles.vidGridTitle}>{fav.movie_title}</h4>
                          <p className={styles.vidGridMeta}>{movie?.vj_labels?.[0] || 'VJ'}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {/* ═══ SETTINGS TAB ═══ */}
          {activeTab === 'settings' && (
            <div className={styles.tabContentFade}>
               <UserSettings embedded={true} onHome={onHome} />
            </div>
          )}

        </main>
      </div>
    </div>
  );
}

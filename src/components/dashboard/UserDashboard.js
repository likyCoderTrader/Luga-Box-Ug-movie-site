"use client";

import { useState, useMemo, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import UserSettings from '../settings/UserSettings';
import { MovieCard } from '../common/MovieCard';
import styles from './UserDashboard.module.css';

export default function UserDashboard({ movies, onMovieClick, onHome }) {
  const { user, userProfile, signOut } = useAuth();
  const { watchHistory, continueWatching, recentlyViewed, favorites, totalWatchTime, moviesCompleted, completionRate, notifications, unreadCount, showConfirm } = useApp();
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

  const weeklyData = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const now = new Date();
    const stats = days.map(day => ({ day, hours: 0 }));

    watchHistory.forEach(item => {
      const date = new Date(item.watched_at);
      const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
      if (diffDays < 7) {
        stats[date.getDay()].hours += (item.progress_seconds || 0) / 3600;
      }
    });
    
    // Return Monday-Sunday order
    return [...stats.slice(1), stats[0]];
  }, [watchHistory]);
  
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
    { id: 'overview', label: 'Overview', icon: 'ri-dashboard-3-line' },
    { id: 'history', label: 'History', icon: 'ri-history-line' },
    { id: 'favorites', label: 'Favorites', icon: 'ri-heart-3-line' },
    { id: 'notifications', label: 'Notifications', icon: 'ri-notification-3-line' },
    { id: 'settings', label: 'Settings', icon: 'ri-settings-3-line' },
  ];

  return (
    <div className={styles.dashboardLayout}>
      <header className={styles.topAppbar}>
        <div className={styles.topAppbarLeft}>
          <button className={styles.iconBtn} onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
            <i className="ri-menu-line"></i>
          </button>
          <div className={styles.logoArea} onClick={() => onHome?.()}>
            <i className="ri-play-circle-fill" style={{ color: '#3ea6ff', fontSize: '28px' }}></i>
            <h2>LugaBox <span style={{ opacity: 0.5, fontWeight: 500, fontSize: '0.8em' }}>Dashboard</span></h2>
          </div>
        </div>
        <div className={styles.topAppbarRight}>
           <div className={styles.navUserActions}>
             <button className={styles.iconBtn} onClick={() => onHome?.()} title="Return to Home">
               <i className="ri-home-5-line"></i>
             </button>
             <img src={avatarUrl || undefined} alt={displayName} className={styles.topAvatar} />
           </div>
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
              <span className={styles.sidebarGreeting}>Welcome back,</span>
              <h3 className={styles.sidebarName}>{displayName}</h3>
            </div>
          </div>
          <nav className={styles.sidebarNav}>
            <button className={styles.navItem} onClick={() => onHome?.()} title="Go to Homepage">
              <i className={`ri-home-line ${styles.navIcon}`}></i>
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
              <h1 className={styles.pageTitle}>Dashboard Overview</h1>
              
              <div className={styles.dashboardGrid}>
                {/* primary column */}
                <div className={styles.gridColMain}>
                  <div className={styles.dashCard}>
                    <div className={styles.dashCardHeader}>
                       <h3>Activity Highlights</h3>
                    </div>
                    <div className={styles.dashCardBody}>
                       <div className={styles.activityHero}>
                          <img src={continueWatching[0]?.artwork_url || movies?.[0]?.artwork_url || undefined} alt="Movie" className={styles.activityVidImg} />
                          <div className={styles.activityStats}>
                             <p><strong>{moviesCompleted || 0}</strong> movies completed</p>
                             <p><strong>{formatTime(totalWatchTime || 0)}</strong> total watched</p>
                             <p className={styles.activitySubtext}>Your viewing habits at a glance.</p>
                          </div>
                       </div>
                       <div className={styles.continueSection}>
                          <h4>Pick up where you left off</h4>
                          <div className={styles.videoList}>
                            {(continueWatching.length > 0 ? continueWatching : (movies || []).slice(0, 3)).map((item, i) => {
                              const movie = movies?.find(m => String(m.id) === String(item.movie_id || item.id)) || item;
                              const pct = item.duration_seconds > 0 ? Math.round((item.progress_seconds / item.duration_seconds) * 100) : (item.completed ? 100 : 0);
                              return (
                                <div key={i} className={styles.videoListItem} onClick={() => onMovieClick?.(movie)}>
                                  <div className={styles.vidImgWrapper}>
                                    <img src={item.artwork_url || movie.artwork_url} alt={movie.title} />
                                    {pct > 0 && <div className={styles.vidProgress}><div style={{ width: `${pct}%` }}></div></div>}
                                  </div>
                                  <div className={styles.vidDetails}>
                                    <p className={styles.vidTitle}>{movie.title}</p>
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
                  <div className={styles.dashCard}>
                    <div className={styles.dashCardHeader}><h3>Personal Insights</h3></div>
                    <div className={styles.dashCardBody}>
                      <div className={styles.analyticsSummary}>
                         <p>Current Watch Streak</p>
                         <h2>{userProfile?.watch_streak || 0} Days</h2>
                         <p className={styles.analyticsChange} style={{ color: (userProfile?.watch_streak || 0) > 0 ? '#2ba640' : '#aaa' }}>
                           <i className={(userProfile?.watch_streak || 0) > 0 ? "ri-fire-fill" : "ri-calendar-line"}></i> 
                           {(userProfile?.watch_streak || 0) > 0 ? ' Keep it up!' : ' Start watching today'}
                         </p>
                      </div>

                      <div className={styles.barChart}>
                        {weeklyData.map((d, i) => (
                          <div key={i} className={styles.barCol}>
                            <div 
                              className={styles.bar} 
                              style={{ height: `${(d.hours / maxHours) * 100}%` }}
                              title={`${d.hours.toFixed(1)} hours`}
                            ></div>
                            <span className={styles.barDay}>{d.day}</span>
                          </div>
                        ))}
                      </div>

                      <hr className={styles.separator} />
                      <div className={styles.analyticsDetails}>
                         <h4>Summary</h4>
                         <p className={styles.analyticsSubtext}>Lifetime Statistics</p>
                         <div className={styles.analyticsRow}>
                            <span>Hours Watched</span>
                            <span>{Math.round((totalWatchTime || 0)/3600)}h</span>
                         </div>
                         <div className={styles.analyticsRow}>
                            <span>Completion Rate</span>
                            <span>{completionRate}%</span>
                         </div>
                         <div className={styles.analyticsRow}>
                            <span>Favorites</span>
                            <span>{favorites.length}</span>
                         </div>
                      </div>
                    </div>
                  </div>

                  <div className={styles.dashCard}>
                    <div className={styles.dashCardHeader}><h3>Just For You</h3></div>
                    <div className={styles.dashCardBody}>
                      <div className={styles.videoList}>
                        {recommendations.slice(0,3).map((movie, i) => (
                          <div key={i} className={styles.videoListItem} onClick={() => onMovieClick?.(movie)}>
                            <div className={styles.vidImgWrapper}>
                              <img src={movie.artwork_url} alt={movie.title} />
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
              {recentlyViewed.length === 0 ? (
                <div className={styles.emptyState}>
                  <i className="ri-history-line" style={{fontSize: '64px', opacity: 0.3, marginBottom: '16px'}}></i>
                  <h4>Your history is empty</h4>
                  <p>Movies you watch will appear here.</p>
                </div>
              ) : (
                <div className={styles.videosGrid}>
                  {recentlyViewed.map((item, i) => {
                    const movie = movies?.find(m => String(m.id) === String(item.movie_id)) || item;
                    return (
                      <MovieCard 
                        key={movie.id} 
                        movie={movie} 
                        onClick={() => onMovieClick?.(movie)} 
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ═══ FAVORITES TAB ═══ */}
          {activeTab === 'favorites' && (
            <div className={styles.tabContentFade}>
              <h1 className={styles.pageTitle}>Saved Favorites</h1>
              {favorites.length === 0 ? (
                <div className={styles.emptyState}>
                  <i className="ri-heart-3-line" style={{fontSize: '64px', opacity: 0.3, marginBottom: '16px'}}></i>
                  <h4>No favorites yet</h4>
                  <p>Tap the heart icon on any movie to save it here.</p>
                </div>
              ) : (
                <div className={styles.videosGrid}>
                  {favorites.map((fav, i) => {
                    const movie = movies?.find(m => String(m.id) === String(fav.movie_id)) || fav;
                    return (
                      <MovieCard 
                        key={movie.id} 
                        movie={movie} 
                        onClick={() => onMovieClick?.(movie)} 
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {/* ═══ NOTIFICATIONS TAB ═══ */}
          {activeTab === 'notifications' && (
            <div className={styles.tabContentFade}>
              <h1 className={styles.pageTitle}>Notifications</h1>
              {notifications.length === 0 ? (
                <div className={styles.emptyState}>
                  <i className="ri-notification-off-line" style={{fontSize: '64px', opacity: 0.3, marginBottom: '16px'}}></i>
                  <h4>No notifications</h4>
                  <p>You're all caught up!</p>
                </div>
              ) : (
                <div className={styles.listContainer}>
                  {notifications.map((notif) => (
                    <div key={notif.id} className={`${styles.notifRow} ${!notif.read ? styles.notifUnread : ''}`}>
                      <div className={styles.notifAvatar}>
                        <i className="ri-notification-3-fill" style={{fontSize: '24px', color: '#ff0000'}}></i>
                      </div>
                      <div className={styles.notifContent}>
                        <p className={styles.notifText}>{notif.message}</p>
                        <span className={styles.notifTime}>{new Date(notif.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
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

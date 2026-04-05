"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import UserDashboard from './dashboard/UserDashboard';
import UserSettings from './settings/UserSettings';
import AdminPanel from './admin/AdminPanel';
import styles from './MovieApp.module.css';

// ─── Category ID mapping ───
const CATEGORY_MAP = {
  '1': 'VJ Junior', '2': 'VJ Jingo', '3': 'VJ Mark', '4': 'VJ Emmy',
  '5': 'VJ Kevo', '6': 'Action', '7': 'VJ Ice P', '8': 'Comedy',
  '9': 'Horror', '10': 'Kung Fu', '12': 'Animation', '13': 'Drama',
  '14': 'Series', '15': 'Others'
};

function buildCategoryRows(movies) {
  const byDate = [...movies].sort((a, b) => new Date(b.upload_date || 0) - new Date(a.upload_date || 0));
  const genreGroups = {};
  movies.forEach(m => {
    m.category_ids?.forEach(cid => {
      const name = CATEGORY_MAP[cid];
      if (name && !['VJ Junior','VJ Jingo','VJ Mark','VJ Emmy','VJ Kevo','VJ Ice P','Others'].includes(name)) {
        if (!genreGroups[name]) genreGroups[name] = [];
        genreGroups[name].push(m);
      }
    });
  });
  const rows = [
    { title: "New Releases", icon: "ri-flashlight-fill", movies: byDate.slice(0, 15) },
  ];
  Object.entries(genreGroups)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 4)
    .forEach(([name, gMovies]) => {
      if (gMovies.length >= 3) rows.push({ title: `${name} Masterpieces`, icon: "ri-film-fill", movies: gMovies });
    });
  return rows;
}

// FIX #1: formatTime now handles hours (movies are 1-2+ hours long)
function formatTime(s) {
  if (!s || isNaN(s)) return '0:00';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

// FIX #2: Generate a realistic fake duration string for sidebar cards
function fakeDuration(movieId) {
  const seed = typeof movieId === 'string' ? movieId.charCodeAt(0) + movieId.length : movieId || 0;
  const mins = 75 + (seed * 7) % 60; // 75 to 134 mins
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}:${m.toString().padStart(2, '0')}:00`;
}

// ═══════════════════════════════════════
//  YouTube-Style Video Player Page
// ═══════════════════════════════════════
function MoviePlayerPage({ movie, allMovies, onClose, onMovieClick, myList, toggleMyList }) {
  const [activeEpisodeIdx, setActiveEpisodeIdx] = useState(0);
  const currentMedia = movie.isSeriesGroup ? (movie.episodes[activeEpisodeIdx] || movie) : movie;
  const videoRef = useRef(null);
  const progressRef = useRef(null);
  const controlsTimer = useRef(null);
  const playerRef = useRef(null);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState('main');
  const [quality, setQuality] = useState('1080p');
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const saved = myList && myList.some(m => m.id === movie.id);
  const [buffered, setBuffered] = useState(0);
  const [shareToast, setShareToast] = useState(false);

  const genres = movie.category_ids?.map(id => CATEGORY_MAP[id]).filter(Boolean) || ['Action'];
  const relatedMovies = useMemo(() => {
    return allMovies.filter(m => m.id !== movie.id).sort(() => 0.5 - Math.random()).slice(0, 12);
  }, [movie.id, allMovies]);

  // Video event handlers
  const onTimeUpdate = useCallback(() => {
    const v = videoRef.current;
    if (v) {
      setCurrentTime(v.currentTime);
      if (v.buffered.length > 0) {
        setBuffered(v.buffered.end(v.buffered.length - 1));
      }
    }
  }, []);

  const onLoadedMeta = useCallback(() => {
    const v = videoRef.current;
    if (v) setDuration(v.duration);
  }, []);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play(); setPlaying(true); }
    else { v.pause(); setPlaying(false); }
  }, []);

  const seekTo = (e) => {
    const v = videoRef.current;
    const bar = progressRef.current;
    if (!v || !bar) return;
    const rect = bar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    v.currentTime = pct * v.duration;
  };

  const changeVolume = (val) => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = val;
    setVolume(val);
    setMuted(val === 0);
  };

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  }, []);

  const changeSpeed = (spd) => {
    const v = videoRef.current;
    if (v) v.playbackRate = spd;
    setPlaybackSpeed(spd);
    setShowSettings(false);
    setSettingsTab('main');
  };

  const toggleFullscreen = useCallback(async () => {
    const el = playerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (e) { /* ignore */ }
  }, []);

  // FIX #3: Share button now copies URL to clipboard
  const handleShare = useCallback(() => {
    const url = window.location.href;
    navigator.clipboard.writeText(`${currentMedia.title} — Watch on LugaBox: ${url}`).then(() => {
      setShareToast(true);
      setTimeout(() => setShareToast(false), 2500);
    }).catch(() => {
      // Fallback
      setShareToast(true);
      setTimeout(() => setShareToast(false), 2500);
    });
  }, [currentMedia.title]);

  // FIX #4: Download triggers download of the video or opens the video URL
  const handleDownload = useCallback(() => {
    if (currentMedia.video_url) {
      const a = document.createElement('a');
      a.href = currentMedia.video_url;
      a.download = `${currentMedia.title}.mp4`;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }, [currentMedia.video_url, currentMedia.title]);

  // Auto-hide controls
  const showControlsTemporarily = useCallback(() => {
    setShowControls(true);
    clearTimeout(controlsTimer.current);
    if (playing) {
      controlsTimer.current = setTimeout(() => setShowControls(false), 3000);
    }
  }, [playing]);

  useEffect(() => {
    const onFSChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFSChange);
    return () => document.removeEventListener('fullscreenchange', onFSChange);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKey = (e) => {
      // Don't capture keys if user is typing in search
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); togglePlay(); }
      else if (e.key === 'f') toggleFullscreen();
      else if (e.key === 'm') toggleMute();
      else if (e.key === 'Escape') { if (showSettings) setShowSettings(false); else onClose(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); const v = videoRef.current; if (v) v.currentTime = Math.min(v.duration, v.currentTime + 10); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); const v = videoRef.current; if (v) v.currentTime = Math.max(0, v.currentTime - 10); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); const v = videoRef.current; if (v) { v.volume = Math.min(1, v.volume + 0.1); setVolume(v.volume); } }
      else if (e.key === 'ArrowDown') { e.preventDefault(); const v = videoRef.current; if (v) { v.volume = Math.max(0, v.volume - 0.1); setVolume(v.volume); } }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showSettings, onClose, togglePlay, toggleFullscreen, toggleMute]);

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0;

  return (
    <div className={styles.playerPage}>
      {/* Share Toast */}
      {shareToast && (
        <div className={styles.toast}>
          <i className="ri-check-line"></i> Link copied to clipboard!
        </div>
      )}

      {/* ─── Back Button ─── */}
      <button className={styles.playerBackBtn} onClick={onClose}>
        <i className="ri-arrow-left-line"></i> Back to Browse
      </button>

      <div className={styles.playerLayout}>
        {/* ═══ LEFT: Video + Info ═══ */}
        <div className={styles.playerMain}>
          {/* Video Container */}
          <div
            className={`${styles.videoContainer} ${isFullscreen ? styles.videoFullscreen : ''}`}
            ref={playerRef}
            onMouseMove={showControlsTemporarily}
            onMouseLeave={() => playing && setShowControls(false)}
          >
            {currentMedia.video_url ? (
              <video
                key={currentMedia.video_url}
                ref={videoRef}
                src={currentMedia.video_url}
                className={styles.videoElement}
                onTimeUpdate={onTimeUpdate}
                onLoadedMetadata={onLoadedMeta}
                autoPlay
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onClick={togglePlay}
                poster={movie.artwork_url}
              />
            ) : (
              <div className={styles.videoPlaceholder} onClick={togglePlay}>
                <img src={movie.artwork_url} alt={movie.title} />
                <div className={styles.placeholderOverlay}>
                  <div className={styles.bigPlayBtn}><i className="ri-play-fill"></i></div>
                  <p>Click to play • {movie.title}</p>
                </div>
              </div>
            )}

            {/* Custom Controls Overlay */}
            <div className={`${styles.videoControls} ${showControls ? styles.controlsVisible : ''}`}>
              {/* Progress Bar */}
              <div className={styles.progressBarWrap} ref={progressRef} onClick={seekTo}>
                <div className={styles.progressBuffered} style={{ width: `${bufferedPct}%` }}></div>
                <div className={styles.progressFilled} style={{ width: `${progressPct}%` }}>
                  <div className={styles.progressThumb}></div>
                </div>
              </div>

              {/* Bottom Controls Row */}
              <div className={styles.controlsRow}>
                <div className={styles.controlsLeft}>
                  <button className={styles.ctrlBtn} onClick={togglePlay} title={playing ? 'Pause (k)' : 'Play (k)'}>
                    <i className={playing ? "ri-pause-fill" : "ri-play-fill"}></i>
                  </button>
                  <button className={styles.ctrlBtn} onClick={() => { const v = videoRef.current; if (v) v.currentTime = Math.max(0, v.currentTime - 10); }} title="Rewind 10s">
                    <i className="ri-replay-10-line"></i>
                  </button>
                  <button className={styles.ctrlBtn} onClick={() => { const v = videoRef.current; if (v) v.currentTime = Math.min(v.duration, v.currentTime + 10); }} title="Forward 10s">
                    <i className="ri-forward-10-line"></i>
                  </button>

                  {/* Volume */}
                  <div className={styles.volumeGroup}>
                    <button className={styles.ctrlBtn} onClick={toggleMute} title={muted ? 'Unmute (m)' : 'Mute (m)'}>
                      <i className={muted || volume === 0 ? "ri-volume-mute-fill" : volume < 0.5 ? "ri-volume-down-fill" : "ri-volume-up-fill"}></i>
                    </button>
                    <input
                      type="range" min="0" max="1" step="0.05"
                      value={muted ? 0 : volume}
                      onChange={e => changeVolume(parseFloat(e.target.value))}
                      className={styles.volumeSlider}
                    />
                  </div>

                  <span className={styles.timeDisplay}>
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>

                <div className={styles.controlsRight}>
                  {captionsOn && <span className={styles.ccBadge}>CC</span>}
                  {playbackSpeed !== 1 && <span className={styles.speedBadge}>{playbackSpeed}x</span>}

                  {/* Settings Gear */}
                  <div className={styles.settingsWrap}>
                    <button className={styles.ctrlBtn} onClick={() => { setShowSettings(!showSettings); setSettingsTab('main'); }} title="Settings">
                      <i className="ri-settings-3-line"></i>
                    </button>

                    {showSettings && (
                      <div className={styles.settingsPanel} onClick={e => e.stopPropagation()}>
                        {settingsTab === 'main' && (
                          <>
                            <div className={styles.settingsHeader}>Settings</div>
                            <button className={styles.settingsItem} onClick={() => setSettingsTab('quality')}>
                              <i className="ri-hd-line"></i>
                              <span>Quality</span>
                              <span className={styles.settingsVal}>{quality} <i className="ri-arrow-right-s-line"></i></span>
                            </button>
                            <button className={styles.settingsItem} onClick={() => setSettingsTab('speed')}>
                              <i className="ri-speed-line"></i>
                              <span>Playback Speed</span>
                              <span className={styles.settingsVal}>{playbackSpeed === 1 ? 'Normal' : `${playbackSpeed}x`} <i className="ri-arrow-right-s-line"></i></span>
                            </button>
                            <button className={styles.settingsItem} onClick={() => { setCaptionsOn(!captionsOn); setShowSettings(false); }}>
                              <i className="ri-closed-captioning-line"></i>
                              <span>Captions</span>
                              <span className={styles.settingsVal}>{captionsOn ? 'On' : 'Off'}</span>
                            </button>
                          </>
                        )}
                        {settingsTab === 'quality' && (
                          <>
                            <button className={styles.settingsBack} onClick={() => setSettingsTab('main')}>
                              <i className="ri-arrow-left-s-line"></i> Quality
                            </button>
                            {['Auto', '2160p', '1080p', '720p', '480p', '360p'].map(q => (
                              <button key={q} className={`${styles.settingsItem} ${quality === q ? styles.settingsActive : ''}`}
                                onClick={() => { setQuality(q); setShowSettings(false); setSettingsTab('main'); }}>
                                <span>{q} {q === '2160p' ? '4K' : q === '1080p' ? 'HD' : ''}</span>
                                {quality === q && <i className="ri-check-line"></i>}
                              </button>
                            ))}
                          </>
                        )}
                        {settingsTab === 'speed' && (
                          <>
                            <button className={styles.settingsBack} onClick={() => setSettingsTab('main')}>
                              <i className="ri-arrow-left-s-line"></i> Speed
                            </button>
                            {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(spd => (
                              <button key={spd} className={`${styles.settingsItem} ${playbackSpeed === spd ? styles.settingsActive : ''}`}
                                onClick={() => changeSpeed(spd)}>
                                <span>{spd === 1 ? 'Normal' : `${spd}x`}</span>
                                {playbackSpeed === spd && <i className="ri-check-line"></i>}
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <button className={styles.ctrlBtn} onClick={toggleFullscreen} title={isFullscreen ? 'Exit fullscreen (f)' : 'Fullscreen (f)'}>
                    <i className={isFullscreen ? "ri-fullscreen-exit-line" : "ri-fullscreen-line"}></i>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ─── Movie Info (YouTube Style) ─── */}
          <div className={styles.movieInfoSection}>
            <h1 className={styles.movieInfoTitle}>{currentMedia.title}</h1>

            <div className={styles.movieInfoRow}>
              <div className={styles.movieInfoLeft}>
                <span className={styles.movieInfoViews}>{(movie.views || 12400).toLocaleString()} views</span>
                <span className={styles.movieInfoDot}>•</span>
                <span className={styles.movieInfoDate}>{currentMedia.upload_date ? new Date(currentMedia.upload_date).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' }) : 'Apr 5, 2026'}</span>
              </div>
              <div className={styles.movieInfoActions}>
                <button className={`${styles.actionBtn} ${liked ? styles.actionActive : ''}`} onClick={() => { setLiked(!liked); setDisliked(false); }}>
                  <i className={liked ? "ri-thumb-up-fill" : "ri-thumb-up-line"}></i>
                  <span>{(movie.likes || 840) + (liked ? 1 : 0)}</span>
                </button>
                <button className={`${styles.actionBtn} ${disliked ? styles.actionActive : ''}`} onClick={() => { setDisliked(!disliked); setLiked(false); }}>
                  <i className={disliked ? "ri-thumb-down-fill" : "ri-thumb-down-line"}></i>
                </button>
                <button className={styles.actionBtn} onClick={handleShare}>
                  <i className="ri-share-forward-line"></i>
                  <span>Share</span>
                </button>
                <button className={`${styles.actionBtn} ${saved ? styles.actionActive : ''}`} onClick={() => toggleMyList && toggleMyList(movie)}>
                  <i className={saved ? "ri-bookmark-fill" : "ri-bookmark-line"}></i>
                  <span>Save</span>
                </button>
                {movie.video_url && (
                  <button className={styles.actionBtn} onClick={handleDownload}>
                    <i className="ri-download-2-line"></i>
                    <span>Download</span>
                  </button>
                )}
              </div>
            </div>

            {/* Channel / VJ Info Card */}
            <div className={styles.channelCard}>
              <div className={styles.channelAvatar}>
                <span>{(movie.vj_labels?.[0] || 'VJ')[0]}</span>
              </div>
              <div className={styles.channelInfo}>
                <h3>{movie.vj_labels?.[0] || 'VJ Translator'}</h3>
                <p>{(movie.downloads || 5200).toLocaleString()} translated movies</p>
              </div>
              <button className={styles.subscribeBtn}>Subscribe</button>
            </div>

            {/* Description / Tags */}
            <div className={styles.descriptionCard}>
              <div className={styles.descTags}>
                {genres.map(g => <span key={g} className={styles.descTag}>#{g}</span>)}
                <span className={styles.descTag}>#LugaBox</span>
                <span className={styles.descTag}>#Translated</span>
              </div>
              <p className={styles.descText}>
                {currentMedia.description || movie.description || 'Enjoy this incredible premium content on LugaBox. Experience cinema like never before with top-quality translations, crisp audio, and stunning visuals. Available in multiple quality options including 4K Ultra HD.'}
              </p>
            </div>
          </div>
        </div>

        {/* ═══ RIGHT: Related Movies Sidebar ═══ */}
        <div className={styles.playerSidebar}>
          <h3 className={styles.sidebarTitle}>{movie.isSeriesGroup ? "Episodes" : "Up Next"}</h3>
          <div className={styles.sidebarList}>
            {movie.isSeriesGroup ? movie.episodes.map((ep, idx) => {
               return (
                <div key={ep.id} className={styles.sidebarCard} style={{ background: activeEpisodeIdx === idx ? 'rgba(255,255,255,0.08)' : '', border: activeEpisodeIdx === idx ? '1px solid rgba(124,58,237,0.4)': ''}} onClick={() => { setActiveEpisodeIdx(idx); window.scrollTo({top:0}); }}>
                  <div className={styles.sidebarThumb}>
                    <img src={ep.artwork_url || movie.artwork_url} alt={ep.title} loading="lazy" />
                    <div className={styles.sidebarDuration}>{ep.episode_number ? `Ep ${ep.episode_number}` : `Part ${idx+1}`}</div>
                  </div>
                  <div className={styles.sidebarInfo}>
                    <p className={styles.sidebarCardTitle}>{ep.title}</p>
                    <span className={styles.sidebarMeta}>{(ep.views || 0).toLocaleString()} views</span>
                  </div>
                </div>
               );
            }) : relatedMovies.map(m => {
              const mGenres = m.category_ids?.map(id => CATEGORY_MAP[id]).filter(Boolean).slice(0,2) || [];
              return (
                <div key={m.id} className={styles.sidebarCard} onClick={() => onMovieClick(m)}>
                  <div className={styles.sidebarThumb}>
                    <img src={m.artwork_url} alt={m.title} loading="lazy" />
                    <div className={styles.sidebarDuration}>{fakeDuration(m.id)}</div>
                  </div>
                  <div className={styles.sidebarInfo}>
                    <p className={styles.sidebarCardTitle}>{m.title}</p>
                    <span className={styles.sidebarVJ}>{m.vj_labels?.[0] || 'VJ'}</span>
                    <span className={styles.sidebarMeta}>{(m.views || 0).toLocaleString()} views • {mGenres.join(', ') || 'Movie'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
//  Regular Movie Row
// ═══════════════════════════════════════
function MovieRow({ title, icon, movies, onMovieClick, onExplore }) {
  const rowRef = useRef(null);
  const scroll = (dir) => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'right' ? el.clientWidth * 0.8 : -(el.clientWidth * 0.8), behavior: 'smooth' });
  };

  return (
    <div className={styles.rowSection}>
      <div className={styles.rowHeader}>
        <h3 className={styles.rowTitle}><i className={icon}></i> {title}</h3>
        <div className={styles.viewAll} onClick={() => onExplore && onExplore(title)}>Explore All <i className="ri-arrow-right-line"></i></div>
      </div>
      <div className={styles.rowWrapper}>
        <button className={`${styles.rowArrow} ${styles.arrowLeft}`} onClick={() => scroll('left')}>
          <i className="ri-arrow-left-s-line"></i>
        </button>
        <div className={styles.rowSlider} ref={rowRef}>
          {movies.map(movie => {
             const genres = movie.category_ids?.map(id => CATEGORY_MAP[id]).filter(Boolean).slice(0,2) || [];
             return (
              <div key={movie.id} className={styles.movieCard} onClick={() => onMovieClick(movie)}>
                <div className={styles.movieCardImg}>
                  <img src={movie.artwork_url || ''} alt={movie.title} loading="lazy" />
                  <div className={styles.movieMetaTop}>
                    <span className={styles.ratingBadge}><i className="ri-star-fill"></i> {movie.rating || '8.5'}</span>
                    <span className={styles.qualityBadge}>4K</span>
                  </div>
                  <div className={styles.moviePlayBtn}>
                    <div className={styles.playIconWrap}><i className="ri-play-fill"></i></div>
                  </div>
                  <div className={styles.movieHoverPanel}>
                     <span className={styles.movieHoverTitle}>{movie.title}</span>
                     <div className={styles.movieHoverTags}>
                        <span className={styles.hoverTag}>{movie.vj_labels?.[0] || 'VJ'}</span>
                        {genres.map(g => <span key={g} className={styles.hoverTag}>{g}</span>)}
                     </div>
                     <div className={styles.movieHoverMeta}>
                        <span>{movie.upload_date?.substring(0,4) || '2025'}</span>
                        <span>{(movie.views || 0)} views</span>
                     </div>
                  </div>
                </div>
                <div className={styles.movieCardStaticInfo}>
                  <p className={styles.movieCardTitle}>{movie.title}</p>
                  <p className={styles.movieCardGenres}>{movie.vj_labels?.[0] || 'Translated'} • {genres.join(', ') || 'Action'}</p>
                </div>
              </div>
            )
          })}
        </div>
        <button className={`${styles.rowArrow} ${styles.arrowRight}`} onClick={() => scroll('right')}>
          <i className="ri-arrow-right-s-line"></i>
        </button>
      </div>
    </div>
  );
}

// ─── Top 10 Trending Row ───
function Top10Row({ movies, onMovieClick }) {
  const rowRef = useRef(null);
  const scroll = (dir) => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'right' ? el.clientWidth * 0.8 : -(el.clientWidth * 0.8), behavior: 'smooth' });
  };
  const top10 = [...movies].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 10);

  return (
    <div className={styles.rowSection}>
      <div className={styles.rowHeader}>
        <h3 className={styles.rowTitle}><i className="ri-fire-fill"></i> Top 10 Trending Today</h3>
      </div>
      <div className={styles.rowWrapper}>
        <button className={`${styles.rowArrow} ${styles.arrowLeft}`} onClick={() => scroll('left')}>
          <i className="ri-arrow-left-s-line"></i>
        </button>
        <div className={styles.rowSlider} ref={rowRef}>
          {top10.map((movie, index) => {
             const genres = movie.category_ids?.map(id => CATEGORY_MAP[id]).filter(Boolean).slice(0,2) || [];
             return (
              <div key={movie.id} className={styles.movieCard} style={{ marginLeft: index === 0 ? '20px' : '0' }} onClick={() => onMovieClick(movie)}>
                <span className={styles.top10Number}>{index + 1}</span>
                <div className={styles.movieCardImg}>
                  <img src={movie.artwork_url || ''} alt={movie.title} loading="lazy" />
                  <div className={styles.movieMetaTop}>
                    <span className={styles.ratingBadge}><i className="ri-star-fill"></i> {movie.rating || '9.0'}</span>
                    <span className={styles.qualityBadge}>4K</span>
                  </div>
                  <div className={styles.moviePlayBtn}>
                    <div className={styles.playIconWrap}><i className="ri-play-fill"></i></div>
                  </div>
                  <div className={styles.movieHoverPanel}>
                     <span className={styles.movieHoverTitle}>{movie.title}</span>
                     <div className={styles.movieHoverTags}>
                        <span className={styles.hoverTag}>{movie.vj_labels?.[0] || 'VJ'}</span>
                        {genres.map(g => <span key={g} className={styles.hoverTag}>{g}</span>)}
                     </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <button className={`${styles.rowArrow} ${styles.arrowRight}`} onClick={() => scroll('right')}>
          <i className="ri-arrow-right-s-line"></i>
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
//  Loading Skeleton
// ═══════════════════════════════════════
function LoadingSkeleton() {
  return (
    <div className={styles.app}>
      <div className={styles.loadingScreen}>
        <div className={styles.loadingLogo}>
          <img src="/logo-full.png" alt="LugaBox Pro" className={styles.brandLogo} />
        </div>
        <div className={styles.loadingSpinner}></div>
        <p className={styles.loadingText}>Loading premium content...</p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
//  Main App Shell
// ═══════════════════════════════════════
export default function MovieApp({ movies, initialWatchId = null }) {
  const { user, userProfile, isAdmin } = useAuth();
  const { trackWatch, continueWatching } = useApp();

  const [selectedMovie, setSelectedMovie] = useState(() => {
    if (initialWatchId) {
       return movies?.find(m => String(m.id) === String(initialWatchId)) || null;
    }
    return null;
  });

  // URL Sync for deep linking / routing
  useEffect(() => {
    if (selectedMovie) {
       window.history.pushState(null, '', `/watch/${selectedMovie.id}`);
    } else {
       if (window.location.pathname.startsWith('/watch/')) {
           window.history.pushState(null, '', '/');
       }
    }
  }, [selectedMovie]);

  const [searchTerm, setSearchTerm] = useState('');
  const [navScrolled, setNavScrolled] = useState(false);
  const [activeNav, setActiveNav] = useState('home');
  const [myList, setMyList] = useState([]);
  const [toastMsg, setToastMsg] = useState('');

  const toggleMyList = (movie) => {
    setMyList(prev => prev.some(m => m.id === movie.id) ? prev.filter(m => m.id !== movie.id) : [...prev, movie]);
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const handleExplore = (title) => {
    setActiveNav('movies');
    setSearchTerm(title.replace(' Masterpieces', '').replace('New Releases', ''));
    window.scrollTo({top: 0});
  };

  // ALL hooks MUST come before any conditional return
  useEffect(() => {
    const onScroll = () => setNavScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const categoryRows = useMemo(() => buildCategoryRows(movies || []), [movies]);

  const heroMovies = useMemo(() => {
    if (!movies?.length) return [];
    return [...movies].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 1);
  }, [movies]);

  // Loading state — AFTER all hooks
  if (!movies || movies.length === 0) {
    return <LoadingSkeleton />;
  }

  // Pin 'Top Gun' to the Hero banner as explicitly requested
  const currentHero = movies.find(m => m.title?.toLowerCase().includes('top gun')) || movies[0] || null;

  // Nav filter + search
  const filteredByNav = activeNav === 'home' ? null
    : activeNav === 'series' ? movies.filter(m => m.category_ids?.includes('14'))
    : null;

  const searchResults = searchTerm.trim()
    ? movies.filter(m => {
        const q = searchTerm.toLowerCase();
        return m.title?.toLowerCase().includes(q) || m.vj_labels?.some(v => v.toLowerCase().includes(q));
      })
    : null;

  // Smart dynamic image pickers for Topics
  const getTopicImg = useCallback((term) => {
    const movieMatch = movies?.find(m => m.category_ids?.some(cid => (CATEGORY_MAP[cid] || '').toLowerCase().includes(term.toLowerCase())));
    return movieMatch?.artwork_url || movies?.[0]?.artwork_url;
  }, [movies]);

  const topicCards = useMemo(() => [
    { title: 'Blockbusters', subtitle: 'Explore Now', bg: 'linear-gradient(135deg, #1f1c2c, #928dab)', icon: 'ri-vip-crown-fill', img: getTopicImg('Action') },
    { title: 'Action TV', subtitle: 'Watch Live', bg: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)', icon: 'ri-sword-fill', img: getTopicImg('Action') },
    { title: 'Comedy Geniuses', subtitle: 'Laugh Out Loud', bg: 'linear-gradient(135deg, #23074d, #cc5333)', icon: 'ri-emotion-laugh-fill', img: getTopicImg('Comedy') },
    { title: 'Sci-Fi Worlds', subtitle: 'Beyond Reality', bg: 'linear-gradient(135deg, #093028, #237A57)', icon: 'ri-rocket-2-fill', img: getTopicImg('Horror') },
  ], [getTopicImg]);

  // ─── If a movie is selected, show full-page YouTube-style player ───
  if (selectedMovie) {
    return (
      <MoviePlayerPage
        movie={selectedMovie}
        allMovies={movies}
        myList={myList}
        toggleMyList={toggleMyList}
        onClose={() => setSelectedMovie(null)}
        onMovieClick={(m) => { setSelectedMovie(m); window.scrollTo({ top: 0 }); }}
      />
    );
  }

  const showingFilteredContent = searchResults || filteredByNav;

  return (
    <div className={styles.app}>
      {/* ─── Global Toast ─── */}
      {toastMsg && (
         <div className={styles.toast}>
            <i className="ri-information-line"></i> {toastMsg}
         </div>
      )}
      <div className={styles.bgOrbs}>
         <div className={styles.orb1}></div>
         <div className={styles.orb2}></div>
      </div>

      {/* ─── Navbar ─── */}
      <nav className={`${styles.navbar} ${navScrolled ? styles.scrolled : ''}`}>
        <div className={styles.navLeft}>
          <div className={styles.logo} onClick={() => { setActiveNav('home'); setSearchTerm(''); setSelectedMovie(null); }}>
            <img src="/logo-full.png" alt="LugaBox Pro" className={styles.brandLogo} />
          </div>
          <ul className={styles.navLinks}>
            <li className={activeNav === 'home' ? styles.navLinkActive : styles.navLink} onClick={() => { setActiveNav('home'); setSearchTerm(''); }}>
              <i className="ri-home-smile-line"></i> Home
            </li>
            <li className={activeNav === 'movies' ? styles.navLinkActive : styles.navLink} onClick={() => { setActiveNav('movies'); setSearchTerm(''); }}>
              <i className="ri-movie-2-line"></i> Movies
            </li>
            <li className={activeNav === 'series' ? styles.navLinkActive : styles.navLink} onClick={() => { setActiveNav('series'); setSearchTerm(''); }}>
              <i className="ri-tv-2-line"></i> Series
            </li>
            <li className={activeNav === 'mylist' ? styles.navLinkActive : styles.navLink} onClick={() => { setActiveNav('mylist'); setSearchTerm(''); }}>
              <i className="ri-star-smile-line"></i> My List
            </li>
            {user && (
              <li className={activeNav === 'dashboard' ? styles.navLinkActive : styles.navLink} onClick={() => { setActiveNav('dashboard'); setSearchTerm(''); }}>
                <i className="ri-dashboard-line"></i> Dashboard
              </li>
            )}
            {isAdmin && (
              <li className={activeNav === 'admin' ? styles.navLinkActive : styles.navLink} onClick={() => { setActiveNav('admin'); setSearchTerm(''); }}>
                <i className="ri-shield-star-line"></i> Admin
              </li>
            )}
          </ul>
        </div>
        <div className={styles.navRight}>
          <div className={styles.searchBox}>
            <i className="ri-search-line"></i>
            <input type="text" placeholder="Search for movies, actors, VJs..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
          <div className={styles.userIcon}><i className="ri-user-smile-fill"></i></div>
          <button className={styles.btnSubscribe} onClick={() => showToast('Redirecting to secure premium checkout...')}>Upgrade to Pro</button>
        </div>
      </nav>

      {/* ─── Hero ─── */}
      {currentHero && !showingFilteredContent && activeNav === 'home' && (
        <section className={styles.hero}>
          <div className={styles.heroBg} style={{ backgroundImage: `url(${currentHero.artwork_url})` }}></div>
          <div className={styles.heroOverlay}></div>
          <div className={styles.heroInfo}>
            <div className={styles.heroBadges}>
               <span className={styles.badgeImdb}><i className="ri-star-fill"></i> 9.2</span>
               <span className={styles.badgeGradient}>New Release</span>
               <span className={styles.badgeSolid}>4K HDR</span>
               <span className={styles.badgeOutline}>{currentHero.upload_date?.substring(0,4) || '2025'}</span>
            </div>
            <h2 className={styles.heroTitle}>{currentHero.title}</h2>
            <p className={styles.heroDesc}>
               {currentHero.description || 'Dive into an unforgettable journey translated by top VJs in incredible 4K HDR. Exclusive to LugaBox Pro.'}
            </p>
            <div className={styles.heroActions}>
              <button className={styles.btnPlayHero} onClick={() => setSelectedMovie(currentHero)}>
                <i className="ri-play-fill"></i> Start Watching
              </button>
              <button className={styles.btnMoreHero} onClick={() => setSelectedMovie(currentHero)}>
                More Details
              </button>
              <button className={styles.btnSquareLg} title="Add to list" onClick={() => toggleMyList(currentHero)}><i className={myList && myList.some(m => m.id === currentHero?.id) ? "ri-check-line" : "ri-add-line"}></i></button>
            </div>
          </div>
        </section>
      )}

      {/* ─── Topics ─── */}
      {!showingFilteredContent && activeNav === 'home' && (
        <section className={styles.topicSection}>
           <div className={styles.topicGrid}>
              {topicCards.map((topic, i) => (
                 <div key={i} className={styles.topicCard} style={{ background: topic.bg }} onClick={() => handleExplore(topic.title)}>
                     <h3>{topic.title}</h3>
                     <p><i className={topic.icon}></i> {topic.subtitle}</p>
                     {topic.img && <img src={topic.img} alt="topic" className={styles.topicImg} />}
                     <div className={styles.topicPlayIcon}><i className="ri-play-fill"></i></div>
                 </div>
              ))}
           </div>
        </section>
      )}

      {/* ─── Content ─── */}
      {!showingFilteredContent && activeNav === 'home' ? (
         <>
           <Top10Row movies={movies} onMovieClick={setSelectedMovie} />
           {categoryRows.map(row => (
              <MovieRow key={row.title} title={row.title} icon={row.icon} movies={row.movies} onMovieClick={setSelectedMovie} onExplore={handleExplore} />
           ))}
         </>
      ) : activeNav === 'movies' ? (
         <div className={styles.filteredSection}>
            <div className={styles.rowHeader}><h3 className={styles.rowTitle}><i className="ri-movie-2-line"></i> All Movies ({movies.length})</h3></div>
            <div className={styles.gridView}>
               {movies.map(movie => (
                  <div key={movie.id} className={styles.movieCard} onClick={() => setSelectedMovie(movie)}>
                     <div className={styles.movieCardImg}>
                        <img src={movie.artwork_url} alt={movie.title} loading="lazy" />
                        <div className={styles.movieMetaTop}>
                           <span className={styles.ratingBadge}><i className="ri-star-fill"></i> {movie.rating || '8.5'}</span>
                           <span className={styles.qualityBadge}>4K</span>
                        </div>
                        <div className={styles.moviePlayBtn}><div className={styles.playIconWrap}><i className="ri-play-fill"></i></div></div>
                     </div>
                     <div className={styles.movieCardStaticInfo}>
                        <p className={styles.movieCardTitle}>{movie.title}</p>
                        <p className={styles.movieCardGenres}>{movie.vj_labels?.[0] || 'VJ'}</p>
                     </div>
                  </div>
               ))}
            </div>
         </div>
      ) : activeNav === 'series' ? (
         <div className={styles.filteredSection}>
            <div className={styles.rowHeader}><h3 className={styles.rowTitle}><i className="ri-tv-2-line"></i> TV Series</h3></div>
            {(filteredByNav?.length || 0) === 0 ? (
               <div className={styles.emptyState}><i className="ri-tv-2-line"></i><p>No series found yet</p></div>
            ) : (
               <div className={styles.gridView}>
                  {filteredByNav.map(movie => (
                     <div key={movie.id} className={styles.movieCard} onClick={() => setSelectedMovie(movie)}>
                        <div className={styles.movieCardImg}>
                           <img src={movie.artwork_url} alt={movie.title} loading="lazy" />
                           <div className={styles.moviePlayBtn}><div className={styles.playIconWrap}><i className="ri-play-fill"></i></div></div>
                        </div>
                        <div className={styles.movieCardStaticInfo}>
                           <p className={styles.movieCardTitle}>{movie.title}</p>
                        </div>
                     </div>
                  ))}
               </div>
            )}
         </div>
      ) : activeNav === 'mylist' ? (
         <div className={styles.filteredSection}>
            <div className={styles.rowHeader}><h3 className={styles.rowTitle}><i className="ri-star-smile-line"></i> My List</h3></div>
            {myList.length === 0 ? (
               <div className={styles.emptyState}>
                  <i className="ri-bookmark-line"></i>
                  <p>Your list is empty</p>
                  <span className={styles.emptyStateSubtitle}>Movies you save will appear here</span>
               </div>
            ) : (
               <div className={styles.gridView}>
                  {myList.map(movie => (
                     <div key={movie.id} className={styles.movieCard} onClick={() => setSelectedMovie(movie)}>
                        <div className={styles.movieCardImg}>
                           <img src={movie.artwork_url} alt={movie.title} loading="lazy" />
                           <div className={styles.moviePlayBtn}><div className={styles.playIconWrap}><i className="ri-play-fill"></i></div></div>
                        </div>
                        <div className={styles.movieCardStaticInfo}>
                           <p className={styles.movieCardTitle}>{movie.title}</p>
                           <p className={styles.movieCardGenres}>{movie.vj_labels?.[0] || 'VJ'}</p>
                        </div>
                     </div>
                  ))}
               </div>
            )}
         </div>
      ) : activeNav === 'dashboard' ? (
         <UserDashboard movies={movies} onMovieClick={(m) => { setSelectedMovie(m); window.scrollTo({ top: 0 }); }} />
      ) : activeNav === 'admin' && isAdmin ? (
         <AdminPanel movies={movies} />
      ) : searchResults ? (
         <div className={styles.filteredSection}>
            <div className={styles.rowHeader}><h3 className={styles.rowTitle}>Search Results ({searchResults.length})</h3></div>
            {searchResults.length === 0 ? (
               <div className={styles.emptyState}><i className="ri-search-eye-line"></i><p>No results for &ldquo;{searchTerm}&rdquo;</p></div>
            ) : (
               <div className={styles.gridView}>
                  {searchResults.map(movie => (
                     <div key={movie.id} className={styles.movieCard} onClick={() => setSelectedMovie(movie)}>
                        <div className={styles.movieCardImg}>
                           <img src={movie.artwork_url} alt={movie.title} loading="lazy" />
                           <div className={styles.moviePlayBtn}><div className={styles.playIconWrap}><i className="ri-play-fill"></i></div></div>
                        </div>
                        <div className={styles.movieCardStaticInfo}>
                           <p className={styles.movieCardTitle}>{movie.title}</p>
                           <p className={styles.movieCardGenres}>{movie.vj_labels?.[0] || 'VJ'}</p>
                        </div>
                     </div>
                  ))}
               </div>
            )}
         </div>
      ) : null}

      {/* ─── Footer ─── */}
      <footer className={styles.footer}>
         <div className={styles.footerGrid}>
            <div className={styles.footerCol}>
               <div className={styles.footerLogo}>
                  <img src="/logo-full.png" alt="LugaBox Pro" className={styles.brandLogo} />
               </div>
               <p>Experience the most premium translated cinematic content. Immerse yourself in stories with unmatched quality and depth.</p>
            </div>
            <div className={styles.footerCol}>
               <h4>Navigation</h4>
               <ul className={styles.footerLinks}>
                  <li><a href="#" onClick={e => { e.preventDefault(); setActiveNav('home'); setSearchTerm(''); window.scrollTo({top:0}); }}>Home</a></li>
                  <li><a href="#" onClick={e => { e.preventDefault(); setActiveNav('movies'); window.scrollTo({top:0}); }}>Movies</a></li>
                  <li><a href="#" onClick={e => { e.preventDefault(); setActiveNav('series'); window.scrollTo({top:0}); }}>Series</a></li>
                  <li><a href="#" onClick={e => { e.preventDefault(); setActiveNav('mylist'); window.scrollTo({top:0}); }}>My List</a></li>
               </ul>
            </div>
            <div className={styles.footerCol}>
               <h4>Legal & Help</h4>
               <ul className={styles.footerLinks}><li><a href="/terms">Terms</a></li><li><a href="/privacy">Privacy</a></li><li><a href="mailto:support@lugabox.com">Support</a></li><li><a href="mailto:contact@lugabox.com">Contact</a></li></ul>
            </div>
            <div className={styles.footerCol}>
               <h4>Get The App</h4>
               <div className={styles.appBtnsContainer}>
                  <button className={styles.appBtnPremium} onClick={() => showToast('Opening App Store...')}><i className="ri-apple-fill"></i><div><span>Download on the</span><strong>App Store</strong></div></button>
                  <button className={styles.appBtnPremium} onClick={() => showToast('Opening Google Play...')}><i className="ri-google-play-fill"></i><div><span>GET IT ON</span><strong>Google Play</strong></div></button>
               </div>
            </div>
         </div>
         <div className={styles.footerBottom}><p>&copy; 2026 LugaBox Premium. Engineered for excellence.</p></div>
      </footer>
    </div>
  );
}

"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Hls from 'hls.js';

import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import UserDashboard from './dashboard/UserDashboard';
import UserSettings from './settings/UserSettings';
import AdminPanel from './admin/AdminPanel';
import AuthModal from './auth/AuthModal';
import ConfirmModal from './common/ConfirmModal';
import styles from './MovieApp.module.css';

// ─── Category ID mapping ───
const CATEGORY_MAP = {
  '1': 'VJ Junior', '2': 'VJ Jingo', '3': 'VJ Mark', '4': 'VJ Emmy',
  '5': 'VJ Kevo', '6': 'Action', '7': 'VJ Ice P', '8': 'Comedy',
  '9': 'Horror', '10': 'Kung Fu', '12': 'Animation', '13': 'Drama',
  '14': 'Series', '15': 'Others'
};

const VJ_LIST = [
  { name: 'VJ Junior', color: 'linear-gradient(135deg, #FF0080, #7928CA)' },
  { name: 'VJ Jingo', color: 'linear-gradient(135deg, #0070f3, #00dfd8)' },
  { name: 'VJ Mark', color: 'linear-gradient(135deg, #f5d100, #f5c518)' },
  { name: 'VJ Emmy', color: 'linear-gradient(135deg, #7928CA, #FF0080)' },
  { name: 'VJ Kevo', color: 'linear-gradient(135deg, #00dfd8, #0070f3)' },
  { name: 'VJ Ice P', color: 'linear-gradient(135deg, #ff4d4d, #f9cb28)' },
];


function groupMoviesBySeries(movies) {
  if (!movies) return [];
  const groups = {};

  // More aggressive patterns to catch Seasons, Episodes, Parts, and Volumes
  const episodePattern = /\s*(?:\(?\s*(?:Season|S|Series|Vol|Volume)\s*\d+.*?\)?|\(?\s*(?:Episode|Ep|Part|Pt|Partie)\s*(?:\d+|[A-Za-z]+).*?\)?|(?:\s+Part\s+\d+)|(?:\s+Ep\s+\d+))\s*/gi;
  // Metadata like (2025 - ...)
  const metaPattern = /\s*(?:\(\s*\d{4}\s*-.*?\))\s*/gi;
  // Suffixes like "- VJ Junior - Luganda"
  const suffixPattern = /\s*(?:-|–|—)?\s*(?:VJ\s+.*?|Luganda|Translated|Full\s+Movie).*?$/gi;

  movies.forEach(m => {
    // Clean title for grouping
    let baseTitle = m.title
      .replace(episodePattern, ' ')
      .replace(metaPattern, ' ')
      .replace(suffixPattern, ' ')
      .replace(/\s+/g, ' ')
      .replace(/[:\-–—\s]+$/, '')
      .trim();
    
    if (!groups[baseTitle]) groups[baseTitle] = [];
    groups[baseTitle].push(m);
  });

  const result = [];

  Object.entries(groups).forEach(([baseTitle, groupItems]) => {
    if (groupItems.length > 1) {
      // Sort episodes: First prioritize episode_number if present, else alphanumeric title
      const sortedEpisodes = [...groupItems].sort((a, b) => {
        if (a.episode_number !== undefined && b.episode_number !== undefined) {
          return a.episode_number - b.episode_number;
        }
        return a.title.localeCompare(b.title, undefined, { numeric: true });
      });
      
      const first = sortedEpisodes[0];
      
      result.push({
        ...first,
        id: `group-${first.id}`,
        title: baseTitle,
        isSeriesGroup: true,
        episodes: sortedEpisodes,
        views: groupItems.reduce((acc, curr) => acc + (curr.views || 0), 0),
        rating: first.rating || '8.5',
        // Merge flags from all items in the group
        isPopular: groupItems.some(m => m.isPopular),
        isRecent: groupItems.some(m => m.isRecent),
        isSeries: groupItems.some(m => m.isSeries),
        isRandom: groupItems.some(m => m.isRandom)
      });

    } else {
      result.push(groupItems[0]);
    }
  });

  // Sort final result by upload date
  return result.sort((a, b) => new Date(b.upload_date || 0) - new Date(a.upload_date || 0));
}

function buildCategoryRows(allGroupedMovies) {
  const genreGroups = {};
  const vjGroups = {};
  
  const popular = allGroupedMovies.filter(m => m.isPopular).slice(0, 15);
  const recent = allGroupedMovies.filter(m => m.isRecent).slice(0, 15);
  const series = allGroupedMovies.filter(m => m.isSeries || m.category_ids?.includes('14')).slice(0, 15);
  const random = allGroupedMovies.filter(m => m.isRandom).slice(0, 15);

  allGroupedMovies.forEach(m => {
    m.category_ids?.forEach(cid => {
      const name = CATEGORY_MAP[cid];
      if (name) {
        if (['VJ Junior','VJ Jingo','VJ Mark','VJ Emmy','VJ Kevo','VJ Ice P'].includes(name)) {
          if (!vjGroups[name]) vjGroups[name] = [];
          vjGroups[name].push(m);
        } else if (!['Others', 'Series'].includes(name)) {
          if (!genreGroups[name]) genreGroups[name] = [];
          genreGroups[name].push(m);
        }
      }
    });
  });

  const rows = [];
  
  if (recent.length > 0) rows.push({ title: "New Releases", icon: "ri-flashlight-fill", movies: recent });
  if (popular.length > 0) rows.push({ title: "Trending Now", icon: "ri-fire-fill", movies: popular });
  if (series.length > 0) rows.push({ title: "Premium TV Series", icon: "ri-tv-line", movies: series });
  if (random.length > 0) rows.push({ title: "Recommended for You", icon: "ri-magic-line", movies: random });

  // Add VJ Rows (Sort by movie count)
  Object.entries(vjGroups)
    .sort((a, b) => b[1].length - a[1].length)
    .forEach(([name, vMovies]) => {
      rows.push({ title: `${name}'s Selection`, icon: "ri-user-star-fill", movies: vMovies.slice(0, 15) });
    });

  // Add Genre Rows
  Object.entries(genreGroups)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 4)
    .forEach(([name, gMovies]) => {
      if (gMovies.length >= 3) rows.push({ title: `${name} Masterpieces`, icon: "ri-film-fill", movies: gMovies.slice(0, 15) });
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
  const hlsRef = useRef(null);


  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState('main');
  const [quality, setQuality] = useState('Auto');

  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const saved = myList && myList.some(m => m.id === movie.id);
  const [buffered, setBuffered] = useState(0);
  const [shareToast, setShareToast] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [sourceIdx, setSourceIdx] = useState(0);
  const [switchingSource, setSwitchingSource] = useState(false);

  const allSources = useMemo(() => {
    const s = [...(currentMedia.video_sources || [])];
    if (currentMedia.video_url && !s.includes(currentMedia.video_url)) {
      s.unshift(currentMedia.video_url);
    }
    return s;
  }, [currentMedia]);

  const activeSource = allSources[sourceIdx] || currentMedia.video_url;


  const genres = movie.category_ids?.map(id => CATEGORY_MAP[id]).filter(Boolean) || ['Action'];
  const [randomizedRelated, setRandomizedRelated] = useState([]);

  useEffect(() => {
    // Randomize only on client to prevent hydration mismatch
    const curated = allMovies
      .filter(m => m.id !== movie.id)
      .sort(() => 0.5 - Math.random())
      .slice(0, 12);
    setRandomizedRelated(curated);
  }, [movie.id, allMovies]);

  /*
  - [x] Update `MovieApp.js` to import and initialize `hls.js`
  - [x] Implement `syncQuality` logic to force specific HLS levels
  - [x] Update Settings UI to trigger manual quality forcing
  - [x] Add "Forced HD" indicator (optional/polish)
  - [x] Verify playback and quality locking in browser
  */

  const relatedMovies = randomizedRelated;

  // Reset error state when movie or episode changes
  useEffect(() => {
    setPlaybackError(false);
    setSourceIdx(0);
    setSwitchingSource(false);
  }, [currentMedia.id, activeEpisodeIdx]);


  // Video event handlers
  const syncHlsQuality = useCallback((hls, targetQuality) => {
    if (!hls || !hls.levels || hls.levels.length === 0) return;
    
    if (targetQuality === 'Auto') {
      hls.currentLevel = -1; // Auto (ABR enabled)
      return;
    }

    // Map quality string to height
    let targetHeight = parseInt(targetQuality);
    if (targetQuality.toLowerCase() === '4k' || targetQuality === '2160p') {
      targetHeight = 2160;
    }

    // Find the best level: 
    // If 4K is requested, take the highest available level.
    // Otherwise, find the level closest to the target height.
    let bestIdx = -1;
    
    if (targetHeight >= 2160) {
      // For 4K/Ultra HD, pick the absolute highest level
      let maxH = -1;
      hls.levels.forEach((level, idx) => {
        if (level.height > maxH) {
          maxH = level.height;
          bestIdx = idx;
        }
      });
    } else {
      // For specific resolutions like 1080p, 720p, etc.
      let closestDiff = Infinity;
      hls.levels.forEach((level, idx) => {
        const diff = Math.abs(level.height - targetHeight);
        if (diff < closestDiff) {
          closestDiff = diff;
          bestIdx = idx;
        }
      });
    }

    if (bestIdx !== -1) {
      hls.currentLevel = bestIdx;
      console.log(`Quality locked to: ${hls.levels[bestIdx].height}p`);
    }

  }, []);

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

  // Initialize HLS
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeSource) return;

    setSwitchingSource(false);

    // Use HLS for .m3u8 files
    if (activeSource.includes('.m3u8')) {

      if (Hls.isSupported()) {
        if (hlsRef.current) hlsRef.current.destroy();
        
        const hls = new Hls({
          startLevel: -1, // Start with Auto to get video playing fast
          capLevelToPlayerSize: false, // Allow HD even if player is small (e.g. windowed)
          debug: false,
        });

        hls.loadSource(activeSource);
        hls.attachMedia(video);
        hlsRef.current = hls;

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          syncHlsQuality(hls, quality);
          if (playing) video.play().catch(() => {});
        });

        hls.on(Hls.Events.ERROR, (event, data) => {
          if (data.fatal) {
            switch (data.type) {
              case Hls.ErrorTypes.NETWORK_ERROR:
                if (sourceIdx < allSources.length - 1) {
                   setSwitchingSource(true);
                   setSourceIdx(prev => prev + 1);
                } else {
                   setPlaybackError(true);
                   hls.destroy();
                }
                break;
              case Hls.ErrorTypes.MEDIA_ERROR:
                hls.recoverMediaError();
                break;
              default:
                if (sourceIdx < allSources.length - 1) {
                   setSwitchingSource(true);
                   setSourceIdx(prev => prev + 1);
                } else {
                   setPlaybackError(true);
                   hls.destroy();
                }
                break;
            }
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Fallback for native HLS (Safari/iOS)
        video.src = activeSource;
      } else {
        if (sourceIdx < allSources.length - 1) {
           setSwitchingSource(true);
           setSourceIdx(prev => prev + 1);
        } else {
           setPlaybackError(true);
        }
      }
    } else {
      // Regular video file
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.src = activeSource;
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeSource]);


  // Sync quality when requested
  useEffect(() => {
    if (hlsRef.current) {
      syncHlsQuality(hlsRef.current, quality);
    }
  }, [quality, syncHlsQuality]);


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
      {switchingSource && (
        <div className={styles.toast}>
          <i className="ri-loader-4-line ri-spin"></i> Trying alternative source...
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
            {playbackError || !activeSource ? (
              <div className={styles.videoErrorCard}>
                <div className={styles.errorIconWrap}><i className="ri-error-warning-line"></i></div>
                <h3>Source Unavailable</h3>
                <p>This movie source is currently undergoing maintenance or is not available in your region. Our team has been notified.</p>
                <div className={styles.errorActions}>
                   <button className={styles.btnRetry} onClick={() => { setPlaybackError(false); window.location.reload(); }}>
                      <i className="ri-refresh-line"></i> Retry
                   </button>
                   <button className={styles.btnReport} onClick={() => { onClose(); }}>
                      Go Back
                   </button>
                </div>
              </div>
            ) : activeSource ? (
              <video
                key={activeSource}

                ref={videoRef}
                className={styles.videoElement}
                onTimeUpdate={onTimeUpdate}
                onLoadedMetadata={onLoadedMeta}
                autoPlay
                onPlay={() => { setPlaying(true); setPlaybackError(false); }}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onError={(e) => {
                   // Only trigger error if not using HLS (which handles its own errors)
                   if (!activeSource?.includes('.m3u8')) {
                      if (sourceIdx < allSources.length - 1) {
                         setSwitchingSource(true);
                         setSourceIdx(prev => prev + 1);
                      } else {
                         setPlaybackError(true); 
                      }
                   }
                }}

                onClick={togglePlay}
                poster={movie.artwork_url}
              />

            ) : (
              <div className={styles.videoPlaceholder} onClick={togglePlay}>
                <img src={movie.artwork_url || null} alt={movie.title} />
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
                  {quality !== 'Auto' && <span className={styles.forcedBadge}>LOCKED {quality === '4k' ? '4K' : quality}</span>}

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
                            {['Auto', '4K', '1080p', '720p', '480p', '360p'].map(q => (
                              <button key={q} className={`${styles.settingsItem} ${quality === q ? styles.settingsActive : ''}`}
                                onClick={() => { setQuality(q); setShowSettings(false); setSettingsTab('main'); }}>
                                <span>{q}</span>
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
                {currentMedia.description || movie.description || 'Enjoy this incredible premium content on LugaBox. Experience cinema like never before with top-quality translations, crisp audio, and stunning visuals. Available in multiple quality options including 4K.'}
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
                    <img src={ep.artwork_url || movie.artwork_url || null} alt={ep.title} loading="lazy" />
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
                    <img src={m.artwork_url || null} alt={m.title} loading="lazy" />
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
                  <img src={movie.artwork_url || null} alt={movie.title} loading="lazy" />
                  {movie.isSeriesGroup && <div className={styles.seriesBadge}>SERIES</div>}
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
                  <img src={movie.artwork_url || null} alt={movie.title} loading="lazy" />
                  {movie.isSeriesGroup && <div className={styles.seriesBadge}>SERIES</div>}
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
          <img src="/logo-full.png" alt="LugaBox" className={styles.brandLogo} />
        </div>
        <div className={styles.loadingSpinner}></div>
        <p className={styles.loadingText}>Loading premium content...</p>
      </div>
    </div>
  );
}

// ─── Live Trending Ticker (Trading Style) ───
function TrendingTicker({ movies, onMovieClick }) {
  const trending = useMemo(() => {
    // Try to get explicit 'isPopular' movies first
    const popular = movies.filter(m => m.isPopular).slice(0, 10);
    // If we have at least 6 popular ones, use them. Otherwise fallback to top slices.
    return popular.length >= 6 ? popular : movies.slice(0, 12);
  }, [movies]);

  if (!trending || trending.length === 0) return null;

  return (
    <div className={styles.tickerContainer}>
      <div className={styles.tickerTrack}>
        {[...trending, ...trending].map((m, i) => (
          <div key={`${m.id}-${i}`} className={styles.tickerItem} onClick={() => onMovieClick(m)}>
            <span className={`${styles.tickerBadge} ${i % 2 === 0 ? styles.badgeHot : styles.badgeNew}`}>
              {i % 2 === 0 ? 'HOT' : 'NEW'}
            </span>
            <span>{m.title}</span>
            <span className={styles.badgeUp}><i className="ri-arrow-right-up-line"></i> +{((m.views % 100) / 10 + 1).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
//  Main App Shell
// ═══════════════════════════════════════

export default function MovieApp({ movies, initialWatchId = null }) {
  const { 
    user, userProfile, isAdmin, loginWithGoogle, 
    signInWithEmail, signUpWithEmail, signOut 
  } = useAuth();
  const { trackWatch, continueWatching, confirmState, showConfirm } = useApp();
  const [hasMounted, setHasMounted] = useState(false);

  const [selectedMovie, setSelectedMovie] = useState(() => {
    if (initialWatchId) {
       return movies?.find(m => String(m.id) === String(initialWatchId)) || null;
    }
    return null;
  });

  useEffect(() => {
    setHasMounted(true);
  }, []);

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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [activeHeroIdx, setActiveHeroIdx] = useState(0);



  const toggleMyList = (movie) => {
    setMyList(prev => prev.some(m => m.id === movie.id) ? prev.filter(m => m.id !== movie.id) : [...prev, movie]);
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };





  const handleExplore = (title) => {
    setActiveNav('movies');
    // If it looks like a VJ name from our list, don't strip anything
    const isVJ = VJ_LIST.some(vj => vj.name === title);
    if (isVJ) {
      setSearchTerm(title);
    } else {
      setSearchTerm(title.replace(' Masterpieces', '').replace('New Releases', ''));
    }
    window.scrollTo({top: 0});
  };

  // ALL hooks MUST come before any conditional return
  useEffect(() => {
    const onScroll = () => setNavScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const allGroupedMovies = useMemo(() => {
    const grouped = groupMoviesBySeries(movies || []);
    if (typeof window !== 'undefined') window.allMovies = grouped;
    return grouped;
  }, [movies]);

  const categoryRows = useMemo(() => buildCategoryRows(allGroupedMovies), [allGroupedMovies]);

  const heroMovies = useMemo(() => {
    if (!allGroupedMovies.length) return [];
    // Sort by views and take top 5 for the hero carousel
    return [...allGroupedMovies].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  }, [allGroupedMovies]);

  // Nav filter + search
  const filteredByNav = useMemo(() => 
    activeNav === 'home' ? null
    : activeNav === 'series' ? allGroupedMovies.filter(m => m.category_ids?.includes('14') || m.isSeriesGroup)
    : null,
  [activeNav, allGroupedMovies]);

  const searchResults = useMemo(() => 
    searchTerm.trim()
    ? allGroupedMovies.filter(m => {
        const q = searchTerm.toLowerCase();
        return m.title?.toLowerCase().includes(q) || m.vj_labels?.some(v => v.toLowerCase().includes(q));
      })
    : null,
  [searchTerm, allGroupedMovies]);

  const showingFilteredContent = searchResults || filteredByNav;

  // Hero Carousel Timer
  useEffect(() => {
    if (!heroMovies.length || showingFilteredContent || activeNav !== 'home') return;
    const interval = setInterval(() => {
      setActiveHeroIdx(prev => (prev + 1) % heroMovies.length);
    }, 8000);
    return () => clearInterval(interval);
  }, [heroMovies.length, showingFilteredContent, activeNav]);

  // Smart dynamic image pickers for Topics
  const getTopicImg = useCallback((term) => {
    const movieMatch = allGroupedMovies?.find(m => m.category_ids?.some(cid => (CATEGORY_MAP[cid] || '').toLowerCase().includes(term.toLowerCase())));
    return movieMatch?.artwork_url || allGroupedMovies?.[0]?.artwork_url;
  }, [allGroupedMovies]);

  const topicCards = useMemo(() => [
    { title: 'Blockbusters', subtitle: 'Explore Now', bg: 'linear-gradient(135deg, #1f1c2c, #928dab)', icon: 'ri-vip-crown-fill', img: getTopicImg('Action') },
    { title: 'Action TV', subtitle: 'Watch Live', bg: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)', icon: 'ri-sword-fill', img: getTopicImg('Action') },
    { title: 'Comedy Geniuses', subtitle: 'Laugh Out Loud', bg: 'linear-gradient(135deg, #23074d, #cc5333)', icon: 'ri-emotion-laugh-fill', img: getTopicImg('Comedy') },
    { title: 'Sci-Fi Worlds', subtitle: 'Beyond Reality', bg: 'linear-gradient(135deg, #093028, #237A57)', icon: 'ri-rocket-2-fill', img: getTopicImg('Horror') },
  ], [getTopicImg]);

  // Loading state — AFTER all hooks
  if (!hasMounted || !movies || movies.length === 0) {
    return <LoadingSkeleton />;
  }

  // Pin 'Top Gun' to the Hero banner as explicitly requested
  const currentHero = allGroupedMovies.find(m => m.title?.toLowerCase().includes('top gun')) || allGroupedMovies[0] || null;


  // ─── If a movie is selected, show full-page YouTube-style player ───
  if (selectedMovie) {
    return (
      <MoviePlayerPage
        movie={selectedMovie}
        allMovies={allGroupedMovies}
        myList={myList}
        toggleMyList={toggleMyList}
        onClose={() => setSelectedMovie(null)}
        onMovieClick={(m) => { setSelectedMovie(m); window.scrollTo({ top: 0 }); }}
      />
    );
  }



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

      {/* ─── Side Drawer ─── */}
      <div className={`${styles.sideDrawerOverlay} ${drawerOpen ? styles.drawerOverlayActive : ''}`} onClick={() => setDrawerOpen(false)}></div>
      <aside className={`${styles.sideDrawer} ${drawerOpen ? styles.sideDrawerOpen : ''}`}>
        <div className={styles.drawerHeader}>
          <button className={styles.iconBtn} onClick={() => setDrawerOpen(false)}><i className="ri-menu-line"></i></button>
          <div className={styles.brandWrapper} onClick={() => { setActiveNav('home'); setDrawerOpen(false); }}>
            <img src="/icon.png" alt="Icon" className={styles.navIcon} />
            <span className={styles.brandText}>LugaBox</span>
          </div>
        </div>
        <div className={styles.drawerLinks}>
          <div className={`${activeNav === 'home' ? styles.drawerLinkActive : styles.drawerLink}`} onClick={() => { setActiveNav('home'); setDrawerOpen(false); }}>
            <i className="ri-home-5-line"></i> <span>Home</span>
          </div>
          <div className={`${activeNav === 'movies' ? styles.drawerLinkActive : styles.drawerLink}`} onClick={() => { setActiveNav('movies'); setDrawerOpen(false); }}>
            <i className="ri-film-line"></i> <span>Movies</span>
          </div>
          <div className={`${activeNav === 'series' ? styles.drawerLinkActive : styles.drawerLink}`} onClick={() => { setActiveNav('series'); setDrawerOpen(false); }}>
            <i className="ri-tv-line"></i> <span>Series</span>
          </div>
          <div className={`${activeNav === 'mylist' ? styles.drawerLinkActive : styles.drawerLink}`} onClick={() => { setActiveNav('mylist'); setDrawerOpen(false); }}>
            <i className="ri-heart-line"></i> <span>My List</span>
          </div>
          <hr className={styles.drawerSeparator} />
          {user ? (
            <>
              <div className={`${activeNav === 'dashboard' ? styles.drawerLinkActive : styles.drawerLink}`} onClick={() => { setActiveNav('dashboard'); setDrawerOpen(false); }}>
                <i className="ri-layout-grid-line"></i> <span>Dashboard</span>
              </div>
              {isAdmin && (
                <div className={`${activeNav === 'admin' ? styles.drawerLinkActive : styles.drawerLink}`} onClick={() => { setActiveNav('admin'); setDrawerOpen(false); }}>
                  <i className="ri-shield-user-line"></i> <span>Admin Panel</span>
                </div>
              )}
              <div className={styles.drawerLink} onClick={() => { 
                showConfirm({
                  title: 'Sign Out',
                  message: 'Are you sure you want to sign out of LugaBox?',
                  onConfirm: () => { signOut(); setDrawerOpen(false); setActiveNav('home'); },
                  icon: 'ri-logout-box-r-line'
                });
              }}>
                <i className="ri-logout-box-r-line"></i> <span>Sign Out</span>
              </div>
            </>
          ) : (
             <div className={styles.drawerLink} onClick={() => { setShowAuthModal(true); setDrawerOpen(false); }}>
                <i className="ri-user-add-line"></i> <span>Sign In</span>
             </div>
          )}
        </div>
      </aside>

      {/* ─── Auth Modal (Premium) ─── */}
      <AuthModal 
        isOpen={showAuthModal} 
        onClose={() => setShowAuthModal(false)}
        onToast={showToast}
      />

      {/* ─── Navbar ─── */}
      <nav className={`${styles.navbar} ${navScrolled ? styles.scrolled : ''}`}>
        <div className={styles.navLeft}>
          <button className={styles.iconBtn} onClick={() => setDrawerOpen(true)}><i className="ri-menu-line"></i></button>
          <div className={styles.brandWrapper} onClick={() => { setActiveNav('home'); setSearchTerm(''); setSelectedMovie(null); }}>
            <img src="/icon.png" alt="Icon" className={styles.navIcon} />
            <span className={styles.brandText}>LugaBox</span>
          </div>
        </div>

        <div className={styles.navCenter}>
          <div className={styles.searchBox}>
            <i className="ri-search-line"></i>
            <input type="text" placeholder="Search for movies, actors, VJs..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
        </div>

        <div className={styles.navRight}>
          {user ? (
             <div className={styles.navUserActions}>
               <button className={styles.iconBtn} onClick={() => setActiveNav('dashboard')} title="Settings">
                 <i className="ri-settings-4-line"></i>
               </button>
               <button className={styles.iconBtn} onClick={() => { 
                 showConfirm({
                   title: 'Sign Out',
                   message: 'Are you sure you want to sign out?',
                   onConfirm: () => { signOut(); setActiveNav('home'); },
                   icon: 'ri-logout-box-r-line'
                 });
               }} title="Sign Out">
                 <i className="ri-logout-box-r-line"></i>
               </button>
               <div className={styles.navAvatarWrapper} onClick={() => setActiveNav('dashboard')}>
                 <img 
                   src={userProfile?.avatar_url || user?.user_metadata?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.email)}&background=7c3aed&color=fff`} 
                   alt="Profile" 
                   className={styles.navAvatar} 
                 />
               </div>
             </div>
          ) : (
             <button className={styles.btnSignIn} onClick={() => setShowAuthModal(true)}>
                <i className="ri-user-received-line"></i> Sign In
             </button>
          )}
        </div>
      </nav>
      
      {/* ─── Trending Ticker ─── */}
      {activeNav === 'home' && (
        <TrendingTicker movies={allGroupedMovies} onMovieClick={setSelectedMovie} />
      )}


      {/* ─── Hero Carousel ─── */}
      {!showingFilteredContent && activeNav === 'home' && heroMovies.length > 0 && (
        <section className={styles.hero}>
          {heroMovies.map((hero, idx) => (
            <div 
              key={hero.id} 
              className={`${styles.heroSlide} ${idx === activeHeroIdx ? styles.heroActive : ''}`}
              style={{ backgroundImage: `url(${hero.artwork_url})` }}
            >
              <div className={styles.heroOverlay}></div>
              <div className={styles.heroInfo}>
                <div className={styles.heroBadges}>
                   <span className={styles.badgeImdb}><i className="ri-star-fill"></i> {hero.rating || '9.0'}</span>
                   <span className={styles.badgeGradient}>Trending Now</span>
                   <span className={styles.badgeSolid}>4K</span>
                   <span className={styles.badgeOutline}>{hero.upload_date?.substring(0,4) || '2025'}</span>
                </div>
                <h2 className={styles.heroTitle}>{hero.title}</h2>
                <p className={styles.heroDesc}>
                   {hero.description || 'Dive into an unforgettable journey translated by top VJs in incredible 4K. Always 100% free on LugaBox.'}
                </p>
                <div className={styles.heroActions}>
                  <div className={styles.heroBtnGroup}>
                    <button className={styles.btnPlayHero} onClick={() => setSelectedMovie(hero)}>
                      <i className="ri-play-fill"></i> Watch Now
                    </button>
                    <button className={styles.btnMoreHero} onClick={() => setSelectedMovie(hero)}>
                      Details
                    </button>
                    <button className={styles.btnSquareLg} title="Add to list" onClick={() => toggleMyList(hero)}>
                      <i className={myList.some(m => m.id === hero.id) ? "ri-check-line" : "ri-add-line"}></i>
                    </button>
                  </div>

                  {/* Carousel Dots - Integrated into Actions row */}
                  <div className={styles.heroDots}>
                    {heroMovies.map((_, i) => (
                      <div 
                        key={i} 
                        className={`${styles.heroDot} ${i === activeHeroIdx ? styles.heroDotActive : ''}`}
                        onClick={() => setActiveHeroIdx(i)}
                      ></div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}


        </section>
      )}

      {/* ─── VJ Rolling Marquee (Animated) ─── */}
      {!showingFilteredContent && activeNav === 'home' && (
        <section className={styles.vjRollingRow}>
          <div className={styles.vjMarquee}>
            {[...VJ_LIST, ...VJ_LIST, ...VJ_LIST].map((vj, idx) => (
              <div 
                key={`${vj.name}-${idx}`} 
                className={styles.vjCard}
                onClick={() => handleExplore(vj.name)}
              >
                <div className={styles.vjGlow}></div>
                <div className={styles.vjActiveDot}></div>
                <div className={styles.vjAvatar} style={{ background: vj.color }}>
                  {vj.name.split(' ').map(n => n[0]).join('')}
                </div>
                <span className={styles.vjName}>{vj.name}</span>
              </div>
            ))}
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
           <Top10Row movies={allGroupedMovies} onMovieClick={setSelectedMovie} />
           {categoryRows.map(row => (
              <MovieRow key={row.title} title={row.title} icon={row.icon} movies={row.movies} onMovieClick={setSelectedMovie} onExplore={handleExplore} />
           ))}
         </>
      ) : activeNav === 'movies' ? (
         <div className={styles.filteredSection}>
            <div className={styles.rowHeader}><h3 className={styles.rowTitle}><i className="ri-movie-2-line"></i> All Movies ({allGroupedMovies.length})</h3></div>
            <div className={styles.gridView}>
               {allGroupedMovies.map(movie => (
                  <div key={movie.id} className={styles.movieCard} onClick={() => setSelectedMovie(movie)}>
                     <div className={styles.movieCardImg}>
                        <img src={movie.artwork_url || null} alt={movie.title} loading="lazy" />
                        {movie.isSeriesGroup && <div className={styles.seriesBadge}>SERIES</div>}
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
            <div className={styles.rowHeader}><h3 className={styles.rowTitle}><i className="ri-tv-2-line"></i> TV Series ({(filteredByNav || []).length})</h3></div>
            {(!filteredByNav || filteredByNav.length === 0) ? (
               <div className={styles.emptyState}><i className="ri-tv-2-line"></i><p>No series found yet</p></div>
            ) : (
               <div className={styles.gridView}>
                  {filteredByNav.map(movie => (
                     <div key={movie.id} className={styles.movieCard} onClick={() => setSelectedMovie(movie)}>
                        <div className={styles.movieCardImg}>
                           <img src={movie.artwork_url || null} alt={movie.title} loading="lazy" />
                           {movie.isSeriesGroup && <div className={styles.seriesBadge}>SERIES</div>}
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
                  {groupMoviesBySeries(myList).map(movie => (
                     <div key={movie.id} className={styles.movieCard} onClick={() => setSelectedMovie(movie)}>
                        <div className={styles.movieCardImg}>
                           <img src={movie.artwork_url || null} alt={movie.title} loading="lazy" />
                           {movie.isSeriesGroup && <div className={styles.seriesBadge}>SERIES</div>}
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
         <UserDashboard 
            movies={allGroupedMovies} 
            onMovieClick={(m) => { setSelectedMovie(m); window.scrollTo({ top: 0 }); }} 
            onHome={() => { setActiveNav('home'); setSearchTerm(''); window.scrollTo({ top: 0 }); }}
         />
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
                           <img src={movie.artwork_url || null} alt={movie.title} loading="lazy" />
                           {movie.isSeriesGroup && <div className={styles.seriesBadge}>SERIES</div>}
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
               <div className={styles.brandWrapper}>
                  <img src="/icon.png" alt="Icon" className={styles.navIcon} />
                  <span className={styles.brandText}>LugaBox</span>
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
               <ul className={styles.footerLinks}>
                 <li><a href="/terms">Terms</a></li>
                 <li><a href="/privacy">Privacy</a></li>
                 <li><a href="mailto:support@lugabox.com">Support</a></li>
                 <li><a href="/admin/login" style={{ color: '#8b5cf6', fontWeight: 600 }}>Staff Portal</a></li>
               </ul>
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

      {/* ─── Global Custom Modals ─── */}
      <ConfirmModal 
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.confirmText}
        cancelText={confirmState.cancelText}
        onConfirm={confirmState.onConfirm}
        onCancel={confirmState.onCancel}
        icon={confirmState.icon}
      />
    </div>
  );
}

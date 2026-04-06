"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/utils/supabase';
import { useAuth } from './AuthContext';

const AppContext = createContext({});

export const AppProvider = ({ children }) => {
  const { user } = useAuth();
  const lastUserId = useRef(null);
  const [watchHistory, setWatchHistory] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [subscriptions, setSubscriptions] = useState([]);
  const [userLikes, setUserLikes] = useState([]);

  // ─── Global Pop Card System ───
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    onConfirm: () => {},
    onCancel: () => {},
    icon: 'ri-question-line'
  });

  const showConfirm = useCallback(({ title, message, confirmText, cancelText, onConfirm, onCancel, icon }) => {
    setConfirmState({
      isOpen: true,
      title: title || 'Confirm Action',
      message: message || 'Are you sure you want to proceed?',
      confirmText: confirmText || 'Confirm',
      cancelText: cancelText || 'Cancel',
      onConfirm: () => { onConfirm?.(); setConfirmState(prev => ({ ...prev, isOpen: false })); },
      onCancel: () => { onCancel?.(); setConfirmState(prev => ({ ...prev, isOpen: false })); },
      icon: icon || 'ri-question-line'
    });
  }, []);

  // ─── Fetch user data from Supabase ───
  const loadUserData = useCallback(async () => {
    // If no user, or user changed to null, wipe all state immediately
    if (!user) {
      if (lastUserId.current !== null) {
        setWatchHistory([]);
        setFavorites([]);
        setNotifications([]);
        setUnreadCount(0);
        setSubscriptions([]);
        setUserLikes([]);
        lastUserId.current = null;
      }
      return;
    }

    // If user is same as last time, don't re-fetch everything
    if (user.id === lastUserId.current) return;
    
    // Mark this user as being loaded
    lastUserId.current = user.id;

    try {
      const [histRes, favRes, notifRes, subRes, likesRes] = await Promise.allSettled([
        supabase.from('watch_history').select('*').eq('user_id', user.id).order('watched_at', { ascending: false }).limit(50),
        supabase.from('favorites').select('*').eq('user_id', user.id).order('added_at', { ascending: false }),
        supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(30),
        supabase.from('user_subscriptions').select('*').eq('user_id', user.id),
        supabase.from('user_likes').select('*').eq('user_id', user.id),
      ]);
      if (histRes.status === 'fulfilled' && histRes.value.data) setWatchHistory(histRes.value.data);
      if (favRes.status === 'fulfilled' && favRes.value.data) setFavorites(favRes.value.data);
      if (notifRes.status === 'fulfilled' && notifRes.value.data) {
        setNotifications(notifRes.value.data);
        setUnreadCount(notifRes.value.data.filter(n => !n.read).length);
      }
      if (subRes.status === 'fulfilled' && subRes.value.data) setSubscriptions(subRes.value.data);
      if (likesRes.status === 'fulfilled' && likesRes.value.data) setUserLikes(likesRes.value.data);
    } catch (e) {
      console.warn('Data load failed:', e);
    }
  }, [user]);

  useEffect(() => { 
    loadUserData(); 
  }, [loadUserData]);

  // ─── Watch History ───
  const trackWatch = useCallback(async (movie, progressSeconds, durationSeconds) => {
    if (!user || !movie) return;
    const record = {
      user_id: user.id,
      movie_id: String(movie.id),
      movie_title: movie.title,
      artwork_url: movie.artwork_url,
      progress_seconds: Math.floor(progressSeconds),
      duration_seconds: Math.floor(durationSeconds),
      completed: durationSeconds > 0 && progressSeconds / durationSeconds > 0.9,
      watched_at: new Date().toISOString(),
    };
    try {
      await supabase.from('watch_history').upsert(record, { onConflict: 'user_id,movie_id' });
      setWatchHistory(prev => {
        const filtered = prev.filter(h => h.movie_id !== String(movie.id));
        return [record, ...filtered];
      });
    } catch (e) { /* silent */ }
  }, [user]);

  const continueWatching = watchHistory.filter(h => !h.completed && h.progress_seconds > 30);
  const recentlyViewed = watchHistory.slice(0, 10);

  // ─── Favorites ───
  const toggleFavorite = useCallback(async (movie) => {
    if (!user || !movie) return;
    const movieId = String(movie.id);
    const exists = favorites.some(f => f.movie_id === movieId);
    try {
      if (exists) {
        await supabase.from('favorites').delete().eq('user_id', user.id).eq('movie_id', movieId);
        setFavorites(prev => prev.filter(f => f.movie_id !== movieId));
      } else {
        const record = {
          user_id: user.id,
          movie_id: movieId,
          movie_title: movie.title,
          artwork_url: movie.artwork_url,
          added_at: new Date().toISOString(),
        };
        await supabase.from('favorites').insert(record);
        setFavorites(prev => [record, ...prev]);
      }
    } catch (e) { /* silent */ }
  }, [user, favorites]);

  const isFavorite = useCallback((movieId) => {
    return favorites.some(f => f.movie_id === String(movieId));
  }, [favorites]);

  // ─── Notifications ───
  const markNotificationRead = useCallback(async (notifId) => {
    try {
      await supabase.from('notifications').update({ read: true }).eq('id', notifId);
      setNotifications(prev => prev.map(n => n.id === notifId ? { ...n, read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (e) { /* silent */ }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    try {
      await supabase.from('notifications').update({ read: true }).eq('user_id', user.id).eq('read', false);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (e) { /* silent */ }
  }, [user]);

  // ─── Content Reports ───
  const submitReport = useCallback(async (movieId, movieTitle, reason = 'broken', description = '') => {
    if (!user) return { error: 'Not authenticated' };
    try {
      const { data, error } = await supabase.from('content_reports').insert({
        user_id: user.id,
        movie_id: String(movieId),
        movie_title: movieTitle,
        reason,
        description,
      }).select().single();
      return { data, error };
    } catch (e) {
      return { error: e.message };
    }
  }, [user]);

  // ─── VJ Subscriptions ───
  const subscribeToVJ = useCallback(async (vjName) => {
    if (!user || !vjName) return;
    const exists = subscriptions.some(s => s.vj_name === vjName);
    try {
      if (exists) {
        await supabase.from('user_subscriptions').delete().eq('user_id', user.id).eq('vj_name', vjName);
        setSubscriptions(prev => prev.filter(s => s.vj_name !== vjName));
      } else {
        const record = { user_id: user.id, vj_name: vjName, subscribed_at: new Date().toISOString() };
        await supabase.from('user_subscriptions').insert(record);
        setSubscriptions(prev => [...prev, record]);
      }
    } catch (e) { /* silent */ }
  }, [user, subscriptions]);

  const isSubscribed = useCallback((vjName) => {
    return subscriptions.some(s => s.vj_name === vjName);
  }, [subscriptions]);

  // ─── Likes / Dislikes ───
  const toggleLike = useCallback(async (movieId, isLike) => {
    if (!user) return;
    const mid = String(movieId);
    const existing = userLikes.find(l => l.movie_id === mid);
    try {
      if (existing && existing.is_like === isLike) {
        // Un-like / un-dislike
        await supabase.from('user_likes').delete().eq('user_id', user.id).eq('movie_id', mid);
        setUserLikes(prev => prev.filter(l => l.movie_id !== mid));
      } else if (existing) {
        // Switch from like to dislike or vice versa
        await supabase.from('user_likes').update({ is_like: isLike }).eq('user_id', user.id).eq('movie_id', mid);
        setUserLikes(prev => prev.map(l => l.movie_id === mid ? { ...l, is_like: isLike } : l));
      } else {
        // New like/dislike
        const record = { user_id: user.id, movie_id: mid, is_like: isLike };
        await supabase.from('user_likes').insert(record);
        setUserLikes(prev => [...prev, record]);
      }
    } catch (e) { /* silent */ }
  }, [user, userLikes]);

  const getLikeStatus = useCallback((movieId) => {
    const entry = userLikes.find(l => l.movie_id === String(movieId));
    if (!entry) return null; // no opinion
    return entry.is_like ? 'liked' : 'disliked';
  }, [userLikes]);

  // ─── Computed Analytics ───
  const totalWatchTime = watchHistory.reduce((acc, h) => acc + (h.progress_seconds || 0), 0);
  const moviesCompleted = watchHistory.filter(h => h.completed).length;
  const completionRate = watchHistory.length > 0 ? Math.round((moviesCompleted / watchHistory.length) * 100) : 0;

  return (
    <AppContext.Provider value={{
      watchHistory, continueWatching, recentlyViewed,
      favorites, toggleFavorite, isFavorite,
      notifications, unreadCount, markNotificationRead, markAllNotificationsRead,
      trackWatch, loadUserData,
      totalWatchTime, moviesCompleted, completionRate,
      submitReport,
      subscriptions, subscribeToVJ, isSubscribed,
      userLikes, toggleLike, getLikeStatus,
      confirmState, showConfirm
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);

"use client";

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/utils/supabase';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const isAdmin = userProfile?.role === 'admin';
  const isModerator = userProfile?.role === 'moderator' || isAdmin;

  const fetchProfile = useCallback(async (userId) => {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (error && error.code === 'PGRST116') {
        // Profile doesn't exist yet — will be created by trigger
        return null;
      }
      if (data) setUserProfile(data);
      return data;
    } catch (e) {
      console.warn('Profile fetch failed:', e);
      return null;
    }
  }, []);

  const updateProfile = useCallback(async (updates) => {
    if (!user) return { data: null, error: 'Not authenticated' };
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .upsert({ id: user.id, ...updates, updated_at: new Date().toISOString() })
        .select()
        .single();
      if (!error && data) setUserProfile(data);
      return { data, error };
    } catch (e) {
      return { data: null, error: e };
    }
  }, [user]);

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) await fetchProfile(currentUser.id);
      setLoading(false);
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      
      if (currentUser && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
        // Fetch existing profile
        const profile = await fetchProfile(currentUser.id);
        
        // If profile exists but is missing metadata, or if it's a new Google sign-in, sync it
        const googleMeta = currentUser.user_metadata;
        if (googleMeta && (!profile || !profile.display_name || !profile.avatar_url)) {
          const updates = {
            id: currentUser.id,
            display_name: profile?.display_name || googleMeta.full_name || googleMeta.name,
            avatar_url: profile?.avatar_url || googleMeta.avatar_url || googleMeta.picture,
            updated_at: new Date().toISOString(),
          };
          
          const { data: updatedProfile } = await supabase.from('user_profiles').upsert(updates).select().single();
          if (updatedProfile) setUserProfile(updatedProfile);
        }
      } else if (event === 'SIGNED_OUT') {
        setUserProfile(null);
        setUser(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  const loginWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    });
    if (error) throw error;
  };

  const signOut = async () => {
    try {
      setUserProfile(null);
      setUser(null);
      await supabase.auth.signOut();
    } catch (e) {
      console.error('Sign out error:', e);
    }
  };

  const signInWithEmail = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const signUpWithEmail = async (email, password, full_name) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name }
      }
    });
    if (error) throw error;
    return data;
  };

  const resetPassword = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${typeof window !== 'undefined' ? window.location.origin : ''}/`,
    });
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{
      user, userProfile, loading, isAdmin, isModerator,
      loginWithGoogle, signOut, updateProfile, fetchProfile,
      signInWithEmail, signUpWithEmail, resetPassword
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

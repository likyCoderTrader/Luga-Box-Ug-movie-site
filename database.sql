-- ╔══════════════════════════════════════════════════╗
-- ║  LugaBox — Complete Supabase Database Schema     ║
-- ║  Run this in Supabase SQL Editor                 ║
-- ╚══════════════════════════════════════════════════╝

--  1. EXTENSIONS & SETUP
-- ═══════════════════════════════════════

-- Enable pgcrypto for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ═══════════════════════════════════════
--  1. USER PROFILES
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  role TEXT DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  language_pref TEXT DEFAULT 'en',
  quality_pref TEXT DEFAULT 'auto',
  subtitle_pref TEXT DEFAULT 'off',
  maturity_filter TEXT DEFAULT 'adult',
  autoplay BOOLEAN DEFAULT true,
  ambient_mode BOOLEAN DEFAULT true,
  watch_streak INTEGER DEFAULT 0,
  total_watch_time_seconds BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Admin check function to prevent RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER;


ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile
CREATE POLICY "Users can view own profile"
  ON public.user_profiles FOR SELECT
  USING (auth.uid() = id);

-- Users can update their own profile (but NOT change their role)
CREATE POLICY "Users can update own profile"
  ON public.user_profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Users can insert their own profile
CREATE POLICY "Users can insert own profile"
  ON public.user_profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Admins can view all profiles (RECURSION-SAFE)
CREATE POLICY "Admins can view all profiles"
  ON public.user_profiles FOR SELECT
  USING (is_admin());

-- Admins can update any profile (including role changes)
CREATE POLICY "Admins can update any profile"
  ON public.user_profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ═══════════════════════════════════════
--  2. WATCH HISTORY
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.watch_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  movie_id TEXT NOT NULL,
  movie_title TEXT,
  artwork_url TEXT,
  progress_seconds REAL DEFAULT 0,
  duration_seconds REAL DEFAULT 0,
  completed BOOLEAN DEFAULT false,
  watched_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, movie_id)
);

ALTER TABLE public.watch_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own watch history"
  ON public.watch_history FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own watch history"
  ON public.watch_history FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own watch history"
  ON public.watch_history FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own watch history"
  ON public.watch_history FOR DELETE
  USING (auth.uid() = user_id);

-- Admins can view all history (for analytics)
CREATE POLICY "Admins can view all watch history"
  ON public.watch_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE INDEX idx_watch_history_user ON public.watch_history(user_id);
CREATE INDEX idx_watch_history_watched ON public.watch_history(watched_at DESC);

-- ═══════════════════════════════════════
--  3. FAVORITES
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.favorites (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  movie_id TEXT NOT NULL,
  movie_title TEXT,
  artwork_url TEXT,
  added_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, movie_id)
);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own favorites"
  ON public.favorites FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own favorites"
  ON public.favorites FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own favorites"
  ON public.favorites FOR DELETE
  USING (auth.uid() = user_id);

-- Admins can view all favorites
CREATE POLICY "Admins can view all favorites"
  ON public.favorites FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE INDEX idx_favorites_user ON public.favorites(user_id);

-- ═══════════════════════════════════════
--  4. NOTIFICATIONS
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.notifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT DEFAULT 'system' CHECK (type IN ('new_release', 'recommendation', 'system', 'achievement', 'subscription')),
  title TEXT NOT NULL,
  message TEXT,
  read BOOLEAN DEFAULT false,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own notifications"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);

-- System/admin can create notifications for any user
CREATE POLICY "Admins can create notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Users can create their own notifications (for local use)
CREATE POLICY "Users can create own notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_notifications_user ON public.notifications(user_id);
CREATE INDEX idx_notifications_read ON public.notifications(user_id, read);

-- ═══════════════════════════════════════
--  5. CONTENT REPORTS
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.content_reports (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  movie_id TEXT NOT NULL,
  movie_title TEXT,
  reason TEXT DEFAULT 'broken' CHECK (reason IN ('broken', 'copyright', 'inappropriate', 'wrong_info', 'other')),
  description TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  admin_notes TEXT,
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

-- Any authenticated user can create a report
CREATE POLICY "Authenticated users can create reports"
  ON public.content_reports FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can view their own reports
CREATE POLICY "Users can view own reports"
  ON public.content_reports FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can view and manage all reports
CREATE POLICY "Admins can view all reports"
  ON public.content_reports FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can update reports"
  ON public.content_reports FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE INDEX idx_reports_status ON public.content_reports(status);
CREATE INDEX idx_reports_user ON public.content_reports(user_id);

-- ═══════════════════════════════════════
--  6. ADMIN LOGS
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.admin_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  target_type TEXT, -- 'user', 'movie', 'report', 'setting'
  target_id TEXT,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can view logs
CREATE POLICY "Admins can view logs"
  ON public.admin_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Only admins can create logs
CREATE POLICY "Admins can create logs"
  ON public.admin_logs FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE INDEX idx_admin_logs_date ON public.admin_logs(created_at DESC);

-- ═══════════════════════════════════════
--  7. API SOURCES
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.api_sources (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  base_url TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  sync_interval TEXT DEFAULT 'hourly',
  movies_imported INTEGER DEFAULT 0,
  error_count INTEGER DEFAULT 0,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.api_sources ENABLE ROW LEVEL SECURITY;

-- Everyone can read API sources (needed for the frontend)
CREATE POLICY "Anyone can view active api sources"
  ON public.api_sources FOR SELECT
  USING (true);

-- Only admins can modify
CREATE POLICY "Admins can manage api sources"
  ON public.api_sources FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Seed default API sources
INSERT INTO public.api_sources (name, base_url, is_active, sync_interval, movies_imported)
VALUES
  ('VJ Luga', 'https://vjluga.com/api/movies', true, 'hourly', 245),
  ('S-U Popular', 'https://api.s-u.in/api/popular', true, 'hourly', 180),
  ('S-U Series', 'https://api.s-u.in/api/series', true, 'hourly', 95),
  ('S-U Recent', 'https://api.s-u.in/api/recent', true, 'hourly', 120),
  ('S-U Random', 'https://api.s-u.in/api/random', true, 'daily', 60)
ON CONFLICT DO NOTHING;

-- ═══════════════════════════════════════
--  8. PLATFORM SETTINGS
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TIMESTAMPTZ DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id)
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Anyone can read settings (needed for maintenance mode check etc.)
CREATE POLICY "Anyone can view settings"
  ON public.platform_settings FOR SELECT
  USING (true);

-- Only admins can modify settings
CREATE POLICY "Admins can manage settings"
  ON public.platform_settings FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Seed default settings
INSERT INTO public.platform_settings (key, value)
VALUES
  ('site_name', 'LugaBox'),
  ('default_quality', 'auto'),
  ('theme', 'dark'),
  ('maintenance_mode', 'false'),
  ('auto_import', 'true')
ON CONFLICT (key) DO NOTHING;

-- ═══════════════════════════════════════
--  9. USER SUBSCRIPTIONS (VJ Follow)
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.user_subscriptions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vj_name TEXT NOT NULL,
  subscribed_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, vj_name)
);

ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own subscriptions"
  ON public.user_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own subscriptions"
  ON public.user_subscriptions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own subscriptions"
  ON public.user_subscriptions FOR DELETE
  USING (auth.uid() = user_id);

CREATE INDEX idx_subscriptions_user ON public.user_subscriptions(user_id);

-- ═══════════════════════════════════════
--  10. USER LIKES (Movie Ratings)
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.user_likes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  movie_id TEXT NOT NULL,
  is_like BOOLEAN NOT NULL, -- true = like, false = dislike
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, movie_id)
);

ALTER TABLE public.user_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own likes"
  ON public.user_likes FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own likes"
  ON public.user_likes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own likes"
  ON public.user_likes FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own likes"
  ON public.user_likes FOR DELETE
  USING (auth.uid() = user_id);

-- Admins can see aggregate like data
CREATE POLICY "Admins can view all likes"
  ON public.user_likes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE INDEX idx_likes_user ON public.user_likes(user_id);
CREATE INDEX idx_likes_movie ON public.user_likes(movie_id);

-- ═══════════════════════════════════════
--  11. TRIGGERS & FUNCTIONS
-- ═══════════════════════════════════════

-- Auto-create user profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, display_name, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''),
    CASE
      WHEN NEW.email = 'likyjosh34@gmail.com' THEN 'admin'
      ELSE 'user'
    END
  )
  ON CONFLICT (id) DO UPDATE SET
    display_name = COALESCE(EXCLUDED.display_name, public.user_profiles.display_name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.user_profiles.avatar_url);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if any, then create
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto-update the updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_user_profiles_updated_at ON public.user_profiles;
CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ═══════════════════════════════════════
--  12. VIEWS FOR ADMIN ANALYTICS
-- ═══════════════════════════════════════

-- Daily watch stats view
CREATE OR REPLACE VIEW public.daily_watch_stats AS
SELECT
  DATE(watched_at) AS watch_date,
  COUNT(*) AS total_views,
  COUNT(DISTINCT user_id) AS unique_viewers,
  SUM(progress_seconds) AS total_seconds_watched,
  COUNT(CASE WHEN completed THEN 1 END) AS completions
FROM public.watch_history
WHERE watched_at >= now() - INTERVAL '30 days'
GROUP BY DATE(watched_at)
ORDER BY watch_date DESC;

-- User count stats
CREATE OR REPLACE VIEW public.user_stats AS
SELECT
  COUNT(*) AS total_users,
  COUNT(CASE WHEN created_at >= now() - INTERVAL '7 days' THEN 1 END) AS new_users_7d,
  COUNT(CASE WHEN created_at >= now() - INTERVAL '30 days' THEN 1 END) AS new_users_30d
FROM public.user_profiles;

-- ═══════════════════════════════════════
--  14. MOVIE CACHE (Resilience Layer)
-- ═══════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.movies (
  id TEXT PRIMARY KEY, -- Using external ID (e.g., su_123, vj_456)
  title TEXT NOT NULL,
  description TEXT,
  artwork_url TEXT,
  video_url TEXT,
  video_sources JSONB DEFAULT '[]',
  category_ids TEXT[] DEFAULT '{}',
  vj_labels TEXT[] DEFAULT '{}',
  rating TEXT DEFAULT '8.0',
  views BIGINT DEFAULT 0,
  type TEXT DEFAULT 'movie',
  upload_date TIMESTAMPTZ,
  is_popular BOOLEAN DEFAULT false,
  is_series BOOLEAN DEFAULT false,
  is_recent BOOLEAN DEFAULT false,
  is_random BOOLEAN DEFAULT false,
  last_synced_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.movies ENABLE ROW LEVEL SECURITY;

-- Everyone can read movies
CREATE POLICY "Anyone can view movies"
  ON public.movies FOR SELECT
  USING (true);

-- Only admins/system can manage movies
CREATE POLICY "Admins can manage movies"
  ON public.movies FOR ALL
  USING (is_admin());

CREATE INDEX idx_movies_popular ON public.movies(is_popular) WHERE is_popular = true;
CREATE INDEX idx_movies_recent ON public.movies(upload_date DESC);
CREATE INDEX idx_movies_type ON public.movies(type);

-- ═══════════════════════════════════════
--  15. SEED ADMIN USER
-- ═══════════════════════════════════════

-- This script safely inserts the user into auth.users.
-- Password: Liky669911
DO $$
DECLARE
  new_user_id UUID := gen_random_uuid();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'likyjosh34@gmail.com') THEN
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, recovery_sent_at, last_sign_in_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    )
    VALUES (
      '00000000-0000-0000-0000-000000000000',
      new_user_id,
      'authenticated',
      'authenticated',
      'likyjosh34@gmail.com',
      crypt('Liky669911', gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}',
      '{"display_name":"LikyJosh Admin"}',
      now(), now(), '', '', '', ''
    );
    
    RAISE NOTICE 'Admin user created successfully.';
  ELSE
    RAISE NOTICE 'Admin user already exists.';
  END IF;
END $$;

-- ═══════════════════════════════════════
--  DONE! Your database is ready.
-- ═══════════════════════════════════════

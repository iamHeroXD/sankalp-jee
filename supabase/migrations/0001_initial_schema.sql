-- Sankalp JEE Competitive Focus Platform
-- Migration 0001: Core Schema, Constraints, and Indexes

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (public-safe user info, subject to privacy toggles)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  username_lower TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  avatar_seed TEXT NOT NULL DEFAULT 'sankalp',
  bio TEXT NOT NULL DEFAULT '',
  state TEXT NULL,
  preferred_theme TEXT NOT NULL DEFAULT 'dark' CHECK (preferred_theme IN ('dark', 'light')),
  daily_target_minutes INTEGER NOT NULL DEFAULT 240 CHECK (daily_target_minutes BETWEEN 30 AND 960),
  total_xp INTEGER NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  level TEXT NOT NULL DEFAULT 'Beginner' CHECK (
    level IN ('Beginner', 'Focused Aspirant', 'Consistent Aspirant', 'Focus Master', 'Elite Aspirant')
  ),
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_study_date DATE NULL,
  is_leaderboard_public BOOLEAN NOT NULL DEFAULT true,
  is_profile_public BOOLEAN NOT NULL DEFAULT true,
  onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT username_format_chk CHECK (username ~ '^[a-zA-Z0-9_]{3,20}$'),
  CONSTRAINT username_lower_chk CHECK (username_lower = LOWER(username))
);

CREATE INDEX IF NOT EXISTS idx_profiles_username_lower ON public.profiles(username_lower);
CREATE INDEX IF NOT EXISTS idx_profiles_state ON public.profiles(state) WHERE state IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_profiles_leaderboard_public ON public.profiles(is_leaderboard_public);

-- 2. Private Auth Identities (Service-role only: opaque internal email & recovery hash)
CREATE TABLE IF NOT EXISTS public.auth_identities (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username_lower TEXT NOT NULL UNIQUE,
  internal_email TEXT NOT NULL UNIQUE,
  recovery_key_hash TEXT NOT NULL,
  recovery_key_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Server-side Rate Limit Buckets (Service-role only)
CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Exam Profiles
CREATE TABLE IF NOT EXISTS public.exam_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_exam TEXT NOT NULL DEFAULT 'Both' CHECK (target_exam IN ('JEE Main', 'JEE Advanced', 'Both')),
  attempt_year INTEGER NOT NULL DEFAULT 2027 CHECK (attempt_year BETWEEN 2025 AND 2035),
  focus_subjects TEXT[] NOT NULL DEFAULT ARRAY['Physics', 'Chemistry', 'Mathematics'],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Subjects
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_code TEXT NOT NULL,
  accent_token TEXT NOT NULL DEFAULT '#D6A45C',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Chapters
CREATE TABLE IF NOT EXISTS public.chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  branch TEXT NULL,
  exam_scope TEXT NOT NULL DEFAULT 'Both' CHECK (exam_scope IN ('JEE Main', 'JEE Advanced', 'Both')),
  syllabus_note TEXT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (subject_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_chapters_subject_active ON public.chapters(subject_id, is_active, display_order);

-- 7. Study Rooms (created before study_sessions for FK reference)
CREATE TABLE IF NOT EXISTS public.study_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 3 AND 60),
  description TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  invite_code TEXT NOT NULL UNIQUE,
  subject_id UUID NULL REFERENCES public.subjects(id) ON DELETE SET NULL,
  daily_target_minutes INTEGER NOT NULL DEFAULT 180 CHECK (daily_target_minutes BETWEEN 30 AND 720),
  max_members INTEGER NOT NULL DEFAULT 50 CHECK (max_members BETWEEN 2 AND 200),
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_study_rooms_visibility ON public.study_rooms(visibility, is_archived, created_at DESC);

-- 8. Room Members
CREATE TABLE IF NOT EXISTS public.room_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.study_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'moderator', 'member')),
  is_focusing BOOLEAN NOT NULL DEFAULT false,
  current_subject TEXT NULL,
  session_minutes_in_room INTEGER NOT NULL DEFAULT 0 CHECK (session_minutes_in_room >= 0),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (room_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_room_members_user ON public.room_members(user_id);
CREATE INDEX IF NOT EXISTS idx_room_members_room ON public.room_members(room_id, is_focusing DESC);

-- 9. Study Sessions
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  chapter_id UUID NULL REFERENCES public.chapters(id) ON DELETE SET NULL,
  room_id UUID NULL REFERENCES public.study_rooms(id) ON DELETE SET NULL,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('Learning', 'Problem solving', 'Revision', 'Mock test', 'Practice')),
  timer_mode TEXT NOT NULL CHECK (timer_mode IN ('stopwatch', 'pomodoro', 'deep_focus', 'extended', 'custom')),
  planned_duration_seconds INTEGER NULL CHECK (planned_duration_seconds IS NULL OR (planned_duration_seconds BETWEEN 60 AND 21600)),
  personal_goal TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'cancelled')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  active_segment_started_at TIMESTAMPTZ NULL,
  paused_at TIMESTAMPTZ NULL,
  ended_at TIMESTAMPTZ NULL,
  accumulated_seconds INTEGER NOT NULL DEFAULT 0 CHECK (accumulated_seconds >= 0),
  validated_seconds INTEGER NOT NULL DEFAULT 0 CHECK (validated_seconds >= 0),
  xp_awarded INTEGER NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  is_flagged BOOLEAN NOT NULL DEFAULT false,
  flag_reason TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce single active/paused session per user at database level
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_open_session_per_user
  ON public.study_sessions(user_id)
  WHERE status IN ('active', 'paused');

CREATE INDEX IF NOT EXISTS idx_study_sessions_user_status ON public.study_sessions(user_id, status, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_completed ON public.study_sessions(user_id, ended_at DESC) WHERE status = 'completed';

-- 10. Daily Stats
CREATE TABLE IF NOT EXISTS public.daily_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stat_date DATE NOT NULL,
  total_seconds INTEGER NOT NULL DEFAULT 0 CHECK (total_seconds >= 0),
  eligible_seconds INTEGER NOT NULL DEFAULT 0 CHECK (eligible_seconds >= 0),
  session_count INTEGER NOT NULL DEFAULT 0 CHECK (session_count >= 0),
  physics_seconds INTEGER NOT NULL DEFAULT 0 CHECK (physics_seconds >= 0),
  chemistry_seconds INTEGER NOT NULL DEFAULT 0 CHECK (chemistry_seconds >= 0),
  mathematics_seconds INTEGER NOT NULL DEFAULT 0 CHECK (mathematics_seconds >= 0),
  target_minutes INTEGER NOT NULL DEFAULT 240,
  goal_met BOOLEAN NOT NULL DEFAULT false,
  goal_xp_awarded BOOLEAN NOT NULL DEFAULT false,
  xp_earned INTEGER NOT NULL DEFAULT 0 CHECK (xp_earned >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, stat_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_stats_user_date ON public.daily_stats(user_id, stat_date DESC);

-- 11. Challenges
CREATE TABLE IF NOT EXISTS public.challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  challenge_type TEXT NOT NULL CHECK (challenge_type IN ('daily', 'weekly')),
  metric_type TEXT NOT NULL CHECK (
    metric_type IN (
      'subject_sessions',
      'subject_minutes',
      'total_sessions',
      'total_minutes',
      'daily_goal_met',
      'all_subjects_studied',
      'active_days',
      'revision_sessions'
    )
  ),
  subject_slug TEXT NULL,
  activity_type TEXT NULL,
  goal_value INTEGER NOT NULL CHECK (goal_value > 0),
  xp_reward INTEGER NOT NULL CHECK (xp_reward > 0),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_challenges_active ON public.challenges(is_active, challenge_type, start_date, end_date);

-- 12. User Challenges
CREATE TABLE IF NOT EXISTS public.user_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  period_key TEXT NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0),
  is_completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ NULL,
  reward_claimed BOOLEAN NOT NULL DEFAULT false,
  reward_claimed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, challenge_id, period_key)
);

CREATE INDEX IF NOT EXISTS idx_user_challenges_user ON public.user_challenges(user_id, period_key);

-- 13. XP Transactions (Immutable ledger, server-only writes)
CREATE TABLE IF NOT EXISTS public.xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK (amount > 0),
  source_type TEXT NOT NULL CHECK (source_type IN ('session', 'daily_goal', 'challenge', 'achievement')),
  source_id UUID NULL,
  description TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xp_transactions_user_created ON public.xp_transactions(user_id, created_at DESC);

-- 14. Achievements
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  icon_name TEXT NOT NULL DEFAULT 'Award',
  criteria_type TEXT NOT NULL,
  criteria_value INTEGER NOT NULL CHECK (criteria_value > 0),
  xp_reward INTEGER NOT NULL DEFAULT 0 CHECK (xp_reward >= 0),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- 15. User Achievements
CREATE TABLE IF NOT EXISTS public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS idx_user_achievements_user ON public.user_achievements(user_id);

-- 16. Friendships
CREATE TABLE IF NOT EXISTS public.friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (requester_id <> addressee_id),
  UNIQUE (requester_id, addressee_id)
);

CREATE INDEX IF NOT EXISTS idx_friendships_users ON public.friendships(requester_id, addressee_id, status);

-- 17. Leaderboard Entries (supports all_time, weekly, monthly periods and snapshots)
CREATE TABLE IF NOT EXISTS public.leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_type TEXT NOT NULL CHECK (period_type IN ('all_time', 'weekly', 'monthly')),
  period_key TEXT NOT NULL,
  focus_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  consistency_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  challenge_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  balance_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  competitive_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  total_xp INTEGER NOT NULL DEFAULT 0,
  validated_minutes INTEGER NOT NULL DEFAULT 0,
  rank_position INTEGER NULL,
  previous_rank INTEGER NULL,
  snapshot_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, period_type, period_key)
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_period_score
  ON public.leaderboard_entries(period_type, period_key, competitive_score DESC, total_xp DESC);

-- 18. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('xp', 'challenge', 'achievement', 'room', 'friend', 'system')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);

-- 19. Reports
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('room', 'user', 'session')),
  target_id UUID NOT NULL,
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 120),
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. Platform Configs (Server-side configurable weights & XP values)
CREATE TABLE IF NOT EXISTS public.platform_configs (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_exam_profiles_updated_at BEFORE UPDATE ON public.exam_profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_study_rooms_updated_at BEFORE UPDATE ON public.study_rooms FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_study_sessions_updated_at BEFORE UPDATE ON public.study_sessions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_daily_stats_updated_at BEFORE UPDATE ON public.daily_stats FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_user_challenges_updated_at BEFORE UPDATE ON public.user_challenges FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_friendships_updated_at BEFORE UPDATE ON public.friendships FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_leaderboard_entries_updated_at BEFORE UPDATE ON public.leaderboard_entries FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

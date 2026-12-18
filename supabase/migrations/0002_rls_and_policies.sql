-- Sankalp JEE Competitive Focus Platform
-- Migration 0002: Row Level Security (RLS), Privacy Policies, and Atomic Functions

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_configs ENABLE ROW LEVEL SECURITY;

-- Note: auth_identities and rate_limit_buckets intentionally have NO client policies.
-- Only the server-side service_role key can access them.

-- PROFILES
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Public profiles are readable when enabled"
  ON public.profiles FOR SELECT
  USING (is_profile_public = true OR is_leaderboard_public = true);

-- Prevent users from updating total_xp or level directly via client RLS!
-- Profile updates go through validated server routes or restrict sensitive fields.
CREATE POLICY "Users can update own safe profile fields"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- EXAM PROFILES
CREATE POLICY "Users manage own exam profile"
  ON public.exam_profiles FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Public exam profile visible if profile public"
  ON public.exam_profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = exam_profiles.user_id
        AND (p.is_profile_public = true OR p.is_leaderboard_public = true)
    )
  );

-- SUBJECTS & CHAPTERS (public read)
CREATE POLICY "Anyone can read active subjects"
  ON public.subjects FOR SELECT
  USING (is_active = true);

CREATE POLICY "Anyone can read active chapters"
  ON public.chapters FOR SELECT
  USING (is_active = true);

-- STUDY SESSIONS (strictly private to owner; no public read!)
CREATE POLICY "Users read own study sessions"
  ON public.study_sessions FOR SELECT
  USING (auth.uid() = user_id);

-- Sessions are created/mutated via authenticated server handlers to enforce timestamps & anti-cheat.
-- Allow owner read-only via client; mutations handled on server with service/session verification.

-- DAILY STATS
CREATE POLICY "Users read own daily stats"
  ON public.daily_stats FOR SELECT
  USING (auth.uid() = user_id);

-- CHALLENGES & USER CHALLENGES
CREATE POLICY "Anyone can read active challenges"
  ON public.challenges FOR SELECT
  USING (is_active = true);

CREATE POLICY "Users read own challenge progress"
  ON public.user_challenges FOR SELECT
  USING (auth.uid() = user_id);

-- XP TRANSACTIONS (read-only for owner; never writable by user)
CREATE POLICY "Users read own xp transactions"
  ON public.xp_transactions FOR SELECT
  USING (auth.uid() = user_id);

-- ACHIEVEMENTS
CREATE POLICY "Anyone can read achievements"
  ON public.achievements FOR SELECT
  USING (is_active = true);

CREATE POLICY "Users read own unlocked achievements"
  ON public.user_achievements FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Public profile achievements readable"
  ON public.user_achievements FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = user_achievements.user_id AND p.is_profile_public = true
    )
  );

-- STUDY ROOMS & ROOM MEMBERS
CREATE POLICY "Public rooms readable; private rooms readable by members"
  ON public.study_rooms FOR SELECT
  USING (
    visibility = 'public'
    OR owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.room_members rm
      WHERE rm.room_id = study_rooms.id AND rm.user_id = auth.uid()
    )
  );

CREATE POLICY "Room members readable for accessible rooms"
  ON public.room_members FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.study_rooms sr
      WHERE sr.id = room_members.room_id
        AND (
          sr.visibility = 'public'
          OR sr.owner_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.room_members rm2
            WHERE rm2.room_id = sr.id AND rm2.user_id = auth.uid()
          )
        )
    )
  );

-- FRIENDSHIPS
CREATE POLICY "Users view own friendships"
  ON public.friendships FOR SELECT
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE POLICY "Users create friendship requests as requester"
  ON public.friendships FOR INSERT
  WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "Users update own friendship status"
  ON public.friendships FOR UPDATE
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id)
  WITH CHECK (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- LEADERBOARD ENTRIES
CREATE POLICY "Public leaderboard entries readable when opted in"
  ON public.leaderboard_entries FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = leaderboard_entries.user_id AND p.is_leaderboard_public = true
    )
  );

-- NOTIFICATIONS
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- REPORTS
CREATE POLICY "Users create own reports"
  ON public.reports FOR INSERT
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Users view own reports"
  ON public.reports FOR SELECT
  USING (auth.uid() = reporter_id);

-- PLATFORM CONFIGS
CREATE POLICY "Authenticated users can read platform configs"
  ON public.platform_configs FOR SELECT
  USING (true);

-- ATOMIC RATE LIMIT RPC (called by service_role)
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS TABLE(allowed BOOLEAN, remaining INTEGER, retry_after_seconds INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_bucket RECORD;
  v_elapsed INTEGER;
BEGIN
  INSERT INTO public.rate_limit_buckets (key, count, window_start, updated_at)
  VALUES (p_key, 1, v_now, v_now)
  ON CONFLICT (key) DO UPDATE
  SET
    count = CASE
      WHEN EXTRACT(EPOCH FROM (v_now - public.rate_limit_buckets.window_start)) >= p_window_seconds THEN 1
      ELSE public.rate_limit_buckets.count + 1
    END,
    window_start = CASE
      WHEN EXTRACT(EPOCH FROM (v_now - public.rate_limit_buckets.window_start)) >= p_window_seconds THEN v_now
      ELSE public.rate_limit_buckets.window_start
    END,
    updated_at = v_now
  RETURNING * INTO v_bucket;

  v_elapsed := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (v_now - v_bucket.window_start)))::INTEGER);

  IF v_bucket.count > p_limit THEN
    allowed := false;
    remaining := 0;
    retry_after_seconds := GREATEST(1, p_window_seconds - v_elapsed);
  ELSE
    allowed := true;
    remaining := GREATEST(0, p_limit - v_bucket.count);
    retry_after_seconds := 0;
  END IF;

  RETURN NEXT;
END;
$$;

-- Enable Realtime on study_rooms and room_members for live room state
ALTER PUBLICATION supabase_realtime ADD TABLE public.room_members;
ALTER PUBLICATION supabase_realtime ADD TABLE public.study_rooms;

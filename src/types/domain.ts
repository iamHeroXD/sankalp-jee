export type ThemeMode = "dark" | "light";
export type TargetExam = "JEE Main" | "JEE Advanced" | "Both";
export type StudyActivity =
  | "Learning"
  | "Problem solving"
  | "Revision"
  | "Mock test"
  | "Practice";

export type TimerMode = "stopwatch" | "pomodoro" | "deep_focus" | "extended" | "custom";

export type SessionStatus = "active" | "paused" | "completed" | "cancelled";

export type AspirantLevel =
  | "Beginner"
  | "Focused Aspirant"
  | "Consistent Aspirant"
  | "Focus Master"
  | "Elite Aspirant";

export interface Profile {
  id: string;
  username: string;
  username_lower: string;
  display_name: string;
  avatar_seed: string;
  bio: string;
  state: string | null;
  preferred_theme: ThemeMode;
  daily_target_minutes: number;
  total_xp: number;
  level: AspirantLevel;
  current_streak: number;
  longest_streak: number;
  last_study_date: string | null;
  is_leaderboard_public: boolean;
  is_profile_public: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExamProfile {
  user_id: string;
  target_exam: TargetExam;
  attempt_year: number;
  focus_subjects: string[];
}

export interface SubjectRecord {
  id: string;
  slug: string;
  name: string;
  short_code: string;
  accent_token: string;
  display_order: number;
  is_active: boolean;
}

export interface ChapterRecord {
  id: string;
  subject_id: string;
  slug: string;
  name: string;
  branch: string | null;
  exam_scope: TargetExam;
  syllabus_note: string | null;
  display_order: number;
  is_active: boolean;
}

export interface StudySessionRecord {
  id: string;
  user_id: string;
  subject_id: string;
  chapter_id: string | null;
  room_id: string | null;
  activity_type: StudyActivity;
  timer_mode: TimerMode;
  planned_duration_seconds: number | null;
  personal_goal: string;
  notes: string;
  status: SessionStatus;
  started_at: string;
  active_segment_started_at: string | null;
  paused_at: string | null;
  ended_at: string | null;
  accumulated_seconds: number;
  validated_seconds: number;
  xp_awarded: number;
  is_flagged: boolean;
  flag_reason: string | null;
  subject?: Pick<SubjectRecord, "id" | "slug" | "name" | "short_code" | "accent_token"> | null;
  chapter?: Pick<ChapterRecord, "id" | "slug" | "name" | "branch"> | null;
}

export interface DailyStatRecord {
  id: string;
  user_id: string;
  stat_date: string;
  total_seconds: number;
  eligible_seconds: number;
  session_count: number;
  physics_seconds: number;
  chemistry_seconds: number;
  mathematics_seconds: number;
  target_minutes: number;
  goal_met: boolean;
  goal_xp_awarded: boolean;
  xp_earned: number;
}

export interface ChallengeRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  challenge_type: "daily" | "weekly";
  metric_type: string;
  subject_slug: string | null;
  activity_type: string | null;
  goal_value: number;
  xp_reward: number;
  start_date: string;
  end_date: string;
  progress: number;
  is_completed: boolean;
  reward_claimed: boolean;
  period_key: string;
}

export interface AchievementRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon_name: string;
  criteria_type: string;
  criteria_value: number;
  xp_reward: number;
  unlocked: boolean;
  unlocked_at: string | null;
}

export interface LeaderboardRow {
  rank: number;
  previous_rank: number | null;
  rank_delta: number;
  user_id: string;
  username: string;
  display_name: string;
  avatar_seed: string;
  state: string | null;
  target_exam: TargetExam;
  level: AspirantLevel;
  total_xp: number;
  competitive_score: number;
  validated_minutes: number;
  is_current_user?: boolean;
}

export interface StudyRoomRecord {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  visibility: "public" | "private";
  invite_code: string;
  subject_id: string | null;
  daily_target_minutes: number;
  max_members: number;
  is_archived: boolean;
  created_at: string;
  subject_name?: string | null;
  member_count?: number;
  active_focus_count?: number;
}

export interface RoomMemberRecord {
  id: string;
  room_id: string;
  user_id: string;
  role: "owner" | "moderator" | "member";
  is_focusing: boolean;
  current_subject: string | null;
  session_minutes_in_room: number;
  joined_at: string;
  last_active_at: string;
  profile?: {
    username: string;
    display_name: string;
    avatar_seed: string;
    level: AspirantLevel;
  };
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: "xp" | "challenge" | "achievement" | "room" | "friend" | "system";
  title: string;
  body: string;
  href: string | null;
  is_read: boolean;
  created_at: string;
}

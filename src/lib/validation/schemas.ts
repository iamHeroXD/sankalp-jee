import { z } from "zod";
import { EXAM_OPTIONS, INDIAN_STATES_AND_UTS, STUDY_ACTIVITIES } from "@/constants/jee";

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(20, "Username must be at most 20 characters.")
  .regex(USERNAME_REGEX, "Username can only contain letters, numbers, and underscores.");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.")
  .refine((val) => /[A-Za-z]/.test(val), "Password must include at least one letter.")
  .refine((val) => /[0-9]/.test(val), "Password must include at least one number.");

export const signupSchema = z
  .object({
    username: usernameSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, "Password is required.").max(128),
});

export const recoverAccountSchema = z
  .object({
    username: usernameSchema,
    recoveryKey: z
      .string()
      .trim()
      .min(10, "Enter your valid recovery key.")
      .max(64),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const onboardingSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(40, "Display name must be under 40 characters."),
  targetExam: z.enum(EXAM_OPTIONS as [string, ...string[]]),
  attemptYear: z.coerce.number().int().min(2025).max(2035),
  state: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || INDIAN_STATES_AND_UTS.includes(val), "Select a valid Indian state or UT."),
  dailyTargetMinutes: z.coerce
    .number()
    .int()
    .min(30, "Daily target must be at least 30 minutes.")
    .max(720, "Daily target cannot exceed 12 hours (720 minutes)."),
  preferredTheme: z.enum(["dark", "light"]),
  focusSubjects: z
    .array(z.enum(["Physics", "Chemistry", "Mathematics"]))
    .min(1, "Select at least one subject."),
});

export const profileSettingsSchema = z.object({
  displayName: z.string().trim().min(2).max(40),
  bio: z.string().trim().max(240).optional().default(""),
  state: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || INDIAN_STATES_AND_UTS.includes(val), "Select a valid Indian state or UT."),
  dailyTargetMinutes: z.coerce.number().int().min(30).max(720),
  preferredTheme: z.enum(["dark", "light"]),
  isLeaderboardPublic: z.boolean(),
  isProfilePublic: z.boolean(),
  targetExam: z.enum(EXAM_OPTIONS as [string, ...string[]]),
  attemptYear: z.coerce.number().int().min(2025).max(2035),
});

export const startSessionSchema = z.object({
  subjectId: z.string().uuid("Select a valid subject."),
  chapterId: z.string().uuid().optional().nullable(),
  roomId: z.string().uuid().optional().nullable(),
  activityType: z.enum(STUDY_ACTIVITIES as [string, ...string[]]),
  timerMode: z.enum(["stopwatch", "pomodoro", "deep_focus", "extended", "custom"]),
  plannedDurationMinutes: z.coerce.number().int().min(1).max(360).optional().nullable(),
  personalGoal: z.string().trim().max(160).optional().default(""),
});

export const finishSessionSchema = z.object({
  sessionId: z.string().uuid(),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const sessionIdSchema = z.object({
  sessionId: z.string().uuid(),
});

export const createRoomSchema = z.object({
  name: z.string().trim().min(3, "Room name must be at least 3 characters.").max(60),
  description: z.string().trim().max(240).optional().default(""),
  visibility: z.enum(["public", "private"]),
  subjectId: z.string().uuid().optional().nullable(),
  dailyTargetMinutes: z.coerce.number().int().min(30).max(720).default(180),
  maxMembers: z.coerce.number().int().min(2).max(200).default(50),
});

export const joinRoomSchema = z.object({
  roomId: z.string().uuid().optional(),
  inviteCode: z.string().trim().min(4).max(24).optional(),
});

export const reportSchema = z.object({
  targetType: z.enum(["room", "user", "session"]),
  targetId: z.string().uuid(),
  reason: z.string().trim().min(3).max(120),
  details: z.string().trim().max(500).optional().default(""),
});

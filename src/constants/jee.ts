import type { AspirantLevel, StudyActivity, TargetExam, TimerMode } from "@/types/domain";

export const EXAM_OPTIONS: TargetExam[] = ["JEE Main", "JEE Advanced", "Both"];

export const STUDY_ACTIVITIES: StudyActivity[] = [
  "Learning",
  "Problem solving",
  "Revision",
  "Mock test",
  "Practice",
];

export const TIMER_PRESETS: Record<
  TimerMode,
  {
    label: string;
    description: string;
    focusMinutes: number | null;
    breakMinutes: number;
  }
> = {
  pomodoro: {
    label: "Pomodoro",
    description: "25m focus / 5m break",
    focusMinutes: 25,
    breakMinutes: 5,
  },
  deep_focus: {
    label: "Deep Focus",
    description: "50m focus / 10m break",
    focusMinutes: 50,
    breakMinutes: 10,
  },
  extended: {
    label: "Extended",
    description: "90m focus / 15m break",
    focusMinutes: 90,
    breakMinutes: 15,
  },
  stopwatch: {
    label: "Stopwatch",
    description: "Open-ended session",
    focusMinutes: null,
    breakMinutes: 5,
  },
  custom: {
    label: "Custom",
    description: "Set your own duration",
    focusMinutes: 45,
    breakMinutes: 10,
  },
};

export function getConfigurableAttemptYears(referenceDate: Date = new Date()): number[] {
  const currentYear = referenceDate.getFullYear();
  return [currentYear, currentYear + 1, currentYear + 2, currentYear + 3];
}

export const INDIAN_STATES_AND_UTS: string[] = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

export const LEVEL_THRESHOLDS: { level: AspirantLevel; minXp: number; nextXp: number | null }[] = [
  { level: "Beginner", minXp: 0, nextXp: 250 },
  { level: "Focused Aspirant", minXp: 250, nextXp: 1000 },
  { level: "Consistent Aspirant", minXp: 1000, nextXp: 3000 },
  { level: "Focus Master", minXp: 3000, nextXp: 7500 },
  { level: "Elite Aspirant", minXp: 7500, nextXp: null },
];

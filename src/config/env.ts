import { loadApiConfig } from '@/api/client/apiConfig';

const apiConfig = loadApiConfig();

export const appConfig = {
  apiUrl: apiConfig.baseUrl,
} as const;

/**
 * Build-time switch for Voice v1. Only the exact string "true" enables it; anything else,
 * including a missing variable, keeps voice off. Read at call time so tests can change it.
 */
export function isVoiceBuildEnabled(): boolean {
  return process.env.EXPO_PUBLIC_VOICE_ENABLED === 'true';
}

/**
 * Build-time switch for the reminder engine (NTF). Only the exact string "true" enables it; anything
 * else, including a missing variable, keeps it off. Read by the reminder runtime (NTF-N2).
 */
export function isRemindersBuildEnabled(): boolean {
  return process.env.EXPO_PUBLIC_REMINDERS_ENABLED === 'true';
}

/**
 * Build-time switch for Programs. Only the exact string "true" enables it; anything else, including
 * a missing variable, keeps it off. The server has its own switch, `PROGRAMS_ENABLED`.
 */
export function isProgramsBuildEnabled(): boolean {
  return process.env.EXPO_PUBLIC_PROGRAMS_ENABLED === 'true';
}

/**
 * Build-time switch for Water. Only the exact string "true" enables it; anything else, including a
 * missing variable, keeps it off. The server has its own switch, `WATER_ENABLED`.
 */
export function isWaterBuildEnabled(): boolean {
  return process.env.EXPO_PUBLIC_WATER_ENABLED === 'true';
}

/**
 * Build-time switch for Workout. Only the exact string "true" enables it; anything else, including
 * a missing variable, keeps it off. The server has its own switch, `WORKOUT_ENABLED`.
 */
export function isWorkoutBuildEnabled(): boolean {
  return process.env.EXPO_PUBLIC_WORKOUT_ENABLED === 'true';
}

/**
 * Build-time switch for Focus. Only the exact string "true" enables it; anything else, including a
 * missing variable, keeps it off. The server has its own switch, `FOCUS_ENABLED`.
 */
export function isFocusBuildEnabled(): boolean {
  return process.env.EXPO_PUBLIC_FOCUS_ENABLED === 'true';
}

/**
 * Build-time switch for Review. Only the exact string "true" enables it; anything else, including a
 * missing variable, keeps it off. The server has its own switch, `REVIEW_ENABLED`.
 */
export function isReviewBuildEnabled(): boolean {
  return process.env.EXPO_PUBLIC_REVIEW_ENABLED === 'true';
}

/**
 * Build-time switch for the new Today (one coach, the sun and My day). Only the exact string "true"
 * enables it; anything else, including a missing variable, keeps the Today people know.
 */
export function isNewTodayBuildEnabled(): boolean {
  return process.env.EXPO_PUBLIC_NEW_TODAY_ENABLED === 'true';
}

/**
 * Build-time switch for the Profile page. Only the exact string "true" enables it; anything else,
 * including a missing variable, keeps the small Profile panel. The server has its own switch,
 * `PROFILE_ENABLED`.
 */
export function isProfileBuildEnabled(): boolean {
  return process.env.EXPO_PUBLIC_PROFILE_ENABLED === 'true';
}

/** Where questions go. Missing or not an address: the rows that write to us stay hidden. */
export function supportEmail(): string | undefined {
  const value = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim();
  return value && /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(value) ? value : undefined;
}

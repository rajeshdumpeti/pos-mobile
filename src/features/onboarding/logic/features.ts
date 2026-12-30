import {
  isFocusBuildEnabled,
  isFoodBuildEnabled,
  isProfileBuildEnabled,
  isRemindersBuildEnabled,
  isReviewBuildEnabled,
  isVoiceBuildEnabled,
  isWaterBuildEnabled,
  isWorkoutBuildEnabled,
} from '@/config/env';
import type { Features } from './steps';

/** What this build has. Read when it is needed, so tests can change it. */
export const buildFeatures = (): Features => ({
  voice: isVoiceBuildEnabled(),
  workout: isWorkoutBuildEnabled(),
  water: isWaterBuildEnabled(),
  focus: isFocusBuildEnabled(),
  food: isFoodBuildEnabled(),
  review: isReviewBuildEnabled(),
  // Without the Profile page nobody could change these choices later.
  reminders: isRemindersBuildEnabled() && isProfileBuildEnabled(),
});

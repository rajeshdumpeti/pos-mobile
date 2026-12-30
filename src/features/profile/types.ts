import type { WeightUnit } from '@/features/workout/types';

export type Profile = {
  display_name: string;
  email: string;
  /** Null until units were chosen. */
  weight_unit: WeightUnit | null;
  /** False for somebody who joined with Google. An older server does not say it. */
  has_password?: boolean;
  google_connected?: boolean;
};
/** How somebody proves it is really them before the account is deleted. */
export type DeletionProof = { password: string } | { google_id_token: string };
export type ProfileChange = Partial<Pick<Profile, 'display_name'>> & { weight_unit?: WeightUnit };

/** What an account holds, in numbers only. */
export type DeletionSummary = {
  tasks: number;
  workouts: number;
  water_days: number;
  focus_minutes: number;
  reviews: number;
  programs: number;
  /** An older server does not count it. */
  food_days?: number;
};

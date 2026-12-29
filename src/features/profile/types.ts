import type { WeightUnit } from '@/features/workout/types';

export type Profile = {
  display_name: string;
  email: string;
  /** Null until units were chosen. */
  weight_unit: WeightUnit | null;
};
export type ProfileChange = Partial<Pick<Profile, 'display_name'>> & { weight_unit?: WeightUnit };

/** What an account holds, in numbers only. */
export type DeletionSummary = {
  tasks: number;
  workouts: number;
  water_days: number;
  focus_minutes: number;
  reviews: number;
  programs: number;
};

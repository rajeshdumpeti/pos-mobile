import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];
export type WorkoutOverview = Schemas['WorkoutOverviewResponse'];
export type WorkoutPlan = Schemas['WorkoutPlanResponse'];
export type PlanSession = Schemas['PlanSessionResponse'];
export type PlanExercise = PlanSession['exercises'][number];
export type Workout = Schemas['WorkoutResponse'];
export type WorkoutEntry = Workout['entries'][number];
export type WorkoutSet = WorkoutEntry['sets'][number];
export type DayChoice = Schemas['DayChoiceResponse'];
export type NextTarget = Schemas['NextTargetResponse'];
export type RestNote = Schemas['RestNoteResponse'];
export type RestFeeling = Schemas['RestFeeling'];
export type DayChange = Schemas['ChangeDaysRequest']['changes'][number];
export type NextTargetValues = Pick<
  Schemas['SaveNextTargetRequest'],
  'target_amount' | 'load_grams'
>;
export type WorkoutPage = Schemas['WorkoutHistoryResponse'];
export type SaveWorkoutBody = Schemas['SaveWorkoutRequest'];
export type SavePlanBody = Schemas['SavePlanRequest'];
export type Measure = Schemas['Measure'];
export type Area = Schemas['Area'];
export type Goal = Schemas['Goal'];
export type Experience = Schemas['Experience'];
export type WeightUnit = Schemas['WeightUnit'];

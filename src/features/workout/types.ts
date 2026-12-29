import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];
/** A server from before day setups does not send them. Then a day can't be prepared. */
export type WorkoutOverview = Omit<Schemas['WorkoutOverviewResponse'], 'day_setups'> & {
  day_setups?: DaySetup[];
};
export type WorkoutPlan = Schemas['WorkoutPlanResponse'];
export type PlanSession = Schemas['PlanSessionResponse'];
export type PlanExercise = PlanSession['exercises'][number];
export type DaySetup = Schemas['DaySetupResponse'];
export type SetupExercise = Schemas['SetupExerciseSchema'];
/** What was prepared for a day, without the day itself. */
export type SetupValues = Pick<DaySetup, 'plan_session_id' | 'start_time' | 'exercises'>;
/** An exercise on one day. `today` holds numbers that count for this day only. */
export type DayExercise = PlanExercise & {
  today?: {
    /** Not in the plan's session. */
    added: boolean;
    amount: number;
    /** Nothing when nobody said a weight. */
    loadGrams: number | null;
    /** One for each set, only when they differ. */
    amounts: readonly number[] | null;
  };
};
export type DaySession = Omit<PlanSession, 'exercises'> & { exercises: DayExercise[] };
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

import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];
/** One week as the server knows it: facts and the person's own answers. */
export type ReviewWeek = Schemas['ReviewWeekResponse'];
export type ReviewTask = Schemas['ReviewTaskSchema'];
export type ReviewAnswers = Schemas['ReviewSchema'];
export type ComingDay = Schemas['ReviewComingDaySchema'];
export type Reason = Schemas['Reason'];
export type ChangeInput = Schemas['ReviewChangeInput'];
type Defaulted = 'is_reviewed';
/** Only what is sent changes. Null takes an answer back. */
export type WeekChanges = Partial<
  Omit<Schemas['ChangeReviewWeekRequest'], 'timezone' | Defaulted>
> & { is_reviewed?: boolean };
export type DayChanges = Omit<Schemas['ChangeReviewDayRequest'], 'timezone'>;

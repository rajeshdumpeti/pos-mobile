import type {
  CreateProgramBody,
  EditProgramBody,
  HabitKind,
  HabitUnit,
  Program,
  TargetKind,
  TemplateCode,
} from '../types';
import { addDays } from './format';

/** What the forms hold. Memory only: a draft is never written to the phone. */
export type StageDraft = { fromWeek: number; amount: string; time: string };
export type HabitDraft = {
  /** Stable while editing. Server habits use their own ID. */
  key: string;
  id?: string;
  name: string;
  kind: HabitKind;
  targetKind: TargetKind;
  unit: HabitUnit;
  stages: StageDraft[];
  points: number;
  weekdays: number[];
  reminderTime: string | null;
};
export type ProgramDraft = {
  mode: 'create' | 'edit';
  programId?: string;
  version?: number;
  template: TemplateCode;
  name: string;
  startDate: string;
  lengthWeeks: number;
  checkInTime: string | null;
  habits: HabitDraft[];
};

export const DAILY_POINTS = 10;
export const MAX_HABITS = 10;
export const MAX_WEEKS = 26;
export const MAX_START_AHEAD_DAYS = 90;
export const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

let sequence = 0;
export const newKey = () => `habit-${++sequence}`;

export function blankHabit(points: number): HabitDraft {
  return {
    key: newKey(),
    name: '',
    kind: 'other',
    targetKind: 'none',
    unit: 'min',
    stages: [{ fromWeek: 1, amount: '', time: '21:00' }],
    points: Math.min(Math.max(points, 1), DAILY_POINTS),
    weekdays: [...EVERY_DAY],
    reminderTime: null,
  };
}

export function draftFromProgram(program: Program): ProgramDraft {
  return {
    mode: 'edit',
    programId: program.id,
    version: program.version,
    template: program.template_code,
    name: program.name,
    startDate: program.start_date,
    lengthWeeks: program.length_weeks,
    checkInTime: program.check_in_time,
    habits: program.habits.map((habit) => ({
      key: habit.id,
      id: habit.id,
      name: habit.name,
      kind: habit.kind,
      targetKind: habit.target_kind,
      unit: habit.unit ?? 'min',
      stages: habit.targets.length
        ? habit.targets.map((target) => ({
            fromWeek: target.from_week,
            amount: target.amount == null ? '' : String(target.amount),
            time: target.time ?? '21:00',
          }))
        : [{ fromWeek: 1, amount: '', time: '21:00' }],
      points: habit.points,
      weekdays: [...habit.weekdays],
      reminderTime: habit.reminder_time,
    })),
  };
}

export const totalPoints = (habits: readonly HabitDraft[]) =>
  habits.reduce((sum, habit) => sum + habit.points, 0);

/** Shares 10 points as evenly as possible. The first habits get the extra ones. */
export function shareEvenly(habits: readonly HabitDraft[]): HabitDraft[] {
  if (habits.length === 0) return [];
  const base = Math.floor(DAILY_POINTS / habits.length);
  const extra = DAILY_POINTS - base * habits.length;
  return habits.map((habit, index) => ({ ...habit, points: base + (index < extra ? 1 : 0) }));
}

export const endDate = (draft: Pick<ProgramDraft, 'startDate' | 'lengthWeeks'>) =>
  addDays(draft.startDate, draft.lengthWeeks * 7 - 1);

/** The stages that apply, in order. A shorter program drops the ones after its end. */
export function activeStages(habit: HabitDraft, lengthWeeks: number): StageDraft[] {
  return [...habit.stages]
    .sort((a, b) => a.fromWeek - b.fromWeek)
    .filter((stage) => stage.fromWeek <= lengthWeeks);
}

/** The next free week for "Add a change", or nothing when every week is taken. */
export function nextStageWeek(habit: HabitDraft, lengthWeeks: number): number | undefined {
  const last = activeStages(habit, lengthWeeks).at(-1)?.fromWeek ?? 1;
  return last < lengthWeeks ? Math.min(last + 4, lengthWeeks) : undefined;
}

export function amountOf(text: string): number | undefined {
  const digits = text.replace(/[,\s]/g, '');
  const value = /^\d{1,6}$/.test(digits) ? Number(digits) : Number.NaN;
  return value >= 1 && value <= 100_000 ? value : undefined;
}

export function habitProblem(habit: HabitDraft, lengthWeeks: number): string | undefined {
  if (!habit.name.trim()) return 'Give this habit a name.';
  if (habit.name.trim().length > 40) return 'Keep the name to 40 characters.';
  if (habit.weekdays.length === 0) return 'Choose at least one day.';
  if (
    habit.targetKind === 'amount' &&
    activeStages(habit, lengthWeeks).some((stage) => amountOf(stage.amount) === undefined)
  )
    return 'Enter a whole number for every target.';
  return undefined;
}

export function programProblem(draft: ProgramDraft): string | undefined {
  if (!draft.name.trim()) return 'Give your program a name.';
  if (draft.habits.length === 0) return 'Add at least one habit.';
  const broken = draft.habits.find((habit) => habitProblem(habit, draft.lengthWeeks));
  if (broken)
    return `${broken.name.trim() || 'New habit'}: ${habitProblem(broken, draft.lengthWeeks)}`;
  const points = totalPoints(draft.habits);
  if (points !== DAILY_POINTS) return `Points add up to ${points}. They need to be 10.`;
  return undefined;
}

function habitBody(habit: HabitDraft, lengthWeeks: number) {
  return {
    name: habit.name.trim(),
    kind: habit.kind,
    target_kind: habit.targetKind,
    unit: habit.targetKind === 'amount' ? habit.unit : null,
    targets:
      habit.targetKind === 'none'
        ? []
        : activeStages(habit, lengthWeeks).map((stage) => ({
            from_week: stage.fromWeek,
            amount: habit.targetKind === 'amount' ? amountOf(stage.amount)! : null,
            time: habit.targetKind === 'time' ? stage.time : null,
          })),
    points: habit.points,
    weekdays: [...habit.weekdays].sort((a, b) => a - b),
    reminder_time: habit.reminderTime,
  };
}

export function createBody(draft: ProgramDraft, timezone: string): CreateProgramBody {
  return {
    timezone,
    name: draft.name.trim(),
    template_code: draft.template,
    start_date: draft.startDate,
    length_weeks: draft.lengthWeeks,
    check_in_time: draft.checkInTime,
    habits: draft.habits.map((habit) => habitBody(habit, draft.lengthWeeks)),
  };
}

export function editBody(draft: ProgramDraft, timezone: string): EditProgramBody {
  return {
    timezone,
    expected_version: draft.version!,
    name: draft.name.trim(),
    check_in_time: draft.checkInTime,
    habits: draft.habits.map((habit) => ({
      ...habitBody(habit, draft.lengthWeeks),
      ...(habit.id ? { id: habit.id } : {}),
    })),
  };
}

/** For a habit row in the form, before it is saved. */
export function draftTargets(habit: HabitDraft, lengthWeeks: number) {
  return {
    target_kind: habit.targetKind,
    unit: habit.unit,
    weekdays: habit.weekdays,
    targets: activeStages(habit, lengthWeeks).map((stage) => ({
      from_week: stage.fromWeek,
      amount: habit.targetKind === 'amount' ? (amountOf(stage.amount) ?? null) : null,
      time: habit.targetKind === 'time' ? stage.time : null,
    })),
  };
}

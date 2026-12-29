import { DEFAULT_TASK_MINUTES, MINUTE_MS, holdOf, isoOf } from '@/features/plan/freeTime';
import { wallTimeCandidates } from '@/features/today/presentation';
import { minutesInZone, timestampInZone } from '@/features/today/time';
import type { PlanItem } from '@/features/today/types';
import { setsLine } from '@/features/workout/logic/words';
import type { WeightUnit } from '@/features/workout/types';
import type { ComingDay, Reason } from '../types';
import type { Facts, PutOff } from './facts';
import { countOf, dayAndTime, daysWaited, hoursAndMinutes, weekdayOf } from './words';

/**
 * What the coach says about a week. Fixed rules on the person's own records, and never a guess: with
 * too little to go on he says nothing.
 */

/* ---------- when things get done ---------- */
export type PartOfDay = 'morning' | 'afternoon' | 'evening';
/** Below this many finished things, a time of day is only chance. */
export const ENOUGH_FINISHED = 10;
const MOST = 0.6;
const partOf = (minute: number): PartOfDay =>
  minute < 12 * 60 ? 'morning' : minute < 17 * 60 ? 'afternoon' : 'evening';
const within: Record<PartOfDay, string> = {
  morning: 'before noon',
  afternoon: 'between noon and 5 PM',
  evening: 'after 5 PM',
};
export type BestTime = { part: PartOfDay; count: number; of: number; line: string };
export function bestTime({ finished }: Facts): BestTime | undefined {
  if (finished.length < ENOUGH_FINISHED) return undefined;
  for (const part of ['morning', 'afternoon', 'evening'] as const) {
    const count = finished.filter((one) => partOf(one.minute) === part).length;
    if (count / finished.length >= MOST)
      return {
        part,
        count,
        of: finished.length,
        line: `${count} of ${finished.length} ${within[part]}`,
      };
  }
  return undefined;
}

/* ---------- what he noticed ---------- */
export type Observation =
  | { code: PartOfDay; headline: string; line: string; best: BestTime }
  | { code: 'water_training'; headline: string; line: string; training: number; other: number };

const ENOUGH_DAYS = 3;
const CLEARLY_MORE = 2;
const average = (all: readonly number[]) =>
  Math.round(all.reduce((sum, one) => sum + one, 0) / all.length);

export function waterAndTraining(facts: Facts) {
  const known = facts.water?.days.flatMap(({ date, count }) => (count ? [{ date, count }] : []));
  if (!known || !facts.training) return undefined;
  const trained = new Set(facts.training.workouts.map((one) => one.local_date));
  const on = known.filter((day) => trained.has(day.date)).map((day) => day.count);
  const off = known.filter((day) => !trained.has(day.date)).map((day) => day.count);
  if (on.length < ENOUGH_DAYS || off.length < ENOUGH_DAYS) return undefined;
  const [training, other] = [average(on), average(off)];
  return training - other >= CLEARLY_MORE ? { training, other } : undefined;
}

export function observe(
  facts: Facts,
  { leftOut, lastWeek }: { leftOut: readonly string[]; lastWeek?: string | null },
): { said?: Observation; leftOut?: string } {
  const best = bestTime(facts);
  const water = waterAndTraining(facts);
  const all: Observation[] = [
    ...(best
      ? [
          {
            code: best.part,
            headline: `You finish things in the ${best.part}`,
            line: best.line,
            best,
          },
        ]
      : []),
    ...(water
      ? [
          {
            code: 'water_training' as const,
            headline: 'You drink more on training days',
            line: 'I can’t say why, only that it was so.',
            ...water,
          },
        ]
      : []),
  ];
  const said = all.find((one) => !leftOut.includes(one.code) && one.code !== lastWeek);
  // Something was found, and the person said it is not right.
  return { said, leftOut: said ? undefined : all.find((one) => leftOut.includes(one.code))?.code };
}

/* ---------- what moved forward ---------- */
export type Win = {
  key: string;
  icon: 'check' | 'chevUp' | 'clock';
  title: string;
  line: string;
  /** For the small button on the picture. */
  short: string;
  open: { type: 'day'; date: string } | { type: 'exercise'; key: string } | { type: 'focus' };
};
const LONG_WAIT_DAYS = 7;
const LONG_FOCUS_SECONDS = 60 * 60;
const MOST_WINS = 4;

/** What stood out. Facts with a reason, never a grade. */
export function wins(facts: Facts, unit: WeightUnit, lastChangeId?: string | null): Win[] {
  const task = (one: Facts['finished'][number], line: string): Win => ({
    key: `task:${one.item.id}`,
    icon: 'check',
    title: one.item.title,
    line,
    short: one.item.title,
    open: { type: 'day', date: one.date },
  });
  const planned = facts.finished.find((one) => one.item.id === lastChangeId);
  const waited = facts.finished
    .filter((one) => one !== planned)
    .map((one) => ({ one, days: daysWaited(one.item, one.date, facts.zone) }))
    .filter(({ days }) => days >= LONG_WAIT_DAYS)
    .sort((a, b) => b.days - a.days)[0];
  const found: Win[] = [
    ...(planned ? [task(planned, 'Done. That was your change for this week')] : []),
    ...(waited ? [task(waited.one, `Done, after waiting ${countOf(waited.days, 'day')}`)] : []),
    ...(facts.training?.up.slice(0, 2) ?? []).map(({ key, name, now }): Win => ({
      key: `exercise:${key}`,
      icon: 'chevUp',
      title: `${name} went up`,
      line: `Now ${setsLine(now.sets, now.measure, unit)}`,
      short: name,
      open: { type: 'exercise', key },
    })),
    ...(facts.focus && facts.focus.seconds >= LONG_FOCUS_SECONDS
      ? [
          {
            key: 'focus',
            icon: 'clock' as const,
            title: `${hoursAndMinutes(facts.focus.seconds)} of focus`,
            line: facts.focus.top ? `Most of it on “${facts.focus.top.title}”` : 'Well spent',
            short: `${hoursAndMinutes(facts.focus.seconds)} focus`,
            open: { type: 'focus' as const },
          },
        ]
      : []),
  ];
  // Nothing special stood out: the newest finished things are still worth a star.
  const rest = facts.finished
    .filter((one) => !found.some((win) => win.key === `task:${one.item.id}`))
    .reverse()
    .slice(0, Math.max(0, 2 - found.length))
    .map((one) => task(one, `Done on ${weekdayOf(one.date)}`));
  return [...found, ...rest].slice(0, MOST_WINS);
}

/* ---------- one change for next week ---------- */
export type Slot = { date: string; start: string | null };
export type Idea =
  | { type: 'move'; item: PlanItem; title: string; slot: Slot; minutes?: number; why: string }
  | { type: 'new'; title: string; slot: Slot; why: string }
  | { type: 'let_go'; item: PlanItem; title: string; why: string }
  /** Nothing to suggest: the person says it. */
  | { type: 'own' };

const TITLE_LIMIT = 200;
const SHORT_MINUTES = 5;
const usual: Record<PartOfDay, string> = {
  morning: '09:30',
  afternoon: '14:00',
  evening: '19:00',
};
const reasonFirst: Record<Reason, 'time' | 'first' | 'short' | 'go'> = {
  no_time: 'time',
  came_up: 'time',
  how_to_start: 'first',
  no_energy: 'short',
  not_important: 'go',
};

/** This wall-clock time on this day. Null when the clocks change over it: then only the day counts. */
export function slotAt(date: string, clock: string | null, zone: string): Slot {
  const at = clock ? wallTimeCandidates(date, clock, zone) : [];
  return { date, start: at.length === 1 ? at[0]! : null };
}
export const clockOf = (slot: Slot, zone: string) => {
  if (!slot.start) return null;
  const minute = minutesInZone(slot.start, zone);
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
};
/** The end of a short try. */
export const endAfter = (start: string, minutes: number, zone: string) =>
  timestampInZone(isoOf(Date.parse(start) + minutes * MINUTE_MS), zone);

const holds = (day: ComingDay) =>
  day.busy.flatMap(({ start_at: start, end_at: end }) => {
    const hold = holdOf({ scheduled_start_at: start, scheduled_end_at: end, completed_at: null });
    return hold ? [hold] : [];
  });
const isFree = (day: ComingDay, start: string, minutes = DEFAULT_TASK_MINUTES) => {
  const from = Date.parse(start);
  return holds(day).every(
    (hold) => hold.endMs <= from || hold.startMs >= from + minutes * MINUTE_MS,
  );
};

/** The first free day at a good time, and why it is that one. */
export function goodSlot(
  coming: readonly ComingDay[],
  best: BestTime | undefined,
  zone: string,
  clock?: string,
): { slot: Slot; why: string } {
  const part = best?.part ?? 'morning';
  const at = clock ?? usual[part];
  for (const day of coming) {
    const slot = slotAt(day.local_date, at, zone);
    if (!slot.start || !isFree(day, slot.start)) continue;
    const name = weekdayOf(day.local_date);
    const wholePart = holds(day).every(
      (hold) => partOf(minutesInZone(isoOf(hold.startMs), zone)) !== part,
    );
    const free = wholePart ? `${name} ${part} is free.` : `${dayAndTime(slot, zone)} is free.`;
    const yours = best && !clock && wholePart;
    return {
      slot,
      why: yours
        ? `${part[0]!.toUpperCase()}${part.slice(1)} is your time, and ${name} is free.`
        : free,
    };
  }
  return {
    slot: { date: coming[0]!.local_date, start: null },
    why: 'The week is full, so only the day.',
  };
}

export function ideas(
  facts: Facts,
  {
    coming,
    reason,
    leftOut,
  }: { coming: readonly ComingDay[]; reason?: Reason | null; leftOut: readonly string[] },
): Idea[] {
  const best = bestTime(facts);
  const { slot, why } = goodSlot(
    coming,
    best && !leftOut.includes(best.part) ? best : undefined,
    facts.zone,
  );
  const stuck: PutOff | undefined = facts.putOff.find(({ item }) => !item.completed_at);
  if (stuck) {
    const { item } = stuck;
    const all = {
      time: { type: 'move', item, title: item.title, slot, why },
      first: {
        type: 'new',
        title: `First step: ${item.title}`.slice(0, TITLE_LIMIT),
        slot,
        why: 'Only the first small step.',
      },
      short: {
        type: 'move',
        item,
        title: item.title,
        slot,
        minutes: slot.start ? SHORT_MINUTES : undefined,
        why: 'Only 5 minutes. Then you may stop.',
      },
      go: { type: 'let_go', item, title: item.title, why: 'Not everything has to happen.' },
    } satisfies Record<string, Idea>;
    const first = reason ? reasonFirst[reason] : 'time';
    const order = [first, ...(['time', 'first', 'short', 'go'] as const)];
    return [...[...new Set(order)].map((key): Idea => all[key]), { type: 'own' }];
  }
  const water = !leftOut.includes('water_training') && waterAndTraining(facts);
  const open = facts.open.at(-1);
  return [
    ...(water
      ? [
          {
            type: 'new' as const,
            title: 'One glass of water with breakfast',
            slot: goodSlot(coming, undefined, facts.zone, '08:00').slot,
            why: 'You drink less on rest days.',
          },
        ]
      : []),
    ...(open ? [{ type: 'move' as const, item: open, title: open.title, slot, why }] : []),
    { type: 'own' as const },
  ];
}

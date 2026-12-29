/**
 * The timer, as facts and pure functions. Only the moments when something happened are kept, never a
 * counter. So it is right after the phone was locked, POS was in the background or was closed.
 */
export const MINUTE = 60_000;
/** Below this, nothing is worth saving. The server keeps rounds from one minute. */
export const SHORTEST_MS = MINUTE;
/** The server takes the same: up to four hours. */
export const LONGEST_MINUTES = 240;
export const EXTRA_MINUTES = 5;
/** "10 more min" when the time is up. */
export const MORE_MINUTES = 10;
/** Nobody answered when the time was up: the phone says it once more, then never again. */
export const REMIND_AFTER_MS = 2 * MINUTE;
/** A pause this long means the person did something else. What was done so far is kept. */
const LONGEST_PAUSE_MS = 12 * 60 * MINUTE;
/** "Ready for another round?" is not asked forever. */
const ASK_FOR_MS = 2 * 60 * MINUTE;

export type Round = {
  id: string;
  startedAt: number;
  minutes: number;
  /** All pauses that are over. */
  pausedMs: number;
  pausedAt: number | null;
};
export type FinishedRound = {
  id: string;
  startedAt: number;
  endedAt: number;
  /** Real focus, without the pauses. */
  focusedMs: number;
  minutes: number;
  saved: boolean;
};
export type Focus = {
  /** `up`: the time is over and the person decides. Nothing starts by itself. */
  phase: 'run' | 'up' | 'break' | 'again' | 'end';
  /** What it is about. Empty is fine. */
  what: string;
  itemId: string | null;
  round: Round | null;
  /** When the round was over or the break began, and how long the break is. */
  breakFrom: number;
  breakMs: number;
  /** The person ended the break, so nobody has to tell them that it is over. */
  skipped: boolean;
  /** Finished rounds, the newest last. */
  done: FinishedRound[];
};
export type Subject = { what: string; itemId: string | null };

/** A longer round earns a longer break. */
export const breakFor = (minutes: number) =>
  (minutes < 20 ? 2 : minutes < 50 ? 5 : minutes < 90 ? 10 : 15) * MINUTE;
export const lengthOf = (round: Round) => round.minutes * MINUTE;

/** Real focus so far. A phone clock that was turned back never makes it negative. */
export function focusedMs(round: Round, now: number): number {
  const until = round.pausedAt ?? now;
  return Math.min(lengthOf(round), Math.max(0, until - round.startedAt - round.pausedMs));
}
export const leftMs = (round: Round, now: number) => lengthOf(round) - focusedMs(round, now);
/** When the round ends if nothing changes. Nothing while it is paused. */
export const endsAt = (round: Round) =>
  round.pausedAt === null ? round.startedAt + round.pausedMs + lengthOf(round) : undefined;
export const breakEndsAt = (focus: Focus) => focus.breakFrom + focus.breakMs;
export const breakLeftMs = (focus: Focus, now: number) =>
  Math.min(focus.breakMs, Math.max(0, breakEndsAt(focus) - now));

/** Whole minutes of a finished round. */
export const wholeMinutes = (ms: number) => Math.floor(ms / MINUTE);
/** Whole minutes of all finished rounds together with the running one. */
export const totalMinutes = (focus: Focus, now: number) =>
  focus.done.reduce((sum, one) => sum + wholeMinutes(one.focusedMs), 0) +
  (focus.round ? wholeMinutes(focusedMs(focus.round, now)) : 0);

export function start(
  before: Focus | null,
  subject: Subject,
  minutes: number,
  id: string,
  now: number,
): Focus {
  return {
    phase: 'run',
    ...subject,
    round: { id, startedAt: now, minutes, pausedMs: 0, pausedAt: null },
    breakFrom: 0,
    breakMs: 0,
    skipped: false,
    done: before?.done ?? [],
  };
}
const withRound = (focus: Focus, change: (round: Round) => Round): Focus =>
  focus.phase === 'run' && focus.round ? { ...focus, round: change(focus.round) } : focus;

export const pause = (focus: Focus, now: number) =>
  withRound(focus, (round) => (round.pausedAt === null ? { ...round, pausedAt: now } : round));
export const resume = (focus: Focus, now: number) =>
  withRound(focus, (round) =>
    round.pausedAt === null
      ? round
      : {
          ...round,
          pausedAt: null,
          pausedMs: round.pausedMs + Math.max(0, now - round.pausedAt),
        },
  );
export const extend = (focus: Focus) =>
  withRound(focus, (round) => ({
    ...round,
    minutes: Math.min(LONGEST_MINUTES, round.minutes + EXTRA_MINUTES),
  }));

const finished = (round: Round, endedAt: number): FinishedRound => ({
  id: round.id,
  startedAt: round.startedAt,
  endedAt,
  focusedMs: focusedMs(round, endedAt),
  minutes: round.minutes,
  saved: false,
});

/** Stop before the time is over. The person decides whether the minutes are kept. */
export function stop(focus: Focus, keep: boolean, now: number): Focus | null {
  const { round } = focus;
  const done =
    round && keep && focusedMs(round, now) >= SHORTEST_MS
      ? [...focus.done, finished(round, round.pausedAt ?? now)]
      : focus.done;
  return done.length ? { ...focus, phase: 'end', round: null, done } : null;
}
/** The break begins with a tap, so it has its full length. */
export const takeBreak = (focus: Focus, now: number): Focus =>
  focus.phase === 'up'
    ? {
        ...focus,
        phase: 'break',
        breakFrom: now,
        breakMs: breakFor(focus.done.at(-1)?.minutes ?? 0),
      }
    : focus;
export const skipBreak = (focus: Focus, now: number): Focus =>
  focus.phase === 'break'
    ? { ...focus, phase: 'again', breakMs: Math.max(0, now - focus.breakFrom), skipped: true }
    : focus;
export const finish = (focus: Focus): Focus => ({ ...focus, phase: 'end', round: null });

/**
 * Moves on to where the focus is now. After a long time away it uses the real moments: the round
 * ended when it ended, not when POS woke up.
 */
export function moveOn(focus: Focus | null, now: number): Focus | null {
  if (!focus) return null;
  if (focus.phase === 'run' && focus.round) {
    const { round } = focus;
    if (round.pausedAt !== null)
      return now - round.pausedAt > LONGEST_PAUSE_MS ? stop(focus, true, now) : focus;
    const end = endsAt(round)!;
    if (now < end) return focus;
    return moveOn(
      {
        ...focus,
        phase: 'up',
        round: null,
        breakFrom: end,
        breakMs: 0,
        done: [...focus.done, finished(round, end)],
      },
      now,
    );
  }
  if (focus.phase === 'break')
    return now < breakEndsAt(focus) ? focus : moveOn({ ...focus, phase: 'again' }, now);
  if (focus.phase === 'up' || focus.phase === 'again') {
    const last = focus.done.at(-1);
    const asked = Math.max(breakEndsAt(focus), last?.endedAt ?? 0);
    // Unsaved time is never dropped just because nobody answered.
    return now - asked > ASK_FOR_MS && focus.done.every((one) => one.saved) ? null : focus;
  }
  return focus;
}

/** The next moment when something changes by itself. */
export function nextChange(focus: Focus | null): number | undefined {
  if (focus?.phase === 'run' && focus.round) return endsAt(focus.round);
  return focus?.phase === 'break' ? breakEndsAt(focus) : undefined;
}

export const clock = (ms: number) => {
  const all = Math.max(0, Math.ceil(ms / 1000));
  const two = (value: number) => String(value).padStart(2, '0');
  const [hours, minutes, seconds] = [Math.floor(all / 3600), Math.floor(all / 60) % 60, all % 60];
  return hours ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
};
export const minutesLabel = (count: number) => `${count} ${count === 1 ? 'minute' : 'minutes'}`;

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Focus } from '../logic/timer';

/**
 * The running timer survives when POS is closed. Only times and IDs are kept on the phone, never
 * what the focus is about: POS keeps no personal words here.
 */
type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem' | 'removeItem'>;
const VERSION = 1;
const keyOf = (account: string) => `@pos/focus/v1/${account}`;

const number = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.length < 64;

function read(value: unknown): Focus | null {
  const focus = value as Focus & { v?: unknown };
  if (
    !focus ||
    focus.v !== VERSION ||
    !['run', 'up', 'break', 'again', 'end'].includes(focus.phase)
  )
    return null;
  const { round, done } = focus;
  const goodRound =
    round === null ||
    (text(round?.id) &&
      [round.startedAt, round.minutes, round.pausedMs].every(number) &&
      (round.pausedAt === null || number(round.pausedAt)));
  if (
    !goodRound ||
    (focus.phase === 'run') !== (round !== null) ||
    ![focus.breakFrom, focus.breakMs].every(number) ||
    !(focus.itemId === null || text(focus.itemId)) ||
    !Array.isArray(done) ||
    !done.every(
      (one) =>
        text(one?.id) && [one.startedAt, one.endedAt, one.focusedMs, one.minutes].every(number),
    )
  )
    return null;
  return {
    phase: focus.phase,
    what: '',
    itemId: focus.itemId,
    round,
    breakFrom: focus.breakFrom,
    breakMs: focus.breakMs,
    skipped: focus.skipped === true,
    done: done.map((one) => ({ ...one, saved: one.saved === true })),
  };
}

export function createActiveFocus(storage: Storage = AsyncStorage) {
  return {
    async load(account: string): Promise<Focus | null> {
      try {
        return read(JSON.parse((await storage.getItem(keyOf(account))) ?? 'null'));
      } catch {
        return null;
      }
    },
    async save(account: string, focus: Focus | null): Promise<void> {
      try {
        if (!focus) return await storage.removeItem(keyOf(account));
        // `undefined` is left out, so the words never reach the storage.
        const facts = { v: VERSION, ...focus, what: undefined };
        await storage.setItem(keyOf(account), JSON.stringify(facts));
      } catch {
        /* Best effort. The timer still runs while POS is open. */
      }
    },
  };
}
export const activeFocus = createActiveFocus();

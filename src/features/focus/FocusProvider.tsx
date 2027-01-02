import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { usePathname } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { isFocusBuildEnabled, isRemindersBuildEnabled } from '@/config/env';
import { getAppReminderEngine } from '@/features/reminders/appEngine';
import { useReminderRevision } from '@/features/reminders/settings';
import { useSpokenCoach } from '@/features/spoken-coach/useSpokenCoach';
import { usePlanning } from '@/features/today/PlanningProvider';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { activeFocus } from './data/activeFocus';
import { useFocusChoice } from './data/choice';
import { focusFailure } from './data/failure';
import { focusService } from './data/service';
import { focusKeys } from './data/useFocusView';
import { focusSpoken } from './logic/spoken';
import type { FocusView } from './types';
import { FOCUS_REMINDER_TYPE, focusReminders } from './logic/reminders';
import { randomId } from '@/lib/ids/randomId';
import { setForegroundRule } from '@/services/reminders/foregroundHandler';
import { buzz, hush } from './data/buzz';
import {
  REMIND_AFTER_MS,
  SHORTEST_MS,
  breakEndsAt,
  extend,
  finish,
  moveOn,
  nextChange,
  pause,
  resume,
  skipBreak,
  start,
  stop,
  takeBreak,
  type FinishedRound,
  type Focus,
  type Subject,
} from './logic/timer';

export type FocusContext = {
  /** Nothing while no timer is on. */
  focus: Focus | null;
  /** False until the phone has said whether a timer was still running. */
  ready: boolean;
  start: (subject: Subject, minutes: number) => void;
  pause: () => void;
  resume: () => void;
  extend: () => void;
  stop: (keep: boolean) => void;
  takeBreak: () => void;
  skipBreak: () => void;
  finish: () => void;
  /** Puts back the words POS did not keep on the phone when it was closed. */
  remember: (what: string) => void;
  /** Says what it was about, after it is over. */
  describe: (subject: Subject) => void;
  /** Ends it for good. Minutes that are not saved are gone then. */
  close: () => void;
  saving: boolean;
  /** Why finished minutes are not on the server yet. */
  problem: string | undefined;
  /** Sends what is not saved yet. Answers whether everything is saved now. */
  save: () => Promise<boolean>;
};
const nothing = () => undefined;
/** Without the switch, everything reads as "no timer". */
const off: FocusContext = {
  focus: null,
  ready: false,
  start: nothing,
  pause: nothing,
  resume: nothing,
  extend: nothing,
  stop: nothing,
  takeBreak: nothing,
  skipBreak: nothing,
  finish: nothing,
  remember: nothing,
  describe: nothing,
  close: nothing,
  saving: false,
  problem: undefined,
  save: async () => true,
};
const Context = createContext<FocusContext>(off);
export const useFocus = () => useContext(Context);

/**
 * Holds the one timer of the account, above all screens, so it keeps going when someone leaves the
 * Focus screen. It also saves finished rounds and tells the phone when to ring.
 */
export function FocusProvider({ children }: { children: ReactNode }) {
  return isFocusBuildEnabled() ? (
    <FocusOn>{children}</FocusOn>
  ) : (
    <>
      <FocusOff />
      {children}
    </>
  );
}

const DAY_MS = 86_400_000;
const CHECK_MS = 10_000;
const JUST_NOW_MS = 5_000;
/** The phone rings first, then the coach speaks. */
const AFTER_RINGING_MS = 2_000;
async function setReminders(focus: Focus | null, watching: boolean, sound = true) {
  const now = Date.now();
  await getAppReminderEngine().reconcile(
    FOCUS_REMINDER_TYPE.id,
    { from: new Date(now).toISOString(), to: new Date(now + DAY_MS).toISOString() },
    focusReminders(focus, now, watching, sound),
  );
}
/** Takes back what an earlier build may have left waiting. */
function FocusOff() {
  useEffect(() => {
    if (isRemindersBuildEnabled()) void setReminders(null, false);
  }, []);
  return null;
}

const bodyOf = (round: FinishedRound, { what, itemId }: Subject, timezone: string) => ({
  timezone,
  title: what || null,
  plan_item_id: itemId,
  // A round belongs to the day it began on.
  local_date: localDate(new Date(round.startedAt), timezone),
  started_at: new Date(round.startedAt).toISOString(),
  // The server accepts at most one day, pauses included.
  ended_at: new Date(Math.min(round.endedAt, round.startedAt + DAY_MS)).toISOString(),
  focused_seconds: Math.floor(round.focusedMs / 1000),
  planned_minutes: round.minutes,
});

function FocusOn({ children }: { children: ReactNode }) {
  const planning = usePlanning();
  const { account } = planning;
  const client = useQueryClient();
  const watching = usePathname().endsWith('/focus');
  const [focus, setFocus] = useState<Focus | null>(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();
  const latest = useRef(focus);
  const scope = useRef(planning);
  scope.current = planning;

  /** Every change starts from where the timer really is now. */
  const change = useCallback((next: (now: Focus | null, at: number) => Focus | null) => {
    const at = Date.now();
    const value = moveOn(next(moveOn(latest.current, at), at), at);
    if (value === latest.current) return;
    latest.current = value;
    setFocus(value);
  }, []);
  const on = useCallback(
    (step: (focus: Focus, at: number) => Focus | null) =>
      change((now, at) => (now ? step(now, at) : now)),
    [change],
  );

  /* ---------- it goes on by itself ---------- */
  useEffect(() => {
    let active = true;
    void activeFocus.load(account).then((saved) => {
      if (!active) return;
      // A timer that was started while loading wins.
      if (saved) change((now) => now ?? saved);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, [account, change]);
  useEffect(() => {
    if (ready) void activeFocus.save(account, focus);
  }, [account, focus, ready]);
  useEffect(() => {
    const next = nextChange(focus);
    if (next === undefined) return;
    let timer: ReturnType<typeof setTimeout>;
    // Asks the clock again now and then: one long timer would be wrong after a sleep.
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(check, Math.min(CHECK_MS, Math.max(0, next - Date.now()) + 20));
    };
    const check = () => {
      change((now) => now);
      arm();
    };
    arm();
    // The phone stops timers while POS is in the background.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [change, focus]);

  /* ---------- the phone rings also when POS is closed ---------- */
  const revision = useReminderRevision();
  const { sound, vibration, ready: choiceReady } = useFocusChoice(account);
  useEffect(() => {
    if (ready && choiceReady && isRemindersBuildEnabled())
      void setReminders(focus, watching, sound);
  }, [choiceReady, focus, ready, revision, sound, watching]);
  // While POS is open it is heard too. The Focus screen already shows it, so no banner there.
  useEffect(() => {
    setForegroundRule(FOCUS_REMINDER_TYPE.id, () => ({ banner: !watching, sound }));
    return () => setForegroundRule(FOCUS_REMINDER_TYPE.id, undefined);
  }, [sound, watching]);

  /* ---------- while POS is open, it can be felt on every page ---------- */
  const phase = focus?.phase;
  const since = phase === 'up' ? focus!.breakFrom : phase === 'again' ? breakEndsAt(focus!) : 0;
  const quiet = !since || Boolean(focus?.skipped);
  const feel = useRef(vibration);
  feel.current = vibration;
  // Without sound in Focus, the coach is quiet here too.
  const { praise } = useSpokenCoach();
  const speakUp = useRef(nothing as () => void);
  speakUp.current = () => {
    const round = latest.current?.done.at(-1);
    const zone = resolveTimeZone();
    if (!sound || !zone || !round || round.focusedMs < SHORTEST_MS) return;
    const view = client.getQueryData<FocusView>([
      ...focusKeys.view(account, zone),
      localDate(new Date(), zone),
    ]);
    void praise(focusSpoken(round, view));
  };
  useEffect(() => {
    if (quiet) return;
    // Someone who comes back much later knows it already.
    const isNow = Date.now() - since < JUST_NOW_MS;
    if (isNow) buzz(feel.current);
    const coach =
      isNow && phase === 'up' ? setTimeout(() => speakUp.current(), AFTER_RINGING_MS) : undefined;
    const again = since + REMIND_AFTER_MS - Date.now();
    const timer =
      phase === 'up' && again > 0 ? setTimeout(() => buzz(feel.current), again) : undefined;
    return () => {
      clearTimeout(timer);
      clearTimeout(coach);
      hush();
    };
  }, [phase, quiet, since]);

  /* ---------- finished minutes go to the server ---------- */
  const busy = useRef<Promise<boolean>>(undefined);
  const save = useCallback((): Promise<boolean> => {
    const send = async () => {
      const { credential, current, recover } = scope.current;
      const timezone = resolveTimeZone();
      if (!timezone) throw new ApiError('configuration', 'The timezone is unavailable.');
      for (;;) {
        const value = latest.current;
        const round = value?.done.find((one) => !one.saved);
        if (!value || !round) return true;
        try {
          const view = await focusService.save(
            credential(),
            round.id,
            bodyOf(round, value, timezone),
          );
          if (!current()) return false;
          client.setQueryData([...focusKeys.view(account, timezone), view.local_date], view);
        } catch (error) {
          if (current()) await recover(error);
          throw error;
        }
        const { what, itemId } = value;
        const mark = (now: Focus | null) =>
          // Someone may have said what it was about while this was on its way.
          now && now.what === what && now.itemId === itemId
            ? {
                ...now,
                done: now.done.map((one) => (one.id === round.id ? { ...one, saved: true } : one)),
              }
            : now;
        change(mark);
      }
    };
    busy.current ??= (async () => {
      setSaving(true);
      setProblem(undefined);
      try {
        return await send();
      } catch (error) {
        setProblem(focusFailure(error));
        return false;
      } finally {
        busy.current = undefined;
        setSaving(false);
      }
    })();
    return busy.current;
  }, [account, change, client]);
  // Each finished round is sent once by itself. After a problem, the person decides.
  const count = focus?.done.length ?? 0;
  useEffect(() => {
    if (ready && latest.current?.done.some((one) => !one.saved)) void save();
  }, [count, ready, save]);

  const value = useMemo<FocusContext>(
    () => ({
      focus,
      ready,
      saving,
      problem: focus?.done.some((one) => !one.saved) ? problem : undefined,
      save,
      start: (subject, minutes) =>
        change((now, at) =>
          now?.phase === 'run' ? now : start(now, subject, minutes, randomId(), at),
        ),
      pause: () => on(pause),
      resume: () => on(resume),
      extend: () => on(extend),
      stop: (keep) => on((now, at) => (now.phase === 'run' ? stop(now, keep, at) : now)),
      takeBreak: () => on(takeBreak),
      skipBreak: () => on(skipBreak),
      finish: () => on(finish),
      remember: (what) => on((now) => (now.what ? now : { ...now, what })),
      describe: (subject) =>
        on((now) => ({
          ...now,
          ...subject,
          done: now.done.map((one) => ({ ...one, saved: false })),
        })),
      close: () => change(() => null),
    }),
    [change, focus, on, problem, ready, save, saving],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isWorkoutBuildEnabled } from '@/config/env';
import { Toast, floatingChromeLayout } from '@/design-system/daylight';
import { usePlanning } from '@/features/today/PlanningProvider';
import { wallClock } from '@/features/today/presentation';
import { resolveTimeZone } from '@/features/today/time';
import { useVoiceEntry } from '@/features/voice/VoiceEntryProvider';
import { randomId } from '@/lib/ids/randomId';
import { routes } from '@/navigation';
import { useTraining } from '../TrainingContext';
import { useAfterSheet } from '../components/useAfterSheet';
import { useCoachFacts, useStart } from '../data/useStart';
import { usePlanActions, useWorkout } from '../data/useWorkout';
import { minutesOf } from '../logic/clock';
import { valuesOf } from '../logic/daySetup';
import { soundsLikeTraining, understand } from '../logic/say';
import { dayOf, talkDone, talkSetup, talkTraining, type Talk, type TalkFacts } from '../logic/talk';
import { begin } from '../logic/training';
import type { SetupValues } from '../types';
import { TellCoachSheet } from './TellCoachSheet';
import { TellCoachState, type TellCoach } from './TellCoachContext';
import { useReminderPromise } from './useReminderPromise';

/**
 * "Tell your coach": one sheet for every page. What was said lives in the sheet, in memory. Only
 * what the person adds is saved, for one day, and the plan never changes.
 */
export function TellCoachProvider({ children }: { children: ReactNode }) {
  return isWorkoutBuildEnabled() ? <On>{children}</On> : children;
}

type Done = { id: number; text: string; back: () => void };

function On({ children }: { children: ReactNode }) {
  const { account } = usePlanning();
  const { overview, schedule, today, offline, failure: unread } = useWorkout();
  const { training, ready, changeWithUndo, takeBack } = useTraining();
  const { context, mine } = useCoachFacts();
  const { run, busy, failure, clearFailure } = usePlanActions();
  const voice = useVoiceEntry();
  const start = useStart();
  const router = useRouter();
  const atTheGym = usePathname().endsWith('/training');
  const insets = useSafeAreaInsets();
  const afterSheet = useAfterSheet();
  /** A new number opens the sheet fresh. The words are there when another page heard them. */
  const [talking, setTalking] = useState<{ id: number; words?: string }>();
  const [visible, setVisible] = useState(false);
  const [done, setDone] = useState<Done>();
  const [byHand, setByHand] = useState(false);

  const plan = schedule?.plan ?? null;
  // Without `day_setups` the server is older than this. Then only the gym can be told something.
  const canPrepare = ready && Boolean(plan && overview?.day_setups);
  // Nothing to prepare: what is said starts a workout.
  const starts = !training && !plan && Boolean(overview || offline || unread);
  const can = canPrepare || (ready && (Boolean(training) || starts));

  const facts = useCallback(
    (): TalkFacts => ({
      overview: context.facts,
      plan,
      schedule,
      training:
        training ??
        (starts
          ? begin(undefined, {
              ...context,
              id: randomId(),
              now: Date.now(),
              zone: resolveTimeZone() ?? 'UTC',
              restSeconds: 0,
              takesTurn: false,
            })
          : null),
      starts,
      unit: context.unit,
      experience: context.experience,
      mine,
      today,
      now: minutesOf(wallClock(new Date(), resolveTimeZone() ?? 'UTC')),
      newId: randomId,
    }),
    [
      context.experience,
      context.facts,
      context.unit,
      mine,
      plan,
      schedule,
      starts,
      today,
      training,
    ],
  );

  const say = useCallback((text: string, back: () => void) => {
    setDone((old) => ({ id: (old?.id ?? 0) + 1, text, back }));
  }, []);
  const promise = useReminderPromise(account, visible || byHand);
  const save = useCallback(
    async (date: string, setup: SetupValues, text: string) => {
      const before = valuesOf(schedule?.setupOn(date));
      if (!(await run({ type: 'setup', date, setup }))) return false;
      say(text, () => void run({ type: 'setup', date, setup: before }));
      if (setup.start_time && setup.start_time !== before.start_time && promise === 'ask')
        afterSheet(() => router.navigate(routes.app.notificationPermission));
      return true;
    },
    [afterSheet, promise, router, run, say, schedule],
  );

  const add = async (talk: Talk) => {
    const now = facts();
    const text = talkDone(talk, now);
    if (training) {
      changeWithUndo(text, (one) => talkTraining(one, talk, now));
      // The gym screen says it by itself.
      if (!atTheGym) say(text, takeBack);
    } else if (starts) {
      setVisible(false);
      return afterSheet(() => start(undefined, (one) => talkTraining(one, talk, now)));
    } else if (!(await save(dayOf(talk, now), talkSetup(talk, now), text))) return;
    setVisible(false);
  };
  const open = useCallback(
    (words?: string) => {
      setByHand(false);
      clearFailure();
      setDone(undefined);
      setTalking((old) => ({ id: (old?.id ?? 0) + 1, words }));
      setVisible(true);
    },
    // Only sets state.
    [],
  );

  // The task mic on Today and Plan heard an exercise: it may belong here.
  const mayOffer = can && !starts;
  const latest = useRef({ mayOffer, facts, open });
  latest.current = { mayOffer, facts, open };
  const setOffer = voice?.setOffer;
  useEffect(() => {
    setOffer?.((heard) => {
      const { mayOffer: may, facts: read } = latest.current;
      if (!may) return undefined;
      const now = read();
      const said = understand(heard, {
        sessions: [],
        mine: now.mine,
        here: [],
        now: now.now,
      });
      return soundsLikeTraining(said)
        ? {
            title: 'This sounds like training',
            label: 'Add to my workout',
            accept: () => afterSheet(() => latest.current.open(heard)),
          }
        : undefined;
    });
    return () => setOffer?.(undefined);
    // `afterSheet` only holds a timer.
  }, [setOffer]);

  const value = useMemo<TellCoach>(
    () => ({
      can,
      canPrepare,
      open: () => open(),
      prepare: (date, setup, said) => {
        setByHand(true);
        clearFailure();
        return save(date, setup, said);
      },
      busy,
      problem: byHand ? failure?.message : undefined,
    }),
    // `clearFailure` only sets state.
    [busy, byHand, can, canPrepare, failure, open, save],
  );
  return (
    <TellCoachState.Provider value={value}>
      {children}
      {talking ? (
        <TellCoachSheet
          key={`sheet-${talking.id}`}
          visible={visible}
          words={talking.words}
          facts={facts}
          promise={promise}
          busy={busy}
          failure={byHand ? undefined : failure}
          onAdd={(talk) => void add(talk)}
          onClose={() => setVisible(false)}
        />
      ) : null}
      {done ? (
        <Toast
          key={`done-${done.id}`}
          visible
          message={done.text}
          actionLabel="Undo"
          onAction={() => {
            setDone(undefined);
            done.back();
          }}
          onDismiss={() => setDone(undefined)}
          duration={6000}
          bottom={floatingChromeLayout(insets.bottom).actionsBottom + 66}
        />
      ) : null}
    </TellCoachState.Provider>
  );
}

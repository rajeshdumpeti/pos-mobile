import { useEffect, useMemo, useState } from 'react';
import { isRemindersBuildEnabled, isWaterBuildEnabled, isWorkoutBuildEnabled } from '@/config/env';
import { useWaterPreferences } from '@/features/water/data/preferences';
import { useWaterDay } from '@/features/water/data/useWater';
import { GLASS_COUNT } from '@/features/water/types';
import { useWorkout } from '@/features/workout/data/useWorkout';
import { useReminderChoice } from '@/features/workout/data/reminderChoice';
import { clockLabel, minutesOf } from '@/features/workout/logic/clock';
import { restNoteOn } from '@/features/workout/logic/days';
import { trainingToday } from '@/features/workout/logic/today';
import { extrasName, sessionLine } from '@/features/workout/logic/words';
import { useTraining } from '@/features/workout/TrainingContext';
import type { TodayBoard } from '../../types';
import { tasksPart, trainingPart, waterPart, type SunDay } from '../logic/sun';
import { useTodayPreferences } from './preferences';

/** Today waits this long for the other parts, so the coach does not change its mind on opening. */
const SETTLE_MS = 1_500;

/**
 * Everything around the tasks: Water and Workout. Each part can be off, hidden, still loading or
 * broken on its own, and never takes the others down. A new module (Food, Money) joins here.
 */
export function useParts(account: string) {
  const choices = useTodayPreferences(account);
  const waterChoices = useWaterPreferences(account);
  const waterDay = useWaterDay();
  const workout = useWorkout();

  const waterOn = isWaterBuildEnabled() && waterChoices.ready && !waterChoices.hidden;
  const water = waterOn && waterDay.water && waterDay.glasses ? waterDay : undefined;
  const trainingOn =
    isWorkoutBuildEnabled() && choices.ready && !choices.hideTraining && !workout.off;
  const schedule = trainingOn ? workout.schedule : undefined;
  const finished = schedule?.workoutsOn(workout.today).at(0);
  const planned = schedule?.sessionOn(workout.today);

  /** Added to a rest day by the person. */
  const extras = schedule?.extrasOn(workout.today) ?? [];

  const loading =
    !choices.ready ||
    !waterChoices.ready ||
    (waterOn && waterDay.loading) ||
    (trainingOn && workout.loading);
  // Once settled, it stays settled: a later refresh never brings the loading picture back.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), loading ? SETTLE_MS : 0);
    return () => clearTimeout(timer);
  }, [loading]);

  const { training: going } = useTraining();
  const reminder = useReminderChoice(account);
  const today = useMemo(
    () =>
      schedule && workout.overview ? trainingToday(workout.overview, schedule, going) : undefined,
    [going, schedule, workout.overview],
  );

  // A time for today counts more than the usual one, and needs no reminder to be known.
  const chosen = planned && schedule?.setupOn(workout.today)?.start_time;
  const usual = isRemindersBuildEnabled() && reminder.on ? reminder.time : undefined;
  const at = chosen ?? usual;

  return {
    settled: settled || !loading,
    choices,
    water,
    waterFailed: waterOn && !water && waterDay.failed,
    waterSwitch: waterDay.water
      ? { shown: !waterChoices.hidden, change: () => waterChoices.change({ hidden: waterOn }) }
      : undefined,
    /** Also true while Water is hidden: hiding a part does not make a person new. */
    waterUsed: Boolean(
      waterDay.water?.has_history || waterDay.water?.days.some((day) => day.filled_count > 0),
    ),
    refreshWater: waterDay.refresh,
    training: {
      finished,
      planned: planned
        ? {
            name: planned.name,
            line: [chosen && clockLabel(chosen), sessionLine(planned)].filter(Boolean).join(', '),
            areas: planned.exercises.map((item) => item.area),
          }
        : extras.length
          ? {
              name: extrasName(extras),
              line: 'Added by you',
              areas: extras.map((item) => item.area),
            }
          : undefined,
      /** For the coach. */
      today,
      at: at ? { minutes: minutesOf(at), label: clockLabel(at) } : undefined,
      schedule,
      restNote: (date: string) =>
        (workout.overview && restNoteOn(workout.overview, date)?.note) ?? null,
      hasPlan: Boolean(schedule?.plan),
      /** Workout answered, and there is no plan yet. */
      canPlan: Boolean(schedule && !schedule.plan),
      failed: trainingOn && !workout.schedule && Boolean(workout.failure),
      switch:
        isWorkoutBuildEnabled() && !workout.off && workout.schedule?.plan
          ? {
              shown: !choices.hideTraining,
              change: () => choices.change({ hideTraining: !choices.hideTraining }),
            }
          : undefined,
      refresh: workout.refresh,
    },
    /**
     * The last 7 days for the sun. Only parts that are on and shown. `isArriving`: today's workout
     * is still on its way there.
     */
    days: (board: TodayBoard, isArriving = false): SunDay[] =>
      board.days.map((day) => {
        const today = day.local_date === board.local_date;
        const glasses = today
          ? water?.count
          : water?.water?.days.find((one) => one.local_date === day.local_date)?.filled_count;
        const trained = schedule?.workoutsOn(day.local_date).at(0);
        return {
          date: day.local_date,
          parts: [
            tasksPart(day.item_count, day.completed_count),
            ...(glasses === undefined ? [] : [waterPart(glasses, GLASS_COUNT)]),
            // Finished workouts only: a planned one is not a zero.
            ...(trained && !(today && isArriving)
              ? [trainingPart(trained.name, trained.entries.length)]
              : []),
          ],
        };
      }),
  };
}
export type Parts = ReturnType<typeof useParts>;

import { dayOptions, undoChanges, type DayOption } from '../logic/days';
import type { Schedule } from '../logic/schedule';
import type { DayChange } from '../types';
import { useStart } from './useStart';
import { usePlanActions, useWorkout } from './useWorkout';

export type DayUndo = { text: string; changes: DayChange[] };

/** Answers to "Friday didn't happen" and "Not today", the same on Today and in Workout. */
export function useDayChoices(onChanged: (undo: DayUndo) => void) {
  const { offline, schedule } = useWorkout();
  const start = useStart();
  const { run, busy, failure } = usePlanActions();
  const changed = (option: DayOption, before: Schedule) =>
    onChanged({ text: option.said, changes: undoChanges(before, option.changes) });
  return {
    busy,
    failure,
    changed,
    doToday: async (date: string) => {
      if (!schedule) return;
      // At the gym without a signal: it just starts. Finishing it moves the plan on.
      if (offline) return start(schedule.turn);
      const option = dayOptions(schedule, date).find((item) => item.key === 'today');
      if (option && (await run({ type: 'days', changes: option.changes })))
        changed(option, schedule);
    },
    undo: (changes: DayChange[]) => run({ type: 'days', changes }),
  };
}

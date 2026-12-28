import { useState } from 'react';
import { useRouter } from 'expo-router';
import { CoachCard } from '@/design-system/daylight';
import { useStart } from '../data/useStart';
import { usePlanActions, useWorkout } from '../data/useWorkout';
import { dayOptions, missedDay, missedWords, undoChanges, type DayOption } from '../logic/days';
import type { Schedule } from '../logic/schedule';
import { todayCoach } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { DayChange, WorkoutOverview } from '../types';
import { useTraining } from '../TrainingContext';
import { DaySheet } from './DaySheet';
import { FailureBanner } from './parts';

export type DayUndo = { text: string; changes: DayChange[] };

/** What to do today, or what to do with a day that did not happen. One question at a time. */
export function TodayCoach({
  overview,
  schedule,
  onChanged,
}: {
  overview: WorkoutOverview;
  schedule: Schedule;
  onChanged: (undo: DayUndo) => void;
}) {
  const router = useRouter();
  const start = useStart();
  const { ready } = useTraining();
  const { offline } = useWorkout();
  const { run, busy, failure } = usePlanActions();
  const [away, setAway] = useState<string>();
  const [open, setOpen] = useState(false);
  const { today } = schedule;
  const session = schedule.sessionOn(today);
  const missed = missedDay(schedule);
  const done = schedule.workoutsOn(today).at(0);
  const changed = (option: DayOption, before: Schedule) =>
    onChanged({ text: option.said, changes: undoChanges(before, option.changes) });
  const notToday = (date: string) => ({
    secondaryActionLabel: 'Not today',
    onSecondaryAction: () => {
      setAway(date);
      setOpen(true);
    },
  });
  const doToday = async (date: string) => {
    // At the gym without a signal: it just starts. Finishing it moves the plan on.
    if (offline) return start(schedule.turn);
    const option = dayOptions(schedule, date).find((item) => item.key === 'today');
    if (option && (await run({ type: 'days', changes: option.changes }))) changed(option, schedule);
  };
  return (
    <>
      <FailureBanner failure={failure} />
      {missed ? (
        <CoachCard
          glass
          {...missedWords(schedule, missed)}
          actionLabel="Do it today"
          actionDisabled={busy}
          onAction={() => void doToday(missed)}
          {...notToday(missed)}
        />
      ) : session ? (
        <CoachCard
          glass
          {...todayCoach(overview, schedule)}
          actionLabel={ready ? 'Start workout' : undefined}
          onAction={() => start(session)}
          {...notToday(today)}
        />
      ) : (
        <CoachCard
          glass
          {...todayCoach(overview, schedule)}
          actionLabel={done ? 'See what I did' : undefined}
          onAction={() =>
            done && router.navigate({ pathname: workoutRoutes.details, params: { id: done.id } })
          }
        />
      )}
      <DaySheet
        open={open}
        date={away ?? today}
        schedule={schedule}
        onClose={() => setOpen(false)}
        onChanged={changed}
      />
    </>
  );
}

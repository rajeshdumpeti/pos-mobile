import { useState } from 'react';
import { useRouter } from 'expo-router';
import { CoachCard } from '@/design-system/daylight';
import { useStart } from '../data/useStart';
import { useDayChoices, type DayUndo } from '../data/useDayChoices';
import { isoWeekday } from '../logic/dates';
import { missedDay, missedWords } from '../logic/days';
import { weekOf, type Schedule } from '../logic/schedule';
import { weekReport } from '../logic/week';
import { extrasName, todayCoach } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { WorkoutOverview } from '../types';
import { useTraining } from '../TrainingContext';
import { DaySheet } from './DaySheet';
import { FailureBanner } from './parts';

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
  const { busy, failure, changed, doToday } = useDayChoices(onChanged);
  const [away, setAway] = useState<string>();
  const [open, setOpen] = useState(false);
  const { today } = schedule;
  const session = schedule.sessionOn(today);
  const missed = missedDay(schedule);
  const done = schedule.workoutsOn(today).at(0);
  const notToday = (date: string) => ({
    secondaryActionLabel: 'Not today',
    onSecondaryAction: () => {
      setAway(date);
      setOpen(true);
    },
  });
  const week = weekOf(schedule, today);
  // Sunday, and nothing left to do: a look back.
  const extras = schedule.extrasOn(today);
  const isWeekDone = !done && !extras.length && isoWeekday(today) === 7 && week.done > 0;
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
      ) : isWeekDone ? (
        <CoachCard
          glass
          label="Your week"
          headline={`${week.done} of ${week.goal} workouts`}
          reason={weekReport(overview, schedule, today).headline + '. Rest today.'}
          actionLabel="See my week"
          onAction={() => router.navigate(workoutRoutes.week)}
        />
      ) : (
        <CoachCard
          glass
          {...todayCoach(overview, schedule)}
          actionLabel={done ? 'See what I did' : extras.length && ready ? 'Start' : undefined}
          onAction={() =>
            done
              ? router.navigate({ pathname: workoutRoutes.details, params: { id: done.id } })
              : start({ name: extrasName(extras), exercises: extras })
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

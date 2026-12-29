import { useState } from 'react';
import { useRouter } from 'expo-router';
import { BottomSheet, DayText, useConfirm } from '@/design-system/daylight';
import { nextStep } from '../logic/coach';
import { dayName } from '../logic/dates';
import { putExercises, takeOut, valuesOf } from '../logic/daySetup';
import type { Schedule } from '../logic/schedule';
import { workoutRoutes } from '../routes';
import { useTellCoach } from '../tell/TellCoachContext';
import type { DayExercise, WeightUnit, WorkoutOverview } from '../types';
import { NumbersOfDay } from './NumbersOfDay';
import { Action } from './parts';
import { useAfterSheet } from './useAfterSheet';

/** One exercise on one day: other numbers, or not that day. The plan stays the same. */
export function useTodayExercise(
  date: string,
  overview: WorkoutOverview,
  schedule: Schedule,
  unit: WeightUnit,
) {
  const router = useRouter();
  const { prepare } = useTellCoach();
  const [exercise, setExercise] = useState<DayExercise>();
  const [visible, setVisible] = useState(false);
  const { ask, dialog } = useConfirm();
  const afterSheet = useAfterSheet();
  const { today } = schedule;
  const setup = valuesOf(schedule.setupOn(date));
  const close = () => setVisible(false);
  const step = exercise && nextStep(exercise, overview, today, unit);
  const session = schedule.sessionOn(date);
  // Something extra can always go. A workout keeps its last exercise.
  const isOnly = Boolean(session) && session!.exercises.length < 2;
  const word = dayName(date, today);
  const isToday = date === today;
  const name = exercise?.exercise_name ?? '';
  const sheet =
    exercise && step ? (
      <>
        <BottomSheet
          visible={visible}
          glass
          dismissOnBackdrop
          accessibilityLabel={`${name}, ${word}`}
          onRequestClose={close}
        >
          <DayText variant="cardTitle" accessibilityRole="header">
            {name}
          </DayText>
          <DayText color="textSecondary">{`Only for ${word}. Your plan stays the same.`}</DayText>
          <NumbersOfDay
            key={`${exercise.exercise_key}-${visible}`}
            exercise={{ ...exercise, target_amount: step.amount, load_grams: step.loadGrams }}
            unit={unit}
            saveLabel={`Save for ${word}`}
            removeLabel={isToday ? 'Take it out today' : 'Take it out'}
            onSave={({ sets, amount, loadGrams }) => {
              close();
              const { exercise_key, exercise_name, measure, area } = exercise;
              void prepare(
                date,
                putExercises(setup, [
                  {
                    exercise_key,
                    exercise_name,
                    measure,
                    area,
                    change: exercise.today?.added ? 'added' : 'changed',
                    set_count: sets,
                    target_amount: amount,
                    load_grams: loadGrams,
                    set_amounts: null,
                  },
                ]),
                `${name} changed for ${word}`,
              );
            }}
            onRemove={
              isOnly
                ? undefined
                : () => {
                    close();
                    afterSheet(() =>
                      ask({
                        title: `Take out ${name}?`,
                        body: `Only for ${word}. Your plan stays the same.`,
                        action: 'Take it out',
                        run: () => {
                          void prepare(
                            date,
                            takeOut(setup, exercise, !exercise.today?.added),
                            isToday ? `${name} is out today` : `${name} is out`,
                          );
                        },
                      }),
                    );
                  }
            }
          />
          <Action
            label="See every time I did it"
            onPress={() => {
              close();
              afterSheet(() =>
                router.navigate({
                  pathname: workoutRoutes.exercise,
                  params: { key: exercise.exercise_key },
                }),
              );
            }}
          />
        </BottomSheet>
        {dialog}
      </>
    ) : null;
  return {
    sheet,
    open: (one: DayExercise) => {
      setExercise(one);
      setVisible(true);
    },
  };
}

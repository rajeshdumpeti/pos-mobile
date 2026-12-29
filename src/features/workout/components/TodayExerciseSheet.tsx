import { useState } from 'react';
import { useRouter } from 'expo-router';
import { BottomSheet, DayText, useConfirm } from '@/design-system/daylight';
import { nextStep } from '../logic/coach';
import { putExercises, takeOut, valuesOf } from '../logic/daySetup';
import type { Schedule } from '../logic/schedule';
import { workoutRoutes } from '../routes';
import { useTellCoach } from '../tell/TellCoachContext';
import type { DayExercise, WeightUnit, WorkoutOverview } from '../types';
import { NumbersOfDay } from './NumbersOfDay';
import { Action } from './parts';
import { useAfterSheet } from './useAfterSheet';

/** One exercise of today: other numbers, or not today. The plan stays the same. */
export function useTodayExercise(overview: WorkoutOverview, schedule: Schedule, unit: WeightUnit) {
  const router = useRouter();
  const { prepare } = useTellCoach();
  const [exercise, setExercise] = useState<DayExercise>();
  const [visible, setVisible] = useState(false);
  const { ask, dialog } = useConfirm();
  const afterSheet = useAfterSheet();
  const { today } = schedule;
  const setup = valuesOf(schedule.setupOn(today));
  const close = () => setVisible(false);
  const step = exercise && nextStep(exercise, overview, today, unit);
  const isOnly = (schedule.sessionOn(today)?.exercises.length ?? 0) < 2;
  const name = exercise?.exercise_name ?? '';
  const sheet =
    exercise && step ? (
      <>
        <BottomSheet
          visible={visible}
          glass
          dismissOnBackdrop
          accessibilityLabel={`${name} today`}
          onRequestClose={close}
        >
          <DayText variant="cardTitle" accessibilityRole="header">
            {name}
          </DayText>
          <DayText color="textSecondary">Only for today. Your plan stays the same.</DayText>
          <NumbersOfDay
            key={`${exercise.exercise_key}-${visible}`}
            exercise={{ ...exercise, target_amount: step.amount, load_grams: step.loadGrams }}
            unit={unit}
            saveLabel="Save for today"
            removeLabel="Take it out today"
            onSave={({ sets, amount, loadGrams }) => {
              close();
              const { exercise_key, exercise_name, measure, area } = exercise;
              void prepare(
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
                `${name} changed for today`,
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
                        body: 'Only for today. Your plan stays the same.',
                        action: 'Take it out',
                        run: () => {
                          void prepare(
                            takeOut(setup, exercise, !exercise.today?.added),
                            `${name} is out today`,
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

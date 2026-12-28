import { useState } from 'react';
import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { loadStep } from '../logic/exercises';
import type { SetValues, TrainingExercise } from '../logic/training';
import {
  AMOUNT_LIMITS,
  MAX_DISTANCE_METERS,
  MAX_LOAD_GRAMS,
  distanceUnit,
  shownDistance,
  shownLoad,
  toGrams,
  toMeters,
} from '../logic/units';
import type { Measure, WeightUnit } from '../types';
import { NumberStep, readNumber } from './NumberStep';
import { Action } from './parts';

const amountWords: Record<Measure, string> = {
  load_reps: 'reps',
  reps: 'reps',
  seconds: 'seconds',
  minutes: 'minutes',
};

/** The numbers of one set. Nothing changes before Save, and a typo is never guessed. */
export function SetNumbers({
  exercise,
  index,
  unit,
  onSave,
  onRemove,
}: {
  exercise: TrainingExercise;
  index: number;
  unit: WeightUnit;
  onSave: (values: SetValues) => void;
  /** Left out when it is the only set. */
  onRemove?: () => void;
}) {
  const set = exercise.sets[index]!;
  const { measure } = exercise;
  const loaded = measure === 'load_reps';
  const [load, setLoad] = useState(
    set.loadGrams === null ? '' : String(shownLoad(set.loadGrams, unit)),
  );
  const [distance, setDistance] = useState(
    set.distanceMeters === null ? '' : String(shownDistance(set.distanceMeters, unit)),
  );
  const [amount, setAmount] = useState(String(set.amount));
  const [problem, setProblem] = useState<string>();
  const edit = (change: (text: string) => void) => (text: string) => {
    setProblem(undefined);
    change(text);
  };
  const save = () => {
    const most = AMOUNT_LIMITS[measure];
    const done = readNumber(amount, false);
    if (!done || done > most)
      return setProblem(`Check the ${amountWords[measure]}. Use a whole number from 1 to ${most}.`);
    const weight = load.trim() === '' ? null : readNumber(load, true);
    if (weight === undefined || (weight !== null && toGrams(weight, unit) > MAX_LOAD_GRAMS))
      return setProblem('Check the weight. Use a number like 42.5.');
    const way = distance.trim() === '' ? null : readNumber(distance, true);
    if (way === undefined || (way !== null && toMeters(way, unit) > MAX_DISTANCE_METERS))
      return setProblem('Check the distance. Use a number like 3.5.');
    onSave({
      amount: done,
      // An unchanged number keeps its exact grams and meters.
      loadGrams: !loaded
        ? null
        : weight !== null && set.loadGrams !== null && weight === shownLoad(set.loadGrams, unit)
          ? set.loadGrams
          : weight === null
            ? null
            : toGrams(weight, unit),
      distanceMeters:
        measure !== 'minutes' || !way
          ? null
          : set.distanceMeters !== null && way === shownDistance(set.distanceMeters, unit)
            ? set.distanceMeters
            : toMeters(way, unit),
    });
  };
  return (
    <>
      <View style={{ gap: 2 }}>
        <DayText variant="cardTitle" accessibilityRole="header">
          {measure === 'minutes' ? exercise.name : `Set ${index + 1}`}
        </DayText>
        <DayText color="textSecondary">
          {measure === 'minutes'
            ? 'Distance is optional.'
            : loaded && set.loadGrams === null
              ? `${exercise.name}. Which weight did you use? It should feel easy the first time.`
              : exercise.name}
        </DayText>
      </View>
      {loaded ? (
        <NumberStep
          label={unit}
          text={load}
          onChange={edit(setLoad)}
          step={loadStep(exercise.key, unit)}
          min={0}
          max={shownLoad(MAX_LOAD_GRAMS, unit)}
          decimals
        />
      ) : null}
      <NumberStep
        label={amountWords[measure]}
        text={amount}
        onChange={edit(setAmount)}
        step={measure === 'seconds' ? 5 : 1}
        min={1}
        max={AMOUNT_LIMITS[measure]}
      />
      {measure === 'minutes' ? (
        <NumberStep
          label={distanceUnit(unit)}
          text={distance}
          onChange={edit(setDistance)}
          step={0.5}
          min={0}
          max={shownDistance(MAX_DISTANCE_METERS, unit)}
          decimals
        />
      ) : null}
      {problem ? (
        <DayText variant="label" color="danger" accessibilityRole="alert">
          {problem}
        </DayText>
      ) : null}
      <Action kind="primary" label={set.done ? 'Save' : 'Save and mark done'} onPress={save} />
      {onRemove ? <Action kind="danger" label="Remove this set" onPress={onRemove} /> : null}
    </>
  );
}

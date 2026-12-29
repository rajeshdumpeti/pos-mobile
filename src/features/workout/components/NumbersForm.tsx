import { useState } from 'react';
import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { loadStep } from '../logic/exercises';
import type { SetValues } from '../logic/training';
import {
  AMOUNT_LIMITS,
  AMOUNT_STEPS,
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
  steps: 'steps',
};

/** Weight, reps, time or distance. Nothing changes before Save, and a typo is never guessed. */
export function NumbersForm({
  title,
  line,
  exerciseKey,
  measure,
  start,
  unit,
  withDistance = true,
  saveLabel,
  busy = false,
  onSave,
}: {
  title: string;
  line?: string;
  exerciseKey: string;
  measure: Measure;
  start: SetValues;
  unit: WeightUnit;
  withDistance?: boolean;
  saveLabel: string;
  busy?: boolean;
  onSave: (values: SetValues) => void;
}) {
  const loaded = measure === 'load_reps';
  const far = measure === 'minutes' && withDistance;
  const [load, setLoad] = useState(
    start.loadGrams === null ? '' : String(shownLoad(start.loadGrams, unit)),
  );
  const [distance, setDistance] = useState(
    start.distanceMeters === null ? '' : String(shownDistance(start.distanceMeters, unit)),
  );
  const [amount, setAmount] = useState(String(start.amount));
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
        : weight !== null && start.loadGrams !== null && weight === shownLoad(start.loadGrams, unit)
          ? start.loadGrams
          : weight === null
            ? null
            : toGrams(weight, unit),
      distanceMeters:
        !far || !way
          ? null
          : start.distanceMeters !== null && way === shownDistance(start.distanceMeters, unit)
            ? start.distanceMeters
            : toMeters(way, unit),
    });
  };
  return (
    <>
      <View style={{ gap: 2 }}>
        <DayText variant="cardTitle" accessibilityRole="header">
          {title}
        </DayText>
        {line ? <DayText color="textSecondary">{line}</DayText> : null}
      </View>
      {loaded ? (
        <NumberStep
          label={unit}
          text={load}
          onChange={edit(setLoad)}
          step={loadStep(exerciseKey, unit)}
          min={0}
          max={shownLoad(MAX_LOAD_GRAMS, unit)}
          decimals
        />
      ) : null}
      <NumberStep
        label={amountWords[measure]}
        text={amount}
        onChange={edit(setAmount)}
        step={measure === 'minutes' ? 1 : AMOUNT_STEPS[measure]}
        min={1}
        max={AMOUNT_LIMITS[measure]}
      />
      {far ? (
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
      <Action kind="primary" label={saveLabel} busy={busy} onPress={save} />
    </>
  );
}

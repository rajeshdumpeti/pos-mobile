import { useState } from 'react';
import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { MAX_SETS } from '../logic/draft';
import { loadStep } from '../logic/exercises';
import {
  AMOUNT_LIMITS,
  AMOUNT_STEPS,
  MAX_LOAD_GRAMS,
  isOneGo,
  shownLoad,
  toGrams,
} from '../logic/units';
import type { Measure, SetupExercise, WeightUnit } from '../types';
import { NumberStep, readNumber } from './NumberStep';
import { Action } from './parts';

const amountWords: Record<Measure, string> = {
  load_reps: 'reps in each set',
  reps: 'reps in each set',
  seconds: 'seconds in each set',
  minutes: 'minutes',
  steps: 'steps',
};

/** Sets, reps and weight of one exercise for today. Nothing changes before the button. */
export function NumbersOfDay({
  exercise,
  unit,
  saveLabel,
  removeLabel,
  busy = false,
  onSave,
  onRemove,
}: {
  exercise: Pick<
    SetupExercise,
    'exercise_key' | 'measure' | 'set_count' | 'target_amount' | 'load_grams'
  >;
  unit: WeightUnit;
  saveLabel: string;
  removeLabel?: string;
  busy?: boolean;
  onSave: (numbers: { sets: number; amount: number; loadGrams: number | null }) => void;
  onRemove?: () => void;
}) {
  const { measure, exercise_key: key } = exercise;
  const grams = exercise.load_grams ?? null;
  const loaded = measure === 'load_reps';
  const [sets, setSets] = useState(String(exercise.set_count));
  const [amount, setAmount] = useState(String(exercise.target_amount));
  const [load, setLoad] = useState(grams === null ? '' : String(shownLoad(grams, unit)));
  const [problem, setProblem] = useState<string>();
  const edit = (change: (text: string) => void) => (text: string) => {
    setProblem(undefined);
    change(text);
  };
  const save = () => {
    const most = AMOUNT_LIMITS[measure];
    const count = readNumber(sets, false);
    const each = readNumber(amount, false);
    const weight = load.trim() === '' ? null : readNumber(load, true);
    if (!count || count > MAX_SETS) return setProblem(`Use 1 to ${MAX_SETS} sets.`);
    if (!each || each > most) return setProblem(`Use a whole number from 1 to ${most}.`);
    if (weight === undefined || (weight !== null && toGrams(weight, unit) > MAX_LOAD_GRAMS))
      return setProblem('Check the weight. Use a number like 42.5.');
    const same = grams !== null && weight === shownLoad(grams, unit);
    onSave({
      sets: count,
      amount: each,
      // An unchanged weight keeps its exact grams.
      loadGrams: !loaded || weight === null ? null : same ? grams : toGrams(weight, unit),
    });
  };
  return (
    <View style={{ gap: 14 }}>
      {/* A walk is one walk. Only a plan that wants two of them asks how many. */}
      {isOneGo(measure) && exercise.set_count === 1 ? null : (
        <NumberStep
          label={isOneGo(measure) ? 'times' : 'sets'}
          text={sets}
          onChange={edit(setSets)}
          min={1}
          max={MAX_SETS}
        />
      )}
      <NumberStep
        label={amountWords[measure]}
        text={amount}
        onChange={edit(setAmount)}
        step={AMOUNT_STEPS[measure]}
        min={1}
        max={AMOUNT_LIMITS[measure]}
      />
      {loaded ? (
        <NumberStep
          label={unit}
          text={load}
          onChange={edit(setLoad)}
          step={loadStep(key, unit)}
          min={0}
          max={shownLoad(MAX_LOAD_GRAMS, unit)}
          decimals
        />
      ) : null}
      {problem ? (
        <DayText variant="label" color="danger" accessibilityRole="alert">
          {problem}
        </DayText>
      ) : null}
      <Action kind="primary" label={saveLabel} busy={busy} onPress={save} />
      {onRemove && removeLabel ? (
        <Action kind="danger" label={removeLabel} disabled={busy} onPress={onRemove} />
      ) : null}
    </View>
  );
}

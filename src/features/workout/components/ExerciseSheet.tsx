import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BottomSheet, DayText } from '@/design-system/daylight';
import { MAX_SETS, exerciseProblem, type ExerciseDraft } from '../logic/draft';
import { loadStep } from '../logic/exercises';
import {
  AMOUNT_LIMITS,
  AMOUNT_STEPS,
  MAX_LOAD_GRAMS,
  isOneGo,
  shownLoad,
  toGrams,
} from '../logic/units';
import type { Measure, WeightUnit } from '../types';
import { NumberStep, readNumber } from './NumberStep';
import { Action } from './parts';

const amountWords: Record<Measure, string> = {
  load_reps: 'reps in each set',
  reps: 'reps in each set',
  seconds: 'seconds in each set',
  minutes: 'minutes',
  steps: 'steps',
};

/** Sets, reps and the first weight of one exercise. Nothing changes before Save. */
export function ExerciseSheet({
  exercise,
  unit,
  onClose,
  onSave,
  onRemove,
  onMoveUp,
  onMoveDown,
}: {
  exercise?: ExerciseDraft;
  unit: WeightUnit;
  onClose: () => void;
  onSave: (exercise: ExerciseDraft) => void;
  onRemove: (exercise: ExerciseDraft) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  // The sheet keeps its words while it slides away.
  const [shown, setShown] = useState(exercise);
  const [sets, setSets] = useState('');
  const [target, setTarget] = useState('');
  const [load, setLoad] = useState('');
  const [problem, setProblem] = useState<string>();
  const key = exercise?.key;
  useEffect(() => {
    if (!exercise) return;
    setShown(exercise);
    setSets(String(exercise.sets));
    setTarget(String(exercise.target));
    setLoad(exercise.loadGrams === null ? '' : String(shownLoad(exercise.loadGrams, unit)));
    setProblem(undefined);
    // Only when another exercise opens: a move up or down keeps what was typed.
  }, [key]);
  if (!shown) return null;
  const loaded = shown.measure === 'load_reps';
  const step = loadStep(shown.key, unit);
  const edit = (change: (text: string) => void) => (text: string) => {
    setProblem(undefined);
    change(text);
  };
  const save = () => {
    const typed = load.trim() === '' ? null : readNumber(load, true);
    if (typed === undefined) return setProblem('Check the weight. Use a number like 42.5.');
    const untouched = shown.loadGrams !== null && typed === shownLoad(shown.loadGrams, unit);
    const next: ExerciseDraft = {
      ...shown,
      sets: readNumber(sets, false) ?? 0,
      target: readNumber(target, false) ?? 0,
      // An unchanged weight keeps its exact grams.
      loadGrams:
        !loaded || typed === null ? null : untouched ? shown.loadGrams : toGrams(typed, unit),
      isGuess: shown.isGuess && (untouched || typed === null),
    };
    const wrong = exerciseProblem(next);
    if (wrong) return setProblem(wrong);
    onSave(next);
  };
  return (
    <BottomSheet
      visible={exercise !== undefined}
      accessibilityLabel={shown.name}
      glass
      dismissOnBackdrop
      onRequestClose={onClose}
      header={
        <DayText variant="cardTitle" accessibilityRole="header">
          {shown.name}
        </DayText>
      }
      footer={
        <View style={{ gap: 10 }}>
          {problem ? (
            <DayText variant="label" color="danger" accessibilityRole="alert">
              {problem}
            </DayText>
          ) : null}
          <Action kind="primary" label="Save" onPress={save} />
        </View>
      }
    >
      <NumberStep
        label={isOneGo(shown.measure) ? 'times' : 'sets'}
        text={sets}
        onChange={edit(setSets)}
        min={1}
        max={MAX_SETS}
      />
      <NumberStep
        label={amountWords[shown.measure]}
        text={target}
        onChange={edit(setTarget)}
        step={AMOUNT_STEPS[shown.measure]}
        min={1}
        max={AMOUNT_LIMITS[shown.measure]}
      />
      {loaded ? (
        <>
          <NumberStep
            label={`${unit} to start with`}
            text={load}
            onChange={edit(setLoad)}
            step={step}
            min={0}
            max={shownLoad(MAX_LOAD_GRAMS, unit)}
            decimals
          />
          <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
            {shown.isGuess && shown.loadGrams !== null
              ? 'A careful guess. After your first workout the coach uses your real numbers.'
              : 'Leave it empty if you don’t know it yet. You can find it at the gym.'}
          </DayText>
        </>
      ) : null}
      {onMoveUp || onMoveDown ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Action label="Move up" disabled={!onMoveUp} onPress={() => onMoveUp?.()} />
          </View>
          <View style={{ flex: 1 }}>
            <Action label="Move down" disabled={!onMoveDown} onPress={() => onMoveDown?.()} />
          </View>
        </View>
      ) : null}
      <Action kind="danger" label="Remove" onPress={() => onRemove(shown)} />
    </BottomSheet>
  );
}

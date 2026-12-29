import type { SetValues, TrainingExercise } from '../logic/training';
import { isOneGo } from '../logic/units';
import type { WeightUnit } from '../types';
import { NumbersForm } from './NumbersForm';
import { Action } from './parts';

/** The numbers of one set at the gym. */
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
  const { measure, name } = exercise;
  return (
    <>
      <NumbersForm
        title={isOneGo(measure) ? name : `Set ${index + 1}`}
        line={
          measure === 'minutes'
            ? 'Distance is optional.'
            : measure === 'load_reps' && set.loadGrams === null
              ? `${name}. Which weight did you use? It should feel easy the first time.`
              : isOneGo(measure)
                ? 'How many did you walk?'
                : name
        }
        exerciseKey={exercise.key}
        measure={measure}
        start={set}
        unit={unit}
        saveLabel={set.done ? 'Save' : 'Save and mark done'}
        onSave={onSave}
      />
      {onRemove ? <Action kind="danger" label="Remove this set" onPress={onRemove} /> : null}
    </>
  );
}

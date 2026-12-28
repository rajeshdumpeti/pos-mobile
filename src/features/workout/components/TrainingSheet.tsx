import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Chip, DayText } from '@/design-system/daylight';
import type { Exercise } from '../logic/exercises';
import {
  REST_CHOICES,
  counts,
  isFinished,
  swapChoices,
  type SetValues,
  type Training,
} from '../logic/training';
import { countOf } from '../logic/words';
import { SetNumbers } from './SetNumbers';
import { Action, Row, RowCard } from './parts';

/** What the one sheet of the gym screen shows. */
export type SheetView =
  | { kind: 'numbers'; index: number }
  | { kind: 'all' }
  | { kind: 'menu' }
  | { kind: 'swap' }
  | { kind: 'hurt' }
  | { kind: 'rest' }
  | { kind: 'finish' };
export const sheetNames: Record<SheetView['kind'], string> = {
  numbers: 'The numbers of this set',
  all: 'All exercises',
  menu: 'More',
  swap: 'Swap this exercise',
  hurt: 'Something hurts',
  rest: 'Rest between sets',
  finish: 'Finish the workout',
};
export type SheetActions = {
  show: (view: SheetView) => void;
  close: () => void;
  numbers: (index: number, values: SetValues) => void;
  removeSet: (index: number) => void;
  goTo: (index: number) => void;
  addExercises: () => void;
  swap: (exercise: Exercise) => void;
  skip: () => void;
  rest: (seconds: number) => void;
  pause: () => void;
  finish: () => void;
  discard: () => void;
};

const restLabel = (seconds: number) =>
  seconds === 0 ? 'Off' : seconds % 60 ? `${seconds} s` : `${seconds / 60} min`;

export function TrainingSheet({
  view,
  training,
  mine,
  ringing,
  on,
}: {
  view: SheetView;
  training: Training;
  mine: readonly Exercise[];
  /** Something to offer when the phone may not ring yet. */
  ringing?: { label: string; onPress: () => void };
  on: SheetActions;
}) {
  const exercise = training.exercises[training.at];
  switch (view.kind) {
    case 'numbers':
      return exercise?.sets[view.index] ? (
        <SetNumbers
          key={`${exercise.key}-${view.index}`}
          exercise={exercise}
          index={view.index}
          unit={training.unit}
          onSave={(values) => on.numbers(view.index, values)}
          onRemove={exercise.sets.length > 1 ? () => on.removeSet(view.index) : undefined}
        />
      ) : null;
    case 'all':
      return (
        <>
          <Head title="All exercises" />
          <RowCard>
            {training.exercises.map((item, index) => {
              const done = item.sets.filter((set) => set.done).length;
              const ready = isFinished(item) && !item.skipped;
              return (
                <Row
                  key={item.key}
                  icon={ready ? 'check' : item.area === 'cardio' ? 'heart' : 'dumbbell'}
                  tone={ready ? 'success' : item.skipped ? 'quiet' : 'accent'}
                  title={item.name}
                  line={
                    item.skipped
                      ? 'Skipped today'
                      : `${done} of ${countOf(item.sets.length, 'set')}`
                  }
                  last={index === training.exercises.length - 1}
                  onPress={() => on.goTo(index)}
                />
              );
            })}
          </RowCard>
          <Action kind="dashed" icon="plus" label="Add an exercise" onPress={on.addExercises} />
        </>
      );
    case 'menu':
      return (
        <>
          <Head title={exercise?.name ?? training.name} />
          {exercise && !exercise.skipped ? (
            <>
              <Action label="Skip this exercise" onPress={on.skip} />
              <Action label="Something hurts" onPress={() => on.show({ kind: 'hurt' })} />
            </>
          ) : null}
          <Action
            label={`Rest between sets: ${restLabel(training.restSeconds)}`}
            onPress={() => on.show({ kind: 'rest' })}
          />
          <Action label="Pause and come back later" onPress={on.pause} />
          <Action label="Finish workout" onPress={() => on.show({ kind: 'finish' })} />
          <Action kind="danger" label="Delete this workout" onPress={on.discard} />
        </>
      );
    case 'swap': {
      const choices = swapChoices(training, mine);
      return (
        <>
          <Head
            title={`Swap ${exercise?.name}`}
            line={
              choices.length
                ? 'These train the same area. Your plan stays the same.'
                : 'There is no other exercise for this area. You can skip it instead.'
            }
          />
          {choices.length ? (
            <RowCard>
              {choices.map((item, index) => (
                <Row
                  key={item.key}
                  title={item.name}
                  last={index === choices.length - 1}
                  onPress={() => on.swap(item)}
                />
              ))}
            </RowCard>
          ) : null}
          <Action label={`Keep ${exercise?.name}`} onPress={on.close} />
        </>
      );
    }
    case 'hurt':
      return (
        <>
          <Head
            title="Stop this one"
            line="Do not push through pain. If it stays, ask a doctor. I can’t judge an injury."
          />
          <Action kind="primary" label="Skip it today" onPress={on.skip} />
          <Action label="Choose another exercise" onPress={() => on.show({ kind: 'swap' })} />
          <Action label="Finish the workout" onPress={() => on.show({ kind: 'finish' })} />
          <Action label="Go back" onPress={on.close} />
        </>
      );
    case 'rest':
      return (
        <>
          <Head
            title="Rest between sets"
            line="The timer starts when you mark a set as done. You can always skip it."
          />
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Rest between sets"
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
          >
            {REST_CHOICES.map((seconds) => (
              <Chip
                key={seconds}
                role="radio"
                label={restLabel(seconds)}
                accessibilityLabel={seconds === 0 ? 'Off' : `${seconds} seconds`}
                selected={training.restSeconds === seconds}
                onPress={() => on.rest(seconds)}
              />
            ))}
          </View>
          {ringing && training.restSeconds > 0 ? (
            <Action icon="bell" label={ringing.label} onPress={ringing.onPress} />
          ) : null}
          <Action kind="primary" label="Done" onPress={on.close} />
        </>
      );
    case 'finish': {
      const { done, left } = counts(training);
      return (
        <>
          <Head
            title={
              left
                ? `${countOf(left, 'set')} ${left === 1 ? 'is' : 'are'} not done`
                : 'All sets done'
            }
            line={
              done
                ? 'You can finish now. Everything you did is kept.'
                : 'You have not logged a set yet, so there is nothing to keep.'
            }
          />
          {done ? <Action kind="primary" label="Finish now" onPress={on.finish} /> : null}
          <Action label="Keep going" onPress={on.close} />
          <Action kind="danger" label="Delete this workout" onPress={on.discard} />
        </>
      );
    }
  }
}

function Head({ title, line }: { title: ReactNode; line?: string }) {
  return (
    <View style={{ gap: 3 }}>
      <DayText variant="cardTitle" accessibilityRole="header">
        {title}
      </DayText>
      {line ? <DayText color="textSecondary">{line}</DayText> : null}
    </View>
  );
}

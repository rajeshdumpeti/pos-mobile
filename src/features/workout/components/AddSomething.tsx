import { useState } from 'react';
import { View } from 'react-native';
import { BottomSheet, Chip, DayText, Icon, RoundButton, TextField } from '@/design-system/daylight';
import { randomId } from '@/lib/ids/randomId';
import { useCoachFacts, useStart } from '../data/useStart';
import { nextStep } from '../logic/coach';
import { MOST_TODAY, asExtras, emptySetup, putExercises, valuesOf } from '../logic/daySetup';
import { NAME_LIMIT } from '../logic/draft';
import {
  findExercise,
  hasExercise,
  isOwn,
  ownExercise,
  searchExercises,
  type Exercise,
} from '../logic/exercises';
import type { Schedule } from '../logic/schedule';
import { asPlanned } from '../logic/training';
import { useTellCoach } from '../tell/TellCoachContext';
import type { Measure, SetupExercise } from '../types';
import { BodyPicture } from './BodyPicture';
import { NumbersOfDay } from './NumbersOfDay';
import { Action, Row, RowCard } from './parts';
import { useAfterSheet } from './useAfterSheet';

/** What stands there before anybody typed: things people often do on the side. */
const IDEAS = ['walk_steps', 'easy_run', 'push_up', 'plank', 'dumbbell_row', 'crunch'];
const SHOWN = 6;
const ways: { measure: Measure; label: string }[] = [
  { measure: 'load_reps', label: 'Weight and reps' },
  { measure: 'reps', label: 'Reps' },
  { measure: 'minutes', label: 'Minutes' },
  { measure: 'steps', label: 'Steps' },
  { measure: 'seconds', label: 'Seconds' },
];
/** A walk is known in two ways. */
const walks: Partial<Record<Measure, string>> = { steps: 'walk_steps', minutes: 'brisk_walk' };
const isWalk = (exercise: Exercise) => Object.values(walks).includes(exercise.key);

/**
 * One button on any day: pick something, or write it. It counts for that day only, and the plan
 * stays as it is. Without a plan there is no day to put it on, so it starts right away.
 */
export function AddSomething({ date, schedule }: { date: string; schedule?: Schedule }) {
  const { prepare, busy } = useTellCoach();
  const start = useStart();
  const afterSheet = useAfterSheet();
  const [open, setOpen] = useState(false);
  /** A new number opens it fresh. */
  const [visit, setVisit] = useState(0);
  const setup = schedule ? valuesOf(schedule.setupOn(date)) : emptySetup;
  const here = new Set([
    ...(schedule?.sessionOn(date)?.exercises ?? []).map((item) => item.exercise_key),
    ...setup.exercises.filter((item) => item.change === 'added').map((item) => item.exercise_key),
  ]);
  const close = () => setOpen(false);
  const add = (item: SetupExercise) => {
    close();
    if (schedule?.plan)
      return void prepare(date, putExercises(setup, [item]), `${item.exercise_name} added`);
    afterSheet(() =>
      start({
        name: item.exercise_name,
        exercises: asExtras(putExercises(emptySetup, [item])),
      }),
    );
  };
  return (
    <>
      <Action
        icon="plus"
        label="Add something"
        disabled={busy || setup.exercises.length >= MOST_TODAY}
        onPress={() => {
          setVisit((old) => old + 1);
          setOpen(true);
        }}
      />
      <BottomSheet
        visible={open}
        glass
        dismissOnBackdrop
        accessibilityLabel="Add something"
        onRequestClose={close}
      >
        <Choose
          key={visit}
          here={here}
          line={
            schedule?.plan
              ? 'Only for this day. Your plan stays the same.'
              : 'It starts as a workout of its own.'
          }
          label={schedule?.plan ? 'Add' : 'Start'}
          onAdd={add}
        />
      </BottomSheet>
    </>
  );
}

function Choose({
  here,
  line,
  label,
  onAdd,
}: {
  here: ReadonlySet<string>;
  line: string;
  label: string;
  onAdd: (item: SetupExercise) => void;
}) {
  const { context, mine } = useCoachFacts();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<Exercise>();
  const name = text.trim().replace(/\s+/g, ' ');
  if (picked) {
    const planned = asPlanned(picked, context);
    const step = nextStep(planned, context.facts, context.today, context.unit);
    const choices = isOwn(picked)
      ? ways
      : isWalk(picked)
        ? ways.filter(({ measure }) => walks[measure])
        : [];
    // A name of its own that was used before is counted as it was then.
    const known = mine.some((item) => item.key === picked.key);
    return (
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <BodyPicture areas={[picked.area]} size={62} />
          <View style={{ flex: 1, gap: 2 }}>
            <DayText variant="cardTitle" accessibilityRole="header">
              {picked.name}
            </DayText>
            <DayText color="textSecondary">{line}</DayText>
          </View>
          <RoundButton
            icon="close"
            tone="soft"
            accessibilityLabel={`Something else than ${picked.name}`}
            onPress={() => setPicked(undefined)}
          />
        </View>
        {choices.length && !known ? (
          <View style={{ gap: 9 }}>
            <DayText variant="label" color="textSecondary">
              How do you count it?
            </DayText>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="How do you count it?"
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
            >
              {choices.map((way) => (
                <Chip
                  key={way.measure}
                  role="radio"
                  label={way.label}
                  selected={picked.measure === way.measure}
                  onPress={() =>
                    setPicked(
                      isOwn(picked)
                        ? { ...picked, measure: way.measure }
                        : findExercise(walks[way.measure]!),
                    )
                  }
                />
              ))}
            </View>
          </View>
        ) : null}
        <NumbersOfDay
          key={`${picked.key}-${picked.measure}`}
          exercise={{ ...planned, target_amount: step.amount, load_grams: step.loadGrams }}
          unit={context.unit}
          saveLabel={label}
          onSave={({ sets, amount, loadGrams }) =>
            onAdd({
              exercise_key: picked.key,
              exercise_name: picked.name,
              measure: picked.measure,
              area: picked.area,
              change: 'added',
              set_count: sets,
              target_amount: amount,
              load_grams: loadGrams,
              set_amounts: null,
            })
          }
        />
      </View>
    );
  }
  const found = (
    name
      ? searchExercises(name, undefined, mine)
      : [...mine, ...IDEAS.map((key) => findExercise(key)!)]
  )
    .filter((exercise) => !here.has(exercise.key))
    .slice(0, SHOWN);
  const canWrite = name.length > 1 && !hasExercise(name, mine);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <DayText variant="cardTitle" accessibilityRole="header">
          Add something
        </DayText>
        <DayText color="textSecondary">Pick one, or write your own.</DayText>
      </View>
      <TextField
        label="For example cricket with friends"
        formField
        value={text}
        maxLength={NAME_LIMIT}
        returnKeyType="done"
        clearButtonMode="while-editing"
        onChangeText={setText}
      />
      {canWrite || found.length ? (
        <RowCard>
          {canWrite ? (
            <Row
              areas={['other']}
              title={`Add “${name}”`}
              line="Your own"
              spoken={`Add ${name} as your own`}
              last={found.length === 0}
              trailing={plus}
              onPress={() => setPicked(ownExercise(name, randomId(), 'minutes'))}
            />
          ) : null}
          {found.map((exercise, index) => (
            <Row
              key={exercise.key}
              areas={[exercise.area]}
              title={exercise.name}
              last={index === found.length - 1}
              trailing={plus}
              onPress={() => setPicked(exercise)}
            />
          ))}
        </RowCard>
      ) : (
        <DayText color="textSecondary">
          {name.length > 1 ? 'That is already on this day.' : 'Write a little more.'}
        </DayText>
      )}
    </View>
  );
}
const plus = <Icon name="plus" size={20} strokeWidth={2.1} color="textSecondary" />;

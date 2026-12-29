import { useState } from 'react';
import { View } from 'react-native';
import { BottomSheet, Chip, DayScreen, DayText, Icon, TextField } from '@/design-system/daylight';
import { NAME_LIMIT } from '../logic/draft';
import {
  areaNames,
  hasExercise,
  ownExercise,
  searchExercises,
  type Exercise,
} from '../logic/exercises';
import { countOf } from '../logic/words';
import type { Area, Measure } from '../types';
import { Action, BottomBar, PageHeader, Row, RowCard } from './parts';

const areas: Area[] = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio'];
const ways: { measure: Measure; label: string; line: string }[] = [
  { measure: 'load_reps', label: 'Weight and reps', line: 'Like a bench press' },
  { measure: 'reps', label: 'Only reps', line: 'Like a push-up' },
  { measure: 'seconds', label: 'Seconds', line: 'Like a plank' },
  { measure: 'minutes', label: 'Minutes', line: 'Like a bike ride' },
  { measure: 'steps', label: 'Steps', line: 'Like a walk' },
];

/** Only has to differ from this person's other exercises. */
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

/** Tap to add, tap again to take it out. You can add many before going back. */
export function ExercisePicker({
  to,
  chosen: keys,
  most,
  mine,
  onToggle,
  onBack: back,
}: {
  /** Where the exercises go, for example "Upper body". */
  to: string;
  chosen: readonly string[];
  most: number;
  /** The person's own exercises. */
  mine: readonly Exercise[];
  onToggle: (exercise: Exercise) => void;
  onBack: () => void;
}) {
  const [text, setText] = useState('');
  const [area, setArea] = useState<Area>();
  const [own, setOwn] = useState(false);
  // What was here before this visit is changed on the workout's own page, not by a slip here.
  const [before] = useState(() => new Set(keys));
  const found = searchExercises(text, area, mine);
  const name = text.trim().replace(/\s+/g, ' ');
  const canWrite = name.length > 1 && !hasExercise(name, mine);
  const chosen = new Set(keys);
  const full = chosen.size >= most;
  const added = [...chosen].filter((key) => !before.has(key)).length;
  const shownAreas = mine.length > 0 ? [...areas, 'other' as const] : areas;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DayScreen tabBar={false} testID="workout-exercises">
          <PageHeader title="Exercises" line={`Tap to add to ${to}`} onBack={back} />
          <TextField
            label="Search, or write your own"
            formField
            value={text}
            maxLength={NAME_LIMIT}
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            onChangeText={setText}
          />
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Part of the body"
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
          >
            <Chip role="radio" label="All" selected={!area} onPress={() => setArea(undefined)} />
            {shownAreas.map((item) => (
              <Chip
                key={item}
                role="radio"
                label={areaNames[item]}
                selected={area === item}
                onPress={() => setArea(item)}
              />
            ))}
          </View>
          {full ? (
            <DayText variant="label" color="textSecondary" accessibilityRole="alert">
              {`${most} exercises is the most for one workout.`}
            </DayText>
          ) : null}
          {found.length > 0 || canWrite ? (
            <RowCard>
              {found.map((exercise, index) => {
                const on = chosen.has(exercise.key);
                const old = before.has(exercise.key);
                return (
                  <Row
                    key={exercise.key}
                    role="checkbox"
                    selected={on}
                    areas={[exercise.area]}
                    title={exercise.name}
                    line={old && on ? 'Already in this workout' : areaNames[exercise.area]}
                    disabled={(old && on) || (full && !on)}
                    last={index === found.length - 1 && !canWrite}
                    trailing={
                      <Icon
                        name={on ? 'checkCircle' : 'plus'}
                        size={22}
                        strokeWidth={2.1}
                        color={on ? 'success' : 'textSecondary'}
                      />
                    }
                    onPress={() => onToggle(exercise)}
                  />
                );
              })}
              {canWrite ? (
                <Row
                  title={`Add “${name}”`}
                  line="Your own exercise"
                  spoken={`Add ${name} as your own exercise`}
                  disabled={full}
                  last
                  trailing={<Icon name="plus" size={22} strokeWidth={2.1} color="textSecondary" />}
                  onPress={() => setOwn(true)}
                />
              ) : null}
            </RowCard>
          ) : (
            <DayText color="textSecondary" style={{ paddingHorizontal: 4 }}>
              Nothing found. Try another word, or write the whole name to add your own.
            </DayText>
          )}
        </DayScreen>
      </View>
      <BottomBar>
        <Action
          kind="primary"
          label={added > 0 ? `Done, ${countOf(added, 'exercise')} added` : 'Done'}
          onPress={back}
        />
      </BottomBar>
      <BottomSheet
        visible={own}
        accessibilityLabel={`How do you count ${name}?`}
        glass
        dismissOnBackdrop
        onRequestClose={() => setOwn(false)}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          {`How do you count “${name}”?`}
        </DayText>
        <RowCard>
          {ways.map((way, index) => (
            <Row
              key={way.measure}
              title={way.label}
              line={way.line}
              last={index === ways.length - 1}
              onPress={() => {
                onToggle(ownExercise(name, newId(), way.measure));
                setOwn(false);
                setText('');
              }}
            />
          ))}
        </RowCard>
      </BottomSheet>
    </View>
  );
}

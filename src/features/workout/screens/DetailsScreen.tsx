import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import {
  Banner,
  BottomSheet,
  Chip,
  DayScreen,
  DayText,
  GlassCard,
  RoundButton,
  Skeleton,
  SkeletonGroup,
  StateCard,
  useConfirm,
} from '@/design-system/daylight';
import { routes, useSafeNavigation } from '@/navigation';
import { useTraining } from '../TrainingContext';
import { Appear } from '../components/Appear';
import { CompareTable } from '../components/CompareTable';
import { NoteSheet } from '../components/NoteSheet';
import { NumbersForm } from '../components/NumbersForm';
import { TrainingToast } from '../components/TrainingToast';
import { Action, PageHeader, Row, RowCard } from '../components/parts';
import { useAfterSheet } from '../components/useAfterSheet';
import { useRecord } from '../data/useRecords';
import { useFirstUnit } from '../data/useWorkout';
import { pastTimes } from '../logic/coach';
import { longDate } from '../logic/dates';
import { canCorrect, doneCount, isDone, withSet, workoutMinutes } from '../logic/records';
import { setLabel, setSpoken } from '../logic/words';
import type { WeightUnit, Workout, WorkoutSet } from '../types';

type Sheet = { kind: 'menu' } | { kind: 'sets' } | { kind: 'numbers'; entry: number; set: number };

/** One finished workout: the plan next to what was done, and everything that can be put right. */
export function DetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useSafeNavigation();
  const { waiting, reading, canChange, offline, failure, retry, overview, today, ...record } =
    useRecord(id);
  // Just deleted here: it stays on the screen until the sheet has left and the page goes back.
  const last = useRef(record.workout);
  if (record.workout) last.current = record.workout;
  const workout = last.current;
  const plan = overview?.plan;
  const firstUnit = useFirstUnit(!plan);
  const back = () => navigation.backOrReplace(routes.app.index);
  return (
    <DayScreen tabBar={false} testID="workout-details" overlay={<TrainingToast bottom={34} />}>
      {workout ? (
        <Shown
          key={workout.id}
          workout={workout}
          unit={plan?.weight_unit ?? firstUnit}
          today={today}
          canChange={canChange}
          isLast={(key) => !overview || pastTimes(overview, key)[0]?.workout.id === workout.id}
          state={waiting ? (waiting.refused ?? 'waits') : undefined}
          onBack={back}
        />
      ) : (
        <>
          <PageHeader title="Workout" onBack={back} />
          {reading ? (
            <SkeletonGroup accessibilityLabel="Loading this workout">
              <Skeleton height={260} radius="summary" />
            </SkeletonGroup>
          ) : (
            <StateCard
              tone={offline ? 'notice' : 'error'}
              icon={offline ? 'wifi' : undefined}
              title={offline ? 'No signal' : 'This workout can’t be shown'}
              body={
                offline
                  ? 'It shows here when you are back online.'
                  : 'It may have been deleted. Your other workouts are safe.'
              }
              actionLabel="Try again"
              onAction={retry}
              referenceText={failure?.requestId ? `Support ID: ${failure.requestId}` : undefined}
            />
          )}
        </>
      )}
    </DayScreen>
  );
}

function Shown({
  workout,
  unit,
  today,
  canChange,
  isLast,
  state,
  onBack,
}: {
  workout: Workout;
  unit: WeightUnit;
  today: string;
  canChange: boolean;
  /** Nobody did this exercise after this workout. */
  isLast: (exerciseKey: string) => boolean;
  /** "waits" for the signal, or why the server did not take it. */
  state?: string;
  onBack: () => void;
}) {
  const { correct, remove, send, sending } = useTraining();
  const afterSheet = useAfterSheet();
  const [sheet, setSheet] = useState<Sheet>();
  const [open, setOpen] = useState(false);
  const [writing, setWriting] = useState(false);
  const { ask, dialog } = useConfirm();
  const show = (next: Sheet) => {
    setSheet(next);
    setOpen(true);
  };
  const change = (next: Workout, text: string) => correct(next, { text, was: workout });
  const canCorrectIt = canChange && canCorrect(workout, today);
  const askDelete = () => {
    setOpen(false);
    afterSheet(() =>
      ask({
        title: `Delete ${workout.name}?`,
        body: 'The coach forgets these numbers. Your plan stays.',
        action: 'Delete',
        run: async () => (await remove(workout))?.message,
        after: onBack,
      }),
    );
  };
  return (
    <>
      <PageHeader
        title={workout.name}
        line={`${longDate(workout.local_date)}, ${workoutMinutes(workout)} min`}
        onBack={onBack}
        trailing={
          canChange ? (
            <RoundButton
              icon="more"
              accessibilityLabel="More"
              onPress={() => show({ kind: 'menu' })}
            />
          ) : null
        }
      />
      {state && !sending ? (
        state === 'waits' ? (
          <Banner variant="offline" message="Saved on this phone. It goes out by itself later." />
        ) : (
          <Banner
            variant="error"
            message={state}
            actionLabel="Try again"
            onAction={() => void send()}
          />
        )
      ) : null}
      <Appear>
        <CompareTable entries={workout.entries} unit={unit} />
      </Appear>
      <Appear order={1} style={{ gap: 14 }}>
        {workout.note ? (
          <GlassCard radius={24} style={{ padding: 16, gap: 3 }}>
            <DayText variant="label">Note</DayText>
            <DayText color="textSecondary">{workout.note}</DayText>
          </GlassCard>
        ) : null}
        {canChange ? null : (
          <DayText color="textSecondary" style={{ paddingHorizontal: 4 }}>
            No signal. Your note and corrections are back when you are online.
          </DayText>
        )}
      </Appear>
      <NoteSheet
        open={writing}
        note={workout.note}
        onClose={() => setWriting(false)}
        onSave={(note) => change({ ...workout, note }, note ? 'Note saved' : 'Note removed')}
      />
      <BottomSheet
        visible={open}
        glass
        dismissOnBackdrop
        accessibilityLabel={sheet?.kind === 'menu' ? workout.name : 'Correct my numbers'}
        onRequestClose={() => setOpen(false)}
      >
        {sheet?.kind === 'menu' ? (
          <>
            <DayText variant="cardTitle" accessibilityRole="header">
              {workout.name}
            </DayText>
            <RowCard>
              {canCorrectIt ? (
                <>
                  <Row
                    icon="edit"
                    title={workout.note ? 'Change the note' : 'Add a note'}
                    onPress={() => {
                      setOpen(false);
                      afterSheet(() => setWriting(true));
                    }}
                  />
                  <Row
                    icon="dumbbell"
                    title="Correct my numbers"
                    onPress={() => setSheet({ kind: 'sets' })}
                  />
                </>
              ) : null}
              <Row
                icon="trash"
                tone="danger"
                title="Delete this workout"
                last
                onPress={askDelete}
              />
            </RowCard>
            <Action label="Close" onPress={() => setOpen(false)} />
          </>
        ) : sheet?.kind === 'numbers' ? (
          <OneSet
            workout={workout}
            at={sheet}
            unit={unit}
            onBack={() => setSheet({ kind: 'sets' })}
            onSave={(next) => {
              setOpen(false);
              // Only the last time decides what comes next.
              const key = workout.entries[sheet.entry]!.exercise_key;
              change(next, isLast(key) ? 'Corrected. Next time is updated too.' : 'Corrected');
            }}
          />
        ) : (
          <>
            <Head title="Correct my numbers" line="Tap the set you want to change." />
            {workout.entries.map((entry, entryIndex) => (
              <View key={`${entry.exercise_key}-${entryIndex}`} style={{ gap: 8 }}>
                <DayText variant="label">{entry.exercise_name}</DayText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {entry.sets.map((set, setIndex) => {
                    const values = valuesOf(set);
                    return (
                      <Chip
                        key={setIndex}
                        label={values ? setLabel(entry.measure, values, unit) : 'Not done'}
                        accessibilityLabel={`${entry.exercise_name}, set ${setIndex + 1}, ${
                          values ? setSpoken(entry.measure, values, unit) : 'not done'
                        }`}
                        onPress={() =>
                          setSheet({ kind: 'numbers', entry: entryIndex, set: setIndex })
                        }
                      />
                    );
                  })}
                </View>
              </View>
            ))}
            <Action label="Close" onPress={() => setOpen(false)} />
          </>
        )}
      </BottomSheet>
      {dialog}
    </>
  );
}

const valuesOf = (set: WorkoutSet) =>
  set.amount === null
    ? undefined
    : {
        amount: set.amount,
        loadGrams: set.load_grams ?? null,
        distanceMeters: set.distance_meters ?? null,
      };

function Head({ title, line }: { title: string; line: string }) {
  return (
    <View style={{ gap: 2 }}>
      <DayText variant="cardTitle" accessibilityRole="header">
        {title}
      </DayText>
      <DayText color="textSecondary">{line}</DayText>
    </View>
  );
}

function OneSet({
  workout,
  at,
  unit,
  onBack,
  onSave,
}: {
  workout: Workout;
  at: { entry: number; set: number };
  unit: WeightUnit;
  onBack: () => void;
  onSave: (workout: Workout) => void;
}) {
  const entry = workout.entries[at.entry];
  const set = entry?.sets[at.set];
  if (!entry || !set) return null;
  // A workout needs one finished set. The last one can be changed, not taken away.
  const canClear = isDone(set) && doneCount(workout).done > 1;
  return (
    <>
      <NumbersForm
        title={`${entry.exercise_name}, set ${at.set + 1}`}
        line={
          isDone(set) ? undefined : 'This set is not done yet. Save it if you did it after all.'
        }
        exerciseKey={entry.exercise_key}
        measure={entry.measure}
        start={
          valuesOf(set) ?? {
            amount: entry.target_amount,
            loadGrams: entry.target_load_grams ?? null,
            distanceMeters: null,
          }
        }
        unit={unit}
        saveLabel="Save"
        onSave={(values) => onSave(withSet(workout, at.entry, at.set, values))}
      />
      {canClear ? (
        <Action
          kind="danger"
          label="I did not do this set"
          onPress={() => onSave(withSet(workout, at.entry, at.set, null))}
        />
      ) : null}
      <Action label="Back to all sets" onPress={onBack} />
    </>
  );
}

import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import {
  Banner,
  DayScreen,
  DayText,
  GlassCard,
  Icon,
  daylightHaptics,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useTraining } from '../TrainingContext';
import { Appear } from '../components/Appear';
import { NoteSheet } from '../components/NoteSheet';
import { Action, BottomBar, Row, RowCard, SectionTitle } from '../components/parts';
import { useWorkout } from '../data/useWorkout';
import { nextStep } from '../logic/coach';
import { doneCount, isDone, plannedAs, workoutMinutes } from '../logic/records';
import { asWorkout } from '../logic/training';
import { defaultWeightUnit } from '../logic/units';
import { countOf, nextRow } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { Workout, WorkoutOverview } from '../types';

/** After the last set: what was done, and what the coach asks next time. */
export function FinishedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { overview } = useWorkout();
  const { unsent, ready } = useTraining();
  const waiting = unsent.find((item) => item.id === id);
  const workout =
    overview?.recent_workouts.find((item) => item.id === id) ??
    (waiting && asWorkout(waiting, overview?.plan ?? null));
  // Between "sent" and "read again" the last answer stays on the screen.
  const last = useRef(workout);
  if (workout) last.current = workout;
  if (!last.current) return ready ? <Redirect href={workoutRoutes.home} /> : null;
  return <Finished workout={last.current} overview={overview} />;
}

function Finished({ workout, overview }: { workout: Workout; overview?: WorkoutOverview }) {
  const { colors } = useTheme().daylight;
  const router = useRouter();
  const { unsent, sending, send, correct } = useTraining();
  const [writing, setWriting] = useState(false);
  useEffect(() => daylightHaptics.success(), []);
  const waiting = unsent.find((item) => item.id === workout.id);
  const { done, all } = doneCount(workout);
  const unit = overview?.plan?.weight_unit ?? defaultWeightUnit();
  const facts = overview ?? { recent_workouts: [workout], next_targets: [] };
  const entries = workout.entries.filter((entry) => entry.sets.some(isDone));
  const home = () =>
    router.canDismiss() ? router.dismissTo(workoutRoutes.home) : router.replace(workoutRoutes.home);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DayScreen tabBar={false} testID="workout-finished">
          <Appear style={{ alignItems: 'center', gap: 10, paddingTop: 18, paddingBottom: 6 }}>
            <View
              style={{
                width: 62,
                height: 62,
                borderRadius: 31,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.success,
              }}
            >
              <Icon name="check" size={32} strokeWidth={3} color="onSuccess" />
            </View>
            <DayText variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
              {`${workout.name} is done`}
            </DayText>
            <DayText color="textSecondary" style={{ textAlign: 'center' }}>
              {`${done === all ? countOf(done, 'set') : `${done} of ${countOf(all, 'set')}`}, ${workoutMinutes(workout)} min`}
            </DayText>
          </Appear>
          {waiting?.refused ? (
            <Banner
              variant="error"
              message={waiting.refused}
              actionLabel={sending ? undefined : 'Try again'}
              onAction={() => void send()}
            />
          ) : waiting && !sending ? (
            <Banner
              variant="offline"
              message="Saved on this phone. It goes out by itself when the signal is back."
            />
          ) : null}
          <Appear order={1} style={{ gap: 14 }}>
            <SectionTitle title="Next time" line="What I will ask, and why" />
            <RowCard>
              {entries.map((entry, index) => (
                <Row
                  key={entry.exercise_key}
                  last={index === entries.length - 1}
                  {...nextRow(
                    entry,
                    nextStep(plannedAs(entry, overview), facts, workout.local_date, unit),
                    unit,
                  )}
                />
              ))}
            </RowCard>
          </Appear>
          <Appear order={2} style={{ gap: 14 }}>
            {workout.note ? (
              <GlassCard radius={24} style={{ padding: 16, gap: 3 }}>
                <DayText variant="label">Note</DayText>
                <DayText color="textSecondary">{workout.note}</DayText>
              </GlassCard>
            ) : null}
            <Action
              label={workout.note ? 'Change the note' : 'Add a note'}
              onPress={() => setWriting(true)}
            />
          </Appear>
        </DayScreen>
      </View>
      <BottomBar>
        <Action kind="primary" label="Done" onPress={home} />
      </BottomBar>
      <NoteSheet
        open={writing}
        note={workout.note}
        onClose={() => setWriting(false)}
        onSave={(note) => correct({ ...workout, note })}
      />
    </View>
  );
}

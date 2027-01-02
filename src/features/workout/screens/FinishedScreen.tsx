import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Banner, DayScreen, DayText, GlassCard, daylightHaptics } from '@/design-system/daylight';
import { sendArrival } from '@/features/today/board/arrival';
import { SunChart } from '@/features/today/board/components/SunChart';
import { useSpokenCoach } from '@/features/spoken-coach/useSpokenCoach';
import { routes } from '@/navigation';
import { useTraining } from '../TrainingContext';
import { Appear } from '../components/Appear';
import { HearCoach } from '../components/HearCoach';
import { NoteSheet } from '../components/NoteSheet';
import { Action, BottomBar, Row, RowCard, SectionTitle } from '../components/parts';
import { useWorkout } from '../data/useWorkout';
import { nextStep } from '../logic/coach';
import { doneCount, isDone, plannedAs, workoutMinutes } from '../logic/records';
import { comparedWithLast, workoutSpoken } from '../logic/spoken';
import { asWorkout } from '../logic/training';
import { defaultWeightUnit } from '../logic/units';
import { countOf, nextRow } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { Workout, WorkoutOverview } from '../types';

/** Somebody who opens this page again later knows it already. */
const JUST_NOW_MS = 2 * 60_000;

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
  const router = useRouter();
  const { unsent, sending, send, correct } = useTraining();
  const [writing, setWriting] = useState(false);
  useEffect(() => daylightHaptics.success(), []);
  const waiting = unsent.find((item) => item.id === workout.id);
  const { done, all } = doneCount(workout);
  const unit = overview?.plan?.weight_unit ?? defaultWeightUnit();
  const facts = overview ?? { recent_workouts: [workout], next_targets: [] };
  const entries = workout.entries.filter((entry) => entry.sets.some(isDone));
  const coach = useSpokenCoach();
  const [fresh] = useState(() => Date.now() - Date.parse(workout.finished_at) < JUST_NOW_MS);
  const said = useRef(false);
  const words = workoutSpoken(workout, unit, overview);
  const { on, praise } = coach;
  // Also right after "Yes, let me hear it".
  useEffect(() => {
    if (!on || !fresh || said.current) return;
    said.current = true;
    void praise(words);
  }, [fresh, on, praise, words]);
  const home = () =>
    router.canDismiss() ? router.dismissTo(workoutRoutes.home) : router.replace(workoutRoutes.home);
  /** Today, where the light of this workout flies into the sun. */
  const myDay = () => {
    sendArrival();
    if (router.canDismiss()) router.dismissTo(routes.app.index);
    else router.replace(routes.app.index);
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DayScreen tabBar={false} testID="workout-finished">
          <Appear style={{ alignItems: 'center', gap: 10, paddingTop: 18, paddingBottom: 6 }}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ width: 178, height: 178, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ position: 'absolute' }}>
                <SunChart
                  size={178}
                  parts={[{ kind: 'training', name: workout.name, line: '', total: all, done }]}
                />
              </View>
              <DayText
                variant="metric"
                maxFontSizeMultiplier={1.2}
                style={{ fontSize: 36, lineHeight: 40 }}
              >
                {String(done)}
              </DayText>
              <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.1}>
                {done === 1 ? 'set' : 'sets'}
              </DayText>
            </View>
            <DayText variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
              {`${workout.name} is done`}
            </DayText>
            <DayText style={{ textAlign: 'center' }}>
              {comparedWithLast(workout, unit, facts)}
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
          {fresh ? <HearCoach coach={coach} /> : null}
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
        <Action kind="primary" label="See my day" onPress={myDay} />
        <Action label="Back to Workout" onPress={home} />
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

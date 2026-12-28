import { Redirect, useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import type { NativeStackNavigationProp } from 'expo-router/native-stack';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import {
  BottomSheet,
  CoachCard,
  DayScreen,
  DayText,
  SegmentedControl,
} from '@/design-system/daylight';
import { resolveTimeZone } from '@/features/today/time';
import { routes, useSafeNavigation } from '@/navigation';
import { usePlanDraft } from '../PlanDraftProvider';
import { ReminderCard } from '../components/ReminderCard';
import { UndoToast } from '../components/UndoToast';
import { WeekdayPicker } from '../components/WeekdayPicker';
import {
  Action,
  BottomBar,
  FailureBanner,
  PageHeader,
  Row,
  RowCard,
  SectionTitle,
} from '../components/parts';
import { usePlanActions, useWorkout } from '../data/useWorkout';
import {
  MAX_SESSIONS,
  changeUnit,
  draftFromPlan,
  newKey,
  nextSessionName,
  planBody,
  planProblem,
  toggleWeekday,
  type PlanDraft,
} from '../logic/draft';
import { daysCoach, sizeLine } from '../logic/words';
import { workoutRoutes } from '../routes';

export function PlanScreen() {
  const { draft } = usePlanDraft();
  // Nothing to show, for example after a reload: go back to the start.
  return draft ? <Plan draft={draft} /> : <Redirect href={workoutRoutes.home} />;
}

const units = [
  { key: 'kg', label: 'kg', accessibilityLabel: 'Kilograms' },
  { key: 'lb', label: 'lb', accessibilityLabel: 'Pounds' },
] as const;

function Plan({ draft }: { draft: PlanDraft }) {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const native = useNavigation<NativeStackNavigationProp<Record<string, undefined>>>();
  const { overview } = useWorkout();
  const { changed, begin, update } = usePlanDraft();
  const { run, failure, clearFailure } = usePlanActions();
  const [working, setWorking] = useState<'save' | 'delete'>();
  const [tried, setTried] = useState(false);
  const [sheet, setSheet] = useState<'leave' | 'delete'>();
  /** Why this screen may close: it was saved or deleted, or the changes were given up. */
  const [leave, setLeave] = useState<'finished' | 'given-up'>();
  const leaving = useRef<Parameters<typeof native.dispatch>[0] | undefined>(undefined);
  const editing = draft.mode === 'edit';
  const problem = planProblem(draft);
  const coach = daysCoach(draft.weekdays);

  usePreventRemove(changed && !leave, ({ data }) => {
    leaving.current = data.action;
    setSheet('leave');
  });
  // Leaves only after the guard above has been taken down.
  useEffect(() => {
    if (leave === 'finished') {
      if (router.canDismiss()) router.dismissTo(workoutRoutes.home);
      else router.replace(workoutRoutes.home);
    } else if (leave === 'given-up') {
      const action = leaving.current;
      // The sheet finishes closing first.
      const timer = setTimeout(() => action && native.dispatch(action), 450);
      return () => clearTimeout(timer);
    }
  }, [leave, native, router]);

  const save = async () => {
    setTried(true);
    if (problem || working) return;
    setWorking('save');
    const saved = await run({
      type: 'save',
      body: planBody(draft, resolveTimeZone() ?? 'UTC'),
    });
    setWorking(undefined);
    if (saved) setLeave('finished');
  };
  const remove = async () => {
    setWorking('delete');
    const deleted = await run({ type: 'delete', version: draft.version! });
    setWorking(undefined);
    setSheet(undefined);
    if (deleted) setLeave('finished');
  };
  const openNewest = () => {
    clearFailure();
    if (overview?.plan) begin(draftFromPlan(overview.plan));
    else setLeave('finished');
  };
  const addSession = () => {
    const key = newKey();
    update((old) => ({
      ...old,
      sessions: [...old.sessions, { key, name: nextSessionName(old.sessions), exercises: [] }],
    }));
    router.navigate({ pathname: workoutRoutes.session, params: { key } });
  };
  const newest = failure?.kind === 'conflict' || failure?.kind === 'gone';
  const kept = overview?.recent_workouts.length ?? 0;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DayScreen tabBar={false} testID="workout-plan" overlay={<UndoToast />}>
          <PageHeader
            title={editing ? 'My plan' : draft.source === 'own' ? 'My own plan' : 'Your plan'}
            line={
              editing
                ? 'Changes start with your next workout'
                : draft.mode === 'again'
                  ? 'It replaces your old plan. Your history stays.'
                  : 'Change anything before you start'
            }
            onBack={() => navigation.backOrReplace(routes.app.index)}
          />
          {draft.source === 'coach' ? (
            <CoachCard glass label="Coach" headline={coach.headline} reason={coach.reason} />
          ) : null}
          <SectionTitle title="Training days" />
          <WeekdayPicker
            selected={draft.weekdays}
            onToggle={(day) =>
              update((old) => ({ ...old, weekdays: toggleWeekday(old.weekdays, day) }))
            }
          />
          <SectionTitle title="Workouts" line="They take turns on your days" />
          {draft.sessions.length > 0 ? (
            <RowCard>
              {draft.sessions.map((session, index) => (
                <Row
                  key={session.key}
                  icon="dumbbell"
                  title={session.name.trim() || 'No name yet'}
                  line={sizeLine(session.exercises)}
                  last={index === draft.sessions.length - 1}
                  onPress={() =>
                    router.navigate({
                      pathname: workoutRoutes.session,
                      params: { key: session.key },
                    })
                  }
                />
              ))}
            </RowCard>
          ) : null}
          {draft.sessions.length < MAX_SESSIONS ? (
            <Action kind="dashed" icon="plus" label="Add a workout" onPress={addSession} />
          ) : null}
          <SectionTitle title="Weights in" />
          <SegmentedControl
            options={units}
            selectedKey={draft.unit}
            onSelect={(unit) => update((old) => changeUnit(old, unit))}
          />
          <ReminderCard />
          {editing ? (
            <View style={{ gap: 12, marginTop: 10 }}>
              <Action
                label="Let the coach make a new one"
                // Replaced, not stacked: the old plan must not wait behind the new one.
                onPress={() => router.replace(workoutRoutes.questions)}
              />
              <Action kind="danger" label="Delete this plan" onPress={() => setSheet('delete')} />
            </View>
          ) : null}
        </DayScreen>
      </View>
      <BottomBar>
        {/* Beside the button, where the finger and the eyes are. */}
        <FailureBanner
          failure={failure}
          actionLabel={newest ? 'Open the newest' : undefined}
          onAction={newest ? openNewest : undefined}
        />
        {tried && problem ? (
          <DayText variant="label" color="danger" accessibilityRole="alert">
            {problem}
          </DayText>
        ) : null}
        <Action
          kind="primary"
          label={editing ? 'Save changes' : 'Use this plan'}
          busy={working === 'save'}
          disabled={editing && !changed}
          onPress={() => void save()}
        />
      </BottomBar>
      <BottomSheet
        visible={sheet === 'leave'}
        accessibilityLabel="Leave without saving?"
        glass
        onRequestClose={() => setSheet(undefined)}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          Leave without saving?
        </DayText>
        <DayText color="textSecondary">Your changes will be lost.</DayText>
        <Action kind="primary" label="Keep editing" onPress={() => setSheet(undefined)} />
        <Action
          label="Leave"
          onPress={() => {
            setSheet(undefined);
            setLeave('given-up');
          }}
        />
      </BottomSheet>
      <BottomSheet
        visible={sheet === 'delete'}
        accessibilityLabel="Delete this plan?"
        glass
        onRequestClose={() => (working ? undefined : setSheet(undefined))}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          Delete this plan?
        </DayText>
        <DayText color="textSecondary">
          {kept
            ? `The days and exercises are deleted. Every workout you did stays in your history.`
            : 'The days and exercises are deleted. You can make a new plan any time.'}
        </DayText>
        <Action
          kind="danger"
          label="Delete plan"
          busy={working === 'delete'}
          onPress={() => void remove()}
        />
        <Action
          label="Keep it"
          disabled={working === 'delete'}
          onPress={() => setSheet(undefined)}
        />
      </BottomSheet>
    </View>
  );
}

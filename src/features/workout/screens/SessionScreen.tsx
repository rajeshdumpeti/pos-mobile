import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  BottomSheet,
  DayScreen,
  DayText,
  GlassCard,
  RoundButton,
  TextField,
  useConfirm,
} from '@/design-system/daylight';
import { routes, useSafeNavigation } from '@/navigation';
import { usePlanDraft } from '../PlanDraftProvider';
import { ExerciseSheet } from '../components/ExerciseSheet';
import { UndoToast } from '../components/UndoToast';
import { Action, PageHeader, Row, RowCard } from '../components/parts';
import { useAfterSheet } from '../components/useAfterSheet';
import {
  MAX_EXERCISES,
  NAME_LIMIT,
  type ExerciseDraft,
  type PlanDraft,
  type SessionDraft,
} from '../logic/draft';
import { loadLabel } from '../logic/units';
import { loadSpoken, setsLabel, setsSpoken, sizeLine } from '../logic/words';
import { workoutRoutes } from '../routes';

export function SessionScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { draft } = usePlanDraft();
  const session = draft?.sessions.find((item) => item.key === key);
  const [opened] = useState(Boolean(session));
  // Just removed: this screen is already closing, so it must not go anywhere else.
  if (draft && opened && !session) return null;
  return draft && session ? (
    <Session draft={draft} session={session} />
  ) : (
    <Redirect href={draft ? workoutRoutes.plan : workoutRoutes.home} />
  );
}

/** One workout of the plan: its name and its exercises, in the order you do them. */
function Session({ draft, session }: { draft: PlanDraft; session: SessionDraft }) {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const { updateSession, remove } = usePlanDraft();
  const [open, setOpen] = useState<string>();
  const [naming, setNaming] = useState<string>();
  const { ask, dialog } = useConfirm();
  const afterSheet = useAfterSheet();
  const exercises = session.exercises;
  const back = () => navigation.backOrReplace(routes.app.index);
  const change = (next: (list: ExerciseDraft[]) => ExerciseDraft[]) =>
    updateSession(session.key, (old) => ({ ...old, exercises: next(old.exercises) }));
  const index = exercises.findIndex((exercise) => exercise.key === open);
  const move = (by: -1 | 1) =>
    change((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(index + by, 0, item!);
      return next;
    });
  const name = naming?.trim();
  return (
    <View style={{ flex: 1 }}>
      <DayScreen tabBar={false} testID="workout-session" overlay={<UndoToast />}>
        <PageHeader
          title={session.name}
          line={sizeLine(exercises)}
          onBack={back}
          trailing={
            <RoundButton
              icon="edit"
              accessibilityLabel="Change the name"
              onPress={() => setNaming(session.name)}
            />
          }
        />
        {exercises.length > 0 ? (
          <RowCard>
            {exercises.map((exercise, position) => {
              const load =
                exercise.measure === 'load_reps' && exercise.loadGrams ? exercise.loadGrams : null;
              return (
                <Row
                  key={exercise.key}
                  icon={exercise.area === 'cardio' ? 'heart' : 'dumbbell'}
                  tone={exercise.area === 'cardio' ? 'success' : 'accent'}
                  title={exercise.name}
                  line={`${setsLabel(exercise)}${load ? `, start with ${loadLabel(load, draft.unit).replace(' ', '\u00a0')}` : ''}`}
                  spoken={`${exercise.name}, ${setsSpoken(exercise)}${load ? `, start with ${loadSpoken(load, draft.unit)}` : ''}`}
                  last={position === exercises.length - 1}
                  onPress={() => setOpen(exercise.key)}
                />
              );
            })}
          </RowCard>
        ) : (
          <GlassCard radius={24} style={{ padding: 18 }}>
            <DayText color="textSecondary">
              Add your first exercise. Pick from the list or write your own.
            </DayText>
          </GlassCard>
        )}
        {exercises.length < MAX_EXERCISES ? (
          <Action
            kind="dashed"
            icon="plus"
            label="Add an exercise"
            onPress={() =>
              router.navigate({ pathname: workoutRoutes.exercises, params: { key: session.key } })
            }
          />
        ) : (
          <DayText variant="support" color="textSecondary" style={{ paddingHorizontal: 4 }}>
            {`${MAX_EXERCISES} exercises is the most for one workout.`}
          </DayText>
        )}
        {draft.sessions.length > 1 ? (
          <Action
            kind="danger"
            label="Remove this workout"
            onPress={() =>
              ask({
                title: `Remove ${session.name.trim() || 'this workout'}?`,
                body: 'It is taken out of your plan with its exercises.',
                action: 'Remove',
                run: () => undefined,
                after: () => {
                  back();
                  remove(`${session.name} removed`, (old) => ({
                    ...old,
                    sessions: old.sessions.filter((item) => item.key !== session.key),
                  }));
                },
              })
            }
          />
        ) : null}
      </DayScreen>
      <ExerciseSheet
        exercise={exercises[index]}
        unit={draft.unit}
        onClose={() => setOpen(undefined)}
        onSave={(saved) => {
          change((list) => list.map((item) => (item.key === saved.key ? saved : item)));
          setOpen(undefined);
        }}
        onMoveUp={index > 0 ? () => move(-1) : undefined}
        onMoveDown={index >= 0 && index < exercises.length - 1 ? () => move(1) : undefined}
        onRemove={(removed) => {
          setOpen(undefined);
          afterSheet(() =>
            ask({
              title: `Remove ${removed.name}?`,
              body: 'It is taken out of this workout.',
              action: 'Remove',
              run: () =>
                remove(`${removed.name} removed`, (old) => ({
                  ...old,
                  sessions: old.sessions.map((item) =>
                    item.key === session.key
                      ? { ...item, exercises: item.exercises.filter((x) => x.key !== removed.key) }
                      : item,
                  ),
                })),
            }),
          );
        }}
      />
      {dialog}
      <BottomSheet
        visible={naming !== undefined}
        accessibilityLabel="Name of this workout"
        glass
        dismissOnBackdrop
        onRequestClose={() => setNaming(undefined)}
      >
        <TextField
          label="Name of this workout"
          formField
          autoFocus
          selectTextOnFocus
          value={naming ?? ''}
          maxLength={NAME_LIMIT}
          returnKeyType="done"
          onChangeText={setNaming}
        />
        <Action
          kind="primary"
          label="Save name"
          disabled={!name}
          onPress={() => {
            updateSession(session.key, (old) => ({ ...old, name: name! }));
            setNaming(undefined);
          }}
        />
      </BottomSheet>
    </View>
  );
}

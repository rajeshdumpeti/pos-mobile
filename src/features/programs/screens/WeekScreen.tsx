import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  BottomSheet,
  Button,
  CoachCard,
  DayPressable,
  DayScreen,
  DayText,
  GlassCard,
  Icon,
  InfoTip,
  Skeleton,
  SkeletonGroup,
  StateCard,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes, useSafeNavigation } from '@/navigation';
import { useDraft } from '../DraftProvider';
import { HabitIcon } from '../components/HabitIcon';
import {
  FailureBanner,
  FormCard,
  PageHeader,
  ProgramsTabBar,
  SectionTitle,
} from '../components/parts';
import { useProgram, useProgramActions, useProgramWeek } from '../data/usePrograms';
import { draftFromProgram, editBody } from '../logic/draft';
import { clockLabel, shiftClock, shortDate, targetInWeek, weekdayName } from '../logic/format';
import { weeksCompleted } from '../logic/status';
import { programRoutes } from '../routes';
import type { Program, ProgramWeek } from '../types';
import { Confirm } from './ProgramHomeScreen';
import { resolveTimeZone } from '@/features/today/time';

const resultWords: Record<ProgramWeek['result'], string> = {
  upcoming: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
  not_completed: 'Not completed',
  paused: 'Paused',
  ended: 'Ended',
};

export function WeekScreen() {
  const { id, n } = useLocalSearchParams<{ id?: string; n?: string }>();
  const navigation = useSafeNavigation();
  const { program, failure, refresh } = useProgram(id);
  const back = () => navigation.backOrReplace(routes.app.index);
  if (program)
    return (
      <Weeks
        program={program}
        isPast={Boolean(id)}
        initial={Number(n) || undefined}
        onBack={back}
      />
    );
  return (
    <DayScreen testID="program-week" overlay={<ProgramsTabBar />}>
      <PageHeader title="Week" onBack={back} />
      {failure ? (
        <StateCard
          title="This program is unavailable"
          body={failure.message}
          actionLabel="Try again"
          onAction={refresh}
        />
      ) : (
        <SkeletonGroup accessibilityLabel="Loading the week" style={{ gap: 14 }}>
          <Skeleton height={230} radius="summary" />
          <Skeleton height={300} radius="summary" />
        </SkeletonGroup>
      )}
    </DayScreen>
  );
}

function Weeks({
  program,
  isPast,
  initial,
  onBack,
}: {
  program: Program;
  isPast: boolean;
  initial?: number;
  onBack: () => void;
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const router = useRouter();
  const [number, setNumber] = useState(
    initial && initial <= program.length_weeks ? initial : program.current_week.number,
  );
  const [asking, setAsking] = useState(false);
  const [working, setWorking] = useState(false);
  const { week, failure, refresh } = useProgramWeek(program, number);
  const { run, failure: saveFailure } = useProgramActions();
  const completed = weeksCompleted(program);
  return (
    <DayScreen testID="program-week" overlay={<ProgramsTabBar />}>
      <PageHeader
        title={`Week ${number}`}
        subtitle={
          week ? `${shortDate(week.start_date)} to ${shortDate(week.end_date)}` : program.name
        }
        onBack={onBack}
        trailing={week ? <ResultPill result={week.result} /> : undefined}
      />
      <FailureBanner failure={saveFailure} />
      {week ? (
        <>
          <Scores week={week} />
          <Insight program={program} week={week} editable={!isPast} run={run} />
          <SectionTitle title="Habits" />
          <FormCard>
            {week.habits.map((habit, index) => (
              <View
                key={habit.habit_id}
                accessible
                accessibilityLabel={`${habit.name}, ${habit.done} of ${habit.out_of} days${habit.rest_days ? `, including ${habit.rest_days} rest days` : ''}`}
                style={{
                  minHeight: 50,
                  paddingVertical: 8,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderBottomWidth: index === week.habits.length - 1 ? 0 : 1,
                  borderBottomColor: daylight.layered.divider,
                }}
              >
                <HabitIcon name={habit.kind} size={30} />
                <DayText variant="label" style={{ flex: 1 }}>
                  {habit.name}
                </DayText>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {Array.from({ length: habit.out_of }, (_, dot) => (
                    <View
                      key={dot}
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 5,
                        backgroundColor: dot < habit.done ? colors.success : colors.track,
                      }}
                    />
                  ))}
                </View>
                <DayText
                  variant="link"
                  color="textSecondary"
                  style={{ minWidth: 42, textAlign: 'right' }}
                >
                  {`${habit.done} of ${habit.out_of}`}
                </DayText>
              </View>
            ))}
          </FormCard>
          {week.habits.some((habit) => habit.rest_days > 0) ? (
            <DayText variant="support" color="textSecondary" style={{ paddingHorizontal: 4 }}>
              Planned rest days count as done.
            </DayText>
          ) : null}
        </>
      ) : failure ? (
        <StateCard
          title="This week is unavailable"
          body={failure.message}
          actionLabel="Try again"
          onAction={refresh}
        />
      ) : (
        <SkeletonGroup accessibilityLabel="Loading the week" style={{ gap: 14 }}>
          <Skeleton height={230} radius="summary" />
          <Skeleton height={300} radius="summary" />
        </SkeletonGroup>
      )}
      <SectionTitle
        title={program.length_weeks === 1 ? 'The week' : `All ${program.length_weeks} weeks`}
        line={`${completed} completed${isPast ? '' : ' so far'}`}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {program.weeks.map((item) => {
          const done = item.result === 'completed';
          const missed = item.result === 'not_completed';
          const selected = item.number === number;
          return (
            <DayPressable
              key={item.number}
              accessibilityRole="button"
              accessibilityLabel={`Week ${item.number}, ${resultWords[item.result].toLowerCase()}`}
              accessibilityState={{ selected }}
              onPress={() => setNumber(item.number)}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: selected ? 2 : 0,
                borderColor: colors.accent,
                backgroundColor: done
                  ? colors.success
                  : missed
                    ? colors.accentSoft
                    : colors.surfaceMuted,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <DayText
                variant="buttonCompact"
                maxFontSizeMultiplier={1.5}
                color={done ? 'onSuccess' : missed ? 'accentStrong' : 'textSecondary'}
              >
                {item.number}
              </DayText>
            </DayPressable>
          );
        })}
      </View>
      {isPast ? (
        <Button label="Delete program" variant="text" onPress={() => setAsking(true)} />
      ) : null}
      <BottomSheet
        visible={asking}
        accessibilityLabel="Delete this program?"
        glass
        dismissOnBackdrop
        onRequestClose={() => setAsking(false)}
      >
        <Confirm
          title="Delete this program?"
          body="Every check-in, food note and mood in it is deleted too. This can’t be undone."
          action="Delete everything"
          working={working}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setWorking(true);
            void run({ type: 'delete', id: program.id }).then((deleted) => {
              setWorking(false);
              setAsking(false);
              if (deleted) router.dismissTo(programRoutes.list);
            });
          }}
        />
      </BottomSheet>
    </DayScreen>
  );
}

function ResultPill({ result }: { result: ProgramWeek['result'] }) {
  const { colors } = useTheme().daylight;
  const done = result === 'completed';
  return (
    <View
      style={{
        minHeight: 32,
        paddingHorizontal: 13,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: done ? colors.successSoft : colors.surfaceMuted,
      }}
    >
      {done ? <Icon name="check" size={15} strokeWidth={2.8} color="success" /> : null}
      <DayText variant="buttonCompact" color={done ? 'success' : 'textSecondary'}>
        {resultWords[result]}
      </DayText>
    </View>
  );
}

function Scores({ week }: { week: ProgramWeek }) {
  const { colors } = useTheme().daylight;
  const goal = `${week.required_days} logged days and an average of 7`;
  return (
    <GlassCard radius={24} style={{ paddingVertical: 16, paddingHorizontal: 18, gap: 14 }}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <View>
          <DayText variant="metric" style={{ fontSize: 40, lineHeight: 44 }}>
            {week.average_score ?? '–'}
          </DayText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <DayText variant="link" color="textSecondary">
              average score of 10
            </DayText>
            <InfoTip
              about="average score"
              text="Every day you log gets a score from 0 to 10. This is the average of those days. Days without a log are left out."
            />
          </View>
        </View>
        <DayText variant="link" color="textSecondary" style={{ textAlign: 'right' }}>
          {`${week.logged_days} of 7 days logged`}
        </DayText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 128 }}>
        {week.days.map((day) => (
          <View
            key={day.local_date}
            accessible
            accessibilityLabel={`${weekdayName(day.local_date, 'long')}, ${day.score === null ? (day.state === 'paused' ? 'paused' : 'no score') : `${day.score} points`}`}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}
          >
            <DayText variant="buttonCompact" maxFontSizeMultiplier={1.3}>
              {day.score ?? ''}
            </DayText>
            <View
              style={{
                width: 26,
                height: day.score === null ? 6 : Math.max(day.score * 8, 6),
                borderRadius: day.score === null ? 3 : 9,
                backgroundColor:
                  day.score === null
                    ? colors.track
                    : day.score >= 7
                      ? colors.success
                      : colors.accent,
              }}
            />
            <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.3}>
              {weekdayName(day.local_date)}
            </DayText>
          </View>
        ))}
      </View>
      {week.required_days > 0 ? (
        <DayText variant="support" color="textSecondary">
          {`A completed week needs ${goal}.`}
        </DayText>
      ) : null}
    </GlassCard>
  );
}

/** One thing to fix, from fixed rules. The button is a real change, made only when tapped. */
function Insight({
  program,
  week,
  editable,
  run,
}: {
  program: Program;
  week: ProgramWeek;
  editable: boolean;
  run: ReturnType<typeof useProgramActions>['run'];
}) {
  const router = useRouter();
  const { begin } = useDraft();
  const [saving, setSaving] = useState(false);
  const { insight } = week;
  if (insight.code !== 'habit_behind') {
    return insight.code === 'on_track' ? (
      <CoachCard
        glass
        label="This week"
        headline="Nothing to fix"
        reason="Every habit is on track. Keep going."
      />
    ) : null;
  }
  const rate = week.habits.find((item) => item.habit_id === insight.habit_id);
  const habit = program.habits.find((item) => item.id === insight.habit_id);
  const live = editable && (program.status === 'active' || program.status === 'paused');
  const time = habit && targetInWeek(habit.targets, program.current_week.number)?.time;
  const suggested = habit && !habit.reminder_time && time ? shiftClock(time, -15) : undefined;
  const draft = () => draftFromProgram(program);
  return (
    <CoachCard
      glass
      label="One thing to fix"
      headline={`${rate?.name ?? 'One habit'} was done ${insight.done} of ${insight.out_of} days`}
      reason={
        !habit
          ? 'You have since removed this habit.'
          : habit.reminder_time
            ? `Its reminder is at ${clockLabel(habit.reminder_time)}. A smaller target may help.`
            : 'It has no reminder yet.'
      }
      actionDisabled={saving}
      {...(live && habit
        ? suggested
          ? {
              actionLabel: `Remind me at ${clockLabel(suggested)}`,
              onAction: () => {
                setSaving(true);
                const next = draft();
                next.habits = next.habits.map((item) =>
                  item.id === habit.id ? { ...item, reminderTime: suggested } : item,
                );
                void run({
                  type: 'edit',
                  id: program.id,
                  body: editBody(next, resolveTimeZone() ?? 'UTC'),
                }).then(() => setSaving(false));
              },
            }
          : {
              actionLabel: 'Change this habit',
              onAction: () => {
                begin(draft());
                router.navigate(programRoutes.form);
                router.navigate({ pathname: programRoutes.habit, params: { key: habit.id } });
              },
            }
        : {})}
    />
  );
}

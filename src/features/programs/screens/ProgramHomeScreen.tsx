import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BottomSheet,
  Button,
  CoachCard,
  DayPressable,
  DayScreen,
  DayText,
  FloatingActions,
  GlassCard,
  RoundButton,
  Skeleton,
  SkeletonGroup,
  StateCard,
  daylightHaptics,
  floatingChromeLayout,
  useConfirm,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useAfterSheet } from '@/features/workout/components/useAfterSheet';
import { CompletedFooter } from '@/features/today/CompletedFooter';
import { RowBox } from '@/features/today/RowBox';
import { minutesInZone, resolveTimeZone } from '@/features/today/time';
import { useVoiceAvailability } from '@/features/voice/availability';
import { routes, useSafeNavigation } from '@/navigation';
import { useDraft } from '../DraftProvider';
import { DoneRow, HabitRow, WeekStrip } from '../components/dayParts';
import { FailureBanner, PageHeader, ProgramsTabBar, SectionTitle } from '../components/parts';
import { useProgramActions, useProgramsOverview } from '../data/usePrograms';
import { draftFromProgram } from '../logic/draft';
import { clockLabel, dayAndDate, pointsLabel, targetLabel } from '../logic/format';
import { nextStep } from '../logic/nextStep';
import { startsIn, todayOf, weeksCompleted, yesterdayOf } from '../logic/status';
import { programRoutes } from '../routes';
import type { LoggableDay, Program } from '../types';

export function ProgramHomeScreen() {
  const navigation = useSafeNavigation();
  const { overview, loading, failure, offline, off, refresh } = useProgramsOverview();
  const back = () => navigation.backOrReplace(routes.app.index);
  if (overview?.current)
    return (
      <Home
        program={overview.current}
        failure={failure}
        offline={offline}
        refresh={refresh}
        onBack={back}
      />
    );
  if (off || overview) return <Redirect href={off ? routes.app.life : programRoutes.list} />;
  return (
    <DayScreen testID="program-home" overlay={<ProgramsTabBar />}>
      <PageHeader title="Program" onBack={back} />
      {loading ? (
        <SkeletonGroup accessibilityLabel="Loading your program" style={{ gap: 14 }}>
          <Skeleton height={160} radius="coach" />
          <Skeleton height={150} radius="summary" />
          <Skeleton height={280} radius="summary" />
        </SkeletonGroup>
      ) : (
        <StateCard
          tone={offline ? 'notice' : 'error'}
          icon={offline ? 'wifi' : undefined}
          title={offline ? 'You’re offline' : 'Your program is unavailable'}
          body={offline ? 'Connect to see your program.' : (failure?.message ?? 'Try again.')}
          actionLabel="Try again"
          onAction={refresh}
        />
      )}
    </DayScreen>
  );
}

type Sheet = 'options' | 'end';

function Home({
  program,
  failure: readFailure,
  offline,
  refresh,
  onBack,
}: {
  program: Program;
  failure: ReturnType<typeof useProgramsOverview>['failure'];
  offline: boolean;
  refresh: () => void;
  onBack: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const chrome = floatingChromeLayout(insets.bottom);
  const voice = useVoiceAvailability();
  const { daylight } = useTheme();
  const { begin } = useDraft();
  const { run, failure } = useProgramActions();
  const [sheet, setSheet] = useState<Sheet>();
  const [working, setWorking] = useState(false);
  const { ask, dialog } = useConfirm();
  const afterSheet = useAfterSheet();
  const today = todayOf(program);
  const yesterday = yesterdayOf(program);
  const over = program.status === 'finished';

  const act = async (type: 'pause' | 'resume' | 'end') => {
    setWorking(true);
    const done = await run({ type, id: program.id, version: program.version });
    setWorking(false);
    setSheet(undefined);
    if (done && type === 'end') router.replace(programRoutes.list);
  };
  const remove = async () => ((await run({ type: 'delete', id: program.id })) ? undefined : false);
  const checkIn = (day: LoggableDay, mode: 'voice' | 'type') =>
    router.navigate({
      pathname: programRoutes.checkIn,
      params: { date: day.local_date, mode },
    });
  const subtitle =
    program.status === 'upcoming'
      ? startsIn(program)
      : over
        ? 'Finished'
        : `Week ${program.current_week.number} of ${program.length_weeks} · Day ${program.day_number}`;
  return (
    <DayScreen
      testID="program-home"
      floatingActions={Boolean(today)}
      refreshControl={
        <RefreshControl refreshing={false} onRefresh={refresh} tintColor={daylight.colors.accent} />
      }
      overlay={
        <>
          {today ? (
            <FloatingActions
              testID="program-actions"
              bottom={chrome.actionsBottom}
              showVoice={voice.enabled}
              voiceLabel="Check in by voice"
              onVoice={() => checkIn(today, 'voice')}
              addLabel="Type a check-in"
              onAdd={() => checkIn(today, 'type')}
            />
          ) : null}
          <ProgramsTabBar />
        </>
      }
    >
      <PageHeader
        title={program.name}
        subtitle={subtitle}
        onBack={onBack}
        trailing={
          <RoundButton
            icon="edit"
            accessibilityLabel="Program options"
            onPress={() => setSheet('options')}
          />
        }
      />
      <FailureBanner
        failure={
          failure ??
          readFailure ??
          (offline
            ? { kind: 'offline', message: 'Offline · showing the last confirmed information' }
            : undefined)
        }
        actionLabel={!failure && readFailure ? 'Try again' : undefined}
        onAction={!failure && readFailure ? refresh : undefined}
      />
      {program.status === 'paused' ? (
        <CoachCard
          glass
          label="Paused"
          headline="Take the time you need"
          reason="Paused days don’t count against your week."
          actionLabel="Resume today"
          actionDisabled={working}
          onAction={() => void act('resume')}
        />
      ) : null}
      {program.status === 'upcoming' ? (
        <CoachCard
          glass
          label="Coming up"
          headline={startsIn(program)}
          reason={`${program.habits.length} daily habits are ready. Change anything before you begin.`}
          actionLabel="Edit program"
          onAction={() => {
            begin(draftFromProgram(program));
            router.navigate(programRoutes.form);
          }}
        />
      ) : null}
      {over ? (
        <CoachCard
          glass
          label="Finished"
          headline={`You reached day ${program.day_count}`}
          reason={`${weeksCompleted(program)} of ${program.length_weeks} weeks completed.`}
          actionLabel="Start a new program"
          onAction={() => router.navigate(programRoutes.list)}
        />
      ) : null}
      {yesterday && !yesterday.checked_in_at ? (
        <GlassCard radius={24}>
          <DayPressable
            accessibilityRole="button"
            accessibilityLabel={`Fill in yesterday, ${yesterday.done_count} of ${yesterday.habit_count} done`}
            onPress={() => checkIn(yesterday, 'type')}
            style={({ pressed }) => ({
              minHeight: 58,
              paddingHorizontal: 18,
              paddingVertical: 10,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View style={{ flex: 1, gap: 1 }}>
              <DayText variant="label">Fill in yesterday</DayText>
              <DayText variant="support" color="textSecondary">
                {`${dayAndDate(yesterday.local_date)} · ${yesterday.done_count} of ${yesterday.habit_count} done`}
              </DayText>
            </View>
            <DayText variant="link" color="accentStrong">
              Open
            </DayText>
          </DayPressable>
        </GlassCard>
      ) : null}
      {today ? (
        <TodayPart program={program} day={today} run={run} />
      ) : program.status !== 'upcoming' ? (
        <ScoreCard program={program} />
      ) : null}
      {program.status === 'upcoming' ? (
        <>
          <SectionTitle title="Your habits" />
          <RowBox>
            {program.habits.map((habit) => (
              <DoneRowLike
                key={habit.id}
                name={habit.name}
                line={targetLabel(habit, 1) ?? pointsLabel(habit.points)}
              />
            ))}
          </RowBox>
        </>
      ) : null}
      <BottomSheet
        visible={sheet !== undefined}
        accessibilityLabel="Program options"
        glass
        dismissOnBackdrop
        onRequestClose={() => (working ? undefined : setSheet(undefined))}
      >
        {sheet === 'options' ? (
          <>
            <DayText variant="cardTitle" accessibilityRole="header">
              {program.name}
            </DayText>
            {!over ? (
              <>
                <Button
                  label="Edit program"
                  leadingIcon="edit"
                  onPress={() => {
                    setSheet(undefined);
                    begin(draftFromProgram(program));
                    router.navigate(programRoutes.form);
                  }}
                />
                {program.status === 'active' ? (
                  <Button
                    label="Pause from today"
                    accessibilityHint="Paused days don’t count against your week"
                    variant="secondary"
                    loading={working}
                    onPress={() => void act('pause')}
                  />
                ) : null}
                {program.status === 'paused' ? (
                  <Button
                    label="Resume today"
                    variant="secondary"
                    loading={working}
                    onPress={() => void act('resume')}
                  />
                ) : null}
                <Button
                  label="End program"
                  variant="secondary"
                  disabled={working}
                  onPress={() => setSheet('end')}
                />
              </>
            ) : null}
            <Button
              label="Delete program"
              variant="text"
              disabled={working}
              onPress={() => {
                setSheet(undefined);
                afterSheet(() =>
                  ask({
                    ...deleteProgram,
                    run: remove,
                    after: () => router.replace(programRoutes.list),
                  }),
                );
              }}
            />
          </>
        ) : null}
        {sheet === 'end' ? (
          <Confirm
            title="End this program today?"
            body="Your history stays in Past programs. You can’t restart it."
            action="End program"
            working={working}
            onConfirm={() => void act('end')}
            onCancel={() => setSheet(undefined)}
          />
        ) : null}
      </BottomSheet>
      {dialog}
    </DayScreen>
  );
}

/** What the pop-up says before a program is deleted, here and in Past programs. */
export const deleteProgram = {
  title: 'Delete this program?',
  body: 'Every check-in, food note and mood in it is deleted too. This can’t be undone.',
  action: 'Delete everything',
};

function Confirm({
  title,
  body,
  action,
  working,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  action: string;
  working: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <DayText variant="cardTitle" accessibilityRole="header">
        {title}
      </DayText>
      <DayText color="textSecondary">{body}</DayText>
      <Button label={action} loading={working} onPress={onConfirm} />
      <Button label="Keep it" variant="text" disabled={working} onPress={onCancel} />
    </>
  );
}

function DoneRowLike({ name, line }: { name: string; line: string }) {
  return (
    <View style={{ minHeight: 56, paddingHorizontal: 12, justifyContent: 'center', gap: 2 }}>
      <DayText variant="rowTitle">{name}</DayText>
      <DayText variant="support" color="textSecondary">
        {line}
      </DayText>
    </View>
  );
}

function ScoreCard({ program, day }: { program: Program; day?: LoggableDay }) {
  const router = useRouter();
  const week = program.current_week;
  const number = day ? day.score : (week.average_score ?? 0);
  const caption = day ? 'points so far today' : `average in week ${week.number}`;
  return (
    <GlassCard radius={24}>
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel={`${number} of 10 ${caption}. See week ${week.number}`}
        onPress={() =>
          router.navigate({ pathname: programRoutes.week, params: { n: String(week.number) } })
        }
        style={({ pressed }) => ({
          paddingTop: 14,
          paddingHorizontal: 18,
          gap: 14,
          opacity: pressed ? 0.8 : 1,
        })}
      >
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
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <DayText variant="metric" style={{ fontSize: 40, lineHeight: 44 }}>
                {number}
              </DayText>
              <DayText variant="heading">of 10</DayText>
            </View>
            <DayText variant="link" color="textSecondary">
              {caption}
            </DayText>
          </View>
          <DayText variant="link" color="accentStrong">
            See week →
          </DayText>
        </View>
      </DayPressable>
      <View style={{ paddingHorizontal: 12, paddingTop: 14, paddingBottom: 16 }}>
        <WeekStrip days={week.days} today={program.local_date} />
      </View>
    </GlassCard>
  );
}

function TodayPart({
  program,
  day,
  run,
}: {
  program: Program;
  day: LoggableDay;
  run: ReturnType<typeof useProgramActions>['run'];
}) {
  const router = useRouter();
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState(false);
  const zone = resolveTimeZone() ?? 'UTC';
  const week = program.current_week.number;
  const step = nextStep(program, day, minutesInZone(new Date(), zone), skipped);
  const mark = async (id: string, isDone: boolean | null) => {
    if (pending.has(id)) return;
    setPending((old) => new Set(old).add(id));
    const saved = await run({
      type: 'log',
      id: program.id,
      date: day.local_date,
      body: { marks: [{ habit_id: id, is_done: isDone }], is_check_in: false },
    });
    if (saved && isDone) daylightHaptics.success();
    setPending((old) => {
      const next = new Set(old);
      next.delete(id);
      return next;
    });
  };
  const rows = day.entries.flatMap((entry) => {
    const habit = program.habits.find((item) => item.id === entry.habit_id);
    return habit ? [{ entry, habit }] : [];
  });
  const done = rows.filter(({ entry }) => entry.is_rest_day || entry.is_done);
  const left = rows
    .filter((row) => !done.includes(row))
    .sort((a, b) => Number(b.habit.id === step?.habit.id) - Number(a.habit.id === step?.habit.id));
  const lineFor = (habit: Program['habits'][number], points: number) =>
    [
      habit.reminder_time ? clockLabel(habit.reminder_time) : undefined,
      targetLabel(habit, week),
      pointsLabel(points),
    ]
      .filter(Boolean)
      .join(' · ');
  const single = rows.filter(({ entry }) => !entry.is_rest_day && entry.is_done === null).length;
  return (
    <>
      {step ? (
        <CoachCard
          glass
          label="Best thing to do now"
          headline={step.headline}
          reason={step.reason}
          actionLabel="Mark done"
          actionAccessibilityLabel={`Mark ${step.habit.name} done`}
          actionDisabled={pending.has(step.habit.id)}
          onAction={() => void mark(step.habit.id, true)}
          {...(single > 1
            ? {
                secondaryActionLabel: 'Later',
                secondaryActionAccessibilityLabel: `Do ${step.habit.name} later`,
                secondaryActionIcon: 'clock' as const,
                onSecondaryAction: () => setSkipped((old) => new Set(old).add(step.habit.id)),
              }
            : {})}
        />
      ) : (
        <CoachCard
          glass
          label="Today"
          headline={left.length === 0 ? 'All done for today' : 'Every habit is answered'}
          reason={
            day.checked_in_at
              ? `${day.score} of 10 points, and you checked in.`
              : `${day.score} of 10 points. Add how the day felt.`
          }
          {...(day.checked_in_at
            ? {}
            : {
                actionLabel: 'Check in',
                onAction: () =>
                  router.navigate({
                    pathname: programRoutes.checkIn,
                    params: { date: day.local_date, mode: 'type' },
                  }),
              })}
        />
      )}
      <ScoreCard program={program} day={day} />
      {left.length > 0 ? (
        <>
          <SectionTitle
            title="Still to do"
            line={`${left.length} ${left.length === 1 ? 'habit' : 'habits'} left today`}
          />
          <RowBox>
            {left.map(({ entry, habit }) => (
              <HabitRow
                key={habit.id}
                name={habit.name}
                line={
                  entry.is_done === false
                    ? `Not done · ${pointsLabel(entry.points)}`
                    : lineFor(habit, entry.points)
                }
                next={habit.id === step?.habit.id}
                pending={pending.has(habit.id)}
                onDone={() => void mark(habit.id, true)}
              />
            ))}
          </RowBox>
        </>
      ) : null}
      <CompletedFooter
        count={done.length}
        total={rows.length}
        open={open}
        onToggle={() => setOpen((old) => !old)}
      >
        <View style={{ paddingBottom: 8 }}>
          {done.map(({ entry, habit }) => (
            <DoneRow
              key={habit.id}
              name={habit.name}
              note={entry.is_rest_day && !entry.is_done ? 'Rest day' : undefined}
              onUndo={entry.is_done ? () => void mark(habit.id, null) : undefined}
            />
          ))}
        </View>
      </CompletedFooter>
    </>
  );
}

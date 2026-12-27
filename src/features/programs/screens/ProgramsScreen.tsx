import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  BottomSheet,
  Button,
  DayPressable,
  DayScreen,
  DayText,
  GlassCard,
  Icon,
  Skeleton,
  SkeletonGroup,
  StateCard,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { routes, useSafeNavigation } from '@/navigation';
import { useDraft } from '../DraftProvider';
import { HabitIcon, type HabitIconName } from '../components/HabitIcon';
import {
  FailureBanner,
  PageHeader,
  PrivateLine,
  ProgramsTabBar,
  SectionTitle,
} from '../components/parts';
import { useProgramsOverview } from '../data/usePrograms';
import { shortDate } from '../logic/format';
import { pastLine, programLine, todayOf } from '../logic/status';
import { draftFromTemplate, programTemplates, type ProgramTemplate } from '../logic/templates';
import { programRoutes } from '../routes';
import type { Program } from '../types';

function PlainRow({
  icon,
  title,
  line,
  onPress,
  last,
}: {
  icon: HabitIconName;
  title: string;
  line: string;
  onPress: () => void;
  last: boolean;
}) {
  const { daylight } = useTheme();
  return (
    <DayPressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${line}`}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 66,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: daylight.layered.divider,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <HabitIcon name={icon} />
      <View style={{ flex: 1, gap: 2 }}>
        <DayText variant="label" style={{ fontSize: 16, lineHeight: 21 }}>
          {title}
        </DayText>
        <DayText variant="support" color="textSecondary">
          {line}
        </DayText>
      </View>
      <Icon name="chev" size={16} strokeWidth={2.2} color="textSecondary" />
    </DayPressable>
  );
}

function CurrentCard({ program, onPress }: { program: Program; onPress: () => void }) {
  const { daylight } = useTheme();
  const { colors, layered } = daylight;
  const day = todayOf(program);
  const habits = `${program.habits.length} daily ${program.habits.length === 1 ? 'habit' : 'habits'}`;
  const dates = `${shortDate(program.start_date)} to ${shortDate(program.end_date)} · ${habits}`;
  const running = program.status === 'active' || program.status === 'paused';
  const left = running ? `Day ${program.day_number} of ${program.day_count}` : programLine(program);
  const right = day ? `${day.done_count} of ${day.habit_count} done today` : undefined;
  const label = { upcoming: 'Coming up', paused: 'Paused', finished: 'Finished' }[
    program.status as string
  ];
  return (
    <DayPressable
      accessibilityRole="button"
      accessibilityLabel={`${label ?? 'Active now'}. ${program.name}. ${dates}. ${left}${right ? `. ${right}` : ''}`}
      onPress={onPress}
      style={({ pressed }) => ({
        borderRadius: 26,
        padding: 20,
        gap: 5,
        backgroundColor: layered.coachGradient[1],
        ...layered.shadows.coach,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <DayText variant="link" color="accent">
        {label ?? 'Active now'}
      </DayText>
      <DayText variant="cardTitle" color="coachText">
        {program.name}
      </DayText>
      <DayText color="coachTextSecondary" style={{ fontSize: 14 }}>
        {dates}
      </DayText>
      <View
        style={{
          height: 8,
          borderRadius: 4,
          marginTop: 10,
          overflow: 'hidden',
          backgroundColor: 'rgba(255,255,255,0.18)',
        }}
      >
        <View
          style={{
            height: 8,
            borderRadius: 4,
            width: `${Math.round((program.day_number / program.day_count) * 100)}%`,
            backgroundColor: colors.accent,
          }}
        />
      </View>
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}
      >
        <DayText variant="label" color="coachText" style={{ fontSize: 14 }}>
          {left}
        </DayText>
        {right ? (
          <DayText variant="label" color="coachTextSecondary" style={{ fontSize: 14 }}>
            {right}
          </DayText>
        ) : null}
      </View>
    </DayPressable>
  );
}

export function ProgramsScreen() {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const { begin } = useDraft();
  const { overview, loading, failure, offline, refresh } = useProgramsOverview();
  const [blocked, setBlocked] = useState(false);
  const current = overview?.current;
  // Only one program at a time: a finished one makes room by itself.
  const busy = Boolean(current && current.status !== 'finished');
  const start = (template: ProgramTemplate) => {
    if (busy) {
      setBlocked(true);
      return;
    }
    const zone = resolveTimeZone();
    begin(
      draftFromTemplate(template, overview?.local_date ?? localDate(new Date(), zone ?? 'UTC')),
    );
    router.navigate(programRoutes.form);
  };
  return (
    <DayScreen testID="programs-screen" overlay={<ProgramsTabBar />}>
      <PageHeader
        title="Programs"
        subtitle="A plan you follow day by day"
        onBack={() => navigation.backOrReplace(routes.app.index)}
      />
      {offline && !overview ? (
        <StateCard
          tone="notice"
          icon="wifi"
          title="You’re offline"
          body="Connect to see and start programs."
        />
      ) : null}
      {overview ? (
        <FailureBanner failure={failure} actionLabel="Try again" onAction={refresh} />
      ) : failure ? (
        <StateCard
          title="Programs is unavailable"
          body={failure.message}
          actionLabel="Try again"
          onAction={refresh}
        />
      ) : null}
      {loading && !overview ? (
        <SkeletonGroup accessibilityLabel="Loading Programs" style={{ gap: 14 }}>
          <Skeleton height={170} radius="coach" />
          <Skeleton height={270} radius="summary" />
        </SkeletonGroup>
      ) : null}
      {current ? (
        <CurrentCard program={current} onPress={() => router.navigate(programRoutes.home)} />
      ) : null}
      {overview ? (
        <>
          <SectionTitle title="Start from a template" line="You can change everything" />
          <GlassCard radius={24} style={{ paddingHorizontal: 16 }}>
            {programTemplates.map((template, index) => (
              <PlainRow
                key={template.code}
                icon={template.icon}
                title={template.title}
                line={template.line}
                last={index === programTemplates.length - 1}
                onPress={() => start(template)}
              />
            ))}
          </GlassCard>
        </>
      ) : null}
      {overview && overview.past.length > 0 ? (
        <>
          <SectionTitle title="Past programs" />
          <GlassCard radius={24} style={{ paddingHorizontal: 16 }}>
            {overview.past.map((past, index) => (
              <PlainRow
                key={past.id}
                icon="flag"
                title={past.name}
                line={pastLine(past)}
                last={index === overview.past.length - 1}
                onPress={() =>
                  router.navigate({ pathname: programRoutes.week, params: { id: past.id } })
                }
              />
            ))}
          </GlassCard>
        </>
      ) : null}
      <PrivateLine text="Only you can see your programs and check-ins." />
      <BottomSheet
        visible={blocked}
        accessibilityLabel="One program at a time"
        glass
        dismissOnBackdrop
        onRequestClose={() => setBlocked(false)}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          One program at a time
        </DayText>
        <DayText color="textSecondary">
          {`End ${current?.name ?? 'your program'} before you start a new one. Its history stays in Past programs.`}
        </DayText>
        <Button
          label="Open my program"
          onPress={() => {
            setBlocked(false);
            router.navigate(programRoutes.home);
          }}
        />
        <Button label="Not now" variant="text" onPress={() => setBlocked(false)} />
      </BottomSheet>
    </DayScreen>
  );
}

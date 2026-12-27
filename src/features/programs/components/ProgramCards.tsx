import { useRouter } from 'expo-router';
import { View } from 'react-native';
import {
  DayPressable,
  DayText,
  GlassCard,
  Icon,
  ProgressBar,
  Skeleton,
  SkeletonGroup,
} from '@/design-system/daylight';
import { resolveTimeZone, minutesInZone } from '@/features/today/time';
import { isProgramsBuildEnabled } from '@/config/env';
import { useProgramsOverview } from '../data/usePrograms';
import { nextStep } from '../logic/nextStep';
import { programLine, todayOf } from '../logic/status';
import { programRoutes } from '../routes';
import { HabitIcon } from './HabitIcon';

function CardRow({
  title,
  line,
  trailing,
  label,
  onPress,
  children,
}: {
  title: string;
  line: string;
  trailing?: string;
  label: string;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <GlassCard radius={24}>
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 64,
          paddingVertical: 13,
          paddingHorizontal: 16,
          gap: 12,
          justifyContent: 'center',
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <HabitIcon name="flag" />
          <View style={{ flex: 1, gap: 2 }}>
            <DayText variant="label" style={{ fontSize: 16, lineHeight: 21 }}>
              {title}
            </DayText>
            <DayText variant="support" color="textSecondary">
              {line}
            </DayText>
          </View>
          {trailing ? (
            <DayText variant="label" color="textSecondary" style={{ fontSize: 14 }}>
              {trailing}
            </DayText>
          ) : null}
          <Icon name="chev" size={16} strokeWidth={2.2} color="textSecondary" />
        </View>
        {children}
      </DayPressable>
    </GlassCard>
  );
}

/** Programs inside Life. Opens the current program, or the list when there is none. */
export function LifeProgramsCard() {
  const router = useRouter();
  const { overview, loading, failure, offline, off, refresh } = useProgramsOverview();
  if (off) return null;
  if (!overview && loading)
    return (
      <SkeletonGroup accessibilityLabel="Loading Programs">
        <Skeleton height={84} radius="summary" />
      </SkeletonGroup>
    );
  if (!overview) {
    const line = offline
      ? 'You’re offline. Connect to see your program.'
      : (failure?.message ?? 'Tap to try again.');
    return <CardRow title="Programs" line={line} label={`Programs. ${line}`} onPress={refresh} />;
  }
  const program = overview.current;
  if (!program)
    return (
      <CardRow
        title="Programs"
        line="Start a plan you follow day by day"
        label="Programs. Start a plan you follow day by day"
        onPress={() => router.navigate(programRoutes.list)}
      />
    );
  const day = todayOf(program);
  const count = day ? `${day.done_count} of ${day.habit_count}` : undefined;
  const line = `${program.name} · ${programLine(program)}`;
  return (
    <CardRow
      title="Programs"
      line={line}
      trailing={count}
      label={`Programs. ${line}${count ? `. ${count} done today` : ''}`}
      onPress={() => router.navigate(programRoutes.home)}
    >
      {day ? (
        <ProgressBar
          value={day.done_count / day.habit_count}
          height={8}
          accessibilityLabel="Habits done today"
          valueText={count}
        />
      ) : null}
    </CardRow>
  );
}

/**
 * The small card on Today, only while a program is running. It never shows an error or a spinner:
 * Today is not the place to hear about Programs problems.
 */
export function TodayProgramCard() {
  return isProgramsBuildEnabled() ? <TodayCard /> : null;
}

function TodayCard() {
  const router = useRouter();
  const { overview } = useProgramsOverview();
  const program = overview?.current;
  const day = program?.status === 'active' ? todayOf(program) : undefined;
  if (!program || !day) return null;
  const zone = resolveTimeZone() ?? 'UTC';
  const step = nextStep(program, day, minutesInZone(new Date(), zone));
  const line = `${day.done_count} of ${day.habit_count} done${step ? ` · ${step.headline}` : ''}`;
  return (
    <CardRow
      title={program.name}
      line={line}
      label={`${program.name}. ${line}`}
      onPress={() => router.navigate(programRoutes.home)}
    />
  );
}

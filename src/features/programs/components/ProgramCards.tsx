import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DayPressable, DayText, GlassCard, Icon } from '@/design-system/daylight';
import { resolveTimeZone, minutesInZone } from '@/features/today/time';
import { isProgramsBuildEnabled } from '@/config/env';
import { useProgramsOverview } from '../data/usePrograms';
import { nextStep } from '../logic/nextStep';
import { programLine, todayOf } from '../logic/status';
import { programRoutes } from '../routes';
import { daysBetween } from '../logic/format';
import { LifeTile, LifeTileLoading, TileNumber } from '@/features/app-shell/LifeTiles';
import { HabitIcon } from './HabitIcon';

function CardRow({
  title,
  line,
  label,
  onPress,
}: {
  title: string;
  line: string;
  label: string;
  onPress: () => void;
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
          <Icon name="chev" size={16} strokeWidth={2.2} color="textSecondary" />
        </View>
      </DayPressable>
    </GlassCard>
  );
}

/** Programs inside Life. Opens the current program, or the list when there is none. */
export function LifeProgramsTile() {
  return isProgramsBuildEnabled() ? <Square /> : null;
}

function Square() {
  const router = useRouter();
  const { overview, loading, failure, offline, off, refresh } = useProgramsOverview();
  if (off) return null;
  if (!overview && loading) return <LifeTileLoading title="Programs" />;
  const square = { icon: 'flag', tone: 'success', title: 'Programs' } as const;
  if (!overview)
    return (
      <LifeTile
        {...square}
        line={
          offline
            ? 'You’re offline. Connect to see your program.'
            : (failure?.message ?? 'Tap to try again.')
        }
        onPress={refresh}
      />
    );
  const program = overview.current;
  if (!program)
    return (
      <LifeTile
        {...square}
        line="Start a plan you follow day by day"
        onPress={() => router.navigate(programRoutes.list)}
      />
    );
  const day = todayOf(program);
  const away =
    program.status === 'upcoming' ? daysBetween(program.local_date, program.start_date) : 0;
  const line = programLine(program);
  return (
    <LifeTile
      {...square}
      line={`${program.name}\n${line}`}
      picture={
        day ? (
          <TileNumber value={`${day.done_count}/${day.habit_count}`} words="done today" />
        ) : away > 0 ? (
          <TileNumber value={String(away)} words={away === 1 ? 'day to go' : 'days to go'} />
        ) : undefined
      }
      spoken={`Programs. ${program.name}, ${line}${day ? `. ${day.done_count} of ${day.habit_count} done today` : ''}`}
      onPress={() => router.navigate(programRoutes.home)}
    />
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

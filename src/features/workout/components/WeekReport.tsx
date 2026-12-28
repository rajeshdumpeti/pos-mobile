import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { CoachCard, DayText, GlassCard } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { isoWeekday, longDate, weekdayName, weekdayShort } from '../logic/dates';
import type { WeekReport as Report } from '../logic/week';
import { countOf, setsLine } from '../logic/words';
import { workoutRoutes } from '../routes';
import type { WeightUnit } from '../types';
import { Appear } from './Appear';
import { Row, RowCard, SectionTitle } from './parts';

const TALLEST = 52;

/**
 * One week of training in facts: how many workouts, how much, what went up, and what the coach
 * sees in it. It stands on its own, so the Review page can show it next to other parts.
 */
export function WeekReport({ report, unit }: { report: Report; unit: WeightUnit }) {
  const router = useRouter();
  const { colors } = useTheme().daylight;
  const most = Math.max(1, ...report.days.map((day) => day.sets));
  const openDetails = (id: string) =>
    router.navigate({ pathname: workoutRoutes.details, params: { id } });
  return (
    <>
      <Appear>
        <GlassCard radius={26} style={{ padding: 18, gap: 16 }}>
          <View
            accessible
            accessibilityLabel={`${report.done} of ${report.goal} workouts, ${countOf(report.sets, 'set')}`}
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 7 }}
          >
            <DayText variant="title" style={{ fontSize: 32, lineHeight: 37 }}>
              {report.done}
            </DayText>
            <DayText variant="heading" style={{ flexGrow: 1 }}>
              {`of ${report.goal} workouts`}
            </DayText>
            <DayText variant="label">{countOf(report.sets, 'set')}</DayText>
          </View>
          <View
            accessible
            accessibilityLabel={`Sets each day: ${report.days
              .map(
                (day) =>
                  `${weekdayName(isoWeekday(day.date))} ${day.sets > 0 ? day.sets : 'none logged'}`,
              )
              .join(', ')}`}
            style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}
          >
            {report.days.map((day) => (
              <View key={day.date} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
                <DayText variant="label" maxFontSizeMultiplier={1.2} style={{ fontSize: 13 }}>
                  {day.sets > 0 ? day.sets : ''}
                </DayText>
                <View
                  style={{
                    width: 22,
                    height: day.sets > 0 ? 14 + (TALLEST - 14) * (day.sets / most) : 5,
                    borderRadius: day.sets > 0 ? 7 : 3,
                    backgroundColor: day.sets > 0 ? colors.success : colors.circleRing,
                  }}
                />
                <DayText
                  variant="support"
                  color="textSecondary"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                  style={{ fontSize: 12.5 }}
                >
                  {weekdayShort(isoWeekday(day.date))}
                </DayText>
              </View>
            ))}
          </View>
        </GlassCard>
      </Appear>
      <Appear order={1}>
        <CoachCard glass label="What I see" headline={report.headline} reason={report.text} />
      </Appear>
      {report.up.length > 0 ? (
        <Appear order={2} style={{ gap: 14 }}>
          <SectionTitle title="Went up" />
          <RowCard>
            {report.up.map(({ key, name, was, now }, index) => (
              <Row
                key={key}
                icon="chevUp"
                tone="success"
                title={name}
                line={`Now ${setsLine(now.sets, now.measure, unit)}\nWas ${setsLine(was.sets, was.measure, unit)}`}
                last={index === report.up.length - 1}
                onPress={() =>
                  router.navigate({ pathname: workoutRoutes.exercise, params: { key } })
                }
              />
            ))}
          </RowCard>
        </Appear>
      ) : null}
      {report.workouts.length > 0 ? (
        <Appear order={3} style={{ gap: 14 }}>
          <SectionTitle title="Workouts" line="Tap one to see or correct it" />
          <RowCard>
            {report.workouts.map((workout, index) => (
              <Row
                key={workout.id}
                icon="check"
                tone="success"
                title={workout.name}
                line={longDate(workout.local_date)}
                last={index === report.workouts.length - 1}
                onPress={() => openDetails(workout.id)}
              />
            ))}
          </RowCard>
        </Appear>
      ) : null}
    </>
  );
}

import type { ReactNode } from 'react';
import { View } from 'react-native';
import { DayText, GlassCard } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { FoodRow } from '@/features/food/components/FoodRow';
import { WeekChart } from '@/features/food/components/WeekChart';
import { ESTIMATES } from '@/features/food/components/words';
import { wholeNumber } from '@/features/food/logic/numbers';
import { proteinDays, proteinSources } from '@/features/food/logic/weekFood';
import { sunColors } from '@/features/today/board/art';
import { friendlyTime } from '@/features/today/presentation';
import { Action, Row, RowCard, SectionTitle } from '@/features/workout/components/parts';
import { Touch } from '@/features/workout/components/Touch';
import { setsLine } from '@/features/workout/logic/words';
import type { WeightUnit } from '@/features/workout/types';
import { bestTime, waterAndTraining, type Win } from '../logic/coach';
import { countFinished, type Facts, type Finished } from '../logic/facts';
import { waterLine } from '../logic/line';
import { focusRounds } from '../logic/shapes';
import { countOf, hoursAndMinutes, reasons, shortDay, weekdayOf } from '../logic/words';
import type { Reason, ReviewAnswers } from '../types';
import { capital, isIn, sunDays, useCardWidth, weekSpoken, type CardKind } from './Board';
import {
  CalmPath,
  DayArc,
  FocusRounds,
  Glass,
  MovePath,
  PieceRing,
  WeekSun,
} from './charts/Charts';
import { Choice, Choices } from './parts';

export type DetailActions = {
  openDay: (date: string) => void;
  openWater: (date: string) => void;
  openFood: () => void;
  openWorkout: (id: string) => void;
  openExercise: (key: string) => void;
  openWin: (win: Win) => void;
  leaveOut: (code: string, isLeftOut: boolean) => void;
  setReason: (reason: Reason | null) => void;
  ownWords: () => void;
};
type Props = {
  facts: Facts;
  unit: WeightUnit;
  wins: readonly Win[];
  answers: ReviewAnswers | null;
  leftOut: readonly string[];
  actions: DetailActions;
};

/** The big picture of an opened card, its number and one line. */
function Hero({ children, number, line }: { children: ReactNode; number?: string; line?: string }) {
  return (
    <GlassCard radius={26} style={{ paddingVertical: 20, paddingHorizontal: 14, gap: 12 }}>
      <View style={{ alignItems: 'center' }}>{children}</View>
      {number || line ? (
        <View accessible style={{ alignItems: 'center', gap: 2 }}>
          {number ? (
            <DayText variant="display" style={{ textAlign: 'center' }}>
              {number}
            </DayText>
          ) : null}
          {line ? (
            <DayText color="textSecondary" style={{ textAlign: 'center' }}>
              {line}
            </DayText>
          ) : null}
        </View>
      ) : null}
    </GlassCard>
  );
}

function Week({ facts, wins, answers, actions }: Props) {
  const { page } = useCardWidth();
  const size = Math.min(page - 28, 312);
  return (
    <>
      <Hero line="Tap a day">
        <View>
          <View accessible accessibilityRole="image" accessibilityLabel={weekSpoken(facts)}>
            <WeekSun
              days={sunDays(facts)}
              dates={facts.dates}
              total={countFinished(facts)}
              today={facts.going ? facts.today : undefined}
              size={size}
            />
          </View>
          {facts.dates.map((date, index) => {
            if (date > facts.last) return null;
            const angle = (index / 7) * Math.PI * 2;
            const at = size / 2;
            return (
              <Touch
                key={date}
                accessibilityRole="button"
                accessibilityLabel={`Open ${weekdayOf(date)}`}
                onPress={() => actions.openDay(date)}
                radius={32}
                outerStyle={{
                  position: 'absolute',
                  left: at + Math.sin(angle) * at * 0.75 - 32,
                  top: at - Math.cos(angle) * at * 0.75 - 32,
                }}
                style={{ width: 64, height: 64 }}
              >
                {null}
              </Touch>
            );
          })}
          <SunKey />
        </View>
      </Hero>
      {wins.length > 0 && !facts.going ? (
        <>
          <SectionTitle title="Stood out" />
          <RowCard>
            {wins.map((win, index) => (
              <Row
                key={win.key}
                icon={answers?.proud?.key === win.key ? 'star' : win.icon}
                tone={answers?.proud?.key === win.key ? 'accent' : 'success'}
                title={win.title}
                line={win.line}
                last={index === wins.length - 1}
                onPress={() => actions.openWin(win)}
              />
            ))}
          </RowCard>
        </>
      ) : null}
      {facts.open.length > 0 ? (
        <>
          <SectionTitle title="Still open" />
          <RowCard>
            {facts.open.map((item, index) => (
              <Row
                key={item.id}
                icon="moon"
                tone="quiet"
                title={item.title}
                line={weekdayOf(item.scheduled_for_date)}
                last={index === facts.open.length - 1}
                onPress={() => actions.openDay(item.scheduled_for_date)}
              />
            ))}
          </RowCard>
        </>
      ) : null}
    </>
  );
}
function SunKey() {
  const { daylight } = useTheme();
  const entry = (label: string, mark: ReactNode) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      {mark}
      <DayText variant="support" color="textSecondary">
        {label}
      </DayText>
    </View>
  );
  const { tasks, training } = sunColors[daylight.mode];
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 4 }}>
      {entry(
        'To do',
        <View style={{ width: 18, height: 7, borderRadius: 4, backgroundColor: tasks }} />,
      )}
      {entry(
        'Training',
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: training }} />
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: training }} />
        </View>,
      )}
    </View>
  );
}

function Training({ facts, unit, actions }: Props) {
  const { training } = facts;
  if (!training) return null;
  const missed = training.days.filter((day) => day.state === 'missed');
  const rows = [
    ...training.workouts.map((workout) => ({
      key: workout.id,
      date: workout.local_date,
      title: workout.name,
      line: `${weekdayOf(workout.local_date)}, ${countOf(
        workout.entries.reduce(
          (sum, entry) => sum + entry.sets.filter((set) => set.amount !== null).length,
          0,
        ),
        'set',
      )}`,
      onPress: () => actions.openWorkout(workout.id),
      done: true,
    })),
    ...missed.map((day) => ({
      key: day.date,
      date: day.date,
      title: weekdayOf(day.date),
      line: 'No workout logged. I don’t know why',
      onPress: undefined,
      done: false,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <Hero
        number={training.goal ? `${training.done} of ${training.goal}` : 'None'}
        line={training.goal ? 'workouts' : 'No workouts in this week'}
      >
        <PieceRing
          kind="training"
          icon="dumbbell"
          done={training.done}
          goal={training.goal}
          size={178}
        />
      </Hero>
      {rows.length > 0 ? (
        <RowCard>
          {rows.map((row, index) => (
            <Row
              key={row.key}
              icon="dumbbell"
              tone={row.done ? 'success' : 'quiet'}
              title={row.title}
              line={row.line}
              onPress={row.onPress}
              last={index === rows.length - 1}
            />
          ))}
        </RowCard>
      ) : null}
      {training.up.length > 0 ? (
        <>
          <SectionTitle title="Went up" />
          <RowCard>
            {training.up.map(({ key, name, was, now }, index) => (
              <Row
                key={key}
                icon="chevUp"
                tone="success"
                title={name}
                line={`Now ${setsLine(now.sets, now.measure, unit)}\nBefore ${setsLine(was.sets, was.measure, unit)}`}
                last={index === training.up.length - 1}
                onPress={() => actions.openExercise(key)}
              />
            ))}
          </RowCard>
        </>
      ) : null}
    </>
  );
}

function Water({ facts, leftOut, actions }: Props) {
  const { page } = useCardWidth();
  const { water } = facts;
  if (!water) return null;
  const width = Math.min(44, (page - 28) / 7 - 4);
  const both = leftOut.includes('water_training') ? undefined : waterAndTraining(facts);
  const missing = water.days.some((day) => day.count === undefined);
  return (
    <>
      <Hero
        number={water.logged ? `${water.total}` : 'Not logged yet'}
        line={water.logged ? waterLine(water.total, water.logged) : undefined}
      >
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {water.days.map(({ date, count }, index) =>
            count === null ? (
              <View key={date} style={{ width, alignItems: 'center' }}>
                <Glass count={null} goal={water.goal} width={width * 0.8} />
              </View>
            ) : (
              <Touch
                key={date}
                accessibilityRole="button"
                accessibilityLabel={`${weekdayOf(date)}, ${count === undefined ? 'not logged' : countOf(count, 'glass')}. Correct it`}
                onPress={() => actions.openWater(date)}
                radius={12}
                style={{ width, alignItems: 'center', gap: 3, paddingVertical: 4 }}
              >
                <Glass count={count} goal={water.goal} width={width * 0.8} wait={index * 70} />
                <DayText variant="label" maxFontSizeMultiplier={1.2}>
                  {count ?? '?'}
                </DayText>
                <DayText variant="caption" color="textSecondary" maxFontSizeMultiplier={1.1}>
                  {shortDay(date)}
                </DayText>
              </Touch>
            ),
          )}
        </View>
      </Hero>
      {missing ? (
        <RowCard>
          <Row
            icon="info"
            tone="quiet"
            title="? means not logged"
            line="I don’t count it as zero. Tap it to add it."
            last
          />
        </RowCard>
      ) : null}
      {both ? (
        <GlassCard radius={26} style={{ padding: 20, alignItems: 'center' }}>
          <TwoGlasses {...both} goal={water.goal} />
        </GlassCard>
      ) : null}
    </>
  );
}
/** Water on training days next to water on other days. */
export function TwoGlasses({
  training,
  other,
  goal,
  size = 74,
  play,
}: {
  training: number;
  other: number;
  goal: number;
  size?: number;
  play?: boolean;
}) {
  const side = (count: number, label: string, wait: number) => (
    <View accessible style={{ alignItems: 'center', gap: 4 }}>
      <Glass count={count} goal={goal} width={size} play={play} wait={wait} />
      <DayText variant="title">{count}</DayText>
      <DayText variant="support">{label}</DayText>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 34 }}>
      {side(training, 'Training days', 0)}
      {side(other, 'Other days', 260)}
    </View>
  );
}

function FoodCard({ facts, actions }: Props) {
  const { food } = facts;
  if (!food) return null;
  const sources = proteinSources(food.entries);
  const unknown = proteinDays(food).some((day, index) => !day && food.dates[index]! < food.today);
  return (
    <>
      <WeekChart
        title={food.dates.includes(food.today) ? 'This week' : 'The week'}
        days={food.dates}
        today={food.today}
        entries={food.entries}
        settings={food.settings}
      />
      {unknown ? (
        <RowCard>
          <Row
            icon="info"
            tone="quiet"
            title="? means not logged"
            line="I don’t count it as zero, and it is not in the average."
            last
          />
        </RowCard>
      ) : null}
      {sources.length > 0 ? (
        <>
          <SectionTitle title="Most of your protein" />
          <GlassCard radius={26} style={{ paddingHorizontal: 16, paddingVertical: 6 }}>
            {sources.map(({ name, picture, times, grams }, index) => (
              <FoodRow
                key={name}
                first={index === 0}
                picture={picture}
                title={name}
                lines={[countOf(times, 'time')]}
                spoken={`${name}, ${countOf(times, 'time')}, ${wholeNumber(grams)} grams of protein`}
                trailing={
                  <DayText
                    variant="label"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >{`${wholeNumber(grams)} g`}</DayText>
                }
              />
            ))}
          </GlassCard>
        </>
      ) : null}
      <Action label="Open Food" onPress={actions.openFood} />
      <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
        {ESTIMATES}
      </DayText>
    </>
  );
}

function Focus({ facts }: Props) {
  const { focus } = facts;
  if (!focus) return null;
  const { hours } = focusRounds(focus.seconds);
  const days = focus.days.filter((day) => day.seconds > 0);
  return (
    <>
      <Hero
        number={focus.seconds ? hoursAndMinutes(focus.seconds) : 'None'}
        line={
          focus.seconds
            ? `One full round is ${hours === 1 ? 'one hour' : `${hours} hours`}`
            : 'No focus time in this week'
        }
      >
        <FocusRounds seconds={focus.seconds} size={178} />
      </Hero>
      {days.length > 0 ? (
        <RowCard>
          {days.map((day, index) => (
            <Row
              key={day.date}
              icon="clock"
              tone="success"
              title={weekdayOf(day.date)}
              value={hoursAndMinutes(day.seconds)}
              last={index === days.length - 1}
            />
          ))}
        </RowCard>
      ) : null}
    </>
  );
}

function Time({ facts, leftOut, actions }: Props) {
  const { page } = useCardWidth();
  const best = bestTime(facts);
  const isOut = Boolean(best && leftOut.includes(best.part));
  return (
    <>
      <Hero
        number={isOut ? 'Left out' : best ? capital(best.part) : 'Not clear yet'}
        line={
          isOut
            ? 'I won’t say it again'
            : (best?.line ?? 'I need at least 10 finished things in one week')
        }
      >
        <DayArc
          labels
          minutes={facts.finished.map((one) => one.minute)}
          isBest={(minute) => isIn(minute, best?.part)}
          width={Math.min(page - 28, 320)}
        />
      </Hero>
      {best ? (
        <Action
          label={isOut ? 'Bring it back' : 'That’s not right'}
          onPress={() => actions.leaveOut(best.part, !isOut)}
        />
      ) : null}
      <Records finished={facts.finished} zone={facts.zone} />
    </>
  );
}
/** The facts behind it: when each thing was finished. */
export function Records({ finished, zone }: { finished: readonly Finished[]; zone: string }) {
  const rows = [...finished].sort((a, b) => a.minute - b.minute);
  return rows.length > 0 ? (
    <RowCard>
      {rows.map(({ item, date }, index) => (
        <Row
          key={item.id}
          title={item.title}
          line={weekdayOf(date)}
          value={friendlyTime(item.completed_at!, zone)}
          last={index === rows.length - 1}
        />
      ))}
    </RowCard>
  ) : null;
}

function Stuck({ facts, answers, actions }: Props) {
  const { page } = useCardWidth();
  const [stuck, ...others] = facts.putOff;
  const width = Math.min(page - 28, 330);
  const letGo = answers?.change?.kind === 'let_go' ? answers.change.title : undefined;
  if (!stuck)
    return (
      <Hero
        number={letGo ? 'Let go' : 'Nothing'}
        line={letGo ?? 'Nothing was moved more than once'}
      >
        <CalmPath width={width} />
      </Hero>
    );
  return (
    <>
      <Hero
        number={stuck.item.title}
        line={`Moved ${countOf(stuck.moves, 'time')}${stuck.item.completed_at ? ', and done by now' : ''}`}
      >
        <MovePath labels path={stuck.path} start={facts.start} width={width} />
      </Hero>
      {facts.going ? null : (
        <>
          <SectionTitle title="Why?" />
          <Reasons answers={answers} actions={actions} />
        </>
      )}
      {others.length > 0 ? (
        <>
          <SectionTitle title="Also moved" />
          <RowCard>
            {others.map(({ item, moves }, index) => (
              <Row
                key={item.id}
                icon="refresh"
                tone="quiet"
                title={item.title}
                line={`Moved ${countOf(moves, 'time')}`}
                last={index === others.length - 1}
              />
            ))}
          </RowCard>
        </>
      ) : null}
    </>
  );
}
export function Reasons({
  answers,
  actions,
  onDark = false,
}: {
  answers: ReviewAnswers | null;
  actions: Pick<DetailActions, 'setReason' | 'ownWords'>;
  onDark?: boolean;
}) {
  const reason = answers?.reason;
  return (
    <Choices center={onDark}>
      {reasons.map(({ code, label }) => (
        <Choice
          key={code}
          label={label}
          selected={reason?.code === code}
          onDark={onDark}
          onPress={() => actions.setReason(reason?.code === code ? null : code)}
        />
      ))}
      <Choice
        label={reason?.text ? `“${short(reason.text)}”` : 'My words'}
        spoken={reason?.text ? `Your words: ${reason.text}` : 'Say it in my own words'}
        selected={Boolean(reason?.text)}
        onDark={onDark}
        onPress={actions.ownWords}
      />
    </Choices>
  );
}
const short = (text: string) => (text.length > 24 ? `${text.slice(0, 23)}…` : text);

const views: Record<CardKind, (props: Props) => ReactNode> = {
  week: Week,
  training: Training,
  water: Water,
  food: FoodCard,
  focus: Focus,
  time: Time,
  stuck: Stuck,
};
export function CardDetails({ kind, ...props }: Props & { kind: CardKind }) {
  const View = views[kind];
  return <View {...props} />;
}

import { useRef, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { GLASS_COUNT } from '@/features/water/types';
import { Appear } from '@/features/workout/components/Appear';
import { listWords } from '@/features/workout/logic/dates';
import { bestTime } from '../logic/coach';
import { countFinished, finishedOn, workoutsOn, type Facts } from '../logic/facts';
import { waterLine } from '../logic/line';
import { countOf, hoursAndMinutes, weekdayOf } from '../logic/words';
import {
  CalmPath,
  DayArc,
  FocusRounds,
  Glass,
  MovePath,
  PieceRing,
  WeekGlasses,
  WeekSun,
} from './charts/Charts';
import { Tile } from './parts';

export type CardKind = 'week' | 'training' | 'water' | 'focus' | 'time' | 'stuck';
export type Box = { x: number; y: number; width: number; height: number };
export const cardTitles: Record<CardKind, string> = {
  week: 'My week',
  training: 'Training',
  water: 'Water',
  focus: 'Focus',
  time: 'Best time',
  stuck: 'Stuck',
};
const GAP = 12;
const ROUND = 92;

/** Two side by side. A single one at the end takes the whole row, so a new part just joins. */
function Rows({ tiles, from }: { tiles: { key: string; node: ReactNode }[]; from: number }) {
  const rows = [];
  for (let index = 0; index < tiles.length; index += 2) rows.push(tiles.slice(index, index + 2));
  return rows.map((row, index) => (
    <Appear
      key={row.map((tile) => tile.key).join()}
      order={from + index}
      style={{ flexDirection: 'row', gap: GAP }}
    >
      {row.map((tile) => (
        <View key={tile.key} style={{ flex: 1 }}>
          {tile.node}
        </View>
      ))}
    </Appear>
  ));
}

export const sunDays = (facts: Facts) =>
  facts.dates.map((date) => ({
    tasks: finishedOn(facts, date).length,
    workouts: workoutsOn(facts, date).length,
  }));

/** The words behind the sun, for screen readers. */
export const weekSpoken = (facts: Facts) =>
  `${countOf(countFinished(facts), 'thing')} finished. ${facts.dates
    .filter((date) => date <= facts.last)
    .map((date) => {
      const trained = workoutsOn(facts, date).length > 0;
      return `${weekdayOf(date)} ${finishedOn(facts, date).length || 'none'}${trained ? ' and training' : ''}`;
    })
    .join(', ')}`;

export function useCardWidth() {
  const { width, fontScale } = useWindowDimensions();
  const page = width - 44;
  // Very large text needs the whole row.
  const single = fontScale > 1.5;
  return { page, single, half: single ? page : (page - GAP) / 2 };
}

export function WeekBoard({
  facts,
  leftOut,
  letGo,
  onOpen,
}: {
  facts: Facts;
  leftOut: readonly string[];
  /** The task that was let go in this review. */
  letGo?: string;
  onOpen: (kind: CardKind, tile: View | null) => void;
}) {
  const { page, half, single } = useCardWidth();
  const refs = useRef<Partial<Record<CardKind, View | null>>>({});
  const card = (
    kind: CardKind,
    spoken: string,
    picture: ReactNode,
    number?: string,
    line?: string,
  ) => ({
    key: kind,
    node: (
      <Tile
        title={cardTitles[kind]}
        spoken={spoken}
        number={number}
        line={line}
        tileRef={(view) => {
          refs.current[kind] = view;
        }}
        onPress={() => onOpen(kind, refs.current[kind] ?? null)}
      >
        {picture}
      </Tile>
    ),
  });
  const { training, water, focus, putOff } = facts;
  const best = bestTime(facts);
  const isLeftOut = Boolean(best && leftOut.includes(best.part));
  const inner = half - 30;
  const stuck = putOff[0];
  const missing = water?.days
    .filter((day) => day.count === undefined)
    .map((day) => weekdayOf(day.date));
  const small = [
    ...(training
      ? [
          card(
            'training',
            training.goal ? `${training.done} of ${training.goal} workouts` : 'No workouts',
            <PieceRing
              kind="training"
              icon="dumbbell"
              done={training.done}
              goal={training.goal}
              size={ROUND}
            />,
            training.goal ? `${training.done} of ${training.goal}` : 'None',
            'workouts',
          ),
        ]
      : []),
    ...(water
      ? [
          card(
            'water',
            `${water.total} ${waterLine(water.total, water.logged)}${
              missing?.length ? `. ${listWords(missing)} not logged` : ''
            }`,
            <WeekGlasses water={water} width={inner} />,
            water.logged ? `${water.total}` : 'Not logged',
            water.logged ? waterLine(water.total, water.logged) : 'yet',
          ),
        ]
      : []),
    ...(focus
      ? [
          card(
            'focus',
            focus.seconds ? hoursAndMinutes(focus.seconds) : 'No focus time',
            <FocusRounds seconds={focus.seconds} size={ROUND} />,
            focus.seconds ? hoursAndMinutes(focus.seconds) : 'None',
            'this week',
          ),
        ]
      : []),
    card(
      'time',
      isLeftOut ? 'Left out, as you said' : best ? `${best.part}, ${best.line}` : 'Not clear yet',
      <DayArc
        minutes={facts.finished.map((one) => one.minute)}
        isBest={(minute) => isIn(minute, best?.part)}
        width={Math.min(inner, 150)}
      />,
      isLeftOut ? 'Left out' : best ? capital(best.part) : 'Not clear',
      isLeftOut ? 'as you said' : best ? `${best.count} of ${best.of} things` : 'yet',
    ),
    card(
      'stuck',
      stuck
        ? `${stuck.item.title}, moved ${countOf(stuck.moves, 'time')}`
        : letGo
          ? `You let ${letGo} go`
          : 'Nothing got stuck',
      stuck ? (
        <MovePath path={stuck.path} start={facts.start} width={Math.min(page - 30, 300)} />
      ) : (
        <CalmPath width={Math.min(page - 30, 300)} />
      ),
      stuck ? countOf(stuck.moves, 'move') : letGo ? 'Let go' : 'Nothing',
      stuck?.item.title ?? letGo ?? (facts.going ? 'so far' : 'this week'),
    ),
  ];
  // "Stuck" is wide by nature. When the others are an odd number it still ends the page well.
  const last = small.pop()!;
  const size = Math.min(page - 60, 264);
  return (
    <>
      <Appear order={1}>
        {
          card(
            'week',
            weekSpoken(facts),
            <WeekSun
              days={sunDays(facts)}
              dates={facts.dates}
              total={countFinished(facts)}
              today={facts.going ? facts.today : undefined}
              size={size}
            />,
          ).node
        }
      </Appear>
      {single ? (
        small.map((tile, index) => (
          <Appear key={tile.key} order={2 + index}>
            {tile.node}
          </Appear>
        ))
      ) : (
        <Rows tiles={small} from={2} />
      )}
      <Appear order={5}>{last.node}</Appear>
    </>
  );
}
export const isIn = (minute: number, part?: string) =>
  part === 'afternoon'
    ? minute >= 720 && minute < 1020
    : part === 'evening'
      ? minute >= 1020
      : minute < 720;
export const capital = (word: string) => word[0]!.toUpperCase() + word.slice(1);

/** Today in the same cards. */
export function DayBoard({
  facts,
  onTasks,
  onWater,
  onWorkout,
}: {
  facts: Facts;
  onTasks: () => void;
  onWater: () => void;
  onWorkout: (id: string) => void;
}) {
  const { single } = useCardWidth();
  const { today } = facts;
  const done = finishedOn(facts, today).length;
  const open = facts.open.filter((item) => item.scheduled_for_date === today).length;
  const workout = workoutsOn(facts, today)[0];
  const state = facts.training?.days.find((day) => day.date === today)?.state;
  const glasses = facts.water?.days.find((day) => day.date === today)?.count ?? undefined;
  const seconds = facts.focus?.days.find((day) => day.date === today)?.seconds ?? 0;
  const tiles = [
    {
      key: 'tasks',
      node: (
        <Tile
          title="To do"
          spoken={done + open ? `${done} of ${done + open} done` : 'Nothing planned'}
          number={done + open ? `${done} of ${done + open}` : 'Nothing'}
          line={done + open ? 'done' : 'planned'}
          onPress={onTasks}
        >
          <PieceRing kind="tasks" icon="check" done={done} goal={done + open} size={ROUND} />
        </Tile>
      ),
    },
    ...(facts.water
      ? [
          {
            key: 'water',
            node: (
              <Tile
                title="Water"
                spoken={glasses ? `${glasses} of ${GLASS_COUNT} glasses` : 'Not logged yet'}
                number={glasses ? `${glasses} of ${GLASS_COUNT}` : 'Not logged'}
                line={glasses ? 'glasses' : 'Tap to add'}
                onPress={onWater}
              >
                <Glass count={glasses} goal={GLASS_COUNT} width={46} />
              </Tile>
            ),
          },
        ]
      : []),
    ...(facts.training
      ? [
          {
            key: 'training',
            node: (
              <Tile
                title="Training"
                spoken={
                  workout
                    ? `${workout.name} done`
                    : state === 'planned'
                      ? 'Not done yet'
                      : 'Rest day'
                }
                number={workout?.name ?? (state === 'planned' ? 'Planned' : 'Rest day')}
                line={workout ? 'done' : state === 'planned' ? 'not done yet' : 'no workout'}
                onPress={workout ? () => onWorkout(workout.id) : undefined}
              >
                <PieceRing
                  kind="training"
                  icon={workout || state === 'planned' ? 'dumbbell' : 'moon'}
                  done={workout ? 1 : 0}
                  goal={1}
                  size={ROUND}
                />
              </Tile>
            ),
          },
        ]
      : []),
    ...(facts.focus
      ? [
          {
            key: 'focus',
            node: (
              <Tile
                title="Focus"
                spoken={seconds ? hoursAndMinutes(seconds) : 'None today'}
                number={seconds ? hoursAndMinutes(seconds) : 'None'}
                line="today"
              >
                <FocusRounds seconds={seconds} size={ROUND} />
              </Tile>
            ),
          },
        ]
      : []),
  ];
  return single ? (
    tiles.map((tile, index) => (
      <Appear key={tile.key} order={1 + index}>
        {tile.node}
      </Appear>
    ))
  ) : (
    <Rows tiles={tiles} from={1} />
  );
}

import { createContext, useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import {
  DayText,
  Icon,
  type DaylightColorToken,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { partColors, type WaterWeek } from '../../logic/facts';
import {
  ARC_RADIUS,
  GLASS_OUTLINE,
  SUN_SIZE,
  arcDots,
  dayLabelAt,
  focusRounds,
  hops,
  ringPieces,
  weekRays,
} from '../../logic/shapes';
import { shortDay } from '../../logic/words';
import { DrawnLine, GrownDot, RisingWater } from './motion';

/**
 * The pictures of Review. They are hidden from screen readers: whoever shows one says the same fact
 * in words. `play` starts the drawing, so a picture that is not on screen yet waits.
 */
const quiet = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;
/** On the dark blue stage of the four pictures, the empty parts need more light. */
export const OnStage = createContext(false);
const stage = { track: 'rgba(255,255,255,0.17)', on: 'rgba(242,153,74,0.28)' };
function useColors() {
  const { daylight } = useTheme();
  const dark = useContext(OnStage);
  return {
    ...daylight.colors,
    ...(dark
      ? { track: stage.track, surfaceMuted: 'rgba(255,255,255,0.1)', accentSoft: stage.on }
      : {}),
    part: partColors(daylight.mode, daylight.colors.success),
  };
}
/** The picture scales with the card, so its text size is given in points and turned into units. */
const inUnits = (points: number, width: number, box: number) => (points * box) / width;

export function WeekSun({
  days,
  dates,
  total,
  today,
  size,
  play = true,
}: {
  days: readonly { tasks: number; workouts: number }[];
  dates: readonly string[];
  total: number;
  today?: string;
  size: number;
  play?: boolean;
}) {
  const colors = useColors();
  const { daylight } = useTheme();
  return (
    <View
      {...quiet}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${SUN_SIZE} ${SUN_SIZE}`}
        style={{ position: 'absolute' }}
      >
        {weekRays(days).map((ray) =>
          ray.kind === 'none' ? (
            <Line
              key={ray.key}
              x1={ray.from.x}
              y1={ray.from.y}
              x2={ray.to.x}
              y2={ray.to.y}
              stroke={colors.track}
              strokeWidth={7}
              strokeLinecap="round"
            />
          ) : (
            <G key={ray.key}>
              <DrawnLine
                stroke={{
                  d: `M${ray.from.x} ${ray.from.y}L${ray.to.x} ${ray.to.y}`,
                  length: Math.hypot(ray.to.x - ray.from.x, ray.to.y - ray.from.y),
                }}
                color={ray.kind === 'task' ? colors.part.tasks : colors.part.training}
                width={ray.kind === 'task' ? 7.5 : 3.5}
                play={play}
                wait={ray.order * 26}
              />
              {/* Training has its own shape, so colour is not the only sign. */}
              {ray.tip ? (
                <GrownDot
                  x={ray.tip.x}
                  y={ray.tip.y}
                  radius={5}
                  color={colors.part.training}
                  play={play}
                  wait={ray.order * 26 + 260}
                />
              ) : null}
            </G>
          ),
        )}
        {dates.map((date, index) => {
          const at = dayLabelAt(index);
          const text = inUnits(12.5, size, SUN_SIZE);
          return (
            <SvgText
              key={date}
              x={at.x}
              y={at.y + text * 0.36}
              fontSize={text}
              fontFamily={daylight.type.tab.fontFamily}
              textAnchor="middle"
              fill={date === today ? colors.textPrimary : colors.textSecondary}
            >
              {shortDay(date)}
            </SvgText>
          );
        })}
      </Svg>
      <DayText
        variant="metric"
        maxFontSizeMultiplier={1}
        style={{ fontSize: size * 0.135, lineHeight: size * 0.15 }}
      >
        {total}
      </DayText>
      <DayText
        variant="caption"
        color="textSecondary"
        maxFontSizeMultiplier={1}
        style={{ fontSize: Math.max(12, size * 0.043) }}
      >
        finished
      </DayText>
    </View>
  );
}

function RoundPicture({
  size,
  icon,
  color,
  children,
}: {
  size: number;
  icon?: DaylightIconName;
  color: DaylightColorToken;
  children: ReactNode;
}) {
  return (
    <View
      {...quiet}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        {children}
      </Svg>
      {icon ? (
        <View style={{ width: size * 0.3, height: size * 0.3 }}>
          <Icon name={icon} size={size * 0.3} color={color} />
        </View>
      ) : null}
    </View>
  );
}

/** One piece for each planned thing. */
export function PieceRing({
  done,
  goal,
  kind,
  icon,
  size,
  play,
}: {
  done: number;
  goal: number;
  kind: 'tasks' | 'training';
  icon: DaylightIconName;
  size: number;
  play?: boolean;
}) {
  const colors = useColors();
  const color = colors.part[kind];
  return (
    <RoundPicture size={size} icon={icon} color={done > 0 ? 'textPrimary' : 'textSecondary'}>
      {ringPieces(done, goal).map(({ track, full }, index) => (
        <G key={index}>
          <Path
            d={track.d}
            fill="none"
            stroke={colors.track}
            strokeWidth={12}
            strokeLinecap="round"
          />
          {full ? (
            <DrawnLine stroke={track} color={color} width={12} play={play} wait={index * 200} />
          ) : null}
        </G>
      ))}
    </RoundPicture>
  );
}

/** Focus as rounds: one full round is one hour. */
export function FocusRounds({
  seconds,
  size,
  play,
}: {
  seconds: number;
  size: number;
  play?: boolean;
}) {
  const colors = useColors();
  const { rounds } = focusRounds(seconds);
  return (
    <RoundPicture
      size={size}
      icon={rounds.length === 1 ? 'clock' : undefined}
      color={seconds > 0 ? 'textPrimary' : 'textSecondary'}
    >
      {rounds.map(({ radius, arc }, index) => (
        <G key={radius}>
          <Circle cx={50} cy={50} r={radius} fill="none" stroke={colors.track} strokeWidth={9} />
          {arc ? (
            <DrawnLine
              stroke={arc}
              color={colors.part.focus}
              width={9}
              play={play}
              wait={index * 260}
            />
          ) : null}
        </G>
      ))}
    </RoundPicture>
  );
}

/** One glass. Not logged is a dashed glass, never an empty one. */
export function Glass({
  count,
  goal,
  width,
  play,
  wait = 0,
}: {
  /** Undefined: not logged. Null: that day is still to come. */
  count: number | undefined | null;
  goal: number;
  width: number;
  play?: boolean;
  wait?: number;
}) {
  const colors = useColors();
  return (
    <View {...quiet}>
      <Svg width={width} height={width * 2} viewBox="0 0 24 48">
        {count ? (
          <RisingWater share={count / goal} color={colors.part.water} play={play} wait={wait} />
        ) : null}
        <Path
          d={GLASS_OUTLINE}
          fill="none"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke={
            count === null
              ? colors.track
              : count === undefined
                ? colors.circleRing
                : colors.part.water
          }
          strokeDasharray={count === undefined ? '2.5 3.5' : undefined}
        />
      </Svg>
    </View>
  );
}
export function WeekGlasses({ water, width }: { water: WaterWeek; width: number }) {
  const gap = 4;
  return (
    <View style={{ flexDirection: 'row', gap }}>
      {water.days.map(({ date, count }, index) => (
        <Glass
          key={date}
          count={count}
          goal={water.goal}
          width={(width - gap * 6) / 7}
          wait={index * 70}
        />
      ))}
    </View>
  );
}

/** The day as an arc. One dot for each finished thing, noon on top. */
export function DayArc({
  minutes,
  isBest,
  width,
  labels = false,
  play,
}: {
  minutes: readonly number[];
  isBest: (minute: number) => boolean;
  width: number;
  labels?: boolean;
  play?: boolean;
}) {
  const colors = useColors();
  const { daylight } = useTheme();
  const box = labels
    ? { x: 0, y: 0, width: 220, height: 134 }
    : { x: 22, y: 4, width: 176, height: 114 };
  const text = inUnits(13, width, box.width);
  const word = (x: number, y: number, value: string) => (
    <SvgText
      x={x}
      y={y}
      fontSize={text}
      fontFamily={daylight.type.label.fontFamily}
      textAnchor="middle"
      fill={colors.textSecondary}
    >
      {value}
    </SvgText>
  );
  return (
    <View {...quiet}>
      <Svg
        width={width}
        height={(width * box.height) / box.width}
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      >
        <Path
          d={`M${110 - ARC_RADIUS} 112A${ARC_RADIUS} ${ARC_RADIUS} 0 0 1 ${110 + ARC_RADIUS} 112`}
          fill="none"
          stroke={colors.track}
          strokeWidth={5}
          strokeLinecap="round"
        />
        <Line
          x1={110}
          y1={35}
          x2={110}
          y2={50}
          stroke={colors.circleRing}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        {arcDots(minutes, isBest).map((dot, index) => (
          <GrownDot
            key={dot.key}
            x={dot.x}
            y={dot.y}
            radius={6}
            color={dot.early ? colors.part.tasks : colors.circleRing}
            play={play}
            wait={index * 45}
          />
        ))}
        {labels ? (
          <>
            {word(110, 50 + text * 1.25, 'Noon')}
            {word(42, 118 + text, 'Morning')}
            {word(178, 118 + text, 'Evening')}
          </>
        ) : null}
      </Svg>
    </View>
  );
}

/** The way of a task that kept moving through the week. */
export function MovePath({
  path,
  start,
  width,
  labels = false,
  gone = false,
  play,
}: {
  path: readonly string[];
  start: string;
  width: number;
  labels?: boolean;
  /** It was let go: its last place fades. */
  gone?: boolean;
  play?: boolean;
}) {
  const colors = useColors();
  const { daylight } = useTheme();
  const picture = hops(path, start, shortDay);
  const height = labels ? 94 : 72;
  const text = Math.min(inUnits(13, width, 290), 290 / picture.stops.length / 2.9);
  return (
    <View {...quiet}>
      <Svg width={width} height={(width * height) / 290} viewBox={`0 0 290 ${height}`}>
        {picture.hops.map(({ stroke, order }) => (
          <DrawnLine
            key={order}
            stroke={stroke}
            color={colors.part.tasks}
            width={3}
            play={play}
            wait={order * 330}
            duration={520}
          />
        ))}
        {picture.stops.map(({ label, x, kind }) => (
          <G key={label}>
            <Circle
              cx={x}
              cy={58}
              r={kind === 'empty' ? 4 : 9}
              fill={
                kind === 'end'
                  ? colors.part.tasks
                  : kind === 'way'
                    ? colors.circleRing
                    : colors.track
              }
              opacity={kind === 'end' && gone ? 0.35 : 1}
            />
            {labels ? (
              <SvgText
                x={x}
                y={89}
                fontSize={text}
                fontFamily={daylight.type.label.fontFamily}
                textAnchor="middle"
                fill={colors.textSecondary}
              >
                {label}
              </SvgText>
            ) : null}
          </G>
        ))}
      </Svg>
    </View>
  );
}

/** Nothing got stuck: a calm line with a tick. */
export function CalmPath({ width, play }: { width: number; play?: boolean }) {
  const colors = useColors();
  return (
    <View {...quiet}>
      <Svg width={width} height={(width * 72) / 290} viewBox="0 0 290 72">
        <DrawnLine
          stroke={{ d: 'M20 60H270', length: 250 }}
          color={colors.track}
          width={5}
          play={play}
        />
        <DrawnLine
          stroke={{ d: 'M129 28L140 39L162 14', length: 50 }}
          color={colors.success}
          width={5}
          play={play}
          wait={500}
          duration={420}
        />
      </Svg>
    </View>
  );
}

/** The seven days a change can go to. The chosen day holds its place, or the plan. */
export function ComingWeek({
  dates,
  chosen,
  planned,
  height,
}: {
  dates: readonly string[];
  chosen: string;
  planned: boolean;
  height: number;
}) {
  const colors = useColors();
  return (
    <View {...quiet} style={{ flexDirection: 'row', gap: 6, alignSelf: 'stretch' }}>
      {dates.map((date) => {
        const on = date === chosen;
        return (
          <View
            key={date}
            style={{
              flex: 1,
              height,
              borderRadius: 17,
              paddingVertical: 10,
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: on ? colors.accentSoft : colors.surfaceMuted,
            }}
          >
            <DayText
              variant="caption"
              color={on ? 'accentStrong' : 'textSecondary'}
              maxFontSizeMultiplier={1.1}
              numberOfLines={1}
            >
              {shortDay(date)}
            </DayText>
            {on ? (
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: planned ? 0 : 2.5,
                  borderStyle: 'dashed',
                  borderColor: colors.accent,
                  backgroundColor: planned ? colors.success : 'transparent',
                }}
              >
                {planned ? <Icon name="check" size={18} strokeWidth={3} color="onSuccess" /> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

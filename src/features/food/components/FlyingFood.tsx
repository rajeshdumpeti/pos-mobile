import { useEffect, useRef, useState, type RefObject } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { valueOf } from '../logic/numbers';
import type { FoodEntry, FoodSettings } from '../types';
import { goalOf, type MainNutrient } from './DayNumbers';
import { FoodPicture } from './FoodPicture';

const FLIGHT = 700;
const NEXT = 130;
const MOST = 5;
const SIZE = 42;
/** Carbs have no goal. This only decides which plate a food flies to. */
const USUAL_CARBS = 250;

/** The plate where this food counts the most. */
export function plateFor(entry: FoodEntry, settings: FoodSettings): MainNutrient {
  const share = (nutrient: MainNutrient) =>
    (valueOf(entry.portion, nutrient) ?? 0) / (goalOf(settings, nutrient) ?? USUAL_CARBS);
  return (['carbs', 'fiber'] as const).reduce<MainNutrient>(
    (best, one) => (share(one) > share(best) ? one : best),
    'protein',
  );
}

/** Food that was just added flies onto its plate. Only a picture: the numbers are there anyway. */
export function FlyingFood({
  entries,
  settings,
  plates,
  onLanded,
}: {
  entries: readonly FoodEntry[];
  settings: FoodSettings;
  plates: Record<MainNutrient, RefObject<View | null>>;
  onLanded: () => void;
}) {
  const root = useRef<View>(null);
  const [ways, setWays] = useState<Way[]>();
  const flying = entries.slice(0, MOST);
  useEffect(() => {
    // Even if a phone cannot measure, the plates are filled a moment later.
    const done = setTimeout(onLanded, FLIGHT + NEXT * flying.length);
    root.current?.measureInWindow((x0, y0, width, height) => {
      for (const entry of flying)
        plates[plateFor(entry, settings)].current?.measureInWindow((x, y, w, h) => {
          const way = {
            id: entry.id,
            picture: entry.portion.picture,
            from: { x: width / 2, y: height - 150 },
            to: { x: x - x0 + w / 2, y: y - y0 + h / 2 },
          };
          if (Object.values(way.to).every(Number.isFinite))
            setWays((old) => [...(old ?? []).filter((one) => one.id !== way.id), way]);
        });
    });
    return () => clearTimeout(done);
    // One flight for these foods.
  }, []);
  return (
    <View
      ref={root}
      collapsable={false}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
    >
      {ways?.map((way, index) => (
        <Flight key={way.id} {...way} order={index} />
      ))}
    </View>
  );
}

type Way = {
  id: string;
  picture: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
};
function Flight({ picture, from, to, order }: Way & { order: number }) {
  const way = useSharedValue(0);
  useEffect(() => {
    way.value = withDelay(
      order * NEXT,
      withTiming(1, { duration: FLIGHT, easing: Easing.bezier(0.4, 0, 0.3, 1) }),
    );
  }, [order, way]);
  const style = useAnimatedStyle(() => {
    const t = way.value;
    const bow = Math.sin(t * Math.PI);
    return {
      opacity: t < 0.1 ? t / 0.1 : t > 0.92 ? (1 - t) / 0.08 : 1,
      transform: [
        { translateX: from.x + (to.x - from.x) * t + bow * 40 - SIZE / 2 },
        { translateY: from.y + (to.y - from.y) * t - SIZE / 2 },
        { scale: 0.7 + bow * 0.6 },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <FoodPicture picture={picture} />
    </Animated.View>
  );
}

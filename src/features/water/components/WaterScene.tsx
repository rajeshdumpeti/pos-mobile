import { useState, type Ref } from 'react';
import { View } from 'react-native';
import { DayPressable } from '@/design-system/daylight';
import { GLASS_COUNT, GLASS_NUMBERS, type Glasses } from '../types';
import type { Show } from '../logic/useDropShow';
import { DropCharacter } from './DropCharacter';
import { GLASS_BOX, WaterGlass } from './WaterGlass';

/** The scene is drawn 328 units wide and 208 high, two rows of four, and scales to the card. */
const SCENE = { width: 328, height: 208 };
const GLASS_SCALE = 1.14;
const place = (glass: number) => {
  const column = (glass - 1) % 4;
  return { column, x: 34 + column * 83, y: glass <= 4 ? 54 : 144 };
};

/** Eight glasses in two rows, each its own button, and the drop that fills them. */
export function WaterScene({
  glasses,
  show,
  floating,
  reduced,
  pouredRef,
  onTap,
}: {
  /** What was asked for. Buttons speak this; the drawing follows `show`. */
  glasses: Glasses;
  show: Show;
  floating: boolean;
  reduced: boolean;
  /** The glass the drop is beside, so a light can leave from it. */
  pouredRef?: Ref<View>;
  onTap: (glass: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const unit = width / SCENE.width;
  const size = GLASS_BOX.width * GLASS_SCALE * unit;
  const spot = place(show.beside);
  const flipped = spot.column === 3;
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ width: '100%', aspectRatio: SCENE.width / SCENE.height }}
      testID="water-scene"
    >
      {width > 0 ? (
        <>
          {GLASS_NUMBERS.map((glass) => {
            const at = place(glass);
            return (
              <View
                key={glass}
                ref={glass === show.beside ? pouredRef : undefined}
                collapsable={false}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: (at.x + GLASS_BOX.x * GLASS_SCALE) * unit,
                  top: (at.y + GLASS_BOX.y * GLASS_SCALE) * unit,
                }}
              >
                <WaterGlass
                  size={size}
                  level={show.shown.has(glass) ? 1 : 0}
                  pouring={show.pouring === glass}
                  quick={show.quick}
                  reduced={reduced}
                />
              </View>
            );
          })}
          <DropCharacter
            x={(spot.x + (flipped ? -35 : 35)) * unit}
            y={(spot.y - (show.lifted ? 25 : 14)) * unit}
            scale={unit}
            flipped={flipped}
            pose={show.pose}
            quick={show.quick}
            floating={floating}
            reduced={reduced}
          />
          {GLASS_NUMBERS.map((glass) => {
            const { column } = place(glass);
            const full = glasses.has(glass);
            return (
              <DayPressable
                key={glass}
                accessibilityRole="button"
                accessibilityLabel={`Glass ${glass} of ${GLASS_COUNT}, ${full ? 'full' : 'empty'}`}
                accessibilityHint={full ? 'Empties this glass' : 'Pours a glass of water'}
                onPress={() => onTap(glass)}
                style={{
                  position: 'absolute',
                  left: column * (width / 4),
                  top: (glass <= 4 ? 28 : 118) * unit,
                  width: width / 4,
                  height: 90 * unit,
                }}
              />
            );
          })}
        </>
      ) : null}
    </View>
  );
}

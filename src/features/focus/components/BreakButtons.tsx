import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { daylightHaptics } from '@/design-system/daylight';
import { isWaterBuildEnabled } from '@/config/env';
import { useWaterPreferences } from '@/features/water/data/preferences';
import { useWaterDay } from '@/features/water/data/useWater';
import { GLASS_COUNT, GLASS_NUMBERS } from '@/features/water/types';
import { usePlanning } from '@/features/today/PlanningProvider';
import { SkyButton } from './controls';

/** One tap in the break logs a glass in Water. Not there while Water is off, hidden or complete. */
export function WaterButton({ onDrink }: { onDrink: () => void }) {
  return isWaterBuildEnabled() ? <Drink onDrink={onDrink} /> : null;
}
const SAY_MS = 1_800;
function Drink({ onDrink }: { onDrink: () => void }) {
  const { account } = usePlanning();
  const { ready, hidden } = useWaterPreferences(account);
  const { glasses, count, toggle, problem } = useWaterDay();
  const [drunk, setDrunk] = useState(0);
  const [said, setSaid] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const glass = GLASS_NUMBERS.find((number) => !glasses?.has(number));
  if (!ready || hidden || !glasses || (!glass && !said)) return null;
  const drink = () => {
    if (!glass || toggle(glass) !== 'pour') return;
    daylightHaptics.lightImpact();
    AccessibilityInfo.announceForAccessibility(`${count + 1} of ${GLASS_COUNT} glasses`);
    setDrunk((all) => all + 1);
    setSaid(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(false), SAY_MS);
    onDrink();
  };
  return (
    <SkyButton
      label={
        problem
          ? 'Not saved. Try again'
          : said
            ? `${count} of ${GLASS_COUNT} glasses`
            : drunk
              ? 'One more glass'
              : 'I drank water'
      }
      disabled={!glass}
      onPress={drink}
    />
  );
}

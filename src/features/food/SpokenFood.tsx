import { useEffect, useRef } from 'react';
import { isFoodBuildEnabled } from '@/config/env';
import { useSpokenCoach } from '@/features/spoken-coach/useSpokenCoach';
import { useOptionalFood } from './FoodContext';
import { goalSpoken } from './logic/reached';

/** The food lands on the plate first. */
const LATER_MS = 1_200;

/**
 * Mounted once inside FoodProvider. Renders nothing. When food that was just added reaches today's
 * protein goal, the coach says so, once a day. Never a number, never calories.
 */
export function SpokenFood() {
  return isFoodBuildEnabled() ? <SpokenOn /> : null;
}

function SpokenOn() {
  const food = useOptionalFood();
  const { praise } = useSpokenCoach();
  const said = useRef('');
  const looked = useRef<readonly string[]>([]);
  const entries = food?.entries;
  const added = food?.justAdded;
  const settings = food?.overview?.settings;
  const today = food?.today;
  const say = useRef(praise);
  say.current = praise;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!added?.length || added === looked.current || !entries || !settings || !today) return;
    looked.current = added;
    const words = goalSpoken(entries, added, settings, today);
    if (!words || said.current === today) return;
    said.current = today;
    timer.current = setTimeout(() => void say.current(words), LATER_MS);
  }, [added, entries, settings, today]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return null;
}

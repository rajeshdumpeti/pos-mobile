import React, { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';

import { useTheme } from '@/design-system/theme';

import { daylightTimeOfDay, type DaylightTimeOfDay } from '../tokens';
import { GlassBackground } from './GlassBackground';

const TimeOfDayContext = createContext<DaylightTimeOfDay | undefined>(undefined);

function currentTimeOfDay(): DaylightTimeOfDay {
  const now = new Date();
  return daylightTimeOfDay(now.getHours() * 60 + now.getMinutes());
}

/**
 * Draws the shared colour field once, behind everything, and shares the time of day. The time of
 * day is read when the app starts and again each time it returns to the foreground, so the field
 * never changes colour while you are looking at it.
 */
export function GlassFieldProvider({ children }: { children: ReactNode }) {
  const [timeOfDay, setTimeOfDay] = useState(currentTimeOfDay);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setTimeOfDay(currentTimeOfDay());
    });
    return () => subscription.remove();
  }, []);
  return (
    <TimeOfDayContext.Provider value={timeOfDay}>
      <View style={{ flex: 1 }}>
        <GlassBackground timeOfDay={timeOfDay} />
        {children}
      </View>
    </TimeOfDayContext.Provider>
  );
}

/** The shared time of day. Outside the provider (tests, the gallery) it falls back to the clock. */
export function useGlassTimeOfDay(): DaylightTimeOfDay {
  return useContext(TimeOfDayContext) ?? currentTimeOfDay();
}

/**
 * For screens shown as a native modal: iOS puts them in their own layer, so the shared field is
 * not behind them. This draws the same field inside, with an opaque base.
 */
export function ModalGlassField({ children }: { children: ReactNode }) {
  const { daylight } = useTheme();
  const timeOfDay = useGlassTimeOfDay();
  return (
    <View style={{ flex: 1, backgroundColor: daylight.layered.pageBase }}>
      <GlassBackground timeOfDay={timeOfDay} />
      {children}
    </View>
  );
}

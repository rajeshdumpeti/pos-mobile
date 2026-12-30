import { isFocusBuildEnabled, isWaterBuildEnabled, isWorkoutBuildEnabled } from '@/config/env';
import { getAppReminderEngine } from '@/features/reminders/appEngine';
import { useReminderSettings } from '@/features/reminders/settings';
import { usePlanning } from '@/features/today/PlanningProvider';
import { useWaterPreferences } from '@/features/water/data/preferences';
import { useReminderChoice } from '@/features/workout/data/reminderChoice';
import { kinds, type Kind, type KindId } from '../logic/kinds';

export type KindState = Kind & {
  on: boolean;
  /** Only kinds with a time of their own have one. */
  time?: string;
  /** Turned off somewhere else, and why. */
  resting?: string;
};

/** Every kind this build can send, with one answer each, wherever that answer is kept. */
export const useKinds = () => useKindsFor(usePlanning().account);

/** The same for onboarding, which comes before the signed-in screens. */
export function useKindsFor(account: string) {
  const settings = useReminderSettings(account);
  const water = useWaterPreferences(account);
  const training = useReminderChoice(account);
  const has: Record<KindId, boolean> = {
    tasks: true,
    morning: true,
    water: isWaterBuildEnabled(),
    training: isWorkoutBuildEnabled(),
    focus: isFocusBuildEnabled(),
  };
  const state: Record<KindId, Pick<KindState, 'on' | 'time' | 'resting'>> = {
    tasks: { on: settings.tasks },
    morning: { on: settings.morning, time: settings.morningTime },
    water: {
      on: water.reminders === 'on' && !water.hidden,
      resting: water.hidden ? 'Water is hidden on Today' : undefined,
    },
    training: { on: training.on, time: training.time },
    focus: { on: settings.focus },
  };
  return {
    ready: settings.ready && water.ready && training.ready,
    on: settings.on,
    hideNames: settings.hideNames,
    list: kinds
      .filter(({ id }) => has[id])
      .map((kind): KindState => ({ ...kind, ...state[kind.id] })),
    turnAll: async (on: boolean) => {
      await settings.change({ on });
      // Off means quiet now, also for a timer that is running.
      if (!on) await getAppReminderEngine().cancelAll();
    },
    hide: (hideNames: boolean) => void settings.change({ hideNames }),
    turn: (id: KindId, on: boolean) => {
      if (id === 'water') water.change({ reminders: on ? 'on' : 'off' });
      else if (id === 'training') training.change({ on });
      else void settings.change({ [id]: on });
    },
    setTime: (id: KindId, time: string) => {
      if (id === 'training') training.change({ time });
      else if (id === 'morning') void settings.change({ morningTime: time });
    },
  };
}

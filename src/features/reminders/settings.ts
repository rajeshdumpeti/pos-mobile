import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isProfileBuildEnabled } from '@/config/env';
import { FOCUS_REMINDER_TYPE } from '@/features/focus/logic/reminders';
import { ITEM_REMINDER_TYPE } from '@/features/plan/reminders';
import { MORNING_REMINDER_TYPE } from '@/features/today/reminders';
import type { ReminderSettingsReader } from '@/lib/reminders';

/**
 * What the person chose in Profile, Notifications. Per account, on this phone only, no content.
 * Water and Training keep their own choice where it always was, so there is one answer per kind.
 */
export type ReminderSettings = {
  /** The main switch. Off: nothing at all. */
  on: boolean;
  hideNames: boolean;
  tasks: boolean;
  morning: boolean;
  /** "08:00" on the phone's clock. */
  morningTime: string;
  focus: boolean;
  /** When the person sleeps, "23:00" to "07:00". Water stays quiet then. */
  sleep?: { from: string; to: string };
};
export const defaultReminderSettings: ReminderSettings = {
  on: true,
  hideNames: false,
  tasks: true,
  morning: true,
  morningTime: '08:00',
  focus: true,
};
const PREFIX = '@pos/reminders/settings/v1/';
const isTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Anything unreadable falls back to its default. */
function read(value: unknown): ReminderSettings {
  const saved = (value ?? {}) as Partial<Record<keyof ReminderSettings, unknown>>;
  const flag = (key: Exclude<keyof ReminderSettings, 'morningTime' | 'sleep'>) =>
    typeof saved[key] === 'boolean' ? saved[key] : defaultReminderSettings[key];
  const sleep = (saved.sleep ?? {}) as { from?: unknown; to?: unknown };
  return {
    on: flag('on'),
    hideNames: flag('hideNames'),
    tasks: flag('tasks'),
    morning: flag('morning'),
    morningTime: isTime(saved.morningTime)
      ? saved.morningTime
      : defaultReminderSettings.morningTime,
    focus: flag('focus'),
    ...(isTime(sleep.from) && isTime(sleep.to)
      ? { sleep: { from: sleep.from, to: sleep.to } }
      : {}),
  };
}

export function createReminderSettings(
  storage: Pick<typeof AsyncStorage, 'getItem' | 'setItem'> = AsyncStorage,
) {
  const entries = new Map<string, ReminderSettings>();
  const loading = new Map<string, Promise<ReminderSettings>>();
  const listeners = new Set<() => void>();
  let revision = 0;
  const tell = () => {
    for (const listener of [...listeners]) listener();
  };
  const load = (account: string): Promise<ReminderSettings> => {
    const known = entries.get(account);
    if (known) return Promise.resolve(known);
    const running = loading.get(account);
    if (running) return running;
    const work = (async () => {
      let saved: ReminderSettings;
      try {
        saved = read(JSON.parse((await storage.getItem(PREFIX + account)) ?? 'null'));
      } catch {
        // The choice is there but cannot be read. Names stay hidden: that is never the worse mistake.
        saved = { ...defaultReminderSettings, hideNames: true };
      }
      loading.delete(account);
      const chosen = entries.get(account); // A choice made while loading wins.
      if (chosen) return chosen;
      entries.set(account, saved);
      tell();
      return saved;
    })();
    loading.set(account, work);
    return work;
  };
  return {
    /** Undefined until it has been read once. */
    get: (account: string) => entries.get(account),
    /** Goes up with every change, so waiting reminders are planned again. */
    revision: () => revision,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    load,
    async change(account: string, patch: Partial<ReminderSettings>) {
      const next = { ...(await load(account)), ...entries.get(account), ...patch };
      entries.set(account, next);
      revision += 1;
      tell();
      try {
        await storage.setItem(PREFIX + account, JSON.stringify(next));
      } catch {
        /* Best effort: the choice still holds until POS closes. */
      }
    },
    /** The phone allows notifications now: plan everything again. */
    planAgain() {
      revision += 1;
      tell();
    },
  };
}
export type ReminderSettingsStore = ReturnType<typeof createReminderSettings>;
export const reminderSettings = createReminderSettings();

export function useReminderSettings(account: string) {
  const saved = useSyncExternalStore(reminderSettings.subscribe, () =>
    reminderSettings.get(account),
  );
  useEffect(() => void reminderSettings.load(account), [account]);
  return {
    ...(saved ?? defaultReminderSettings),
    ready: Boolean(saved),
    change: (patch: Partial<ReminderSettings>) => reminderSettings.change(account, patch),
  };
}

/** Put this in the effect that plans a kind of reminder. It changes when the settings do. */
export const useReminderRevision = () =>
  useSyncExternalStore(reminderSettings.subscribe, reminderSettings.revision);

/** True when the main switch in Profile is off, so another reminder switch would do nothing. */
export function useRemindersPaused(account: string): boolean {
  const { on } = useReminderSettings(account);
  return isProfileBuildEnabled() && !on;
}
export const PAUSED_WORDS = 'Notifications are off in Profile';

/** Without the Profile page nobody can change anything, so every kind keeps its default. */
export function createReminderSettingsReader(
  getAccount: () => string | null,
  store: Pick<ReminderSettingsStore, 'load'> = reminderSettings,
): ReminderSettingsReader {
  const chosen = async () => {
    const account = isProfileBuildEnabled() ? getAccount() : null;
    return account ? store.load(account) : defaultReminderSettings;
  };
  return {
    isTypeEnabled: async (type) => {
      const settings = await chosen();
      if (!settings.on) return false;
      if (type.id === ITEM_REMINDER_TYPE.id) return settings.tasks;
      if (type.id === MORNING_REMINDER_TYPE.id) return settings.morning;
      if (type.id === FOCUS_REMINDER_TYPE.id) return settings.focus;
      return type.defaultEnabled;
    },
    hideTitles: async () => (await chosen()).hideNames,
  };
}

/** When the morning reminder comes. */
export async function morningTime(account: string): Promise<{ hour: number; minute: number }> {
  const { morningTime: time } = isProfileBuildEnabled()
    ? await reminderSettings.load(account)
    : defaultReminderSettings;
  return { hour: Number(time.slice(0, 2)), minute: Number(time.slice(3)) };
}

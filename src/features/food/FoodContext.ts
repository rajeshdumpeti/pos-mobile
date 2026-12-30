import { createContext, useContext } from 'react';
import type { FoodFailure } from './data/failure';
import type { Waiting } from './data/phoneStore';
import type { FoodEntry, FoodOverview, FoodSettings, OwnFood, SavedMeal } from './types';

export type FoodContext = {
  /** The server's own switch is off: show nothing about Food. */
  off: boolean;
  /** As the server last confirmed it. */
  overview?: FoodOverview;
  today: string;
  zone: string;
  /** Minute of the person's day. Read when it is needed. */
  now: () => number;
  /** The last 14 days, with everything that waits on this phone. */
  entries: readonly FoodEntry[];
  waiting: Waiting;
  loading: boolean;
  offline: boolean;
  failure?: FoodFailure;
  /** The phone could not keep it, for example because it is full. */
  phoneFull: boolean;
  refresh: () => Promise<void>;
  add: (entries: FoodEntry[]) => void;
  change: (entry: FoodEntry) => void;
  remove: (id: string) => void;
  /** Sends what waits again, also what was refused. */
  retry: () => void;
  /** These need a signal. They answer with what went wrong, or nothing. */
  saveSettings: (settings: FoodSettings) => Promise<string | undefined>;
  saveOwnFood: (food: OwnFood) => Promise<string | undefined>;
  deleteOwnFood: (id: string) => Promise<string | undefined>;
  saveMeal: (meal: SavedMeal) => Promise<string | undefined>;
  deleteMeal: (id: string) => Promise<string | undefined>;
  /** Food that was just added, so the page can show it landing. Cleared once shown. */
  justAdded: readonly string[];
  shown: () => void;
};
export const FoodState = createContext<FoodContext | undefined>(undefined);

export function useOptionalFood() {
  return useContext(FoodState);
}
export function useFood(): FoodContext {
  const value = useContext(FoodState);
  if (!value) throw new Error('useFood needs FoodProvider');
  return value;
}

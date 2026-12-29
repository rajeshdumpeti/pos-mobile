import { createContext, useContext } from 'react';
import type { SetupValues } from '../types';

export type TellCoach = {
  /** Something can be told: a day to prepare, a workout that is going on, or one to start. */
  can: boolean;
  /** Opens the coach's sheet and listens, or asks to type where the phone can't listen. */
  open: () => void;
  /** Another day than today can be prepared, up to a week ahead. Needs a plan. */
  canPrepare: boolean;
  /** Saves one day by hand, with Undo. Answers whether it is saved. */
  prepare: (date: string, setup: SetupValues, said: string) => Promise<boolean>;
  busy: boolean;
  /** Saving by hand went wrong. */
  problem?: string;
};
export const noCoach: TellCoach = {
  can: false,
  canPrepare: false,
  open: () => undefined,
  prepare: async () => false,
  busy: false,
};
export const TellCoachState = createContext<TellCoach>(noCoach);
export const useTellCoach = () => useContext(TellCoachState);

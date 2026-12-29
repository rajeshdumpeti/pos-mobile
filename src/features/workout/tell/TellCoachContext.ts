import { createContext, useContext } from 'react';
import type { SetupValues } from '../types';

export type TellCoach = {
  /** Today can still be prepared, or a workout is going on. */
  can: boolean;
  /** Opens the coach's sheet and listens, or asks to type where the phone can't listen. */
  open: () => void;
  /** Saves today by hand, with Undo. Answers whether it is saved. */
  prepare: (setup: SetupValues, said: string) => Promise<boolean>;
  busy: boolean;
  /** Saving by hand went wrong. */
  problem?: string;
};
export const noCoach: TellCoach = {
  can: false,
  open: () => undefined,
  prepare: async () => false,
  busy: false,
};
export const TellCoachState = createContext<TellCoach>(noCoach);
export const useTellCoach = () => useContext(TellCoachState);

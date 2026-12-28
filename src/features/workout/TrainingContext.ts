import { createContext, useContext } from 'react';
import type { Training, Unsent } from './logic/training';
import type { WorkoutFailure } from './data/failure';
import type { Workout } from './types';

export type TrainingContext = {
  /** The workout that is happening. Nothing while there is none. */
  training: Training | null;
  /** False until the phone has said whether a workout was still going on. */
  ready: boolean;
  /** Finished workouts the server does not have yet. */
  unsent: readonly Unsent[];
  sending: boolean;
  /** The phone could not write the last change, for example because it is full. */
  phoneFull: boolean;
  /** The person's own rest between sets. Nothing means the usual one. */
  restSeconds: number | null;
  setRestSeconds: (seconds: number) => void;
  start: (training: Training) => void;
  change: (next: (training: Training, now: number) => Training) => void;
  /** Like `change`, and it can be taken back with one tap. */
  changeWithUndo: (text: string, next: (training: Training, now: number) => Training) => void;
  /** Ends it without keeping anything. Can be taken back. */
  discard: () => void;
  /** Ends it and sends it. Answers its ID, or nothing when no set was done. */
  finish: () => string | undefined;
  undo?: { id: number; text: string };
  takeBack: () => void;
  forgetUndo: () => void;
  /** Sends everything that waits. */
  send: () => Promise<void>;
  /**
   * Changes a finished workout, on its way or already on the server. Goes out like a new one. With
   * `undo` it says what happened, and one tap brings the workout back as it was.
   */
  correct: (workout: Workout, undo?: { text: string; was: Workout }) => void;
  /** Deletes a finished workout everywhere. Answers what went wrong, or nothing. Has an undo. */
  remove: (workout: Workout) => Promise<WorkoutFailure | undefined>;
  /** Deletes a workout the server did not accept. */
  dropUnsent: (id: string) => void;
};
const nothing = () => undefined;
/** Without the switch there is never a workout. */
export const noTraining: TrainingContext = {
  training: null,
  ready: false,
  unsent: [],
  sending: false,
  phoneFull: false,
  restSeconds: null,
  setRestSeconds: nothing,
  start: nothing,
  change: nothing,
  changeWithUndo: nothing,
  discard: nothing,
  finish: nothing,
  takeBack: nothing,
  forgetUndo: nothing,
  send: async () => undefined,
  correct: nothing,
  remove: async () => undefined,
  dropUnsent: nothing,
};
export const TrainingState = createContext<TrainingContext>(noTraining);
export const useTraining = () => useContext(TrainingState);

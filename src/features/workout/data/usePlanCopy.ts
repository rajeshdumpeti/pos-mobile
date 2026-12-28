import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePlanning } from '@/features/today/PlanningProvider';
import { resolveTimeZone } from '@/features/today/time';
import type { WorkoutOverview } from '../types';
import { workoutKeys } from './keys';
import { mapWorkoutFailure } from './failure';
import { planCopy } from './planCopy';

/**
 * Puts the copy on the screen until the server answers, and keeps the copy as new as the last
 * answer. The copy has the age 0, so it is always read again, and `fromCopy` knows it.
 */
export function usePlanCopy() {
  const client = useQueryClient();
  const { account, current } = usePlanning();
  const zone = resolveTimeZone();
  useEffect(() => {
    if (!zone) return;
    const key = workoutKeys.overview(account, zone);
    let active = true;
    void planCopy.load(account).then((copy) => {
      if (active && copy && current() && !client.getQueryData(key))
        client.setQueryData<WorkoutOverview>(key, copy, { updatedAt: 0 });
    });
    return () => {
      active = false;
    };
  }, [account, client, current, zone]);
  useEffect(() => {
    const prefix = workoutKeys.overviews(account);
    return client.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || !current()) return;
      const { queryKey, state } = event.query;
      if (!prefix.every((part, index) => queryKey[index] === part)) return;
      if (event.action.type === 'success' && state.dataUpdatedAt > 0)
        void planCopy.save(account, state.data as WorkoutOverview);
      // Switched off by the server: nothing about Workout stays.
      if (event.action.type === 'error' && mapWorkoutFailure(event.action.error).kind === 'off')
        void planCopy.clear();
    });
  }, [account, client, current]);
}

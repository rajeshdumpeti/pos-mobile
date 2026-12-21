import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { daylightHaptics } from '@/design-system/daylight';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { mapPlanningFailure, type PlanningFailure } from './failure';
import { planningKeys, usePlanning } from './PlanningProvider';
import { usePlanMutations } from './usePlanMutations';

/**
 * Completing an item from a Today row, with the same operation and the same safeguards as the
 * item page. A row does not know the item's `version`, so it never guesses one: it loads the
 * item as it is now and completes with that version. If the server says the item changed
 * (conflict, ambiguous, offline), the existing review gate in `usePlanMutations` blocks another
 * attempt until the latest item has been loaded and reviewed.
 */
export function useRowComplete(id: string) {
  const planning = usePlanning(),
    client = useQueryClient(),
    mutations = usePlanMutations(id),
    connectivity = useAuthenticationConnectivity();
  const [loading, setLoading] = useState(false);
  const [loadFailure, setLoadFailure] = useState<PlanningFailure>();
  const working = useRef(false),
    mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const failure = mutations.failure ?? loadFailure;
  useEffect(() => {
    if (loadFailure) AccessibilityInfo.announceForAccessibility(loadFailure.message);
  }, [loadFailure]);
  useEffect(() => {
    if (mutations.failure) AccessibilityInfo.announceForAccessibility(mutations.failure.message);
  }, [mutations.failure]);

  const fetchLatest = () =>
    client.fetchQuery({
      queryKey: planningKeys.item(planning.account, id),
      queryFn: () => planning.service.get(planning.credential(), id),
      staleTime: 0,
    });

  const complete = async () => {
    if (working.current || mutations.reviewRequired || mutations.busy) return;
    if (connectivity === 'offline') {
      setLoadFailure(mapPlanningFailure(new ApiError('network', 'Planning is offline.')));
      return;
    }
    working.current = true;
    setLoadFailure(undefined);
    if (mounted.current) setLoading(true);
    try {
      let latest;
      try {
        latest = await fetchLatest();
      } catch (error) {
        if (!planning.current()) return;
        if (mounted.current) setLoadFailure(mapPlanningFailure(error));
        await planning.recover(error);
        return;
      }
      if (!planning.current()) return;
      if (latest.completed_at) {
        // Already completed elsewhere: nothing to send. Show Today as it really is.
        await client.invalidateQueries({
          queryKey: [...planningKeys.account(planning.account), 'today'],
        });
        return;
      }
      working.current = false; // `mutations.complete` guards itself from here.
      const result = await mutations.complete(latest.version);
      if (result) {
        AccessibilityInfo.announceForAccessibility('Plan item completion confirmed.');
        daylightHaptics.success();
      }
    } finally {
      working.current = false;
      if (mounted.current) setLoading(false);
    }
  };

  /** Loads the latest item into the cache and opens the review gate (the existing flow). */
  const loadLatest = async () => {
    try {
      const latest = await planning.service.get(planning.credential(), id);
      if (planning.current()) {
        client.setQueryData(planningKeys.item(planning.account, id), latest);
        mutations.confirmReview();
      }
    } catch {
      /* Explicit retry is required; never acknowledge a failed refresh. */
    }
  };

  return {
    complete,
    completing: loading || mutations.busy,
    failure,
    reviewRequired: mutations.reviewRequired,
    reviewReady: mutations.reviewReady,
    loadLatest,
    acknowledgeReview: mutations.acknowledgeReview,
    offline: connectivity === 'offline',
  };
}

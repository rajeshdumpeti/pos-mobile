import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { isFocusBuildEnabled } from '@/config/env';
import { useAuthenticationConnectivity } from '@/features/auth/integration/useConnectivity';
import { planningRoot, usePlanning } from '@/features/today/PlanningProvider';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { wholeMinutes } from '../logic/timer';
import { focusService } from './service';

/** Under the planning root and the account, so signing out removes it with everything else. */
export const focusKeys = {
  all: (account: string) => [...planningRoot, account, 'focus'] as const,
  view: (account: string, zone: string) => [...focusKeys.all(account), zone] as const,
};

/** Today's focus time, the last 7 days and own words from before. */
export function useFocusView() {
  const planning = usePlanning();
  const offline = useAuthenticationConnectivity() === 'offline';
  const zone = resolveTimeZone();
  const today = localDate(new Date(), zone ?? 'UTC');
  const enabled = isFocusBuildEnabled() && Boolean(zone) && !offline;
  const query = useQuery({
    // The date is part of the key, so a new day never shows yesterday's minutes.
    queryKey: [...focusKeys.view(planning.account, zone ?? 'unresolved'), today],
    enabled,
    retry: false,
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: ({ signal }) => focusService.get(planning.credential(), zone!, signal),
  });
  const recover = useRef(planning.recover);
  recover.current = planning.recover;
  useEffect(() => {
    if (query.error) void recover.current(query.error);
  }, [query.error]);
  const code = query.error instanceof ApiError ? query.error.metadata.code : undefined;
  const view = query.data;
  return {
    view,
    /** The server's own switch is off: show nothing about Focus. */
    off: !isFocusBuildEnabled() || code === 'focus_not_enabled',
    loading: enabled && query.isPending,
    failed: Boolean(query.error) && code !== 'focus_not_enabled',
    refresh: () => query.refetch(),
    minutesToday: wholeMinutes((view?.days.at(-1)?.focused_seconds ?? 0) * 1000),
    /** Whole minutes today for one task. */
    minutesOn: (itemId: string) =>
      wholeMinutes(
        (view?.rounds ?? [])
          .filter((round) => round.plan_item_id === itemId)
          .reduce((sum, round) => sum + round.focused_seconds, 0) * 1000,
      ),
  };
}

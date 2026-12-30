import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOptionalFood } from '@/features/food/FoodContext';
import { foodKeys } from '@/features/food/data/keys';
import { foodService } from '@/features/food/data/service';
import type { WeekFood } from '@/features/food/logic/weekFood';
import { usePlanning } from '@/features/today/PlanningProvider';
import { addDays } from '@/features/workout/logic/dates';

/** The phone has this many days already, also without a signal. */
const ON_THE_PHONE = 13;

/** The food of a week. Undefined: Food is off, hidden, never used, or not known for this week. */
export function useWeekFood(start: string, shown: boolean): WeekFood | undefined {
  const food = useOptionalFood();
  const planning = usePlanning();
  const settings = shown && food && !food.off ? food.overview?.settings : undefined;
  const isHere = Boolean(food && start >= addDays(food.today, -ON_THE_PHONE));
  const older = useQuery({
    queryKey: foodKeys.week(planning.account, start),
    enabled: Boolean(settings) && !isHere && !food?.offline,
    retry: false,
    staleTime: 60_000,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: ({ signal }) =>
      foodService.entries(planning.credential(), start, addDays(start, 6), signal),
  });
  const entries = isHere ? food?.entries : older.data;
  return useMemo(() => {
    if (!settings || !food || !entries) return undefined;
    const dates = Array.from({ length: 7 }, (_, index) => addDays(start, index));
    const eaten = entries.filter((one) => one.local_date >= start && one.local_date <= dates[6]!);
    // Somebody who set goals once and never logs gets no empty card.
    return eaten.length || (dates.includes(food.today) && food.entries.length)
      ? { dates, today: food.today, settings, entries: eaten }
      : undefined;
  }, [entries, food, settings, start]);
}

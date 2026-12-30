import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { usePlanning } from '@/features/today/PlanningProvider';
import { useFood } from './FoodContext';
import { foodKeys } from './data/keys';
import { foodService } from './data/service';
import { foodFromProduct, isWorthAsking } from './logic/packaged';
import type { Food } from './types';

/** Long enough that a word is typed first, short enough that nobody waits. */
const TYPING_MS = 350;
const none: readonly Food[] = [];

export type PackagedFoods = {
  foods: readonly Food[];
  state: 'idle' | 'looking' | 'done' | 'offline' | 'failed';
  retry: () => void;
};

/** Packaged foods live on the server, because there are hundreds of thousands of them. */
export function usePackagedFoods(words: string): PackagedFoods {
  const { offline } = useFood();
  const planning = usePlanning();
  const person = useRef(planning);
  person.current = planning;
  const text = words.toLowerCase();
  const [asked, setAsked] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setAsked(text), TYPING_MS);
    return () => clearTimeout(timer);
  }, [text]);
  const wanted = isWorthAsking(text);
  const query = useQuery({
    queryKey: foodKeys.products(planning.account, asked),
    enabled: wanted && isWorthAsking(asked) && !offline,
    retry: false,
    staleTime: Infinity,
    gcTime: 5 * 60_000,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => foodService.searchProducts(planning.credential(), asked, signal),
  });
  const { data, error, refetch } = query;
  useEffect(() => {
    if (error) void person.current.recover(error);
  }, [error]);
  const foods = useMemo(() => data?.map(foodFromProduct) ?? none, [data]);
  if (!wanted) return { foods: none, state: 'idle', retry: () => undefined };
  const looking = asked !== text || query.isFetching;
  return {
    foods: offline && looking ? none : foods,
    state: offline ? 'offline' : looking ? 'looking' : error ? 'failed' : 'done',
    retry: () => void refetch(),
  };
}

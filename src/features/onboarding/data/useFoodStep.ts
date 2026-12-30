import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/api';
import { useAuthenticationCapabilities } from '@/features/auth/integration';
import type { GoalTexts } from '@/features/food/components/GoalFields';
import { foodKeys } from '@/features/food/data/keys';
import { foodService } from '@/features/food/data/service';
import { goalKeys, goalProblem, readGoal, type GoalKey } from '@/features/food/logic/goals';
import type { Avoided, FoodSettings } from '@/features/food/types';
import { resolveTimeZone } from '@/features/today/time';

const empty: GoalTexts = { calories: '', protein: '', fiber: '' };

/** The Food page of onboarding: the same goals as in Food, so Food is ready at the first tap. */
export function useFoodStep(account: string, wasSaved: boolean) {
  const auth = useAuthenticationCapabilities();
  const zone = resolveTimeZone() ?? 'UTC';
  const [texts, setTexts] = useState(empty);
  const [avoided, setAvoided] = useState<readonly Avoided[]>([]);
  const [problems, setProblems] = useState<Partial<Record<GoalKey, string>>>({});
  const [saved, setSaved] = useState<FoodSettings>();
  const touched = useRef(false);
  // Only for somebody who closed POS after this page and came back.
  const known = useQuery({
    queryKey: foodKeys.overview(account, zone),
    enabled: wasSaved && !saved,
    retry: false,
    networkMode: 'always',
    staleTime: Infinity,
    queryFn: ({ signal }) => foodService.overview(auth.getAccessCredential?.() ?? '', zone, signal),
  });
  const before = known.data?.settings;
  useEffect(() => {
    if (!before) return;
    setSaved(before);
    if (touched.current) return;
    setTexts({
      calories: String(before.calorie_goal),
      protein: String(before.protein_goal_grams),
      fiber: String(before.fiber_goal_grams),
    });
    setAvoided(before.avoided);
  }, [before]);
  return {
    texts,
    problems,
    avoided,
    saved,
    change: (key: GoalKey, text: string) => {
      touched.current = true;
      setTexts((old) => ({ ...old, [key]: text }));
      setProblems((old) => ({ ...old, [key]: undefined }));
    },
    avoid: (next: Avoided[]) => {
      touched.current = true;
      setAvoided(next);
    },
    /** False: something has to be corrected first. */
    check: () => {
      const found: Partial<Record<GoalKey, string>> = {};
      for (const key of goalKeys) {
        const problem = goalProblem(key, texts[key]);
        if (problem) found[key] = problem;
      }
      setProblems(found);
      return !Object.keys(found).length;
    },
    save: async () => {
      const credential = auth.getAccessCredential?.();
      if (!credential) throw new ApiError('cancelled', 'Onboarding access changed.');
      try {
        setSaved(
          await foodService.saveSettings(credential, {
            calorie_goal: readGoal(texts.calories)!,
            protein_goal_grams: readGoal(texts.protein)!,
            fiber_goal_grams: readGoal(texts.fiber)!,
            are_calories_hidden: saved?.are_calories_hidden ?? false,
            avoided: [...avoided],
            favorites: saved?.favorites ?? [],
          }),
        );
      } catch (error) {
        // The server has Food switched off. Nobody should get stuck here because of that.
        if (error instanceof ApiError && error.metadata.code === 'food_not_enabled') return;
        throw error;
      }
    },
  };
}

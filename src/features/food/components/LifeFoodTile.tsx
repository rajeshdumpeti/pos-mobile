import { useRouter } from 'expo-router';
import { LifeTile, LifeTileLoading } from '@/features/app-shell/LifeTiles';
import { useOptionalFood } from '../FoodContext';
import { ofDay } from '../logic/day';
import { portionsOf, totalLabel, totalOf, valueOf } from '../logic/numbers';
import { foodRoutes } from '../routes';
import { Plate } from './Plate';

/** Food inside Life. A problem is said on this one square and never blocks the rest of Life. */
export function LifeFoodTile() {
  const router = useRouter();
  const food = useOptionalFood();
  if (!food || food.off) return null;
  if (food.loading) return <LifeTileLoading title="Food" />;
  const settings = food.overview?.settings;
  const eaten = ofDay(food.entries, food.today);
  const total = (nutrient: 'protein' | 'fiber') => totalLabel(totalOf(portionsOf(eaten), nutrient));
  const line = !food.overview
    ? food.offline || food.failure?.kind === 'offline'
      ? 'No signal. You can still add food.'
      : 'Could not load. Tap to try again.'
    : !settings
      ? 'Set your goals to start'
      : eaten.length
        ? `Protein ${total('protein')} of ${settings.protein_goal_grams} g\nFiber ${total('fiber')} of ${settings.fiber_goal_grams} g`
        : 'Nothing logged today yet';
  return (
    <LifeTile
      icon="meal"
      tone="success"
      title="Food"
      line={line}
      picture={
        settings ? (
          <Plate
            size={48}
            goal={settings.protein_goal_grams}
            slices={eaten.map((entry) => ({
              id: entry.id,
              picture: entry.portion.picture,
              value: valueOf(entry.portion, 'protein') ?? 0,
            }))}
          />
        ) : undefined
      }
      onPress={() => router.navigate(foodRoutes.home)}
    />
  );
}

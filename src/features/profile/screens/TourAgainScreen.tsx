import { TourScreen } from '@/features/onboarding/TourScreen';
import { routes, useSafeNavigation } from '@/navigation';
import { useProfile } from '../data/useProfile';

/** Opened from Help. */
export function TourAgainScreen() {
  const { backOrReplace } = useSafeNavigation();
  const { profile } = useProfile();
  const unit = profile?.weight_unit;
  return (
    <TourScreen
      unit={unit ? (unit === 'lb' ? 'imperial' : 'metric') : undefined}
      onClose={() => backOrReplace(routes.app.index)}
    />
  );
}

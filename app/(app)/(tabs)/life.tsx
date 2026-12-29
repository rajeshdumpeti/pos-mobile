import { isFocusBuildEnabled, isProgramsBuildEnabled, isWorkoutBuildEnabled } from '@/config/env';
import { LifeScreen } from '@/features/app-shell/LifeTiles';
import { ComingSoonScreen } from '@/features/app-shell/ShellScreens';
import { LifeFocusTile } from '@/features/focus/components/LifeFocusTile';
import { LifeProgramsTile } from '@/features/programs/components/ProgramCards';
import { LifeWorkoutTile } from '@/features/workout/components/LifeWorkoutTile';

export default function Life() {
  const workout = isWorkoutBuildEnabled();
  if (!workout && !isFocusBuildEnabled() && !isProgramsBuildEnabled())
    return (
      <ComingSoonScreen
        title="Life"
        icon="grid"
        body="Your life areas will live here: nutrition, workout, money, health and focus."
      />
    );
  return (
    <LifeScreen>
      {workout ? <LifeWorkoutTile /> : null}
      <LifeFocusTile />
      <LifeProgramsTile />
    </LifeScreen>
  );
}

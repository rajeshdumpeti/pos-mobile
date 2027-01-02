import { useEffect, useRef, useState } from 'react';
import { Banner, DayText, GlassCard, SegmentedControl } from '@/design-system/daylight';
import { isWaterBuildEnabled, isWorkoutBuildEnabled } from '@/config/env';
import { usePlanning } from '@/features/today/PlanningProvider';
import { useSpokenCoach } from '@/features/spoken-coach/useSpokenCoach';
import { HELLO } from '@/features/spoken-coach/words';
import { useWaterPreferences } from '@/features/water/data/preferences';
import { RowCard, SectionTitle } from '@/features/workout/components/parts';
import { defaultWeightUnit, loadLabel } from '@/features/workout/logic/units';
import type { WeightUnit } from '@/features/workout/types';
import { LookPicker } from '../components/LookPicker';
import { readProblem } from '../logic/problem';
import { CHANGE_LATER, OfflineBanner, Page, SwitchLine, useSay } from '../components/Page';
import { useProfile, useProfileActions } from '../data/useProfile';

/** A round number in both, so it reads as a weight at the gym. */
const example = { kg: 40_000, lb: 43_091 } as const;

/** How the app looks and counts. */
export function AppSettingsScreen() {
  const { say, toast } = useSay();
  return (
    <Page title="App settings" toast={toast} testID="profile-app">
      <SectionTitle title="Look" />
      <LookPicker />
      {isWorkoutBuildEnabled() ? <Weight say={say} /> : null}
      <CoachVoice />
      {isWaterBuildEnabled() ? <WaterOnToday say={say} /> : null}
    </Page>
  );
}

function Weight({ say }: { say: (words: string) => void }) {
  const { profile, offline, problem, refresh } = useProfile();
  const { change, mounted } = useProfileActions();
  const [wanted, setWanted] = useState<WeightUnit>();
  const unit = wanted ?? profile?.weight_unit ?? defaultWeightUnit();
  const choose = async (next: WeightUnit) => {
    if (next === unit || wanted) return;
    setWanted(next);
    const wrong = await change({ weight_unit: next });
    if (!mounted()) return;
    setWanted(undefined);
    if (wrong) say(wrong.message);
  };
  return (
    <>
      <SectionTitle title="Weight" />
      {offline ? (
        <OfflineBanner>{CHANGE_LATER}</OfflineBanner>
      ) : problem ? (
        <Banner
          variant="error"
          message={readProblem(problem)}
          actionLabel={problem.kind === 'off' ? undefined : 'Try again'}
          onAction={problem.kind === 'off' ? undefined : refresh}
        />
      ) : null}
      <GlassCard radius={24} style={{ padding: 16, gap: 12 }}>
        <SegmentedControl
          options={[
            { key: 'kg', label: 'Kilograms' },
            { key: 'lb', label: 'Pounds' },
          ]}
          selectedKey={unit}
          disabled={offline || !profile}
          onSelect={(next) => void choose(next)}
        />
        <DayText variant="label" accessibilityLiveRegion="polite">
          {`Example: Bench press, ${loadLabel(example[unit], unit)}`}
        </DayText>
        <DayText variant="support" color="textSecondary">
          Only the way it is shown. Your records stay the same.
        </DayText>
      </GlassCard>
    </>
  );
}

/** Only on a phone that can speak. Switching it on lets the person hear the voice at once. */
function CoachVoice() {
  const { available, ready, on, change, hello } = useSpokenCoach();
  const wanted = useRef(false);
  useEffect(() => {
    if (!on || !wanted.current) return;
    wanted.current = false;
    void hello(HELLO);
  }, [hello, on]);
  if (!available || !ready) return null;
  return (
    <>
      <SectionTitle title="Coach" />
      <RowCard>
        <SwitchLine
          icon="smile"
          tone="accent"
          label="Coach speaks"
          caption="After a workout, focus time and your protein goal. Quiet on silent"
          value={on}
          onChange={(next) => {
            wanted.current = next;
            change(next);
          }}
          last
        />
      </RowCard>
    </>
  );
}

function WaterOnToday({ say }: { say: (words: string) => void }) {
  const { account } = usePlanning();
  const { ready, hidden, change } = useWaterPreferences(account);
  if (!ready) return null;
  return (
    <>
      <SectionTitle title="More" />
      <RowCard>
        <SwitchLine
          icon="drop"
          tone="success"
          label="Water on Today"
          caption="Your eight glasses"
          value={!hidden}
          onChange={(on) => {
            change({ hidden: !on });
            say(on ? 'Water is back on Today' : 'Hidden. Your glasses are kept');
          }}
          last
        />
      </RowCard>
    </>
  );
}

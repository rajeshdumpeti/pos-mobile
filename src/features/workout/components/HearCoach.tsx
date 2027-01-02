import { useState } from 'react';
import { View } from 'react-native';
import { DayText, GlassCard } from '@/design-system/daylight';
import { isProfileBuildEnabled } from '@/config/env';
import type { useSpokenCoach } from '@/features/spoken-coach/useSpokenCoach';
import { Action } from './parts';

/** Asked once, right after a workout. Yes lets the coach say this one at once. */
export function HearCoach({ coach }: { coach: ReturnType<typeof useSpokenCoach> }) {
  const [isAnswered, setIsAnswered] = useState(false);
  // The setting lives in Profile. Without that page nobody could switch it off again.
  const isOpen = coach.available && coach.ready && !coach.asked && isProfileBuildEnabled();
  if (!isOpen && !isAnswered) return null;
  const answer = (on: boolean) => {
    setIsAnswered(true);
    coach.change(on);
  };
  return (
    <GlassCard radius={24} style={{ padding: 16, gap: 12 }}>
      {isOpen ? (
        <>
          <View style={{ gap: 3 }}>
            <DayText variant="label">Want to hear your coach?</DayText>
            <DayText color="textSecondary">
              I can say it out loud after a workout or focus time, and when you reach your protein
              goal. On silent, I stay quiet.
            </DayText>
          </View>
          <Action label="Yes, let me hear it" onPress={() => answer(true)} />
          <Action label="No, thanks" onPress={() => answer(false)} />
        </>
      ) : (
        <DayText color="textSecondary" accessibilityLiveRegion="polite">
          {`${coach.on ? 'I will talk to you from now on.' : 'All right, I stay quiet.'} You can change it in Profile, App settings.`}
        </DayText>
      )}
    </GlassCard>
  );
}

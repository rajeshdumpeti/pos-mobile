import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Banner, CheckRow, DayText, GlassCard, Icon } from '@/design-system/daylight';
import { Appear } from '@/features/workout/components/Appear';
import { Touch } from '@/features/workout/components/Touch';
import type { RegistrationPolicy } from '../integration';
import { Shake, useShake } from './Shake';

/** The two documents of the person who creates an account. Nothing is ticked for them. */
export function useConsent(policy?: RegistrationPolicy) {
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [asked, setAsked] = useState(false);
  const { count, shake } = useShake();
  const given = policy?.mode === 'deferred' || (policy?.mode === 'required' && terms && privacy);
  return {
    /** Says what is missing when something is. */
    check: () => {
      if (given) return true;
      setAsked(true);
      if (policy) shake();
      return false;
    },
    fields: { terms, privacy, setTerms, setPrivacy, count, missing: asked && !given },
  };
}

export function LegalBoundary({
  policy,
  failed = false,
  onRetry,
  consent,
  disabled,
}: {
  policy?: RegistrationPolicy;
  failed?: boolean;
  onRetry?: () => void;
  consent: ReturnType<typeof useConsent>['fields'];
  disabled?: boolean;
}) {
  const [unopened, setUnopened] = useState(false);
  const open = async (url: string) => {
    setUnopened(false);
    try {
      if (!(await Linking.canOpenURL(url))) throw new Error('Unavailable legal URL');
      await Linking.openURL(url);
    } catch {
      setUnopened(true);
    }
  };
  if (!policy)
    return failed ? (
      <Banner
        variant="error"
        alert
        message="New accounts can’t be made right now."
        actionLabel="Try again"
        onAction={onRetry}
      />
    ) : null;
  if (policy.mode !== 'required') return null;
  const documents = [
    ['Terms of Service', policy.termsUrl, consent.terms, consent.setTerms],
    ['Privacy Policy', policy.privacyUrl, consent.privacy, consent.setPrivacy],
  ] as const;
  return (
    <>
      <Appear order={2}>
        <Shake count={consent.count}>
          <GlassCard style={{ paddingVertical: 8, paddingHorizontal: 18 }}>
            {documents.map(([title, url, checked, onChange]) => (
              <View key={title} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <CheckRow
                    label={`I accept the ${title}`}
                    checked={checked}
                    onChange={onChange}
                    disabled={disabled}
                  />
                </View>
                <Touch
                  accessibilityRole="link"
                  accessibilityLabel={title}
                  accessibilityHint={`Opens the ${title}. Reading it does not accept it.`}
                  disabled={disabled}
                  onPress={() => void open(url)}
                  radius={12}
                  style={{ minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' }}
                >
                  <DayText variant="link" color="accentStrong">
                    Read
                  </DayText>
                </Touch>
              </View>
            ))}
            {consent.missing ? (
              <View
                accessible
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                accessibilityLabel="Accept both to go on."
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 10 }}
              >
                <Icon name="alert" size={16} strokeWidth={2} color="danger" />
                <DayText variant="buttonCompact" color="danger">
                  Accept both to go on.
                </DayText>
              </View>
            ) : null}
          </GlassCard>
        </Shake>
      </Appear>
      {unopened ? (
        <Banner variant="error" alert message="This document didn’t open. Please try again." />
      ) : null}
    </>
  );
}

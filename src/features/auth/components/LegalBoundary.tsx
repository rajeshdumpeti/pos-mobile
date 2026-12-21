import { Linking, View } from 'react-native';
import { CheckRow, DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { AuthAction } from './AuthAction';

export function LegalBoundary({
  termsUrl,
  privacyUrl,
  termsAccepted,
  privacyAccepted,
  onTermsAccepted,
  onPrivacyAccepted,
  onLinkFailure,
  disabled,
}: {
  termsUrl: string;
  privacyUrl: string;
  termsAccepted: boolean;
  privacyAccepted: boolean;
  onTermsAccepted: (value: boolean) => void;
  onPrivacyAccepted: (value: boolean) => void;
  onLinkFailure: () => void;
  disabled?: boolean;
}) {
  const { daylight } = useTheme();
  const open = async (url: string) => {
    try {
      if (!(await Linking.canOpenURL(url))) throw new Error('Unavailable legal URL');
      await Linking.openURL(url);
    } catch {
      onLinkFailure();
    }
  };
  return (
    <View
      style={{
        gap: 4,
        padding: 16,
        borderRadius: daylight.radii.card,
        borderWidth: 1,
        borderColor: daylight.colors.border,
        backgroundColor: daylight.colors.surface,
      }}
    >
      <DayText variant="label">Review and accept</DayText>
      <DayText variant="caption" color="textSecondary">
        Review both documents. Opening a document does not accept it.
      </DayText>
      <AuthAction
        label="Terms of Service"
        variant="text"
        disabled={disabled}
        accessibilityHint="Opens the Terms of Service"
        onPress={() => void open(termsUrl)}
      />
      <CheckRow
        label="I accept the Terms of Service"
        checked={termsAccepted}
        onChange={onTermsAccepted}
        disabled={disabled}
      />
      <AuthAction
        label="Privacy Policy"
        variant="text"
        disabled={disabled}
        accessibilityHint="Opens the Privacy Policy"
        onPress={() => void open(privacyUrl)}
      />
      <CheckRow
        label="I accept the Privacy Policy"
        checked={privacyAccepted}
        onChange={onPrivacyAccepted}
        disabled={disabled}
      />
    </View>
  );
}

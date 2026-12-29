import { View } from 'react-native';
import { DayText } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { AuthAction } from './AuthAction';

/**
 * "Continue with Google". The plain letter holds the place of Google's official mark, which has to
 * be downloaded from Google and added before the App Store release (docs/google-sign-in.md).
 */
export function GoogleAction({
  onPress,
  loading,
  disabled,
  label = 'Continue with Google',
}: {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  const { colors } = useTheme().daylight;
  return (
    <AuthAction
      variant="secondary"
      label={label}
      loading={loading}
      loadingLabel="Opening Google"
      disabled={disabled}
      onPress={onPress}
      leading={
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            borderWidth: 2,
            borderColor: colors.textPrimary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <DayText variant="tab" maxFontSizeMultiplier={1}>
            G
          </DayText>
        </View>
      }
    />
  );
}

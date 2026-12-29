import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { DayText, GlassCard } from '@/design-system/daylight';
import { getDaylightTokens } from '@/design-system/daylight/tokens';
import { useTheme, useThemePreference, type ThemePreference } from '@/design-system/theme';
import { Touch } from '@/features/workout/components/Touch';

const looks: readonly { key: ThemePreference; label: string }[] = [
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
  { key: 'system', label: 'Automatic' },
];
export const lookLabel = (preference: ThemePreference) =>
  looks.find(({ key }) => key === preference)?.label ?? '';

function Phone({ mode }: { mode: 'light' | 'dark' }) {
  const { colors, layered } = getDaylightTokens(mode);
  return (
    <>
      <Path d="M0 0h62v104H0z" fill={layered.pageBase} />
      <Rect x={8} y={12} width={46} height={26} rx={7} fill={colors.coach} />
      <Rect x={14} y={27} width={16} height={5} rx={2.5} fill={colors.accent} />
      {[46, 62, 78].map((y) => (
        <G key={y}>
          <Rect x={8} y={y} width={46} height={12} rx={5} fill={colors.surface} />
          <Rect x={13} y={y + 4} width={22} height={4} rx={2} fill={colors.circleRing} />
        </G>
      ))}
    </>
  );
}

/** Light, dark or like the phone, as three small phones. */
export function LookPicker() {
  const { colors } = useTheme().daylight;
  const { preference, setPreference } = useThemePreference();
  return (
    <GlassCard radius={24} style={{ padding: 10 }}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Look"
        style={{ flexDirection: 'row', gap: 6 }}
      >
        {looks.map(({ key, label }) => {
          const chosen = key === preference;
          return (
            <Touch
              key={key}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: chosen }}
              onPress={() => void setPreference(key)}
              radius={18}
              outerStyle={{ flex: 1 }}
              style={{
                alignItems: 'center',
                gap: 9,
                paddingTop: 12,
                paddingBottom: 10,
                paddingHorizontal: 2,
                borderWidth: 2,
                borderColor: chosen ? colors.accent : 'transparent',
              }}
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{
                  borderRadius: 13,
                  overflow: 'hidden',
                  borderWidth: 1,
                  borderColor: colors.fieldBorder,
                }}
              >
                <Svg width={62} height={104} viewBox="0 0 62 104">
                  <Phone mode={key === 'dark' ? 'dark' : 'light'} />
                  {key === 'system' ? (
                    <>
                      <Defs>
                        <ClipPath id="look-half">
                          <Path d="M62 0v104H0z" />
                        </ClipPath>
                      </Defs>
                      <G clipPath="url(#look-half)">
                        <Phone mode="dark" />
                      </G>
                    </>
                  ) : null}
                </Svg>
              </View>
              <DayText
                variant={chosen ? 'label' : 'support'}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.5}
              >
                {label}
              </DayText>
            </Touch>
          );
        })}
      </View>
    </GlassCard>
  );
}

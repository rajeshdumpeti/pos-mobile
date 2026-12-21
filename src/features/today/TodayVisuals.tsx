import { forwardRef } from 'react';
import { View, type ViewProps } from 'react-native';
import { Card, Button, type ButtonProps } from '@/design-system';
import { useTheme } from '@/design-system/theme';
export function PlanningCard({
  tier = 'primary',
  style,
  ...props
}: ViewProps & { tier?: 'intelligence' | 'primary' | 'support' }) {
  const t = useTheme();
  return (
    <Card
      {...props}
      variant={tier === 'intelligence' ? 'elevated' : 'standard'}
      style={[
        {
          borderWidth: 0,
          borderRadius: t.radii.large,
          padding: tier === 'intelligence' ? t.spacing.lg : t.spacing.md,
          backgroundColor:
            tier === 'intelligence'
              ? t.colors.accentSoft
              : tier === 'support'
                ? t.colors.backgroundSecondary
                : t.colors.surfacePrimary,
          gap: t.spacing.md,
        },
        t.isDark
          ? { shadowOpacity: 0 }
          : tier === 'support'
            ? { shadowOpacity: 0, elevation: 0 }
            : {
                shadowOpacity: tier === 'intelligence' ? 0.07 : 0.04,
                shadowRadius: tier === 'intelligence' ? 16 : 12,
                shadowOffset: { width: 0, height: 2 },
              },
        style,
      ]}
    />
  );
}
export const PlanningButton = forwardRef<View, ButtonProps>(function PlanningButton(
  { style, ...props },
  ref,
) {
  return <Button {...props} ref={ref} radius="medium" style={style} />;
});

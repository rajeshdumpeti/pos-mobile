import { useState, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banner,
  DayPressable,
  DayText,
  FloatingTabBar,
  GlassCard,
  Icon,
  InfoTip,
  RoundButton,
  floatingChromeLayout,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useShellDestination } from '@/features/app-shell/useShellDestination';
import { NativePicker } from '@/features/today/NativePicker';
import { pickerDate, wallClock, wallTimeCandidates } from '@/features/today/presentation';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { routes } from '@/navigation';
import type { ProgramsFailure } from '../data/failure';
import { clockLabel } from '../logic/format';

/** Back, the title, one line under it, and one optional control at the right. */
export function PageHeader({
  title,
  subtitle,
  onBack,
  trailing,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  trailing?: ReactNode;
}) {
  const { daylight } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <RoundButton icon="back" accessibilityLabel={`Back from ${title}`} onPress={onBack} />
      <View style={{ flex: 1, gap: 2 }}>
        <DayText
          variant="title"
          accessibilityRole="header"
          style={{ fontSize: 23, lineHeight: 28 }}
        >
          {title}
        </DayText>
        {subtitle ? (
          <DayText
            variant="support"
            color="textSecondary"
            style={{ fontFamily: daylight.type.link.fontFamily }}
          >
            {subtitle}
          </DayText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

export function SectionTitle({
  title,
  line,
  info,
  trailing,
}: {
  title: string;
  line?: string;
  /** A tooltip beside the title. */
  info?: string;
  trailing?: ReactNode;
}) {
  const { daylight } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 12,
        marginTop: 6,
        paddingHorizontal: 4,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <DayText
            variant="heading"
            accessibilityRole="header"
            style={{ flexShrink: 1, fontFamily: daylight.type.title.fontFamily }}
          >
            {title}
          </DayText>
          {info ? <InfoTip about={title} text={info} /> : null}
        </View>
        {line ? (
          <DayText color="textSecondary" style={{ fontSize: 14, lineHeight: 19 }}>
            {line}
          </DayText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

/** The card forms sit on. */
export function FormCard({ children }: { children: ReactNode }) {
  return (
    <GlassCard radius={24} style={{ paddingHorizontal: 16 }}>
      {children}
    </GlassCard>
  );
}

export function FormRow({
  label,
  caption,
  info,
  children,
  last = false,
}: {
  label: string;
  caption?: string;
  /** A tooltip beside the label. */
  info?: string;
  children: ReactNode;
  last?: boolean;
}) {
  const { daylight } = useTheme();
  return (
    <View
      style={{
        minHeight: 58,
        paddingVertical: 7,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: daylight.layered.divider,
      }}
    >
      <View style={{ flexShrink: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <DayText variant="label" style={{ flexShrink: 1, fontSize: 16, lineHeight: 21 }}>
            {label}
          </DayText>
          {info ? <InfoTip about={label} text={info} /> : null}
        </View>
        {caption ? (
          <DayText variant="support" color="textSecondary">
            {caption}
          </DayText>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** The grey pill at the right of a form row. */
export function ValueButton({
  value,
  accessibilityLabel,
  onPress,
  icon = 'chev',
}: {
  value: string;
  accessibilityLabel: string;
  onPress: () => void;
  icon?: DaylightIconName;
}) {
  const { daylight } = useTheme();
  return (
    <DayPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: value }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 16,
        borderRadius: 22,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: daylight.colors.surfaceMuted,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <DayText variant="label">{value}</DayText>
      <Icon name={icon} size={14} strokeWidth={2.4} color="textSecondary" />
    </DayPressable>
  );
}

export function Stepper({
  label,
  value,
  text,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  text?: string;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const { daylight } = useTheme();
  const button = (name: string, sign: string, next: number) => {
    const disabled = next < min || next > max;
    return (
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel={`${name} ${label.toLowerCase()}`}
        accessibilityValue={{ text: text ?? String(value) }}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onChange(next)}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: daylight.colors.surfaceMuted,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        })}
      >
        <DayText variant="button" maxFontSizeMultiplier={1.4} style={{ fontSize: 20 }}>
          {sign}
        </DayText>
      </DayPressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {button('Decrease', '−', value - 1)}
      <DayText variant="button" style={{ minWidth: 34, textAlign: 'center' }}>
        {text ?? value}
      </DayText>
      {button('Increase', '+', value + 1)}
    </View>
  );
}

/** A time of day as "HH:MM", chosen with the phone's own picker. */
export function TimeButton({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (clock: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const zone = resolveTimeZone() ?? 'UTC';
  const today = localDate(new Date(), zone);
  const instant = wallTimeCandidates(today, value, zone)[0];
  return (
    <>
      <ValueButton
        value={clockLabel(value)}
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <NativePicker
          mode="time"
          zone={zone}
          label={label}
          value={instant ? new Date(instant) : pickerDate(today, zone)}
          onConfirm={(chosen) => onChange(wallClock(chosen, zone))}
          onConfirmWall={(wall) => onChange(wall.clock)}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/** A failed change or read, said once and never as if it were saved. */
export function FailureBanner({
  failure,
  actionLabel,
  onAction,
}: {
  failure?: ProgramsFailure;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return failure ? (
    <Banner
      variant={failure.kind === 'offline' ? 'offline' : 'error'}
      alert
      message={failure.message}
      detail={failure.requestId ? `Support ID: ${failure.requestId}` : undefined}
      actionLabel={actionLabel}
      onAction={onAction}
    />
  ) : null;
}

export function PrivateLine({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 9, paddingHorizontal: 4 }}>
      <Icon name="lock" size={17} color="textSecondary" />
      <DayText variant="support" color="textSecondary" style={{ flex: 1 }}>
        {text}
      </DayText>
    </View>
  );
}

const tabs = [
  { key: 'index', label: 'Today', icon: 'sunrise' },
  { key: 'plan', label: 'Plan', icon: 'cal' },
  { key: 'life', label: 'Life', icon: 'grid' },
  { key: 'review', label: 'Review', icon: 'bars' },
] as const;

/** The same bar as the tabs, with Life lit, because Programs lives inside Life. */
export function ProgramsTabBar() {
  const insets = useSafeAreaInsets();
  const open = useShellDestination();
  const { colors } = useTheme().daylight;
  return (
    <FloatingTabBar
      tabs={tabs}
      selectedKey="life"
      bottom={floatingChromeLayout(insets.bottom).tabBarBottom}
      onSelect={(key) => open(routes.app[key as (typeof tabs)[number]['key']])}
      center={
        <DayPressable
          accessibilityRole="button"
          accessibilityLabel="Open Quick Log"
          onPress={() => open(routes.app.quickLog)}
          style={({ pressed }) => ({
            width: 52,
            height: 52,
            borderRadius: 26,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.ink,
            opacity: pressed ? 0.86 : 1,
          })}
        >
          <Icon name="plus" size={24} color="onInk" />
        </DayPressable>
      }
    />
  );
}

/** One bottom button that stays in view while a form scrolls. */
export function BottomBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { daylight } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <View
      style={{
        width,
        paddingTop: 14,
        paddingHorizontal: daylight.spacing.screen,
        paddingBottom: Math.max(insets.bottom, 16),
        gap: 8,
        borderTopWidth: 1,
        borderTopColor: daylight.colors.border,
        backgroundColor: daylight.colors.background,
      }}
    >
      {children}
    </View>
  );
}

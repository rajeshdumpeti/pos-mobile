import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banner,
  DayText,
  GlassCard,
  Icon,
  RoundButton,
  type DaylightColorToken,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import type { WorkoutFailure } from '../data/failure';
import type { Area } from '../types';
import { BodyPicture } from './BodyPicture';
import { Touch } from './Touch';

/** Back, the title, one line under it, and one optional control at the right. */
export function PageHeader({
  title,
  line,
  onBack,
  trailing,
}: {
  title: string;
  line?: string;
  onBack?: () => void;
  trailing?: ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
      {onBack ? (
        <RoundButton icon="back" accessibilityLabel={`Back from ${title}`} onPress={onBack} />
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <DayText
          variant="title"
          accessibilityRole="header"
          style={{ fontSize: 23, lineHeight: 28 }}
        >
          {title}
        </DayText>
        {line ? (
          <DayText variant="support" color="textSecondary">
            {line}
          </DayText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

export function SectionTitle({ title, line }: { title: string; line?: string }) {
  const { daylight } = useTheme();
  return (
    <View style={{ marginTop: 6, paddingHorizontal: 4, gap: 2 }}>
      <DayText
        variant="heading"
        accessibilityRole="header"
        style={{ fontFamily: daylight.type.title.fontFamily }}
      >
        {title}
      </DayText>
      {line ? (
        <DayText variant="support" color="textSecondary">
          {line}
        </DayText>
      ) : null}
    </View>
  );
}

const tiles = {
  accent: ['accentSoft', 'accentStrong'],
  success: ['successSoft', 'success'],
  quiet: ['surfaceMuted', 'textSecondary'],
  dusk: ['duskSoft', 'dusk'],
  danger: ['dangerSoft', 'danger'],
} satisfies Record<string, [DaylightColorToken, DaylightColorToken]>;
export type Tone = keyof typeof tiles;

/** The tinted tile in front of a row. Decorative: the row always says what it is. */
export function Tile({
  icon,
  tone = 'accent',
  large = false,
}: {
  icon: DaylightIconName;
  tone?: Tone;
  /** On a card of its own. */
  large?: boolean;
}) {
  const { daylight } = useTheme();
  const [fill, stroke] = tiles[tone];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: large ? 48 : 38,
        height: large ? 48 : 38,
        borderRadius: large ? 16 : 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: daylight.colors[fill],
      }}
    >
      <Icon name={icon} size={large ? 25 : 20} color={stroke} />
    </View>
  );
}

export type RowProps = {
  title: string;
  line?: string;
  icon?: DaylightIconName;
  tone?: Tone;
  /** In place of an icon: the part of the body, or of a whole workout every part. */
  areas?: readonly Area[];
  /** Bold text at the right, and a small line under it. */
  value?: string;
  valueLine?: string;
  /** It goes up: the small line at the right is green. The words say it too. */
  valueUp?: boolean;
  /** What a screen reader says when it differs from the words on the row. */
  spoken?: string;
  trailing?: 'chevron' | 'none' | ReactNode;
  role?: 'button' | 'radio' | 'checkbox';
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  last?: boolean;
};

export function Row({
  title,
  line,
  icon,
  tone,
  areas,
  value,
  valueLine,
  valueUp = false,
  spoken,
  trailing = 'chevron',
  role = 'button',
  selected,
  disabled,
  onPress,
  last = false,
}: RowProps) {
  const { daylight } = useTheme();
  const label = spoken ?? [title, line, value, valueLine].filter(Boolean).join(', ');
  const box = {
    minHeight: 62,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  } as const;
  const body = (
    <>
      {areas ? <BodyPicture areas={areas} /> : icon ? <Tile icon={icon} tone={tone} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <DayText variant="label" style={{ fontSize: 16, lineHeight: 21 }}>
          {title}
        </DayText>
        {line ? (
          <DayText variant="support" color="textSecondary">
            {line}
          </DayText>
        ) : null}
      </View>
      {value ? (
        <View style={{ alignItems: 'flex-end', gap: 1, maxWidth: '45%' }}>
          <DayText variant="label" style={{ textAlign: 'right' }}>
            {value}
          </DayText>
          {valueLine ? (
            <DayText
              variant="support"
              color={valueUp ? 'success' : 'textSecondary'}
              style={{ textAlign: 'right' }}
            >
              {valueLine}
            </DayText>
          ) : null}
        </View>
      ) : null}
      {trailing === 'chevron' && onPress ? (
        <Icon name="chev" size={16} strokeWidth={2.2} color="textSecondary" />
      ) : trailing === 'none' || trailing === 'chevron' ? null : (
        trailing
      )}
    </>
  );
  return (
    <View>
      {onPress ? (
        <Touch
          accessibilityRole={role}
          accessibilityLabel={label}
          accessibilityState={role === 'button' ? undefined : { checked: Boolean(selected) }}
          disabled={disabled}
          onPress={onPress}
          radius={20}
          style={{ ...box, opacity: disabled ? 0.55 : 1 }}
        >
          {body}
        </Touch>
      ) : (
        <View accessible accessibilityLabel={label} style={box}>
          {body}
        </View>
      )}
      {last ? null : (
        <View
          style={{ height: 1, marginHorizontal: 16, backgroundColor: daylight.layered.divider }}
        />
      )}
    </View>
  );
}

/** One glass card that holds rows. */
export function RowCard({ children, group }: { children: ReactNode; group?: string }) {
  return (
    <GlassCard radius={24} style={{ paddingVertical: 4 }}>
      <View
        accessibilityRole={group ? 'radiogroup' : undefined}
        accessibilityLabel={group || undefined}
      >
        {children}
      </View>
    </GlassCard>
  );
}

export type ActionProps = {
  label: string;
  /** What a screen reader says when it differs from the words. */
  spoken?: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'danger' | 'dashed';
  icon?: DaylightIconName;
  busy?: boolean;
  disabled?: boolean;
};

/** The full-width button of this feature: every tap is seen. */
export function Action({
  label,
  spoken,
  onPress,
  kind = 'plain',
  icon,
  busy = false,
  disabled = false,
}: ActionProps) {
  const { colors } = useTheme().daylight;
  const text = (
    {
      primary: 'onAccent',
      plain: 'textPrimary',
      danger: 'danger',
      dashed: 'textSecondary',
    } as const
  )[kind];
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      accessibilityState={{ busy }}
      disabled={disabled || busy}
      onPress={onPress}
      radius={27}
      glow={kind === 'primary' ? 'light' : 'dark'}
      style={{
        minHeight: 54,
        paddingVertical: 10,
        paddingHorizontal: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        borderWidth: kind === 'dashed' ? 1.5 : 1,
        borderStyle: kind === 'dashed' ? 'dashed' : 'solid',
        borderColor:
          kind === 'primary'
            ? colors.accent
            : kind === 'dashed'
              ? colors.fieldBorder
              : colors.border,
        backgroundColor:
          kind === 'primary' ? colors.accent : kind === 'dashed' ? 'transparent' : colors.surface,
        opacity: disabled ? 0.45 : busy ? 0.75 : 1,
      }}
    >
      {icon ? <Icon name={icon} size={18} strokeWidth={2.2} color={text} /> : null}
      <DayText variant="button" color={text} style={{ flexShrink: 1, textAlign: 'center' }}>
        {busy ? 'One moment' : label}
      </DayText>
    </Touch>
  );
}

/** The main button, always in view while the page scrolls. */
export function BottomBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { daylight } = useTheme();
  return (
    <View
      style={{
        paddingTop: 12,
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

/** A failed change or read, said once and never as if it were saved. */
export function FailureBanner({
  failure,
  actionLabel,
  onAction,
}: {
  failure?: WorkoutFailure;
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

import { useRef } from 'react';
import { View } from 'react-native';
import { useReturnFocus } from './useReturnFocus';
import {
  Banner,
  Button,
  DayPressable,
  DayText,
  Icon,
  Skeleton,
  SkeletonGroup,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { SecondaryScreen } from '@/features/app-shell/ShellScreens';
import { usePlanAction } from './usePlanAction';
import { useVoiceEntryAction } from '@/features/voice/VoiceEntryButton';
import { voiceCopy } from '@/features/voice/copy';
import { useToday } from './useToday';
import { FailureNotice } from './PlanItemPage';
import { mapPlanningFailure } from './failure';

const later = ['Water', 'Mood', 'Workout', 'Spend'] as const;

function Tile({
  label,
  accessibilityLabel,
  icon,
  tone,
  onPress,
  tileRef,
}: {
  label: string;
  accessibilityLabel: string;
  icon: DaylightIconName;
  tone: 'accent' | 'ink';
  onPress: () => void;
  tileRef?: React.Ref<View>;
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  return (
    <DayPressable
      ref={tileRef}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 120,
        justifyContent: 'space-between',
        padding: 18,
        borderRadius: 26,
        backgroundColor: tone === 'accent' ? colors.accent : colors.ink,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name={icon} size={26} color={tone === 'accent' ? 'onAccent' : 'onInk'} />
      <DayText variant="heading" color={tone === 'accent' ? 'onAccent' : 'onInk'}>
        {label}
      </DayText>
    </DayPressable>
  );
}

/** A "coming later" pill: muted, dashed, with no press feedback. Spoken as "Water, coming later". */
function ComingLater({ label }: { label: string }) {
  const { daylight } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}, coming later`}
      style={{
        minHeight: 40,
        justifyContent: 'center',
        paddingHorizontal: 16,
        borderRadius: 999,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: daylight.colors.border,
        opacity: 0.75,
      }}
    >
      <DayText variant="label" color="textTertiary">
        {label}
      </DayText>
    </View>
  );
}

export function QuickActionsScreen() {
  const open = usePlanAction(undefined, 'quick_log'),
    voice = useVoiceEntryAction('quick_log'),
    { query, refresh, connectivity, timezone } = useToday(),
    origin = useRef<View>(null),
    markOrigin = useReturnFocus();
  const canCreate = query.data?.capabilities.actions.includes('plan_item.create');
  return (
    <SecondaryScreen
      title="Quick Log"
      body="Plan your day with supported actions."
      closeIcon="close"
    >
      {connectivity === 'offline' && (
        <Banner
          variant="offline"
          alert
          message="You’re offline. No action will send automatically."
        />
      )}
      {!timezone && (
        <Banner
          variant="notice"
          alert
          message="A valid device timezone is needed to load supported actions."
        />
      )}
      {query.isPending && timezone && connectivity !== 'offline' && (
        <SkeletonGroup accessibilityLabel="Loading supported actions">
          <Skeleton height={120} radius="coach" />
        </SkeletonGroup>
      )}
      {query.error && (
        <>
          <FailureNotice failure={mapPlanningFailure(query.error)} />
          <Button
            label="Reload supported actions"
            variant="secondary"
            onPress={() => void refresh()}
          />
        </>
      )}
      {canCreate && (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {voice.available ? (
              <Tile
                label="Say it"
                accessibilityLabel={voiceCopy.micLabel}
                icon="mic"
                tone="accent"
                onPress={voice.open}
              />
            ) : null}
            <Tile
              tileRef={origin}
              label="Type it"
              accessibilityLabel="Create a plan item"
              icon="edit"
              tone="ink"
              onPress={() => {
                markOrigin(origin);
                open('plan_item.create');
              }}
            />
          </View>
          <DayText color="textSecondary">
            Open a plan item from Today to view, edit or complete it.
          </DayText>
          <DayText variant="overline" color="textTertiary" accessibilityRole="header">
            COMING LATER
          </DayText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {later.map((label) => (
              <ComingLater key={label} label={label} />
            ))}
          </View>
        </>
      )}
      {query.data && !canCreate && (
        <DayText color="textSecondary">No supported quick actions are available.</DayText>
      )}
    </SecondaryScreen>
  );
}

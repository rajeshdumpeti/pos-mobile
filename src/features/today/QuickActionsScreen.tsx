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
import { isFoodBuildEnabled, isWaterBuildEnabled } from '@/config/env';
import { FoodLogTile } from '@/features/food/components/FoodLogTile';
import { FocusCard } from '@/features/focus/components/FocusRows';
import { WaterLogTile } from '@/features/water/components/WaterLogTile';

const logTiles = [
  { label: 'Water', icon: 'drop', tint: 'accentSoft' },
  { label: 'Nutrition', icon: 'meal', tint: 'successSoft' },
  { label: 'Workout', icon: 'dumbbell', tint: 'accentSoft' },
  { label: 'Spending', icon: 'card', tint: 'surfaceMuted' },
  { label: 'Weight', icon: 'scale', tint: 'accentSoft' },
  { label: 'Mood', icon: 'smile', tint: 'accentSoft' },
] as const satisfies readonly {
  label: string;
  icon: DaylightIconName;
  tint: 'accentSoft' | 'successSoft' | 'surfaceMuted';
}[];

function Tile({
  label,
  caption,
  accessibilityLabel,
  icon,
  tone,
  onPress,
  tileRef,
}: {
  label: string;
  caption: string;
  accessibilityLabel: string;
  icon: DaylightIconName;
  tone: 'accent' | 'ink';
  onPress: () => void;
  tileRef?: React.Ref<View>;
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const ink = tone === 'accent' ? 'onAccent' : 'onInk';
  return (
    <DayPressable
      ref={tileRef}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 148,
        justifyContent: 'space-between',
        padding: 18,
        borderRadius: 26,
        backgroundColor: tone === 'accent' ? colors.accent : colors.ink,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name={icon} size={26} color={ink} />
      <View style={{ gap: 2 }}>
        <DayText variant="heading" color={ink}>
          {label}
        </DayText>
        <DayText variant="support" color={ink}>
          {caption}
        </DayText>
      </View>
    </DayPressable>
  );
}

/** A log tile that is not built yet: readable, clearly inactive, no press feedback. */
function LogTile({
  label,
  icon,
  tint,
}: {
  label: string;
  icon: DaylightIconName;
  tint: 'accentSoft' | 'successSoft' | 'surfaceMuted';
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  return (
    <View
      accessible
      accessibilityLabel={`${label}, coming soon`}
      testID={`log-tile-${label.toLowerCase()}`}
      style={{
        width: '31.5%',
        flexGrow: 1,
        minHeight: 92,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 6,
        borderRadius: 22,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors[tint],
        }}
      >
        <Icon name={icon} size={22} color="textSecondary" />
      </View>
      <DayText variant="label" color="textSecondary" style={{ textAlign: 'center' }}>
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
    <SecondaryScreen title="Quick Log" closeIcon="close">
      <DayText variant="title" accessibilityRole="header" style={{ fontSize: 26, lineHeight: 32 }}>
        What’s on your mind?
      </DayText>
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
                caption="“Call mom at 6”"
                accessibilityLabel={voiceCopy.micLabel}
                icon="mic"
                tone="accent"
                onPress={voice.open}
              />
            ) : null}
            <Tile
              tileRef={origin}
              label="Type it"
              caption="Add to your plan"
              accessibilityLabel="Create a plan item"
              icon="type"
              tone="ink"
              onPress={() => {
                markOrigin(origin);
                open('plan_item.create');
              }}
            />
          </View>
          <FocusCard />
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              justifyContent: 'space-between',
            }}
          >
            <DayText variant="heading" accessibilityRole="header" style={{ fontSize: 17 }}>
              Log something
            </DayText>
            <DayText variant="caption" color="textSecondary">
              {isWaterBuildEnabled() || isFoodBuildEnabled() ? 'More coming soon' : 'Coming soon'}
            </DayText>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {logTiles.map((tile) =>
              tile.label === 'Water' ? (
                <WaterLogTile key={tile.label} soon={<LogTile {...tile} />} />
              ) : tile.label === 'Nutrition' ? (
                <FoodLogTile key={tile.label} soon={<LogTile {...tile} />} />
              ) : (
                <LogTile key={tile.label} {...tile} />
              ),
            )}
          </View>
          <DayText color="textSecondary">Nothing is saved until you confirm it.</DayText>
        </>
      )}
      {query.data && !canCreate && (
        <DayText color="textSecondary">No supported quick actions are available.</DayText>
      )}
    </SecondaryScreen>
  );
}

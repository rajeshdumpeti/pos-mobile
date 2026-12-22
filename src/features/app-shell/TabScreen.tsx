import { useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DayScreen,
  FloatingActions,
  floatingChromeLayout,
  type DayScreenProps,
} from '@/design-system/daylight';
import { planningKeys, useOptionalPlanning } from '@/features/today/PlanningProvider';
import { planningQueryPolicy } from '@/features/today/useToday';
import { resolveTimeZone } from '@/features/today/time';
import { usePlanAction } from '@/features/today/usePlanAction';
import { useReturnFocus } from '@/features/today/useReturnFocus';
import { useVoiceEntryAction } from '@/features/voice/VoiceEntryButton';

/**
 * Whether Today's server answer allows creating items, read from what Today has already loaded
 * (this never starts a request). Undefined until Today has loaded.
 */
function useTodayAllowsCreate(): boolean {
  const planning = useOptionalPlanning();
  const zone = resolveTimeZone() ?? 'unresolved';
  const query = useQuery<{ capabilities: { actions: readonly string[] } }>({
    ...planningQueryPolicy,
    queryKey: planningKeys.today(planning?.account ?? 'none', zone),
    enabled: false,
    queryFn: skipToken,
  });
  return Boolean(query.data?.capabilities.actions.includes('plan_item.create'));
}

export type TabScreenProps = Omit<DayScreenProps, 'floatingActions'> & {
  /** Where the buttons were tapped. Decides the date source for the voice sheet. Default "today". */
  entry?: 'today' | 'plan';
  /** The date both buttons add to. Plan passes its selected date; elsewhere it is today. */
  contextDate?: string;
  /** Overrides the server check for the Type button (Plan and Today know their own answer). */
  canAdd?: boolean;
  /** Hide the mic on this screen even when voice is available (Today's empty day). */
  showVoice?: boolean;
  children: ReactNode;
};

/**
 * The page every tab is built on: the Daylight screen plus the floating Voice (mic) and Type
 * ("T") buttons above the bar, with room under the content so the last row scrolls clear of them.
 * The mic opens the voice sheet; T opens New item. A new module screen uses this and gets both.
 */
export function TabScreen(props: TabScreenProps) {
  // Screens that know their own answer pass `canAdd`; the rest read Today's cached answer.
  return props.canAdd === undefined ? <TabWithTodayAnswer {...props} /> : <TabBase {...props} />;
}

function TabWithTodayAnswer(props: TabScreenProps) {
  return <TabBase {...props} canAdd={useTodayAllowsCreate()} />;
}

function TabBase({
  entry = 'today',
  contextDate,
  canAdd,
  showVoice = true,
  overlay,
  children,
  ...screen
}: TabScreenProps) {
  const insets = useSafeAreaInsets(),
    chrome = floatingChromeLayout(insets.bottom),
    voice = useVoiceEntryAction(entry, contextDate),
    open = usePlanAction(
      entry === 'plan' && contextDate ? { origin: 'plan', selectedDate: contextDate } : undefined,
    ),
    addButton = useRef<View>(null),
    mark = useReturnFocus(addButton);
  const mic = showVoice && voice.available,
    add = Boolean(canAdd);
  const buttons = mic || add;
  return (
    <DayScreen
      {...screen}
      floatingActions={buttons}
      overlay={
        <>
          {buttons ? (
            <FloatingActions
              testID="floating-actions"
              bottom={chrome.actionsBottom}
              showVoice={mic}
              showAdd={add}
              onVoice={voice.open}
              addButtonRef={addButton}
              onAdd={() => {
                mark(addButton);
                open('plan_item.create');
              }}
              addLabel="Add plan item"
            />
          ) : null}
          {overlay}
        </>
      }
    >
      {children}
    </DayScreen>
  );
}

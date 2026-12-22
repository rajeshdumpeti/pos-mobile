import { useRef, useState } from 'react';
import { AccessibilityInfo, Modal, View, findNodeHandle } from 'react-native';
import {
  Button,
  CompletionCircle,
  DayPressable,
  DayScreen,
  DayText,
  Icon,
  ListRow,
  ModalGlassField,
  ProgressBar,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useReducedMotion } from './motion';
import type { TodayResource } from './types';

/**
 * The score breakdown sheet. The words, the rule and every number are the same as before; the
 * picture's item titles are not here because the API only returns "Plan item N".
 */
export function ScoreBreakdown({
  visible,
  score,
  onClose,
  onReturnFocus,
}: {
  visible: boolean;
  score: TodayResource['score'];
  onClose: () => void;
  onReturnFocus: () => void;
}) {
  const { daylight } = useTheme(),
    { colors, sizes } = daylight,
    heading = useRef<View>(null),
    { reduced } = useReducedMotion(),
    [showIds, setShowIds] = useState(false);
  const close = () => {
    onClose();
    requestAnimationFrame(onReturnFocus);
  };
  return (
    <Modal
      visible={visible}
      animationType={reduced ? 'fade' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={close}
      onDismiss={onReturnFocus}
      onShow={() => {
        const node = findNodeHandle(heading.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }}
    >
      <ModalGlassField>
        <DayScreen tabBar={false}>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <View
              ref={heading}
              accessible
              accessibilityRole="header"
              accessibilityLabel="Today’s score breakdown"
              style={{ flexShrink: 1 }}
            >
              <DayText variant="cardTitle">Score breakdown</DayText>
            </View>
            <DayPressable
              accessibilityRole="button"
              accessibilityLabel="Close score breakdown"
              onPress={close}
              style={({ pressed }) => ({
                width: sizes.minTouchTarget,
                height: sizes.minTouchTarget,
                borderRadius: sizes.minTouchTarget / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.surfaceMuted,
                opacity: pressed ? 0.86 : 1,
              })}
            >
              <Icon name="close" size={20} />
            </DayPressable>
          </View>
          <DayText variant="body" color="textSecondary">
            Daily plan completion only. Every item has the same weight.
          </DayText>
          <View style={{ gap: 10 }}>
            <DayText variant={score.percentage === null ? 'cardTitle' : 'display'}>
              {score.percentage === null ? 'No score yet' : `${score.percentage}%`}
            </DayText>
            <DayText variant="body">
              {score.numerator} completed / {score.denominator} eligible items
            </DayText>
            <DayText variant="body" color="textSecondary">
              {score.denominator === 0
                ? 'No eligible plan items; a percentage cannot be calculated.'
                : `${score.numerator} ÷ ${score.denominator} × 100, rounded to the nearest whole percent. Halves round up.`}
            </DayText>
            {score.percentage !== null ? (
              <ProgressBar
                value={score.percentage / 100}
                accessibilityLabel="Today’s score"
                valueText={`${score.percentage} percent`}
              />
            ) : null}
          </View>
          <View>
            {score.breakdown.map((entry, index) => (
              <ListRow
                key={entry.item_id}
                title={`Plan item ${index + 1}`}
                subtitle={`${entry.completion_state === 'completed' ? 'Completed' : 'Incomplete'} · ${entry.earned_weight} of ${entry.weight} earned`}
                meta={`Assigned to the current local date.${showIds ? ` Item ID: ${entry.item_id}` : ''}`}
                leading={
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={{ width: 26, height: sizes.minTouchTarget, justifyContent: 'center' }}
                  >
                    <CompletionCircle
                      done={entry.completion_state === 'completed'}
                      accessibilityLabel={`Plan item ${index + 1}`}
                    />
                  </View>
                }
                divider={index < score.breakdown.length - 1}
              />
            ))}
          </View>
          <Button
            label={showIds ? 'Hide item identifiers' : 'Show item identifiers'}
            variant="text"
            expanded={showIds}
            onPress={() => setShowIds((value) => !value)}
          />
        </DayScreen>
      </ModalGlassField>
    </Modal>
  );
}

import { View } from 'react-native';
import {
  Banner,
  BottomSheet,
  Button,
  DayText,
  GlassCard,
  SunArcMark,
  WorkingMark,
  type ButtonProps,
} from '@/design-system/daylight';
import { failureCopy, voiceCopy } from '../copy';
import type { VoiceOffer } from '../VoiceEntryProvider';
import type { VoiceSessionController } from '../session/controller';
import type { VoiceSessionState } from '../session/types';
import { ListeningView } from './ListeningView';
import { ReviewCard, ReviewFooter, ReviewHeader } from './ReviewCard';

export type VoiceSheetActions = {
  openSettings: () => void;
  typeInstead: () => void;
  viewToday: () => void;
};

function Actions({ children }: { children: React.ReactNode }) {
  return <View style={{ gap: 10 }}>{children}</View>;
}

function Choice(props: ButtonProps) {
  return <Button {...props} />;
}

/** One shared sheet for every entry point. Content depends only on the session phase. */
export function VoiceSheet({
  visible,
  state,
  controller,
  offer,
  actions,
}: {
  visible: boolean;
  state: VoiceSessionState;
  controller: VoiceSessionController;
  /** Another module understands these words better. */
  offer?: VoiceOffer;
  actions: VoiceSheetActions;
}) {
  const cancellable = !['saving', 'unknown_outcome'].includes(state.phase);
  const close = () => (cancellable ? controller.cancel() : undefined);
  const reviewing =
    state.phase === 'review' || state.phase === 'clarifying' || state.phase === 'saving';
  return (
    <BottomSheet
      header={reviewing ? <ReviewHeader state={state} onCancel={close} /> : undefined}
      footer={
        reviewing ? (
          <ReviewFooter
            state={state}
            controller={controller}
            onTypeInstead={actions.typeInstead}
            onSayAgain={() => controller.tryAgain()}
          />
        ) : undefined
      }
      visible={visible}
      accessibilityLabel={voiceCopy.sheetLabel}
      glass
      onRequestClose={cancellable ? close : undefined}
    >
      {state.phase === 'consent' && (
        <View style={{ gap: 16 }}>
          <DayText variant="heading" accessibilityRole="header">
            {voiceCopy.consent.heading}
          </DayText>
          <DayText color="textSecondary">{voiceCopy.consent.body}</DayText>
          <Actions>
            <Choice
              label={voiceCopy.consent.continue}
              onPress={() => controller.continueConsent()}
            />
            <Choice label={voiceCopy.consent.notNow} variant="text" onPress={close} />
          </Actions>
        </View>
      )}
      {state.phase === 'requesting_permission' && (
        <View style={{ gap: 16, alignItems: 'center' }}>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Starting the microphone"
          >
            <WorkingMark />
          </View>
          <Choice label={voiceCopy.listening.cancel} variant="text" onPress={close} />
        </View>
      )}
      {state.phase === 'listening' && (
        <ListeningView
          started={state.listeningStartedAt}
          words={state.partial}
          onStop={() => controller.stop()}
          onCancel={close}
        />
      )}
      {state.phase === 'parsing' && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={voiceCopy.parsing}
          style={{ alignItems: 'center', gap: 12, paddingVertical: 16 }}
        >
          <WorkingMark />
          <DayText variant="label" color="textSecondary">
            {voiceCopy.parsing}
          </DayText>
        </View>
      )}
      {offer ? (
        <GlassCard radius={20} style={{ padding: 14, gap: 12 }}>
          <DayText variant="label">{offer.title}</DayText>
          <Button
            label={offer.label}
            variant="secondary"
            leadingIcon="dumbbell"
            onPress={offer.accept}
          />
        </GlassCard>
      ) : null}
      {reviewing && <ReviewCard state={state} controller={controller} />}
      {state.phase === 'unknown_outcome' && (
        <View style={{ gap: 16 }}>
          <View style={{ alignItems: 'center' }}>
            <SunArcMark />
          </View>
          <DayText variant="heading" accessibilityRole="header">
            {voiceCopy.unknownOutcome}
          </DayText>
          <Actions>
            <Choice label={voiceCopy.tryAgain} onPress={() => controller.retryUnknown()} />
            <Choice label={voiceCopy.viewToday} variant="secondary" onPress={actions.viewToday} />
          </Actions>
        </View>
      )}
      {state.phase === 'failed' && state.failure && (
        <View style={{ gap: 16 }}>
          <Banner
            variant={state.failure.kind === 'rejection' ? 'notice' : 'error'}
            alert
            announce={false}
            message={failureCopy(state.failure)}
          />
          <Actions>
            {state.failure.kind === 'permission_denied' ? (
              <>
                <Choice label={voiceCopy.openSettings} onPress={actions.openSettings} />
                <Choice
                  label={voiceCopy.typeInstead}
                  variant="secondary"
                  onPress={actions.typeInstead}
                />
              </>
            ) : state.failure.kind === 'save_conflict' ||
              state.failure.kind === 'save_unavailable' ||
              state.failure.kind === 'no_timezone' ? (
              <>
                <Choice label={voiceCopy.viewToday} onPress={actions.viewToday} />
                <Choice label={voiceCopy.close} variant="secondary" onPress={close} />
              </>
            ) : (
              <>
                <Choice label={voiceCopy.tryAgain} onPress={() => controller.tryAgain()} />
                <Choice
                  label={voiceCopy.typeInstead}
                  variant="secondary"
                  onPress={actions.typeInstead}
                />
              </>
            )}
          </Actions>
        </View>
      )}
    </BottomSheet>
  );
}

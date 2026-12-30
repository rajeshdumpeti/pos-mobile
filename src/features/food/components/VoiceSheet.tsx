import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Linking, View } from 'react-native';
import { BottomSheet, Chip, DayText, TextField, WorkingMark } from '@/design-system/daylight';
import { useVoiceAvailability } from '@/features/voice/availability';
import { voiceCopy } from '@/features/voice/copy';
import { ListeningView } from '@/features/voice/sheet/ListeningView';
import { useVoiceEntry } from '@/features/voice/VoiceEntryProvider';
import { Action } from '@/features/workout/components/parts';
import { amountLabel, portionOf } from '../logic/numbers';
import { understandFood, wordsFor, type SaidMeal } from '../logic/say';
import type { Food, Meal } from '../types';
import { FoodRow } from './FoodRow';
import { SheetTop } from './SheetTop';

export const examples: Record<Meal, readonly string[]> = {
  breakfast: ['Two eggs, toast and coffee', 'Oatmeal with a banana'],
  lunch: ['Turkey sandwich and an apple', '200 grams of chicken with rice'],
  dinner: ['Salmon, sweet potato and broccoli', 'Two slices of pizza and a salad'],
  snack: ['A protein bar and a banana', 'Greek yogurt with strawberries'],
};
type Step = 'listen' | 'type' | 'nothing';

/**
 * Say a whole meal, or write it. The words stay on the phone and are gone when this closes. It only
 * fills the basket: nothing is saved before Add.
 */
export function VoiceSheet({
  foods,
  meal,
  onHeard,
  onSearch,
  onClose,
}: {
  foods: readonly Food[];
  meal: Meal;
  onHeard: (said: SaidMeal) => void;
  /** Looks for the words that were not understood. */
  onSearch: (text: string) => void;
  onClose: () => void;
}) {
  const voice = useVoiceEntry();
  const canListen = useVoiceAvailability().enabled && Boolean(voice);
  const [listener] = useState(() =>
    canListen ? voice?.createListener('Listening. Say what you ate.') : undefined,
  );
  const words = useMemo(() => wordsFor(foods), [foods]);
  const [step, setStep] = useState<Step>(listener ? 'listen' : 'type');
  const [typed, setTyped] = useState('');
  const [heard, setHeard] = useState('');
  const take = (text: string) => {
    const said = understandFood(text, words);
    if (said.foods.length) return onHeard(said);
    setHeard(text);
    setStep('nothing');
  };
  const latest = useRef(take);
  latest.current = take;
  const listen = () => {
    if (!listener) return setStep('type');
    setStep('listen');
    listener.start({
      onHeard: (text) => latest.current(text),
      hints: foods.slice(0, 100).map((food) => food.name),
    });
  };
  const write = () => {
    listener?.cancel();
    setStep('type');
  };
  const close = () => {
    listener?.cancel();
    onClose();
  };
  // Opens the microphone once. Leaving the page closes it again.
  useEffect(() => {
    if (listener) listen();
    return () => listener?.cancel();
  }, []);
  return (
    <BottomSheet
      visible
      glass
      accessibilityLabel="What did you eat?"
      onRequestClose={close}
      header={<SheetTop title="What did you eat?" onClose={close} />}
      footer={
        step === 'type' ? (
          <Action
            kind="primary"
            label="Next"
            disabled={typed.trim().length < 2}
            onPress={() => take(typed.trim())}
          />
        ) : undefined
      }
    >
      {step === 'type' ? (
        <>
          <TextField
            label="Write what you ate"
            formField
            autoGrow={4}
            autoFocus
            value={typed}
            maxLength={300}
            returnKeyType="done"
            onChangeText={setTyped}
          />
          <View style={{ gap: 8, alignItems: 'flex-start' }}>
            <DayText variant="support" color="textSecondary">
              For example
            </DayText>
            {examples[meal].map((one) => (
              <Chip key={one} label={one} onPress={() => setTyped(one)} />
            ))}
          </View>
        </>
      ) : step === 'nothing' ? (
        <>
          <DayText accessibilityRole="alert">
            {heard ? 'I did not find a food in that.' : 'I did not catch that.'}
          </DayText>
          {heard ? (
            <>
              <DayText variant="support" color="textSecondary">{`You said: “${heard}”`}</DayText>
              <Action kind="primary" label="Search for it" onPress={() => onSearch(heard)} />
            </>
          ) : null}
          <Action icon={listener ? 'mic' : undefined} label={voiceCopy.tryAgain} onPress={listen} />
          {listener ? <Action icon="type" label="Type it" onPress={write} /> : null}
        </>
      ) : listener ? (
        <Listening
          listener={listener}
          understand={(text) => understandFood(text, words)}
          onType={write}
          onAgain={listen}
          onClose={close}
        />
      ) : null}
    </BottomSheet>
  );
}

type Listener = NonNullable<
  ReturnType<NonNullable<ReturnType<typeof useVoiceEntry>>['createListener']>
>;
function Listening({
  listener,
  understand,
  onType,
  onAgain,
  onClose,
}: {
  listener: Listener;
  understand: (text: string) => SaidMeal;
  onType: () => void;
  onAgain: () => void;
  onClose: () => void;
}) {
  const { phase, words, started } = useSyncExternalStore(listener.subscribe, listener.getState);
  // Read again only when a new word arrives.
  const until = useMemo(() => (words ? understand(words).foods : []), [words]);
  if (phase === 'consent')
    return (
      <>
        <DayText color="textSecondary">
          Your iPhone turns your words into text on the device. POS never records or keeps your
          audio. Only the food you check and add is saved. The next screen shows Apple’s standard
          notice for speech access.
        </DayText>
        <Action
          kind="primary"
          label={voiceCopy.consent.continue}
          onPress={() => listener.agree()}
        />
        <Action label="Type it" onPress={onType} />
      </>
    );
  if (phase === 'denied' || phase === 'failed')
    return (
      <>
        <DayText accessibilityRole="alert">
          {phase === 'denied'
            ? 'Voice needs microphone and speech access. Turn them on in Settings, or type it.'
            : 'Voice stopped. Try again, or type it.'}
        </DayText>
        {phase === 'denied' ? (
          <Action
            kind="primary"
            label={voiceCopy.openSettings}
            onPress={() => void Linking.openSettings().catch(() => undefined)}
          />
        ) : (
          <Action kind="primary" icon="mic" label={voiceCopy.tryAgain} onPress={onAgain} />
        )}
        <Action icon="type" label="Type it" onPress={onType} />
      </>
    );
  if (phase !== 'listening')
    return (
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Starting the microphone"
        style={{ alignItems: 'center', paddingVertical: 24 }}
      >
        <WorkingMark />
      </View>
    );
  return (
    <ListeningView
      started={started}
      words={words}
      hint="What you ate, and how much"
      onStop={() => listener.stop()}
      onCancel={onClose}
    >
      <View style={{ alignSelf: 'stretch' }}>
        {until.map(({ food, quantityMilli, inGrams }, index) => (
          <FoodRow
            key={`${food.reference}-${index}`}
            first={index === 0}
            picture={food.picture}
            title={food.name}
            lines={[amountLabel(portionOf(food, quantityMilli, inGrams))]}
          />
        ))}
      </View>
    </ListeningView>
  );
}

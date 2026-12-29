import { useState } from 'react';
import { View } from 'react-native';
import { DayText, SwitchRow, TextField } from '@/design-system/daylight';
import { Action } from '@/features/workout/components/parts';
import { LONGEST_MINUTES, minutesLabel } from '../logic/timer';

function Head({ title, text }: { title: string; text: string }) {
  return (
    <View style={{ gap: 5 }}>
      <DayText variant="cardTitle" accessibilityRole="header">
        {title}
      </DayText>
      <DayText color="textSecondary">{text}</DayText>
    </View>
  );
}

/** Any time, typed. */
export function MinutesSheet({
  minutes,
  onSet,
  onClose,
}: {
  minutes: number;
  onSet: (minutes: number) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(String(minutes));
  const [mistake, setMistake] = useState<string>();
  const set = () => {
    const value = /^\d+$/.test(text.trim()) ? Number(text) : 0;
    if (value < 1 || value > LONGEST_MINUTES)
      return setMistake(`Please type a number from 1 to ${LONGEST_MINUTES}.`);
    onSet(value);
  };
  return (
    <>
      <Head title="How many minutes?" text="From 1 minute to 4 hours." />
      <TextField
        label="Minutes"
        formField
        autoFocus
        selectTextOnFocus
        keyboardType="number-pad"
        maxLength={3}
        value={text}
        error={mistake}
        onChangeText={(value) => {
          setText(value);
          setMistake(undefined);
        }}
        onSubmitEditing={set}
      />
      <Action kind="primary" label="Set" onPress={set} />
      <Action label="Cancel" onPress={onClose} />
    </>
  );
}

/** How the phone says that the time is up. */
export function SoundSheet({
  sound,
  vibration,
  onChange,
  onClose,
}: {
  sound: boolean;
  vibration: boolean;
  onChange: (patch: { sound?: boolean; vibration?: boolean }) => void;
  onClose: () => void;
}) {
  return (
    <>
      <Head title="When the time is up" text="Your phone tells you, also when it is locked." />
      <View>
        <SwitchRow
          label="Sound"
          caption="Off: the message comes silently"
          value={sound}
          onChange={(next) => onChange({ sound: next })}
        />
        <SwitchRow
          label="Strong vibration"
          caption="While POS is open"
          value={vibration}
          onChange={(next) => onChange({ vibration: next })}
        />
      </View>
      <DayText variant="support" color="textSecondary">
        On silent, your iPhone plays no sound. A locked phone vibrates the way you chose in its own
        settings.
      </DayText>
      <Action label="Close" onPress={onClose} />
    </>
  );
}

export function StopSheet({
  minutes,
  go,
  stop,
}: {
  minutes: number;
  go: () => void;
  stop: (keep: boolean) => void;
}) {
  return (
    <>
      <Head
        title={minutes ? 'Finished already?' : 'Stop here?'}
        text={
          minutes
            ? `You focused ${minutesLabel(minutes)}. That counts.`
            : 'Less than a minute has passed, so there is nothing to keep.'
        }
      />
      <View style={{ gap: 9 }}>
        <Action kind="primary" label="Go on" onPress={go} />
        {minutes ? (
          <>
            <Action label={`Stop and keep ${minutesLabel(minutes)}`} onPress={() => stop(true)} />
            <Action kind="danger" label="Stop and don’t keep it" onPress={() => stop(false)} />
          </>
        ) : (
          <Action label="Stop" onPress={() => stop(false)} />
        )}
      </View>
    </>
  );
}

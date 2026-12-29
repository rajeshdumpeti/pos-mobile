import { View } from 'react-native';
import { Banner, useConfirm } from '@/design-system/daylight';
import { useTraining } from '../TrainingContext';
import { countOf } from '../logic/words';
import { Action } from './parts';

/** Finished workouts that are only on this phone. Quiet while they just wait for the signal. */
export function Waiting() {
  const { unsent, sending, send, dropUnsent } = useTraining();
  const { ask, dialog } = useConfirm();
  if (unsent.length === 0 || sending) return dialog;
  const refused = unsent.filter((item) => item.refused);
  if (refused.length === 0)
    return (
      <Banner
        variant="offline"
        message={`No signal. ${countOf(unsent.length, 'workout')} ${unsent.length === 1 ? 'is' : 'are'} safe on this phone and ${unsent.length === 1 ? 'goes' : 'go'} out later.`}
      />
    );
  return (
    <>
      {refused.map((item) => (
        <View key={item.id} style={{ gap: 8 }}>
          <Banner
            variant="error"
            message={`${item.body.name}: ${item.refused}`}
            actionLabel="Try again"
            onAction={() => void send()}
          />
          <Action
            kind="danger"
            label={`Delete ${item.body.name} from this phone`}
            onPress={() =>
              ask({
                title: `Delete ${item.body.name}?`,
                body: 'It is only on this phone, so its numbers are gone for good.',
                action: 'Delete',
                run: () => dropUnsent(item.id),
              })
            }
          />
        </View>
      ))}
      {dialog}
    </>
  );
}

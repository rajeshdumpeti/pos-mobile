import { View } from 'react-native';
import { Banner } from '@/design-system/daylight';
import { useTraining } from '../TrainingContext';
import { countOf } from '../logic/words';
import { Action } from './parts';

/** Finished workouts that are only on this phone. Quiet while they just wait for the signal. */
export function Waiting() {
  const { unsent, sending, send, dropUnsent } = useTraining();
  if (unsent.length === 0 || sending) return null;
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
            onPress={() => dropUnsent(item.id)}
          />
        </View>
      ))}
    </>
  );
}

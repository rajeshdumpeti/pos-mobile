import { View } from 'react-native';
import { Banner, useConfirm } from '@/design-system/daylight';
import { Action } from '@/features/workout/components/parts';
import { useFood } from '../FoodContext';

/** Food that is only on this phone. Quiet while it just waits for the signal. */
export function WaitingFood() {
  const { waiting, offline, retry, remove, phoneFull } = useFood();
  const { ask, dialog } = useConfirm();
  const refused = waiting.entries.filter((one) => one.refused);
  const count = waiting.entries.length - refused.length;
  return (
    <>
      {phoneFull ? (
        <Banner
          variant="error"
          alert
          message="Your phone could not keep this. Free some space, and stay on this page until there is a signal."
        />
      ) : null}
      {offline ? (
        <Banner
          variant="offline"
          message={
            count
              ? `No signal. ${count} ${count === 1 ? 'food is' : 'foods are'} safe on this phone and ${count === 1 ? 'goes' : 'go'} out later.`
              : 'No signal. You can still add food. It waits on this phone.'
          }
        />
      ) : null}
      {refused.map(({ entry, refused: why }) => (
        <View key={entry.id} style={{ gap: 8 }}>
          <Banner
            variant="error"
            message={`${entry.portion.name}: ${why}`}
            actionLabel="Try again"
            onAction={retry}
          />
          <Action
            kind="danger"
            label={`Delete ${entry.portion.name} from this phone`}
            onPress={() =>
              ask({
                title: `Delete ${entry.portion.name}?`,
                body: 'It is only on this phone, so it is gone for good.',
                action: 'Delete',
                run: () => remove(entry.id),
              })
            }
          />
        </View>
      ))}
      {dialog}
    </>
  );
}

import { LockScreen } from '@/features/profile/components/LockScreen';
import { SwitchLine } from '@/features/profile/components/Page';
import type { KindState } from '@/features/profile/data/useKinds';
import type { KindId } from '@/features/profile/logic/kinds';
import { Action, RowCard } from '@/features/workout/components/parts';

/** Every message POS can send, with the last one touched shown as it would arrive. */
export function ReminderFields({
  kinds,
  on,
  shown,
  onTurn,
  onAll,
}: {
  kinds: readonly KindState[];
  on: readonly KindId[];
  shown: KindId;
  onTurn: (id: KindId, on: boolean) => void;
  onAll: (on: boolean) => void;
}) {
  const example = kinds.find(({ id }) => id === shown) ?? kinds[0]!;
  const all = on.length === kinds.length;
  return (
    <>
      {/* The example is always there: it shows what somebody would switch on. */}
      <LockScreen kind={{ ...example, on: true }} live hideNames={false} />
      <RowCard>
        {kinds.map(({ id, icon, tone, label, when }, index) => (
          <SwitchLine
            key={id}
            icon={icon}
            tone={tone}
            label={label}
            caption={when}
            value={on.includes(id)}
            onChange={(next) => onTurn(id, next)}
            last={index === kinds.length - 1}
          />
        ))}
      </RowCard>
      <Action label={all ? 'Switch all off' : 'Switch all on'} onPress={() => onAll(!all)} />
    </>
  );
}

import type { ReactNode } from 'react';
import { View, useWindowDimensions, type ViewStyle } from 'react-native';
import { DayText, SwitchRow } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { Action } from '@/features/workout/components/parts';
import { laterChoices, type LaterChoice } from '../../laterChoices';
import { friendlyDate, timeRange } from '../../presentation';
import type { PlanItem } from '../../types';
import type { Different, Proposal } from '../logic/different';
import { isUnknown, type SunDay } from '../logic/sun';
import { Pill } from './Pill';
import { SunChart } from './SunChart';
import { PartWords } from './SunCard';

function Title({ title, text }: { title: string; text?: string }) {
  return (
    <View style={{ gap: 5 }}>
      <DayText variant="cardTitle" accessibilityRole="header">
        {title}
      </DayText>
      {text ? <DayText color="textSecondary">{text}</DayText> : null}
    </View>
  );
}
const Pills = ({ children }: { children: ReactNode }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
);
/** A card inside a sheet. The sheet is already white, so it needs an edge. */
function Box({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors } = useTheme().daylight;
  return (
    <View style={[{ borderRadius: 20, borderWidth: 1, borderColor: colors.border }, style]}>
      {children}
    </View>
  );
}
const Buttons = ({ children }: { children: ReactNode }) => (
  <View style={{ gap: 9 }}>{children}</View>
);

export function TaskSheet({
  item,
  now,
  can,
  onDone,
  onReopen,
  onLater,
  onFocus,
  onEdit,
  onRemove,
  onClose,
}: {
  item: PlanItem;
  now: Date;
  can: { update: boolean; complete: boolean };
  onDone: () => void;
  onReopen: () => void;
  onLater: (choice: LaterChoice) => void;
  /** Starts a timer for it. Left out while Focus is off or already on. */
  onFocus?: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const done = Boolean(item.completed_at);
  return (
    <>
      <Title
        title={item.title}
        text={
          done
            ? 'Done'
            : item.scheduled_start_at
              ? `Today, ${timeRange(item.scheduled_start_at, item.scheduled_end_at, item.timezone)}`
              : 'Today, any time'
        }
      />
      <Buttons>
        {can.complete ? (
          done ? (
            <Action label="Not done yet" onPress={onReopen} />
          ) : (
            <Action kind="primary" label="Done" onPress={onDone} />
          )
        ) : null}
        {!done && onFocus ? <Action label="Focus on this" icon="sun" onPress={onFocus} /> : null}
        {!done && can.update ? (
          <Pills>
            {laterChoices(item, now).map((choice) => (
              <Pill
                key={choice.key}
                label={choice.label}
                spoken={choice.display ? `${choice.label}, ${choice.display}` : choice.label}
                onPress={() => onLater(choice)}
              />
            ))}
          </Pills>
        ) : null}
        {!done && can.update ? <Action label="Edit item" onPress={onEdit} /> : null}
        {can.update ? <Action kind="danger" label="Remove" onPress={onRemove} /> : null}
        <Action label="Close" onPress={onClose} />
      </Buttons>
    </>
  );
}

const differences: { kind: Different; label: string }[] = [
  { kind: 'short', label: 'I only have 10 minutes' },
  { kind: 'tired', label: 'I’m tired' },
  { kind: 'busy', label: 'Something came up' },
];
export function WhySheet({
  why,
  canChange,
  onDifferent,
  onClose,
}: {
  why: string;
  canChange: boolean;
  onDifferent: (kind: Different) => void;
  onClose: () => void;
}) {
  return (
    <>
      <Title title="Why this, now?" text={why} />
      {canChange ? (
        <View style={{ gap: 10 }}>
          <DayText variant="headline" accessibilityRole="header">
            Is something different today?
          </DayText>
          <Pills>
            {differences.map(({ kind, label }) => (
              <Pill key={kind} label={label} onPress={() => onDifferent(kind)} />
            ))}
          </Pills>
        </View>
      ) : null}
      <Action label={canChange ? 'No, all good' : 'Close'} onPress={onClose} />
    </>
  );
}

export function ProposalSheet({
  proposal,
  onYes,
  onClose,
}: {
  proposal: Proposal;
  onYes: () => void;
  onClose: () => void;
}) {
  const { daylight } = useTheme();
  const { moves } = proposal;
  return (
    <>
      <Title title={proposal.title} text={proposal.text} />
      {moves.length ? (
        <Box style={{ paddingHorizontal: 16 }}>
          {moves.map((move, index) => (
            <View
              key={move.item.id}
              accessible
              style={{
                paddingVertical: 12,
                gap: 2,
                borderTopWidth: index ? 1 : 0,
                borderTopColor: daylight.layered.divider,
              }}
            >
              <DayText variant="label">{move.item.title}</DayText>
              <DayText variant="support" color="textSecondary">
                {move.words}
              </DayText>
            </View>
          ))}
        </Box>
      ) : null}
      <Buttons>
        {moves.length ? (
          <>
            <Action kind="primary" label="Yes, change my day" onPress={onYes} />
            <Action label="No, keep it" onPress={onClose} />
          </>
        ) : (
          <Action kind="primary" label="Okay" onPress={onClose} />
        )}
      </Buttons>
    </>
  );
}

export function EarlierSheet({
  items,
  total,
  today,
  onToday,
  onLetGo,
  onLetAllGo,
  onClose,
}: {
  items: readonly PlanItem[];
  /** All that are still open. The newest of them are listed. */
  total: number;
  today: string;
  onToday: (item: PlanItem) => void;
  onLetGo: (item: PlanItem) => void;
  onLetAllGo: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <Title
        title="From before"
        text={
          items.length
            ? 'You don’t have to do these today. Decide when you like.'
            : 'All clear. Nothing is waiting from before.'
        }
      />
      {items.map((item) => (
        <Box key={item.id} style={{ padding: 14, gap: 10 }}>
          <View accessible style={{ gap: 2 }}>
            <DayText variant="label" style={{ fontSize: 16 }}>
              {item.title}
            </DayText>
            <DayText variant="support" color="textSecondary">
              {`Was planned for ${friendlyDate(item.scheduled_for_date, item.timezone, today)}`}
            </DayText>
          </View>
          <Pills>
            <Pill
              label="Do it today"
              spoken={`Do it today: ${item.title}`}
              onPress={() => onToday(item)}
            />
            <Pill
              label="Let it go"
              spoken={`Let it go: ${item.title}`}
              onPress={() => onLetGo(item)}
            />
          </Pills>
        </Box>
      ))}
      {total > items.length ? (
        <DayText variant="support" color="textSecondary">
          {`And ${total - items.length} older. They show up here as you decide.`}
        </DayText>
      ) : null}
      <Buttons>
        {items.length > 1 ? (
          <Action kind="danger" label={`Let these ${items.length} go`} onPress={onLetAllGo} />
        ) : null}
        <Action label={items.length ? 'Later' : 'Close'} onPress={onClose} />
      </Buttons>
    </>
  );
}

export function LetAllGoSheet({
  count,
  onYes,
  onBack,
}: {
  count: number;
  onYes: () => void;
  onBack: () => void;
}) {
  return (
    <>
      <Title
        title={`Let these ${count} go?`}
        text="They are deleted for good. There is no Undo for all of them at once."
      />
      <Buttons>
        <Action kind="danger" label={`Yes, delete these ${count}`} onPress={onYes} />
        <Action label="No, keep them" onPress={onBack} />
      </Buttons>
    </>
  );
}

export function DaySheet({
  day,
  title,
  onClose,
}: {
  day: SunDay;
  title: string;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const unknown = isUnknown(day);
  return (
    <>
      <Title
        title={title}
        text={
          unknown ? 'Nothing was logged. I don’t know why, so I don’t count it as bad.' : undefined
        }
      />
      {unknown ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
          <SunChart parts={day.parts} size={Math.min(170, Math.round(width * 0.42))} />
          <View style={{ flex: 1, minWidth: 120, gap: 12 }}>
            {day.parts.map((part) => (
              <View key={part.kind} accessible>
                <PartWords part={part} />
              </View>
            ))}
          </View>
        </View>
      )}
      <Action label="Close" onPress={onClose} />
    </>
  );
}

export type ShowChoice = { key: string; label: string; shown: boolean; change: () => void };
export function ShowSheet({
  choices,
  onClose,
}: {
  choices: readonly ShowChoice[];
  onClose: () => void;
}) {
  return (
    <>
      <Title
        title="What Today shows"
        text="Hidden parts keep their data. The coach stops talking about them too."
      />
      <Box style={{ paddingHorizontal: 14 }}>
        {choices.map((choice) => (
          <SwitchRow
            key={choice.key}
            label={choice.label}
            value={choice.shown}
            onChange={choice.change}
          />
        ))}
      </Box>
      <Action kind="primary" label="Done" onPress={onClose} />
    </>
  );
}

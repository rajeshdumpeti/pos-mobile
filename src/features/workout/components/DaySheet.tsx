import { useState } from 'react';
import { BottomSheet, DayText } from '@/design-system/daylight';
import { usePlanActions } from '../data/useWorkout';
import { dayOptions, type DayOption } from '../logic/days';
import type { Schedule } from '../logic/schedule';
import { Action, FailureBanner, Row, RowCard } from './parts';

/** "Not today": move it, or skip it. The plan never punishes a day that did not work out. */
export function DaySheet({
  open,
  date,
  schedule,
  onClose,
  onKeep,
  onChanged,
}: {
  open: boolean;
  /** The day whose workout does not fit. Before today it is a missed one. */
  date: string;
  schedule: Schedule;
  onClose: () => void;
  /** The person decided to leave it as it is. */
  onKeep?: () => void;
  onChanged: (option: DayOption, before: Schedule) => void;
}) {
  const { run, busy, failure, clearFailure } = usePlanActions();
  const missed = date < schedule.today;
  // The sheet keeps its words while it slides away, also after the plan changed.
  const [kept, setKept] = useState<DayOption[]>([]);
  const now = dayOptions(schedule, date).filter((option) => option.key !== 'today');
  const options = open && !busy ? now : kept.length ? kept : now;
  const close = () => {
    clearFailure();
    onClose();
  };
  const pick = async (option: DayOption) => {
    setKept(options);
    if (!(await run({ type: 'days', changes: option.changes }))) return;
    onClose();
    onChanged(option, schedule);
  };
  return (
    <BottomSheet
      visible={open}
      glass
      dismissOnBackdrop
      accessibilityLabel="Not today"
      onRequestClose={close}
    >
      <DayText variant="cardTitle" accessibilityRole="header">
        Not today?
      </DayText>
      <DayText color="textSecondary">No problem. Pick what fits.</DayText>
      <FailureBanner failure={failure} />
      <RowCard>
        {options.map((option, index) => (
          <Row
            key={option.key}
            title={option.title}
            line={option.line}
            disabled={busy}
            last={index === options.length - 1}
            onPress={() => void pick(option)}
          />
        ))}
      </RowCard>
      <Action
        label={missed ? 'Decide later' : 'Keep it today'}
        onPress={() => {
          close();
          onKeep?.();
        }}
      />
    </BottomSheet>
  );
}

import { useState } from 'react';
import { BottomSheet, DayText } from '@/design-system/daylight';
import { useStart } from '../data/useStart';
import { sessionLine } from '../logic/words';
import type { PlanSession, WorkoutPlan } from '../types';
import { Action, Row, RowCard } from './parts';
import { useAfterSheet } from './useAfterSheet';

/** Any workout on any day: one of the plan, or free exercises. Nobody has to follow the plan. */
export function SomethingElse({ plan }: { plan: WorkoutPlan }) {
  const start = useStart();
  const [open, setOpen] = useState(false);
  const afterSheet = useAfterSheet();
  const pick = (session?: PlanSession) => {
    setOpen(false);
    afterSheet(() => start(session));
  };
  return (
    <>
      <Action label="Train something else" onPress={() => setOpen(true)} />
      <BottomSheet
        visible={open}
        glass
        dismissOnBackdrop
        accessibilityLabel="Train something else"
        onRequestClose={() => setOpen(false)}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          Train something else
        </DayText>
        <RowCard>
          {plan.sessions.map((session) => (
            <Row
              key={session.id}
              areas={session.exercises.map((item) => item.area)}
              title={session.name}
              line={sessionLine(session)}
              onPress={() => pick(session)}
            />
          ))}
          <Row
            icon="plus"
            tone="quiet"
            title="Choose my own exercises"
            line="Your plan stays as it is"
            last
            onPress={() => pick()}
          />
        </RowCard>
      </BottomSheet>
    </>
  );
}

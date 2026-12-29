import { useState } from 'react';
import { View } from 'react-native';
import {
  BottomSheet,
  DayText,
  GlassCard,
  Icon,
  type DaylightIconName,
} from '@/design-system/daylight';
import { NativePicker } from '@/features/today/NativePicker';
import { pickerDate, wallClock, wallTimeCandidates } from '@/features/today/presentation';
import { resolveTimeZone } from '@/features/today/time';
import { clockLabel, minutesOf, timeOf } from '../logic/clock';
import { valuesOf } from '../logic/daySetup';
import type { Schedule } from '../logic/schedule';
import { sessionLine } from '../logic/words';
import { useTellCoach } from '../tell/TellCoachContext';
import type { DaySession } from '../types';
import { Row, RowCard, Tile, type Tone } from './parts';
import { Touch } from './Touch';
import { useAfterSheet } from './useAfterSheet';

/** When, and which workout. The same two things the coach understands, changed by hand. */
export function TodaySetup({ schedule, session }: { schedule: Schedule; session: DaySession }) {
  const { prepare, busy } = useTellCoach();
  const [open, setOpen] = useState<'time' | 'session'>('time');
  const [visible, setVisible] = useState(false);
  const [picking, setPicking] = useState(false);
  const afterSheet = useAfterSheet();
  const { today, plan } = schedule;
  const zone = resolveTimeZone() ?? 'UTC';
  const setup = valuesOf(schedule.setupOn(today));
  const time = setup.start_time;
  const show = (what: typeof open) => {
    setOpen(what);
    setVisible(true);
  };
  const choose = (start_time: string | null) => {
    setVisible(false);
    if (start_time !== time)
      void prepare({ ...setup, start_time }, start_time ? clockLabel(start_time) : 'No time');
  };
  const now = minutesOf(wallClock(new Date(), zone));
  const evening = [17, 18, 19].map((hour) => hour * 60).filter((at) => at > now);
  const start = time && wallTimeCandidates(today, time, zone)[0];
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Choice
          icon="clock"
          title={time ? clockLabel(time) : 'When?'}
          line={time ? 'Today' : 'No time yet'}
          spoken={
            time ? `Today at ${clockLabel(time)}. Change the time` : 'Choose a time for today'
          }
          disabled={busy}
          onPress={() => show('time')}
        />
        <Choice
          icon="dumbbell"
          tone="dusk"
          title={session.name}
          line="Change it"
          spoken={`${session.name} today. Choose another workout`}
          disabled={busy || (plan?.sessions.length ?? 0) < 2}
          onPress={() => show('session')}
        />
      </View>
      <BottomSheet
        visible={visible}
        glass
        dismissOnBackdrop
        accessibilityLabel={open === 'time' ? 'When today' : 'Which workout today'}
        onRequestClose={() => setVisible(false)}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          {open === 'time' ? 'When today?' : 'Which workout today?'}
        </DayText>
        {open === 'time' ? (
          <RowCard>
            {evening.map((at) => (
              <Row
                key={at}
                title={clockLabel(timeOf(at))}
                trailing={time === timeOf(at) ? <Icon name="check" color="success" /> : 'none'}
                onPress={() => choose(timeOf(at))}
              />
            ))}
            <Row
              title="Another time"
              last={!time}
              onPress={() => {
                setVisible(false);
                afterSheet(() => setPicking(true));
              }}
            />
            {time ? (
              <Row title="No time" trailing="none" last onPress={() => choose(null)} />
            ) : null}
          </RowCard>
        ) : (
          <RowCard>
            {(plan?.sessions ?? []).map((one, index, all) => (
              <Row
                key={one.id}
                title={one.name}
                line={sessionLine(one)}
                last={index === all.length - 1}
                trailing={one.id === session.id ? <Icon name="check" color="success" /> : 'none'}
                onPress={() => {
                  setVisible(false);
                  if (one.id !== session.id)
                    void prepare({ ...setup, plan_session_id: one.id }, `${one.name} today`);
                }}
              />
            ))}
          </RowCard>
        )}
      </BottomSheet>
      {picking ? (
        <NativePicker
          mode="time"
          zone={zone}
          label="When today"
          value={start ? new Date(start) : pickerDate(today, zone)}
          onConfirm={(chosen) => choose(wallClock(chosen, zone))}
          onConfirmWall={(wall) => choose(wall.clock)}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  );
}

function Choice({
  icon,
  tone,
  title,
  line,
  spoken,
  disabled,
  onPress,
}: {
  icon: DaylightIconName;
  tone?: Tone;
  title: string;
  line: string;
  spoken: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <View style={{ flex: 1 }}>
      <GlassCard radius={20}>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={spoken}
          disabled={disabled}
          onPress={onPress}
          radius={20}
          style={{
            minHeight: 60,
            padding: 11,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Tile icon={icon} tone={tone} />
          <View style={{ flex: 1 }}>
            <DayText variant="label">{title}</DayText>
            <DayText variant="support" color="textSecondary">
              {line}
            </DayText>
          </View>
        </Touch>
      </GlassCard>
    </View>
  );
}

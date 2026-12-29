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
import { capital, dayName, onDay } from '../logic/dates';
import { valuesOf } from '../logic/daySetup';
import type { Schedule } from '../logic/schedule';
import { sessionLine } from '../logic/words';
import { useTellCoach } from '../tell/TellCoachContext';
import type { Area, DaySession } from '../types';
import { BodyPicture } from './BodyPicture';
import { Row, RowCard, Tile } from './parts';
import { Touch } from './Touch';
import { useAfterSheet } from './useAfterSheet';

/** When, and which workout on one day. The same two things the coach understands, by hand. */
export function TodaySetup({
  date,
  schedule,
  session,
}: {
  date: string;
  schedule: Schedule;
  session: DaySession;
}) {
  const { prepare, busy } = useTellCoach();
  const [open, setOpen] = useState<'time' | 'session'>('time');
  const [visible, setVisible] = useState(false);
  const [picking, setPicking] = useState(false);
  const afterSheet = useAfterSheet();
  const { today, plan } = schedule;
  const zone = resolveTimeZone() ?? 'UTC';
  const setup = valuesOf(schedule.setupOn(date));
  const word = dayName(date, today);
  const on = onDay(date, today);
  const time = setup.start_time;
  const show = (what: typeof open) => {
    setOpen(what);
    setVisible(true);
  };
  const choose = (start_time: string | null) => {
    setVisible(false);
    if (start_time !== time)
      void prepare(date, { ...setup, start_time }, start_time ? clockLabel(start_time) : 'No time');
  };
  // Another day has all its hours left.
  const now = date === today ? minutesOf(wallClock(new Date(), zone)) : -1;
  const evening = [17, 18, 19].map((hour) => hour * 60).filter((at) => at > now);
  const start = time && wallTimeCandidates(date, time, zone)[0];
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Choice
          icon="clock"
          title={time ? clockLabel(time) : 'When?'}
          line={time ? capital(word) : 'No time yet'}
          spoken={
            time
              ? `${capital(word)} at ${clockLabel(time)}. Change the time`
              : `Choose a time for ${word}`
          }
          disabled={busy}
          onPress={() => show('time')}
        />
        <Choice
          areas={session.exercises.map((item) => item.area)}
          title={session.name}
          line="Change it"
          spoken={`${session.name}, ${word}. Choose another workout`}
          disabled={busy || (plan?.sessions.length ?? 0) < 2}
          onPress={() => show('session')}
        />
      </View>
      <BottomSheet
        visible={visible}
        glass
        dismissOnBackdrop
        accessibilityLabel={open === 'time' ? `When, ${word}` : `Which workout, ${word}`}
        onRequestClose={() => setVisible(false)}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          {open === 'time' ? `When ${on}?` : `Which workout ${on}?`}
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
                areas={one.exercises.map((item) => item.area)}
                title={one.name}
                line={sessionLine(one)}
                last={index === all.length - 1}
                trailing={one.id === session.id ? <Icon name="check" color="success" /> : 'none'}
                onPress={() => {
                  setVisible(false);
                  if (one.id !== session.id)
                    void prepare(date, { ...setup, plan_session_id: one.id }, `${one.name} ${on}`);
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
          label={`When ${on}`}
          value={start ? new Date(start) : pickerDate(date, zone)}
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
  areas,
  title,
  line,
  spoken,
  disabled,
  onPress,
}: {
  icon?: DaylightIconName;
  areas?: readonly Area[];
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
          {areas ? <BodyPicture areas={areas} size={38} /> : icon ? <Tile icon={icon} /> : null}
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

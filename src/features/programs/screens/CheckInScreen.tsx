import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Banner,
  Button,
  Chip,
  DayPressable,
  DayText,
  Icon,
  MicCore,
  RoundButton,
  Skeleton,
  SkeletonGroup,
  TextField,
  WorkingMark,
  daylightHaptics,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useVoiceAvailability } from '@/features/voice/availability';
import { routes, useSafeNavigation } from '@/navigation';
import { HabitIcon } from '../components/HabitIcon';
import { FailureBanner, FormCard, PrivateLine } from '../components/parts';
import { useProgramActions, useProgramsOverview } from '../data/usePrograms';
import { dayAndDate, pointsLabel, targetInWeek, targetLabel } from '../logic/format';
import { understandDay } from '../logic/understandDay';
import { programRoutes } from '../routes';
import { MAX_SPEECH_MS, useDaySpeech, type SpeechPhase } from '../speech/useDaySpeech';
import type { LoggableDay, Mood, Program, ProgramHabit } from '../types';

const moods: [Mood, string][] = [
  ['good', 'Good'],
  ['okay', 'Okay'],
  ['low', 'Low'],
];

export function CheckInScreen() {
  const { date, mode } = useLocalSearchParams<{ date?: string; mode?: string }>();
  const { overview, loading } = useProgramsOverview();
  const program = overview?.current;
  // Fixed when the screen opens, so a refresh behind it never clears what was typed.
  const opened = useRef<{ program: Program; day: LoggableDay } | undefined>(undefined);
  const day = program?.loggable_days.find((item) =>
    date ? item.local_date === date : item.is_today,
  );
  if (!opened.current && program && day) opened.current = { program, day };
  if (opened.current) return <CheckIn {...opened.current} startWithVoice={mode === 'voice'} />;
  if (loading)
    return (
      <SkeletonGroup accessibilityLabel="Loading your day" style={{ padding: 22, gap: 14 }}>
        <Skeleton height={60} radius="card" />
        <Skeleton height={280} radius="card" />
      </SkeletonGroup>
    );
  return <Redirect href={programRoutes.home} />;
}

function CheckIn({
  program,
  day,
  startWithVoice,
}: {
  program: Program;
  day: LoggableDay;
  startWithVoice: boolean;
}) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const insets = useSafeAreaInsets();
  const navigation = useSafeNavigation();
  const voice = useVoiceAvailability();
  const speech = useDaySpeech();
  const { run, failure } = useProgramActions();
  const week = Math.min(
    program.length_weeks,
    program.weeks.length,
    weekOf(program.start_date, day.local_date),
  );
  const habits = day.entries.flatMap((entry) => {
    const habit = program.habits.find((item) => item.id === entry.habit_id);
    return habit && !entry.is_rest_day ? [{ habit, entry }] : [];
  });
  const [answers, setAnswers] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      habits.flatMap(({ habit, entry }) =>
        entry.is_done === null ? [] : [[habit.id, entry.is_done]],
      ),
    ),
  );
  const [foodNote, setFoodNote] = useState(day.food_note ?? '');
  const [mood, setMood] = useState<Mood | null>(day.mood);
  const [heard, setHeard] = useState('');
  const [saving, setSaving] = useState(false);
  const canSpeak = voice.enabled;

  const { begin } = speech;
  const started = useRef(false);
  useEffect(() => {
    if (startWithVoice && canSpeak && !started.current) {
      started.current = true;
      void begin();
    }
  }, [begin, canSpeak, startWithVoice]);

  const applied = useRef('');
  useEffect(() => {
    if (speech.phase !== 'heard' || applied.current === speech.words) return;
    applied.current = speech.words;
    const result = understandDay(
      speech.words,
      habits.map(({ habit }) => ({
        id: habit.id,
        name: habit.name,
        kind: habit.kind,
        unit: habit.unit,
        amount: targetInWeek(habit.targets, week)?.amount ?? null,
        hasTime: habit.target_kind === 'time',
      })),
    );
    setHeard(speech.words);
    setAnswers((old) => ({ ...old, ...result.answers }));
    if (result.foodNote) {
      const said = result.foodNote;
      // Speaking again adds to the note. It never throws away what is already there.
      setFoodNote((old) =>
        (!old.trim() || old.includes(said) ? old || said : `${old.trim()}\n${said}`).slice(0, 500),
      );
    }
    if (result.mood) setMood(result.mood);
    // `habits` is rebuilt from a day that is fixed for this screen.
  }, [speech.phase, speech.words, week]);

  const close = () => navigation.backOrReplace(routes.app.index);
  const save = async () => {
    setSaving(true);
    const saved = await run({
      type: 'log',
      id: program.id,
      date: day.local_date,
      body: {
        marks: habits.map(({ habit }) => ({
          habit_id: habit.id,
          is_done: answers[habit.id] ?? null,
        })),
        food_note: foodNote.trim() || null,
        mood,
        is_check_in: true,
      },
    });
    setSaving(false);
    if (!saved) return;
    daylightHaptics.success();
    close();
  };
  const answered = habits.filter(({ habit }) => habit.id in answers);
  const open = habits.filter(({ habit }) => !(habit.id in answers));
  const speaking = !['idle', 'heard'].includes(speech.phase);
  const lineOf = (habit: ProgramHabit, points: number, done: boolean) =>
    done
      ? [targetLabel(habit, week) ?? 'Done', pointsLabel(points)].join(' · ')
      : 'Not done · 0 points';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View
        style={{
          paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10,
          paddingBottom: 10,
          paddingHorizontal: 22,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <RoundButton icon="close" tone="soft" accessibilityLabel="Cancel" onPress={close} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <DayText variant="heading" accessibilityRole="header">
            {day.is_today ? 'Check your day' : 'Fill in yesterday'}
          </DayText>
          {day.is_today ? null : (
            <DayText variant="support" color="textSecondary">
              {dayAndDate(day.local_date)}
            </DayText>
          )}
        </View>
        <View style={{ width: 44 }} />
      </View>
      {speaking ? (
        <SpeechPanel
          phase={speech.phase}
          words={speech.words}
          startedAt={speech.startedAt}
          onAccept={speech.accept}
          onStop={speech.stop}
          onAgain={() => void speech.begin()}
          onType={speech.reset}
        />
      ) : (
        <>
          <ScrollView
            testID="check-in"
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 22, paddingTop: 16, gap: 14 }}
          >
            <FailureBanner failure={failure} />
            {heard ? (
              <View style={{ gap: 4 }}>
                <DayText variant="link" color="textSecondary">
                  You said
                </DayText>
                <DayText variant="bodyLarge">{`“${heard}”`}</DayText>
              </View>
            ) : null}
            {answered.length > 0 ? (
              <FormCard>
                {answered.map(({ habit, entry }, index) => {
                  const done = answers[habit.id] === true;
                  return (
                    <DayPressable
                      key={habit.id}
                      accessibilityRole="checkbox"
                      accessibilityLabel={habit.name}
                      accessibilityState={{ checked: done }}
                      onPress={() => setAnswers((old) => ({ ...old, [habit.id]: !done }))}
                      style={({ pressed }) => ({
                        minHeight: 60,
                        paddingVertical: 8,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        borderBottomWidth: index === answered.length - 1 ? 0 : 1,
                        borderBottomColor: daylight.layered.divider,
                        opacity: pressed ? 0.7 : 1,
                      })}
                    >
                      <HabitIcon name={habit.kind} />
                      <View style={{ flex: 1, gap: 1 }}>
                        <DayText variant="label" style={{ fontSize: 16, lineHeight: 21 }}>
                          {habit.name}
                        </DayText>
                        <DayText variant="support" color="textSecondary">
                          {lineOf(habit, entry.points, done)}
                        </DayText>
                      </View>
                      <View
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 14,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderWidth: done ? 0 : 2,
                          borderColor: colors.circleRing,
                          backgroundColor: done ? colors.success : 'transparent',
                        }}
                      >
                        {done ? (
                          <Icon name="check" size={16} strokeWidth={2.8} color="onSuccess" />
                        ) : null}
                      </View>
                    </DayPressable>
                  );
                })}
              </FormCard>
            ) : null}
            {open.length > 0 ? (
              <View
                style={{
                  borderRadius: 24,
                  paddingHorizontal: 16,
                  paddingTop: 14,
                  paddingBottom: 8,
                  backgroundColor: colors.accentSoft,
                }}
              >
                <DayText variant="link" color="accentStrong">
                  {heard ? 'You didn’t say. Did you do these?' : 'Did you do these?'}
                </DayText>
                {open.map(({ habit }) => {
                  const target = targetLabel(habit, week);
                  return (
                    <View
                      key={habit.id}
                      style={{
                        minHeight: 58,
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <DayText variant="label" style={{ flexShrink: 1 }}>
                        {target ? `${habit.name}, ${target.replace(/^By/, 'by')}` : habit.name}
                      </DayText>
                      <View style={{ flexDirection: 'row', gap: 7 }}>
                        {([true, false] as const).map((value) => (
                          <DayPressable
                            key={String(value)}
                            accessibilityRole="button"
                            accessibilityLabel={`${value ? 'Yes' : 'No'}, ${habit.name}`}
                            onPress={() => setAnswers((old) => ({ ...old, [habit.id]: value }))}
                            style={({ pressed }) => ({
                              minWidth: 56,
                              minHeight: 44,
                              borderRadius: 22,
                              paddingHorizontal: 14,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: colors.surface,
                              opacity: pressed ? 0.7 : 1,
                            })}
                          >
                            <DayText variant="buttonCompact">{value ? 'Yes' : 'No'}</DayText>
                          </DayPressable>
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}
            <TextField
              label="What did you eat? Optional"
              value={foodNote}
              onChangeText={setFoodNote}
              maxLength={500}
              autoGrow={4}
              placeholder="Eggs, chicken and rice"
            />
            <View style={{ gap: 8 }}>
              <DayText variant="label">How did the day feel? Optional</DayText>
              <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
                {moods.map(([value, label]) => (
                  <Chip
                    key={value}
                    role="radio"
                    label={label}
                    selected={mood === value}
                    onPress={() => setMood((old) => (old === value ? null : value))}
                  />
                ))}
              </View>
            </View>
            <PrivateLine
              text={
                canSpeak
                  ? 'Nothing is saved until you tap Save. Audio is never kept.'
                  : 'Nothing is saved until you tap Save. Only you can see it.'
              }
            />
          </ScrollView>
          <View
            style={{
              paddingTop: 12,
              paddingHorizontal: 22,
              paddingBottom: Math.max(insets.bottom, 16),
              gap: 10,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <Button label="Save check-in" loading={saving} onPress={() => void save()} />
            {canSpeak ? (
              <Button
                label={heard ? 'Say it again' : 'Say it instead'}
                leadingIcon="mic"
                variant="secondary"
                disabled={saving}
                onPress={() => void speech.begin()}
              />
            ) : null}
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

function weekOf(start: string, date: string): number {
  const days = (Date.parse(`${date}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86_400_000;
  return Math.floor(Math.round(days) / 7) + 1;
}

function SecondsLeft({ since }: { since: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const left = MAX_SPEECH_MS - (since === null ? 0 : Math.max(0, now - since));
  const seconds = Math.max(0, Math.ceil(left / 1000));
  return (
    <DayText variant="caption" color="textSecondary" accessibilityLabel={`${seconds} seconds left`}>
      {seconds}s
    </DayText>
  );
}

function SpeechPanel({
  phase,
  words,
  startedAt,
  onAccept,
  onStop,
  onAgain,
  onType,
}: {
  phase: SpeechPhase;
  words: string;
  startedAt: number | null;
  onAccept: () => void;
  onStop: () => void;
  onAgain: () => void;
  onType: () => void;
}) {
  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 22, gap: 18 }}
    >
      {phase === 'consent' ? (
        <>
          <DayText variant="cardTitle" accessibilityRole="header">
            Tell POS about your day
          </DayText>
          <DayText color="textSecondary">
            Your iPhone turns your words into text on the device. POS never records or keeps your
            audio. Only what you check and save is stored with your program. The next screen shows
            Apple’s standard notice for speech access.
          </DayText>
          <Button label="Continue" onPress={onAccept} />
        </>
      ) : null}
      {phase === 'starting' ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Starting the microphone"
          style={{ alignItems: 'center' }}
        >
          <WorkingMark />
        </View>
      ) : null}
      {phase === 'listening' ? (
        <>
          <View style={{ alignItems: 'center', gap: 18 }}>
            <DayText variant="heading" accessibilityRole="header">
              Listening…
            </DayText>
            <MicCore size={84} active />
            <SecondsLeft since={startedAt} />
            <DayText
              variant="bodyLarge"
              color={words ? 'textPrimary' : 'textSecondary'}
              style={{ textAlign: 'center', minHeight: 72 }}
            >
              {words || 'Say what you did, what you ate and how you feel.'}
            </DayText>
          </View>
          <Button label="Done" onPress={onStop} />
        </>
      ) : null}
      {phase === 'denied' ? (
        <>
          <Banner
            variant="notice"
            message="Voice needs microphone and speech access. Turn them on in Settings, or type instead."
          />
          <Button
            label="Open Settings"
            onPress={() => void Linking.openSettings().catch(() => undefined)}
          />
        </>
      ) : null}
      {phase === 'failed' ? (
        <>
          <Banner variant="notice" message="We didn’t catch that. Nothing was saved." />
          <Button label="Try again" onPress={onAgain} />
        </>
      ) : null}
      <Button label="Type it" variant="text" onPress={onType} />
    </ScrollView>
  );
}

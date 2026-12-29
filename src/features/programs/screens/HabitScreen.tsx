import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import {
  Button,
  Chip,
  DayPressable,
  DayScreen,
  DayText,
  Icon,
  RoundButton,
  SwitchRow,
  TextField,
  useConfirm,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { useSafeNavigation, routes } from '@/navigation';
import { useDraft } from '../DraftProvider';
import { HabitIcon } from '../components/HabitIcon';
import {
  BottomBar,
  FormCard,
  FormRow,
  PageHeader,
  SectionTitle,
  Stepper,
  TimeButton,
} from '../components/parts';
import {
  DAILY_POINTS,
  activeStages,
  blankHabit,
  habitProblem,
  nextStageWeek,
  totalPoints,
  type HabitDraft,
  type ProgramDraft,
  type StageDraft,
} from '../logic/draft';
import { stageLabel, unitLabels } from '../logic/format';
import { programRoutes } from '../routes';
import type { HabitKind, HabitUnit, TargetKind } from '../types';

const kinds: [HabitKind, string][] = [
  ['workout', 'Workout'],
  ['walk', 'Walk'],
  ['sleep', 'Sleep'],
  ['food', 'Food'],
  ['water', 'Water'],
  ['read', 'Reading'],
  ['calm', 'Calm'],
  ['phone', 'Phone'],
  ['other', 'Other'],
];
const targetKinds: [TargetKind, string][] = [
  ['none', 'Just do it'],
  ['amount', 'An amount'],
  ['time', 'By a time'],
];
const weekdays: [number, string, string][] = [
  [7, 'S', 'Sunday'],
  [1, 'M', 'Monday'],
  [2, 'T', 'Tuesday'],
  [3, 'W', 'Wednesday'],
  [4, 'T', 'Thursday'],
  [5, 'F', 'Friday'],
  [6, 'S', 'Saturday'],
];

export function HabitScreen() {
  const { draft } = useDraft();
  const { key } = useLocalSearchParams<{ key?: string }>();
  if (!draft) return <Redirect href={programRoutes.list} />;
  const existing = draft.habits.find((habit) => habit.key === key);
  return <HabitForm program={draft} existing={existing} />;
}

function HabitForm({ program, existing }: { program: ProgramDraft; existing?: HabitDraft }) {
  const { daylight } = useTheme();
  const { colors } = daylight;
  const navigation = useSafeNavigation();
  const { saveHabit, removeHabit } = useDraft();
  const [habit, setHabit] = useState(
    () => existing ?? blankHabit(DAILY_POINTS - totalPoints(program.habits)),
  );
  const [tried, setTried] = useState(false);
  const { ask, dialog } = useConfirm();
  const weeks = program.lengthWeeks;
  const change = (patch: Partial<HabitDraft>) => setHabit((old) => ({ ...old, ...patch }));
  const stages = activeStages(habit, weeks);
  const setStage = (stage: StageDraft, patch: Partial<StageDraft>) =>
    change({ stages: habit.stages.map((item) => (item === stage ? { ...item, ...patch } : item)) });
  const next = nextStageWeek(habit, weeks);
  const problem = habitProblem(habit, weeks);
  const back = () => navigation.backOrReplace(routes.app.index);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DayScreen tabBar={false} testID="habit-form">
          <PageHeader
            title={existing ? existing.name || 'Habit' : 'New habit'}
            subtitle={program.name.trim() ? `Habit in ${program.name.trim()}` : undefined}
            onBack={back}
          />
          <FormCard>
            <View style={{ paddingVertical: 14, gap: 14 }}>
              <TextField
                label="Name"
                formField
                value={habit.name}
                maxLength={40}
                placeholder="For example, Stretch"
                returnKeyType="done"
                onChangeText={(name) => change({ name })}
              />
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Icon"
                style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
              >
                {kinds.map(([kind, label]) => {
                  const selected = habit.kind === kind;
                  return (
                    <DayPressable
                      key={kind}
                      accessibilityRole="radio"
                      accessibilityLabel={label}
                      accessibilityState={{ checked: selected }}
                      onPress={() => change({ kind })}
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 16,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 2,
                        borderColor: selected ? colors.accentStrong : 'transparent',
                      }}
                    >
                      <HabitIcon name={kind} />
                    </DayPressable>
                  );
                })}
              </View>
            </View>
          </FormCard>
          <SectionTitle
            title="Target"
            line="It can change as the weeks go by"
            info="This is what you want to do each day. With an amount or a time, you can tap Add a change to set a new target from a later week."
          />
          <View
            accessibilityRole="radiogroup"
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}
          >
            {targetKinds.map(([targetKind, label]) => (
              <Chip
                key={targetKind}
                role="radio"
                label={label}
                selected={habit.targetKind === targetKind}
                onPress={() => change({ targetKind })}
              />
            ))}
          </View>
          {habit.targetKind === 'amount' ? (
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Unit"
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}
            >
              {(Object.keys(unitLabels) as HabitUnit[]).map((unit) => (
                <Chip
                  key={unit}
                  role="radio"
                  compact
                  label={unitLabels[unit]}
                  selected={habit.unit === unit}
                  onPress={() => change({ unit })}
                />
              ))}
            </View>
          ) : null}
          {habit.targetKind !== 'none' ? (
            <FormCard>
              {stages.map((stage, index) => {
                const until = (stages[index + 1]?.fromWeek ?? weeks + 1) - 1;
                const label = stageLabel(stage.fromWeek, until);
                const before = stages[index - 1];
                return (
                  <View
                    key={index}
                    style={{ borderBottomWidth: 1, borderBottomColor: daylight.layered.divider }}
                  >
                    <FormRow label={label} last>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {habit.targetKind === 'time' ? (
                          <TimeButton
                            label={`Time for ${label.toLowerCase()}`}
                            value={stage.time}
                            onChange={(time) => setStage(stage, { time })}
                          />
                        ) : (
                          <>
                            <TextInput
                              accessibilityLabel={`Amount for ${label.toLowerCase()}, in ${unitLabels[habit.unit]}`}
                              value={stage.amount}
                              keyboardType="number-pad"
                              keyboardAppearance={daylight.mode}
                              maxLength={7}
                              selectTextOnFocus
                              placeholder="0"
                              placeholderTextColor={colors.textTertiary}
                              onChangeText={(amount) => setStage(stage, { amount })}
                              style={[
                                daylight.type.field,
                                {
                                  width: 96,
                                  minHeight: 44,
                                  paddingHorizontal: 12,
                                  borderRadius: 14,
                                  borderWidth: 1.5,
                                  borderColor: colors.fieldBorder,
                                  color: colors.textPrimary,
                                  backgroundColor: colors.surface,
                                  textAlign: 'right',
                                },
                              ]}
                            />
                            <DayText color="textSecondary">{unitLabels[habit.unit]}</DayText>
                          </>
                        )}
                        {before ? (
                          <RoundButton
                            icon="close"
                            tone="soft"
                            accessibilityLabel={`Remove the change in week ${stage.fromWeek}`}
                            onPress={() =>
                              change({ stages: habit.stages.filter((item) => item !== stage) })
                            }
                          />
                        ) : null}
                      </View>
                    </FormRow>
                    {before ? (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingBottom: 8,
                        }}
                      >
                        <DayText variant="support" color="textSecondary">
                          Starts in week
                        </DayText>
                        <Stepper
                          label={`Start week of change ${index}`}
                          value={stage.fromWeek}
                          min={before.fromWeek + 1}
                          max={until}
                          onChange={(fromWeek) => setStage(stage, { fromWeek })}
                        />
                      </View>
                    ) : null}
                  </View>
                );
              })}
              {next ? (
                <DayPressable
                  accessibilityRole="button"
                  accessibilityLabel="Add a change"
                  onPress={() => {
                    const last = stages.at(-1)!;
                    change({ stages: [...stages, { ...last, fromWeek: next }] });
                  }}
                  style={({ pressed }) => ({
                    minHeight: 52,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 7,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Icon name="plus" size={16} strokeWidth={2.2} color="accentStrong" />
                  <DayText variant="label" color="accentStrong">
                    Add a change
                  </DayText>
                </DayPressable>
              ) : null}
            </FormCard>
          ) : null}
          <SectionTitle title="Days" />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {weekdays.map(([number, letter, name]) => {
              const on = habit.weekdays.includes(number);
              return (
                <DayPressable
                  key={number}
                  accessibilityRole="checkbox"
                  accessibilityLabel={name}
                  accessibilityState={{ checked: on }}
                  onPress={() =>
                    change({
                      weekdays: on
                        ? habit.weekdays.filter((day) => day !== number)
                        : [...habit.weekdays, number],
                    })
                  }
                  style={{
                    width: 44,
                    flexShrink: 1,
                    height: 44,
                    borderRadius: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? colors.ink : colors.surfaceMuted,
                  }}
                >
                  <DayText
                    variant="buttonCompact"
                    color={on ? 'onInk' : 'textSecondary'}
                    maxFontSizeMultiplier={1.5}
                  >
                    {letter}
                  </DayText>
                </DayPressable>
              );
            })}
          </View>
          <DayText variant="support" color="textSecondary" style={{ paddingHorizontal: 4 }}>
            A day you turn off is a rest day. It still earns full points.
          </DayText>
          <FormCard>
            <FormRow
              label="Points a day"
              info="You earn these points when you do the habit. All your habits together make 10 points a day, so give more points to what matters most."
            >
              <Stepper
                label="Points"
                value={habit.points}
                min={1}
                max={DAILY_POINTS}
                onChange={(points) => change({ points })}
              />
            </FormRow>
            <SwitchRow
              label="Remind me about this habit"
              caption="A notification on the days you do it"
              info="You get one notification at the time you choose. Nothing comes on rest days, or after you log this habit for the day."
              value={habit.reminderTime !== null}
              onChange={(on) => change({ reminderTime: on ? '09:00' : null })}
            />
            {habit.reminderTime ? (
              <FormRow label="Time" last>
                <TimeButton
                  label="Reminder time"
                  value={habit.reminderTime}
                  onChange={(reminderTime) => change({ reminderTime })}
                />
              </FormRow>
            ) : null}
          </FormCard>
          {existing ? (
            <Button
              label="Remove this habit"
              variant="text"
              onPress={() =>
                ask({
                  title: `Remove “${habit.name.trim() || 'this habit'}”?`,
                  body: 'It is gone from your program once you save the program.',
                  action: 'Remove',
                  run: () => undefined,
                  after: () => {
                    removeHabit(habit.key);
                    back();
                  },
                })
              }
            />
          ) : null}
        </DayScreen>
      </View>
      {dialog}
      <BottomBar>
        {tried && problem ? (
          <DayText variant="label" color="danger" accessibilityRole="alert">
            {problem}
          </DayText>
        ) : null}
        <Button
          label={existing ? 'Done' : 'Add habit'}
          onPress={() => {
            setTried(true);
            if (problem) return;
            saveHabit(habit);
            back();
          }}
        />
      </BottomBar>
    </View>
  );
}

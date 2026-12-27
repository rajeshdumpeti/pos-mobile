import { Redirect, useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import type { NativeStackNavigationProp } from 'expo-router/native-stack';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import {
  BottomSheet,
  Button,
  Chip,
  DayPressable,
  DayScreen,
  DayText,
  Icon,
  SwitchRow,
  TextField,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { notificationPermissionAdapter } from '@/features/notification-permission/platform';
import { isRemindersBuildEnabled } from '@/config/env';
import { promptStore } from '@/features/reminders/storage';
import { NativePicker } from '@/features/today/NativePicker';
import { usePlanning } from '@/features/today/PlanningProvider';
import { pickerDate } from '@/features/today/presentation';
import { localDate, resolveTimeZone } from '@/features/today/time';
import { routes, useSafeNavigation } from '@/navigation';
import { useDraft } from '../DraftProvider';
import { HabitIcon } from '../components/HabitIcon';
import {
  BottomBar,
  FailureBanner,
  FormCard,
  FormRow,
  PageHeader,
  SectionTitle,
  Stepper,
  TimeButton,
  ValueButton,
} from '../components/parts';
import { useProgramActions } from '../data/usePrograms';
import {
  DAILY_POINTS,
  MAX_HABITS,
  MAX_START_AHEAD_DAYS,
  MAX_WEEKS,
  createBody,
  draftTargets,
  editBody,
  endDate,
  habitProblem,
  programProblem,
  shareEvenly,
  totalPoints,
  type ProgramDraft,
} from '../logic/draft';
import { addDays, dayAndDate, planLabel, pointsLabel, shortDate } from '../logic/format';
import { programTemplates } from '../logic/templates';
import { programRoutes } from '../routes';

const LENGTHS = [4, 8, 13];

export function ProgramFormScreen() {
  const { draft } = useDraft();
  // A form with nothing in it (for example after a reload) goes back to the list.
  return draft ? <Form draft={draft} /> : <Redirect href={programRoutes.list} />;
}

function Form({ draft }: { draft: ProgramDraft }) {
  const { daylight } = useTheme();
  const router = useRouter();
  const navigation = useSafeNavigation();
  const native = useNavigation<NativeStackNavigationProp<Record<string, undefined>>>();
  const planning = usePlanning();
  const { changed, update, creationKey } = useDraft();
  const { run, failure } = useProgramActions();
  const zone = resolveTimeZone() ?? 'UTC';
  const today = localDate(new Date(), zone);
  const [picking, setPicking] = useState(false);
  const [custom, setCustom] = useState(!LENGTHS.includes(draft.lengthWeeks));
  const [saving, setSaving] = useState(false);
  /** Why this form may close: it was saved, or the changes were given up. */
  const [leave, setLeave] = useState<'saved' | 'given-up'>();
  const askReminders = useRef(false);
  const [tried, setTried] = useState(false);
  const leaving = useRef<Parameters<typeof native.dispatch>[0] | undefined>(undefined);
  const [asking, setAsking] = useState(false);
  const create = draft.mode === 'create';
  const points = totalPoints(draft.habits);
  const problem = programProblem(draft);

  usePreventRemove(changed && !leave, ({ data }) => {
    leaving.current = data.action;
    setAsking(true);
  });

  const askForReminders = async () => {
    const wanted = draft.checkInTime || draft.habits.some((habit) => habit.reminderTime);
    if (!wanted || !isRemindersBuildEnabled() || (await promptStore.wasShown(planning.account)))
      return false;
    const { authorization } = await notificationPermissionAdapter.check();
    if (authorization !== 'notDetermined') return false;
    await promptStore.markShown(planning.account);
    return true;
  };
  const save = async () => {
    setTried(true);
    if (problem || saving) return;
    setSaving(true);
    const body = createBody(draft, zone);
    const done = create
      ? await run({ type: 'create', body, key: creationKey(body) })
      : await run({ type: 'edit', id: draft.programId!, body: editBody(draft, zone) });
    if (!done) {
      setSaving(false);
      return;
    }
    askReminders.current = await askForReminders().catch(() => false);
    setLeave('saved');
  };
  // Leaves only after the guard above has been taken down.
  useEffect(() => {
    if (leave === 'saved') {
      if (router.canDismiss()) router.dismissTo(programRoutes.home);
      else router.replace(programRoutes.home);
      if (askReminders.current) router.navigate(routes.app.notificationPermission);
    } else if (leave === 'given-up') {
      const action = leaving.current;
      // The sheet finishes closing first.
      const timer = setTimeout(() => action && native.dispatch(action), 450);
      return () => clearTimeout(timer);
    }
  }, [leave, native, router]);
  const setLength = (lengthWeeks: number) => update({ lengthWeeks });
  const template = programTemplates.find((item) => item.code === draft.template);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DayScreen tabBar={false} testID="program-form">
          <PageHeader
            title={create ? 'New program' : 'Edit program'}
            subtitle={
              create
                ? draft.template === 'blank'
                  ? 'Choose your own habits'
                  : `From the ${template?.title} template`
                : 'Changes start today. Earlier days stay as they were.'
            }
            onBack={() => navigation.backOrReplace(routes.app.index)}
          />
          <FailureBanner failure={failure} />
          <FormCard>
            <View style={{ paddingVertical: 14 }}>
              <TextField
                label="Name"
                formField
                value={draft.name}
                maxLength={60}
                placeholder="For example, My spring reset"
                returnKeyType="done"
                onChangeText={(name) => update({ name })}
              />
            </View>
            {create ? (
              <>
                <FormRow label="Starts">
                  <ValueButton
                    value={
                      draft.startDate === today
                        ? `Today, ${shortDate(today)}`
                        : dayAndDate(draft.startDate)
                    }
                    accessibilityLabel="Start date"
                    onPress={() => setPicking(true)}
                  />
                </FormRow>
                <View style={{ paddingVertical: 14, gap: 11 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <DayText variant="label" style={{ fontSize: 16 }}>
                      Length
                    </DayText>
                    <DayText variant="label" color="textSecondary" style={{ fontSize: 14 }}>
                      {`Ends ${shortDate(endDate(draft))}`}
                    </DayText>
                  </View>
                  <View
                    accessibilityRole="radiogroup"
                    style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}
                  >
                    {LENGTHS.map((weeks) => (
                      <Chip
                        key={weeks}
                        role="radio"
                        label={`${weeks} wk`}
                        accessibilityLabel={`${weeks} weeks`}
                        selected={!custom && draft.lengthWeeks === weeks}
                        onPress={() => {
                          setCustom(false);
                          setLength(weeks);
                        }}
                      />
                    ))}
                    <Chip
                      role="radio"
                      label="Other"
                      accessibilityLabel="Another length"
                      selected={custom}
                      onPress={() => setCustom(true)}
                    />
                  </View>
                  {custom ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <DayText color="textSecondary">Weeks</DayText>
                      <Stepper
                        label="Weeks"
                        value={draft.lengthWeeks}
                        min={1}
                        max={MAX_WEEKS}
                        onChange={setLength}
                      />
                    </View>
                  ) : null}
                </View>
              </>
            ) : null}
          </FormCard>
          <SectionTitle
            title="Daily habits"
            line="Tap one to change it"
            info="Every day is worth 10 points, shared between your habits. You can save when they add up to 10."
            trailing={
              <DayText
                variant="label"
                accessibilityLiveRegion="polite"
                color={points === DAILY_POINTS ? 'success' : 'accentStrong'}
                style={{ fontSize: 14 }}
              >
                {`${points} of 10 points`}
              </DayText>
            }
          />
          {draft.habits.length > 0 ? (
            <FormCard>
              {draft.habits.map((habit, index) => {
                const broken = habitProblem(habit, draft.lengthWeeks);
                const line = broken ?? planLabel(draftTargets(habit, draft.lengthWeeks));
                return (
                  <DayPressable
                    key={habit.key}
                    accessibilityRole="button"
                    accessibilityLabel={`${habit.name || 'New habit'}, ${line}, ${pointsLabel(habit.points)}`}
                    onPress={() =>
                      router.navigate({ pathname: programRoutes.habit, params: { key: habit.key } })
                    }
                    style={({ pressed }) => ({
                      minHeight: 60,
                      paddingVertical: 9,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      borderBottomWidth: index === draft.habits.length - 1 ? 0 : 1,
                      borderBottomColor: daylight.layered.divider,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <HabitIcon name={habit.kind} />
                    <View style={{ flex: 1, gap: 1 }}>
                      <DayText variant="label" style={{ fontSize: 16, lineHeight: 21 }}>
                        {habit.name || 'New habit'}
                      </DayText>
                      <DayText variant="support" color={broken ? 'danger' : 'textSecondary'}>
                        {line}
                      </DayText>
                    </View>
                    <DayText variant="label" color="textSecondary" style={{ fontSize: 14 }}>
                      {`${habit.points} pt`}
                    </DayText>
                    <Icon name="chev" size={15} strokeWidth={2.2} color="textSecondary" />
                  </DayPressable>
                );
              })}
            </FormCard>
          ) : null}
          {draft.habits.length > 1 && points !== DAILY_POINTS ? (
            <Button
              label="Share 10 points evenly"
              variant="secondary"
              size="compact"
              onPress={() => update({ habits: shareEvenly(draft.habits) })}
            />
          ) : null}
          {draft.habits.length < MAX_HABITS ? (
            <DayPressable
              accessibilityRole="button"
              accessibilityLabel="Add a habit"
              onPress={() => router.navigate(programRoutes.habit)}
              style={({ pressed }) => ({
                minHeight: 50,
                borderRadius: 24,
                borderWidth: 1.5,
                borderStyle: 'dashed',
                borderColor: daylight.colors.fieldBorder,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Icon name="plus" size={17} strokeWidth={2.2} color="textSecondary" />
              <DayText variant="label" color="textSecondary">
                Add a habit
              </DayText>
            </DayPressable>
          ) : null}
          <FormCard>
            <SwitchRow
              label="Evening reminder"
              caption="One notification to log your day"
              info="At this time the app asks how your day was, so you can log all your habits together. If you already checked in, nothing comes."
              value={draft.checkInTime !== null}
              onChange={(on) => update({ checkInTime: on ? '21:30' : null })}
            />
            {draft.checkInTime ? (
              <FormRow label="Time" last>
                <TimeButton
                  label="Check-in time"
                  value={draft.checkInTime}
                  onChange={(checkInTime) => update({ checkInTime })}
                />
              </FormRow>
            ) : null}
          </FormCard>
        </DayScreen>
      </View>
      <BottomBar>
        {tried && problem ? (
          <DayText variant="label" color="danger" accessibilityRole="alert">
            {problem}
          </DayText>
        ) : null}
        <Button
          label={create ? 'Start program' : 'Save changes'}
          loading={saving}
          onPress={() => void save()}
        />
      </BottomBar>
      {picking ? (
        <NativePicker
          mode="date"
          zone={zone}
          label="Choose the start date"
          value={pickerDate(draft.startDate, zone)}
          onClose={() => setPicking(false)}
          onConfirm={(value) => {
            const chosen = localDate(value, zone);
            const last = addDays(today, MAX_START_AHEAD_DAYS);
            // A program can start today or later. An earlier choice becomes today.
            update({ startDate: chosen < today ? today : chosen > last ? last : chosen });
          }}
        />
      ) : null}
      <BottomSheet
        visible={asking}
        accessibilityLabel="Leave without saving?"
        glass
        onRequestClose={() => setAsking(false)}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          Leave without saving?
        </DayText>
        <DayText color="textSecondary">Your changes will be lost.</DayText>
        <Button
          label="Keep editing"
          onPress={() => {
            leaving.current = undefined;
            setAsking(false);
          }}
        />
        <Button
          label="Leave"
          variant="text"
          onPress={() => {
            setAsking(false);
            setLeave('given-up');
          }}
        />
      </BottomSheet>
    </View>
  );
}

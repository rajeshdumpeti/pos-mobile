import { useState } from 'react';
import { Banner, BottomSheet, DayText, useConfirm } from '@/design-system/daylight';
import { BodyFields, GoalFields, HoursFields } from '@/features/onboarding/components/fields';
import { useOnboarding } from '@/features/onboarding/data/useOnboarding';
import { keepHours } from '@/features/onboarding/data/useReminderStep';
import {
  activityWords,
  bodyLine,
  defaultUnitSystem,
  goalWords,
  hoursLine,
} from '@/features/onboarding/logic/about';
import type { AboutYou, AboutYouChange } from '@/features/onboarding/types';
import { reminderSettings } from '@/features/reminders/settings';
import { usePlanning } from '@/features/today/PlanningProvider';
import { Action, Row, RowCard } from '@/features/workout/components/parts';
import { CHANGE_LATER, OfflineBanner, Page, Small, useSay } from '../components/Page';
import { useProfile } from '../data/useProfile';

type Part = 'body' | 'goal' | 'hours';
const titles: Record<Part, string> = {
  body: 'Height, weight and age',
  goal: 'Your goal',
  hours: 'Your day',
};
const nothing = {
  height_mm: null,
  weight_grams: null,
  birth_year: null,
  main_goal: null,
  activity_level: null,
  wake_minute: null,
  sleep_minute: null,
} satisfies AboutYouChange;

/** What the person told us in onboarding. Everything can be changed or taken away. */
export function AboutYouScreen() {
  const { account } = usePlanning();
  const { profile } = useProfile();
  const { data, broken, offline, refresh, save, attempt, busy, failure, forgive } = useOnboarding();
  const { say, toast } = useSay();
  const { ask, dialog } = useConfirm();
  const [open, setOpen] = useState<Part>();
  // The part stays while its sheet leaves, so the sheet doesn't jump.
  const [part, setPart] = useState<Part>('body');
  const [draft, setDraft] = useState<AboutYouChange>({});
  const about: Partial<AboutYou> = data?.about_you ?? {};
  const unit = profile?.weight_unit
    ? profile.weight_unit === 'lb'
      ? 'imperial'
      : 'metric'
    : (data?.unit_preference.value ?? defaultUnitSystem());
  const off = offline || !data;
  const show = (next: Part) => {
    forgive();
    setDraft({});
    setPart(next);
    setOpen(next);
  };
  const keep = async () => {
    if (Object.keys(draft).length && !(await attempt(() => save({ about_you: draft })))) return;
    const { wake_minute: wake, sleep_minute: sleep } = { ...about, ...draft };
    if (part === 'hours' && wake != null && sleep != null)
      await keepHours(account, wake, sleep, about.wake_minute);
    setOpen(undefined);
    if (Object.keys(draft).length) say('Saved');
  };
  const forget = () =>
    ask({
      title: 'Delete these answers?',
      body: 'Height, weight, age, your goal and your day. Your plans and records stay.',
      action: 'Delete',
      run: async () => {
        if (!(await attempt(() => save({ about_you: nothing }))))
          return 'That didn’t work. Please try again.';
        await reminderSettings.change(account, { sleep: undefined });
        say('Deleted');
      },
    });
  const shown = { ...about, ...draft } as Partial<AboutYou>;
  const change = (answer: AboutYouChange) => setDraft((now) => ({ ...now, ...answer }));
  const goal = [
    about.main_goal ? goalWords[about.main_goal].label : '',
    about.activity_level ? activityWords[about.activity_level] : '',
  ];
  const filled = Object.keys(nothing).some((key) => about[key as keyof typeof nothing] != null);
  const fields = { about: shown, onChange: change };
  return (
    <Page title="About you" toast={toast} testID="profile-about">
      {offline ? (
        <OfflineBanner>{CHANGE_LATER}</OfflineBanner>
      ) : broken ? (
        <Banner
          variant="error"
          message="We couldn’t load this."
          actionLabel="Try again"
          onAction={refresh}
        />
      ) : null}
      <RowCard>
        <Row
          icon="user"
          title={titles.body}
          line={data ? bodyLine(about, unit, new Date()) || 'Not given' : undefined}
          disabled={off}
          onPress={() => show('body')}
        />
        <Row
          icon="target"
          tone="success"
          title={titles.goal}
          line={data ? goal.filter(Boolean).join('. ') || 'Not chosen' : undefined}
          disabled={off}
          onPress={() => show('goal')}
        />
        <Row
          icon="moon"
          tone="dusk"
          title={titles.hours}
          line={data ? hoursLine(about) || 'Not set' : undefined}
          disabled={off}
          last
          onPress={() => show('hours')}
        />
      </RowCard>
      <Small>
        Weight and age only make your first training weights lighter. Other users can’t see this.
      </Small>
      {filled ? (
        <Action
          kind="danger"
          icon="trash"
          label="Delete these answers"
          disabled={off || busy}
          onPress={forget}
        />
      ) : null}
      {dialog}
      <BottomSheet
        visible={Boolean(open)}
        glass
        accessibilityLabel={titles[part]}
        onRequestClose={() => setOpen(undefined)}
      >
        <DayText variant="cardTitle" accessibilityRole="header">
          {titles[part]}
        </DayText>
        {part === 'body' ? (
          <BodyFields {...fields} unit={unit} />
        ) : part === 'goal' ? (
          <GoalFields {...fields} />
        ) : (
          <HoursFields {...fields} />
        )}
        {failure ? <Banner variant="error" alert message={failure.message} /> : null}
        <Action kind="primary" label="Save" busy={busy} onPress={() => void keep()} />
        <Action label="Cancel" disabled={busy} onPress={() => setOpen(undefined)} />
      </BottomSheet>
    </Page>
  );
}

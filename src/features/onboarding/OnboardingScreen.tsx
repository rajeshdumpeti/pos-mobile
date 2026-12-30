import { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Banner,
  DayText,
  GlassCard,
  RestoringScreen,
  SunArcMark,
  useConfirm,
} from '@/design-system/daylight';
import { AuthSun } from '@/features/auth/components/AuthSun';
import { Shake, useShake } from '@/features/auth/components/Shake';
import { useAuthenticationCapabilities } from '@/features/auth/integration';
import { useSession } from '@/features/auth/session';
import { AvoidFields } from '@/features/food/components/AvoidFields';
import { GoalFields as FoodGoalFields } from '@/features/food/components/GoalFields';
import { SAFETY } from '@/features/food/components/words';
import { suggestProtein } from '@/features/food/logic/goals';
import { Appear } from '@/features/workout/components/Appear';
import { Action, Row, RowCard } from '@/features/workout/components/parts';
import { routes } from '@/navigation';
import { BodyFields, GoalFields, HoursFields, PartPicker, UnitChoice } from './components/fields';
import { ReminderFields } from './components/ReminderFields';
import { Said, Scaffold } from './components/Scaffold';
import { TourPage, isTour, tourWords } from './components/tour';
import { keepHours, useReminderStep } from './data/useReminderStep';
import { useFoodStep } from './data/useFoodStep';
import { useOnboarding } from './data/useOnboarding';
import {
  bodyLine,
  defaultUnitSystem,
  goalWords,
  hoursLine,
  partWords,
  sleepScale,
  wakeScale,
} from './logic/about';
import { buildFeatures } from './logic/features';
import { flowFor, lifePartsFor, openStep, partsOf, tourFor, type StepId } from './logic/steps';
import type { AboutYou, AboutYouChange, OnboardingResource, UnitSystem } from './types';

/** From the first sign-in to Today. The server remembers every finished page. */
export function OnboardingScreen() {
  const session = useSession();
  const onboarding = useOnboarding(session.status === 'signedIn');
  const { data, broken, offline, refresh } = onboarding;
  const { askToLeave, dialog } = useLeave();
  if (session.status !== 'signedIn') return null;
  if (data)
    return (
      <Pages
        saved={data}
        onboarding={onboarding}
        account={session.account.accountId}
        name={session.account.displayName?.trim().split(/\s+/)[0]}
      />
    );
  if (!broken)
    return <RestoringScreen accessibilityLabel="Opening your setup" text="One moment…" />;
  return (
    <Scaffold
      page="broken"
      centered
      art={<SunArcMark width={150} sunAt={0.2} />}
      title={offline ? 'You’re offline' : 'This is on our side'}
      line={
        offline
          ? 'We go on as soon as you’re back. Your answers are safe.'
          : 'Your answers are safe. Please try again in a moment.'
      }
      at={1}
      of={1}
      foot={
        <>
          <Action kind="primary" label="Try again" onPress={refresh} />
          <Action label="Log out" onPress={askToLeave} />
          {dialog}
        </>
      }
    />
  );
}

/** For somebody who used the wrong account. */
function useLeave() {
  const { session } = useAuthenticationCapabilities();
  const client = useQueryClient();
  const { ask, dialog } = useConfirm();
  return {
    dialog,
    askToLeave: () =>
      ask({
        title: 'Log out here?',
        body: 'Sign in again and you go on at the same place.',
        action: 'Log out',
        keep: 'Stay here',
        icon: 'out',
        // The page goes away with the session. Its safe storage may not answer: it is over anyway.
        run: () =>
          session
            .logout()
            .catch(() => undefined)
            .then(() => client.clear()),
      }),
  };
}

function Pages({
  saved,
  onboarding,
  account,
  name,
}: {
  saved: OnboardingResource;
  onboarding: ReturnType<typeof useOnboarding>;
  account: string;
  name?: string;
}) {
  const router = useRouter();
  const { save, complete, attempt, busy, failure, forgive } = onboarding;
  const features = useMemo(buildFeatures, []);
  // What the person sees and changes. It is filled once; after that only taps change it.
  const [about, setAbout] = useState<Partial<AboutYou>>(saved.about_you);
  const [unit, setUnit] = useState<UnitSystem>(
    () => saved.unit_preference.value ?? defaultUnitSystem(),
  );
  const chosen = about.chosen_parts ?? [];
  const flow = flowFor(features, chosen);
  const [step, setStep] = useState<StepId>(() => openStep(flow, saved.finished_steps));
  /** Opened from the last page to change one thing, so it goes back there. */
  const [single, setSingle] = useState(false);
  const [why, setWhy] = useState(false);
  const [missing, setMissing] = useState<string>();
  const [refused, setRefused] = useState(false);
  const { count, shake } = useShake(failure);
  const food = useFoodStep(account, flow.includes('food') && saved.finished_steps.includes('food'));
  const reminders = useReminderStep(account);
  const { askToLeave, dialog } = useLeave();
  const at = Math.max(0, flow.indexOf(step));

  const show = (next: StepId) => {
    forgive();
    setMissing(undefined);
    setWhy(false);
    setRefused(false);
    setStep(next);
  };
  const goOn = () => {
    show(single ? 'ready' : (flow[at + 1] ?? 'ready'));
    setSingle(false);
  };
  const back = () => {
    show(single ? 'ready' : (flow[at - 1] ?? 'welcome'));
    setSingle(false);
  };
  const change = (answer: AboutYouChange) => {
    setMissing(undefined);
    setAbout((now) => ({ ...now, ...answer }) as Partial<AboutYou>);
  };
  /** The page is saved first. If that fails, it stays and says why. */
  const keep = async (answer?: AboutYouChange, more: object = {}) => {
    const works = await attempt(() =>
      save({ finished_steps: [step], ...(answer ? { about_you: answer } : {}), ...more }),
    );
    if (works) goOn();
  };
  /**
   * Pages without an answer never make anybody wait. A save that fails here costs nothing: the
   * page would only be shown once more.
   */
  const pass = (steps: StepId[] = [step], next?: StepId) => {
    void save({ finished_steps: steps }).catch(() => undefined);
    if (next) show(next);
    else goOn();
  };
  const need = (words: string) => {
    setMissing(words);
    shake();
  };
  const finish = async () => {
    const done = await attempt(async () => {
      await save({
        finished_steps: flow,
        // Whoever skipped the question gets what the phone's region uses.
        ...(saved.unit_preference.confirmed
          ? {}
          : { unit_system: unit, unit_system_confirmed: true }),
      });
      await complete();
    });
    if (done) router.replace(routes.app.index);
  };

  const trouble = missing ? (
    <Banner variant="error" alert message={missing} />
  ) : failure ? (
    <Banner
      variant={failure.kind === 'offline' ? 'notice' : 'error'}
      alert
      message={failure.message}
    />
  ) : null;
  const next = (onPress: () => void, label = 'Continue') => (
    <Action kind="primary" label={failure ? 'Try again' : label} busy={busy} onPress={onPress} />
  );
  const frame = {
    page: step,
    at: at + 1,
    of: flow.length,
    onBack: at > 0 && !busy ? back : undefined,
  };
  const skip = { label: 'Skip', disabled: busy, onPress: () => void pass() };

  if (isTour(step))
    return (
      <Scaffold
        {...frame}
        {...tourWords[step]}
        side={{
          label: 'Skip tour',
          onPress: () => pass(tourFor(features, chosen), 'body'),
        }}
        foot={next(() => pass(), flow[at + 1] === 'body' ? 'Set it up for me' : 'Continue')}
      >
        <TourPage page={step} parts={lifePartsFor(features, chosen)} unit={unit} />
      </Scaffold>
    );

  switch (step) {
    case 'welcome':
      return (
        <Scaffold
          {...frame}
          centered
          art={<AuthSun from={0} to={0.5} width={190} />}
          title="Your whole day in one app"
          line={`Welcome${name ? `, ${name}` : ''}. Your plans and what is good for you live here together. POS remembers them for you.`}
          side={{ label: 'Log out', onPress: askToLeave }}
          foot={
            <>
              {next(() => pass(), 'Let’s start')}
              <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
                About 2 minutes. You can skip anything.
              </DayText>
              {dialog}
            </>
          }
        />
      );
    case 'use':
      return (
        <Scaffold
          {...frame}
          title="What do you want to use?"
          line="I show you these first. Everything else is still there when you need it."
          side={skip}
          foot={
            <>
              {trouble}
              {next(() =>
                chosen.length
                  ? void keep({ chosen_parts: chosen })
                  : need('Pick at least one, or tap Skip.'),
              )}
            </>
          }
        >
          <Shake count={count}>
            <PartPicker
              parts={partsOf(features)}
              chosen={chosen}
              onChange={(parts) => change({ chosen_parts: parts })}
            />
          </Shake>
        </Scaffold>
      );
    case 'body':
      return (
        <Scaffold
          {...frame}
          title="A little about you"
          line="So the numbers in POS fit you, not somebody else."
          side={skip}
          foot={
            <>
              {trouble}
              {next(
                () =>
                  void keep(
                    {
                      height_mm: about.height_mm,
                      weight_grams: about.weight_grams,
                      birth_year: about.birth_year,
                    },
                    { unit_system: unit, unit_system_confirmed: true },
                  ),
              )}
              <Action
                label="I’d rather not say"
                disabled={busy}
                onPress={() => {
                  const none = { height_mm: null, weight_grams: null, birth_year: null };
                  change(none);
                  void keep(none, { unit_system: unit, unit_system_confirmed: true });
                }}
              />
            </>
          }
        >
          <Appear order={2}>
            <GlassCard radius={26} style={{ padding: 16, gap: 22 }}>
              <UnitChoice unit={unit} onChange={setUnit} />
              <BodyFields about={about} unit={unit} onChange={change} />
            </GlassCard>
          </Appear>
          {why ? (
            <Said
              words={[
                features.workout
                  ? 'Weight and age keep your first training weights from being too heavy.'
                  : '',
                features.food
                  ? 'Weight and height give you a first idea for your protein goal in Food.'
                  : 'Height is for Food, when it comes.',
              ]
                .filter(Boolean)
                .join(' ')}
              more="Other users can’t see it. Change or delete it any time in Profile."
            />
          ) : (
            <Action label="Why do you ask?" onPress={() => setWhy(true)} />
          )}
        </Scaffold>
      );
    case 'goal':
      return (
        <Scaffold
          {...frame}
          title="What is your goal?"
          line="Pick the one that matters most right now."
          side={skip}
          foot={
            <>
              {trouble}
              {next(() =>
                about.main_goal || about.activity_level
                  ? void keep({
                      main_goal: about.main_goal,
                      activity_level: about.activity_level,
                    })
                  : need('Pick one, or tap Skip.'),
              )}
            </>
          }
        >
          <Shake count={count}>
            <GoalFields about={about} onChange={change} />
          </Shake>
        </Scaffold>
      );
    case 'food':
      return (
        <Scaffold
          {...frame}
          title="Your food goals"
          line="Then your plates know when they are full. You can change them any time in Food."
          side={skip}
          foot={
            <>
              {trouble}
              {next(() => {
                if (!food.check()) return need('Please check your goals above, or tap Skip.');
                void attempt(food.save).then((works) => (works ? keep() : undefined));
              })}
            </>
          }
        >
          <Shake count={count}>
            <GlassCard radius={26} style={{ padding: 18, gap: 18 }}>
              <FoodGoalFields
                texts={food.texts}
                problems={food.problems}
                protein={suggestProtein(about)}
                onChange={(key, text) => {
                  setMissing(undefined);
                  food.change(key, text);
                }}
              />
            </GlassCard>
          </Shake>
          <GlassCard radius={26} style={{ padding: 18, gap: 12 }}>
            <AvoidFields avoided={food.avoided} onChange={food.avoid} />
          </GlassCard>
          <DayText variant="support" color="textSecondary">
            {SAFETY}
          </DayText>
        </Scaffold>
      );
    case 'hours': {
      const wake = about.wake_minute ?? wakeScale.start;
      const sleep = about.sleep_minute ?? sleepScale.start;
      return (
        <Scaffold
          {...frame}
          title="When does your day start and end?"
          line="Good morning comes when you wake up, and POS never reminds you of water while you sleep."
          side={skip}
          foot={
            <>
              {trouble}
              {next(() => {
                change({ wake_minute: wake, sleep_minute: sleep });
                void keepHours(account, wake, sleep, saved.about_you.wake_minute);
                void keep({ wake_minute: wake, sleep_minute: sleep });
              })}
            </>
          }
        >
          <View style={{ alignItems: 'center', paddingVertical: 8 }}>
            <AuthSun to={Math.min(0.95, Math.max(0.05, wake / 1440))} width={150} />
          </View>
          <Appear order={2}>
            <GlassCard radius={26} style={{ padding: 16 }}>
              {/* Shown as they are saved: most people only tap Continue here. */}
              <HoursFields about={{ wake_minute: wake, sleep_minute: sleep }} onChange={change} />
            </GlassCard>
          </Appear>
        </Scaffold>
      );
    }
    case 'reminders': {
      const { on, blocked } = reminders;
      const words = on.length ? `Continue with ${on.length}` : 'Continue without reminders';
      return (
        <Scaffold
          {...frame}
          title="What should POS remind you of?"
          line="You decide. Switch on only what helps you."
          side={skip}
          foot={
            <>
              {trouble}
              {refused ? (
                <Banner
                  variant="notice"
                  icon="bell"
                  message="That’s okay. POS works without reminders."
                  detail="To switch them on later: Profile, Notifications."
                />
              ) : null}
              {next(
                () => {
                  if (refused) return void keep();
                  void reminders.keep().then((allowed) => (allowed ? keep() : setRefused(true)));
                },
                refused ? 'Continue' : words,
              )}
            </>
          }
        >
          {blocked ? (
            <Banner
              variant="notice"
              icon="bell"
              message="Your phone blocks messages from POS."
              actionLabel="Settings"
              onAction={() => void Linking.openSettings().catch(() => undefined)}
            />
          ) : null}
          {reminders.ready ? (
            <ReminderFields
              kinds={reminders.kinds}
              on={on}
              shown={reminders.shown}
              onTurn={reminders.turn}
              onAll={reminders.all}
            />
          ) : null}
        </Scaffold>
      );
    }
    case 'ready': {
      const lines: {
        to: StepId;
        icon: 'grid' | 'user' | 'target' | 'meal' | 'moon' | 'bell';
        title: string;
        line: string;
      }[] = [
        {
          to: 'use',
          icon: 'grid',
          title: 'What you use',
          line: chosen.map((part) => partWords[part].label).join(', ') || 'Everything',
        },
        {
          to: 'body',
          icon: 'user',
          title: 'About you',
          line: bodyLine(about, unit, new Date()) || 'Not given',
        },
        {
          to: 'goal',
          icon: 'target',
          title: 'Your goal',
          line: about.main_goal ? goalWords[about.main_goal].label : 'Not chosen',
        },
        {
          to: 'food',
          icon: 'meal',
          title: 'Food goals',
          line: food.saved ? `${food.saved.protein_goal_grams} g protein a day` : 'Not set yet',
        },
        { to: 'hours', icon: 'moon', title: 'Your day', line: hoursLine(about) || 'Not set' },
        {
          to: 'reminders',
          icon: 'bell',
          title: 'Reminders',
          line: !reminders.on.length
            ? 'See and change them'
            : reminders.silent
              ? 'Your phone blocks them'
              : `${reminders.on.length} on`,
        },
      ];
      const shown = lines.filter(({ to }) => flow.includes(to));
      return (
        <Scaffold
          {...frame}
          title={name ? `${name}, POS is ready` : 'POS is ready'}
          line="This is how you set it up. Tap a line to change it."
          art={<AuthSun from={0.1} to={0.5} width={140} />}
          foot={
            <>
              {trouble}
              {next(() => void finish(), 'Open my day')}
            </>
          }
        >
          <Appear order={2}>
            <RowCard>
              {shown.map(({ to, icon, title, line }, index) => (
                <Row
                  key={to}
                  icon={icon}
                  title={title}
                  line={line}
                  last={index === shown.length - 1}
                  onPress={() => {
                    show(to);
                    setSingle(true);
                  }}
                />
              ))}
            </RowCard>
          </Appear>
          <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
            You find it again in Profile.
          </DayText>
        </Scaffold>
      );
    }
  }
}

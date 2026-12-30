import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import {
  Banner,
  Chip,
  DayScreen,
  DayText,
  GlassCard,
  Icon,
  SwitchRow,
} from '@/design-system/daylight';
import { usePlanning } from '@/features/today/PlanningProvider';
import { Action, BottomBar, PageHeader } from '@/features/workout/components/parts';
import { routes, useSafeNavigation } from '@/navigation';
import { useFood } from '../FoodContext';
import { GoalFields, type GoalTexts } from '../components/GoalFields';
import { Plate } from '../components/Plate';
import { ESTIMATES, SAFETY } from '../components/words';
import { foodKeys } from '../data/keys';
import { foodService } from '../data/service';
import { goalKeys, goalProblem, readGoal, suggestProtein, type GoalKey } from '../logic/goals';
import type { Avoided } from '../types';

const foods: readonly (readonly [Avoided, string])[] = [
  ['meat', 'All meat'],
  ['beef', 'Beef'],
  ['pork', 'Pork'],
  ['fish', 'Fish'],
  ['eggs', 'Eggs'],
  ['dairy', 'Dairy'],
  ['nuts', 'Nuts'],
  ['gluten', 'Gluten'],
];
/** Pictures only: what a filled plate looks like. */
const examples = [
  { goal: 3, slices: ['egg', 'chicken'] },
  { goal: 3, slices: ['bread', 'banana'] },
  { goal: 3, slices: ['beans', 'fruit'] },
];

/** Goals come first: without them there is no Food page. Later they change here. */
export function GoalsScreen() {
  const { overview, off } = useFood();
  if (off) return <Redirect href={routes.app.life} />;
  return overview ? <Goals key={String(Boolean(overview.settings))} /> : <Loading />;
}
function Loading() {
  const navigation = useSafeNavigation();
  const { offline } = useFood();
  return (
    <DayScreen tabBar={false}>
      <PageHeader title="Your goals" onBack={() => navigation.backOrReplace(routes.app.index)} />
      <DayText color="textSecondary">
        {offline ? 'No signal. Your goals need one.' : 'One moment'}
      </DayText>
    </DayScreen>
  );
}

function Goals() {
  const navigation = useSafeNavigation();
  const planning = usePlanning();
  const { overview, saveSettings, offline } = useFood();
  const saved = overview?.settings;
  const first = !saved;
  const about = useQuery({
    queryKey: foodKeys.about(planning.account),
    enabled: !offline,
    retry: false,
    networkMode: 'always',
    staleTime: 60_000,
    queryFn: ({ signal }) => foodService.aboutYou(planning.credential(), signal),
  });
  const [texts, setTexts] = useState<GoalTexts>({
    calories: saved ? String(saved.calorie_goal) : '',
    protein: saved ? String(saved.protein_goal_grams) : '',
    fiber: saved ? String(saved.fiber_goal_grams) : '',
  });
  const [problems, setProblems] = useState<Partial<Record<GoalKey, string>>>({});
  const [hidden, setHidden] = useState(saved?.are_calories_hidden ?? false);
  const [avoided, setAvoided] = useState<readonly Avoided[]>(saved?.avoided ?? []);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string>();
  const back = () => navigation.backOrReplace(routes.app.index);
  const save = async () => {
    const found = Object.fromEntries(
      goalKeys.flatMap((key) => {
        const problem = goalProblem(key, texts[key]);
        return problem ? [[key, problem]] : [];
      }),
    );
    setProblems(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    const problem = await saveSettings({
      calorie_goal: readGoal(texts.calories)!,
      protein_goal_grams: readGoal(texts.protein)!,
      fiber_goal_grams: readGoal(texts.fiber)!,
      are_calories_hidden: hidden,
      avoided: [...avoided],
      favorites: saved?.favorites ?? [],
    });
    setBusy(false);
    setWrong(problem);
    // The first time the Food page takes this place by itself.
    if (!problem && !first) back();
  };
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <View style={{ flex: 1 }}>
        <DayScreen tabBar={false} testID="food-goals">
          <PageHeader title={first ? 'Food' : 'Your goals'} onBack={back} />
          {first ? (
            <View style={{ alignItems: 'center', gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {examples.map(({ goal, slices }) => (
                  <Plate
                    key={slices[0]}
                    goal={goal}
                    slices={slices.map((picture) => ({ id: picture, picture, value: 1 }))}
                  />
                ))}
              </View>
              <DayText
                variant="cardTitle"
                accessibilityRole="header"
                style={{ textAlign: 'center' }}
              >
                First, set your goals
              </DayText>
              <DayText color="textSecondary" style={{ textAlign: 'center' }}>
                Then your plates know when they are full. You can change them any time.
              </DayText>
            </View>
          ) : null}
          <GlassCard style={{ padding: 18, gap: 18 }}>
            <GoalFields
              texts={texts}
              problems={problems}
              protein={suggestProtein(about.data)}
              onChange={(key, text) => {
                setTexts((old) => ({ ...old, [key]: text }));
                setProblems((old) => ({ ...old, [key]: undefined }));
              }}
            />
          </GlassCard>
          <GlassCard style={{ paddingHorizontal: 18, paddingVertical: 8 }}>
            <SwitchRow
              label="Show calories"
              caption="Off hides calories everywhere in Food. Your goal is kept."
              value={!hidden}
              onChange={(shown) => setHidden(!shown)}
            />
          </GlassCard>
          <GlassCard style={{ padding: 18, gap: 12 }}>
            <View style={{ gap: 2 }}>
              <DayText variant="label" accessibilityRole="header">
                What do you not eat?
              </DayText>
              <DayText variant="support" color="textSecondary">
                Then the Coach does not suggest it. This is no allergy check.
              </DayText>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {foods.map(([key, label]) => (
                <Chip
                  key={key}
                  role="checkbox"
                  label={label}
                  selected={avoided.includes(key)}
                  onPress={() =>
                    setAvoided((old) =>
                      old.includes(key) ? old.filter((one) => one !== key) : [...old, key],
                    )
                  }
                />
              ))}
            </View>
          </GlassCard>
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 4 }}>
            <Icon name="info" size={18} color="textSecondary" />
            <DayText variant="support" color="textSecondary" style={{ flex: 1 }}>
              {SAFETY}
            </DayText>
          </View>
        </DayScreen>
      </View>
      <BottomBar>
        {wrong ? <Banner variant="error" alert message={wrong} /> : null}
        {Object.values(problems).some(Boolean) ? (
          <DayText
            variant="support"
            color="danger"
            accessibilityRole="alert"
            style={{ textAlign: 'center' }}
          >
            Please check your goals above.
          </DayText>
        ) : first ? (
          <DayText variant="support" color="textSecondary" style={{ textAlign: 'center' }}>
            {ESTIMATES}
          </DayText>
        ) : null}
        <Action
          kind="primary"
          label={first ? 'Start with Food' : 'Save goals'}
          busy={busy}
          onPress={() => void save()}
        />
      </BottomBar>
    </KeyboardAvoidingView>
  );
}

import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import {
  DayScreen,
  DayText,
  GlassCard,
  ProgressBar,
  daylightSpacing,
  type DaylightIconName,
} from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes, useSafeNavigation } from '@/navigation';
import { usePlanDraft } from '../PlanDraftProvider';
import { Appear } from '../components/Appear';
import { PageHeader, Tile, type Tone } from '../components/parts';
import { Touch } from '../components/Touch';
import { WeekStrip } from '../components/WeekStrip';
import { useAboutYou, useFirstUnit, useWorkout } from '../data/useWorkout';
import { bodyShare } from '../logic/exercises';
import { goalFrom, makePlan, questions, trainingDays, type Answers } from '../logic/planMaker';
import { workoutRoutes } from '../routes';

const SEEN_MS = 320;

/** Four questions, one at a time. The answers make the plan on this phone, nothing is sent. */
export function QuestionsScreen() {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const { overview } = useWorkout();
  const firstUnit = useFirstUnit(!overview?.plan);
  const about = useAboutYou();
  const { begin } = usePlanDraft();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const question = questions[step]!;
  // The goal from onboarding is already marked, and one tap says yes to it.
  const chosen =
    answers[question.key] ?? (question.key === 'goal' ? goalFrom(about?.main_goal) : undefined);
  const last = step === questions.length - 1;
  const { fontScale } = useWindowDimensions();
  // Four short answers stand in two rows. Three get the whole width, and so does large text.
  const pairs = question.options.length === 4 && fontScale <= 1.3;
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  /** One tap answers and goes on. The answer is seen for a moment first. */
  const choose = (value: Answers[keyof Answers]) => {
    const next = { ...answers, [question.key]: value };
    setAnswers(next);
    clearTimeout(wait.current);
    wait.current = setTimeout(() => {
      if (!last) return setStep(step + 1);
      const plan = overview?.plan;
      const made = makePlan(
        next as Answers,
        plan?.weight_unit ?? firstUnit,
        bodyShare(about, new Date().getFullYear()),
      );
      begin(plan ? { ...made, mode: 'again', version: plan.version } : made);
      router.navigate(workoutRoutes.plan);
    }, SEEN_MS);
  };
  const back = () => {
    clearTimeout(wait.current);
    if (step > 0) setStep(step - 1);
    else navigation.backOrReplace(routes.app.index);
  };
  return (
    <DayScreen tabBar={false} testID="workout-questions">
      <PageHeader
        title="Make me a plan"
        line={`Question ${step + 1} of ${questions.length}`}
        onBack={back}
      />
      <ProgressBar
        value={(step + 1) / questions.length}
        height={6}
        accessibilityLabel="Questions"
        valueText={`${step + 1} of ${questions.length}`}
      />
      <Appear key={question.key} style={{ gap: 16 }}>
        <DayText
          variant="title"
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={{ marginTop: 6, paddingHorizontal: 2, fontSize: 26, lineHeight: 32 }}
        >
          {question.title}
        </DayText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {question.options.map((option) => (
            <Answer
              key={option.value}
              wide={!pairs}
              label={option.label}
              line={option.line}
              icon={option.icon}
              tone={option.tone}
              days={typeof option.value === 'number' ? option.value : undefined}
              selected={chosen === option.value}
              onPress={() => choose(option.value)}
            />
          ))}
        </View>
      </Appear>
    </DayScreen>
  );
}

function Answer({
  wide,
  label,
  line,
  icon,
  tone,
  days,
  selected,
  onPress,
}: {
  /** Over the whole width, with the picture beside the words. */
  wide: boolean;
  label: string;
  line: string;
  icon?: DaylightIconName;
  tone?: Tone;
  /** How many days a week: a big number and its week instead of a picture. */
  days?: 2 | 3 | 4 | 5;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme().daylight;
  const { width } = useWindowDimensions();
  const side = Math.floor((width - 2 * daylightSpacing.screen - 12) / 2);
  return (
    <GlassCard radius={26} style={{ width: wide ? width - 2 * daylightSpacing.screen : side }}>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${line}`}
        accessibilityHint="Goes on to the next question"
        accessibilityState={{ selected }}
        onPress={onPress}
        radius={26}
        style={{
          minHeight: wide ? 96 : Math.round(side * 0.92),
          padding: 16,
          gap: 14,
          borderWidth: 2,
          borderColor: selected ? colors.accent : 'transparent',
          backgroundColor: selected ? colors.accentSoft : 'transparent',
          ...(wide
            ? { flexDirection: 'row', alignItems: 'center' }
            : { justifyContent: 'space-between' }),
        }}
      >
        {days ? (
          <DayText
            variant="display"
            maxFontSizeMultiplier={1.3}
            style={{ fontSize: 42, lineHeight: 46 }}
          >
            {String(days)}
          </DayText>
        ) : icon ? (
          <Tile icon={icon} tone={tone} large />
        ) : null}
        <View style={{ gap: days ? 9 : 3, flex: wide ? 1 : undefined }}>
          {days ? (
            <WeekStrip small days={trainingDays[days].map((weekday) => ({ weekday }))} />
          ) : (
            <DayText variant="label" style={{ fontSize: 17, lineHeight: 22 }}>
              {label}
            </DayText>
          )}
          <DayText variant="support" color="textSecondary">
            {line}
          </DayText>
        </View>
      </Touch>
    </GlassCard>
  );
}

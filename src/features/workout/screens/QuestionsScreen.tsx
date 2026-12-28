import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { DayScreen, DayText, Icon, ProgressBar } from '@/design-system/daylight';
import { useTheme } from '@/design-system/theme';
import { routes, useSafeNavigation } from '@/navigation';
import { usePlanDraft } from '../PlanDraftProvider';
import { Appear } from '../components/Appear';
import { Action, BottomBar, PageHeader, Row, RowCard } from '../components/parts';
import { useFirstUnit, useWorkout } from '../data/useWorkout';
import { makePlan, questions, type Answers } from '../logic/planMaker';
import { workoutRoutes } from '../routes';

function Dot({ on }: { on: boolean }) {
  const { colors } = useTheme().daylight;
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: on ? 0 : 2,
        borderColor: colors.circleRing,
        backgroundColor: on ? colors.ink : 'transparent',
      }}
    >
      {on ? <Icon name="check" size={14} strokeWidth={3.2} color="onInk" /> : null}
    </View>
  );
}

/** Four questions, one at a time. The answers make the plan on this phone, nothing is sent. */
export function QuestionsScreen() {
  const router = useRouter();
  const navigation = useSafeNavigation();
  const { overview } = useWorkout();
  const firstUnit = useFirstUnit(!overview?.plan);
  const { begin } = usePlanDraft();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const question = questions[step]!;
  const chosen = answers[question.key];
  const last = step === questions.length - 1;
  const next = () => {
    if (!last) return setStep(step + 1);
    const plan = overview?.plan;
    const made = makePlan(answers as Answers, plan?.weight_unit ?? firstUnit);
    begin(plan ? { ...made, mode: 'again', version: plan.version } : made);
    router.navigate(workoutRoutes.plan);
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DayScreen tabBar={false} testID="workout-questions">
          <PageHeader
            title="Make me a plan"
            line={`Question ${step + 1} of ${questions.length}`}
            onBack={() =>
              step > 0 ? setStep(step - 1) : navigation.backOrReplace(routes.app.index)
            }
          />
          <ProgressBar
            value={(step + 1) / questions.length}
            height={6}
            color="success"
            accessibilityLabel="Questions"
            valueText={`${step + 1} of ${questions.length}`}
          />
          <Appear key={question.key} style={{ gap: 14 }}>
            <DayText
              variant="title"
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={{ marginTop: 6, paddingHorizontal: 4, fontSize: 23, lineHeight: 29 }}
            >
              {question.title}
            </DayText>
            <RowCard group={question.title}>
              {question.options.map((option, index) => (
                <Row
                  key={option.value}
                  role="radio"
                  title={option.label}
                  line={option.line}
                  selected={chosen === option.value}
                  last={index === question.options.length - 1}
                  trailing={<Dot on={chosen === option.value} />}
                  onPress={() => setAnswers({ ...answers, [question.key]: option.value })}
                />
              ))}
            </RowCard>
          </Appear>
        </DayScreen>
      </View>
      <BottomBar>
        <Action
          kind="primary"
          label={last ? 'Show my plan' : 'Next'}
          disabled={chosen === undefined}
          onPress={next}
        />
      </BottomBar>
    </View>
  );
}

import type { Features } from '@/features/onboarding/logic/steps';

export type Question = { ask: string; answer: string; needs?: keyof Features };

/**
 * Help. Short, true and without a signal. An answer names the buttons as they are written in POS,
 * so whoever renames a button changes it here too.
 */
const all: readonly Question[] = [
  {
    ask: 'How do I add something by voice?',
    answer:
      'Tap the orange microphone at the bottom. Say what and when, for example “Call the bank tomorrow at 3”. Check it, then add it.',
    needs: 'voice',
  },
  {
    ask: 'How do I move a task to another day?',
    answer:
      'Tap the task and change its day. On Today you can also choose “Not now”, then it waits for later.',
  },
  {
    ask: 'Does POS hear me all the time?',
    answer:
      'No. It listens only after you tap the microphone, for 30 seconds at most. Your words are read on your phone and we never keep the sound.',
    needs: 'voice',
  },
  {
    ask: 'Can my coach speak?',
    answer:
      'Yes, on iPhone. Open Profile, then App settings, and switch on “Coach speaks”. You hear it after a workout, focus time and your protein goal, while POS is open. It is quiet on silent mode. Calories and weight are never said.',
    needs: 'workout',
  },
  {
    ask: 'Why do I get no reminders?',
    answer:
      'Open Profile, then Notifications. If your phone blocks POS, there is a button to its settings. If not, check which ones are switched on.',
    needs: 'reminders',
  },
  {
    ask: 'How do I change my height, weight or goal?',
    answer:
      'Open Profile, then About you. Kilograms or pounds are in Profile, App settings. You can also delete your answers there.',
  },
  {
    ask: 'Can I bring my own workout plan?',
    answer:
      'Yes. Open Life, then Workout, and choose “I have my own plan”. You can change every exercise and every number.',
    needs: 'workout',
  },
  {
    ask: 'Where do the food numbers come from?',
    answer:
      'From the U.S. Department of Agriculture and the makers’ labels. For some dishes, for example chole and rajma, we added up the ingredients ourselves. All of it is an estimate, never medical advice.',
    needs: 'food',
  },
  {
    ask: 'Why does a food number say “≥” or “?”?',
    answer:
      '“≥” means at least: one of your foods has a number that nobody knows. “?” means nothing was logged. POS never counts it as zero.',
    needs: 'food',
  },
  {
    ask: 'How is my protein goal made?',
    answer:
      'From your weight: 1.2 grams for each kilogram, or 1.6 if you want to lose weight or build muscle. It is a general estimate. With a kidney disease, a pregnancy or a diet from your doctor, ask them first. You can change it in Food, Goals.',
    needs: 'food',
  },
  {
    ask: 'How do I add my own food?',
    answer:
      'In Food, tap “Add food” and search. If it is not there, tap the button that adds it as your own food, and copy the label once. Leave empty what you don’t know.',
    needs: 'food',
  },
  {
    ask: 'The food numbers stress me. What can I do?',
    answer:
      'Switch off “Show calories” in Food, Goals. You can also hide Food on Today, or stop logging: nothing is lost and nobody counts days. If eating or your body worries you, talk to a doctor or somebody you trust. In the US, the National Alliance for Eating Disorders listens at 1-866-662-1235, Monday to Friday.',
    needs: 'food',
  },
  {
    ask: 'Does POS work without internet?',
    answer:
      'Workouts, focus time and food wait on your phone and are sent later. To add or change tasks you need internet. If something could not be saved, POS tells you.',
  },
  {
    ask: 'Who can see my data?',
    answer:
      'Other users can’t. It is kept with your account, never sold and never used for ads. More is in Profile, Privacy and data.',
  },
  {
    ask: 'How do I delete my account?',
    answer:
      'Open Profile, Privacy and data, then Delete my account. You see what goes before you say yes. After that it can’t be brought back.',
  },
  {
    ask: 'I forgot my password. What now?',
    answer:
      'On the sign-in page tap “Forgot password?”. We send you an email to choose a new one. If you are signed in, log out first.',
  },
];

export const questionsFor = (features: Features): Question[] =>
  all.filter(({ needs }) => !needs || features[needs]);

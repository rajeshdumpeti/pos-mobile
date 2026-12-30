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
    ask: 'Does POS work without internet?',
    answer:
      'You need internet to add or change tasks. If it is gone, POS tells you and never pretends that something was saved.',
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

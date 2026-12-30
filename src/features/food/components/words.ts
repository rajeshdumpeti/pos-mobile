import type { NumbersFrom } from '../types';
import { isSampleList } from '../foods/catalog';

export const ESTIMATES = 'Estimates, not medical advice';
export const SAFETY =
  'General estimates, not medical advice. Are you pregnant, do you have diabetes, kidney disease or a history of an eating disorder? Please ask your doctor before you set goals.';
export const SAMPLE = 'Test version: these food numbers are rounded examples. Don’t rely on them.';

export const fromWords: Record<NumbersFrom, string> = {
  list: isSampleList
    ? 'Example number from the test list.'
    : 'From the US Department of Agriculture list.',
  estimate: 'Our own estimate for this dish.',
  label: 'From the maker’s label. Check yours, recipes change.',
  own: 'Your own numbers.',
};

/** Where the numbers come from, and what they are not. */
export const about: readonly (readonly [title: string, text: string])[] = [
  [
    'They are estimates.',
    'The real numbers change with size, brand and cooking. A homemade dish is never exact.',
  ],
  isSampleList
    ? [
        'Test list.',
        'This version uses a short list with rounded examples. The official list of the US Department of Agriculture comes before anyone else uses Food.',
      ]
    : [
        'Food list.',
        'U.S. Department of Agriculture, FoodData Central. Packaged foods come from the maker’s label. Indian dishes are our own estimate.',
      ],
  [
    'Not medical advice.',
    'POS does not treat, diagnose or make diet plans. Ask your doctor if you are pregnant, have diabetes, kidney disease or an eating disorder.',
  ],
  ['Allergies.', 'Always read the label. POS does not check for allergens.'],
  [
    'Numbers feel stressful?',
    'You can hide calories under Goals. It is okay to talk to someone you trust or to your doctor about it.',
  ],
];

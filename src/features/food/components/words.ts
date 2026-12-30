import type { NumbersFrom } from '../types';

export const ESTIMATES = 'Estimates, not medical advice';
export const SAFETY =
  'General estimates, not medical advice. Are you pregnant, do you have diabetes, kidney disease or a history of an eating disorder? Please ask your doctor before you set goals.';

export const fromWords: Record<NumbersFrom, string> = {
  list: 'From the US Department of Agriculture list.',
  estimate: 'Our own estimate for this dish, made from US Department of Agriculture ingredients.',
  label: 'From the maker’s label. Check yours, recipes change.',
  own: 'Your own numbers.',
};

/** Where the numbers come from, and what they are not. */
export const about: readonly (readonly [title: string, text: string])[] = [
  [
    'They are estimates.',
    'The real numbers change with size, brand and cooking. A homemade dish is never exact.',
  ],
  [
    'Food list.',
    'U.S. Department of Agriculture, FoodData Central, Survey Foods 2021 to 2023. For some homemade and Indian dishes we added up the ingredients ourselves. Those are marked as our own estimate.',
  ],
  [
    'Packaged foods.',
    'The numbers come from the makers’ labels in U.S. Department of Agriculture, FoodData Central, Branded Foods. Labels change and some are a few years old, so check your pack. Yours says something else? Open the food and correct it.',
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

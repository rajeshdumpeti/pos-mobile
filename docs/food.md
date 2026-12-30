# Food

What was eaten, with protein, carbs, fiber, fat and calories. Off by default.

- App switch: `EXPO_PUBLIC_FOOD_ENABLED=true`. Server switch: `FOOD_ENABLED=true` and migration
  `0019_food`. If only the app is on, Food hides itself (`food_not_enabled`).
- Product rules: `POS_PRD_Food.md` (version 2 of the prototype, approved 2026-12-30).

## How it is built

| Part                      | Where                                                               |
| ------------------------- | ------------------------------------------------------------------- |
| State above all screens   | `FoodProvider.tsx`, read with `useFood()`                           |
| Rules without React       | `logic/` (numbers, coach, search, spoken meals, goals, week, plate) |
| Server, validation, phone | `data/`                                                             |
| Food list on the phone    | `foods/list.json`, read by `foods/catalog.ts`                       |
| Pages                     | `screens/` (home, goals, add)                                       |

## Rules that must stay

- **Goals first.** Without goals there is no Food page. No goal is ever set by itself.
- **Safety.** No calorie goal under 1,200. Calories can be hidden everywhere. While the settings are
  not known, calories are hidden. After 9 PM the Coach never suggests food. The Coach is fixed
  rules, never AI, and `ideas` in `logic/coach.ts` must keep their "what is in it" words.
- **Unknown is not zero.** A missing number is `null`, and the total says "≥". A day without food is
  a question mark and is not part of an average.
- **Old food keeps its numbers.** Every entry stores the numbers of one unit as they were.

## Without a signal

Added, changed and deleted food is on the phone at once (`data/phoneStore.ts`, one box for each
account) and goes to the server by itself: when POS opens, comes to the front, or the signal is
back. The phone makes the IDs, so a lost answer never stores food twice. Food that the server
refuses stays, with the reason. Approved exception to "never store personal content": only what
waits, and it is deleted once it is saved. Goals, own foods and saved meals need a signal.

## The food list

`list.json` says `"source": "sample"`: rounded examples for building and testing, and the page says
so. **It must be replaced before anyone else uses Food**, from the official files of the U.S.
Department of Agriculture (FoodData Central: Survey Foods 10/2024 and SR Legacy 04/2018, public
domain). Then `source` becomes `"usda"` and the notice goes away. Keep the `pos:` references that
`logic/coach.ts` uses. Indian dishes stay our own estimates and are marked as estimates.

## Voice

The words are understood on the phone by `logic/say.ts` (fixed rules). They only fill the basket.
Words that were not understood come back with "Search". Words are never stored, logged or sent.

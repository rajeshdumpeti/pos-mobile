# Food

What was eaten, with protein, carbs, fiber, fat and calories. Off by default.

- App switch: `EXPO_PUBLIC_FOOD_ENABLED=true`. Server switch: `FOOD_ENABLED=true` and migration
  `0019_food`. If only the app is on, Food hides itself (`food_not_enabled`). Packaged foods also need `0020_food_products` and its import.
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

`src/features/food/foods/list.json` is made by a script and never changed by hand:

```bash
# FNDDS (Survey Foods) as CSV from https://fdc.nal.usda.gov/download-datasets, unzipped
node scripts/food/build-food-list.mjs <folder with food.csv>
```

- Source: U.S. Department of Agriculture, FoodData Central, Survey Foods, release 2024-10-31. 5,431
  foods with all five numbers. Free to use; USDA asks to be named, and "About these numbers" does.
- `scripts/food/everyday.txt` holds about 260 everyday foods: the short name, other words, a portion
  and the official entry behind it. The script stops if a name or a portion does not exist. Voice
  understands these foods and the person's own.
- Dishes that USDA does not have (chole, rajma, sambar, poha, butter chicken and so on) add up USDA
  ingredients. They are marked as our own estimate. **The portions still need the founder's check.**
- USDA's own "Cheese, paneer" is left out: 22 g of carbs in 100 g is wrong for paneer. Ours uses
  queso fresco, a very similar fresh cheese, and is marked as an estimate.
- Baby food, school portions and "not specified" doubles are left out.
- References: `pos:<key>` for everyday foods, `usda:<food code>` for the rest. The food code stays
  the same in every release. `logic/coach.ts` uses some `pos:` keys, so keep them.
- The long list is only prepared once somebody searches.

## Packaged foods

About 375,000 US products live on the server (`POST /api/v1/food/products/search`), too many for the
phone. `usePackagedFoods.ts` asks 350 ms after the last letter, from three letters on. What comes
back stays in memory for five minutes and is never stored. The answer has its own group below the
foods of the phone, and the page works the same without it: no signal, a failure and an empty table
on the server only change one line.

- The year of the label is shown. "My pack says something else" opens the own food page filled in,
  so only what is different is typed. The next time it is found under "My foods".
- They can't be favorites, because the phone does not have them. Recent keeps them with the numbers
  that were logged.

## On Today

`logic/today.ts` gives Today one line, one ray for each 10 g of protein, and two things for the Coach:
lunch that nobody logged (from 2:30 PM), and protein that is left (4 PM to 8 PM), with one idea,
first from what the person ate lately. Food is not part of "3 of 5 done": eating is no task. "Not
today" makes the Coach quiet about food until tomorrow, also after a restart, because somebody may
not eat that day. Without goals Food is not on Today at all.

## In the other parts

- **Review:** a card for the week and one for today, see `docs/review.md`.
- **Reminder** (`logic/reminders.ts`, `FoodReminders.tsx`): one a day at most, off until switched on in
  Profile, Notifications. The person picks the moment. _Before dinner_: an hour before the usual
  dinner, only while more than 15 g protein is left and no dinner is logged. _After lunch_: an hour
  after the usual lunch, only on a day without any food. The time is learned from three days in the
  last two weeks (6 PM and 2 PM before that). Never while asleep, never a number on the lock screen.
- **Onboarding:** people who pick Food set the same goals there, or skip. The tour has an example.
- **Profile:** five questions in Help, and the days with food in the summary before deleting.

## Voice

The words are understood on the phone by `logic/say.ts` (fixed rules). They only fill the basket.
Words that were not understood come back with "Search". Words are never stored, logged or sent.

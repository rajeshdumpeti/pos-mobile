# Review

The week as pictures. A board of cards, mostly two side by side: one picture, one number and a few
words on each. A tap opens a card big, with the records inside. The coach says one line, and tells the
week in four pictures that end with one change for next week. The "POS Review" prototype (card board)
was approved by the founder on 2026-12-28.

## Switches

Both must be on. With either one off the tab shows "Coming soon" as before.

| Where  | Setting                           | Default |
| ------ | --------------------------------- | ------- |
| App    | `EXPO_PUBLIC_REVIEW_ENABLED=true` | off     |
| Server | `REVIEW_ENABLED=true`             | off     |

- The server needs `alembic upgrade head` first (`0013_plan_item_moves` and `0014_review`).
- Training, Water and Focus are cards only when their own switches are on and they are not hidden on
  Today. The others close the gap.
- No new dependency and no native change.

## Structure: `src/features/review/`

- `logic/facts.ts`: the server's week joined with the workouts the phone already has.
  `logic/coach.ts`: every rule of the coach. `logic/line.ts`: his one line. `logic/shapes.ts`: the
  geometry of the charts. All pure and tested.
- `components/charts/`: the pictures (react-native-svg and Reanimated). `components/Board.tsx`: the
  cards. `components/Details.tsx`: an opened card. `components/OpenedCard.tsx`: how it grows from its
  place. `components/Sheets.tsx`: corrections, own words, "How I know".
- `screens/ReviewScreen.tsx`: the tab. `screens/PicturesScreen.tsx`: the four pictures (route
  `review-pictures`). They are always the dark coach stage, in light mode too.
- `data/`: the API, the week, every change, the short message.

## A new part (Money)

Add its facts in `logic/facts.ts`, a chart, one entry in `Board.tsx` and one view in `Details.tsx`. The
rows arrange themselves. At most six cards on the board: with every part switched on, Best time gives
its place to Food, and the coach still says it in his pictures.

**Food** comes from Food itself (`data/useWeekFood.ts`): the last two weeks are on the phone, older ones
are read. The card needs goals and food in this week. It shows protein a day from three days that are
over, and before that only how many days are logged. Hidden on Today means hidden here.

## Rules

- **Pictures first.** Lists and explanations live inside the cards. Each picture is also said in words
  for screen readers, and colour is never the only sign.
- **Unknown is not zero.** A day without water is a dashed glass with "?". A training day without a
  workout says "I don't know why".
- **No grade, no streak, no guess.** A part of the day needs 10 finished things and 60 percent. Water
  on training days needs 3 days on each side and a clear difference. Otherwise the coach says nothing.
  He does not say the same thing two weeks in a row, and never again after "Not right".
- **Stuck** means put off at least twice in the week. Undo, another time on the same day, and doing it
  earlier do not count. Moves are known since the server saves them (migration 0013).
- **One change, and only after a yes.** The app changes the plan first, with the same calls as Today,
  and then notes it in the review. If only the note fails, it says exactly that and tries again.
- The week can be looked at from Sunday on. On Monday the coach still offers last week.
- Corrections reach 31 days back: a task ("About when?"), "Not done", and water.
- Nothing starts or moves by itself. With Reduce Motion the pictures are simply there.

## Known limits

- Undo after "let it go" brings the task back as a new one, so its earlier moves are gone.
- Month view, export and a weekly reminder are not built yet.

## Removing Review

Turning a switch off is enough to hide it. To remove the code, revert the `feat/review` merge. Outside
its own folder, Review touches: the tab route `review`, the route `review-pictures`, the API client's
allowed paths, the contract and generated types, the env switch, and two optional extras: a time for
`complete` (`useBoardActions`, planning service) and `correction` for a day of water.

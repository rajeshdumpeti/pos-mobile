# Onboarding

From the first sign-in to Today: learn how POS works, set it up, start. Signed-in people only. The
server decides who still needs it (`onboarding_required`) and keeps every answer. Product decisions
are in the project document "PRD: Onboarding".

## Pages

`src/features/onboarding/logic/steps.ts` holds the names and the order.

| Page                                       | What it does                                        | Shown when                            |
| ------------------------------------------ | --------------------------------------------------- | ------------------------------------- |
| `welcome`                                  | One line about POS. Log out for the wrong account   | always                                |
| `use`                                      | Which parts they want. These come first in the tour | more than one part is built           |
| `today`, `plan`, `voice`, `life`, `review` | The tour: tap and try an example                    | the part is switched on               |
| `body`                                     | kg or lb, height, weight, age                       | always                                |
| `goal`                                     | Goal and how active                                 | always                                |
| `food`                                     | Food goals and what they don't eat                  | they picked Food                      |
| `hours`                                    | Wake-up and sleep time                              | always                                |
| `reminders`                                | One switch for each kind, all off                   | reminders and Profile are switched on |
| `ready`                                    | Everything they set, each line can be changed       | always                                |

Everything can be skipped. Only a unit is needed to finish; without an answer it is the one the
phone's region uses.

**Adding a page later (Apple Health, an AI helper):** add its name to `StepId`, its place in
`flowFor`, a switch in `Features`, and the page in `OnboardingScreen`. The server needs no change for
the page itself. People who have already finished never come back to onboarding, so they need a card
on Today and a place in Profile. Such a card can use `finished_steps` to appear only once.

## Saving and coming back

- `PATCH /api/v1/onboarding` after every page, with only what that page changed and its name in
  `finished_steps`. The app opens the first page that is not in that list, on any phone.
- Tour pages never wait for the network. Their names are saved in the background, and a lost one only
  shows the page once more. Answers are saved before the page goes on. If that fails, the page stays,
  keeps the answer and says why.
- A call or another app in between changes nothing. After closing the app, only what was not yet
  confirmed with Continue is gone.
- Back does not undo a finished page. Closed after going back, POS opens the furthest page.
- Another phone saved in between (409): the same small change is sent once more on top. Nothing else
  is tried again by itself.
- `POST /complete`, then the session is refreshed, then Today opens. Both can be repeated safely.

## What the answers do

| Answer         | Use                                                               |
| -------------- | ----------------------------------------------------------------- |
| Parts          | Order of the tour, and the first card on Today does not ask again |
| kg or lb       | Workout and Profile                                               |
| Weight, age    | Lighter first training weights, never heavier (`bodyShare`)       |
| Goal           | Already marked in the first training question                     |
| Wake-up time   | Time of Good morning, unless the person chose another one         |
| Sleep time     | No water or food reminder while asleep                            |
| Height, weight | A first idea for the protein goal in Food                         |
| Activity       | Nothing yet                                                       |

Height, weight and age are health data: never logged, never in a route or a query key, never kept in
the phone's own storage. They can be changed and deleted in Profile, About you, and go with the
account. The two times are also kept on the phone with the reminder choices.

## Reminders

The phone's question comes only after Continue and only when something was chosen. With nothing
chosen it is not asked, and the first task with a time may still ask once, as before. A no is fine.

## Help

Profile, Help shows the tour again (`TourScreen`: no answers, no network) and common questions
(`src/features/profile/logic/questions.ts`). The answers name buttons, so they change with them.

## Checks for the founder

Closing on each page, flight mode on each page, a second phone, "Don't Allow", the largest text size,
VoiceOver, Reduce Motion, light and dark.

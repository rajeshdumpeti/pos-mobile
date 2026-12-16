# Parity plan template

Every redesign milestone fills this in **before writing code** and gets the founder's OK on it. It proves nothing in `function-inventory.md` is lost. Copy this file into the milestone's report or PR description and fill it in.

## Milestone

- Milestone ID:
- Screens in scope (from `screen-map.md`):
- Inventory areas in scope (for example `FI-TODAY`, `FI-SCORE`, `FI-X`):
- Design pictures used (file names in `screens/png/`):

## Rules

1. List **every** inventory ID in the areas above, plus every `FI-X` and `FI-COPY` item the milestone touches. A missing ID is a failed plan.
2. **Action** is one of:
   - **keep**: same control, same place, same label. Only the style changes.
   - **move**: same control and label, a new place in the design.
   - **restyle**: same function, new look (a different shape, icon or layout), same accessible name.
   - **rename**: the accessible label or copy changes. Needs founder approval and an update to the affected journey test. Never for `FI-COPY` items.
   - **drop**: removed from the screen. Needs founder approval. Say what replaces it.
   - **not built**: an inventory gap (`FI-GAP-*`). Say what the milestone does about it (build it, show "coming later", or leave it out) and who decided.
3. A control that the picture does not show **stays**. Give it a home in the Daylight style and mark it "not in picture".
4. A control the picture shows but the app does not have is **not built** until the founder approves it. Mark it "picture only".
5. Every state (loading, empty, error, offline, partial, success) is a separate row. A state with no design picture uses the closest pattern from the States boards.
6. Journey tests that name this screen's labels must still pass. List any that need a label change under **rename**.

## Parity table

| Inventory ID                      | Design picture              | Where it lives in the new design       | Action    | Notes                                                 |
| --------------------------------- | --------------------------- | -------------------------------------- | --------- | ----------------------------------------------------- |
| FI-TODAY-01                       | `batch1-core--01-today.png` | Daily status line under the Coach card | restyle   | Same five texts.                                      |
| FI-TODAY-14                       | `batch1-core--01-today.png` | Round add button                       | move      | Label "Add plan item" stays.                          |
| FI-DETAIL-16                      | none                        | none                                   | not built | Delete does not exist. Founder decision RD-Dn needed. |
| _…one row for every ID in scope…_ |                             |                                        |           |                                                       |

(The three rows above are examples. Delete them.)

## Not in the picture

Controls and states the code has that the picture omits, with where each goes:

| Inventory ID | What | Where it goes | Founder OK |
| ------------ | ---- | ------------- | ---------- |
|              |      |               |            |

## Picture only

Things the picture shows that the app does not have today (sample data does not count):

| Picture | What | Decision |
| ------- | ---- | -------- |
|         |      |          |

## Labels that change

| Inventory ID | Old label | New label | Journey tests to update | Founder OK |
| ------------ | --------- | --------- | ----------------------- | ---------- |
|              |           |           |                         |            |

## Check before asking for review

- [ ] Every ID in scope appears in the table exactly once.
- [ ] No `FI-COPY` item changed wording.
- [ ] `npm test -- --runInBand` passes, including `src/test/journeys/`.
- [ ] Light, dark and largest-text screenshots taken (`before-screenshots.md`) and compared with the "before" set.
- [ ] Anything not found in the picture is listed above.

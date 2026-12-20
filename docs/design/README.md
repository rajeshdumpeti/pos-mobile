# Daylight design pack

Everything Claude Code needs to rebuild POS in the approved Daylight design, without losing any functionality.

| File                      | What it is                                                                                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pro/`                    | **Daylight Pro, the design to build** (Dec 15, 2026): `png/` light and dark pictures, `INDEX.md` with designer notes, `source/` HTML. Replaces `screens/` where both exist. |
| `daylight-spec.md`        | Tokens, components, motion, Coach rules, milestones. Read the "Repo notes" first.                                                                                           |
| `screen-map.md`           | Each screen → design picture → current route and code → what must keep working. Open founder decisions at the end.                                                          |
| `screens/png/`            | Every approved screen at 2×. `*--board.png` is a whole batch; `batchN-area--NN-name.png` is one phone. `manifest.json` lists them.                                          |
| `screens/source/`         | The HTML the pictures were rendered from. Exact colors, sizes, spacing and copy. Open in a browser; each phone is a `div.ph`.                                               |
| `function-inventory.md`   | Made in RD-M0: every action and state the app has today. The no-loss checklist.                                                                                             |
| `parity-plan-template.md` | Filled in before code in every redesign milestone: inventory ID → picture → new place → keep / move / restyle.                                                              |
| `before-screenshots.md`   | How the "before" screenshots are taken (simulator, seed, light, dark, largest text).                                                                                        |
| `../voice/voice-prd.md`   | POS-VOICE-PRD-001, the rules the Voice screens must keep.                                                                                                                   |

**Precedence:** behavior in code and the PRDs > screen-map and spec notes > design pictures. Sample data in the pictures is not real.

**Review flow per milestone:** parity plan (before code) → automated checks → simulator screenshots in light, dark and largest text, compared side by side with these pictures → founder walkthrough on iPhone → merge.

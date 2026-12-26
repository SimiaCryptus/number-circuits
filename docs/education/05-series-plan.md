# Number Circuits: Narrated Demo Series Plan

> **Purpose:** Curriculum and episode map connecting [`recipes.json`](recipes.json), [`03-phenomena-catalog.md`](03-phenomena-catalog.md), and the 4 automated Playwright walkthrough episodes under `e2e/demos/`.

---

## Episode Curriculum

| Ep | Slug & Report | Core Phenomena & Recipes | Key Visual Beats |
| :---: | :--- | :--- | :--- |
| **1** | [`01-calculator-expressions`](../../demo/series/01-calculator-expressions/index.html) | `P1` (Calculator basics) | Evaluating `(1+1)*(1+1+1)`, non-minimal `7`, optimal `27 = 3³`, syntax error on `11`, and custom `12` (`cost 7 < C(11) = 8`). |
| **2** | [`02-reverse-lookup-and-operations`](../../demo/series/02-reverse-lookup-and-operations/index.html) | `P2` (`R2`), `P3` (`R3`), `P4` (`R4`) | Reverse integer lookup for `12` and prime `47`, unlocking `^` (`C(64) = 7`) and `!` (`C(720) = 3`), and inspecting `3!!` tree. |
| **3** | [`03-landscape-browser`](../../demo/series/03-landscape-browser/index.html) | `P1` (`R1`) | Streaming Web Worker search, Cost vs. `n` scatter plot between $3\log_3 n$ and $3\log_2 n$, Records card, row inspection (`24`), sorting by `#reps`, and JSON/CSV export. |
| **4** | [`04-advanced-search-and-theming`](../../demo/series/04-advanced-search-and-theming/index.html) | `P4` (`R4`), `P5` (`R5`), `P6` (`R6`) | Exhaustive `tree` mode with `Minimal only` off (`N = 30, K = 7`), combined `^` + `!` landscape collapse, and live `--hue` CSS theming. |

---

## Reproducing & Upgrading the Series

Run from `experiments/number-circuits/e2e/`:

```bash
# Fast HTML report refresh (preserves existing video.mp4, adds live config links & transcripts)
npm run demo:series:fast

# Full narrated video + subtitle + HTML report render
npm run demo:series
```

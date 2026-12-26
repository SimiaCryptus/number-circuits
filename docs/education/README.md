# Number Circuits — Educational Exploration

Welcome to the **Number Circuits** educational exploration. Discover Mahler–Popken integer complexity, why groups of three `1`s dominate multiplication, how primes resist compression, and how exponentiation (`^`) and zero-cost factorial (`!`) collapse the complexity landscape.

## Reading & Exploration Path

| Step | Document | What You'll Learn |
| :---: | :--- | :--- |
| **1** | [01-background.md](01-background.md) | Intuition, why threes win ($3\log_3 n$ vs. $3\log_2 n$), visual vocabulary, control-panel decoder, and starter labs. |
| **2** | [02-cli-and-discovery.md](02-cli-and-discovery.md) | Pure Node.js CLI (`tools/cli.mjs`), exact DP sweep results, and confirmed recipes. |
| **3** | [03-phenomena-catalog.md](03-phenomena-catalog.md) | Field guide to all 6 confirmed phenomena (`P1`–`P6`) with clickable live launch links. |
| **4** | [04-ui-experiments.md](04-ui-experiments.md) | Four hands-on **Predict → Observe → Explain → Go Further** browser labs. |
| **5** | [05-series-plan.md](05-series-plan.md) | Four-episode narrated demo curriculum and reproduction commands. |

Machine-readable recipe catalog: [recipes.json](recipes.json).

---

## Headless CLI Quickstart

Run from `experiments/number-circuits/`:

```bash
# Verify exact Mahler-Popken values, super-operator collapse, and all recipes
node tools/cli.mjs verify --recipes docs/education/recipes.json

# Sweep all 6 operator and search regimes
node tools/cli.mjs sweep
```

---

## Narrated Video & Walkthrough Series

Open the multi-episode hub at [../../demo/series/index.html](../../demo/series/index.html):

| Episode | Walkthrough Report | Core Phenomena |
| :---: | :--- | :--- |
| **1** | [Calculator & Expressions](../../demo/series/01-calculator-expressions/index.html) | Minimal vs. wasteful circuits, `27 = 3³`, and `C(12) < C(11)` |
| **2** | [Reverse Lookup & Extra Operations](../../demo/series/02-reverse-lookup-and-operations/index.html) | Prime `47`, `^` collapse (`C(64)`), and `!` collapse (`C(720) = 3`) |
| **3** | [Landscape Browser](../../demo/series/03-landscape-browser/index.html) | `P1` ($3\log_3 n$–$3\log_2 n$ ribbon, Records, and `#reps`) |
| **4** | [Advanced Search & Theming](../../demo/series/04-advanced-search-and-theming/index.html) | `P5` (Exhaustive tree spectrum), `P4` (`^` + `!`), and live `--hue` |

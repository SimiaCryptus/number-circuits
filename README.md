# Number Circuits

_What is the cheapest way to build a positive integer using nothing but the digit `1`, addition, multiplication, and optional exponentiation and factorials?_

Number Circuits is an interactive calculator and landscape explorer for **Mahler–Popken integer complexity** (OEIS [A005245](https://oeis.org/A005245)). Every `1` costs one point; operators and parentheses are free. Type any expression to inspect its circuit tree and minimality, reverse-lookup any integer's optimal recipes, or run a live Web Worker search to map the jagged complexity landscape across thousands of numbers.

---

## What You're Seeing (Quick Visual Guide)

- **Calculator View (`1+1 Calculator`):** Evaluates expressions built from `1`, `+`, `*` (plus optional `^` and `!`), prints their canonical flattened form, reports whether they achieve minimal cost $C(n)$, and draws an interactive nested **circuit tree** showing every sub-expression's value.
- **Reverse Lookup (`Integer → minimal reps`):** Enter any positive integer $n \le 20{,}000$ to compute $C(n)$, inspect an optimal circuit tree, and list up to $100$ distinct canonical minimal representations (for $n \le 5{,}000$).
- **Landscape Table (`▦ Browser`):** A sortable, paginated table of every integer up to $N$ showing its minimal cost $C(n)$, representation count (`#reps`), and a canonical example. Clicking any row opens its full detail card, top-level operators, cost spectrum, and circuit tree.
- **Cost vs. n Chart & Records:** Plots every $(n, C(n))$ against the classical theoretical lower bound $3 \log_3(n)$ and upper bound $3 \log_2(n)$, alongside live **Records** tables for the smallest and largest integers at each cost $k$ (OEIS [A005520](https://oeis.org/A005520) and [A000792](https://oeis.org/A000792)).
- **HUD Telemetry (`cost k/K, M values`):** Streams level-by-level progress from the background Web Worker while keeping the UI responsive.

---

## Try These First (3 Signature Recipes)

| Recipe | Exact UI Steps | What to Watch For |
| ------ | -------------- | ----------------- |
| **1. Why 11 Costs More Than 12** | In **Calculator**, switch mode to **Integer → minimal reps**. Enter `11`, then enter `12`. | $C(11) = 8$ (must end in `+` because $11$ is prime), while the larger number $12 = 3 \times 4$ drops to $C(12) = 7$. |
| **2. Map the Sandwich Band** | Press **▶ Run** in the top HUD (default `Max integer N = 1000`, `Minimal only` on). | The **Cost vs. n** scatter plot fills in a jagged band between $3 \log_3 n$ and $3 \log_2 n$; powers of $3$ hug the bottom curve while primes ride the top edge. |
| **3. Collapse the Landscape with `^` & `!`** | Open **⚙ Settings → Circuit → Allowed Operations**, check **`^ Exponent`** and **`! Factorial`**, and press **▶ Run**. | Points plunge _below_ the classical $3 \log_3 n$ curve — for example, $720 = (1+1+1)!!$ drops from cost $19$ to just **$3$**. |

---

## How It Works (Intuition & Core Math)

With only `1`, `+`, and `*`, every expression is an arithmetic expression tree whose **cost** is its number of `1`-leaves. The **integer complexity** $C(n)$ is the minimum cost over all trees evaluating to $n$. Because $3^{1/3} \approx 1.442$ maximizes value per atom among integers, products of `(1+1+1)` grow fastest, sandwiching classical complexity between two logarithmic curves for all $n > 1$:

$$
3 \log_3(n) \le C(n) \le 3 \log_2(n).
$$

Under the hood, Number Circuits pairs two deterministic dynamic programming engines that cross-check each other:

1. **Direct Recurrence** (`src/engine/recurrence.js`) computes $C(n)$ bottom-up for $n = 1 \dots N$ by minimizing over additive splits $a + b = n$, multiplicative factorizations $d \cdot (n/d) = n$, and (when enabled) perfect powers $b^e = n$ and factorials $m! = n$:
   $$
   C(n) = \min\!\left(\min_{a+b=n}(C(a)+C(b)),\; \min_{d \mid n}(C(d)+C(n/d)),\; \dots\right).
   $$
2. **Cost-Level Aggregator** (`src/engine/aggregator.js`, run in `src/workers/aggregator.worker.js`) sweeps cost levels $k = 1, 2, \dots, K$, combining values from levels $a$ and $k - a$ with commutativity, identity, and dominance pruning, then closing each level under zero-cost `!` when enabled.

For accessible intuition, a full control-panel decoder, and 5 hands-on browser labs, read the [Background & Learning Guide](./docs/education/01-background.md). For complete equations, pseudocode, parameter tables, and implementation notes, see the [Algorithm & Mathematical Specification](./docs/algorithm-and-math.md).

---

## Documentation & Exploration Map

| Resource | Audience | Description |
| -------- | -------- | ----------- |
| [Background & Learning Guide](./docs/education/01-background.md) | Newcomers & students | Intuition, visual vocabulary, `.exp-settings-popup` control decoder, and 5 Predict → Observe → Explain browser labs. |
| [Algorithm & Mathematical Specification](./docs/algorithm-and-math.md) | Engineers & mathematicians | Grammar, formal cost/complexity definitions, DP pseudocode, complete parameter table, and discrepancy audit. |
| [Narrated Demo Video Series](./demo/series/index.html) | Visual learners | 4 narrated video episodes and screenshot walkthroughs covering expressions, reverse lookup, landscape browsing, and theming. |
| [Mathematical Glossary](../../glossary/index.html) | All readers | Site-wide reference for complexity, dynamic programming, and discrete math terminology. |
| [Original Design Scratchpad (`idea.md`)](./idea.md) | Historical provenance | Preserved initial brainstorm and architecture notes (superseded by the curated docs above; divergences are audited in `docs/algorithm-and-math.md`). |

---

## Running Locally & Tests

Because Number Circuits uses native ES modules and a module Web Worker, serve the directory over HTTP rather than opening `index.html` via `file://`:

```bash
# From Math/experiments/number-circuits/
python3 -m http.server 8000
# Open http://localhost:8000/index.html
```

- **In-browser unit test suite:** With the local server running, open `http://localhost:8000/tests/index.html` to run `parser.test.js`, `canonical.test.js`, and `aggregator.test.js` (which cross-checks the aggregator against OEIS A005245 and the direct recurrence).
- **Static validation script:** `./validate.sh` checks experiment structure from the command line.

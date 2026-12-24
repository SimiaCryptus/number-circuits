# Background & Learning Guide — Number Circuits

> **Prerequisites:** Basic arithmetic ($+$, $\times$, exponents, factorials) and a rough sense of what a logarithm measures. Every specialized term is introduced inline and linked to the [Mathematical Glossary](../../../../glossary/index.html).

---

## 1. Intuition & Mental Model

Imagine you are building positive integers out of a single Lego brick: the digit **`1`**. You are allowed to snap bricks together using **addition** (`+`), **multiplication** (`*`), and **parentheses** — and nothing else. No `2`s, no `3`s, no subtraction, and no gluing digits side-by-side (so `11` is illegal).

Every brick (`1`) costs **1 point**; operators and parentheses are free. What is the **cheapest** way to build a target number $n$?

- For $6$, adding six bricks gives `1+1+1+1+1+1` (cost $6$), but factoring $6 = 2 \times 3$ gives `(1+1)*(1+1+1)` (cost **$5$**).
- For $11$, the cheapest circuit costs **$8$** (for example, `1+(1+1)*(1+1+1+1+1)` or `1+(1+1)*((1+1)*(1+1)+1)`). Yet the *larger* number $12 = 3 \times 4$ costs only **$7$**!

This minimum brick count $C(n)$ is called the **Mahler–Popken integer complexity** of $n$ (catalogued as OEIS [A005245](https://oeis.org/A005245)). In computer science, each valid expression is a formula-sized **arithmetic circuit** (a tree with no wire reuse).

### The Core Twist

Unlike ordinary base-10 or binary notation — where bigger numbers always take at least as many digits — **integer complexity is jagged and non-monotonic**. It exposes the hidden tension between **addition** (which moves one step at a time) and **multiplication** (which jumps exponentially). Prime numbers and numbers just above smooth products cost extra, while numbers built from small factors (especially $3$s) are remarkably cheap.

On top of the classical $\{+, \times\}$ game, Number Circuits lets you toggle two optional super-operators — **exponentiation (`^`)** and **postfix factorial (`!`)** — so you can watch the entire complexity landscape collapse in real time when faster-growing operations enter the rules.

---

## 2. Gentle Math: Why Threes Win

With $k$ ones, how big a number can you build using only `+` and `*`?

- Spending $2$ ones to make `1+1 = 2` multiplies your value by $2$ per $2$ bricks: growth factor $2^{1/2} \approx 1.414$ per brick.
- Spending $3$ ones to make `1+1+1 = 3` multiplies your value by $3$ per $3$ bricks: growth factor $3^{1/3} \approx 1.442$ per brick.
- Spending $4$ ones to make `4` gives $4^{1/4} = 2^{1/2} \approx 1.414$, and $5^{1/5} \approx 1.380$ is worse.

Because $3$ is the integer closest to Euler's number $e \approx 2.71828$, **groups of three `1`s are the most cost-effective multiplier**. That single observation yields the famous sandwich bounds for classical integer complexity ($n > 1$):

$$
3 \log_3(n) \le C(n) \le 3 \log_2(n).
$$

- **Lower bound ($3 \log_3 n$):** Achieved exactly at powers of three ($n = 3^m \implies C(n) = 3m$).
- **Upper bound ($3 \log_2 n$):** Guaranteed by writing $n$ in binary using Horner's rule (each bit doubles the running total for $2$ ones and optionally adds $1$).

Both curves are plotted directly on the **Cost vs. n** scatter chart in Browser view. (For full proofs, dynamic programming recurrences, and how `^` and `!` change the bounds, see [Algorithm & Mathematical Specification](../algorithm-and-math.md).)

---

## 3. Visual Vocabulary ("What Am I Looking At?")

| Visual Element | Where It Appears | Meaning | What Changes to Watch For |
| -------------- | ---------------- | ------- | ------------------------- |
| **Expression Tree** (`+`, `×`, `^`, `!` nodes + `= v` badges) | Calculator output & Browser row detail | Hierarchical breakdown of a circuit into sub-circuits, with each internal node's evaluated value | Shallow, balanced trees of `×` and `3`s for cheap numbers; an awkward `+ 1` at the root for primes |
| **Minimality Verdict** (`Minimal: yes` / `no — C(v) = ...`) | Calculator key-value card | Compares your expression's atom count against the true minimum $C(v)$ | Typing a wasteful expression highlights a strictly cheaper canonical recipe |
| **Cost vs. n Scatter Plot** (accent dots + two reference curves) | Browser right column | Each dot is one integer $(n, C(n))$; lower curve is $3 \log_3 n$ (teal), upper curve is $3 \log_2 n$ (pink) | Dots hugging the lower curve ($3^m$, $2 \cdot 3^m$), high outliers (primes), and dots plunging *below* $3 \log_3 n$ when `^` or `!` is enabled |
| **Landscape Table** (`n`, `C(n)`, `#reps`, `example`) | Browser left column | Paginated, sortable catalog of every reached integer up to $N$ | Clicking any column header sorts by cost or representation multiplicity; clicking a row opens its full detail card |
| **Records Table** (`k`, `smallest n`, `largest n`) | Browser bottom-right card | For each cost $k$, the smallest integer requiring $k$ ones (OEIS [A005520](https://oeis.org/A005520)) and the largest integer reachable with $k$ ones (OEIS [A000792](https://oeis.org/A000792)) | Watch `largest n` grow as $3^m, 4 \cdot 3^{m-1}, 2 \cdot 3^m$ under classical rules, then explode under `^` or `!` |
| **HUD Progress Telemetry** (`cost k/K, M values`) | Top floating bar | Live stream from the background Web Worker showing current cost level $k$ out of bound $K$ and total unique integers discovered | Early termination (`— done`) once all $N$ integers are found in **Minimal only** mode |

---

## 4. Control Panel Decoder

Open the settings panel with the **⚙ Settings** button or by pressing `S` (or `,`). Each tab controls a distinct part of the experiment:

### Tab 1: `Circuit`

- **★ Favorites:** Save and recall named snapshots of your current settings, view, and calculator input.
- **Allowed Operations** (`+` and `*` are always enabled):
  - **`^ Exponent`:** Enables right-associative exponentiation (`a^b`). Turning it **on** makes powers like $8 = 2^3$ (cost $5$ vs. $6$) and $27 = 3^3$ (cost $6$ vs. $9$) dramatically cheaper.
  - **`! Factorial`:** Enables zero-cost postfix factorial (`n!`). Turning it **on** lets $6 = 3!$ cost only $3$ and $720 = 3!!$ cost only $3$, carving deep valleys into the complexity landscape.
- **Landscape Search:**
  - **`Max integer N`** (default `1000`): Highest integer explored in Browser view. **Low** (`50`–`200`) gives instant runs and readable scatter plots; **high** (`5000`–`20000`) reveals the asymptotic band between $3\log_3 n$ and $3\log_2 n$.
  - **`Cost bound K`** (default blank = `auto`, $\lceil 3 \log_2 N \rceil$): Hard cap on the number of `1`s searched. Setting a **small** explicit $K$ (e.g., `10`) shows the exact frontier of numbers reachable on a fixed budget.
  - **`Search mode`** (`value` vs. `tree`, default `value`): `value` deduplicates by integer value and runs fast up to large $N$; `tree` materializes every distinct canonical expression tree (best kept to small $K \le 12$).
  - **`Minimal only`** (default **on**): Prunes any $(n, k)$ once a cheaper cost $C(n) < k$ is known. Turn **off** (with a small $N$ and $K$) to populate the full **Cost spectrum** of suboptimal recipes for each number.
  - **`Include x*1, 1^y, x^1`** (default **off**): Includes identity-wasting derivations. Turn **on** only when studying exhaustive non-minimal tree counts.

### Tab 2: `Tools`

- **Export Landscape Data:**
  - **`Export JSON`** / **`Export CSV`:** Downloads the current Browser table (`n, cost, count, example`) as `circuits.json` or `circuits.csv` for external plotting or spreadsheet analysis.

### Tab 3: `Visuals`

- **Color Theme:** Switches between the site-wide perceptual color palettes (clearing any custom hue override).
- **Circuit Accent Hue (`Hue` slider, `0°`–`360°`, default `275°`):** Shifts the OKLCH accent hue for tree nodes, badges, and scatter-plot dots in real time. Double-click the slider to reset to `275°`.

### Tab 4: `About`

- **Overview, Shortcuts, and Further Reading:** Quick reference for keyboard shortcuts (`S`/`,` settings, `Esc` close, `H` clean HUD, `Ctrl/⌘+V` paste config JSON/link) and links to the companion page, narrated demo series, and [Mathematical Glossary](../../../../glossary/index.html).

---

## 5. Hands-On Browser Labs (Predict → Observe → Explain)

### Lab 1 — Beating Brute-Force Addition (Calculator)

1. **Predict:** Can you build $27$ with fewer than twelve `1`s using only `+` and `*`? What about $14$?
2. **Observe:** In **Calculator** view (`Expression` mode), click the example chips **`7 the long way`**, **`27`**, and **`14`**. Inspect the `Cost`, `Minimal`, and expression tree for each. Then click **`11 (oops)`** to see why digit concatenation is rejected.
3. **Explain:** `1+1+1+1+1+1+1` costs $7$, whereas `1+(1+1)*(1+1+1)` costs $6$. For $27 = 3^3$, `(1+1+1)*(1+1+1)*(1+1+1)` hits the exact lower bound $3 \log_3(27) = 9$.

### Lab 2 — Why 11 Costs More Than 12 (Reverse Lookup)

1. **Predict:** Which costs more: $11$ or $12$? How many distinct minimal recipes do you expect $12$ to have?
2. **Observe:** Switch the Calculator dropdown from **Expression** to **Integer → minimal reps**. Type `11`, note `C(11)` and the list of minimal trees, then type `12` and compare.
3. **Explain:** Because $11$ is prime, its minimal circuits must end with `+` (such as $1 + 10$ or $2 + 9$), giving $C(11) = 8$. By contrast, $12$ factors cleanly as $3 \times 4$ and $2 \times 6$, both costing $C(12) = 7$.

### Lab 3 — Mapping the Sandwich Band (Browser Landscape)

1. **Predict:** If you search every integer up to $N = 1000$, will most points cluster near the lower bound $3 \log_3 n$, the upper bound $3 \log_2 n$, or halfway between?
2. **Observe:** Press **▶ Run** in the top HUD (which switches to **Browser** view with default $N = 1000$). Wait ~1 second for `— done`. Inspect the **Cost vs. n** scatter plot and the **Records (within N)** table. Click the `C(n)` column header twice to sort descending and click the most expensive number under $1000$.
3. **Explain:** Points form a tight, rising ribbon noticeably above $3 \log_3 n$ and well below $3 \log_2 n$. Smooth numbers ($729 = 3^6$, $972 = 4 \cdot 3^5$) sit right on the lower curve, while hard primes and near-primes ride the upper edge of the cloud.

### Lab 4 — Breaking the Lower Bound with `^` and `!`

1. **Predict:** What happens to $C(720)$ and to the scatter plot when you allow exponentiation `^` and factorial `!`?
2. **Observe:** Open **⚙ Settings → Circuit → Allowed Operations**, enable **`^ Exponent`** and **`! Factorial`**, keep `Max integer N = 1000`, and press **▶ Run**. Look at the **Cost vs. n** chart and check the row for `720` (or look up `720` in Calculator reverse mode).
3. **Explain:** With `!`, $6 = (1+1+1)!$ costs $3$ and $720 = (1+1+1)!!$ still costs only **$3$** — plummeting far below the classical $3 \log_3(720) \approx 17.97$ curve! Because `^` and `!` grow super-exponentially, the classical $\{+, \times\}$ lower bound no longer applies.

### Lab 5 — Full Cost Spectrum & Suboptimal Trees

1. **Predict:** For $n = 6$ under classical $\{+, \times\}$, there is only $1$ minimal canonical tree at cost $5$. How many distinct canonical trees exist at cost $6$, $7$, and $8$?
2. **Observe:** Open **⚙ Settings → Circuit → Landscape Search**, turn **off** `^ Exponent` and `! Factorial`, set **`Max integer N`** to `20`, **`Cost bound K`** to `8`, **`Search mode`** to `tree`, and uncheck **`Minimal only`**. Press **▶ Run**, then click row **`6`** in the table.
3. **Explain:** Turning off **Minimal only** lets the aggregator retain dominated $(v, k)$ pairs, and `tree` mode deduplicates by canonical flattened form. The detail card displays the exact **Cost spectrum** (`5: 1 · 6: ... · 7: ... · 8: ...`), showing how rapidly the number of distinct circuits grows once you allow even one or two extra bricks.

---

## 6. Further Reading & Related Resources

- [Algorithm & Mathematical Specification](../algorithm-and-math.md) — Exact grammar, dynamic programming pseudocode, symbol table, and discrepancy audit.
- [Narrated Demo Video Series](../../demo/series/index.html) — Four guided video walkthroughs covering expressions, reverse lookup, the landscape browser, and advanced search modes.
- [Mathematical Glossary](../../../../glossary/index.html) — Cross-experiment definitions for complexity, dynamic programming, and discrete structures.

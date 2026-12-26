# Number Circuits: Hands-On UI Experiments

> **Purpose:** Four structured **Predict → Observe → Explain → Go Further** browser labs with one-click starting configurations from [`recipes.json`](recipes.json).

---

## Experiment 1 — The Classical Sandwich & Non-Monotonicity

- **Start Lab:** [Launch R1 (Classical `N = 1000`)](../../index.html?autoplay=1#view=browser)
- **Predict:** In the classical `{+, ×}` landscape up to $N = 1000$, will any integer fall below $3\log_3(n)$? Which integer will have the highest complexity?
- **Observe:** Watch the scatter plot stream in and finish. Zero points dip below the teal $3\log_3(n)$ curve. Click the `C(n)` column header twice to sort descending: `719` tops the chart at `C(719) = 23`. Now inspect `11` (`cost 8`) vs. `12` (`cost 7`).
- **Explain:** Multiples of 3 hug the lower bound, whereas primes like `11`, `47` (`cost 13`), and `719` (`cost 23`) must pay an additive `+ 1` tax at the top of their circuit.
- **Go Further:** Sort by `#reps` descending to discover which integers have the richest multiplicity of distinct minimal circuits.

---

## Experiment 2 — Breaking the Lower Bound with `^` and `!`

- **Start Lab:** [Launch R2 (`^` Only)](../../index.html?autoplay=1#view=browser&pow=1) | [Launch R3 (`!` Only)](../../index.html?autoplay=1#view=browser&fact=1) | [Launch R4 (`^` + `!`)](../../index.html?autoplay=1#view=browser&pow=1&fact=1)
- **Predict:** How low can `C(64)` and `C(720)` drop when you enable exponentiation `^`, factorial `!`, or both together?
- **Observe:** Compare `C(64)` across `R1` (`12`), `R2` (`7`), `R3` (`10`), and `R4` (`5`). Notice in `R4` that `991 / 1000` dots plunge below the classical teal curve, and `720` sits at `cost = 3` (`(1+1+1)!!`).
- **Explain:** Exponentiation and zero-cost factorial both outrun multiplicative $3^{k/3}$ growth, and their composition (`2^(3!) = 64`) undercuts either operator alone.
- **Go Further:** Switch to **Calculator** (`Integer → minimal reps`) with both operators enabled and inspect the minimal tree for `64` and `720`.

---

## Experiment 3 — Exploring the Suboptimal Cost Spectrum

- **Start Lab:** [Launch R5 (Tree Mode, `N = 30, K = 8, Minimal Off`)](../../index.html?autoplay=1#view=browser&N=30&K=8&bmode=tree&min=0)
- **Predict:** Integer `6` has only `1` minimal canonical circuit at cost `5` (`(1+1)*(1+1+1)`). How many distinct canonical circuits exist at costs `6`, `7`, and `8`?
- **Observe:** Click row **`6`** and row **`12`** in the Browser table and read their **Cost spectrum** line in the detail panel.
- **Explain:** Disabling **Minimal only** retains dominated derivations so the tree aggregator enumerates every distinct flattened canonical tree at each budget $k$.
- **Go Further:** Enable **Include `x*1, 1^y, x^1`** and re-run to watch identity-wasting derivations inflate the spectrum.

---

## Experiment 4 — Mapping a Fixed Brick Budget Frontier

- **Start Lab:** [Launch R6 (`N = 1000, K = 10`)](../../index.html?autoplay=1#view=browser&K=10)
- **Predict:** With at most `10` ones under `{+, ×}`, what is the largest integer you can build, and what is the smallest integer you *cannot* build?
- **Observe:** Wait for `— done` (`30 values`). Inspect the **Records** card at `k = 10`: the largest reachable integer is `36 = 4 × 3²`, while `23` is missing from the table!
- **Explain:** `36` maximizes the product of parts summing to `10` (`3+3+4`), whereas prime `23` requires `11` ones (`1 + 2 × 11` or `2 + 3 × 7`).
- **Go Further:** Toggle **`^ Exponent`** on while keeping `K = 10` and watch the frontier leap far past `36`.

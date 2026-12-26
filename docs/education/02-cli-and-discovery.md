# Number Circuits: Headless CLI & Empirical Discovery

> **Purpose:** Document the Pure Node.js CLI (`tools/cli.mjs`), exact dynamic-programming sweeps across operator sets and search modes, and the **6 empirically confirmed recipes** in [`recipes.json`](recipes.json).

---

## 1. CLI Architecture & Quickstart

### Runtime Strategy: Pure Node.js Engine

All expression parsing (`src/expr/`), canonicalization, and bottom-up cost-level dynamic programming (`src/engine/aggregator.js`, `projections.js`, `reconstruct.js`) are zero-dependency ES modules. `tools/cli.mjs` imports them directly, running full $N = 1000$ landscape searches in milliseconds.

### Quickstart Commands

Run from `experiments/number-circuits/`:

```bash
# 1. Verify exact Mahler-Popken values, super-operator collapse, and all recipes
node tools/cli.mjs verify --recipes docs/education/recipes.json

# 2. Run a single configuration from flags or a copied share URL
node tools/cli.mjs run --bN 1000 --opPow 1 --opFact 1
node tools/cli.mjs run --config "../../index.html?autoplay=1#view=browser&N=30&K=8&bmode=tree&min=0"

# 3. Sweep all 6 operator and search regimes
node tools/cli.mjs sweep --out /tmp/nc-sweep

# 4. Generate candidate recipes
node tools/cli.mjs discover --out /tmp/nc-discover
```

### CLI Flag Reference (Mapped to UI Controls)

| CLI Flag | URL Key | Default | Corresponding UI Control |
| :--- | :---: | :--- | :--- |
| `--view <calc\|browser>` | `view` | `calc` | Top HUD **Calculator / Browser** toggle |
| `--opPow <0\|1>` | `pow` | `0` | **Circuit → Allowed Operations → `^ Exponent`** |
| `--opFact <0\|1>` | `fact` | `0` | **Circuit → Allowed Operations → `! Factorial`** |
| `--bN <int>` | `N` | `1000` | **Landscape Search → Max integer N** |
| `--bK <int\|"">` | `K` | `""` (auto) | **Landscape Search → Cost bound K** |
| `--bMode <value\|tree>` | `bmode` | `value` | **Landscape Search → Search mode** |
| `--bMinimal <0\|1>` | `min` | `1` | **Landscape Search → Minimal only** |
| `--bIdentity <0\|1>` | `id` | `0` | **Landscape Search → Include `x*1, 1^y, x^1`** |

---

## 2. Quantitative Sweep Results

Running `node tools/cli.mjs sweep` reveals how dramatically super-operators and search caps reshape the complexity landscape:

| Configuration | `N` | Reached | Mean `C(n)` | Hardest `n` (`max C`) | Below `3 log₃(n)` | `C(64)` | `C(720)` |
| :--- | :---: | :---: | :---: | :--- | :---: | :---: | :---: |
| `classical-sandwich-N1000` (`R1`) | `1000` | `1000` | `18.274` | `719` (`23`) | `0` | `12` | `19` |
| `powers-enabled-N1000` (`R2`) | `1000` | `1000` | `13.588` | `863` (`19`) | `910` | `7` | `14` |
| `factorial-collapse-N1000` (`R3`) | `1000` | `1000` | `12.462` | `467` (`17`) | `973` | `10` | `3` |
| `super-ops-pow-fact-N1000` (`R4`) | `1000` | `1000` | `11.279` | `565` (`16`) | `991` | `5` | `3` |
| `exhaustive-tree-spectrum-N30-K8` (`R5`) | `30` | `17` | `5.8824` | `11` (`8`) | `0` | — | — |
| `budget-frontier-N1000-K10` (`R6`) | `1000` | `30` | `7.4667` | `22` (`10`) | `0` | — | — |

### Key Empirical Findings

1. **Exact Classical Sandwich (`R1`):** Zero integers out of 1,000 violate $3\log_3(n) \le C(n) \le 3\log_2(n)$. Exact benchmarks confirm $C(11) = 8 > C(12) = 7$, $C(27) = 9$ (lower bound), and $C(47) = 13$.
2. **Super-Operator Collapse (`R2`–`R4`):** Adding `^` alone pulls `910 / 1000` integers beneath $3\log_3(n)$; adding `!` alone pulls `973 / 1000` beneath it and collapses $C(720)$ from `19` to `3` via `(1+1+1)!!`; combining both (`R4`) drops $C(64)$ to `5` via `(1+1)^((1+1+1)!)` and pushes `991 / 1000` below the classical floor.
3. **Sparse Budget Frontier (`R6`):** At fixed cost cap $K = 10$, only `30` integers up to `36` are reachable, leaving visible gaps at hard primes (`23`, `29`, `31`).

---

## 3. Confirmed Recipes (`docs/education/recipes.json`)

| Recipe | Phenomenon | Regime | Launch Live |
| :--- | :---: | :--- | :--- |
| `R1-classical-sandwich-N1000` | `P1` | Classical `{+, ×}` | [Open R1](../../index.html?autoplay=1#view=browser) |
| `R2-powers-enabled-N1000` | `P2` | Exponentiation `{+, ×, ^}` | [Open R2](../../index.html?autoplay=1#view=browser&pow=1) |
| `R3-factorial-collapse-N1000` | `P3` | Factorial `{+, ×, !}` | [Open R3](../../index.html?autoplay=1#view=browser&fact=1) |
| `R4-super-ops-pow-fact-N1000` | `P4` | Combined `{+, ×, ^, !}` | [Open R4](../../index.html?autoplay=1#view=browser&pow=1&fact=1) |
| `R5-exhaustive-tree-spectrum-N30-K8` | `P5` | Full tree cost spectrum | [Open R5](../../index.html?autoplay=1#view=browser&N=30&K=8&bmode=tree&min=0) |
| `R6-budget-frontier-N1000-K10` | `P6` | Fixed brick frontier (`K = 10`) | [Open R6](../../index.html?autoplay=1#view=browser&K=10) |

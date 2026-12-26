# Number Circuits: Phenomena Catalog

> **Purpose:** Field guide linking each empirically confirmed integer-complexity phenomenon (`P1`–`P6`) to its recipe (`R1`–`R6`), clickable live URL, quantitative signature, and number-theoretic mechanism.

---

## P1 — The Classical Mahler–Popken Sandwich (`R1-classical-sandwich-N1000`)

- **Launch Live:** [Open R1 in Number Circuits](../../index.html?autoplay=1#view=browser)
- **Regime:** `classical-mahler-popken` (`{+, ×}`, $N = 1000$)
- **Quantitative Signature:** `1000 / 1000` reached, `mean C = 18.274`, `max C = 23` ($n = 719$), `0` violations of $3\log_3(n)$.
- **What You See:** On the **Cost vs. n** scatter plot, every integer sits cleanly inside the ribbon bounded below by $3\log_3(n)$ (teal) and above by $3\log_2(n)$ (pink). Smooth powers of 3 ($27, 81, 243, 729$) touch the lower curve, while hard primes ($47, 719$) ride the upper edge.
- **Mechanism:** Because $3^{1/3} \approx 1.442$ maximizes value-per-brick among positive integers, powers of 3 achieve the exact lower bound $C(3^m) = 3m$.

---

## P2 — Exponentiation Collapse (`R2-powers-enabled-N1000`)

- **Launch Live:** [Open R2 in Number Circuits](../../index.html?autoplay=1#view=browser&pow=1)
- **Regime:** `super-exponential-collapse` (`{+, ×, ^}`, $N = 1000$)
- **Quantitative Signature:** `mean C = 13.588` (`-25.6%`), `910 / 1000` below $3\log_3(n)$, $C(64) = 7$ (down from `12`), hardest $n = 863$ (`19`).
- **What You See:** The entire scatter cloud drops sharply beneath the teal $3\log_3(n)$ reference curve, with prominent dips at perfect powers ($8, 16, 27, 64, 81, 256, 729$).
- **Mechanism:** Exponentiation turns additive brick spending into exponential value growth ($a^b$ costs $C(a) + C(b)$), breaking the multiplicative $3^{k/3}$ ceiling.

---

## P3 — Zero-Cost Factorial Valleys (`R3-factorial-collapse-N1000`)

- **Launch Live:** [Open R3 in Number Circuits](../../index.html?autoplay=1#view=browser&fact=1)
- **Regime:** `factorial-collapse` (`{+, ×, !}`, $N = 1000$)
- **Quantitative Signature:** `mean C = 12.462`, `973 / 1000` below $3\log_3(n)$, $C(720) = 3$ (down from `19`), hardest $n = 467$ (`17`).
- **What You See:** Deep vertical plunge at $n = 6 = 3!$ (cost `3`), $n = 120 = 5!$ (cost `5`), and $n = 720 = 3!!$ (cost `3`), pulling surrounding multiples and sums downward in wide basins.
- **Mechanism:** Postfix factorial carries zero brick cost, so iterating `!` on small integers leaps across orders of magnitude (`3 → 6 → 720`) for free.

---

## P4 — Combined Super-Operator Synergy (`R4-super-ops-pow-fact-N1000`)

- **Launch Live:** [Open R4 in Number Circuits](../../index.html?autoplay=1#view=browser&pow=1&fact=1)
- **Regime:** `super-exponential-collapse` (`{+, ×, ^, !}`, $N = 1000$)
- **Quantitative Signature:** `mean C = 11.279`, `991 / 1000` below $3\log_3(n)$, $C(64) = 5$ via $2^{3!}$, $C(720) = 3$, hardest $n = 565$ (`16`).
- **What You See:** Nearly every integer up to 1,000 sits below the classical lower bound, and cross-operator shortcuts like $64 = (1+1)^{(1+1+1)!}$ undercut either operator alone.
- **Mechanism:** Composing zero-cost factorials inside exponents ($a^{b!}$) creates doubly super-exponential shortcuts.

---

## P5 — Exhaustive Suboptimal Tree Spectrum (`R5-exhaustive-tree-spectrum-N30-K8`)

- **Launch Live:** [Open R5 in Number Circuits](../../index.html?autoplay=1#view=browser&N=30&K=8&bmode=tree&min=0)
- **Regime:** `exhaustive-tree-spectrum` (`N = 30`, `K = 8`, `mode = tree`, `minimalOnly = false`)
- **Quantitative Signature:** `17` integers reached within $K \le 8$ with full non-minimal canonical tree counts preserved.
- **What You See:** Clicking any small row (such as `6` or `12`) reveals a multi-level **Cost spectrum** showing how quickly the number of distinct canonical circuits explodes as you permit 1, 2, or 3 extra bricks.
- **Mechanism:** Turning off dominance pruning retains every non-minimal $(v, k)$ derivation, exposing the combinatorial growth of redundant arithmetic circuits.

---

## P6 — Fixed Brick Budget Frontier (`R6-budget-frontier-N1000-K10`)

- **Launch Live:** [Open R6 in Number Circuits](../../index.html?autoplay=1#view=browser&K=10)
- **Regime:** `budget-frontier-edge-case` (`N = 1000`, `K = 10`)
- **Quantitative Signature:** `30` integers reached out of 1,000; `max n = 36`, while hard primes (`23`, `29`, `31`) remain completely unreachable.
- **What You See:** The scatter plot ends abruptly at $n = 36$ with visible horizontal gaps above $22$, illustrating the exact finite frontier reachable on a 10-brick budget.
- **Mechanism:** Under `{+, ×}`, the largest integer buildable with $k$ ones follows OEIS A000792 ($f(10) = 4 \cdot 3^2 = 36$), so every integer $> 36$ — plus hard primes below `36` — requires $k \ge 11$.

---
title: "USAC: Universal RANSAC Framework"
date: 2026-05-03
summary: "Unifying framework for practical RANSAC (stages 0–4); USAC-1.0 fills four modules — sampling (PROSAC), model verification (SPRT), degeneracy handling (DEGENSAC), and local optimisation (LO-RANSAC) — in a single reference C++ implementation, with an SPRT-corrected stopping criterion."
tags: ["robust-estimation"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [ransac]
failureModes: []
relations:
  - type: compared_with
    target: barath-magsac
    confidence: high
sources:
  primary: raguram2013-usac
  notes: |
    Unifying engineering framework over the RANSAC family. The framework
    has stages 0–4 (Fig. 1); USAC-1.0 fills four modules with
    independently swappable variants:
    (1) sampling (PROSAC quality-ordered draws over a growing top-ranked
    set, covering the full set after $T_N$ samples); (2) verification (SPRT — Sequential Probability
    Ratio Test, $\Lambda_j = \prod p(x_r|H_b)/p(x_r|H_g)$, Eq. 9 —
    rejects bad models early when $\Lambda_j > A$); (3) degeneracy
    handling (DEGENSAC — for fundamental matrix, detects ≥ 5 of 7
    minimal-sample correspondences related by a homography and runs
    a model-completion step); (4) local optimisation (LO-RANSAC
    inner-loop with iteratively reweighted least-squares refit).
    SPRT-corrected stopping criterion (Eqs. 13, 15) at confidence $\eta_0$;
    the nonrandomness test (significance $\psi = 0.05$, Eq. 12) belongs
    to the non-uniform-sampling stopping modification (§4.5.1). Tested
    inlier-ratio range 10–92% across homography, fundamental, and
    essential matrix benchmarks. Reference open-source implementation
    is USAC-1.0.
---

# Goal

Robustly fit a parametric model to a set $P$ of $N$ data points where an unknown fraction are inliers consistent with the true model within threshold $t$, and the remainder are outliers with arbitrary residuals. Inputs: data set $P$; minimal sample size $m$; inlier-distance threshold $t$; confidence target $\eta_0$ (typically 0.95 or 0.99); a per-point quality ordering for the PROSAC sampler; SPRT type-I error $\alpha$ and type-II error $\beta$. Outputs: model parameters $\theta^*$, inlier set $I^*$, and a locally-refined model fitted on a nonminimal sample drawn from $I^*$. The defining property is that USAC is an engineering framework that organises the RANSAC hypothesise-and-verify loop into stages 0–4 (Fig. 1), and USAC-1.0 fills four modules of it — sampling, model verification, degeneracy handling, and local optimisation — with the best-known variant per module (PROSAC, SPRT, DEGENSAC, LO-RANSAC) into a single reference open-source C++ implementation, USAC-1.0. Tested inlier-ratio range: 10–92% across homography, fundamental matrix, and essential matrix benchmarks.

# Algorithm

Let $P$ denote the data set and $N = |P|$ the number of points.
Let $m$ denote the minimal sample size required to instantiate the model.
Let $t$ denote the inlier-distance threshold and $\varepsilon$ the fraction of inliers in the data set.
Let $\eta_0$ denote the confidence target for the stopping criterion.
Let $\delta$ denote the probability that a randomly chosen datum is consistent with an incorrect model.
Let $\Lambda_j$ denote the cumulative SPRT likelihood ratio after evaluating $j$ data points.
Let $A$ denote the SPRT decision threshold.
Let $T_N$ denote the PROSAC sample-count parameter — after $T_N$ samples PROSAC has drawn the samples of plain RANSAC (§3.2.2).
Let $\psi$ denote the nonrandomness significance level of the non-uniform-sampling stopping criterion (§4.5.1).

:::definition[SPRT likelihood ratio]
At the $j$-th data-point evaluation of a candidate model, the cumulative likelihood ratio of the bad-model hypothesis $H_b$ over the good-model hypothesis $H_g$:

$$
\Lambda_j = \prod_{r=1}^{j} \frac{p(x_r \mid H_b)}{p(x_r \mid H_g)} \quad \text{(Eq. 9)}.
$$

When $\Lambda_j > A$, the candidate model is rejected without evaluating the remaining points.
:::

:::definition[Runtime decomposition]
Run time of RANSAC (§3.4, Stage 3a):

$$
t = k \cdot (t_M + m_S \cdot t_V) \quad \text{(Eq. 6)},
$$

where $k$ is the number of samples, $m_S$ is the number of models per minimal sample, and $t_M$ and $t_V$ are the time to compute the model parameters and to verify a model (for plain RANSAC, $t_V = N$ in per-point units). SPRT reduces $t_V$; PROSAC reduces $k$; LO-RANSAC reduces the $k$ required to attain $\eta_0$ confidence.
:::

:::definition[SPRT-corrected stopping criterion]
The probability of finding a better model than the current best, accounting for stochastic early rejection (§4.5.2), as printed in the paper:

$$
\eta = \left(1 - (1 - \alpha)/\varepsilon^m\right)^k \quad \text{(Eq. 13)},
$$

where $\alpha$ is the probability that a good model is rejected by the SPRT. Since $\alpha$ is not constant, being re-estimated from the current $\varepsilon$ and $\delta$, the paper gives the product over the $l$ SPRT tests

$$
\eta = \prod_{i=0}^{l} \left(1 - (1 - A_i^{-h_i})/\varepsilon^m\right)^{k_i} \quad \text{(Eq. 15)},
$$

where $\alpha_i = A_i^{-h_i}$ is the rejection probability for threshold $A_i$ and $h_i$ solves Eq. 14; $\alpha_i$ is recomputed each time $A_i$ is updated. The paper prints $/\varepsilon^m$ here and in Eq. 10 ($\eta_R=(1-1/\varepsilon^m)^k$); since $0<\varepsilon\le 1$ the base is non-positive, so this is a typesetting error — consistent with Eq. 3, the intended forms are $\eta=(1-(1-\alpha)\varepsilon^m)^k$ and $\eta=\prod_{i=0}^{l}(1-(1-A_i^{-h_i})\varepsilon^m)^{k_i}$.
:::

## Procedure

:::algorithm[USAC]
::input[Data set $P$ ($N$ points, optionally quality-ordered); minimal sample size $m$; inlier threshold $t$; confidence target $\eta_0$; SPRT parameters $\alpha$, $\beta$; nonrandomness significance $\psi$.]
::output[Model parameters $\theta^*$, inlier set $I^*$, and a locally-refined model.]

1. **Stage 1 — Sampling.** Draw a minimal sample of size $m$ using the PROSAC progressive sampler: order data points by quality score, draw from a progressively growing set of top-ranked points; after $T_N$ samples PROSAC has covered the full set. PROSAC alone tends to draw spatially clustered, degeneracy-prone samples; USAC relies on the degeneracy module and local optimisation to compensate (§4.1, §5.1–5.2).
2. **Stage 1b — Sample check.** Reject samples that fail problem-specific pre-conditions (e.g., the oriented-area/chirality sign test for homography, §3.2); USAC-1.0 does not rely on it (§4.1).
3. **Stage 3a — Model fit and SPRT verification.** Instantiate $\theta_j$ from the sample. For each data point in turn, accumulate $\Lambda_j$ via Eq. (9). Reject the model early when $\Lambda_j > A$; accept when all points are evaluated and $|I_j| > |I^*|$.
4. **Stage 3b — Degeneracy detection (DEGENSAC).** The degeneracy module calls a user-provided, problem-specific check (§4.3); DEGENSAC is the fundamental-matrix instance. For fundamental-matrix estimation, check whether $\geq 5$ of the 7 minimal-sample correspondences are related by a homography. If degenerate, run a model-completion step to recover off-plane inliers.
5. **Stage 4 — Local optimisation.** When $|I_j|$ is the new best and the overlap with the previous best inlier set is $< 95\%$, draw 10–20 nonminimal samples from $I_j$ and refit via iteratively reweighted least squares; retain the best refit.
6. **Stopping criterion.** Update $\hat\varepsilon$, $\hat\delta$, $A$, and $\alpha_i$; compute $\eta$ via Eq. (13)/(15) and terminate when it falls under the predefined threshold (§4.5). With non-uniform sampling, the stopping length must also satisfy the nonrandomness test with significance $\psi = 0.05$ (Eq. 12, §4.5.1).
:::

# Implementation

SPRT verification stage in Rust:

```rust
pub trait Sampler<P> {
    fn next_sample<'a>(&mut self, points: &'a [P], s: usize) -> Vec<&'a P>;
}

pub trait Verifier<M> {
    /// SPRT decision threshold A; depends on epsilon, delta, type-I/II errors.
    fn threshold(&self) -> f64;
    /// Per-point likelihood ratio increment p(x | H_b) / p(x | H_g).
    fn lr(&self, model: &M, point_residual: f64) -> f64;
}

pub trait LocalOptimizer<M> {
    /// Refit on a nonminimal sample drawn from the inlier set; return improved model.
    fn optimize(&self, model: &M, inliers: &[usize]) -> Option<M>;
}

pub trait DegeneracyChecker<M> {
    /// Return true if the minimal sample is degenerate for this model class.
    fn is_degenerate(&self, sample_residuals: &[f64]) -> bool;
}

/// SPRT verification inner loop (Eq. 9). Returns the inlier count or
/// None if the model was rejected early.
pub fn usac_verify<M, V: Verifier<M>>(
    model: &M,
    residuals: impl Iterator<Item = f64>,
    thresh: f64,
    verifier: &V,
) -> Option<usize> {
    let a = verifier.threshold();
    let mut lambda: f64 = 1.0;
    let mut inliers = 0usize;
    for r in residuals {
        lambda *= verifier.lr(model, r);
        if lambda > a {
            return None;
        }
        if r <= thresh { inliers += 1; }
    }
    Some(inliers)
}
```

# Remarks

- USAC is a unifying engineering decomposition, not a single new mathematical technique. The reference C++ implementation (USAC-1.0) makes every module independently switchable, enabling isolated evaluation of SPRT-only, PROSAC-only, or LO-only effects on the same code path.
- SPRT verification gave a 2–9× runtime improvement over standard RANSAC in the multiview-geometry experiments of earlier work (Chum & Matas 2008; Raguram et al. 2008, cited in §3.4.3).
- The LO-RANSAC inner loop reduces the number of required outer iterations by a factor of 2–3 compared with vanilla RANSAC, bringing the observed iteration count in line with the theoretical prediction of Eq. (3) (§3.5.1).
- DEGENSAC handles planar degeneracy in fundamental-matrix estimation: when $\geq 5$ of the 7 minimal-sample correspondences lie on a common 3D plane, a model-completion step recovers the correct solution. USAC-1.0's degeneracy module calls a user-provided, problem-specific check (§4.3).
- The non-uniform-sampling stopping criterion uses nonrandomness significance level $\psi = 0.05$ (§4.5.1, Eq. 12); the SPRT correction is the separate Eq. 13/15 (§4.5.2).
- See [`ransac`](/atlas/ransac) for the four design axes that organise the modern RANSAC family, and [`fischler-bolles-ransac`](/atlas/fischler-bolles-ransac) for the founding paradigm USAC unifies.

## When to choose USAC over MAGSAC

[MAGSAC](/atlas/barath-magsac) addresses a different axis of practical RANSAC: it eliminates the user-tuned inlier threshold $t$ by treating the noise scale $\sigma$ as a random variable on $[0, \sigma_\mathrm{max}]$ and marginalising the quality function over $\sigma$ ($\sigma$-consensus, weighted least-squares refit). USAC instead unifies an engineering decomposition (PROSAC + SPRT + LO-RANSAC + DEGENSAC) but keeps a fixed scalar $t$. The two are orthogonal, not competing.

| | USAC | MAGSAC |
|---|---|---|
| Inlier threshold | fixed scalar $t$ | marginalised over $\sigma \in [0, \sigma_\mathrm{max}]$ |
| Scope | sampler / verifier / LO / degeneracy modules | model quality + weighted-LSQ refit |
| Verification cost | early-rejected via SPRT | full-data $\sigma$-loop with $d = 10$ partitions |
| Final fit | LO-RANSAC (inner RANSAC + IRLS) on the inlier set | weighted least squares on marginalised per-point weights |
| Degeneracy | user-provided check (DEGENSAC for fundamental matrix) | degeneracy test inside the validation step |

Editorial guidance (neither paper compares USAC with MAGSAC). Choose USAC when (1) the inlier threshold $t$ is well calibrated for the imagery and stable across the dataset; (2) cheap early-rejecting hypothesis verification via SPRT matters; (3) the problem is fundamental-matrix estimation under planar-degenerate scenes — DEGENSAC's model-completion step handles it (§5.2, example E).

Choose MAGSAC when (1) the inlier threshold is unknown or varies scene-to-scene — $\sigma_\mathrm{max} = 10$ px is a less sensitive upper bound; (2) geometric accuracy on real-world data outweighs verification speed — the weighted-LSQ refit on marginalised weights was the most accurate on 5 of 6 real-world datasets in the MAGSAC paper (versus RANSAC/MSAC/LO variants, not USAC); (3) the user wants a single hyperparameter ($\sigma_\mathrm{max}$) rather than a per-problem $t$ tune.

The two are stackable: MAGSAC reuses the SPRT pre-screen from USAC (with $\tau_\mathrm{ref} = 1$ px); USAC's LO-RANSAC inner loop can be replaced with MAGSAC's weighted-LSQ refit (MAGSAC §4.1, §4.3).

# References

1. R. Raguram, O. Chum, M. Pollefeys, J. Matas, J.-M. Frahm. *USAC: A Universal Framework for Random Sample Consensus.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 35(8):2022–2038, 2013. [ieeexplore.ieee.org](https://ieeexplore.ieee.org/document/6365642)

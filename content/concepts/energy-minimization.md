---
title: "Energy Minimization"
date: 2026-05-16
summary: "The framework that poses image labelling and segmentation as minimising an objective combining a per-pixel data term and a pairwise smoothness term over a graph of pixels."
tags: ["graph-based"]
author: "Vitaly Vorobyev"
domain: segmentation
difficulty: intermediate
prerequisites: []
sources:
  primary: boykov2001-graph-cut-segmentation
  references:
    - rother2004-grabcut
    - felzenszwalb2004-graph-segm
    - boykov2001-fast-energy-minimization
---

# Definition

Energy minimization is the framework in which an image labelling or segmentation problem is posed as finding the assignment of labels to pixels — or to graph nodes representing pixels — that minimises a scalar objective combining per-element fidelity to observed data and pairwise penalties for labelling discontinuities between neighbouring elements.

:::definition[MRF energy for image labelling]
Given a pixel set $\mathcal{P}$, a neighbourhood system $\mathcal{N} \subseteq \mathcal{P} \times \mathcal{P}$, a discrete label set $\mathcal{L}$, and a labelling $\mathbf{f} : \mathcal{P} \to \mathcal{L}$, the Markov-random-field (Gibbs) energy is

$$E(\mathbf{f}) = \sum_{p \in \mathcal{P}} D_p(f_p) + \sum_{(p,q) \in \mathcal{N}} V_{pq}(f_p, f_q).$$

Input: an image or feature array over $\mathcal{P}$, a label set $\mathcal{L}$, and cost functions $D_p$, $V_{pq}$. Output: the labelling $\mathbf{f}^\star = \arg\min_{\mathbf{f}} E(\mathbf{f})$.
:::

The data term $D_p(f_p)$ measures how well label $f_p$ fits the observed evidence at pixel $p$ — typically a negative log-likelihood under an appearance model. The smoothness term $V_{pq}(f_p, f_q)$ penalises label disagreement between neighbouring pixels, encoding the prior that labels vary slowly except at real boundaries.

# Mathematical Description

## Data and smoothness decomposition

In Boykov-Jolly interactive binary segmentation, the label set is $\mathcal{L} = \{\text{obj}, \text{bkg}\}$ and the energy separates into a region term and a boundary term,

$$E(\mathbf{A}) = \lambda \cdot R(\mathbf{A}) + B(\mathbf{A}), \qquad R(\mathbf{A}) = \sum_{p} R_p(A_p), \quad B(\mathbf{A}) = \sum_{\{p,q\} \in \mathcal{N}} B_{pq} \cdot \delta(A_p \neq A_q),$$

where $\lambda \geq 0$ trades region evidence against boundary evidence. The region penalty is a seed-histogram log-likelihood, $R_p(\text{obj}) = -\ln\Pr(I_p \mid O)$; the boundary penalty $B_{pq} \propto \exp(-(I_p - I_q)^2 / 2\sigma^2)\,/\,\mathrm{dist}(p,q)$ is large at low-contrast pixel pairs and small across strong edges.

GrabCut generalises this to colour images: each appearance model is a $K = 5$-component full-covariance Gaussian mixture in RGB, and the Gibbs energy over binary opacities $\alpha$, component assignments $k$, and parameters $\theta$ is $E(\alpha, k, \theta, z) = U(\alpha, k, \theta, z) + V(\alpha, z)$ with smoothness term

$$V(\alpha, z) = \gamma \sum_{(m,n) \in \mathcal{C}} [\alpha_n \neq \alpha_m]\,\exp\!\bigl(-\beta \|z_m - z_n\|^2\bigr),$$

where $\beta = \bigl(2\langle (z_m - z_n)^2 \rangle\bigr)^{-1}$ is estimated per image from all neighbouring pixel pairs and $\gamma = 50$ is a fixed constant.

## Graph-cut solution for binary labels

For binary labellings the energy is minimised globally by mapping it to an s-t graph: every pixel is a node, a source $S$ represents the object terminal and a sink $T$ the background terminal. Undirected n-links between neighbours carry the boundary weights $B_{pq}$; the t-links $\{p,S\}$ and $\{p,T\}$ (also undirected) carry $\lambda R_p(\text{bkg})$ and $\lambda R_p(\text{obj})$ respectively. Seed pixels receive a t-link weight $K = 1 + \max_p \sum_{q} B_{pq}$, large enough that cutting a seed's t-link always costs more than cutting all its n-links, so hard constraints are never violated.

A minimum s-t cut is computable in low-order polynomial time by max-flow algorithms, and Boykov-Jolly's Theorem 1 shows that, with their edge weights, it corresponds exactly to the global minimum of $E$ among labellings satisfying the hard constraints. This is the tractability result at the heart of the framework, here for the binary energy above with $B_{pq} \geq 0$.

## GrabCut iterative formulation

GrabCut minimises the joint objective over $(\alpha, k, \theta)$ by coordinate descent: (1) assign each unknown pixel to the mixture component minimising its data term; (2) re-estimate each component's mean, covariance, and weight from its assigned pixels; (3) minimise over $\alpha$ by a global graph min-cut; (4) repeat until $E$ stops decreasing. Each sub-step minimises $E$ over one group of variables, so $E$ decreases monotonically — convergence to a local minimum is guaranteed, global optimality of the joint objective is not.

## Greedy region merging as a contrast

Felzenszwalb-Huttenlocher segmentation operates on a pixel-neighbourhood graph like the one above, but with dissimilarity edge weights and no terminals, and follows a different principle: it is not posed as the minimiser of a scalar energy. It applies a greedy Kruskal-style merge governed by a pairwise boundary predicate,

$$D(C_1, C_2) = \bigl[\mathrm{Dif}(C_1, C_2) > \mathrm{MInt}(C_1, C_2)\bigr], \quad \mathrm{MInt}(C_1, C_2) = \min\bigl(\mathrm{Int}(C_1) + \tfrac{k}{|C_1|},\; \mathrm{Int}(C_2) + \tfrac{k}{|C_2|}\bigr),$$

where $\mathrm{Int}(C)$ is the largest edge in a component's minimum spanning tree and $\mathrm{Dif}$ the minimum edge crossing two components. Edges are visited in non-decreasing weight order and two components merge only when no boundary evidence separates them. The output provably satisfies formal 'neither too fine nor too coarse' properties despite the greedy merge decisions.

# Numerical Concerns

**Submodularity as the tractability condition.** As a standard result, the exact graph-cut guarantee for binary energies requires submodularity — $V_{pq}(\ell,\ell) + V_{pq}(\ell',\ell') \le V_{pq}(\ell,\ell') + V_{pq}(\ell',\ell)$. The cited sources do not state this general condition, only special cases. Boykov and Jolly require non-negative boundary penalties. Boykov, Veksler and Zabih require the triangle inequality $V_{pq}(f_p,f_q) \le V_{pq}(f_p,\alpha) + V_{pq}(\alpha,f_q)$ for an expansion move, which is this condition for the binary choice between keeping a label and taking $\alpha$. The Potts smoothness term with non-negative weights is automatically submodular; non-submodular terms cannot in general be solved exactly by min-cut.

**Multi-label NP-hardness.** For $|\mathcal{L}| > 2$, minimising the Potts energy on an arbitrary pixel set and neighbourhood is NP-hard (Boykov, Veksler and Zabih), so the exact binary construction above does not extend directly. The statement does not cover every metric smoothness term: exact cuts exist for convex terms on ordered labels, such as $|f_p - f_q|$. [Expansion and swap moves](/atlas/alpha-expansion-graph-cuts) find approximate minima of multi-label energies.

**The seed constant and edge precision.** The constant $K$ must strictly exceed the largest pixel n-link sum. As an implementation caveat (not part of the source method), if floating-point edge weights are rounded to integers for a faster integer max-flow solver, compute $K$ after rounding so that it still exceeds the largest n-link sum.

**The smoothness weight and its units.** In the Boykov-Jolly energy, $\lambda$ trades log-likelihoods (nats) against contrast-based boundary penalties that the source defines only up to proportionality, so $\lambda$ has no natural scale. GrabCut normalises the contrast term by an image-adaptive $\beta$; its smoothness weight $\gamma = 50$ was tuned on a 15-image training set and reported to work across a wide variety of images.

**Sensitivity of the data term.** GrabCut reports failure cases: background inside the rectangle not adequately represented in the background region, and camouflage — partially overlapping foreground/background colour distributions — which needs significant extra user interaction.

**Convergence of the GrabCut alternation.** The coordinate-descent loop decreases $E$ monotonically because each sub-step minimises $E$ over one variable group; convergence is to a local minimum, with no guarantee on the joint objective.

# Where it appears

Energy minimization in the MRF sense organises the pages below, each instantiating the framework differently in label set, appearance model, and minimisation strategy.

- [graph-cut-segmentation](/atlas/graph-cut-segmentation) — the direct implementation of binary MRF energy minimisation via s-t graph cut. The user supplies seed pixels; the algorithm returns the globally optimal labelling under $E(\mathbf{A}) = \lambda R(\mathbf{A}) + B(\mathbf{A})$ subject to hard seed constraints. Any labelling error is a consequence of the cost-function design, not of the minimiser.
- [grabcut-iterative-segmentation](/atlas/grabcut-iterative-segmentation) — extends the binary energy with RGB Gaussian-mixture appearance models and replaces one-shot min-cut with iterative coordinate descent over opacity, component assignment, and model parameters. The user supplies only a bounding rectangle; the alternation decreases energy monotonically to a local minimum.
- [alpha-expansion-graph-cuts](/atlas/alpha-expansion-graph-cuts) — extends graph cuts to more than two labels. Each expansion or swap move is a binary problem solved by one minimum cut, and the moves repeat until none lowers the energy, which gives a local minimum with respect to these moves.
- [felzenszwalb-graph-segmentation](/atlas/felzenszwalb-graph-segmentation) — operates on a pixel-neighbourhood graph with dissimilarity weights and no terminals, and is not posed as an energy minimiser. Its boundary predicate is a local greedy criterion; the method is unsupervised, produces a variable-count multi-region partition, and belongs to this framework only by shared graph vocabulary, not by optimisation principle.

# References

1. Y. Boykov, M.-P. Jolly. *Interactive Graph Cuts for Optimal Boundary & Region Segmentation of Objects in N-D Images.* IEEE ICCV, 2001.
2. C. Rother, V. Kolmogorov, A. Blake. *GrabCut: Interactive Foreground Extraction using Iterated Graph Cuts.* ACM SIGGRAPH, 2004.
3. P. F. Felzenszwalb, D. P. Huttenlocher. *Efficient Graph-Based Image Segmentation.* International Journal of Computer Vision, 59(2):167–181, 2004.
4. D. M. Greig, B. T. Porteous, A. H. Seheult. *Exact Maximum A Posteriori Estimation for Binary Images.* Journal of the Royal Statistical Society B, 51(2):271–279, 1989.
5. Y. Boykov, O. Veksler, R. Zabih. *Fast Approximate Energy Minimization via Graph Cuts.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 23(11):1222–1239, 2001.

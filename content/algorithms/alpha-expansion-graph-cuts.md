---
title: "Graph Cuts: Alpha-Expansion and Swap Moves"
date: 2027-01-02
summary: "Minimises a multi-label energy of data costs and pairwise smoothness costs by large moves, each found exactly with one minimum cut; for a metric smoothness term the expansion result is within a known factor of the optimum."
tags: ["classical", "graph-based", "optimization"]
domain: segmentation
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [energy-minimization]
failureModes: []
relations:
  - type: feeds_into
    target: graphcut-textures
    confidence: high
sources:
  primary: boykov2001-fast-energy-minimization
  notes: |
    Boykov, Veksler, Zabih, IEEE TPAMI 23(11), 2001. Energy Eq. 1; metric and
    semi-metric conditions Eqs. 2-4; swap graph Sec. 4; expansion graph Sec. 5;
    bounds Sec. 6; NP-hardness Sec. 7 and Appendix; Tsukuba results Sec. 8.3,
    Figs. 12 and 13. Source and sink roles, the finite stand-in for infinity
    and the tie rule of the code are implementation conventions. The small
    example without the triangle inequality is computed for this page.
---

# Goal

Find a labelling of pixels that has low energy. The input is a pixel set, a neighbourhood system, a finite set of labels, a data cost per pixel and label, and a smoothness cost per neighbouring pair. The output is one label per pixel, such as a disparity, an intensity or a motion vector. Each step changes many pixels at once: an expansion move or a swap move. The best move of each kind is found exactly with one minimum cut. The result is a local minimum over these moves, not in general the global minimum.

# Algorithm

Let $\mathcal{P}$ denote the set of pixels and $\mathcal{N}$ the set of unordered pairs $\{p,q\}$ of interacting pixels.
Let $\mathcal{L}$ denote the finite label set and $f_p \in \mathcal{L}$ the label of pixel $p$.
Let $D_p(l) \ge 0$ denote the data cost of label $l$ at $p$.
Let $V_{pq}(\alpha,\beta)$ denote the smoothness cost of the labels $\alpha$ and $\beta$ on the pair $\{p,q\}$, written $V(\alpha,\beta)$ below.
Let $\mathcal{N}_p$ denote the neighbours of $p$.

:::definition[Energy]
Each pair is counted once. The weight between the two sums is part of $V$.

$$
E(f) = \sum_{\{p,q\} \in \mathcal{N}} V_{pq}(f_p, f_q) + \sum_{p \in \mathcal{P}} D_p(f_p).
$$
:::

:::definition[Semi-metric and metric]
$V$ is a semi-metric if it satisfies the first two conditions, and a metric if it also satisfies the triangle inequality.

$$
\begin{aligned}
V(\alpha,\beta) = 0 &\iff \alpha = \beta, \\
V(\alpha,\beta) &= V(\beta,\alpha) \ge 0, \\
V(\alpha,\beta) &\le V(\alpha,\gamma) + V(\gamma,\beta).
\end{aligned}
$$
:::

| Smoothness cost, constant $K$ | Class | Move types |
|---|---|---|
| Potts, $K$ if $\alpha \ne \beta$, else 0 | metric | expansion, swap |
| Truncated absolute distance, $\min(K, \lvert\alpha-\beta\rvert)$ | metric | expansion, swap |
| Truncated quadratic, $\min(K, \lvert\alpha-\beta\rvert^2)$ | semi-metric | swap |

On three or more consecutive integer labels, the truncated quadratic satisfies the triangle inequality only for $K \le 2$.

With two labels, the Potts energy is minimised exactly by one cut, as in [binary graph-cut segmentation](/atlas/graph-cut-segmentation). With more than two labels, minimising the Potts energy on an arbitrary pixel set and neighbourhood is NP-hard. Some other terms still permit an exact minimum: convex costs on ordered labels, such as $\lvert\alpha-\beta\rvert$, have exact graph-cut methods.

## Moves

:::definition[Alpha-beta swap]
Some pixels labelled $\alpha$ take $\beta$, and some labelled $\beta$ take $\alpha$. All other labels stay.
:::

:::definition[Alpha-expansion]
Any set of pixels changes its label to $\alpha$. No other change occurs.
:::

A move that changes a single pixel is a special case of both.

## Swap graph

The vertices are two terminals $\alpha$ and $\beta$ and the pixels $\mathcal{P}_{\alpha\beta}$ that carry either label. Each such pixel has a t-link to each terminal. Each neighbouring pair inside $\mathcal{P}_{\alpha\beta}$ has an n-link.

| Edge | Weight | For |
|---|---|---|
| $t^{\alpha}_p$ | $D_p(\alpha) + \sum_{q \in \mathcal{N}_p,\, q \notin \mathcal{P}_{\alpha\beta}} V(\alpha, f_q)$ | $p \in \mathcal{P}_{\alpha\beta}$ |
| $t^{\beta}_p$ | $D_p(\beta) + \sum_{q \in \mathcal{N}_p,\, q \notin \mathcal{P}_{\alpha\beta}} V(\beta, f_q)$ | $p \in \mathcal{P}_{\alpha\beta}$ |
| $e_{\{p,q\}}$ | $V(\alpha, \beta)$ | $\{p,q\} \in \mathcal{N}$, $p, q \in \mathcal{P}_{\alpha\beta}$ |

A cut $\mathcal{C}$ severs exactly one t-link of each pixel. The pixel takes the label of the terminal whose t-link is cut, that is, of the terminal it is separated from. The cut cost is $\lvert\mathcal{C}\rvert = E(f^{\mathcal{C}}) - K_0$, where $K_0$ collects the terms that do not touch $\mathcal{P}_{\alpha\beta}$. The construction needs a semi-metric.

## Expansion graph

The vertices are the terminals $\alpha$ and $\bar\alpha$, all pixels, and one auxiliary node $a = a_{\{p,q\}}$ for each neighbouring pair with $f_p \ne f_q$.

| Edge | Weight | For |
|---|---|---|
| $t^{\alpha}_p$ | $D_p(\alpha)$ | all $p$ |
| $t^{\bar\alpha}_p$ | $\infty$ | $f_p = \alpha$ |
| $t^{\bar\alpha}_p$ | $D_p(f_p)$ | $f_p \ne \alpha$ |
| $e_{\{p,q\}}$ | $V(f_p, \alpha)$ | $f_p = f_q$ |
| $e_{\{p,a\}}$ | $V(f_p, \alpha)$ | $f_p \ne f_q$ |
| $e_{\{a,q\}}$ | $V(\alpha, f_q)$ | $f_p \ne f_q$ |
| $t^{\bar\alpha}_a$ | $V(f_p, f_q)$ | $f_p \ne f_q$ |

The same cut-to-label rule applies: $p$ takes $\alpha$ if $t^{\alpha}_p$ is cut, and keeps $f_p$ if $t^{\bar\alpha}_p$ is cut. The minimum cut satisfies $\lvert\mathcal{C}\rvert = E(f^{\mathcal{C}})$, with no additive constant. This needs a metric: cutting one of the three edges at an auxiliary node is then never dearer than cutting the other two.

## Procedure

:::algorithm[Expansion or swap minimisation]
::input[Data costs $D_p$; smoothness cost $V$, a metric for expansion or a semi-metric for swap; initial labelling $f$.]
::output[Labelling $f$ that no move of the chosen kind improves.]

1. Take the labels (expansion) or the label pairs (swap) in a fixed or random order.
2. For each of them, build the graph, compute the minimum cut and read the labelling $\hat f$.
3. Replace $f$ by $\hat f$ if $E(\hat f) < E(f)$.
4. Repeat from step 1 while the last pass improved the energy at least once.
:::

One execution of steps 2 and 3 is an iteration, and one pass over all labels or pairs is a cycle. The procedure ends after a finite number of cycles. The authors find that the initial labelling changes the result little, and that a constant labelling is usually good enough.

## Quality of the expansion result

:::theorem[Bound for expansion moves]
If $\hat f$ is a local minimum under expansion moves and $f^{*}$ is a global minimum, then $E(\hat f) \le 2c\, E(f^{*})$.
:::

:::definition[Penalty ratio]
For pair-dependent costs, $c$ is the largest ratio over the neighbouring pairs.

$$
c = \max_{\{p,q\} \in \mathcal{N}} \frac{\max_{\alpha \ne \beta} V_{pq}(\alpha,\beta)}{\min_{\alpha \ne \beta} V_{pq}(\alpha,\beta)}.
$$
:::

The Potts model has $c = 1$, so the factor is 2. The argument of the paper's proof relies on $D_p \ge 0$ and does not need the triangle inequality. The metric condition is what lets one cut find the best move.

Swap moves have no such bound. Take three pixels in a row and labels $a, b, c$ with $V(a,b) = V(b,c) = K/2$ and $V(a,c) = K$, a large constant. Let the data costs on pixels 1 to 3 be $(0, K, K)$ for $a$, $(K, 0, K)$ for $b$ and $(2, 2, 0)$ for $c$. The labelling $(a,b,c)$ is a swap local minimum of energy $K$, while $(c,c,c)$ has energy 4.

For a semi-metric $V$, the bound can be recovered. Run expansion on a Potts energy with the same data costs and a weight $r$ between the smallest and largest value of $V$ on different labels. The result is within $2c$ of the minimum of the original energy, with $c$ the ratio of those two values.

## Without the triangle inequality

The minimum cut can then sever two edges at an auxiliary node, and its value falls below the energy of its labelling. The move is no longer the best one and can raise the energy.

:::example[A move that raises the energy]
Two neighbouring pixels take labels 0 to 3, with $V = \min(9, (\alpha-\beta)^2)$. The data costs are $D_1 = (12,10,2,2)$ and $D_2 = (5,8,4,1)$, the labelling is $f = (3,1)$, and $\alpha = 0$.

The minimum cut has value 12 and gives $(3,0)$. Its energy is 16, above $E(f) = 14$. The cut severs the edges of weight $V(0,1) = 1$ and $V(3,1) = 4$, although the labelling $(3,0)$ costs $V(3,0) = 9$.
:::

The test of step 3 rejects this move, provided that $E$ is recomputed from the labelling and not taken from the cut value.

# Implementation

A maximum-flow routine for small graphs, in Rust:

```rust
const INF: i64 = 1 << 50; // must exceed the sum of all finite capacities

/// Edmonds-Karp on a dense capacity matrix, source 0, sink 1.
/// Returns `true` for the nodes still reachable from the source after the maximum flow.
fn source_side(c: &mut [Vec<i64>]) -> Vec<bool> {
    loop {
        let mut prev = vec![None; c.len()];
        prev[0] = Some(0);
        let mut queue = vec![0];
        let mut head = 0;
        while head < queue.len() {
            let u = queue[head];
            head += 1;
            for w in 0..c.len() {
                if c[u][w] > 0 && prev[w].is_none() {
                    prev[w] = Some(u);
                    queue.push(w);
                }
            }
        }
        if prev[1].is_none() {
            return prev.iter().map(Option::is_some).collect();
        }
        let path: Vec<(usize, usize)> = std::iter::successors(Some(1), |&w| prev[w])
            .take_while(|&w| w != 0)
            .map(|w| (prev[w].unwrap(), w))
            .collect();
        let flow = path.iter().map(|&(u, w)| c[u][w]).fold(INF, i64::min);
        for (u, w) in path {
            c[u][w] -= flow;
            c[w][u] += flow;
        }
    }
}
```

The energy and one expansion move, following the expansion table:

```rust
/// E(f): data costs `d[p][label]`, neighbour `pairs`, each counted once.
fn energy(d: &[Vec<i64>], pairs: &[(usize, usize)], v: &dyn Fn(usize, usize) -> i64,
          f: &[usize]) -> i64 {
    let data: i64 = f.iter().enumerate().map(|(p, &l)| d[p][l]).sum();
    data + pairs.iter().map(|&(p, q)| v(f[p], f[q])).sum::<i64>()
}

/// Best labelling within one alpha-expansion of `f`. `v` must be a metric.
fn expand(d: &[Vec<i64>], pairs: &[(usize, usize)], v: &dyn Fn(usize, usize) -> i64,
          f: &[usize], alpha: usize) -> Vec<usize> {
    let n = f.len();
    let aux = pairs.iter().filter(|&&(p, q)| f[p] != f[q]).count();
    let mut c = vec![vec![0_i64; 2 + n + aux]; 2 + n + aux];
    let mut add = |a: usize, b: usize, w: i64| {
        c[a][b] += w;
        c[b][a] += w;
    };
    let (src, snk) = (0, 1); // terminals alpha and alpha-bar
    for p in 0..n {
        add(src, 2 + p, d[p][alpha]);
        add(2 + p, snk, if f[p] == alpha { INF } else { d[p][f[p]] });
    }
    let mut a = 2 + n;
    for &(p, q) in pairs {
        if f[p] == f[q] {
            add(2 + p, 2 + q, v(f[p], alpha));
        } else {
            add(2 + p, a, v(f[p], alpha));
            add(a, 2 + q, v(alpha, f[q]));
            add(a, snk, v(f[p], f[q]));
            a += 1;
        }
    }
    // Source side keeps f_p (its t-link to alpha-bar is cut); sink side takes alpha.
    let keep = source_side(&mut c);
    (0..n).map(|p| if keep[2 + p] { f[p] } else { alpha }).collect()
}
```

The caller accepts the result only if `energy` falls. These choices of the code are conventions, not statements of the paper:

- The source is the terminal $\alpha$, so a pixel left on the source side keeps its label.
- Among several minimum cuts, the code takes the one with the smallest source side.
- A large integer stands for the infinite weight, and capacities are integers.
- The dense matrix limits the code to small grids.

## Reported results

The stereo test uses the Tsukuba pair, $384 \times 288$ pixels with 15 disparities. The smoothness term is Potts with $K = 20$ and static cues: a pair costs $2K$ if its intensities differ by at most 5, and $K$ otherwise. The data cost is a sampling-insensitive intensity difference, truncated at 20 and then squared. Times are on a 333 MHz Pentium III.

| Method | Wrong disparities | Errors larger than one disparity | Time |
|---|---|---|---|
| Expansion | 7.2 % | 2.1 % | 25 s |
| Swap | 7.0 % | 2.0 % | 35 s |
| Simulated annealing | 20.3 % | 5.0 % | 1200 s |
| Normalized correlation | 24.7 % | 10.0 % | 2 s |

The values are those of Fig. 12 of the paper, which does not say which pixels are counted. After the first cycle, at 8 s, expansion had 7.9 % and 2.7 %. The energies at convergence were 253,700 for expansion, 251,990 for swap and 442,000 for annealing (Fig. 13). Expansion converged 1.4 times faster than swap on average.

# Remarks

- A cycle takes $\lvert\mathcal{L}\rvert$ cuts for expansion and $\lvert\mathcal{L}\rvert(\lvert\mathcal{L}\rvert-1)/2$ cuts for swap. A swap cut involves only the pixels of its two labels.
- Expansion needs a metric and then carries the bound $2c$. Swap accepts any semi-metric and has no bound. The factor weakens as the ratio of the largest to the smallest penalty grows.
- A truncated cost preserves discontinuities. In the authors' restoration experiment the absolute difference, which is not truncated, oversmooths across them even at its exact minimum.
- In the stereo set-up, contextual weights help in textureless regions. Without static cues, a textureless corner of about 800 pixels of Tsukuba receives the wrong disparity.
- The stereo set-up does not model occlusion and permits two pixels of one image to match the same pixel of the other.
- A minimum cut of this kind places seams in [Graphcut Textures](/atlas/graphcut-textures), where adding a patch is an expansion step.

# References

1. Y. Boykov, O. Veksler, R. Zabih. *Fast Approximate Energy Minimization via Graph Cuts.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 23(11):1222-1239, 2001. [doi:10.1109/34.969114](https://doi.org/10.1109/34.969114)

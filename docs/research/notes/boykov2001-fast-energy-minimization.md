---
paper_id: boykov2001-fast-energy-minimization
title: "Fast Approximate Energy Minimization via Graph Cuts"
authors: ["Y. Boykov", "O. Veksler", "R. Zabih"]
year: 2001
url: https://www.cs.cornell.edu/~rdz/Papers/BVZ-pami01-final.pdf
created: 2027-01-02
relevant_atlas_pages: [energy-minimization, graph-cut-segmentation, dense-stereo-matching, semi-global-matching]
---

Cache edition note: the cached PDF is the journal version, IEEE TPAMI 23(11):1222-1239, November 2001 (18 pages, IEEE running heads). Page numbers below are the journal's. Bracketed numbers such as [10] are the paper's own reference numbers. The paper has one appendix.

# Setting

Assign to every pixel $p \in \mathcal{P}$ a label $f_p$ from a finite set $\mathcal{L}$: disparities for stereo and motion, intensities for restoration. The labelling $f$ should be piecewise smooth and consistent with the data (§1, p. 1222).

## Energy (§1, Eq. 1, p. 1222)

$$
E(f) = \sum_{\{p,q\} \in \mathcal{N}} V_{p,q}(f_p, f_q) + \sum_{p \in \mathcal{P}} D_p(f_p) \tag{1}
$$

- $\mathcal{N}$ is the set of interacting pairs of pixels, typically adjacent pixels, "but it can be arbitrary". $\{p,q\}$ is a set, so each pair is counted once.
- $D_p \ge 0$, "otherwise arbitrary". Each $D_p$ is counted once.
- There is no separate global weight between the two sums; the weight is inside $V_{p,q}$.
- Each pair may have its own $V_{p,q}$.
- Only pairwise direct interactions; higher-order terms are left out for tractability (footnote 1).

## Metric and semi-metric (§1, Eqs. 2-4, p. 1223)

$$
\begin{aligned}
V(\alpha,\beta) = 0 &\iff \alpha = \beta, && (2)\\
V(\alpha,\beta) &= V(\beta,\alpha) \ge 0, && (3)\\
V(\alpha,\beta) &\le V(\alpha,\gamma) + V(\gamma,\beta), && (4)
\end{aligned}
$$

for all $\alpha, \beta, \gamma \in \mathcal{L}$. $V$ is a **metric** if (2)-(4) hold and a **semi-metric** (the paper writes "semimetric") if (2) and (3) hold. Symmetry is assumed only to simplify the presentation; results generalise to $V(\alpha,\beta) \ne V(\beta,\alpha)$ with directed graphs (footnote 2).

| Interaction (§1, p. 1223; $K$ a constant) | Class |
|---|---|
| truncated quadratic $\min(K, \lvert\alpha-\beta\rvert^2)$ | semi-metric (derived: on integer labels it satisfies (4) for $K \le 2$) |
| truncated absolute distance $\min(K, \lvert\alpha-\beta\rvert)$ | metric |
| Potts $K \cdot T(\alpha \ne \beta)$ | metric |

For multidimensional labels $\lvert\cdot\rvert$ may be replaced by any norm, for example $L_2$. Informally, a discontinuity-preserving term has a bound on the largest penalty. Truncated models are called "piecewise smooth", the Potts model "piecewise constant". $T(\cdot)$ is 1 if its argument is true and 0 otherwise.

Which algorithm applies: **swap** for any semi-metric $V$ (§4); **expansion** needs every $V_{p,q}$ to be a metric (§5).

# Core idea

Replace one-pixel-at-a-time moves by two kinds of large moves, and find the best move of each kind exactly with one minimum cut on a two-terminal graph built from the current labelling (§3). Iterate over all labels (expansion) or all label pairs (swap) until no move lowers the energy. The result is a local minimum with respect to an exponentially large move set; for expansion moves it is within a known factor of the global minimum (Theorem 6.1).

# Claimed contributions

- C1: "The main contribution of this paper are two new algorithms for multidimensional energy minimization that use graph cuts iteratively." (§2, p. 1224)
- C2: "We generalize the previous results by allowing arbitrary label sets, arbitrary data terms $D_p$ and a very wide class of pairwise interactions $V$ that includes discontinuity preserving cases." (§2, p. 1224)
- C3: "We achieve approximate solutions to this NP-hard minimization problem with guaranteed optimality bounds." (§2, p. 1224)
- C4: NP-hardness of the Potts energy (§7, Appendix).
- C5: "On real data with ground truth, we achieve 98 percent accuracy." (Abstract; see "Suspected misprints", item 6)

# Moves (§3.1, p. 1225; Fig. 2)

A labelling is equivalent to a partition $\mathbf{P} = \{\mathcal{P}_l \mid l \in \mathcal{L}\}$, $\mathcal{P}_l = \{p \mid f_p = l\}$.

- **$\alpha$-$\beta$-swap**: $\mathcal{P}_l = \mathcal{P}'_l$ for every $l \ne \alpha, \beta$. Some pixels labelled $\alpha$ become $\beta$ and some labelled $\beta$ become $\alpha$.
- **$\alpha$-expansion**: $\mathcal{P}_\alpha \subset \mathcal{P}'_\alpha$ and $\mathcal{P}'_l \subset \mathcal{P}_l$ for every $l \ne \alpha$. Any set of pixels changes its label to $\alpha$.
- **Standard move** (ICM, annealing): one pixel changes. It is a special case of both.

A labelling is a local minimum if $E(f) \le E(f')$ for every $f'$ one move away (Eq. 5, p. 1223).

# Algorithms (Fig. 3, p. 1226; §3.2)

Swap:

1. Start with an arbitrary labelling $f$.
2. success := 0.
3. For each pair $\{\alpha,\beta\} \subset \mathcal{L}$: (3.1) find $\hat f = \arg\min E(f')$ over $f'$ within one $\alpha$-$\beta$ swap of $f$; (3.2) if $E(\hat f) < E(f)$, set $f := \hat f$ and success := 1.
4. If success = 1, go to 2.
5. Return $f$.

Expansion: the same, with "for each label $\alpha \in \mathcal{L}$" and one $\alpha$-expansion in step 3.1.

- Terms: one execution of steps 3.1-3.2 is an **iteration**; one pass of steps 2-4 is a **cycle** (§3.2). The order of labels or pairs may be fixed or random. A cycle is "successful" if a strictly better labelling was found; the algorithm stops after the first unsuccessful cycle.
- A cycle has $\lvert\mathcal{L}\rvert$ iterations for expansion and, as printed, $\lvert\mathcal{L}\rvert^2$ for swap.
- Termination in a finite number of cycles is guaranteed. If $V$ and $D_p$ are constants independent of the image size, termination in $O(\lvert\mathcal{P}\rvert)$ cycles is easily proved (reference [43], not in the paper). In the experiments the algorithms stop after a few cycles and most of the improvement happens in the first (§3.2).
- Initialisation: solutions "do not change significantly by varying the initial labelings"; in most cases a constant labelling is good enough (§3, p. 1225).

# Graph cuts (§3.3, p. 1226)

$\mathcal{G} = \langle \mathcal{V}, \mathcal{E} \rangle$ is a weighted graph with two terminals. A cut $\mathcal{C} \subset \mathcal{E}$ separates the terminals in $\langle \mathcal{V}, \mathcal{E} - \mathcal{C} \rangle$, and no proper subset of $\mathcal{C}$ does. Its cost $\lvert\mathcal{C}\rvert$ is the sum of its edge weights. The minimum cut is computed as a maximum flow (Ford-Fulkerson theorem); the experiments use a new max-flow algorithm [10] whose running time is "nearly linear in practice". The max-flow algorithm is not described in this paper.

# Optimal swap move (§4, pp. 1226-1227; Figs. 4, 5)

Vertices: terminals $\alpha$ and $\beta$, and the pixels $\mathcal{P}_{\alpha\beta} = \mathcal{P}_\alpha \cup \mathcal{P}_\beta$. Edges: two **t-links** $t^\alpha_p, t^\beta_p$ per pixel of $\mathcal{P}_{\alpha\beta}$; one **n-link** $e_{\{p,q\}}$ per neighbour pair with both pixels in $\mathcal{P}_{\alpha\beta}$. $\mathcal{N}_p$ is the set of neighbours of $p$.

| edge | weight | for |
|---|---|---|
| $t^\alpha_p$ | $D_p(\alpha) + \sum_{q \in \mathcal{N}_p,\, q \notin \mathcal{P}_{\alpha\beta}} V(\alpha, f_q)$ | $p \in \mathcal{P}_{\alpha\beta}$ |
| $t^\beta_p$ | $D_p(\beta) + \sum_{q \in \mathcal{N}_p,\, q \notin \mathcal{P}_{\alpha\beta}} V(\beta, f_q)$ | $p \in \mathcal{P}_{\alpha\beta}$ |
| $e_{\{p,q\}}$ | $V(\alpha, \beta)$ | $\{p,q\} \in \mathcal{N}$, $p, q \in \mathcal{P}_{\alpha\beta}$ |

Any cut severs exactly one t-link of each pixel. The labelling of a cut is (Eq. 6)

$$
f^{\mathcal{C}}_p =
\begin{cases}
\alpha & \text{if } t^\alpha_p \in \mathcal{C},\ p \in \mathcal{P}_{\alpha\beta},\\
\beta & \text{if } t^\beta_p \in \mathcal{C},\ p \in \mathcal{P}_{\alpha\beta},\\
f_p & \text{if } p \notin \mathcal{P}_{\alpha\beta}.
\end{cases}
$$

A pixel takes the label of the terminal whose t-link is **cut**, that is, the terminal it is separated from. Derived: in a max-flow code with source $\alpha$ and sink $\beta$, a pixel left on the source side receives label $\beta$.

- Lemma 4.1: $f^{\mathcal{C}}$ is one swap away from $f$.
- Property 4.2: for an n-link, if $\mathcal{C}$ contains the t-links of $p$ and $q$ to the same terminal, $e_{\{p,q\}} \notin \mathcal{C}$; if to different terminals, $e_{\{p,q\}} \in \mathcal{C}$.
- Lemma 4.3: $\lvert \mathcal{C} \cap e_{\{p,q\}} \rvert = V(f^{\mathcal{C}}_p, f^{\mathcal{C}}_q)$. It assumes (2) and (3), a semi-metric.
- Theorem 4.4: cuts on $\mathcal{G}_{\alpha\beta}$ are in one-to-one correspondence with labellings one swap from $f$, and $\lvert\mathcal{C}\rvert = E(f^{\mathcal{C}}) - K$ with
$$
K = \sum_{p \notin \mathcal{P}_{\alpha\beta}} D_p(f_p) + \sum_{\{p,q\} \in \mathcal{N},\ \{p,q\} \cap \mathcal{P}_{\alpha\beta} = \emptyset} V(f_p, f_q),
$$
the same for all cuts.
- Corollary 4.5: the minimum cut gives the lowest-energy labelling within one swap.

# Optimal expansion move (§5, pp. 1227-1229; Figs. 6, 7)

Vertices: terminals $\alpha$ and $\bar\alpha$, **all** pixels $p \in \mathcal{P}$, and one **auxiliary node** $a_{\{p,q\}}$ for each neighbour pair with $f_p \ne f_q$. Edges: t-links $t^\alpha_p, t^{\bar\alpha}_p$ per pixel; an n-link $e_{\{p,q\}}$ for each pair with $f_p = f_q$; for each pair with $f_p \ne f_q$ the triplet $\mathcal{E}_{\{p,q\}} = \{e_{\{p,a\}}, e_{\{a,q\}}, t^{\bar\alpha}_a\}$.

| edge | weight | for |
|---|---|---|
| $t^{\bar\alpha}_p$ | $\infty$ | $p \in \mathcal{P}_\alpha$ |
| $t^{\bar\alpha}_p$ | $D_p(f_p)$ | $p \notin \mathcal{P}_\alpha$ |
| $t^{\alpha}_p$ | $D_p(\alpha)$ | $p \in \mathcal{P}$ |
| $e_{\{p,a\}}$ | $V(f_p, \alpha)$ | $\{p,q\} \in \mathcal{N}$, $f_p \ne f_q$ |
| $e_{\{a,q\}}$ | $V(\alpha, f_q)$ | same |
| $t^{\bar\alpha}_a$ | $V(f_p, f_q)$ | same |
| $e_{\{p,q\}}$ | $V(f_p, \alpha)$ | $\{p,q\} \in \mathcal{N}$, $f_p = f_q$ |

Labelling of a cut (Eq. 8):

$$
f^{\mathcal{C}}_p =
\begin{cases}
\alpha & \text{if } t^\alpha_p \in \mathcal{C},\\
f_p & \text{if } t^{\bar\alpha}_p \in \mathcal{C},
\end{cases}
\qquad \forall p \in \mathcal{P}.
$$

Derived: with source $\alpha$ and sink $\bar\alpha$, a pixel left on the source side keeps $f_p$, and a pixel on the sink side takes $\alpha$.

- Lemma 5.1: $f^{\mathcal{C}}$ is one $\alpha$-expansion away from $f$.
- Property 5.2 (needs the triangle inequality among $\lvert e_{\{p,a\}}\rvert$, $\lvert e_{\{a,q\}}\rvert$, $\lvert t^{\bar\alpha}_a\rvert$, so cutting one of the three is no more expensive than cutting the other two): for $f_p \ne f_q$ a minimum cut satisfies
  - $t^\alpha_p, t^\alpha_q \in \mathcal{C} \Rightarrow \mathcal{C} \cap \mathcal{E}_{\{p,q\}} = \emptyset$;
  - $t^{\bar\alpha}_p, t^{\bar\alpha}_q \in \mathcal{C} \Rightarrow \mathcal{C} \cap \mathcal{E}_{\{p,q\}} = t^{\bar\alpha}_a$;
  - $t^{\bar\alpha}_p, t^{\alpha}_q \in \mathcal{C} \Rightarrow \mathcal{C} \cap \mathcal{E}_{\{p,q\}} = e_{\{p,a\}}$;
  - $t^{\alpha}_p, t^{\bar\alpha}_q \in \mathcal{C} \Rightarrow \mathcal{C} \cap \mathcal{E}_{\{p,q\}} = e_{\{a,q\}}$.
- Lemma 5.3: $\lvert\mathcal{C} \cap \mathcal{E}_{\{p,q\}}\rvert = V(f^{\mathcal{C}}_p, f^{\mathcal{C}}_q)$ for a minimum cut.
- An **elementary** cut satisfies Property 4.2 (with $\bar\alpha$ for $\beta$) and Property 5.2.
- Theorem 5.4: elementary cuts on $\mathcal{G}_\alpha$ are in one-to-one correspondence with labellings within one $\alpha$-expansion of $f$, and $\lvert\mathcal{C}\rvert = E(f^{\mathcal{C}})$ (no additive constant).
- Corollary 5.5: the minimum cut gives the lowest-energy labelling within one $\alpha$-expansion.

## Check of both constructions (derived; this note's own run, not a result of the paper)

Random $3\times3$ grids with 4-connectivity, 4 labels, pair-dependent weights, integer $D_p$ in $[0,40]$, 200 cases per type of $V$, min cut against exhaustive search over the move space. Swap: no disagreement for Potts, truncated absolute, random metric, truncated quadratic and random semi-metric $V$ (cut value plus $K$). Expansion: no disagreement for the three metrics. For the truncated quadratic the cut value differed from the energy of its labelling in 16 of 200 cases and the move was not the best one in 9. Without the triangle inequality a move can also raise the energy: two neighbouring pixels, labels 0-3, $V = \min(9, (\alpha-\beta)^2)$, $D_1 = (12,10,2,2)$, $D_2 = (5,8,4,1)$, $f = (3,1)$, $\alpha = 0$; the minimum cut has value 12 and gives $(3,0)$, of energy 16, while $E(f) = 14$. The test $E(\hat f) < E(f)$ of step 3.2, with $E$ recomputed from the labelling, then rejects the move. The Fig. 8 example ($K = 100$) gives energy 100 for every best swap from $(a,b,c)$ and 4 for the $c$-expansion.

# Optimality (§6, pp. 1229-1230)

Let

$$
c = \frac{\max_{\alpha \ne \beta \in \mathcal{L}} V(\alpha,\beta)}{\min_{\alpha \ne \beta \in \mathcal{L}} V(\alpha,\beta)},
\qquad\text{or, for pair-dependent } V_{p,q},\qquad
c = \max_{\{p,q\} \in \mathcal{N}} \frac{\max V_{p,q}}{\min V_{p,q}}
$$

(the paper prints the second form with $V$ without subscripts).

**Theorem 6.1.** If $\hat f$ is a local minimum with respect to expansion moves (metric $V$) and $f^*$ is the global optimum, then $E(\hat f) \le 2c\,E(f^*)$.

Proof outline: for each $\alpha$ let $\mathcal{P}_\alpha = \{p \mid f^*_p = \alpha\}$ (Eq. 10) and $f^\alpha$ be $\hat f$ with $\mathcal{P}_\alpha$ relabelled $\alpha$ (Eq. 11); $E(\hat f) \le E(f^\alpha)$ (Eq. 12); compare the parts inside, on the boundary of and outside $\mathcal{P}_\alpha$ (Eqs. 13-16) and sum over $\alpha$ (Eq. 17). Boundary pairs are counted twice, giving $E(\hat f) + E(\hat f \mid B) \le E(f^*) + (2c-1)E(f^* \mid B) \le 2c\,E(f^*)$, with $B$ the union of the boundary pairs. Derived: the last step uses $D_p \ge 0$. Derived: the proof does not use the triangle inequality (4); the metric condition is what lets one cut find the best move. On 750 random problems ($3\times3$ grid, 3 labels, global optimum by enumeration) no local minimum exceeded $2c\,E(f^*)$; the largest ratio was 1.23 for Potts.

**Potts case:** $c = 1$, a factor of two; "by definition $c \ge 1$", so this is the energy with the best bound (§7, p. 1231).

**Swap moves have no such bound.** A local minimum can be arbitrarily far from the global one (§6.2, Fig. 8): three pixels in a row, labels $\{a,b,c\}$, $V(a,b) = V(b,c) = K/2$, $V(a,c) = K$; $D = (0, K, K)$ for label $a$ on pixels 1-3, $(K, 0, K)$ for $b$, $(2, 2, 0)$ for $c$. $(a,b,c)$ is a swap-move local minimum of energy $K$; $(c,c,c)$ has energy 4. Derived: this $V$ is a metric (the triangle inequality holds with equality).

**Theorem 6.2 (semi-metric $V$).** Take $r \in [m, M]$, $m = \min_{\alpha\ne\beta} V$, $M = \max_{\alpha\ne\beta} V$, and

$$
E_P(f) = \sum_{p \in \mathcal{P}} D_p(f_p) + \sum_{\{p,q\} \in \mathcal{N}} r \cdot T(f_p \ne f_q).
$$

If $\hat f$ is an expansion-move local minimum of $E_P$ and $f^*$ the global minimum of $E$, then $E(\hat f) \le 2c\,E(f^*)$, $c = M/m$. Such $\hat f$ is not a local minimum of $E$. The authors find that a swap-move local minimum gives better results in practice; $\hat f$ can initialise the swap algorithm, whose result then stays within the factor (§6.2).

Kleinberg and Tardos [27] also have bounds: 2 for the Potts model and $O(\log k \log\log k)$ for a general metric with $k$ labels, using linear programming, which the authors call impractical at early-vision problem sizes (§6.1). Any algorithm within a factor of two for Potts is within $2c$ for an arbitrary metric (footnote 7).

# Potts model and NP-hardness (§7, pp. 1230-1232; Appendix, pp. 1237-1238)

$$
E_P(f) = \sum_{\{p,q\} \in \mathcal{N}} u_{\{p,q\}} \cdot T(f_p \ne f_q) + \sum_{p \in \mathcal{P}} D_p(f_p) \tag{18}
$$

Suited to unordered labels or few labels. Geman et al. [18] were the first to use the model in vision.

**Multiway cut.** Graph with pixel vertices and one terminal per label; n-links of weight $u_{\{p,q\}}$ between neighbouring pixels (Fig. 9a draws four neighbours); a t-link from every pixel to every terminal of weight $w_{\{p,l\}} = K_p - D_p(l)$, $K_p > \max_l D_p(l)$. Theorem 7.1: $\lvert\mathcal{C}\rvert = E_P(f^{\mathcal{C}})$ plus a constant, where $f^{\mathcal{C}}$ gives $p$ the label of the terminal it stays linked to (proof in [11]). The multiway cut problem is NP-complete for more than two terminals [13].

**Isolation heuristic** [13]: an isolating two-way minimum cut $\mathcal{C}(l)$ per terminal, and the union of all but the most expensive one; optimal within $2 - 2/\lvert\mathcal{L}\rvert$ **for the cut cost**. The paper gives two reasons against it here: many pixels get an essentially arbitrary label ($l_{max}$), and because of the large additive constant a factor-two cut does not give a factor-two energy ($E_P(\hat{\mathcal{C}}) \le 2E_P(\mathcal{C}^*) + K$).

**NP-hardness (Appendix, construction due to J. Kleinberg).** Given a graph with terminals $t_1,\dots,t_k$ and weights $w_{\{p,q\}}$, set $\mathcal{P} = \mathcal{V}$, $\mathcal{N} = \mathcal{E}$, $u = w$, $\mathcal{L} = \{1,\dots,k\}$, $K > E_P(f^*)$ (for example the sum of all $w$), $D_{t_j}(l) = 0$ if $l = j$ and $K$ otherwise, and $D_p \equiv 0$ for other vertices. The optimum is a minimum multiway cut (Theorem A.1). Hence minimising Eq. 18 on an arbitrary $\mathcal{P}, \mathcal{N}$ is NP-hard; extension to a planar grid is in [43], not in this paper. With two labels the energy is the Ising case, which one graph cut solves exactly (Greig et al. [20], §2).

# Data terms used (§8.1, p. 1232)

**Restoration.** $D_p(f_p) = \min(\lvert f_p - I_p\rvert^2, const)$, $const = 20$. With $const = \infty$ the results are mostly the same, with a few speckles.

**Stereo.** Sampling-insensitive measure after Birchfield and Tomasi [6]; $I$ is the first (left) image, $I'$ the second, and pixel $p$ of the first image with disparity $d$ corresponds to $p + d$ in the second:

$$
C_{fwd}(p,d) = \min_{d-\frac12 \le x \le d+\frac12} \lvert I_p - I'_{p+x}\rvert, \qquad
C_{rev}(p,d) = \min_{p-\frac12 \le x \le p+\frac12} \lvert I_x - I'_{p+d}\rvert,
$$

$$
C(p,d) = \big(\min\{C_{fwd}(p,d),\, C_{rev}(p,d),\, const\}\big)^2, \qquad const = 20 \text{ in all experiments.}
$$

Fractional intensities come from linear interpolation. Disparities are integers.

**Motion.** As stereo, with interpolation in two dimensions because labels are 2-D; details in [43].

Correspondence is not symmetric in the two images, allows inconsistent disparities (two pixels of the first image on one of the second) and ignores occlusions (footnote 8; [28] addresses this with expansion moves).

# Static cues (§8.2, pp. 1232-1233)

For the Potts model $V_{p,q} = u_{\{p,q\}} T(f_p \ne f_q)$ with

$$
u_{\{p,q\}} = U(\lvert I_p - I_q\rvert) \tag{19}
$$

$$
U(\lvert I_p - I_q\rvert) =
\begin{cases}
2K & \text{if } \lvert I_p - I_q\rvert \le 5,\\
K & \text{if } \lvert I_p - I_q\rvert > 5.
\end{cases} \tag{20}
$$

$I$ is the first image; $K$ is the Potts parameter. The coefficients could also come from an edge detector or a segmentation. The paper illustrates the effect on a noise-free synthetic pair (white rectangle on black, shifted one pixel) and says the cues help mostly in low-texture areas, less dramatically on real images.

# Experiments (§8)

Running times are on a 333 MHz Pentium III (§8, p. 1232). Parameters:

| Experiment | Image, labels | $V_{p,q}$ | Static cues | Algorithm | Time to convergence |
|---|---|---|---|---|---|
| Tsukuba stereo | 384×288, $\{0..14\}$ | Potts, $K = 20$ | yes | expansion, swap | 25 s, 35 s |
| SRI tree stereo | 256×233, 29 | Potts ($K$ not stated) | no | not stated | 94 s |
| SRI tree stereo | same | $15 \cdot \min(3, \lvert f_p - f_q\rvert)$ | no | expansion | 79 s |
| Flower garden motion | 352×240, 8 | Potts, $K = 80$ | no | not stated | 15 s |
| Moving cat motion | 256×223, 40 | $40 \cdot \min(8, (f^h_p - f^h_q)^2 + (f^v_p - f^v_q)^2)$ | no | swap | 24 s |
| Restoration | size not stated | $80 \cdot \min(3, \lvert f_p - f_q\rvert)$ | not stated | expansion | 38 s |
| Restoration | size not stated | $15 \cdot \lvert f_p - f_q\rvert$ | not stated | exact graph cut of [37], [24], [11] is cited as available | 237 s |

## Tsukuba with ground truth (§8.3, pp. 1233-1235; Figs. 10-15)

Pair and ground truth from Y. Ohta and Y. Nakamura (University of Tsukuba). The ground truth has seven distinct disparities; objects are fronto-parallel. Baselines: normalized correlation (parameters chosen for best statistics) and simulated annealing (the best of several variants: Metropolis sampler, linearly decreasing temperature, initialised with the correlation result).

Fig. 12:

| algorithm | % total errors | % errors $> \pm1$ | time |
|---|---|---|---|
| expansion (after "iteration") | 7.9 | 2.7 | 8 s |
| expansion (at convergence) | 7.2 | 2.1 | 25 s |
| expansion (no static cues) | 7.6 | 2.5 | 25 s |
| swap (at convergence) | 7.0 | 2.0 | 35 s |
| simulated annealing | 20.3 | 5.0 | 1200 s |
| normalized correlation | 24.7 | 10.0 | 2 s |

Fig. 13, energies at convergence:

| algorithm | total $E$ | $E_{smooth}$ | $E_{data}$ |
|---|---|---|---|
| expansion | 253,700 | 157,740 | 95,960 |
| swap | 251,990 | 158,660 | 93,330 |
| simulated annealing | 442,000 | 332,100 | 109,900 |

- Starting point: results differ by less than 1 % of pixels over the starting points tried. Over 100 runs with random initial labellings the mean final energy was 252,157 (expansion, standard deviation 1,308) and 252,108 (swap, 459).
- The order of labels is random in each cycle; about 1 % of pixels change between runs on average. Expansion converges 1.4 times faster than swap on average.
- Annealing cuts the total errors of correlation by about one fifth and halves the errors beyond $\pm1$ in about 20 minutes, with very little further progress in the rest of four hours. The proposed algorithms make about five times fewer errors beyond $\pm1$ and three times fewer total errors than correlation.
- Fig. 11 (energy against time, log scale): $E_{smooth}$ falls to about 160,000; the best annealing reaches about 330,000 in four hours. $E_{data}$ is similar for all three and not plotted. The expansion algorithm makes 99 % of its progress in the first "iteration", which takes eight seconds.
- Without static cues a corner of about 800 pixels in the textureless upper right gets the wrong disparity.
- The authors cite the comparison of [40] that simulated annealing was the best previous algorithm on this imagery, ahead of correlation, robust estimation, scanline dynamic programming and mean field.

Fig. 14, expansion algorithm against $K$:

| $K$ | % total | % $> \pm1$ | absolute average error |
|---|---|---|---|
| 5 | 13.0 | 4.5 | 0.27 |
| 10 | 7.0 | 2.3 | 0.15 |
| 20 | 7.6 | 2.1 | 0.15 |
| 30 | 7.9 | 2.3 | 0.17 |
| 50 | 8.8 | 2.3 | 0.18 |
| 100 | 10.4 | 2.9 | 0.21 |
| 500 | 16.3 | 8.2 | 0.37 |

Fig. 15, expansion algorithm against the number of integer disparities (errors at convergence):

| labels | "1 iteration" | convergence | % total | % $> \pm1$ |
|---|---|---|---|---|
| 15 | 8 s | 27 s | 7.3 | 2.1 |
| 30 | 19 s | 78 s | 7.5 | 2.3 |
| 45 | 25 s | 78 s | 7.9 | 2.5 |
| 60 | 31 s | 101 s | 7.4 | 2.4 |
| 75 | 35 s | 122 s | 8.3 | 2.3 |

The authors read columns two and three as running time linear on average, attribute the variability of column three to the number of cycles, and note that accuracy worsens slightly with more labels. The swap results are said to be similar.

## SRI tree (§8.4, p. 1235; Fig. 16)

The ground is slanted, so the Potts model "does not work as well"; the truncated linear model is used. The Potts result shows fewer disparities and large constant regions. Qualitative.

## Motion (§8.5, p. 1236; Figs. 17, 18)

Flower garden: foreground tree moves six pixels horizontally; camera motion nearly horizontal, and only horizontal motion is shown; noisy sequence, hence $K = 80$; the sky stays hard. Cat: maximum displacement four pixels horizontally and two vertically, eight horizontal and five vertical values (40 labels); the motion is non-rigid; $V$ is not a metric. Qualitative.

## Restoration (§8.6, p. 1236; Figs. 1, 19)

Piecewise-constant image with added $N(0,100)$ noise. Parameters of both models chosen to minimise the average absolute error from the original: 0.34 (truncated absolute, 38 s) and 1.8 (absolute difference, 237 s). The absolute-difference result oversmooths (shown after histogram equalisation). Fig. 1 compares local minima under standard and expansion moves from the noisy image, with quadratic data terms and a "truncated $L_2$ metric"; qualitative.

# Assumptions

1. Finite label set (§1). Hard.
2. $D_p \ge 0$ (§1). Used by the graphs (non-negative capacities) and, derived, by the bound.
3. $V_{p,q}$ semi-metric for swap (Lemma 4.3). Hard.
4. $V_{p,q}$ metric for expansion (Property 5.2). Hard: derived check above shows the cut no longer equals the best move otherwise.
5. Symmetric $V$; the directed extension is only mentioned (footnote 2).
6. Only pairwise interactions (footnote 1).

# Failure regime

- Swap-move local minima can be arbitrarily bad (Fig. 8).
- The bound $2c$ weakens as the ratio of the largest to the smallest penalty grows (§6.1).
- A non-truncated (absolute difference) $V$ oversmooths across discontinuities, even at its exact minimum (§8.6).
- Piecewise-constant (Potts) priors on slanted surfaces (§8.4).
- Textureless regions without contextual weights (§8.2, §8.3).
- Correspondence experiments: no occlusion handling, possible many-to-one matches (footnote 8).
- The sky in the flower garden sequence (§8.5).

# Numerical sensitivity

- $K$: Fig. 14 shows good results over a wide interval, many errors at 5 and 500.
- The result depends on the order of labels (about 1 % of pixels) and little on the initial labelling (§8.3).
- The infinite weight on $t^{\bar\alpha}_p$, $p \in \mathcal{P}_\alpha$, is printed as $\infty$; the paper does not say what finite value implements it.
- Integer or floating-point capacities are not discussed.

# Applicability

- Use when: a discrete multi-label energy with unary and pairwise terms must be minimised and $V$ is a semi-metric (swap) or a metric (expansion, with a bound).
- Don't use when: $V$ violates (2) or (3); terms involve more than two pixels; for expansion, $V$ is not a metric (for example truncated quadratic). For convex $V$ over 1-D labels the exact graph-cut methods [37], [24], [11] exist (§2, §8.6).
- Compared against: simulated annealing and normalized correlation (experiments); ICM, annealing, continuation, mean field, dynamic programming, relaxation labelling, isolation heuristic and the Kleinberg-Tardos algorithm (discussion).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| energy-minimization | "These vision problems can be naturally formulated in terms of energy minimization." (§1) | none (shared concept; prerequisite) | high | Eq. 1 is the multi-label form of the concept. |
| dense-stereo-matching | "In stereo, the disparity is usually one-dimensional because corresponding points lie along epipolar lines." (§8) | none (shared concept) | high | Stereo is one of three applications, not the method's scope. |
| horn-schunck | "in some regularization-based approaches [22], [34], $E_{smooth}$ makes $f$ smooth everywhere. This leads to poor results at object boundaries." (§1) | none (Rule B: general discrete optimiser against a flow method) | high | [22] is Horn and Schunck. |
| graph-cut-segmentation | not mentioned; the paper does not cite Boykov and Jolly 2001. It says graph cuts "have also been used for segmentation based on clustering" and that, unlike clustering, it assumes a label set and a data penalty (§2). | none | high | Any link between the two pages needs another source. |
| semi-global-matching | not mentioned (later work) | none | high | |
| Greig et al. [20] (not registered) | "Greig et al. [20] showed how to find the global minimum, in this case, by a single graph cut computation." (§2) | none (no id) | high | Binary predecessor. |
| Ferrari et al. [14] (not registered) | "A method optimal to within a factor of two for the Potts model was developed in [14]; however, their energy data term is very restrictive." (§2) | none (no id) | high | |
| Roy and Cox [37], Ishikawa and Geiger [24], [11] (not registered) | exact minimum, but "they require V to be convex [25] and, hence, their energies are not discontinuity preserving" (§2) | none (no id) | high | |

# Connections

- Builds on: Greig et al. [20]; Boykov, Veksler, Zabih CVPR 1998 [11]; Veksler's thesis [43]; Boykov and Kolmogorov max-flow [10]; Birchfield and Tomasi [6]; multiway cuts [13]. None of these is registered in `docs/papers/index.yaml`.
- Enables: the paper does not say.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. §1, p. 1223: "Our second algorithm, described in Section 4" should be Section 5 (Section 4 is the swap move).
2. §5, p. 1228: "Theorem 4.5 shows that elementary cuts are in one to one correspondence": the theorem is 5.4; 4.5 is the swap corollary.
3. §3.2, p. 1225-1226: "the corresponding graph has $O(\lvert\mathcal{P}\rvert)$ pixels. The exact number of pixels, topology of the graph..." presumably means vertices.
4. §3.2 defines an iteration as one label (or pair) and a cycle as all of them, but in §8.3 one "iteration" takes 8 s with 15 labels and its time grows with the number of labels (Fig. 15), and Fig. 12 lists "after iteration" at 8 s of 25 s. The experiments' "iteration" is a cycle (derived): with one label per iteration, 15 labels would need 120 s for the first cycle, more than the 25 s to convergence. Fig. 11 shows expansion points at about 8, 14, 19 and 25 s (read from plot), four cycles.
5. §3.2: a swap cycle is said to take $\lvert\mathcal{L}\rvert^2$ iterations; Fig. 3 loops over unordered pairs, $\lvert\mathcal{L}\rvert(\lvert\mathcal{L}\rvert-1)/2$. Correct only as an order of growth.
6. Abstract, "98 percent accuracy": this matches the errors beyond $\pm1$ (2.0-2.1 %). The total error in the same table is 7.0-7.2 % (derived reading).
7. Fig. 14 gives 7.6 % total errors for expansion at $K = 20$; Fig. 12 gives 7.2 % for the same setting (7.6 % there is the run without static cues). Fig. 15 gives 7.3 % and 27 s for 15 labels against 7.2 % and 25 s in Fig. 12. Different random label orders may explain part of this; the paper does not say.
8. §8.1: the restoration term truncates the squared difference at 20, the stereo term truncates the absolute difference at 20 and then squares, with the same stated purpose. Derived: if $N(0,100)$ means variance 100, a threshold of 20 on the squared difference truncates about 65 % of pixels at the true intensity, which does not fit "a few outlying pixels". The restoration formula may not be as intended.
9. Fig. 11 legend reads "Swap move algorithm algorithm". The last swap point is at about 25 s (read from plot) against 35 s in Fig. 12.

# Not stated

- The neighbourhood system $\mathcal{N}$ used in the experiments (Fig. 9a draws 4-neighbours).
- Initial labelling and label order for the individual reported runs, and the number of cycles.
- Whether $\hat f$ ties are broken in any particular way when several minimum cuts exist; how the cut sides are read from the flow.
- Finite value used for $\infty$; capacity type; memory use.
- Definition of "total errors", "errors $> \pm1$" and "absolute average error": which pixels are evaluated (borders, occlusions) and in what units.
- $K$ of the Potts run on the tree pair; the algorithm used for the flower garden and for the tree Potts run.
- Restoration: image size, label set, parameters of the Fig. 1 experiment.
- Annealing temperature schedule constants; correlation window size.

# Atlas update plan

No page for multi-label move-making optimisation exists. `energy-minimization` is a concept page whose primary source is the binary Boykov-Jolly paper. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: alpha-expansion-graph-cuts
Type: algorithm
Category: segmentation (planned domain; the page serves stereo, segmentation and seam finding)
Primary source: this paper
- Goal: minimise Eq. 1 over a finite label set; metric and semi-metric conditions (Eqs. 2-4); NP-hard already for Potts with more than two labels.
- Algorithm: the two move types; the loop of Fig. 3; both edge-weight tables; the cut-to-label rule (the label of the severed terminal); Theorem 6.1 with $c$.
- Implementation: one expansion or swap step on a max-flow solver; state the finite stand-in for $\infty$ and the source/sink convention as implementation choices.
- Remarks: expansion against swap (metric and bound against generality; authors' timings 25 s and 35 s on Tsukuba, 333 MHz Pentium III); Fig. 8; Theorem 6.2; truncated against absolute-difference $V$; no occlusion reasoning in the stereo set-up; date and hardware on every number.
- Relations: none proposed from this paper. Prerequisite: energy-minimization.
- References: this paper.

## UPDATE: energy-minimization
Section: Graph-cut solution / multi-label discussion
- The NP-hardness of the multi-label Potts energy is now citable (§7, Appendix; arbitrary $\mathcal{P}$ and $\mathcal{N}$, more than two labels), replacing the "not stated in the cited sources" wording there. "General metric" there must not read as "every metric": the absolute difference on one-dimensional labels is a metric and has an exact graph-cut solution (§8.6); add the metric and semi-metric definitions, the two move algorithms and the factor $2c$. Add this paper to `sources.references` and link the new page.

## UPDATE: dense-stereo-matching
Section: Where it appears (or the regularisation discussion)
- Link the new page where graph cuts are named. Numbers, if quoted, must carry Tsukuba, 333 MHz Pentium III and the error definition caveat.

## UPDATE: graph-cut-segmentation
Section: none required
- At most a one-line pointer from the binary case to multi-label moves; the link is editorial, not a statement of this paper.

## UPDATE: semi-global-matching
Section: none required

# Provenance

- Energy, metric, semi-metric, interaction examples: §1, Eqs. 1-4, pp. 1222-1223. Local minimum, standard moves, prior methods: §2, Eq. 5, pp. 1223-1224.
- Moves, loop, termination: §3.1-3.2, Figs. 2, 3, pp. 1224-1226. Graph cuts: §3.3, p. 1226.
- Swap graph: §4, Eqs. 6, 7, Figs. 4, 5, pp. 1226-1227. Expansion graph: §5, Eqs. 8, 9, Figs. 6, 7, pp. 1227-1229.
- Bounds: §6.1, Eqs. 10-17, pp. 1229-1230; §6.2, Fig. 8, p. 1230.
- Potts, multiway cut, isolation heuristic: §7, Eq. 18, Fig. 9, pp. 1230-1232. NP-hardness: Appendix, pp. 1237-1238.
- Data terms: §8.1, p. 1232. Static cues: §8.2, Eqs. 19, 20, pp. 1232-1233.
- Tsukuba: §8.3, Figs. 10-15, pp. 1233-1236. Tree: §8.4, Fig. 16, pp. 1235-1236. Motion: §8.5, Figs. 17, 18, pp. 1236-1237. Restoration: §8.6, Figs. 1, 19, pp. 1224, 1236-1237. Conclusions: §9, p. 1237.

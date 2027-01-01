---
paper_id: zach2007-tvl1
title: "A Duality Based Approach for Realtime TV-L1 Optical Flow"
authors: ["C. Zach", "T. Pock", "H. Bischof"]
year: 2007
url: https://www.cvlibs.net/projects/autonomous_vision_survey/literature/Zach2007DAGM.pdf
created: 2027-01-01
relevant_atlas_pages: [optical-flow, horn-schunck, image-pyramid, energy-minimization, dense-stereo-matching]
---

Cache edition note: the cached PDF has 10 pages and no running head, venue line or page numbers. Page numbers below are those of the cached file, 1-10. The paper has no appendix. Bracketed numbers such as [11] are the paper's own reference numbers. The index records the venue as the DAGM Symposium on Pattern Recognition, 2007.

# Setting

Dense two-frame optical flow. $I_0, I_1: (\Omega \subseteq \mathbb{R}^2) \to \mathbb{R}$; the unknown is the "disparity map" $u: \Omega \to \mathbb{R}^2$, $u = (u_1(x), u_2(x))^T$ (§1, §2). The image similarity is the plain intensity difference (§2). The method is derived for $N$-dimensional images; the GPU implementation is for $N = 2$ (§3). The aim is real-time computation (§1).

# Core idea

Minimise an $L^1$ data term plus total variation (TV) of the flow. Linearise $I_1$ about the current flow, introduce an auxiliary field $v$ tied to $u$ by a quadratic coupling with a small constant $\theta$, and alternate two steps: a TV (Rudin-Osher-Fatemi) denoising of each flow component, solved with Chambolle's dual fixed point iteration, and a point-wise thresholding that solves for $v$ in closed form (§2). The linearisation is embedded in a coarse-to-fine pyramid with one warp per level (§3.1). Both steps are local operations and are implemented as GPU fragment programs (§3.2).

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "we present a novel approach to solve the TV-L1 formulation", "a very efficient numerical scheme, which is based on a dual formulation of the TV energy and employs an efficient point-wise thresholding step" (abstract).
- C2: "our approach can be accelerated by modern graphics processing units"; "real-time performance (30 fps) [...] at a resolution of 320 × 240 pixels" (abstract).
- C3: against Bruhn et al. [8, 9], the objective is "very similar" (robust and discontinuity preserving flow, efficient implementation) but with "a completely different solution strategy" (§1).
- C4: the TV-L1 formulation "can preserve discontinuities in the flow field and offers an increased robustness against illumination changes, occlusions and noise" (abstract). This is a statement about the formulation; no experiment in the paper tests illumination, occlusion or noise.

# Energies (§1, §2)

The Horn-Schunck model as the paper writes it, with $\lambda$ weighting the data term:

$$
\min_u \left\{ \int_\Omega |\nabla u_1|^2 + |\nabla u_2|^2 \, d\Omega + \lambda \int_\Omega \big(I_1(x+u(x)) - I_0(x)\big)^2 d\Omega \right\} \tag{1}
$$

The paper names two limitations of the quadratic penalties: no discontinuities in the field, and no robustness to outliers in the data term.

General form with data penalty $\phi$ and regulariser $\psi$:

$$
\int_\Omega \Big\{ \lambda\, \phi\big(I_0(x) - I_1(x+u(x))\big) + \psi(u, \nabla u, \ldots) \Big\}\, dx \tag{2}
$$

$\phi(x) = |x|$ and $\psi = |\nabla u|$ give TV-L1:

$$
E = \int_\Omega \Big\{ \lambda\, |I_0(x) - I_1(x+u(x))| + |\nabla u| \Big\}\, dx \tag{3}
$$

Neither term is continuously differentiable. The paper mentions, and does not use, the smooth approximations $\sqrt{x^2+\varepsilon^2}$ and $\sqrt{|\nabla u|^2+\varepsilon^2}$ (e.g. [12, 7]).

# 1-D stereo case (§2.1)

The disparity is horizontal only, $u$ a scalar, for a normalised stereo pair. The derivation follows Aujol et al. [4], adapted. $I_1$ is linearised near $x + u_0$, with $u_0$ a given disparity map and $I_1^x$ the $x$-derivative of $I_1$:

$$
I_1(x+u) = I_1(x+u_0) + (u-u_0)\, I_1^x(x+u_0)
$$

Because this is first order, the procedure "needs to be embedded into an iterative warping approach", and a multi-level approach handles large disparities. With the linear model,

$$
E = \int_\Omega \Big\{ \lambda\, |u I_1^x + I_1(x+u_0) - u_0 I_1^x - I_0| + |\nabla u| \Big\}\, dx \tag{4}
$$

The residual is $\rho(u, u_0, x) = I_1(x+u_0) + (u-u_0) I_1^x - I_0$, written $\rho(u)$. With the auxiliary variable $v$, and $\theta$ "a small constant, such that $v$ is a close approximation of $u$":

$$
E_\theta = \int_\Omega \Big\{ |\nabla u| + \frac{1}{2\theta}(u-v)^2 + \lambda\, |\rho(v)| \Big\}\, dx \tag{5}
$$

The paper calls (5) a convex approximation of (4). It is minimised by alternating:

1. $v$ fixed: $\min_u \int_\Omega \{ |\nabla u| + \frac{1}{2\theta}(u-v)^2 \}\, dx$ (Eq. 6), the ROF denoising model [17].
2. $u$ fixed: $\min_v \int_\Omega \{ \frac{1}{2\theta}(u-v)^2 + \lambda |\rho(v)| \}\, dx$ (Eq. 7), solved point-wise since no derivative of $v$ appears.

**Proposition 1** (reproduced from Chambolle [11]). The solution of (6) is

$$
u = v - \theta\, \mathrm{div}\, p \tag{8}
$$

where $p = (p^1, p^2)$ fulfils

$$
\nabla(\theta\, \mathrm{div}\, p - v) = |\nabla(\theta\, \mathrm{div}\, p - v)|\; p \tag{9}
$$

solved by the fixed point scheme

$$
p^{k+1} = \frac{p^k + \tau \nabla(\mathrm{div}\, p^k - v/\theta)}{1 + \tau\, |\nabla(\mathrm{div}\, p^k - v/\theta)|} \tag{10}
$$

with $p^0 = 0$ and time step $\tau \le 1/8$.

**Proposition 2.** The solution of (7) is the thresholding step

$$
v = u + \begin{cases} \lambda\theta I_1^x & \text{if } \rho(u) < -\lambda\theta (I_1^x)^2 \\ -\lambda\theta I_1^x & \text{if } \rho(u) > \lambda\theta (I_1^x)^2 \\ -\rho(u)/I_1^x & \text{if } |\rho(u)| \le \lambda\theta (I_1^x)^2 \end{cases} \tag{11}
$$

The residual $\rho(v)$ vanishes when the needed step is small enough; otherwise $v$ makes a bounded step from $u$ that reduces $|\rho|$. The proof is the three cases $\rho(v) > 0$, $\rho(v) < 0$ and $\rho(v) = 0$.

# Optical flow (§2.2)

The residual for a flow is $\rho(u, u_0, x) = I_1(x+u_0) + \langle \nabla I_1, u-u_0 \rangle - I_0(x)$; $u_d$ is the $d$-th component. The energy regularises each component separately:

$$
E_\theta = \int_\Omega \Big\{ \sum_d |\nabla u_d| + \sum_d \frac{1}{2\theta}(u_d - v_d)^2 + \lambda\, |\rho(v)| \Big\}\, dx \tag{12}
$$

1. For every $d$, with $v_d$ fixed, $\min_{u_d} \int_\Omega \{ |\nabla u_d| + \frac{1}{2\theta}(u_d-v_d)^2 \}\, dx$ (Eq. 13), one dual field $p_d$ per component:

$$
u_d = v_d - \theta\, \mathrm{div}\, p_d \tag{14}
$$

2. With $u$ fixed, point-wise $\min_v \sum_d \frac{1}{2\theta}(u_d-v_d)^2 + \lambda |\rho(v)|$ (Eq. 15).

**Proposition 3.** The solution of (15) is

$$
v = u + \begin{cases} \lambda\theta \nabla I_1 & \text{if } \rho(u) < -\lambda\theta |\nabla I_1|^2 \\ -\lambda\theta \nabla I_1 & \text{if } \rho(u) > \lambda\theta |\nabla I_1|^2 \\ -\rho(u) \nabla I_1 / |\nabla I_1|^2 & \text{if } |\rho(u)| \le \lambda\theta |\nabla I_1|^2 \end{cases} \tag{16}
$$

The $N$-dimensional problem reduces to a 1-D thresholding because $v$ lies on the line through $u$ with direction $\nabla I_1$, orthogonal to the line $\rho(w) = 0$.

Derived (equivalent form for an implementer, not in the paper): where $|\nabla I_1|^2 > 0$,

$$
v = u + \nabla I_1 \cdot \mathrm{clamp}\big(-\rho(u)/|\nabla I_1|^2,\; -\lambda\theta,\; \lambda\theta\big),
$$

and $v = u$ where $\nabla I_1 = 0$. The printed third case is $0/0$ when $\nabla I_1 = 0$ and $\rho = 0$; the paper does not discuss it. Checked in this note's own run: on 3000 random 2-D cases, random perturbations of the point given by (16) never lowered the objective of (15).

# Numerical scheme (§3.1)

- Eq. 3 is non-convex in general; it becomes convex after linearisation (Eq. 4), which is valid only for small displacements, hence coarse to fine.
- Image pyramids with downsampling factor 2.
- From the coarsest level, solve on each level and propagate the solution to the next finer one. The propagated solution gives the coefficients of the linear residual $\rho$ by sampling $I_0$ and $I_1$ of the same pyramid level. **The warping of $I_1$ takes place only once per level.**
- $\nabla I_1$: central differences.
- At the start of a level, $v$ is initialised with $u$ and all $p_d = 0$. At the coarsest level $u = 0$.
- One step of the dual update (Eq. 10) for all $p_d$ alternates with one thresholding step (Eq. 16).
- In the dual update, $\mathrm{div}\, p$ uses backward differences and the gradient forward differences, so that the operators are mutually adjoint [11]. Derived: with the backward-difference divergence the exact relation is $\langle \nabla u, p \rangle = -\langle u, \mathrm{div}\, p \rangle$, adjoint up to the sign.
- The authors observe that the hierarchy also speeds up the filling-in of textureless regions by the regulariser considerably. No measurement is given.

# GPU implementation (§3.2)

Cg implementation of Eqs. 10 and 16. Iteration $k$:

$$
\begin{aligned}
&\text{1a.}\;\; v^{k+1} \leftarrow TH(u^k) \\
&\text{1b.}\;\; u_d^{k+1} \leftarrow v_d^{k+1} - \theta\, \mathrm{div}\, p_d^k, \quad d \in \{1,2\} \\
&\text{2.}\;\;\; p_d^{k+1} \leftarrow \frac{p_d^k + \tau/\theta\, \nabla u_d^{k+1}}{1 + \tau/\theta\, |\nabla u_d^{k+1}|}, \quad d \in \{1,2\}
\end{aligned} \tag{17}
$$

(as printed; the sign in step 2 is inconsistent with Eqs. 8 and 10, see misprint 1). $TH$ is the thresholding of Eq. 16.

- Two rendering passes: one for 1a and 1b ($v^{k+1}$ is temporary and not stored), one for step 2. A single-pass variant is slower in almost all cases (footnote 3).
- $u$ and $p_d$ are updated for two pixels at once, shaders working on the left and right half of the image in parallel, with handling of border pixels.
- $u$ is stored with full 32-bit precision; the four components of $p_1$ and $p_2$ as 16-bit half floats.
- A fixed but tunable number of iterations per level, because the maximum update $|u^{k+1}-u^k|$ needs an expensive reduction on the GPU.

# Conventions

- Flow sign and warp direction: $u$ points from $I_0$ to $I_1$, $I_1(x+u(x)) \approx I_0(x)$; $I_1$ is warped (sampled at $x + u_0$) towards $I_0$ (Eqs. 3, 4, §3.1).
- $\lambda$ multiplies the data term: larger $\lambda$ gives more weight to the data (Eq. 3). $\theta$ couples $u$ and $v$; $\tau$ enters Eq. 17 as $\tau/\theta$.
- Error measure: average angular error (AAE) against the ground truth of Yosemite (Table 2). The paper does not define it or cite a definition, reports no standard deviation and no end-point error.
- Pyramid factor 2; warps per level 1; inner iterations fixed per level (50 to 250 in the tables). The number of levels is not stated.
- Displacements that leave the image: not stated.

# Parameters

| Parameter | Value in the paper |
|---|---|
| $\lambda$ | no value ("a free parameter", said of Eq. 1) |
| $\theta$ | no value ("a small constant") |
| $\tau$ | $\tau \le 1/8$ (Proposition 1); the value used is not given |
| Pyramid downsampling factor | 2 |
| Pyramid levels | not given |
| Warps per level | 1 |
| Iterations per level | 50, 100, 200 (Table 1); 50, 150, 250 (Table 2); 50 in the live demo (Fig. 1) |
| Initial values | $u = 0$ at the coarsest level; at each level $v = u$, $p_d = 0$ |
| Intensity range or normalisation | not given |
| Precision | $u$ 32-bit, $p_d$ 16-bit half float |

# Reported results (§4)

## Frame rates (Table 1)

Frames per second, at the given fixed number of iterations on each pyramid level. Hardware: a desktop PC with an NVidia GeForce 7800 GS and a high-end laptop with an NVidia GeForce Go 7900 GTX; Linux, recent OpenGL drivers, Cg 1.5. Times include texture uploads to video memory and the final visualisation of the flow field. The CPU is not stated.

| Image resolution | 7800 GS, 50 it. | 100 | 200 | Go 7900 GTX, 50 it. | 100 | 200 |
|---|---|---|---|---|---|---|
| 128 × 128 | 56 | 32.1 | 17.5 | 95 | 57.6 | 30.9 |
| 256 × 256 | 18 | 9.6 | 5 | 34.1 | 17.5 | 8.9 |
| 512 × 512 | 5 | 2.6 | 1.3 | 9.3 | 4.7 | 2.3 |

- The text says real time with more than 30 frames per second can be achieved at 256 × 256, and that real-time performance can be achieved with the mobile setup.
- Fig. 1: live demo from a firewire camera, 320 × 240, 50 iterations per level, "close to 30 frames per second".
- Fig. 2: Ettlinger Tor, 512 × 512, frames 5 and 6, 9.3 fps; Rheinhafen, 320 × 240, frames 1130 and 1131, 29.1 fps; Yosemite, printed as 320 × 256, frames 8 and 9, 27.2 fps. Hardware and iteration count are not given for Fig. 2 (derived: 9.3 fps equals the Table 1 entry for the Go 7900 GTX at 512 × 512 and 50 iterations, and the 256 × 256 entry of that column, 34.1 fps, scaled by pixel count gives 29.1 fps at 320 × 240 and 27.3 fps at 320 × 256, so all three rates fit the Go 7900 GTX at 50 iterations).

## Accuracy

Only one quantitative test: AAE for frames 8 and 9 of Yosemite at different numbers of iterations (Table 2).

| | 50 it. | 150 | 250 |
|---|---|---|---|
| Without sky | 2.85° | 2.88° | 2.89° |
| With sky | 5.06° | 3.7° | 3.27° |

"Without sky" and "with sky" refer to whether the completely homogeneous sky region is included in the AAE calculation. Fig. 2(g, h) shows frames with a uniform black sky; the paper does not name the sequence variant (with or without clouds). Derived: the black sky and the statement that the sky flow converges to zero displacement fit the variant without clouds.

- Without the sky the field is essentially converged after 50 iterations; more iterations give slightly worse results, which the authors explain by TV-L1 favouring piecewise constant fields in the limit.
- With the sky the AAE falls with more iterations, because the flow in the sky converges slowly to zero displacement.
- The authors say the results on the three sequences indicate that 16-bit storage of $p_d$ does not severely affect quality. No 32-bit reference numbers are given.
- The paper gives **no accuracy comparison with any other method**, and no accuracy for the other two sequences.

## Future work (§5)

Colour images; other similarity measures, for example on intensity gradients; a weighted TV norm or active contour model for sharper edges [6]; moving from OpenGL to CUDA, expected to raise performance considerably.

# Assumptions

1. Intensity constancy between the two frames (Eq. 3). The $L^1$ penalty is meant to absorb deviations.
2. Each flow component is piecewise smooth (TV regulariser, Eq. 12).
3. Linearisation of $I_1$ about the propagated flow holds for the remaining displacement on a level (§3.1). Only one warp per level is made.
4. A coarse level initialises the next one well enough to avoid unfavourable local minima (§3.1).

# Failure regime

- Homogeneous regions: filled in by the regulariser, which converges slowly; the Yosemite sky needs many iterations to reach zero (§4, Table 2).
- Many iterations: TV favours piecewise constant fields, and the AAE without sky rises slightly (§4).
- Colour and gradient-based similarity are not handled (§5).
- No failure under large motion, occlusion or illumination change is studied.

# Numerical sensitivity

- $\tau \le 1/8$ is the step bound given for the dual iteration (Proposition 1).
- The dual iteration needs the adjoint pair of differences, forward for the gradient and backward for the divergence (§3.1). Derived: boundary rows and columns must be chosen so that the pair stays adjoint; the paper does not give the boundary rule.
- $\lambda$ has a meaning only relative to the intensity scale, and neither is given. Derived: the threshold in Eq. 16 compares an intensity residual with $\lambda\theta|\nabla I_1|^2$, so rescaling the intensities by $c$ requires $\lambda/c$ (checked in a verification run: identical results).

# Applicability

- Use when: dense two-frame flow with preserved discontinuities is needed at video rate on a GPU; the per-iteration work is a point-wise step and nearest-neighbour differences.
- Don't use when: accuracy claims against other methods are needed from this paper; brightness constancy is strongly violated (the paper tests no such case).
- Compared against: none experimentally. Bruhn et al. multigrid real-time flow [8, 9] is named as the closest in aim.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| horn-schunck | the Horn-Schunck model "has two major limitations. It does not allow for discontinuities in the displacement field, and it does not handle outliers in the data term robustly" (§1); $\phi(x)=x^2$, $\psi = \lvert\nabla u\rvert^2$ "results in the Horn-Schunck model" (§2) | extended_by (on horn-schunck, target the new page) | medium | Same energy family with both penalties replaced. No experimental comparison. |
| brox2004-warping | differentiable approximations and numerical optimisation "(e.g. [12, 7])"; "we employ a rather different approach" (§2); coarse-to-fine warping "(e.g. [2, 14, 7])" (§1) | alternative_formulation_of | medium | Different solver for an $L^1$-TV flow energy, which the paper itself contrasts with [7]; Brox's model also has gradient constancy, a joint penaliser and a spatio-temporal option. The paper does not compare results. Planned page brox-warping-flow. |
| black1996-robust | "Blake and Anandan [5] apply estimators from robust statistics" (§1) | none | high | [5] is the ICCV 1993 paper of Black and Anandan, not the registered 1996 article; history only. |
| Chambolle 2004 [11] (not registered) | "we reproduce the relevant results from [11]" (§2.1) | none (no id) | high | The dual TV solver, a building block. |
| Aujol et al. 2006 [4] (not registered) | "The following derivation is based on [4]" (§2.1) | none (no id) | high | Source of the splitting with the auxiliary variable. |
| Bruhn et al. [8, 9] (not registered) | "very similar to our objective [...] a completely different solution strategy" (§1) | none (no id) | high | Variational real-time flow by multigrid. |

# Connections

- Builds on: horn1981-horn-schunck (variational formulation), brox2004-warping (cited for differentiable approximation and for coarse-to-fine warping), Chambolle 2004, Rudin-Osher-Fatemi 1992, Aujol et al. 2006.
- Enables: the paper names stereo and optical flow estimation with the planned extensions (§5).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. **Eq. 17, step 2, has the wrong sign.** With $u_d = v_d - \theta\, \mathrm{div}\, p_d$ (Eqs. 8, 14, 17 step 1b), Eq. 10 reads $\nabla(\mathrm{div}\, p - v/\theta) = -\nabla u/\theta$, so the update is $p_d^{k+1} = (p_d^k - \tau/\theta\, \nabla u_d^{k+1}) / (1 + \tau/\theta\, |\nabla u_d^{k+1}|)$. Eq. 9 agrees ($p$ points against $\nabla u$). Eq. 17 prints a plus. Checked in this note's own run on a noisy square ($\theta = 0.2$, $\tau = 1/8$, 300 iterations, forward gradient and backward divergence): the ROF energy fell from 239 at the input to 102 with the minus sign and rose to 1188 with the printed plus sign. An independent verification run agrees: the minus sign reached the reference optimum of the ROF energy (297.4), the plus sign ended far above the input energy. The contradiction between Eq. 17 and Eq. 10 is algebraic and does not depend on how $\mathrm{div}$ is defined; the minus is the right one because $\mathrm{div}$ is the usual divergence (backward differences, §3.1). If $\mathrm{div}$ meant the exact adjoint $\nabla^T$, the plus in Eq. 17 would be right and Eq. 10 wrong. Keeping the printed plus and writing $u_d = v_d + \theta\, \mathrm{div}\, p_d$ in step 1b is an equivalent repair.
2. Eq. 3 writes the regulariser as $|\nabla u|$ for the vector field; Eq. 12 and the algorithm use $\sum_d |\nabla u_d|$, the two components being uncoupled. These are different regularisers if $|\nabla u|$ is the joint norm. Derived: for a motion step of fixed length the joint norm does not depend on the direction of the step, while the sum grows by up to $\sqrt{2}$ for a diagonal one, so the implemented regulariser is not invariant to a rotation of the flow vector. The sum is what Eqs. 12-17 minimise.
3. §1: "Blake and Anandan [5]" for Black and Anandan (see reference 5).
4. Frame rates: the abstract says 30 fps at 320 × 240; Table 1 has no 320 × 240 row; §4 says more than 30 fps at 256 × 256, which in Table 1 holds only for the Go 7900 GTX at 50 iterations (34.1; 18 on the 7800 GS); Fig. 1 says "close to 30".
5. §2.2 calls $\lambda|\rho(v)|$ "the unsigned distance to the line $l$"; it is $\lambda|\nabla I_1|$ times that distance. The conclusion about where the minimiser lies is unaffected (derived).
6. Eq. 1 writes the Horn-Schunck data term with the non-linearised residual $I_1(x+u) - I_0(x)$ and calls it the optical flow constraint. The horn1981-horn-schunck note records Horn and Schunck's term as the linearised $E_x u + E_y v + E_t$.

# Not stated

- Values of $\lambda$, $\theta$ and the $\tau$ used; any tuning procedure.
- Intensity range or normalisation of the input images; any pre-filtering.
- Number of pyramid levels and coarsest size; pyramid filter; how the flow is upsampled and rescaled between levels.
- Interpolation used to warp $I_1$; whether $\nabla I_1$ is differentiated before or after warping; handling of samples outside the image.
- Boundary conditions of the difference operators.
- Definition of the angular error; which Yosemite variant; end-point error; standard deviation.
- Any comparison of accuracy with other methods; accuracy of a CPU or 32-bit reference implementation.
- Accuracy of the setting used in the live demo beyond the Yosemite row at 50 iterations.
- CPU of the test machines; memory use.

# Atlas update plan

No page for this method exists. The paper warrants an algorithm page: a compact solver (Eqs. 11-17) that no current page describes. The page slug planned for this wave is `tv-l1-optical-flow`.

## NEW: tv-l1-optical-flow
Type: algorithm
Category: features, optical flow (beside horn-schunck)
Primary source: this paper
- Goal: dense two-frame flow minimising Eq. 3, through Eq. 12.
- Algorithm: linearised residual, coupling with $v$, thresholding (Eq. 16), dual update with the **minus** sign consistent with Eqs. 8 and 10, $\tau \le 1/8$.
- Implementation: pyramid factor 2, one warp per level, central differences for $\nabla I_1$, forward and backward differences for the dual step; $\lambda$, $\theta$, level count, intensity scale, warping interpolation and border rules are implementation conventions; guard $\nabla I_1 = 0$.
- Remarks: frame rates only with resolution, iterations, GPU and the note that upload and display are included; AAE only with frames 8 and 9 of Yosemite, iteration count and sky treatment; no accuracy comparison in the paper.
- Prerequisites candidates: optical-flow, image-gradient, image-pyramid.
- Relations: proposals in the table above; none confirmed.

## UPDATE: optical-flow
Section: decision table
- TV-L1 row: $L^1$ data, TV of each component, alternating thresholding and dual denoising, GPU real time as measured in 2007.
- Do not put the Table 2 AAE next to other Yosemite numbers without its sky treatment and the missing variant name.

## UPDATE: image-pyramid
Section: none required
- No edit proposed; a factor-2 coarse-to-fine pyramid (§3.1).

# Provenance

- Abstract, Eq. 1, related work: §1, pp. 1-2.
- Eq. 2: §2, p. 2. Eq. 3, smooth approximations, Chambolle: p. 3.
- Linearisation, Eqs. 4-5: §2.1, p. 3. Eqs. 6-11, Propositions 1 and 2: p. 4.
- Eqs. 12-16, Proposition 3: §2.2, p. 5.
- Numerical scheme: §3.1, p. 6. GPU: §3.2, pp. 6-7, Eq. 17 on p. 7, footnote 3.
- Hardware and timing conditions: §4, p. 7. Table 1, Fig. 1, Table 2 and their discussion: p. 8. Fig. 2, conclusion: §5, p. 9. References: pp. 9-10.

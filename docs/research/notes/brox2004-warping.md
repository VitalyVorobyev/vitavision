---
paper_id: brox2004-warping
title: "High Accuracy Optical Flow Estimation Based on a Theory for Warping"
authors: ["T. Brox", "A. Bruhn", "N. Papenberg", "J. Weickert"]
year: 2004
url: https://lmb.informatik.uni-freiburg.de/Publications/2004/Bro04a/brox_eccv04_of.pdf
created: 2027-01-01
relevant_atlas_pages: [optical-flow, horn-schunck, black-anandan-robust-flow, image-pyramid, energy-minimization]
---

Cache edition note: the cached PDF is an authors' copy of 12 pages headed "In Proc. 8th European Conference on Computer Vision, Springer LNCS 3024 [...] vol. 4, pp. 25-36, Prague, Czech Republic, May 2004", with the line "Received The Longuet-Higgins Best Paper Award". Page numbers below are those of the cached file, 1-12. The paper has no appendix. Bracketed numbers such as [7] are the paper's own reference numbers.

# Setting

Dense optical flow on a rectangular grey value image sequence $I: \Omega \subset \mathbb{R}^3 \to \mathbb{R}$, with $\mathbf{x} := (x,y,t)^\top$. The unknown is the displacement $\mathbf{w} := (u,v,1)^\top$ between the image at time $t$ and the image at time $t+1$ (§2). With two images only, smoothness is spatial; with a sequence it can be spatio-temporal (§2). The paper calls these the 2D and 3D methods (Table 1).

# Core idea

One continuous energy combines three assumptions: grey value constancy and gradient constancy, both left non-linearised, and a discontinuity-preserving smoothness term, with the same robust function on data and smoothness (§2). Linearisation is postponed to the numerical scheme (§3.2, §6). The scheme is two nested fixed point iterations: the outer one on the flow, combined with a coarse-to-fine pyramid, removes the non-linearity of the constancy assumptions by first-order Taylor expansion about the current estimate; the inner one lags the derivative of the robust function, leaving a sparse linear system in the flow increments (§3.2). The paper shows that, without the gradient term and with spatial smoothness only, this is equivalent to the equations of a warping method (§4).

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "we propose a novel variational approach that integrates several of the before mentioned concepts and which can be minimised with a solid numerical method" (§1, p. 2).
- C2: warping "implements the non-linearised optical flow constraint used in [19, 2] and in image registration", so that warping can be integrated into a variational framework and correspondence problems solved with a multi-resolution technique (§1, p. 2). The authors note that apart from Lefébure and Cohen [14] "not many theoretical results on warping are available so far".
- C3: on gradient constancy, "their use within variational methods is novel"; in local approaches it had been proposed in [23, 22] (§1, p. 2).
- C4: accuracy "always significantly higher, sometimes even twice as high as the best value known so far", robustness under noise, and "computation times of only a few seconds per frame on contemporary hardware" (§1, p. 2). No significance test is reported.

# Model (§2)

## Assumptions of the model

Grey value constancy, used non-linearised:

$$
I(x,y,t) = I(x+u,\, y+v,\, t+1) \tag{1}
$$

Its linearised form, the optical flow constraint of Horn and Schunck [11], is written for reference and is **not** used in the model, because it assumes that the image changes linearly along the displacement:

$$
I_x u + I_y v + I_t = 0 \tag{2}
$$

Gradient constancy, with $\nabla = (\partial_x, \partial_y)^\top$, to be robust against grey value changes:

$$
\nabla I(x,y,t) = \nabla I(x+u,\, y+v,\, t+1) \tag{3}
$$

The paper says (3) is particularly helpful for translatory motion, while grey value constancy "can be better suited for more complicated motion patterns" (printed as "constraint (2)"; see misprints).

Smoothness: needed where the gradient vanishes, against the aperture problem, and against outliers. It is spatial for two frames and spatio-temporal for a sequence, and should allow a piecewise smooth field.

Multiscale: for displacements larger than one pixel per frame the functional is expected to be multi-modal; a coarse solution initialises the finer problem. Downsampling "respecting the sampling theorem" replaces pure smoothing for efficiency.

## Energy

Quadratic form of the data deviation, with $\gamma$ weighting the gradient term:

$$
E_{Data}(u,v) = \int_\Omega \left( |I(\mathbf{x}+\mathbf{w}) - I(\mathbf{x})|^2 + \gamma\, |\nabla I(\mathbf{x}+\mathbf{w}) - \nabla I(\mathbf{x})|^2 \right) d\mathbf{x} \tag{4}
$$

Robust form, which is the one used:

$$
E_{Data}(u,v) = \int_\Omega \Psi\left( |I(\mathbf{x}+\mathbf{w}) - I(\mathbf{x})|^2 + \gamma\, |\nabla I(\mathbf{x}+\mathbf{w}) - \nabla I(\mathbf{x})|^2 \right) d\mathbf{x} \tag{5}
$$

$\Psi$ is an increasing concave function of its argument $s^2$. It wraps the sum of both terms; the paper says it "can also be applied separately to each of these two terms" but (5) and the equations after it use the joint form.

$$
\Psi(s^2) = \sqrt{s^2 + \epsilon^2}, \qquad \epsilon = 0.001
$$

This is a modified $L^1$ minimisation. Because $\epsilon$ is positive, the penaliser is still convex in $s$, which "offers advantages in the minimisation process"; $\epsilon$ is only for numerical reasons and adds no parameter (§2, p. 4). Derived: $\Psi'(s^2) = 1/(2\sqrt{s^2+\epsilon^2})$.

Smoothness, penalising the total variation of the flow field [20, 8], with $\nabla_3 := (\partial_x,\partial_y,\partial_t)^\top$ and the same $\Psi$:

$$
E_{Smooth}(u,v) = \int_\Omega \Psi\left( |\nabla_3 u|^2 + |\nabla_3 v|^2 \right) d\mathbf{x} \tag{6}
$$

$u$ and $v$ are coupled inside one $\Psi$. With only two images $\nabla_3$ is replaced by the spatial gradient. The paper calls the whole functional rotationally invariant (§6).

$$
E(u,v) = E_{Data} + \alpha\, E_{Smooth}, \qquad \alpha > 0 \tag{7}
$$

# Minimisation (§3)

## Abbreviations

$z$ replaces $t$ to show that these are differences to be minimised, not temporal derivatives (§3.1):

$$
\begin{aligned}
I_x &:= \partial_x I(\mathbf{x}+\mathbf{w}), & I_y &:= \partial_y I(\mathbf{x}+\mathbf{w}), & I_z &:= I(\mathbf{x}+\mathbf{w}) - I(\mathbf{x}), \\
I_{xx} &:= \partial_{xx} I(\mathbf{x}+\mathbf{w}), & I_{xy} &:= \partial_{xy} I(\mathbf{x}+\mathbf{w}), & I_{yy} &:= \partial_{yy} I(\mathbf{x}+\mathbf{w}), \\
I_{xz} &:= \partial_x I(\mathbf{x}+\mathbf{w}) - \partial_x I(\mathbf{x}), & I_{yz} &:= \partial_y I(\mathbf{x}+\mathbf{w}) - \partial_y I(\mathbf{x}). &&
\end{aligned} \tag{8}
$$

All first and second derivatives of the image are taken at the displaced position, that is on the second image.

## Euler-Lagrange equations (§3.1)

With reflecting boundary conditions:

$$
\Psi'\!\left(I_z^2 + \gamma(I_{xz}^2 + I_{yz}^2)\right) \left(I_x I_z + \gamma(I_{xx}I_{xz} + I_{xy}I_{yz})\right) - \alpha\, \mathrm{div}\!\left(\Psi'(|\nabla_3 u|^2 + |\nabla_3 v|^2)\, \nabla_3 u\right) = 0
$$

$$
\Psi'\!\left(I_z^2 + \gamma(I_{xz}^2 + I_{yz}^2)\right) \left(I_y I_z + \gamma(I_{yy}I_{yz} + I_{xy}I_{xz})\right) - \alpha\, \mathrm{div}\!\left(\Psi'(|\nabla_3 u|^2 + |\nabla_3 v|^2)\, \nabla_3 v\right) = 0
$$

## Outer fixed point iteration and pyramid (§3.2)

Instead of a downsampling factor of 0.5 per level, an arbitrary $\eta \in (0,1)$ is proposed, for smoother transitions between scales. $\eta$ scales the grid size in $x$ and $y$, so the image size shrinks by $\eta^2$ per level (footnote 1). The full pyramid is used, starting with the smallest possible image. $\mathbf{w}^k = (u^k, v^k, 1)^\top$, $\mathbf{w}^0 = (0,0,1)^\top$ at the coarsest grid, $I^k_*$ are the abbreviations (8) evaluated at $\mathbf{w}^k$. $\mathbf{w}^{k+1}$ solves

$$
\Psi'\!\left((I_z^{k+1})^2 + \gamma\big((I_{xz}^{k+1})^2 + (I_{yz}^{k+1})^2\big)\right) \left(I_x^k I_z^{k+1} + \gamma(I_{xx}^k I_{xz}^{k+1} + I_{xy}^k I_{yz}^{k+1})\right) - \alpha\, \mathrm{div}\!\left(\Psi'(|\nabla_3 u^{k+1}|^2 + |\nabla_3 v^{k+1}|^2)\nabla_3 u^{k+1}\right) = 0 \tag{9}
$$

and the analogous equation for $v$ with $I_y^k I_z^{k+1} + \gamma(I_{yy}^k I_{yz}^{k+1} + I_{xy}^k I_{xz}^{k+1})$. "As soon as a fixed point in $\mathbf{w}^k$ is reached, we change to the next finer scale and use this solution as initialisation." The scheme is fully implicit in the smoothness term and semi-implicit in the data term.

**Where the linearisation happens.** Only here, inside an outer step, about the current estimate:

$$
\begin{aligned}
I_z^{k+1} &\approx I_z^k + I_x^k\, du^k + I_y^k\, dv^k, \\
I_{xz}^{k+1} &\approx I_{xz}^k + I_{xx}^k\, du^k + I_{xy}^k\, dv^k, \\
I_{yz}^{k+1} &\approx I_{yz}^k + I_{xy}^k\, du^k + I_{yy}^k\, dv^k,
\end{aligned}
$$

with $u^{k+1} = u^k + du^k$ and $v^{k+1} = v^k + dv^k$.

## Inner fixed point iteration (§3.2)

$$
\begin{aligned}
(\Psi')^k_{Data} &:= \Psi'\!\Big((I_z^k + I_x^k du^k + I_y^k dv^k)^2 + \gamma\big((I_{xz}^k + I_{xx}^k du^k + I_{xy}^k dv^k)^2 + (I_{yz}^k + I_{xy}^k du^k + I_{yy}^k dv^k)^2\big)\Big), \\
(\Psi')^k_{Smooth} &:= \Psi'\!\big(|\nabla_3(u^k + du^k)|^2 + |\nabla_3(v^k + dv^k)|^2\big).
\end{aligned} \tag{10}
$$

The paper reads the first as a robustness factor of the data term and the second as a diffusivity. The first equation of (9) then reads (Eq. 11)

$$
\begin{aligned}
0 = {}& (\Psi')^k_{Data} \left(I_x^k (I_z^k + I_x^k du^k + I_y^k dv^k)\right) \\
&+ \gamma\, (\Psi')^k_{Data} \left(I_{xx}^k (I_{xz}^k + I_{xx}^k du^k + I_{xy}^k dv^k) + I_{xy}^k (I_{yz}^k + I_{xy}^k du^k + I_{yy}^k dv^k)\right) \\
&- \alpha\, \mathrm{div}\!\left((\Psi')^k_{Smooth} \nabla_3 (u^k + du^k)\right).
\end{aligned} \tag{11}
$$

For fixed $k$ this is still non-linear in $du^k, dv^k$, only through $\Psi'$; the paper states that the remaining problem is convex and has a unique minimum (see inconsistency 6). The inner loop starts at $du^{k,0} = 0$, $dv^{k,0} = 0$; $(\Psi')^{k,l}$ are (10) at inner step $l$, and the linear system for $du^{k,l+1}, dv^{k,l+1}$ is

$$
\begin{aligned}
0 = {}& (\Psi')^{k,l}_{Data} \Big(I_x^k (I_z^k + I_x^k du^{k,l+1} + I_y^k dv^{k,l+1}) \\
&\quad + \gamma I_{xx}^k (I_{xz}^k + I_{xx}^k du^{k,l+1} + I_{xy}^k dv^{k,l+1}) + \gamma I_{xy}^k (I_{yz}^k + I_{xy}^k du^{k,l+1} + I_{yy}^k dv^{k,l+1})\Big) \\
&- \alpha\, \mathrm{div}\!\left((\Psi')^{k,l}_{Smooth} \nabla_3 (u^k + du^{k,l+1})\right)
\end{aligned} \tag{12}
$$

with the analogous second equation. Derivatives use "standard discretisations"; the sparse system is solved "with common numerical methods, such as Gauss-Seidel or SOR iterations" (Table 4 counts SOR iterations). $I(\mathbf{x}+\mathbf{w}^k)$ is computed by bilinear interpolation.

# Relation to warping (§4)

The relation is established under two restrictions: $\gamma = 0$ (grey value constancy only) and spatial smoothness only, as in Mémin and Pérez [17]. Then (11) becomes

$$
(\Psi')^k_{Data}\, \nabla I^k (\nabla I^k)^\top \begin{pmatrix} du^k \\ dv^k \end{pmatrix} - \alpha \begin{pmatrix} \mathrm{div}\big((\Psi')^k_{Smooth} \nabla(u^k + du^k)\big) \\ \mathrm{div}\big((\Psi')^k_{Smooth} \nabla(v^k + dv^k)\big) \end{pmatrix} = -(\Psi')^k_{Data}\, I_z^k\, \nabla I^k \tag{13}
$$

For a fixed $k$ this is equivalent to the Euler-Lagrange equations of [17], where only the increments between the first image and the warped second image are estimated. The paper concludes that warping implements the minimisation of a non-linearised constancy assumption by fixed point iterations on $\mathbf{w}$. The argument of §4:

- In earlier methods the motivation of warping was coarse to fine: after the coarser solutions only an increment of less than one pixel per frame had to be computed, whatever the total displacement.
- The other strategy for large displacements, non-linearised constancy [19, 2], gives a multi-modal functional, for which coarse to fine "is not only wanted, but even necessary to better approximate the global minimum".
- So the two are "completely equivalent" (in the setting above), warping is a numerical approximation of one minimisation problem, and registration methods with non-linearised constancy get an efficient multiresolution solver.

The conclusion (§6) words it as: linearisations in the model "immediately compromise the overall performance", while linearisations in the numerical scheme "can help to improve convergence to the global minimum", and warping does not influence the continuous model.

# Conventions

- Flow sign and warp direction: $\mathbf{w}$ points from the frame at $t$ to the frame at $t+1$, $I(\mathbf{x}+\mathbf{w}) \approx I(\mathbf{x})$ (Eq. 1). The later image is sampled at the displaced positions (backward warping of the second image) by bilinear interpolation (§3.2, §4). Image axis directions are not stated.
- Error measure: average angular error (AAE) with its standard deviation (STD), "computed according to [5]" (Barron, Fleet and Beauchemin 1994). The formula is not printed in the paper. No end-point error is reported.
- Boundary: reflecting boundary conditions in the Euler-Lagrange equations (§3.1). The treatment of displacements that leave the image is not stated.

# Parameters and settings

| Parameter | Value | Where |
|---|---|---|
| $\epsilon$ | 0.001 | §2 |
| Pre-smoothing $\sigma$ (Gaussian, common preprocessing [5]) | 0.8 (optimum for Yosemite with clouds) | §5, Table 3 |
| $\alpha$ | 80 (same) | Table 3 |
| $\gamma$ | 100 (same) | Table 3 |
| $\eta$ | 0.95 for the reported 1.94° | Table 4 |
| Outer / inner fixed point / SOR iterations | 77 / 5 / 10 at $\eta = 0.95$ | Table 4 |
| Initial flow | zero at the coarsest grid | §3.2 |
| Initial increments | $du^{k,0} = dv^{k,0} = 0$ | §3.2 |

The grey value range on which $\alpha$, $\gamma$, $\epsilon$ and the noise levels are to be read is not stated. Derived: scaling the grey values by $c$ scales the data term by about $c$ (for residuals well above $\epsilon$), so $\alpha$ must scale with $c$; $\gamma$ does not change. In a verification run of the 2D method (synthetic shift of a few pixels) $\alpha = 80$, $\gamma = 100$ recovered the flow on a 0-255 range, failed on a 0-1 range, and worked there again with $\alpha = 80/255$.

Derived, on the number of levels: the four rows of Table 4 give $\eta^{\text{outer}}$ = 0.0193, 0.0182, 0.0180 and 0.0178 for $(\eta, \text{outer}) = (0.95, 77), (0.90, 38), (0.80, 18), (0.75, 14)$. The near constancy fits a total count with a fixed number of outer iterations per pyramid level down to the same coarsest size; since 77, 38, 18 and 14 have no common divisor, that number would be one. The times agree: with one outer iteration per level, time divided by (relative pyramid area × inner × SOR iterations) is 46, 49, 49 and 52 ms in the four rows, while reading the column as iterations on every level gives 0.6, 1.3, 2.7 and 3.7 ms. So Table 4 very probably counts one outer iteration per level, 77 levels at $\eta = 0.95$. The paper does not say this; its text speaks of iterating to a fixed point on a scale before moving to the next. It gives no level count as such.

# Reported results (§5)

Data: the Yosemite sequence with cloudy sky (created by Lynn Quam; combines divergent and translational motion) and a version without clouds (from M. Black's page). All numbers are AAE in degrees against ground truth.

## Table 1, comparison with results from the literature at 100 % density

| Yosemite with clouds | AAE | STD |
|---|---|---|
| Nagel [5] | 10.22° | 16.51° |
| Horn-Schunck, mod. [5] | 9.78° | 16.19° |
| Uras et al. [5] | 8.94° | 15.61° |
| Alvarez et al. [2] | 5.53° | 7.40° |
| Weickert et al. [24] | 5.18° | 8.68° |
| Mémin-Pérez [16] | 4.69° | 6.89° |
| Our method (2D) | 2.46° | 7.31° |
| Our method (3D) | 1.94° | 6.02° |

| Yosemite without clouds | AAE | STD |
|---|---|---|
| Ju et al. [12] | 2.16° | 2.00° |
| Bab-Hadiashar-Suter [4] | 2.05° | 2.92° |
| Lai-Vemuri [13] | 1.99° | 1.41° |
| Our method (2D) | 1.59° | 1.39° |
| Mémin-Pérez [16] | 1.58° | 1.21° |
| Weickert et al. [24] | 1.46° | 1.50° |
| Farnebäck [10] | 1.14° | 2.14° |
| Our method (3D) | 0.98° | 1.17° |

2D is spatial, 3D spatio-temporal smoothness. The authors' claims: their approach outperforms all other methods; with clouds it is more than twice as accurate as all literature results; without clouds errors below 1 degree are reached for the first time by a method with full density. They attribute the cloud result to the discontinuity-preserving smoothness term and to gradient constancy handling brightness changes in the clouds (p. 8). No ablation with $\gamma = 0$ is reported.

## Table 2, additive Gaussian noise of zero mean and standard deviation $\sigma_n$

| $\sigma_n$ | AAE with clouds | STD | AAE without clouds | STD |
|---|---|---|---|---|
| 0 | 1.94° | 6.02° | 0.98° | 1.17° |
| 10 | 2.50° | 5.96° | 1.26° | 1.29° |
| 20 | 3.12° | 6.24° | 1.63° | 1.39° |
| 30 | 3.77° | 6.54° | 2.03° | 1.53° |
| 40 | 4.37° | 7.12° | 2.40° | 1.71° |

The test was made because the Euler-Lagrange equations contain second order image derivatives (p. 8). The authors note that on the cloudy sequence the error at $\sigma_n = 40$ is below all literature results on the noise-free sequence.

## Table 3, parameter variation, Yosemite with clouds, spatio-temporal method

| $\sigma$ | $\alpha$ | $\gamma$ | AAE |
|---|---|---|---|
| 0.8 | 80 | 100 | 1.94° |
| 0.4 | 80 | 100 | 2.10° |
| 1.6 | 80 | 100 | 2.04° |
| 0.8 | 40 | 100 | 2.67° |
| 0.8 | 160 | 100 | 2.21° |
| 0.8 | 80 | 50 | 2.07° |
| 0.8 | 80 | 200 | 2.03° |

One parameter at a time is changed by a factor of 2 from the optimum setting.

## Table 4, computation times and convergence, Yosemite with clouds, 3D method

| $\eta$ | outer fixed point iter. | inner fixed point iter. | SOR iter. | time per frame | AAE |
|---|---|---|---|---|---|
| 0.95 | 77 | 5 | 10 | 23.4 s | 1.94° |
| 0.90 | 38 | 2 | 10 | 5.1 s | 2.09° |
| 0.80 | 18 | 2 | 10 | 2.7 s | 2.56° |
| 0.75 | 14 | 1 | 10 | 1.2 s | 3.44° |

Hardware: 3.06 GHz Intel Pentium 4, C/C++ code. The paper says speed is not its focus; lowering $\eta$ or stopping before full convergence makes it faster.

## Real data

Ettlinger Tor traffic sequence by Nagel, 50 frames of 512×512; Fig. 2 shows the flow between frames 5 and 6 and its magnitude. Qualitative only. The authors report realistic results, hardly any effect of the interlacing artefacts present in all frames, and rather sharp flow boundaries usable for segmentation by thresholding.

# Assumptions

1. Grey value constancy along the displacement (Eq. 1), relaxed by gradient constancy for grey value changes (§2).
2. Gradient constancy, that is the image gradient does not change under the displacement (Eq. 3). The paper calls it particularly helpful for translatory motion.
3. The flow is piecewise smooth (§2).
4. For the spatio-temporal version: a sequence is available and the flow is also piecewise smooth in time (Eq. 6).
5. A coarse solution is a useful initialisation of the finer problem (§2, "hopefully close to the global minimum").

# Failure regime

- The multiscale strategy is a heuristic for the global minimum: the paper says the coarse problem "may have a unique minimum, hopefully close to the global minimum" (§2).
- Faster settings lose accuracy: 3.44° at $\eta = 0.75$ against 1.94° at $\eta = 0.95$ (Table 4).
- Error grows with noise (Table 2).
- The paper discusses no failure cases, occlusions, or motion of small structures.

# Numerical sensitivity

- $\epsilon = 0.001$ keeps $\Psi'$ bounded and the penaliser differentiable (§2). Derived: the largest value of $\Psi'$ is $1/(2\epsilon) = 500$.
- Second derivatives of the warped image enter through the gradient term; the paper tests noise for that reason (§5).
- Derived from Table 3 (Yosemite with clouds, factor 2 changes): $\sigma$ and $\gamma$ move the AAE by at most 0.16°, $\alpha$ by up to 0.73°.

# Applicability

- Use when: dense flow with sharp motion boundaries is wanted, grey values change between frames, and run time of seconds per frame on the 2004 CPU is acceptable.
- Don't use when: the run time budget is real time (Table 4 gives 1.2 s per frame at the fastest setting).
- Compared against (numbers taken from the literature, Table 1): Nagel, modified Horn-Schunck, Uras et al., Alvarez et al., Weickert et al., Mémin-Pérez, Ju et al., Bab-Hadiashar-Suter, Lai-Vemuri, Farnebäck (the 2001 ICCV paper [10]).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| horn-schunck | "the quadratic regulariser in the Horn and Schunck model was replaced by smoothness constraints that permit piecewise smooth results [1, 9, 19, 21, 25]" (§1); the linearisation of Eq. 2 "is only valid under the assumption that the image changes linearly" (§2) | extended_by (on horn-schunck, target the new page) | medium | First quote describes the line of work, not this paper alone. Table 1: "Horn-Schunck, mod." 9.78° against 1.94° on Yosemite with clouds, a modified version from [5]. |
| black-anandan-robust-flow | "optical flow methods motivated from robust statistics where outliers are penalised less severely [6, 7]" (§1); "a robust energy [7, 16]" (§2); coarse-to-fine warping "frequently used" [3, 7, 17] (§4) | feeds_into (black-anandan-robust-flow to the new page) | low | [7] is black1996-robust. The paper names it as a source of robust penalisation and warping, among others, and does not compare numbers with it. Its $\Psi$ is convex; black1996 uses redescending estimators (that note). |
| lucas-kanade | "Starting from the original approaches of Horn and Schunck [11] as well as Lucas and Kanade [15]" (§1) | none (no stated relation beyond history) | high | |
| farneback2003-polynomial-expansion | "Farnebäck [10] 1.14°" (Table 1) | none | high | [10] is Farnebäck's ICCV 2001 orientation tensor paper, not the 2003 polynomial expansion paper (planned page farneback-optical-flow). |
| Mémin-Pérez [17] (not registered) | "this system is equivalent to the Euler-Lagrange equations described in [17]" (§4) | none (no page) | high | Warping method whose equations the fixed-$k$ system matches. |

# Connections

- Builds on: horn1981-horn-schunck (constancy constraint), black1996-robust (robust penalisation, warping), Uras et al. and Tistarelli (gradient constancy), Rudin-Osher-Fatemi and Cohen (total variation), Weickert and Schnörr (spatio-temporal smoothness), Anandan and Mémin-Pérez (coarse to fine).
- Enables: the paper claims that registration methods with non-linearised constancy assumptions get an efficient multiresolution solver (§4).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. §2, p. 3: "constraint (3) is particularly helpful for translatory motion, while constraint (2) can be better suited for more complicated motion patterns". Eq. 2 is the linearised constraint that the model explicitly does not use; grey value constancy, Eq. 1, is presumably meant. It may also be a loose reference rather than a misprint, since Eq. 2 is the same assumption linearised. The content holds for grey value constancy: derived, under an image rotation $I$ is conserved along the motion while $\nabla I$ is rotated, so Eq. 3 fails.
2. §5: "our variational approach outperforms all other methods". Without clouds the 2D variant (1.59°) is behind Mémin-Pérez (1.58°), Weickert et al. (1.46°) and Farnebäck (1.14°) in the same table; there the statement holds only for the 3D variant. With clouds it holds for both variants (2.46° and 1.94° against 4.69°). The 3D variant uses a sequence, so it is not a two-frame result.
3. "More than twice as accurate" (with clouds) holds for the 3D variant: derived 4.69 / 1.94 = 2.42, against 4.69 / 2.46 = 1.91 for 2D.
4. §1 speaks of "only a few seconds per frame"; the setting that gives the reported 1.94° takes 23.4 s (Table 4). A few seconds correspond to 2.09° to 3.44°.
5. Table 4 "outer fixed point iter." against the text of §3.2, which iterates to a fixed point on every scale (see the derived remark under Parameters).
6. §3.2: "convex problem, i.e. there exists a unique minimum solution". Convexity alone does not give uniqueness. Derived: on a uniform image all data coefficients vanish and every constant flow has the same energy, so the minimum is unique only if the image structure fixes the flow.

# Not stated

- Formula of the angular error (only cited); end-point error; which frame pair is evaluated (Fig. 1 shows frame 8); image size of Yosemite.
- Grey value range; colour handling.
- Number of pyramid levels, size of the coarsest image, anti-aliasing filter for downsampling, interpolation of the flow between levels.
- Discretisation of the image and flow derivatives; whether $I_x$, $I_y$, $I_{xx}$ are computed before or after warping.
- SOR relaxation parameter, stopping criteria.
- Treatment of displacements that point outside the image; occlusion handling.
- Number of frames used by the 3D method and its temporal boundary handling.
- Parameters used for the cloudless sequence, the noise tests, the 2D method and the Ettlinger Tor sequence.
- Run time of the 2D method (Table 4 covers the 3D method only); any ablation.
- Memory use.

# Atlas update plan

No page for this method exists. The paper warrants an algorithm page: a distinct energy and a two-level fixed point scheme. The page slug planned for this wave is `brox-warping-flow`.

## NEW: brox-warping-flow
Type: algorithm
Category: features, optical flow (beside horn-schunck)
Primary source: this paper
- Goal: dense flow between frame $t$ and $t+1$ (or over a sequence) minimising Eq. 7.
- Algorithm: Eqs. 5, 6, 7 with $\Psi$ and $\epsilon$; pyramid with factor $\eta$; outer loop with warping and Taylor expansion; inner loop with lagged $\Psi'$; SOR on Eq. 12.
- Implementation: mark derivative stencils, pyramid filter, out-of-image handling and SOR relaxation as implementation conventions; the paper states none of them.
- Remarks: gradient constancy against grey value changes; 2D against 3D (Table 1, both variants, data set and AAE); accuracy against time (Table 4, hardware); the warping equivalence holds as shown for $\gamma = 0$ and spatial smoothness.
- Prerequisites candidates: optical-flow, image-gradient, image-pyramid.
- Relations: proposals in the table above; none confirmed.

## UPDATE: optical-flow
Section: decision table and large-displacement text
- Non-linearised constancy with warping in the numerical scheme as one route to large displacements (§3.2, §4); gradient constancy as the addition against brightness changes.
- Yosemite numbers only with sequence version, 2D or 3D, and AAE.

## UPDATE: image-pyramid
Section: Where it appears
- Flow pyramids need not use factor 0.5; this paper uses $\eta = 0.95$ for its best result (§3.2, Table 4).

# Provenance

- Introduction, claims: §1, pp. 1-2.
- Eqs. 1-3, model assumptions, multiscale: §2, pp. 2-3. Eqs. 4-7, $\Psi$, $\epsilon$: pp. 3-4.
- Eq. 8: §3.1, p. 4. Euler-Lagrange equations: p. 5.
- Eq. 9, $\eta$ and footnote 1, Taylor expansions: §3.2, p. 5. Eqs. 10-12, solvers, bilinear interpolation: p. 6.
- Eq. 13 and the equivalence argument: §4, pp. 6-7.
- Data sets, angular error: §5, p. 7. Tables 1 and 2: p. 8. Fig. 1: p. 9. Tables 3 and 4, real data: p. 10. Fig. 2, conclusion: §6, pp. 10-11.
- References: pp. 11-12.

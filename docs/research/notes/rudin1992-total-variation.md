---
paper_id: rudin1992-total-variation
title: "Nonlinear Total Variation Based Noise Removal Algorithms"
authors: ["L. I. Rudin", "S. Osher", "E. Fatemi"]
year: 1992
url: https://doi.org/10.1016/0167-2789(92)90242-F
created: 2027-01-02
relevant_atlas_pages: [tv-l1-optical-flow, classic-nl-flow, image-gradient, energy-minimization]
---

Cache edition note: the cached PDF is a scan with a recognised text layer of the journal article, Physica D 60:259-268, 1992 (10 pages). Equations below were read from the rendered pages. Page numbers are the printed journal pages. The paper has no appendix. Bracketed numbers are the paper's own reference numbers.

# Setting

Removal of additive noise from a grey-level image on a domain $\Omega$. $u_0$ is the observed noisy image and $u$ the desired clean image (§2):

$$
u_0(x,y) = u(x,y) + n(x,y). \tag{2.1}
$$

The noise is assumed to be white, of zero mean, with standard deviation $\sigma > 0$ given a priori (§2, p. 261). The experiments use additive Gaussian white noise (§3). Images "take on integer values from 0 to 255"; noisy values fall outside this range and are processed as they are, clipped only for display (§3, p. 265). In the numerical method $\Omega$ is the unit square: $x_i = ih$, $y_j = jh$, $Nh = 1$ (Eq. 2.7a).

Output: the steady state of a time-dependent PDE, taken as the denoised image (Abstract).

# Core idea

Among all images that agree with the noisy one in mean and in the size of the residual, take the one with the smallest total variation, an $L^1$ norm of the gradient, because it removes spurious oscillations while keeping sharp signals (§2). The constraints are imposed with Lagrange multipliers; the minimisation is run as gradient descent in an artificial time with the multiplier recomputed at each step, which the authors identify with the gradient-projection method of Rosen [14] (§2, p. 261).

The paper motivates the choice against the linear least-squares approach of Phillips and Twomey, here in 2-D continuous form:

$$
\text{minimise}\int_\Omega (u_{xx}+u_{yy})^2 \tag{2.2a}
$$

subject to $\int_\Omega u = \int_\Omega u_0$ (2.2b) and $\int_\Omega (u-u_0)^2 = \sigma^2$ (2.2c). Its results are called "disappointing (but better than the MEM)" (maximum entropy) (§2, p. 260).

# Constrained problem (§2, pp. 260-261)

$$
\text{minimise}\int_\Omega \sqrt{u_x^2+u_y^2}\;dx\,dy \tag{2.3a}
$$

subject to

$$
\int_\Omega u\,dx\,dy = \int_\Omega u_0\,dx\,dy, \tag{2.3b}
$$

$$
\int_\Omega \tfrac12\,(u-u_0)^2\,dx\,dy = \sigma^2 . \tag{2.3c}
$$

(2.3c is printed with "0" as the domain of integration; see misprint 1.) (2.3b) expresses that the noise has zero mean, (2.3c) uses the a priori standard deviation. One constraint is linear and one nonlinear; "the method is totally general as regards number and shape of constraints". The factor $\tfrac12$ conflicts with the meaning of $\sigma$ (misprint 2).

## Euler-Lagrange equation

$$
0 = \frac{\partial}{\partial x}\left(\frac{u_x}{\sqrt{u_x^2+u_y^2}}\right) + \frac{\partial}{\partial y}\left(\frac{u_y}{\sqrt{u_x^2+u_y^2}}\right) - \lambda_1 - \lambda_2\,(u-u_0)\quad\text{in }\Omega, \tag{2.4a}
$$

$$
\frac{\partial u}{\partial n} = 0 \quad\text{on }\partial\Omega. \tag{2.4b}
$$

## Evolution equation

$$
u_t = \frac{\partial}{\partial x}\left(\frac{u_x}{\sqrt{u_x^2+u_y^2}}\right) + \frac{\partial}{\partial y}\left(\frac{u_y}{\sqrt{u_x^2+u_y^2}}\right) - \lambda\,(u-u_0),\quad t>0,\; (x,y)\in\Omega, \tag{2.5a}
$$

with $u(x,y,0)$ given (2.5b) and $\partial u/\partial n = 0$ on $\partial\Omega$ (2.5c). The mean constraint (2.3b) needs no multiplier (integrating (2.4a) gives $\lambda_1 = 0$; derived): the evolution keeps it if the mean of $u(x,y,0)$ equals that of $u_0$.

## The multiplier $\lambda(t)$

Multiply (2.5a) by $(u-u_0)$, integrate by parts over $\Omega$, and assume the steady state so the left side vanishes:

$$
\lambda = -\frac{1}{2\sigma^2}\int_\Omega \left[\sqrt{u_x^2+u_y^2} - \left(\frac{(u_0)_x\,u_x}{\sqrt{u_x^2+u_y^2}} + \frac{(u_0)_y\,u_y}{\sqrt{u_x^2+u_y^2}}\right)\right] dx\,dy . \tag{2.6}
$$

$\lambda(t)$ is evaluated dynamically and "appears to converge as $t\to\infty$" (p. 261). No convergence proof is given.

Derived: the integration by parts gives $\lambda = -\int[\ldots] / \int (u-u_0)^2$; the denominator $2\sigma^2$ in (2.6) is what (2.3c) implies, and $\sigma^2$ is what (2.2c) would imply.

## Level-set reading (p. 261; Abstract)

(2.5a) with $\lambda = 0$ moves each level curve of $u$ normal to itself with velocity equal to its curvature divided by $|\nabla u|$. Alvarez, Lions and Morel [8] used the equation with $\lambda = 0$ and the right side multiplied by $|\nabla u|$ as a model for smoothing and edge detection. The authors' constraints "are needed to prevent distortion and to obtain a nontrivial steady state". The Abstract describes the method as this motion followed by a projection back onto the constraint set.

## Relation to Geman and Reynolds (p. 261)

Geman and Reynolds [10] proposed minimising $\int_\Omega \varphi(\sqrt{u_x^2+u_y^2})$ with constraints, optimised by simulated annealing to find the global minimum, which the authors call computationally slow. The authors "seek a fast PDE solver that computes a 'good' local minimum of the TV functional" and say there is reason to believe the local-extrema approach is more relevant here. They note that they first introduced the method in two confidential contract reports [11, 12] (the first dated 12/89).

# Numerical scheme (§2, p. 262)

Grid $x_i = ih$, $y_j = jh$, $i,j = 0,\ldots,N$, $Nh = 1$ (2.7a); $t_n = n\,\Delta t$ (2.7b); $u^n_{ij} = u(x_i,y_j,t_n)$ (2.7c).

**Initial data.**

$$
u^0_{ij} = u_0(ih,jh) + \sigma\,\varphi(ih,jh), \tag{2.7d}
$$

"chosen so that the constraints are both satisfied initially, i.e. $\varphi$ has mean zero and $L^2$ norm one".

**Differences** (not divided by $h$):

$$
\Delta^x_{\mp} u_{ij} = \mp\,(u_{i\mp1,j} - u_{ij}), \tag{2.9a}
$$

and similarly $\Delta^y_{\mp}$. So $\Delta_+$ is the forward and $\Delta_-$ the backward difference.

$$
m(a,b) = \mathrm{minmod}(a,b) = \left(\frac{\mathrm{sgn}\,a + \mathrm{sgn}\,b}{2}\right)\min(|a|,|b|). \tag{2.9b}
$$

**Update** (2.8a, as evidently intended; see misprint 3 for the printed form):

$$
\begin{aligned}
u^{n+1}_{ij} = u^n_{ij}
&+ \frac{\Delta t}{h}\Bigg[\Delta^x_-\!\left(\frac{\Delta^x_+u^n_{ij}}{\big((\Delta^x_+u^n_{ij})^2 + (m(\Delta^y_+u^n_{ij},\,\Delta^y_-u^n_{ij}))^2\big)^{1/2}}\right)\\
&\qquad\;\; + \Delta^y_-\!\left(\frac{\Delta^y_+u^n_{ij}}{\big((\Delta^y_+u^n_{ij})^2 + (m(\Delta^x_+u^n_{ij},\,\Delta^x_-u^n_{ij}))^2\big)^{1/2}}\right)\Bigg]\\
&- \Delta t\,\lambda^n\,\big(u^n_{ij} - u_0(ih,jh)\big),
\end{aligned} \tag{2.8a}
$$

for $i,j = 1,\ldots,N$.

The flux in each direction uses the forward difference in that direction and the minmod of the two one-sided differences in the other; the divergence takes a backward difference of the flux.

**Boundary conditions**, as printed:

$$
u^n_{0j} = u^n_{1j},\quad u^n_{Nj} = u^n_{N-1,j},\quad u^n_{i0} = u^n_{iN} = u^n_{i,N-1}. \tag{2.8b}
$$

The last chain is suspect (misprint 4); the continuous condition is $\partial u/\partial n = 0$.

**Discrete multiplier** (2.9c, as intended; see misprint 5):

$$
\lambda^n = -\frac{h}{2\sigma^2}\sum_{i,j}\left(\sqrt{(\Delta^x_+u^n_{ij})^2 + (\Delta^y_+u^n_{ij})^2} - \frac{(\Delta^x_+u^0_{ij})(\Delta^x_+u^n_{ij})}{\sqrt{(\Delta^x_+u^n_{ij})^2+(\Delta^y_+u^n_{ij})^2}} - \frac{(\Delta^y_+u^0_{ij})(\Delta^y_+u^n_{ij})}{\sqrt{(\Delta^x_+u^n_{ij})^2+(\Delta^y_+u^n_{ij})^2}}\right). \tag{2.9c}
$$

Here plain forward differences are used, without minmod. The superscript in $u^0$ is as printed; (2.6) has the observed image $u_0$ there (misprint 6).

**Step size.** "A step size restriction is imposed for stability":

$$
\frac{\Delta t}{h^2} \le c . \tag{2.9d}
$$

No value of $c$ and no dependence of $c$ on the data is given.

# Check of the constraint level (derived; this note's own run, not a result of the paper)

38×38 three-bar image with values 0 and 255, zero-mean Gaussian noise scaled so that SNR = 1 ($\sigma = 119.3$); scheme (2.7d)-(2.9c) with replicated border pixels, $10^{-6}$ added under the square roots, $\Delta t/h = 0.5$ for 8000 iterations and 0.1 for 40000.

- With $\lambda^n$ as printed (denominator $2\sigma^2$), $\sum(u-u_0)^2/(N^2\sigma^2)$ moved from 1 at the start to about 2.0, and the RMS error against the clean image was 116-119 grey levels (noisy input 119): the image is smoothed almost to a constant.
- With the denominator $\sigma^2$ the ratio was 1.20 and the RMS error about 58-59.
- The mean of $u$ was preserved to rounding error in all runs.

Analytically: for independent noise at SNR = 1 the mean square of $u_0 - \mathrm{mean}(u_0)$ is about $2\sigma^2$, so a constant image satisfies (2.3b) and (2.3c) and has zero total variation. The printed $\tfrac12$ constraint with $\sigma$ the noise standard deviation therefore cannot be what produces the paper's reconstructions at SNR 1; the code used for the figures is not available.

Second, independent run (same kind of bars, $\sigma = 123.4$, 1 added under the roots, $\Delta t/h = 0.2$, 40000 iterations):

- The excess of 1.20 over 1 comes from (2.9c) using another discretisation of $|\nabla u|$ than (2.8a), not from the constraint. With (2.9c) and $\sigma^2$ the ratio was 1.15.
- With $\lambda^n$ computed from the divergence $B^n_{ij}$ that the update itself uses (the square bracket of (2.8a) divided by $h$), $\lambda^n = \sum_{ij} B^n_{ij}(u^n_{ij}-u_{0,ij}) / (N^2\sigma^2)$ on $N\times N$ pixels, the ratio was 1.000. With $2\sigma^2$ in its place it was 2.000, and the result was nearly constant.
- Without minmod, this steady state had an RMS distance of 1.6 grey levels to the minimiser of the constrained problem computed by a dual solver.

Reason: with $A = \int[\ldots]$ of (2.6), $R = \int(u-u_0)^2$ and $\lambda = -A/D$, (2.5a) gives $\tfrac12\dot R = A\,(R/D - 1)$. For $A < 0$ (that is $\lambda > 0$) $R$ is drawn to the denominator $D$, so $D = \sigma^2$ is the form that agrees with $\sigma$ as the standard deviation of the noise.

# Signal-to-noise ratio and experiments (§3, pp. 262-268)

$$
\mathrm{SNR} = \frac{\sum_\Omega (u_{ij}-\bar u)^2}{\sum_\Omega n_{ij}^2}, \tag{3.1}
$$

$\bar u$ the mean of the signal $u_{ij}$, $n_{ij}$ the noise. It is a ratio of sums of squares, not decibels.

Derived: for zero-mean noise SNR is variance of the clean image over noise variance; SNR = 1 means noise standard deviation equal to that of the clean image, SNR = 1/2 means noise variance twice the signal variance (a factor $\sqrt2$ in standard deviation).

No output error measure (MSE, PSNR or other) is computed; all assessment is visual.

| Figure | Image | Size | SNR | Compared with |
|---|---|---|---|---|
| 1 | "Bars", three parallel steps taken from the chart of Fig. 3a | 38×38, 256 levels | 1.0 | clean signal (error plot) |
| 2 | Same bars | 38×38 | 0.5 | clean signal (error plot) |
| 3 | Resolution chart (USC IPI database) | 256×256 | 1.0 | Wiener filter |
| 4 | Airplane in the desert (USC IPI) | 256×256 | 1.0 | Wiener filter |
| 5 | Tank (USC IPI) | 512×512 | caption 1.0, text 4 | Wiener filter |

- Bars, SNR 1 and 0.5: the error is "fairly 'hollow'", zero inside the original steps and beyond a few pixels outside them (Fig. 1g; said to be "almost" hollow for Fig. 2e). The authors say the procedure appears to beat the capability of the human eye.
- Wiener filter: power spectrum estimated from the noisy image (Fig. 3); for Fig. 4 "the true spectrum estimated from the noisy image, via a moving average"; spectrum estimates from Fig. 5b (Fig. 5).
- The authors' observations: the Wiener result has much background noise, which makes it problematic for automatic processing; discontinuities are much clearer with TV, and the Wiener restoration has oscillatory artifacts (§3, p. 268).
- Closing remark: "recent experiments indicate" that more constraints on the noise and the image will give more details (p. 268).

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "we propose to denoise images by minimizing the total variation norm of the estimated solution", derived as a constrained minimisation solved by a time-dependent nonlinear PDE whose constraints come from the noise statistics (§1, pp. 259-260).
- C2: "The numerical algorithm is simple and relatively fast. The results appear to be state-of-the-art for very noisy images. The method is noninvasive, yielding sharp edges in the image." (Abstract). The state-of-the-art statement is the authors', judged visually against a Wiener filter.
- C3: level-set interpretation, motion by curvature over gradient magnitude followed by projection onto the constraint set (Abstract).

Background positions, also the authors': it had been conjectured in [6] that the proper norm for images is TV and not $L^2$; "the space of BV functions is the proper class for many basic image processing tasks" (§2, p. 260); side by side, the $L^1$ approximation "looks better" than the $L^2$ one under the same constraints, which "may be at least partly psychological".

# Assumptions

1. Additive noise, white, zero mean (§2). Hard.
2. The noise standard deviation $\sigma$ is known a priori (§2). Hard: it sets the constraint, $\lambda$ and the initial data. No estimator is given.
3. No blur or other degradation operator; the model is (2.1). Hard.
4. Images are well described as functions of bounded variation with sharp discontinuities (§2).

# Failure regime

- The paper reports no failure case and discusses none.
- Read from the figures (observation of this note): the reconstructed bars of Figs. 1f and 2d have ragged boundaries and uneven levels between the bars; fine groups of the resolution chart are lost (Fig. 3d); the tank result has flat patches in the textured ground (Fig. 5d).
- The problem as posed has a nonconvex constraint set (a sphere around $u_0$), so the scheme is not guaranteed to reach a global minimum (derived; the authors speak of a "good" local minimum).

# Numerical sensitivity

- The flux $\nabla u/|\nabla u|$ is undefined where $\nabla u = 0$, in (2.8a) and in (2.9c); no regularisation or rule for $0/0$ is stated. An implementation needs one (derived).
- Derived: the effective diffusivity is $1/|\nabla u|$, unbounded in flat regions, so an explicit scheme has no data-independent stable step; in grid differences a linearised bound is $\Delta t/h^2$ of order $|\Delta u|/(4h)$, which depends on the grey scale. With $\varepsilon^2$ added under the roots the bound is $\Delta t/h \le \varepsilon/4$; above it the scheme oscillates at an amplitude set by $\Delta t/h$ (seen in this note's runs).
- The multiplier (2.9c) and the update (2.8a) discretise $|\nabla u|$ differently (without and with minmod), so the constraint is not kept exactly (derived; ratios 1.15-1.20 in the runs above, 1.000 when both use the same divergence).
- (2.6) is derived for the steady state; during the evolution it is not an exact projection unless $\int(u-u_0)^2$ already equals the value in its denominator (derived).

# Applicability

- Use when: the noise is additive white with known standard deviation and the image is largely piecewise smooth with edges that must stay sharp.
- Don't use when: $\sigma$ is unknown; the degradation is not additive noise (not treated); texture has to be kept (observation from Fig. 5d, not a statement of the paper).
- Compared against: Wiener filter (Figs. 3-5); least-squares (2.2a-c) and maximum entropy, in words only; Geman-Reynolds, on the optimisation method only.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Rudin [6], Osher-Rudin shock filters [7] (not registered) | "Drawing on our previous experience with shock related image enhancement [6,7]" (§1) | none (no id) | high | Origin of the TV argument; [7] preserves variation while enhancing. |
| Alvarez-Lions-Morel [8] (not registered) | the equation with $\lambda = 0$ times $\lvert\nabla u\rvert$ "was used in ref. [8] as a model for smoothing and edge detection" (§2) | none (no id) | high | Mean curvature motion. |
| Geman-Reynolds [10] (not registered) | "proposed minimizing various nonlinear functionals of the form ..." with simulated annealing; "We, by contrast, seek a fast PDE solver" (§2) | none (no id) | high | - |
| Rosen [14] (not registered) | "it is merely the gradient-projection method of Rosen" (§2) | none (no id) | high | Optimisation method. |
| Phillips [1 as cited], Twomey (not registered) | first linear least-squares attempts; results "disappointing" (§2) | none (no id) | high | - |
| Wiener filter (no page) | experimental comparison (§3) | none (no id) | high | - |

The paper states no relation to any existing Atlas page.

# Connections

- Builds on: the authors' shock-filter work [6, 7] and contract reports [11, 12]; Rosen's gradient projection [14]; level-set motion of Osher and Sethian [9]; none registered.
- Enables: Atlas-side observation (derived, not from this paper): the TV-L1 and Classic+NL flow pages use ROF denoising as a sub-step.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. (2.3c): the integral's domain is printed "0"; $\Omega$ is meant.
2. Constraint level. (2.2c) has $\int(u-u_0)^2 = \sigma^2$ and (2.7d) with $\|\varphi\|_{L^2} = 1$ satisfies exactly that; (2.3c), (2.6) and (2.9c) use $\int\tfrac12(u-u_0)^2 = \sigma^2$. Only the first agrees with the statement that the standard deviation of the noise is $\sigma$. With (2.3c) the initial data (2.7d) do not satisfy the constraint, against the sentence after (2.7d). See the derived check, which confirms the $\sigma^2$ form.
3. (2.8a), second fraction: the first term under the root is printed $\Delta^y_+u^n_{ij}$ without the square. As printed the radicand can be negative (35 % of the pixels at the first step on the noisy bars).
4. (2.8b): $u_{i0} = u_{iN} = u_{i,N-1}$ makes column 0 equal to column $N-1$, against $\partial u/\partial n = 0$; by analogy with the other direction $u_{i0} = u_{i1}$, $u_{iN} = u_{i,N-1}$ is meant. Also the update is stated for $i,j = 1..N$ while (2.8b) then overwrites the index-$N$ values, and $\Delta_+$ at $N$ needs index $N+1$; the interior is presumably $1..N-1$.
5. (2.9c): the last numerator is printed $(\Delta^y_+u^0_{ij})(\Delta^y_+ k u^n_{ij})$; the "$k$" is spurious.
6. (2.9c) uses $u^0$, the perturbed initial data of (2.7d), where (2.6) has the observed image $u_0$. The effect was small in this note's run (ratio 1.14 against 1.15).
7. Reference numbers are shifted by one: Phillips is cited as [1] and Twomey as [2,3], but the list has Frieden as [1], Phillips [2], Twomey [3,4].
8. Fig. 1 caption labels two panels "(e)" (the second is (f)); the Fig. 2 caption omits "(d)".
9. §3 says Fig. 3c is the authors' result and 3d the Wiener filter, and likewise 4c and 4d; the captions and the pictures have Wiener in (c) and TV in (d).
10. Fig. 5: text gives SNR 4, caption SNR 1.0.
11. "see figs. 1b, 2b and 2c" for the comparison with the human eye: 1b is the plot of the clean signal, so other panels are presumably meant (1d, 1f, 2b, 2d).
12. (p. 261) "Following ref. [9] we note that this equation moves ... divided by the magnitude of the gradient": the preceding sentence mentions both the unmultiplied and the $|\nabla u|$-multiplied equation; the stated velocity $\kappa/|\nabla u|$ belongs to the unmultiplied (2.5a) with $\lambda = 0$ (derived).

# Not stated

- Values of $\sigma$, $\Delta t$, $c$, $N$ per experiment; number of iterations; stopping criterion.
- The perturbation $\varphi$ in (2.7d).
- Treatment of $\nabla u = 0$.
- Value or sign of $\lambda$ at convergence; any convergence, existence or uniqueness result.
- Any error measure on the outputs; running time and hardware ("relatively fast" has no numbers).
- Window or moving-average size of the Wiener filter.
- How to estimate $\sigma$; colour images; blur.

# Atlas update plan

No page describes this method. It is a distinct method with a compact core (2.3, 2.5, 2.6, 2.8, 2.9) that two current pages use as a sub-step. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: rof-total-variation-denoising
Type: algorithm
Category: image-formation (denoising; family to be chosen with the wave)
Primary source: this paper
- Goal: remove additive white noise of known $\sigma$ with sharp edges kept.
- Algorithm: (2.3a)-(2.3c), Euler-Lagrange (2.4), evolution (2.5), $\lambda$ (2.6). State the constraint consistently as the mean of $(u-u_0)^2$ equal to $\sigma^2$, hence $\lambda$ with $1/\sigma^2$ (on a domain of unit area), and say that the paper prints $\tfrac12$ (misprint 2).
- Implementation: (2.8a) with minmod, $\lambda^n$ from the same discrete divergence as the update, with $u_0$ (say that the paper prints (2.9c) with plain forward differences), replicated border; mark the regularisation of $|\nabla u| = 0$ and the step-size choice as implementation choices.
- Remarks: $\lambda$ follows from $\sigma$, not tuned; level-curve motion with velocity $\kappa/|\nabla u|$; nonconvex constraint as posed; no quantitative evaluation in the paper; SNR definition (3.1) if numbers are quoted.
- The penalised form with a fixed weight and the dual solvers are not in this paper and need their own source.
- Relations: none from this paper. From the other side, Zach et al. (TV-L1) name this denoising model as the step for fixed $v$ (Eq. 6): candidate feeds_into tv-l1-optical-flow, not confirmed.
- References: this paper.

## UPDATE: tv-l1-optical-flow
Section: Algorithm, "Total variation step"
- Link "Rudin-Osher-Fatemi denoising problem" to the new page. The page solves a fixed-weight penalised form with Chambolle's iteration, which differs from this paper's constrained time marching; say so on the new page.

## UPDATE: classic-nl-flow
Section: Algorithm (structure-texture step)
- Link the ROF mention to the new page.

# Provenance

- Motivation, historical remarks: §1, pp. 259-260.
- (2.1)-(2.2), $L^1$ and BV discussion, [6]-[9]: §2, p. 260.
- (2.3)-(2.6), Geman-Reynolds, contract reports: §2, pp. 260-261.
- (2.7)-(2.9), boundary conditions, step restriction: §2, p. 262.
- Data range, SNR (3.1): §3, pp. 262, 265. Experiments: §3, pp. 265-268; Figs. 1-5, pp. 262-267.
- References: p. 268.

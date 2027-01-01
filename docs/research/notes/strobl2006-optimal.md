---
paper_id: strobl2006-optimal
title: "Optimal Hand-Eye Calibration"
authors: ["K. H. Strobl", "G. Hirzinger"]
year: 2006
url: https://doi.org/10.1109/iros.2006.282250
created: 2027-01-01
relevant_atlas_pages: [hand-eye-calibration, dornaika-robot-world-handeye, horaud-dornaika-handeye, daniilidis-dual-quaternion-handeye, tsai-lenz-handeye, andreff-sfm-handeye]
---

# Setting

**Problem.** Eye-in-hand calibration: the pose of a camera rigidly mounted on a robot hand with respect to the tool-center-point (TCP) frame, together with the pose of the robot base with respect to the world (object) frame (§I, §II).

**Frames.** $S_B$ robot base, $S_T$ TCP, $S_C$ camera, $S_0$ world/object. ${}_aT^b$ is the pose of frame $b$ with respect to frame $a$, so it maps $b$ coordinates to $a$ coordinates. $R$ and $t$ carry the same indices (§II).

**Inputs.** Per station $i$: ${}_bT^{t_i}$ from forward kinematics (or another pose measurement) and ${}_0T^{c_i}$ from the extrinsic parameters of camera calibration. At least $n = 3$ stations, "at least n = 3 stations – specifically two movements with" non-parallel rotation axes (§II).

**Outputs.** ${}_tT^c$ (equivalently ${}_cT^t$) and ${}_0T^b$ (equivalently ${}_bT^0$).

**Convention warning.** The letters change between parts of the paper.

| Where | $A$ | $B$ | $X$ (and $Z$) |
|---|---|---|---|
| §I, item 1 | robot TCP motion ${}_{t_1}T^{t_2}$ | camera motion ${}_{c_1}T^{c_2}$ | $X = {}_tT^c$ |
| §I, item 2 | camera pose ${}_0T^c$ | TCP pose ${}_bT^t$ | $X = {}_cT^t$, $Z = {}_0T^b$ |
| §II-B, Eq. 3 | camera motion ${}_{c_i}T^{c_j}$ on the left | TCP motion ${}_{t_i}T^{t_j}$ | ${}_cT^t$ |

# Core idea

Weight and define the residual on the quantity that is actually erroneous. The paper takes the robot pose ${}_bT^{t}$ to be much noisier than the camera pose, predicts it from the two unknown transforms through $AX = ZB$, and minimises a sum of squared rotation angles and translation distances between measured and predicted robot poses, each divided by its variance. The two variances are re-estimated from the residuals and the optimisation repeated.

## The two formulations (§II)

Eq. 1-2, the loop camera-TCP-base-world:

$$
{}_0T^c\,{}_cT^t = {}_0T^b\,{}_bT^t,
\qquad
\begin{aligned}
{}_0R^c\,{}_cR^t &= {}_0R^b\,{}_bR^t\\
{}_0R^c\,{}_ct^t + {}_0t^c &= {}_0R^b\,{}_bt^t + {}_0t^b
\end{aligned}
$$

Eq. 3-4, from Eq. 1 at stations $i$ and $j$, which removes ${}_0T^b$:

$$
{}_{c_i}T^{c_j}\,{}_cT^t = {}_cT^t\,{}_{t_i}T^{t_j},
\qquad
\begin{aligned}
{}_{c_i}R^{c_j}\,{}_cR^t &= {}_cR^t\,{}_{t_i}R^{t_j}\\
{}_{c_i}R^{c_j}\,{}_ct^t + {}_{c_i}t^{c_j} &= {}_cR^t\,{}_{t_i}t^{t_j} + {}_ct^t
\end{aligned}
$$

Note's inference from Eq. 1: the predicted robot pose at station $i$ is ${}_b\hat T^{t_i} = {}_bT^0\,{}_0T^{c_i}\,{}_cT^t$. A tilde marks a measured quantity and a hat an estimated one.

## Error metric (§III-A, B)

Rotation. The residual rotation ${}_{\Delta t}\tilde R = {}_t\tilde R^b\,{}_b\hat R^t$ is measured by its angle:

$$
\mathcal O_i^{rot} = {}_{\Delta t}\theta_i = \pm\arccos\!\Big(\big(\mathrm{trace}({}_{\Delta t}\tilde R_i) - 1\big)/2\Big) = {}_{\Delta b}\theta_i .
$$

The residual axis is ignored: "for general application, the axes of rotation are considered" "here irrelevant" (§III-A).

Translation. A single Euclidean distance is not frame invariant when there is a rotation error, so two are averaged:

$$
{}_{t_i}\tilde t = {}_b\hat t^{t_i} - {}_b\tilde t^{t_i},
\qquad
{}_{b_i}\tilde t = {}_{t_i}\hat t^{b} - {}_{t_i}\tilde t^{b},
\qquad
\mathcal O_i^{tra} = \big(\|{}_{t_i}\tilde t\| + \|{}_{b_i}\tilde t\|\big)/2 .
$$

The first compares the TCP position in the base frame, the second the base position in the TCP frame. The paper calls this the "equitable balance between these two symmetrical Euclidean" distances, chosen in the absence of further model information.

## Objective (§III-C)

$$
\mathcal O_i = \frac{(\mathcal O_i^{rot})^2}{{}^\star\sigma^2_{rot}} + \frac{(\mathcal O_i^{tra})^2}{{}^\star\sigma^2_{tra}}
$$

$$
\{{}_tT^c, {}_bT^0\}^\star = \arg\min_{{}_tT^c,\,{}_bT^0} \sum_{i=1}^n \Big[(\mathcal O_i^{rot})^2 + \frac{(\mathcal O_i^{tra})^2}{({}^\star\sigma_{tra}/{}^\star\sigma_{rot})^2}\Big].
$$

Only the ratio ${}^\star\sigma_{tra}/{}^\star\sigma_{rot}$ is needed: "this is here the only required parameter for optimal estimation."

## Automatic weighting (§III-D)

At the optimum,

$$
{}^\star\sigma^2_{rot} = \sum_{i=1}^n ({}^\star\mathcal O_i^{rot})^2/n, \qquad {}^\star\sigma^2_{tra} = \sum_{i=1}^n ({}^\star\mathcal O_i^{tra})^2/n .
$$

When these are unknown:

1. Optimise with an arbitrary prior weighting, for example one-to-one.
2. Compute $\sigma^2_{rot} = \sum_i(\mathcal O_i^{rot})^2/n$ and $\sigma^2_{tra} = \sum_i(\mathcal O_i^{tra})^2/n$ from the residuals.
3. Re-optimise with these weights and repeat, "so that after about 3 iterations the results become" optimal. The paper says experiments and simulations suggest that the process converges in general; no proof is given. Fig. 2 shows the ratio approaching about 3.05 from initial ratios between $10^{-2}$ and $10^2$ (read from the plot; data and unit of the ratio not stated).

Note's check: the objective was implemented with the rotation-vector logarithm and Levenberg-Marquardt. On exact data it recovers both transforms. On noisy data the ratio settled in 2-3 iterations from initial values between 0.01 and 100 mm/°.

## What the paper does not specify

- The optimiser: "Numerical optimization procedures are to be applied to find" the solutions (§III-C). No algorithm, parameterisation of the two transforms, initial value or stopping rule is given.
- The objective of the $AX = XB$ variant ("se") as a formula, and which station pairs form its motions. Figs. 5-7 only label its residuals, as errors in ${}_{t_i}T^{\Delta t_j}$ and ${}_{b_i}T^{\Delta b_j}$.
- Any outlier handling.
- A weighting of the camera pose error; it is neglected.

# Claimed contributions

- C1: "to optimally reduce actual system" errors (§III, purpose i).
- C2: "to allow for a natural weighting of the rotational and" translational components (§III, purpose ii).
- C3: the "algorithm to be able to" "autonomously adjust the latter." (§III, purpose iii).
- C4: the metric works with both $AX = XB$ and $AX = ZB$, and allows choosing the formulation according to the system's error characteristics (Abstract, §VI).
- C5: a "novel weighting policy in order to boost performance: it aims" at bringing the two error types to the same order of magnitude in the method of Horaud and Dornaika (§IV). No formula is given.
- C6: a comparison of the two families of methods in simulation and experiment (§I).

# Assumptions

1. (hard for the optimality claim) Errors of the robot pose ${}_bT^t$ are much larger than those of the camera pose ${}_0T^c$, "therefore the latter shall" "not be considered [2]" (§II-C).
2. Errors are zero-mean Gaussian in this metric, independent between rotation and translation (independence: §III-C). The paper reports the Gaussian form from pose-accuracy experiments with a FaroArm Gold and an ARTtrack2 system (§II-C, footnote 5). Footnote 4 says the squared translation metric shows a $\chi^2$ distribution.
3. Residual rotation axes are "to a great extent" randomly distributed, so only the angle is used (§III-A).
4. The robot pose errors are independent from station to station for $AX = ZB$. When the motions rather than the poses carry independent errors (drift), $AX = XB$ is the better formulation (§IV, noise model #2).
5. (hard) Two movements with non-parallel rotation axes, at least three stations (§II).
6. The camera is calibrated and ${}_0T^c$ comes from its extrinsic parameters (§II).

# Failure regime

- **Wrong formulation for the error type.** In simulation $AX = ZB$ methods are better under noise model #1 and $AX = XB$ methods are better for ${}_tT^c$ under noise model #2 (§IV, Figs. 3-4). For ${}_0T^b$ under noise model #2 the paper says neither family is optimal.
- **Poor weighting.** The paper says proper weighting is crucial, and that nl would perform worse with one-to-one weighting (§IV-A, Figs. 3-4).
- **Noisy camera poses.** Not covered by the model (assumption 1). For visual pose-from-motion, where camera motions may be the noisier data, the paper proposes the $AX = XB$ form and leaves the research for the future (§II-C).
- **Dependence on frame placement.** The term ${}_{b_i}\tilde t$ contains the rotation error multiplied by the distance between base and TCP, so the translation residual and its $\sigma$ depend on where the base and TCP origins are (note's inference; for a rotation error of 0.15° at 0.5 m this is up to about 1.3 mm).
- Two-stage methods: the paper calls them "uncomplex, fast, but error-prone formulations, since rotation" "estimation errors propagate to the translational part." (§I).

# Numerical sensitivity

- Fixed-unit weights depend on the units and the scale of the problem; the ratio ${}^\star\sigma_{tra}/{}^\star\sigma_{rot}$ carries them. The paper stresses that variable scaling and preconditioning are crucial for convergence in the other methods (§III).
- The $\arccos$ form of the angle loses precision near zero angle, and both $\arccos$ and the norms are not differentiable at a zero residual, which matters for a Gauss-Newton or Levenberg-Marquardt implementation (note's inference). The rotation-vector logarithm has the same norm and a smooth derivative.
- $\mathcal O_i^{tra}$ is the mean of two norms, squared afterwards; it is not the sum of the two squared norms (note's inference from the formula).
- The paper's ML statements (zero bias, lowest variance) rest on the Gaussian assumption; maximum probability also needs a flat prior (§II-C). Footnote 11 adds that optimal estimation is unbiased only with numerous data.

# Experiments

## Method labels (§IV)

| Label | Formulation | Method |
|---|---|---|
| SE | $AX = ZB$ | proposed |
| se | $AX = XB$ | proposed |
| li | $AX = XB$ | linear least squares in rotation (no citation given for it) |
| nl | $AX = XB$ | non-linear minimisation of Horaud and Dornaika [11] |
| dq | $AX = XB$ | dual quaternions, Daniilidis [13] |
| LI | $AX = ZB$ | linear least squares in rotation (no citation given for it) |
| FN | $AX = ZB$ | Frobenius-norm minimisation of Dornaika and Horaud [18] |

## Reference objectives as the paper restates them (§III)

Horaud-Dornaika ($AX = XB$, unknown $(q, t)$ for ${}_cT^t$), with $\lambda_1 = \lambda_2 = 1$, $\lambda = 2\cdot10^6$, and $v_i$, $v'_i$ the rotation axes of ${}_{t_i}R^{t_{i+1}}$ and ${}_{c_i}R^{c_{i+1}}$:

$$
\min_{q,t}\; f(q,t) + \lambda(1 - q*\bar q)^2, \quad f = \lambda_1\sum_{i=1}^{n-1}\|v'_i - q*v_i*\bar q\|^2 + \lambda_2\sum_{i=1}^{n-1}\|q*{}_{t_i}t^{t_{i+1}}*\bar q - ({}_{c_i}R^{c_{i+1}} - I)t - {}_{c_i}t^{c_{i+1}}\|^2 .
$$

Dornaika-Horaud ($AX = ZB$), with $\lambda_1 = \lambda_2 = 1$, $\lambda_3 = \lambda_4 = 10^6$:

$$
\min\; f + \lambda_3\|{}_tR^c\,{}_cR^t - I\|^2 + \lambda_4\|{}_0R^b\,{}_bR^0 - I\|^2, \quad f = \lambda_1\sum_{i=1}^n\|{}_0R^c{}_cR^t - {}_0R^b{}_bR^t\|^2 + \lambda_2\sum_{i=1}^n\|{}_0R^c{}_ct^t + {}_0t^c - {}_0R^b{}_bt^t - {}_0t^b\|^2 .
$$

Here ${}_tR^c$ has to be read as the transpose of the free matrix ${}_cR^t$; read as its exact inverse the penalty would vanish identically (note's reading).

## Simulation (§IV)

- 18 stations: 9 camera positions at each height 25 cm and 45 cm above $S_0$, with $x, y \in \{-30, 0, 30\}$ cm, all looking at $S_0$.
- 100 Monte-Carlo repetitions; random ${}_tT^c$ and ${}_bT^0$ with $\|{}_tt^c\| = \|{}_bt^0\| = 30$ cm. The methods nl, FN, SE, se are repeated with 21 weighting factors.
- Noise model #1 (independent pose errors): rotation errors ${}_{\Delta t}\tilde R$ and ${}_{\Delta b}\tilde R$ with Gaussian angle, $\sigma_\theta = 0.15°$, and random axes; translation residual distances ${}_t\tilde t$, ${}_b\tilde t$ Gaussian with $\sigma_t = 0.35$ mm and random directions. Footnote 7: this does not completely match the metric of §III, since rotation errors appear in both $S_T$ and $S_B$. The paper does not say how the two sides are combined into one perturbed pose. In a note's check, $\tilde T = \Delta T_b\,T\,\Delta T_t$, each factor with a rotation of $\sigma = 0.15°$ and an offset of $0.35$ mm, gave residual levels near those of Fig. 5 (0.20°; translation about 1.3 mm against about 1.5 mm plotted) and a median converged ratio of about 6 mm/° (200 runs). The errors of ${}_tT^c$ came out larger than those of Fig. 3 (0.039° and 0.34 mm per axis, 0.068° and 0.58 mm as vector norms, against 0.028° and 0.22 mm). The paper does not state the distribution of the random transforms, the camera roll, or how the three components of an error are combined into one $\sigma$, so the simulation cannot be repeated exactly from the text.
- Noise model #2 (independent motion errors): ${}_{t_i}\tilde R^{\Delta t_j} = {}_{t_j}\tilde R^{t_i}\,{}_{t_i}\hat R^{t_j}$ and ${}_{t_i}\tilde t^{\Delta t_j} = {}_{t_i}\hat t^{t_j} - {}_{t_i}\tilde t^{t_j}$.
- Bias is at least 10 times smaller than the error standard deviation. Runs at other noise levels are not reported; the paper states that superiority "does not critically depend on the noise level."

Standard deviations of the errors of ${}_tT^c$, approximate, read from Figs. 3 and 4 (SE, se and nl at the marked optimal weighting; FN, which has no marker, near its lowest value):

| Method | #1 $\sigma_{tra}$ (mm) | #1 $\sigma_{rot}$ (°) | #2 $\sigma_{tra}$ (mm) | #2 $\sigma_{rot}$ (°) |
|---|---|---|---|---|
| SE | 0.22 | 0.028 | 0.45 | 0.056 |
| FN | 0.24 | 0.028 | 0.42 | 0.051 |
| LI | 0.24 | 0.030 | 0.43 | 0.052 |
| se | 0.32 | 0.033 | 0.09 | 0.029 |
| nl | 0.32 | 0.036 | 0.09 | 0.027 |
| li | 0.33 | 0.035 | 0.12 | 0.021 |
| dq | 0.36 | 0.035 | 0.14 | 0.021 |

The paper states that "both approaches the methods developed here (SE and se) show" highest precision. Fig. 4 shows an exception: under noise model #2, li, dq and nl have a smaller rotation error for ${}_tT^c$ than se at the marked weightings.

Figs. 5-6 show the residual metrics of the same runs; the annotated differences between se and SE are 20% and 2% (noise #1) and 10% and 50% (noise #2).

"dq": the paper finds that it does "not work any better than the linear estimation methods do." in these simulations, and suggests it for X-from-motion (§IV-A).

## Real data (§V)

- ${}_bT^t$ is read from an ARTtrack2 tracking system; ${}_0T^c$ comes from a stereo camera calibration derived from Zhang's method. Calibration with 10 stations.
- Fig. 7 resembles Fig. 5 (noise model #1); annotated differences between se and SE are 75% and 5%.
- Table I: second moments of the §III metrics on 27 verification stations (the units show that they are root values).

| Calibration from | | SE | FN | LI | se | nl | dq | li |
|---|---|---|---|---|---|---|---|---|
| 10 stations | $\sigma_\theta$ (°) | 0.210 | 0.213 | 0.213 | 0.227 | 0.239 | 0.516 | 0.270 |
| 10 stations | $\sigma_t$ (mm) | 1.343 | 1.388 | 1.386 | 2.401 | 2.597 | 3.735 | 1.969 |
| 37 stations | $\sigma_\theta$ (°) | 0.199 | 0.200 | 0.200 | 0.215 | 0.216 | 0.341 | 0.241 |
| 37 stations | $\sigma_t$ (mm) | 1.171 | 1.217 | 1.216 | 1.463 | 1.390 | 2.424 | 1.549 |

SE has the lowest value in every row. The tabulated quantity is the robot-pose residual that SE itself minimises (note's observation). The paper does not say whether the 37 stations include the 27 used for verification; 10 + 27 = 37 suggests that they do (note's inference), in which case the lower two rows are not a held-out test. No ground truth exists for the real data.

## Suspected misprints and inconsistencies

1. §IV prints $pdf(\beta) \propto \arcsin(\beta/90)$ for $\beta \in [-90°, 90°)$. This is negative for $\beta < 0$, so it is not a density. Uniformly distributed axes in azimuth $\alpha$ and elevation $\beta$ would need $pdf(\beta) \propto \cos\beta$.
2. §IV gives Gaussian residual distances ${}_t\tilde t$, ${}_b\tilde t$ with $\sigma_t = 0.35$ mm, while the translation deviations of the fitted residuals in Fig. 5 are about 1.5 mm (read from the plot). The two agree only if 0.35 mm is an injected offset and the rest comes from rotation errors acting over the base-to-TCP distance, which the text does not state (note's inference).
3. §I says that Park and Martin 1994 "perform nonlinear optimization in the same way, but" "again in the detached formulation." The paper `park1994-axxb` gives a closed-form solution, not a non-linear optimisation (see that note).

# Applicability

- Use when: the robot (or tracker) pose is the dominant error, errors are independent between stations, both ${}_tT^c$ and ${}_0T^b$ may be estimated, and an iterative refinement is acceptable.
- Don't use when: the camera poses are the noisier data, or the pose errors accumulate between stations (the paper points to $AX = XB$ for both, and for the first leaves it as future work).
- Compared against: Horaud-Dornaika non-linear, Dornaika-Horaud non-linear, Daniilidis dual quaternions, and two linear rotation-first solvers.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| dornaika-robot-world-handeye | "parts by one-to-one minimizing of Frobenius norms and two" penalty functions (§I); run as FN (§IV) | compared_with | medium | Same formulation $AX = ZB$, different cost and weighting. Proposal only. |
| horaud-dornaika-handeye | "This method considerably improved the" "accuracy relative to earlier work." (§III); run as nl with a new weighting (§IV) | compared_with | low | Different formulation ($AX = XB$, no $Z$). |
| daniilidis-dual-quaternion-handeye | Introduces dual quaternions and a joint linear solution (§I); no weighting criterion (§III); run as dq | compared_with | low | A linear one-step solver against an iterative ML fit. |
| tsai-lenz-handeye | "and Tsai and Lenz 1989 [2] (similar to [1] with closed-" form solution (§I) | none | medium | Not run in the experiments; li is not attributed to it. |
| andreff-sfm-handeye | "do the job properly, employing this particular formulation for" X-from-motion (§I) | none | medium | Not run. |
| park1994-axxb | "perform nonlinear optimization in the same way, but" (§I) | none | medium | See the inconsistency above. |
| shiu1989-calibration | "articles are Shiu and Ahmad 1989 [1] (least squares fitting" of rotation, then translation (§I) | none | high | No Atlas page. |

# Connections

- Builds on: `dornaika1998-robot-world` and Wang 1992 (not registered) for the $AX = ZB$ formulation; `shiu1989-calibration` and `tsai1989-handeye` for $AX = XB$; `zhang2000-flexible` for camera poses; the maximum-likelihood principle (MacKay 2003).
- Compares with: `horaud1995-hand-eye`, `dornaika1998-robot-world`, `daniilidis1999-hand-eye`.
- Implementation named by the paper: "The work in Ref. [23] implements this algorithm." (the DLR CalLab software).
- Refutes / supersedes: none stated formally; the paper claims better accuracy than the methods it runs.

# Atlas update plan

## NEW: strobl-hirzinger-handeye
Type: algorithm
Category: calibration (task `hand-eye-calibration`)
Primary source: this paper

Goal
- Joint non-linear estimate of hand-eye and robot-world transforms with the residual on the robot pose and data-driven weights.

Algorithm
- Eq. 1, the predicted pose (labelled as derived), the two residuals, the objective and the re-weighting loop.
- State once which $A$, $B$, $X$ the page uses; the paper changes them.

Implementation
- The paper names no optimiser or initial value; say that the choice of Levenberg-Marquardt and of a closed-form start is the page's own.

Remarks
- The camera pose error is neglected by assumption.
- The choice between $AX = ZB$ and $AX = XB$ follows the error type (noise models #1 and #2).
- The translation term depends on the placement of base and TCP origins (note's inference).
- Figures are the authors' own; give conditions with every number, and do not repeat the claim of highest precision without the noise model #2 exception.

References
- This paper; Dornaika-Horaud 1998 and Horaud-Dornaika 1995 as the comparators.

Relations (proposals, not confirmed):
- `compared_with` → `dornaika-robot-world-handeye`, medium. The older page would host a comparison section.
- `compared_with` → `horaud-dornaika-handeye`, low.

Also: add the page to the `hand-eye` family in `content/families.yaml`.

## UPDATE: hand-eye-calibration
Section: Decision table; What the experiments support; Numerical Concerns
- Add a row: $X$ and $Z$ from $AX = ZB$ (or $X$ from $AX = XB$); $n \ge 3$ stations; iterative weighted fit of rotation angle and translation distances.
- Add the paper's rule for choosing the formulation by error type, as a simulation result.
- Add re-estimation of the rotation and translation weights from residuals as an answer to the unit dependence of joint estimates.

## UPDATE: dornaika-robot-world-handeye
Section: Remarks
- One bullet pointing to the new page as a later cost for the same unknowns, with weights estimated from the data. Only if the relation is confirmed.

# Provenance

- Abstract, introduction, prior work: §I, pp. 4647-4648.
- Frames, inputs, minimum stations, Eq. 1-2: §II and §II-A, p. 4648. Eq. 3-4: §II-B, p. 4648.
- ML argument, error sources, footnote 4: §II-C, p. 4649.
- Restated objectives of Horaud-Dornaika, Dornaika-Horaud, Daniilidis, the three purposes: §III, p. 4649.
- Metrics, objective, automatic weighting, Fig. 2, method labels, footnotes 5-6: §III-A to §IV, p. 4650.
- Simulation setup, noise models, Figs. 3-4, footnote 7: §IV and §IV-A, p. 4651.
- Figs. 5-7, real experiment: §IV-B, §V, §V-A, p. 4652.
- Table I, verification, footnote 11, conclusions: §V-B, §VI, p. 4653.
- Equations and numbers were read from the page images.

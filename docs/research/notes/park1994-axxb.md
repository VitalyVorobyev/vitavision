---
paper_id: park1994-axxb
title: "Robot sensor calibration: solving AX=XB on the Euclidean group"
authors: ["F. C. Park", "B. Martin"]
year: 1994
url: https://doi.org/10.1109/70.326576
created: 2027-01-01
relevant_atlas_pages: [hand-eye-calibration, tsai-lenz-handeye, horaud-dornaika-handeye, daniilidis-dual-quaternion-handeye]
---

# Setting

**Problem.** Find the constant rigid transform $X$ of a wrist-mounted sensor from movements of the robot arm, through $AX = XB$ on $SE(3)$ (§I).

**Convention (§I).** $A$ is the position and orientation of the wrist frame relative to itself after a movement, $B$ that of the sensor (camera) frame relative to itself after the same movement, and $X$ that of the sensor frame relative to the wrist frame. So $A$ is the hand motion, $B$ the camera motion and $X$ maps sensor coordinates to wrist coordinates (note's reading). This is the order of the Atlas pages `tsai-lenz-handeye` and `daniilidis-dual-quaternion-handeye`, and the opposite of the papers of Horaud-Dornaika, Andreff et al. and Daniilidis.

**Notation (§II).** Every transform is written $\begin{bmatrix}\Theta & b\\ 0 & 1\end{bmatrix}$ with $\Theta \in SO(3)$ and $b \in \mathbb R^3$. $[\omega]$ is the skew-symmetric matrix

$$
[\omega] = \begin{bmatrix} 0 & -\omega_3 & \omega_2 \\ \omega_3 & 0 & -\omega_1 \\ -\omega_2 & \omega_1 & 0 \end{bmatrix}.
$$

Rotation logarithms are vectors whose length is the angle in radians. Translations are in any one unit of length.

**Inputs.** Pairs $(A_i, B_i)$, $i = 1..k$: two for the exact solution, and $k \ge 3$ for the least-squares formula (§III-A, §V).

**Output.** $X = (\Theta_X, b_X)$, in closed form.

# Core idea

Matrix logarithms turn the rotation equation $\Theta_A \Theta_X = \Theta_X \Theta_B$ into the vector equation $\Theta_X \beta = \alpha$, with $[\alpha] = \log\Theta_A$ and $[\beta] = \log\Theta_B$. Finding $\Theta_X$ is then the fitting of an orthogonal matrix to corresponding vectors, which has an explicit solution. The translation follows from a linear system once $\Theta_X$ is known.

## Exponential and logarithm (§II)

Lemma 1, for $[\omega] \in so(3)$:

$$
\exp[\omega] = I + \frac{\sin\|\omega\|}{\|\omega\|}\,[\omega] + \frac{1-\cos\|\omega\|}{\|\omega\|^2}\,[\omega]^2 .
$$

Lemma 2, for $\mathrm{Tr}(\Theta) \ne -1$:

$$
\log\Theta = \frac{\phi}{2\sin\phi}\,(\Theta - \Theta^T), \qquad 1 + 2\cos\phi = \mathrm{Tr}(\Theta), \quad |\phi| < \pi, \quad \|\log\Theta\|^2 = \phi^2 .
$$

For $\mathrm{Tr}(\Theta) = -1$ the logarithm has the two values $\pm\pi[\hat\omega]$, with $\hat\omega$ the unit eigenvector of $\Theta$ for eigenvalue 1.

Lemmas 3 and 4 give the maps on $SE(3)$: $\exp\begin{bmatrix}[\omega] & v\\ 0 & 0\end{bmatrix} = \begin{bmatrix}\exp[\omega] & Av\\ 0 & 1\end{bmatrix}$ and $\log\begin{bmatrix}\Theta & b\\ 0 & 1\end{bmatrix} = \begin{bmatrix}[\omega] & A^{-1}b\\ 0 & 0\end{bmatrix}$, where

$$
A = I + \frac{1-\cos\|\omega\|}{\|\omega\|^2}[\omega] + \frac{\|\omega\|-\sin\|\omega\|}{\|\omega\|^3}[\omega]^2,
\qquad
A^{-1} = I - \tfrac12[\omega] + \frac{2\sin\|\omega\| - \|\omega\|(1+\cos\|\omega\|)}{2\|\omega\|^2\sin\|\omega\|}[\omega]^2 .
$$

(This $A$ is the paper's local symbol, not the hand motion.) The solution of $AX = XB$ itself uses only the $SO(3)$ logarithm; Lemmas 3 and 4 are not used in §III-§IV (note's observation).

## Exact solution (§III)

The equation splits into (Eq. 2, 3)

$$
\Theta_A\Theta_X = \Theta_X\Theta_B, \qquad \Theta_A b_X + b_A = \Theta_X b_B + b_X .
$$

- **Lemma 5.** On $SO(3)$ a solution exists if and only if $\|\log A\| = \|\log B\|$. The proof writes $A = XBX^T$ and uses $\Theta[\omega]\Theta^T = [\Theta\omega]$ to get $\alpha = X\beta$.
- **Theorem 1.** For one pair the solutions form a one-parameter family: with a particular solution $X_p$, $X = X_p e^{[\hat\beta]t}$, $0 \le t \le 2\pi$, where $\hat\beta = \beta/\|\beta\|$. The print continues with a second expression for the same $X$, whose transpose does not agree with $X_p\hat\beta = \hat\alpha$ (see the misprints below).
- **Remark 1.** A particular solution of $\Theta\beta = \alpha$ is the rotation $\Theta_p = e^{[\hat\beta\times\hat\alpha]\theta_p}$ with $\theta_p = \phi/\sin\phi$, $\phi$ the angle from $\hat\beta$ to $\hat\alpha$. It needs $\alpha,\beta$ not parallel; for $\alpha = \beta$ take $I$, and for $\alpha = -\beta$ any $e^{[\omega_p]}$ with $\|\omega_p\| = \pi$, $\omega_p^T\alpha = 0$.
- **Theorem 2.** For two pairs with $\mathrm{Tr} \ne -1$ and $\|\log A_i\| = \|\log B_i\|$, and assuming a solution exists, it is unique if and only if $\log A_1 \times \log A_2 \ne 0$ and $\log B_1 \times \log B_2 \ne 0$. It is (Eq. 4)

$$
\Theta_X = \mathcal A\,\mathcal B^{-1}, \qquad \mathcal A = [\alpha_1,\ \alpha_2,\ \alpha_1\times\alpha_2], \quad \mathcal B = [\beta_1,\ \beta_2,\ \beta_1\times\beta_2].
$$

- **Translation (Eq. 5, 6).** $(\Theta_A - I)\,b_X = \Theta_X b_B - b_A$, stacked over the two pairs:

$$
\begin{bmatrix}\Theta_{A_1} - I\\ \Theta_{A_2} - I\end{bmatrix} b_X = \begin{bmatrix}\Theta_X b_{B_1} - b_{A_1}\\ \Theta_X b_{B_2} - b_{A_2}\end{bmatrix}.
$$

The $6\times3$ matrix has rank 3 because the row space of each $\Theta_{A_i} - I$ is the plane normal to the axis of $\Theta_{A_i}$, and the two axes differ (§III-B).

## Least-squares solution (§IV)

The criterion posed first is $\eta = \sum_i d(A_iX, XB_i)$ over $X \in SE(3)$ (Eq. 7). The paper gives as an example metric $d^2(A,B) = \|\log\Theta_A^T\Theta_B\|^2 + \|b_B - b_A\|^2$ (Eq. 8, with $A,B$ generic elements) and does not use it, because it leads to what §IV calls a difficult nonlinear "least-squares minimization problem." Instead:

1. **Rotation.** Minimise $\eta_1 = \sum_i \|\Theta_X\beta_i - \alpha_i\|^2$. The solution, after Nádas (1978), is

$$
\Theta_X = (M^TM)^{-1/2}M^T, \qquad M = \sum_i \beta_i\alpha_i^T ,
$$

with the symmetric positive-definite square root. With $M^TM = Q\Lambda Q^{-1}$, $(M^TM)^{-1/2} = Q\Lambda^{-1/2}Q^{-1}$ and $\Lambda^{-1/2} = \mathrm{diag}(1/\sqrt{\lambda_1}, 1/\sqrt{\lambda_2}, 1/\sqrt{\lambda_3})$ (§V).

2. **Translation.** With $\Theta_X$ fixed, minimise $\eta_2 = \sum_i \|(\Theta_{A_i} - I)b_X - \Theta_X b_{B_i} + b_{A_i}\|^2$:

$$
b_X = (C^TC)^{-1}C^Td, \qquad C = \begin{bmatrix} I - \Theta_{A_1}\\ \vdots \\ I - \Theta_{A_k}\end{bmatrix}, \quad d = \begin{bmatrix} b_{A_1} - \Theta_X b_{B_1}\\ \vdots\\ b_{A_k} - \Theta_X b_{B_k}\end{bmatrix}.
$$

The paper writes the number of pairs as $k$ in some places and $p$ in others.

# Claimed contributions

- C1: a closed-form exact solution that "can be visualized geometrically" and a closed-form least-squares solution for noisy $A$, $B$, derived with Lie-theoretic methods (Abstract).
- C2: there is a set of canonical "coordinates for the Euclidean group that leads to a particularly simple" characterisation of the solutions (§I).
- C3: conditions for existence and uniqueness stated compactly (Lemma 5, Theorems 1-2, §VI).
- C4: because the rotation is found first, the solutions "generated are independent of the choice of length scale for physical" space; this "would in general not be the case if the optimal" rotation and translation were found simultaneously (§IV).

# Assumptions

1. (hard) $A_i$ and $B_i$ describe the same movement, and one $X$ holds for all of them (§I).
2. (hard) At least two movements with non-parallel rotation axes: "A physical interpretation of the above requirements on the" pairs is that "their axes of rotation not be parallel." (Theorem 2 and after).
3. (hard, least-squares formula) $M$ is nonsingular. The paper says a minimum of three pairs is needed for this; "with only two data pairs the formula for" "the exact solution can be used to obtain a least-squares estimate)" (§V).
4. (as stated) The choice of $\Theta_X$ is unique if $M^TM$ is nonsingular and has no repeated eigenvalues (§IV). Note's inference: nonsingularity alone makes the orthogonal polar factor unique, so the condition on repeated eigenvalues is sufficient but not needed.
5. (hard) Rotation angles below $\pi$, so that the logarithms are single valued (Lemma 2). Remark 2 treats the case where both $A$ and $B$ have trace $-1$ by taking unit eigenvectors; it does not say how to choose their signs.

# Failure regime

- **All rotation axes parallel.** No unique solution (Theorem 2).
- **Coplanar rotation axes.** $M = \sum\beta_i\alpha_i^T$ has rank 2 whenever all $\beta_i$ lie in one plane, however many pairs there are. Then $(M^TM)^{-1/2}$ does not exist, although $\Theta_X$ is still determined (note's inference; three pairs are therefore necessary for the printed formula but not sufficient). An SVD of $M = U\Sigma V^T$ with $\Theta_X = V\,\mathrm{diag}(1,1,\det(VU^T))\,U^T$ handles this case; that form is not in the paper.
- **Reflection under noise.** $(M^TM)^{-1/2}M^T$ is orthogonal with determinant $\mathrm{sign}\det M$. The paper calls it an orthogonal matrix and does not discuss the determinant. With nearly coplanar, noisy data the formula can return a reflection (note's inference). In a check with three pairs whose axes lie in one plane and noise of $\pm\pi/100$ and $\pm5$ as in §V, about half of 1,000 trials did.
- **Noisy data and Eq. 4.** With two noisy pairs, $\mathcal A\mathcal B^{-1}$ is in general not a rotation matrix (note's inference). The paper derives Eq. 4 for data that admit an exact solution, and §V also suggests it for two noisy pairs.
- **Angles near $\pi$.** Noise can make $\alpha_i$ and $\Theta_X\beta_i$ take nearly opposite signs, which corrupts the linear fit (note's inference; the paper does not discuss it).
- The paper reports no real-data experiment, no outlier handling and no comparison with another method.

# Numerical sensitivity

- The $SO(3)$ logarithm of Lemma 2 is 0/0 at $\phi = 0$ and ill-conditioned near $\phi = \pi$ (note's inference).
- The rotation fit scales each axis by its angle, since $\|\beta_i\| = \phi_i$, so the weight in the squared cost is $\phi_i^2$; small rotations contribute little to $\Theta_X$, and also little to $b_X$ through $I - \Theta_{A_i}$ (note's inference).
- Forming $M^TM$ squares the condition number of $M$; an SVD of $M$ avoids this (note's inference).
- The rotation estimate does not depend on the unit of length (§IV). The translation is a linear least-squares solution, so a change of unit rescales it accordingly.

# Experiments

All are simulations (§V).

**Exact example** (data attributed to an example in Shiu and Ahmad). $A_1$ is a rotation of 3 rad about $z$ with zero translation; $A_2$ a rotation of 1.5 rad about $y$ with translation $(-400, 0, 400)$. Printed logarithms: $\alpha_1 = (0,0,3)$, $\beta_1 = (0, 0.596, 2.9402)$, $\alpha_2 = (0, 1.5, 0)$, $\beta_2 = (0, 1.4701, -0.298)$. Printed solution (Eq. 9), a rotation of about 0.2 rad about $x$:

$$
X = \begin{bmatrix}1.000000 & 0.000000 & 0.000000 & 10\\ 0.000000 & 0.980067 & -0.198669 & 50\\ 0.000000 & 0.198669 & 0.980067 & 100\\ 0 & 0 & 0 & 1\end{bmatrix}.
$$

**Noisy simulation.** True $X$ as in Eq. 9. The translations of $A_i$ range in magnitude up to $400\sqrt3$ and the $\alpha_i$ are uniform over the ball of radius $\pi$. Independent zero-mean uniform noise is added to each component of $\alpha_i$, $\beta_i$ and of $b_{A_i}$, $b_{B_i}$:

| Case | Noise on log components (rad) | Noise on translation components |
|---|---|---|
| small (Fig. 1) | $\pm\pi/100$ | $\pm 5$ |
| large (Fig. 2) | $\pm\pi/20$ | $\pm 10$ |

Each plotted curve is the average of ten independent simulations with 100 measurements each. For one small-noise run with 100 measurements the estimate has translation $(11.0696, 49.5175, 100.2557)$ against the true $(10, 50, 100)$, and rotation rows $(1.0000, -0.0012, 0.0019)$, $(0.0015, 0.9803, -0.1974)$, $(-0.0017, 0.1974, 0.9803)$. The error falls rapidly as $k$ approaches 10 and decreases asymptotically with the number of measurements. The vertical axes reach about 8 (Fig. 1) and 30 (Fig. 2), read from the plots. The paper gives no unit of length.

## Suspected misprints and inconsistencies

1. **Theorem 1 and its proof.** Printed: $X = X_p e^{[\hat\beta]t} = e^{[\hat\alpha]t}X_p^T$. Since $X_p\hat\beta = \hat\alpha$ gives $X_p e^{[\hat\beta]t} = e^{[\hat\alpha]t}X_p$, the last factor should be $X_p$, without the transpose. The same $X_p^T$ appears in later lines of the proof.
2. **Lemma 3** says $[\omega] \in SO(3)$; it should be $so(3)$.
3. **$B_2$ in §V.** The $(1,3)$ entry is printed 0.997612 while the $(3,1)$ entry is $-0.977612$. With the printed $X$ and $A_2$ the entry is 0.977612, and the printed matrix is not orthonormal.
4. **Error measure in §V.** Printed $\eta = \sum_{i=1}^{k}\|\hat X - \hat X_s\|^2$, whose summand does not depend on $i$. Taken literally it is $k$ times the squared error of the $k$-sample estimate; in a note's check with the small noise this stays near 25 from $k = 10$ to $k = 100$, unlike the plotted curves, which fall. The axis labels, hardly legible in the scan, appear to read "error norm: X - Xs", so the norm of the error may be what was plotted (note's inference).
5. **Nádas's formulas (§IV).** The paper states $M = \sum x_iy_i^T$ from uncentred vectors together with $b = \bar y - \Theta\bar x$. With a free translation $b$ the optimal $\Theta$ comes from the centred sum $\sum (x_i - \bar x)(y_i - \bar y)^T$. This does not affect the application, where $\eta_1$ has no translation term and the uncentred sum is correct.

# Applicability

- Use when: a non-iterative solution of $AX = XB$ is wanted from several movements with rotation axes in general directions.
- Don't use when: the rotation axes are parallel (no unique solution), or coplanar if the printed square-root formula is to be used as it stands (note's inference).
- Compared against: nothing experimentally. The paper states that a geometric metric would be preferable mathematically but leads to "difficult nonlinear optimization problems. The proposed engineering" solution is offered instead (§VI).

# Stated relations

The paper says little about other methods. It does not mention Tsai and Lenz, and no method it names has an Atlas page.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| shiu1989-calibration | "Shiu and Ahmad [8] first motivate this equation in the context" of sensor calibration, "of robot sensor calibration, and provide a closed-form solution and" uniqueness conditions (§I) | none | high | No Atlas page. Direct antecedent; §I also credits them with first showing the one-parameter family. |
| chou1991-finding | "Chou and Kamel [3] present a method" "for solving this equation using quaternions. In this paper we present" exact and least-squares solutions (§I) | none | high | No Atlas page. |

# Connections

- Builds on: `shiu1989-calibration` for the problem and its one-parameter family; Nádas (1978), not registered, for the orthogonal least-squares fit; Park, Murray and McCarthy (1993), not registered, for the metric of Eq. 8.
- Cites as other work on the equation: `chou1991-finding`.
- Enables: later hand-eye work cites it, for example `dornaika1998-robot-world` and `strobl2006-optimal`.
- Refutes / supersedes: none stated.

# Atlas update plan

## NEW: park-martin-handeye
Type: algorithm
Category: calibration (task `hand-eye-calibration`)
Primary source: this paper

Goal
- Closed-form $AX = XB$ with $A$ the hand motion, $B$ the camera motion and $X$ camera-to-hand: the order of the Tsai-Lenz page.

Algorithm
- $\alpha_i$, $\beta_i$ from the $SO(3)$ logarithm (Lemma 2); $M = \sum\beta_i\alpha_i^T$; $\Theta_X = (M^TM)^{-1/2}M^T$; $b_X$ by linear least squares.
- Two-pair exact formula (Eq. 4) and the uniqueness condition (Theorem 2).

Implementation
- Compute the polar factor from the SVD of $M$ with a determinant correction, and say that this departs from the printed square-root formula.

Remarks
- Rotation and translation are solved separately, so the rotation does not depend on the unit of length.
- Coplanar axes make $M$ singular; the determinant is not controlled by the printed formula (both note's inferences, to be labelled as such).
- Evidence is simulation only.

References
- This paper; Shiu and Ahmad 1989 as antecedent.

Relations (proposals from the note's reading, not stated by the paper and not confirmed):
- `alternative_formulation_of` → `tsai-lenz-handeye`, medium: both solve rotation then translation, with a different rotation parameterisation and solve.
- `alternative_formulation_of` → `horaud-dornaika-handeye`, low: closed-form quaternion eigenvector against an $SO(3)$ polar factor.
- `alternative_formulation_of` → `daniilidis-dual-quaternion-handeye`, medium: separate against joint solution.
- For a comparison section, the older paper hosts: `tsai-lenz-handeye` against this page, and this page against the 1995 and 1999 methods.

Also: add the page to the `hand-eye` family in `content/families.yaml`.

## UPDATE: hand-eye-calibration
Section: Decision table; Frame conventions; Common solution structure
- Add a row: $X$ from $AX = XB$; $k \ge 3$ movements for the least-squares formula, two for the exact one; rotation by orthogonal fit of logarithms, then linear translation.
- Frame row: $A$ wrist motion, $B$ sensor motion, $X$ sensor frame relative to wrist frame (§I).

# Provenance

- Problem, convention, antecedents: §I, p. 717.
- $SE(3)$ and $so(3)$, Lemma 1: §II, pp. 717-718. Lemmas 2-4: p. 718.
- Eq. 1: Lemma 2, p. 718. Eq. 2-3, Lemma 5: §III, p. 718.
- Theorem 1: pp. 718-719. Remarks 1-2, Theorem 2, Eq. 4: §III-A, p. 719.
- Eq. 5-6: §III-B, p. 719. Eq. 7-8: §IV, p. 719.
- Nádas formulas, $M$, $C$, $d$, unit independence: §IV, p. 720.
- Example matrices, logarithms, Eq. 9: §V, p. 720. Noise model: §V, pp. 720-721.
- Estimated $\hat X$, error measure, Figs. 1-2: §V, p. 721. Conclusions: §VI, p. 721.
- The text layer is an OCR of a journal scan; equations and numbers were read from the page images.

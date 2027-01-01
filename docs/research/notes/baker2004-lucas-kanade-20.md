---
paper_id: baker2004-lucas-kanade-20
title: "Lucas-Kanade 20 Years On: A Unifying Framework"
authors: ["S. Baker", "I. Matthews"]
year: 2004
url: https://www.ri.cmu.edu/pub_files/pub3/baker_simon_2004_1/baker_simon_2004_1.pdf
created: 2027-01-01
relevant_atlas_pages: [lucas-kanade, klt-tracker, svo, optical-flow, homography, image-gradient]
---

Cache edition note: the cached PDF is the authors' preprint, headed "To Appear in the International Journal of Computer Vision", titled "Lucas-Kanade 20 Years On: A Unifying Framework. Part 1: The Quantity Approximated, the Warp Update Rule, and the Gradient Descent Approximation". It was not compared with the journal version. Page numbers below are the printed ones (1-52), equal to the PDF page minus 2. Appendix A is included. Bracketed numbers such as [12] are the paper's own reference numbers.

# Setting

Image alignment: move and deform a template $T(x)$ to minimise its difference from an image $I(x)$, with $x = (x,y)^T$ a column vector of pixel coordinates (§1, §2).

**Warp direction and flow sign.** $W(x;p)$, $p = (p_1,\dots,p_n)^T$, takes a pixel $x$ in the coordinate frame of the template and maps it to a sub-pixel location in the frame of the image $I$. $I(W(x;p))$ is $I$ warped back onto the template frame. For optical flow or patch tracking from $t=1$ to $t=2$, $T$ is a sub-region of the image at $t=1$ and $I$ is the image at $t=2$; for the translation warp $W = (x+p_1,\,y+p_2)^T$, $p$ is the optical flow (§2, Eq. 1).

Affine warp (Eq. 2), six parameters:

$$
W(x;p) = \begin{pmatrix}1+p_1 & p_3 & p_5\\ p_2 & 1+p_4 & p_6\end{pmatrix}\begin{pmatrix}x\\y\\1\end{pmatrix}
$$

Objective (Eq. 3): $\sum_x [I(W(x;p)) - T(x)]^2$, summed over the template pixels. It is non-linear in $p$ even if $W$ is linear in $p$, because pixel values are non-linear in $x$ (§2.1). Partial derivatives with respect to a column vector are laid out as row vectors (§2.2).

# Core idea

Gradient-descent alignment algorithms are classified along two independent choices: what is linearised and how the warp is updated (additive or compositional, forwards or inverse), and how the Hessian is approximated. To first order in $\Delta p$ the four update schemes take the same steps. Linearising on the template and composing with the inverted incremental warp (inverse compositional) makes the Gauss-Newton Hessian independent of $p$, so it is computed once.

# Claimed contributions

- C1: "a unifying framework for image alignment, describing the various algorithms and their extensions in a consistent manner" (§1).
- C2: proof of first-order equivalence of the alternatives, their cost, the sets of warps each applies to, and an empirical comparison (§1, §3).
- C3: comparison of Gauss-Newton, Newton, diagonal Hessian, Levenberg-Marquardt and steepest descent, in speed and empirical performance (§1, §4).
- C4: an examination of which extensions to Lucas-Kanade can be used with the inverse compositional algorithm without significant loss of efficiency (Abstract, §1). The error norm, linear appearance variation, priors and local minima are deferred to later papers of the series.

The inverse compositional algorithm itself is presented as the authors' earlier proposal [2] (CVPR 2001). §3.2.1 records that a restricted version was proposed for homographies in [9] (Dellaert and Collins), that something equivalent "may have been used in [11]" (Gleicher, "It is hard to tell"), and that the change of variables is as in [12] (Hager and Belhumeur), who use the additive approach.

# The four algorithms (§2-3)

Step numbers are the paper's (Figures 1, 3, 4, 5): 1 warp $I$; 2 error image; 3 gradient; 4 Jacobian; 5 steepest descent images; 6 Hessian; 7 steepest descent parameter updates; 8 $\Delta p$; 9 update.

## Forwards additive (Lucas-Kanade), §2

Minimise $\sum_x [I(W(x;p+\Delta p)) - T(x)]^2$ over $\Delta p$ (Eq. 4), then $p \leftarrow p + \Delta p$ (Eq. 5). Linearised (Eq. 6):

$$
\sum_x\Bigl[I(W(x;p)) + \nabla I\,\frac{\partial W}{\partial p}\Delta p - T(x)\Bigr]^2
$$

$$
\Delta p = H^{-1}\sum_x\Bigl[\nabla I\tfrac{\partial W}{\partial p}\Bigr]^{T}\bigl[T(x) - I(W(x;p))\bigr],\qquad
H = \sum_x\Bigl[\nabla I\tfrac{\partial W}{\partial p}\Bigr]^{T}\Bigl[\nabla I\tfrac{\partial W}{\partial p}\Bigr] \qquad (10, 11)
$$

$\nabla I$ is computed in the frame of $I$ and warped back with $W(x;p)$; $\partial W/\partial p$ is evaluated at $(x;p)$. For the affine warp (Eq. 8):

$$
\frac{\partial W}{\partial p} = \begin{pmatrix}x&0&y&0&1&0\\0&x&0&y&0&1\end{pmatrix}
$$

All nine steps repeat every iteration (in general; for translations and affine warps the Jacobian can be constant, §2.2). Iterate until $\|\Delta p\| \le \epsilon$.

## Forwards compositional, §3.1 (used most notably by Shum and Szeliski [16])

Minimise $\sum_x [I(W(W(x;\Delta p);p)) - T(x)]^2$ (Eq. 12), then $W(x;p) \leftarrow W(x;p)\circ W(x;\Delta p) \equiv W(W(x;\Delta p);p)$ (Eqs. 13-14).

Assume $W(x;0) = x$ (the identity is in the set; the warps can be re-parameterised so that $p=0$ gives it). Linearised (Eq. 19):

$$
\sum_x\Bigl[I(W(x;p)) + \nabla I(W)\,\frac{\partial W}{\partial p}\Delta p - T(x)\Bigr]^2
$$

Differences from forwards additive: (1) step 3 takes the gradient of the warped image $I(W(x;p))$, not the warped gradient of $I$; (2) $\partial W/\partial p$ is evaluated at $(x;0)$ and precomputed; (3) the update composes warps. $\Delta p$ and $H$ are Eqs. 10-11 with $\nabla I(W)$.

Affine composition, parameters of $W(x;p)\circ W(x;\Delta p)$ (Eq. 16):

$$
\begin{pmatrix}
p_1+\Delta p_1+p_1\Delta p_1+p_3\Delta p_2\\
p_2+\Delta p_2+p_2\Delta p_1+p_4\Delta p_2\\
p_3+\Delta p_3+p_1\Delta p_3+p_3\Delta p_4\\
p_4+\Delta p_4+p_2\Delta p_3+p_4\Delta p_4\\
p_5+\Delta p_5+p_1\Delta p_5+p_3\Delta p_6\\
p_6+\Delta p_6+p_2\Delta p_5+p_4\Delta p_6
\end{pmatrix}
$$

## Inverse compositional, §3.2

The roles of $I$ and $T$ are switched. Minimise (Eq. 31)

$$
\sum_x [T(W(x;\Delta p)) - I(W(x;p))]^2
$$

then $W(x;p) \leftarrow W(x;p)\circ W(x;\Delta p)^{-1}$ (Eq. 32).

Affine inverse, parameters (Eq. 33):

$$
\frac{1}{(1+p_1)(1+p_4)-p_2p_3}
\begin{pmatrix}
-p_1-p_1p_4+p_2p_3\\ -p_2\\ -p_3\\ -p_4-p_1p_4+p_2p_3\\ -p_5-p_4p_5+p_3p_6\\ -p_6-p_1p_6+p_2p_5
\end{pmatrix}
$$

Affine warps with $(1+p_1)(1+p_4)-p_2p_3 = 0$ map all pixels onto a line and are excluded; the remaining set is closed under composition (§3.2.1).

**Derivation of the constant Hessian (§3.2.2).** First-order Taylor expansion of Eq. 31 in $\Delta p$ (Eq. 34):

$$
\sum_x\Bigl[T(W(x;0)) + \nabla T\,\frac{\partial W}{\partial p}\Delta p - I(W(x;p))\Bigr]^2
$$

With $W(x;0)=x$ the least-squares solution is

$$
\Delta p = H^{-1}\sum_x\Bigl[\nabla T\tfrac{\partial W}{\partial p}\Bigr]^{T}\bigl[I(W(x;p)) - T(x)\bigr],\qquad
H = \sum_x\Bigl[\nabla T\tfrac{\partial W}{\partial p}\Bigr]^{T}\Bigl[\nabla T\tfrac{\partial W}{\partial p}\Bigr] \qquad (35, 36)
$$

$\partial W/\partial p$ is evaluated at $(x;0)$ and $\nabla T$ belongs to the fixed template, so nothing in $H$ depends on $p$. The error image has the opposite sign to the forwards one ($I(W) - T$).

Precompute (Figure 4): step 3 $\nabla T$; 4 $\partial W/\partial p$ at $(x;0)$; 5 steepest descent images $\nabla T\,\partial W/\partial p$; 6 $H$. Iterate: step 1 $I(W(x;p))$; 2 $I(W(x;p)) - T(x)$; 7 $\sum_x[\nabla T\,\partial W/\partial p]^T[I(W(x;p))-T(x)]$; 8 $\Delta p$; 9 compose with the inverse. The paper notes that the inversion of $H$ could be moved to step 6 and $H^{-1}$ pre-multiplied into the steepest descent images; Figure 4 does not show this.

## Inverse additive (Hager-Belhumeur [12]), §3.3

Same goal and additive update as Lucas-Kanade; the roles are switched through the assumption that the current estimate is about right, $I(W(x;p)) \approx T(x)$ (Eq. 42), which gives $\nabla I\,\frac{\partial W}{\partial x} \approx \nabla T$ (Eq. 43). After replacing $\Delta p$ by $-\Delta p$ (Eq. 45):

$$
\sum_x\Bigl[T(x) + \nabla T\Bigl(\tfrac{\partial W}{\partial x}\Bigr)^{-1}\tfrac{\partial W}{\partial p}\Delta p - I(W(x;p))\Bigr]^2,\qquad p \leftarrow p - \Delta p
$$

Efficiency needs the factorisation (Eq. 46) $\bigl(\tfrac{\partial W}{\partial x}\bigr)^{-1}\tfrac{\partial W}{\partial p} = \Gamma(x)\,\Sigma(p)$, with $\Gamma$ of size $2\times k$ depending only on template coordinates and $\Sigma$ of size $k\times n$ only on the parameters. Then, with $H_* = \sum_x[\nabla T\,\Gamma]^T[\nabla T\,\Gamma]$ (Eq. 54) and $\Sigma(p)$ invertible:

$$
\Delta p_* = H_*^{-1}\sum_x[\nabla T\,\Gamma(x)]^T[I(W(x;p)) - T(x)],\qquad p \leftarrow p - \Sigma(p)^{-1}\Delta p_* \qquad (57, 58)
$$

For the affine warp $\Gamma(x) = \partial W/\partial p$ (§3.3.5) and $\Sigma(p)^{-1}$ is block diagonal with three copies of $\begin{pmatrix}1+p_1&p_3\\p_2&1+p_4\end{pmatrix}$ (Eq. 59). Hager and Belhumeur consider a slightly more general case than invertible $\Sigma$ (§3.3.2).

## Equivalence

- **Forwards compositional and additive (§3.1.5).** To first order, the warp updates are $\frac{\partial W}{\partial p}\Delta p$ (Eq. 21) and $\frac{\partial W}{\partial x}\frac{\partial W}{\partial p}\Delta p$ (Eq. 26; second Jacobian at $(x;0)$). The two parameter increments differ in general; the warp updates agree when both sets of columns span the same space, the tangent space of the warp manifold. That holds when every $p+\Delta p$ warp can be written as $W(x;p)$ composed with a small warp, which is always so for invertible warps. So for provable equivalence the set must be a group.
- **Inverse and forwards compositional (§3.2.5).** Write Eq. 12 as an integral over $T$, substitute $y = W(x;\Delta p)$ (Eqs. 37-38), use $|\partial W^{-1}/\partial y| = 1 + O(\Delta p)$ (Eq. 39) and $W(T) = T$ to zeroth order, giving Eq. 40. This assumes that $T(y) - I(W(y;p))$ is $O(\Delta p)$, i.e. the current estimate is approximately correct.
- **Inverse additive.** The change of variables $y = W(x;p+\Delta p)$ does not allow the Jacobian simplification of Eq. 39, so $\partial W^{-1}/\partial y$ has to enter in some form (§3.3). For affine warps the Hager-Belhumeur and inverse compositional updates coincide to first order (§3.3.5, Eqs. 60-61). Equivalence of Hager-Belhumeur to Lucas-Kanade in general is referred to [12].

## Which warps each algorithm allows

| Algorithm | Example | Warps (Table 6, §3) |
|---|---|---|
| Forwards additive | Lucas-Kanade [13] | any warp differentiable in $p$ (§2.3; differentiability in $x$ is not strictly required) |
| Forwards compositional | Shum-Szeliski [16] | a semi-group: contains the identity and is closed under composition (§3.1.3); provable equivalence to Lucas-Kanade needs a group (§3.1.5) |
| Inverse compositional | Baker-Matthews [2] | a group (the increment must be invertible) (§3.2.3) |
| Inverse additive | Hager-Belhumeur [12] | only warps satisfying Eq. 46; [12] shows 2D translations, similarities, affine warps and a few non-linear warps; not homographies (§3.3.3, §3.3.5) |

Homographies and 3D rotations form groups. Piecewise affine warps (Active Appearance Models, Active Blobs) do not; [2] shows an extension of the inverse compositional algorithm to them (§3.2.3).

# Cost (Tables 1-4, 6)

$n$ = number of warp parameters, $N$ = number of template pixels, $k$ = inner dimension of Eq. 46. Numbers after "s" are step numbers.

| Algorithm | Precomputation | Per iteration |
|---|---|---|
| Forwards additive (Table 1) | none | $O(n^2N+n^3)$: s1 $nN$, s2 $N$, s3 $nN$, s4 $nN$, s5 $nN$, s6 $n^2N$, s7 $nN$, s8 $n^3$, s9 $n$ |
| Forwards compositional (Table 2) | $O(nN)$: s4 | $O(n^2N+n^3)$: s1 $nN$, s2 $N$, s3 $N$, s5 $nN$, s6 $n^2N$, s7 $nN$, s8 $n^3$, s9 $n^2$ |
| Inverse compositional (Table 3) | $O(n^2N)$: s3 $N$, s4 $nN$, s5 $nN$, s6 $n^2N$ | $O(nN+n^3)$: s1 $nN$, s2 $N$, s7 $nN$, s8 $n^3$, s9 $n^2$ |
| Inverse additive (Table 4) | $O(k^2N)$: s3 $N$, s4 $kN$, s5 $kN$, s6 $k^2N$ | $O(nN+kN+k^3)$: s1 $nN$, s2 $N$, s7 $kN$, s8 $k^3$, s9 $k^2$ |

With $H^{-1}$ precomputed the inverse compositional iteration is $O(nN+n^2)$ (derived from the remark in §3.2.2; the caption of Table 3 prints this figure). Hager-Belhumeur costs almost the same as inverse compositional when $k=n$ (§3.3.4). Table 6 prints the two inverse complexities swapped, see below.

For typical problems ($n<10$, $N \approx 100\times100$) the stored steepest descent images fit in the processor cache (claim of §3.2.4).

# Gradient descent approximations (§4)

All variants are written for the inverse compositional algorithm; the choice is independent of the update scheme (§5). With $F(x;\Delta p) = T(W(x;\Delta p)) - I(W(x;p))$:

**Gauss-Newton (§4.1).** First-order expansion of $F$: $\Delta p = -H^{-1}\sum_x[\partial F/\partial p]^TF(x;0)$ with $H = \sum_x[\partial F/\partial p]^T[\partial F/\partial p]$ (Eqs. 64-65), identical to Eqs. 35-36. The Hessian is constant and precomputed.

**Newton (§4.2).** Second-order expansion of $G = \tfrac12 F^2$. Gradient and Hessian at $\Delta p = 0$:

$$
\frac{\partial G}{\partial p} = \Bigl[\nabla T\tfrac{\partial W}{\partial p}\Bigr]\bigl[T(x) - I(W(x;p))\bigr] \qquad (77)
$$

$$
\frac{\partial^2 G}{\partial p^2} = \Bigl(\Bigl[\tfrac{\partial W}{\partial p}\Bigr]^{T}\Bigl[\tfrac{\partial^2T}{\partial x^2}\Bigr]\Bigl[\tfrac{\partial W}{\partial p}\Bigr] + \nabla T\Bigl[\tfrac{\partial^2W}{\partial p^2}\Bigr]\Bigr)\bigl[T(x) - I(W(x;p))\bigr] + \Bigl[\nabla T\tfrac{\partial W}{\partial p}\Bigr]^{T}\Bigl[\nabla T\tfrac{\partial W}{\partial p}\Bigr] \qquad (78)
$$

$$
\Delta p = -\Bigl[\sum_x\tfrac{\partial^2G}{\partial p^2}\Bigr]^{-1}\Bigl[\sum_x\tfrac{\partial G}{\partial p}\Bigr]^{T} \qquad (81)
$$

$\nabla T\,[\partial^2W/\partial p^2]$ means $\frac{\partial T}{\partial x}\frac{\partial^2W_x}{\partial p^2} + \frac{\partial T}{\partial y}\frac{\partial^2W_y}{\partial p^2}$ (Eq. 76); it is zero for the affine warp (Eq. 79). Dropping the second-order term gives Gauss-Newton. With it, $H$ depends on $p$ through $I(W(x;p))$ and must be recomputed every iteration.

**Steepest descent (§4.3).** Approximate $[\sum\partial^2G/\partial p^2]^{-1} = cI$: $\Delta p = -c\,[\sum_x\partial G/\partial p]^T$ (Eqs. 84-85). Minimising the quadratic model over $c$ gives

$$
c = \frac{g\,g^{T}}{g\,\mathcal H\,g^{T}},\qquad g = \sum_x\frac{\partial G}{\partial p},\quad \mathcal H = \sum_x\frac{\partial^2G}{\partial p^2} \qquad (87)
$$

($g$, $\mathcal H$ are shorthand of this note.) The paper uses the Gauss-Newton Hessian in Eq. 87 ("GN steepest descent", Figure 12); an adaptive choice of $c$ is mentioned as an alternative.

**Diagonal Hessian (§4.4).** Keep only the diagonal of the Gauss-Newton or Newton Hessian and invert element-wise: $\Delta p = -\mathrm{Diag}[\sum\partial^2G/\partial p^2]^{-1}\cdot[\sum\partial G/\partial p]^T$ (Eq. 91).

**Levenberg-Marquardt (§4.5), Gauss-Newton form.**

$$
H_{LM} = H_{GN} + \delta\sum_x \mathrm{diag}\Bigl[\bigl(\nabla T\tfrac{\partial W}{\partial p_1}\bigr)^2,\dots,\bigl(\nabla T\tfrac{\partial W}{\partial p_n}\bigr)^2\Bigr],\qquad
\Delta p = -H_{LM}^{-1}\sum_x\Bigl[\nabla T\tfrac{\partial W}{\partial p}\Bigr]^{T}\bigl[T(x) - I(W(x;p))\bigr] \qquad (92, 93)
$$

(the transpose is added here; Eq. 93 prints none). $\delta>0$ starts at a small value, "say" $0.01$. After a provisional update the error is evaluated: if it decreased, $\delta \to \delta/10$; if it increased, the update is undone and $\delta \to 10\delta$. Small $\delta$ approximates Gauss-Newton; large $\delta$ approximates the diagonal form with step size $1/\delta$. Figure 14 adds step 0 (initialise $\delta$) and step 10 (test and undo).

**Cost (Tables 7-10 and 12), inverse compositional.**

| Variant | Precomputation | Per iteration (inverse comp.) | Per iteration (forwards comp., Table 12) |
|---|---|---|---|
| Gauss-Newton | $O(n^2N)$ | $O(nN+n^3)$ | $O(n^2N+n^3)$ |
| Newton | $O(n^2N)$ | $O(n^2N+n^3)$ | $O(n^2N+n^3)$ |
| GN steepest descent | $O(n^2N)$ | $O(nN+n^2)$ | $O(nN+n^2)$ |
| Diagonal (GN, Newton) | $O(nN)$ (Table 9 for the Newton diagonal; §4.4 for any diagonal) | $O(nN+n^2)$ | $O(nN+n^2)$ |
| Levenberg-Marquardt | $O(n^2N)$ | $O(nN+n^3)$ | $O(n^2N+n^3)$ |

The diagonal of the Gauss-Newton Hessian does not depend on $p$ and is precomputed (step 6 is a precomputation step of 4.48 ms in Table 11); the diagonal of the Newton Hessian depends on the error image and is recomputed in every iteration (Figure 13, step 6; 8.20 ms in Table 11).

Details of the forwards versions are omitted for lack of space (§4.7).

Table 12 summary: Gauss-Newton and Levenberg-Marquardt "Fast" rate and "High" frequency of convergence; Newton "Medium"/"Medium"; steepest descent and both diagonal forms "Slow"/"Low".

**Other approaches named (§4.8).** Shum and Szeliski [16]: estimate the forwards compositional Gauss-Newton Hessian from patch centres, assuming the summand constant per patch. Dellaert and Collins [9]: Hessian and steepest descent images on a subset of the template. Without gradient descent: a constant linear relation between error image and update, fitted by linear regression [8] or by difference decomposition [11, 15, 6].

# Experiments

## Set-up (§3.4.1)

- Template: $100\times100$ pixels, selected by hand in the centre of the face in the image of Figure 2.
- Perturbation: canonical points in the template, for affine warps $(0,0)$ "bottom left", $(99,0)$ "bottom right", $(49,99)$ "center top"; for homographies the four corners $(0,0)$, $(99,0)$, $(0,99)$, $(99,99)$. Each is displaced by additive white Gaussian noise "of a certain variance"; the warp is fitted to the perturbed points; $I$ is warped with it; the algorithms start from the identity.
- Error measure: RMS over the canonical points of the distance between their current and correct locations (pixels). Chosen because the six affine parameters have different units. This is a point-location error, not a flow angular error or an end-point error over a benchmark.
- Implementation: Matlab, image warping in C; timings on a "933MHz Pentium-IV" (§3.4.6).
- No multi-scale pyramid in any experiment; its effect is left to a future paper (§3.4.3). Faster convergence can be had with a Gaussian pyramid [4] (§3.4.2, statement without experiment).

## Equivalence of the four algorithms (§3.4.2-3.4.4)

- Rate (Figure 7): average over 5000 random inputs, keeping only samples on which all algorithms converged; "diverged" means final RMS error larger than the input error. Three noise variances (values not given). All converge at almost the same rate, in 5 to 15 iterations depending on the initial error.
- Frequency (Figure 8): 5000 inputs; converged = RMS error below $1.0$ pixel after 15 iterations; "Point Sigma" from 1 to 10. Nearly always converges for perturbations below about 4.0 pixels, then falls quickly; 38-40% at sigma 10 (affine, four algorithms; measured on the vector curves of the figure).
- Other images (Figure 9, affine): "Simon" (face of the first author), "Knee" (x-ray), "Car". The four algorithms agree on each; performance depends strongly on the image, far worse on "Car" (at sigma 10 about 46%, 66% and 11% respectively, measured on the vector curves).
- Homographies: three algorithms (no inverse additive), similar behaviour.

## Intensity noise (§3.4.5, Figure 10, affine)

Additive white Gaussian noise, standard deviation 8.0 grey levels, added to $T$, to the warped input $I$, or to both.

| Noise on | Better (authors) | Converged at sigma 10, forwards / inverse (measured on the vector curves) |
|---|---|---|
| $T$ only | forwards | about 38% / 27% |
| $I$ only | inverse | about 31% / 40% |
| both | forwards, marginally | about 30% / 27% |

Noise breaks the equivalence, because the assumption $T(y) - I(W(y;p)) = O(\Delta p)$ no longer holds, and because forwards algorithms differentiate $I$ while inverse ones differentiate $T$. With equal noise on both, the authors explain the small forwards advantage by the inverse algorithms being only first-order approximations to the forwards ones. The authors add that a template averaged from many images (as in face modelling [2]) is less noisy than the input, and then inverse algorithms are more robust.

## Timing of the four algorithms (Table 5, ms; affine, $100\times100$)

| | Precomputation total | Per iteration total |
|---|---|---|
| Forwards additive | 0.0 | 127 |
| Forwards compositional | 17.4 | 81.7 |
| Inverse additive | 89.9 | 9.43 |
| Inverse compositional | 90.0 | 9.21 |

Per-iteration detail: forwards additive step 3 (warping gradients) 36.1, step 4 17.4, step 5 27.7, step 6 37.2; forwards compositional step 3 8.17, step 5 27.6, step 6 37.0; inverse compositional step 1 1.79, step 2 0.687, step 7 6.22, step 8 0.106, step 9 0.409.

## Hessian approximations (§4.6, affine; homography results similar, not shown)

- Frequency (Figure 15; 5000 samples; failure = RMS above 1.0 pixel after 15 iterations; without noise and with sigma 8.0 noise on both images). Gauss-Newton and Levenberg-Marquardt are best; LM is no better than GN even for large displacements. Newton is significantly worse. Measured on the vector curves at sigma 10: GN about 40%, LM 38%, Newton 16% without noise; 27%, 26%, 7% with noise.
- Rate (Figure 16; GN, Newton, LM only, three noise variances of unstated value): GN and LM converge fastest, Newton significantly slower even without noise. The other three converge very slowly and sometimes oscillate.
- Authors' explanation for Newton: "It appears that" noise in the second derivatives of the template outweighs the better Hessian. They conclude that the full Newton Hessian "should not be used" (§4.6.1).
- Step size (§4.6.3, Figure 17): steepest descent beats the Gauss-Newton diagonal form in Figure 15(a) because it estimates a step size (Eq. 87); the diagonal forms often take too large a step. Adding the same step-size estimate (GN Hessian) to the diagonal forms improves them "dramatically".
- Not discussed in the paper: in Figure 15 the GN diagonal form converges on only 0.3-4.3% of samples without noise, and far more often with noise (about 83% at sigma 2, measured on the vector curves), where it is above steepest descent.
- Parameterisation (§4.6.4, Figure 18): with affine warps parameterised by the destinations of the three canonical points, steepest descent and the diagonal form become far better, though still a little worse than GN; GN is much less sensitive to the parameterisation.

## Timing of the six variants (Table 11, ms)

| Variant | Precomputation total | Per iteration total |
|---|---|---|
| Gauss-Newton | 90.0 | 9.21 |
| Newton | 250 | 48.5 |
| Steepest descent | 89.5 | 9.22 |
| Diagonal GN | 57.4 | 9.23 |
| Diagonal Newton | 120 | 17.8 |
| Levenberg-Marquardt | 96.2 | 9.26 |

# Authors' recommendations (§3.5, §4.7, §5)

- Efficiency not a concern: either forwards algorithm; the compositional one has a constant, simpler Jacobian.
- Efficiency important: inverse compositional; "there is no reason to use the inverse additive algorithm".
- More noise in the template: a forwards algorithm. More noise in the input image: an inverse one.
- Efficient choices: inverse compositional Gauss-Newton or Levenberg-Marquardt. Forwards diagonal and steepest descent are efficient too but converge poorly, so when efficiency is needed "it is probably better to use the inverse compositional algorithm even if the template is noisy" (§5).

Matlab code, test images and scripts are announced at http://www.cs.cmu.edu/~iainm/lk20 (§6).

# Homography (Appendix A)

Eight parameters (Eq. 94):

$$
W(x;p) = \frac{1}{1+p_7x+p_8y}\begin{pmatrix}(1+p_1)x+p_3y+p_5\\p_2x+(1+p_4)y+p_6\end{pmatrix}
$$

Jacobian (Eq. 95), with $u$, $v$ the two components of $W(x;p)$ (shorthand of this note):

$$
\frac{\partial W}{\partial p} = \frac{1}{1+p_7x+p_8y}\begin{pmatrix}x&0&y&0&1&0&-xu&-yu\\0&x&0&y&0&1&-xv&-yv\end{pmatrix}
$$

Composition $W(x;p)\circ W(x;\Delta p)$ (Eq. 96): $\dfrac{1}{1+p_7\Delta p_5+p_8\Delta p_6}$ times

$$
\begin{pmatrix}
p_1+\Delta p_1+p_1\Delta p_1+p_3\Delta p_2+p_5\Delta p_7-p_7\Delta p_5-p_8\Delta p_6\\
p_2+\Delta p_2+p_2\Delta p_1+p_4\Delta p_2+p_6\Delta p_7\\
p_3+\Delta p_3+p_1\Delta p_3+p_3\Delta p_4+p_5\Delta p_8\\
p_4+\Delta p_4+p_2\Delta p_3+p_4\Delta p_4+p_6\Delta p_8-p_7\Delta p_5-p_8\Delta p_6\\
p_5+\Delta p_5+p_1\Delta p_5+p_3\Delta p_6\\
p_6+\Delta p_6+p_2\Delta p_5+p_4\Delta p_6\\
p_7+\Delta p_7+p_7\Delta p_1+p_8\Delta p_2\\
p_8+\Delta p_8+p_7\Delta p_3+p_8\Delta p_4
\end{pmatrix}
$$

Inverse (derived correction of Eq. 97, which is wrong as printed). With $\alpha = (1+p_1)(1+p_4)-p_2p_3$:

$$
p(W^{-1}) = \frac{1}{\alpha}\begin{pmatrix}
1+p_4-p_6p_8-\alpha\\ -p_2+p_6p_7\\ -p_3+p_5p_8\\ 1+p_1-p_5p_7-\alpha\\ -p_5-p_4p_5+p_3p_6\\ -p_6-p_1p_6+p_2p_5\\ -p_7-p_4p_7+p_2p_8\\ -p_8-p_1p_8+p_3p_7
\end{pmatrix}
$$

The form needs $\alpha \neq 0$ besides a non-zero $3\times3$ determinant, and Eq. 96 needs $1+p_7\Delta p_5+p_8\Delta p_6 \neq 0$, because the parameterisation fixes the last matrix entry to 1 (derived; the paper states neither).

§A.2 gives $\partial^2W_x/\partial p^2$ and $\partial^2W_y/\partial p^2$ for Newton (Eqs. 99-100); the non-zero entries are in rows and columns 7 and 8.

# Assumptions

1. Brightness of corresponding pixels is equal up to noise; the L2 norm is used. Illumination or appearance variation is not modelled in this part.
2. The warp is differentiable in $p$; the sets required by each algorithm are as in the table above.
3. The current estimate is close enough for the first-order expansion; equivalence of inverse and forwards forms also assumes $T - I(W(\cdot;p)) = O(\Delta p)$ (§3.2.5).
4. $W(x;0)$ is the identity for the compositional forms.
5. The Hessian is invertible (derived; the paper writes $H^{-1}$ without a condition).

# Failure regime

- Large initial perturbations: convergence frequency falls quickly above about 4 pixels of point perturbation in the $100\times100$ face experiment without a pyramid (§3.4.3).
- Image dependence: much worse on the "Car" image (§3.4.4).
- Intensity noise in the image that is differentiated (§3.4.5).
- Newton, steepest descent and diagonal approximations as reported in §4.6.
- The inverse compositional algorithm does not apply directly to warps that are not a group (§3.2.3).

# Numerical sensitivity

- Steepest descent and diagonal forms depend strongly on the parameterisation (§4.6.4).
- Newton needs second derivatives of the template, which amplify noise (authors' explanation, §4.6.1).
- Diagonal forms need step-size control (§4.6.3).
- Warping $I$ needs sub-pixel interpolation (§2.1); the kernel is not stated.

# Applicability

- Use when: a fixed template is aligned repeatedly under a warp group; inverse compositional Gauss-Newton precomputes the Hessian.
- Don't use when: the warp set is not a group and no extension is available; the template is much noisier than the input (forwards is then advised).
- Compared against: forwards additive, forwards compositional, inverse additive; Newton, steepest descent, diagonal and Levenberg-Marquardt approximations.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| lucas-kanade | "we will refer to the original algorithms as the forwards additive (i.e. Lucas-Kanade) and the forwards compositional algorithm" (§3.2.1); inverse compositional "is far more computationally efficient than either the Lucas-Kanade algorithm or the compositional algorithm" (§3.2.4); all four "take the same steps in each iteration to first order" (§3.5) | alternative_formulation_of | high | §3: "3 alternative approaches that are all provably equivalent to the Lucas-Kanade algorithm". Not `extended_by`: the paper claims equivalence and lower cost, on fewer warp sets. |
| inverse additive, Hager and Belhumeur [12] (not registered) | "there is no reason to use the inverse additive algorithm" (§3.5) | none (no page) | high | |
| forwards compositional, Shum and Szeliski [16] (not registered) | "used most notably by [16]" (§3.1.1) | none (no page) | high | |
| homography | Appendix A derives the inverse compositional steps for homographies | none (shared concept) | high | |
| image-pyramid | "Faster convergence can be obtained by processing hierarchically on a Gaussian pyramid [4]" (§3.4.2) | none (shared concept) | high | Not used in the experiments. |

klt-tracker, svo and shi-tomasi-corner-detector are not named: the paper does not cite Tomasi-Kanade or Shi-Tomasi, and SVO is later.

# Connections

- Builds on: lucas1981-lucas-kanade [13]; Baker and Matthews CVPR 2001 [2]; Hager and Belhumeur 1998 [12]; Shum and Szeliski 2000 [16]; Bergen et al. 1992 [4]; Gill, Murray and Wright [10]; Numerical Recipes [14]. Only lucas1981-lucas-kanade is registered. The technical report CMU-RI-TR-02-16 [3] holds cost details.
- Enables: later papers of the series (error norms, appearance variation, priors), announced, not part of this source. The Atlas pages lucas-kanade and svo record that SVO uses inverse-compositional alignment with a citation of Baker and Matthews (from those pages, not from this source).
- Refutes / supersedes: none; the paper states equivalence to first order, not replacement.

# Atlas update plan

No relation is confirmed, so no `Relations:` line is recorded.

## UPDATE: lucas-kanade
Section: Algorithm (new subsection after the affine and photometric generalisations) and Remarks
- Add this paper to `sources.references`.
- Name the existing procedure "forwards additive". Notation mapping (derived): the page's warped $F$ and reference $G$ correspond to $I(W(x;p))$ and $T$.
- Add a short account of the inverse compositional form: Eqs. 31-36, constant Hessian, sign of the error image, composition with the inverted increment, group requirement.
- Table of the four variants with warps and per-iteration cost (from Tables 1-4, not Table 6 as printed).
- Remarks: noise rule (§3.4.5) with its qualifiers; GN/LM over Newton and diagonal forms on the paper's affine experiment.

## NEW: inverse-compositional-alignment (planned, wave 12)
Type: algorithm
Category: features domain, tag optical-flow
Primary source: this paper (the algorithm is first proposed in Baker and Matthews, CVPR 2001, which is not registered)
- The `lucas-kanade` pair is the proposed `alternative_formulation_of` row above.

## UPDATE: svo
Section: sources
- This paper can be added to `sources.references`, since the page names the inverse compositional formulation. An edge inverse-compositional-alignment `feeds_into` svo is supported by the SVO paper (forster2014-svo, §IV-A and §IV-B, its reference [27]), not by this one; not confirmed.

## UPDATE: homography
Section: none required
- No edit proposed.

# Suspected misprints and inconsistencies

1. §2.1, p. 3: "the expression in Equation (1) is a non-linear optimization task"; Eq. 3 is meant.
2. Eq. 22: the parenthesis is misplaced, $I(W(x;p) + \nabla I(W)\dots)$ for $I(W(x;p)) + \nabla I(W)\dots$ (compare Eqs. 19, 23).
3. Eqs. 28-30: the incremental warp inside the composition is printed as $W(x;p+\Delta p)$ or $W(x;p+\Delta p')$; by Eq. 13 it should be $W(x;\Delta p)$ or $W(x;\Delta p')$.
4. Eq. 49: the diagonal entries of rows 4 and 6 are printed $1+p_3$; Eqs. 47-48 give $1+p_1$.
5. Eq. 61: row 5 is printed $-\Delta p_5 - \Delta p_1\Delta p_5 + \Delta p_3\Delta p_6$; Eq. 33 gives $\Delta p_4\Delta p_5$. The first-order result is unaffected.
6. Figure 5, step 9: "$W(x;p) \leftarrow p - \Sigma(p)^{-1}\Delta p_*$" mixes warp and parameters; the text gives $p \leftarrow p - \Sigma(p)^{-1}\Delta p_*$.
7. Table 3 caption: per iteration $O(nN+n^2)$; the table and the Figure 4 caption give $O(nN+n^3)$.
8. Table 6: the complexities of the two inverse algorithms are swapped. It prints $O(nN+n^3)$ for inverse additive and $O(nN+kN+k^3)$ for inverse compositional; Tables 3 and 4 give the reverse.
9. Eq. 75: the left side is printed $\partial T/\partial x$; it is the matrix of second derivatives $\partial^2T/\partial x^2$.
10. Figure 12, step 7: $\sum[\partial G/\partial p]^T$ is set equal to $\sum[\nabla T\,\partial W/\partial p]^T[I(W(x;p)) - T(x)]$; by Eqs. 77 and 88 the bracket is $T(x) - I(W(x;p))$. Used literally with Eq. 85, $\Delta p$ has the wrong sign.
11. Eq. 93: the transpose on $[\nabla T\,\partial W/\partial p]$ is missing. Figure 14 step 7 computes the sum with $I(W(x;p)) - T(x)$, while Eq. 93 has $-H_{LM}^{-1}$ and $T(x) - I(W(x;p))$; with the sum of step 7 the update is $\Delta p = +H_{LM}^{-1}$ times that sum (derived).
12. §4.4: the text says the cost of all steps becomes "at most $O(nN)$"; Table 9 gives $O(nN+n^2)$ per iteration. Not a contradiction: the two agree for $n \le N$ (derived).
13. §4.6.4 and Figure 18 caption: "the parameterization in Equation (1)" for affine warps; Eq. 2 is meant.
14. Eq. 97: an extra factor $\det$ appears both in the prefactor $1/(\det\cdot\alpha)$ and in the terms $-\det\cdot\alpha$ of rows 1 and 4. As printed it does not invert the warp; for affine warps it gives $1/\alpha^2$, contradicting Eq. 33. The corrected form above and Eq. 96 were checked symbolically against $3\times3$ matrix inversion and multiplication.

# Not stated

- The variances of the point noise in Figures 6, 7, 9, 10 and 16; whether "Point Sigma" is a standard deviation per coordinate in pixels.
- Image gradient filter, second-derivative filter, interpolation kernel.
- Treatment of template pixels whose warped position leaves the image.
- The threshold $\epsilon$; the experiments report fixed iteration counts.
- Size of the input images; whether LM's $\delta$ has bounds.
- Any optical-flow benchmark, angular error or end-point error; any pyramid factor, level count or experiment with a pyramid.
- Conditions for invertibility of the Hessian and what to do when it is singular.
- Robust norms, illumination and appearance variation (deferred).

# Provenance

- Introduction: §1, p. 1. Warps, goal, Lucas-Kanade: §2, pp. 2-6 (Eqs. 1-11, Figures 1-2, Table 1).
- Forwards compositional: §3.1, pp. 7-11 (Eqs. 12-30, Figure 3, Table 2).
- Inverse compositional: §3.2, pp. 11-16 (Eqs. 31-40, Figure 4, Table 3).
- Inverse additive: §3.3, pp. 16-22 (Eqs. 41-61, Figure 5, Table 4).
- Experiments: §3.4, pp. 22-29 (Figures 6-10, Table 5). Summary: §3.5, pp. 29-30 (Table 6).
- Hessian approximations: §4.1-4.5, pp. 31-41 (Eqs. 62-93, Figures 11-14, Tables 7-10).
- Evaluation: §4.6, pp. 41-46 (Figures 15-18, Table 11). Summary and other algorithms: §4.7-4.8, pp. 45-48 (Table 12).
- Discussion, code: §5-6, pp. 48-49. Homography: Appendix A, pp. 50-52 (Eqs. 94-100).

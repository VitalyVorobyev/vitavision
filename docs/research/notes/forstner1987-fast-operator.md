---
paper_id: forstner1987-fast-operator
title: "A Fast Operator for Detection and Precise Location of Distinct Points, Corners and Centres of Circular Features"
authors: ["W. Förstner", "E. Gülch"]
year: 1987
url: https://www.ipb.uni-bonn.de/pdfs/Forstner1987Fast.pdf
created: 2027-01-02
relevant_atlas_pages: [structure-tensor, local-feature-detection, image-gradient, non-maximum-suppression, harris-corner-detector, shi-tomasi-corner-detector]
---

Cache edition note: the cached PDF is a 25-page scan of a typewritten paper headed "ISPRS Intercommission Workshop, Interlaken, June 1987" (the index entry's venue reads "Intercommission Conference on Fast Processing of Photogrammetric Data"). The pages carry no printed numbers; "p. N" below is the PDF page. Pages 1-17 are text and references, pages 18-25 are figures. The paper has no appendix. Equations were read from rendered pages. Section and equation numbers are the paper's.

# Setting

Extraction of point features in a single digital image: distinct points for feature-based matching and tracking, corners (the paper's application is polyhedra), and centres of circular features (targeted points, holes, disks, rings) (Summary, §0). The operator has two steps (§1): (1) detection, by searching for optimal windows; (2) location, by estimating the optimal point inside each selected window. It is non-iterative and returns a precision measure for the location (Summary).

Coordinates: $r$ is the row, $c$ the column, $g(r,c)$ the gray level, $\nabla g = (g_r, g_c)^T$, and the unknown point is $y = (r_0, c_0)^T$ (§1.1.1). In Fig. 1 (p. 18) $c$ points right, $r$ points down, and the angle $\Phi$ is measured from the $r$ axis to the normal of the line.

Noise model: additive noise $n(r,c)$ whose variance $\sigma_n^2$ is constant over the image (§1.1.1); Gaussian observations are assumed only for the distribution of the estimate (p. 7). The range of gray values is not stated.

# Core idea

Four least-squares location tasks (least squares matching, intersection of edge elements, weighted centre of gravity, intersection of slope elements) have 2×2 normal matrices with the same eigenvalues, built from window sums of $g_r^2$, $g_c^2$ and $g_r g_c$ (§1.1.2). A window is therefore selected, without knowing the task, by the predicted error ellipse of the point: the ellipse should be round ($q$) and small ($w$) (§1.2). Both measures follow from the trace and determinant of $N$, so no eigenvalue decomposition or inversion is needed. Thresholding and non-maximum suppression give the windows; the point inside each window is then the solution of the 2×2 normal equations for the chosen model.

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: the original form of the operator (Förstner 1986) "just selected optimal windows, not points"; taking window centres as feature points is "a misinterpretation, which explains the bias of the original operator as well as of MORAVEC's operator" (§0, p. 1). "The essential second step is to determine the optimal points within the selected windows."
- C2: it "selects optimal windows for template or least squares matching, for corner detection or for the extraction of the centres of circularily symmetrical features without needing to prespecify what type of feature is searched for" (§0, pp. 1-2).
- C3: the operator "fullfills all these criteria to a high degree" (distinctness, invariance, stability, seldomness, interpretability; §1, p. 2). The seldomness measure is not discussed in the paper (§3).
- C4: a measure of the precision of the location (Summary; §3).
- C5: a fast implementation by parallelism, described for a serial computer, an array processor and a pipeline processor (§2, §3).

# Requirements on a point selector (§1, p. 2)

Distinctness (different from neighbouring points; not on edges or in flat areas), invariance of selection and position to the expected geometric and radiometric distortions ("probably the most important requirement" besides distinctness), stability against noise, seldomness (global separability, low weight for repetitive patterns), interpretability (not essential for matching).

# Location step (§1.1)

## Least-squares frame

$$
x + e = A y, \qquad D(x) = C = \sigma_0^2 W^{-1} \tag{1}
$$

$$
N y = h \tag{2}, \qquad N = A^T W A, \quad h = A^T W x \tag{3}
$$

(Eq. 3 prints $h = A' W y$; see "Suspected misprints".)

$$
\hat\sigma_0^2 = e^T W e / r_{red}, \qquad r_{red} = n - u \tag{4}
$$

with $n$ observations, $u$ unknowns, residuals $e$ and redundancy $n-u$ (the paper calls the redundancy $r$; renamed here to avoid the clash with the row). $A$ has full rank; $W$ is known, possibly from the variances in $C$ with an arbitrary $\sigma_0^2$.

All tasks share: the only unknowns are $(r_0, c_0)$, and each pixel of a small window, "say between 5 x 5 and 16 x 16 pixels", contributes in the same manner (§1.1.1, p. 3).

## (a) Least squares matching

The window $g_0$ is a noisy, shifted copy of a given object $g$:

$$
g_0(r,c) = g(r + r_0, c + c_0) + n(r,c) \tag{5}
$$

Linearised at zero shift (shifts assumed small):

$$
dg(r,c) - n(r,c) = g_r(r,c)\, r_0 + g_c(r,c)\, c_0 \tag{6a}
$$

with weight $w_{dg} = 1$ (6b), so $W = I$ and $\sigma_0 = \sigma_n$. The definition of $dg$ is not printed (derived: $g_0 - g$).

## (b) Corner model: intersection of edge elements

An edge element (edgel) is a straight line through the pixel centre with orientation from the gradient, "using any appropriate operator for determining the partial derivatives" (pp. 3-4). The line is $r\cos\Phi + c\sin\Phi - l = 0$, with $\nabla g^T = |\nabla g|\,(\cos\Phi, \sin\Phi)$ and $l$ the distance of the line from the origin. The model for the intersection point is

$$
l(r,c) + e_l(r,c) = \cos\Phi(r,c)\, r_0 + \sin\Phi(r,c)\, c_0 \tag{7a}
$$

$$
w_l(r,c) = |\nabla g|^2 \tag{7b}
$$

Justification: with constant noise variance $\sigma_n^2$ and $|\nabla g| = |dg/dl|$, $\sigma_l = \sigma_n / |\nabla g|$.

## (c) Weighted centre of gravity

Each pixel's coordinates are observations of the point:

$$
r + e_r = r_0, \qquad c + e_c = c_0 \tag{8a}
$$

$$
W_{rc}(r,c) = |\nabla g|^2 \begin{bmatrix} \cos^2\Phi & \cos\Phi\sin\Phi \\ \cos\Phi\sin\Phi & \sin^2\Phi \end{bmatrix} = \nabla g\,\nabla g^T = \begin{bmatrix} g_r^2 & g_r g_c \\ g_r g_c & g_c^2 \end{bmatrix} \tag{8b}
$$

The weight matrix is singular. It is derived by propagating $W_{ee} = \mathrm{diag}(|\nabla g|^2, 0)$ through the rotation $R_\Phi = \begin{bmatrix}\cos\Phi & -\sin\Phi\\ \sin\Phi & \cos\Phi\end{bmatrix}$, $W_{rc} = (R_\Phi^T)^{-1} W_{ee} R_\Phi^{-1}$ (pp. 4-5, citing Paderes et al. 1984). A horizontal edgel ($\Phi = 0$) contributes only to the row coordinate.

## (d) Circular-feature model: intersection of slope elements

A slope element (slopel) is the line through the pixel centre with orientation 90° different from $\Phi$. For circularly symmetric features (ring, disk) the slopels meet at the centre:

$$
l(r,c) + e_l(r,c) = -\sin\Phi(r,c)\, r_0 + \cos\Phi(r,c)\, c_0 \tag{9a}
$$

$$
w_l(r,c) = |\nabla g|^2 \tag{9b}
$$

The paper gives (9b) "analogously" to (7a,b), without a separate derivation.

## Normal equations (all sums over the window, §1.1.2, p. 5)

(a) matching:

$$
\begin{bmatrix} \Sigma g_r^2 & \Sigma g_r g_c \\ \Sigma g_r g_c & \Sigma g_c^2 \end{bmatrix} \begin{bmatrix} r_0 \\ c_0 \end{bmatrix} = \begin{bmatrix} \Sigma g_r\, dg \\ \Sigma g_c\, dg \end{bmatrix} \tag{6c}
$$

(b, c) corner and weighted centre of gravity:

$$
\begin{bmatrix} \Sigma g_r^2 & \Sigma g_r g_c \\ \Sigma g_r g_c & \Sigma g_c^2 \end{bmatrix} \begin{bmatrix} r_0 \\ c_0 \end{bmatrix} = \begin{bmatrix} \Sigma g_r^2\, r + \Sigma g_r g_c\, c \\ \Sigma g_r g_c\, r + \Sigma g_c^2\, c \end{bmatrix} \tag{7c, 8c}
$$

(d) centre of circular features:

$$
\begin{bmatrix} \Sigma g_c^2 & -\Sigma g_r g_c \\ -\Sigma g_r g_c & \Sigma g_r^2 \end{bmatrix} \begin{bmatrix} r_0 \\ c_0 \end{bmatrix} = \begin{bmatrix} \Sigma g_c^2\, r - \Sigma g_r g_c\, c \\ -\Sigma g_r g_c\, r + \Sigma g_r^2\, c \end{bmatrix} \tag{9c}
$$

## Properties stated (Discussion, p. 6)

1. The matrices of (a)-(c) are identical and all four have the same eigenvalues, so the window selection is optimal for all four tasks and needs no a priori knowledge.
2. (b) and (c) give identical equations: the intersection of edgels is the weighted centre of gravity. The second form is simpler ($A$ consists of 2×2 unit matrices).
3. The edgel intersection is invariant to rotations of a polyhedron corner in space around the corner, and needs no a priori number of rays.
4. The circle centre needs no prespecified number of rings.
5. The edgel intersection is also a line fit in Hough space: each edgel is the point $(\tan\Phi, l/\cos\Phi)$; with the slope $\tan\Phi$ fixed and the intercept $a = l/\cos\Phi$ observed ($\sigma_a = \sigma_l/\cos\Phi$, printed as $= 1/|g_r|$), $a + e_a = r_0 + \tan\Phi\, c_0$ (7d) with $w_a = g_r^2$ (7e) gives the same normal equations.
6. The slopel intersection is the weighted centre of gravity (8a) with $W_{rc} = t_g t_g^T = \begin{bmatrix} g_c^2 & -g_r g_c \\ -g_r g_c & g_r^2 \end{bmatrix}$, where $t_g^T \nabla g = 0$, $|t_g| = |\nabla g|$.

# Covariance and variance estimate (p. 7)

$$
D\begin{bmatrix} r_0 \\ c_0 \end{bmatrix} = \sigma_n^2\, N^{-1} \tag{10}
$$

with $\sigma_n^2$ estimated from (4) using

$$
e^T W e = l^T W l - y^T h \tag{11}
$$

($l$ the observation vector, $h$ the right-hand side of the normal equations). For the weighted centre of gravity:

$$
e^T W e = \Sigma g_r^2 r^2 + 2\,\Sigma g_r g_c\, r c + \Sigma g_c^2 c^2 - y^T h \tag{8d}
$$

For Gaussian observations the estimate is Gaussian with covariance (10) and is drawn as an error or confidence ellipse; Figs. 2 and 4 use 99 % ellipses. The number of observations to use in $r_{red} = n - u$ is not given for each task (derived: with one line observation per gradient sample in (7a), $n$ is the number of samples and $u = 2$; in (8a) there are $2n$ coordinate rows but each weight matrix has rank 1). The scaling of the 99 % ellipse is not stated (derived: for a known $\sigma_n$ the semiaxes are 3.03 times the standard ones).

Derived: the other right-hand sides give $l^T W l = \Sigma\, dg^2$ for (a) and $\Sigma g_c^2 r^2 - 2\,\Sigma g_r g_c\, rc + \Sigma g_r^2 c^2$ for (d).

# Size, direction and roundness of the error ellipse (pp. 7-8)

With eigenvalues $\mu_1 > \mu_2$ of $N$, the semiaxes are $\sigma_n/\sqrt{\mu_1}$ and $\sigma_n/\sqrt{\mu_2}$.

**Weight.** The paper prints

$$
w = 1/\mathrm{tr}\,N^{-1} = \mathrm{tr}\,N / \det N \tag{12, as printed}
$$

The last expression is inverted. From the first equality, $w = \det N / \mathrm{tr}\,N$ (derived; the computation in Figs. 6 and 10 forms $\det N/\mathrm{tr}\,N$). It needs no inversion. Derived: $w = \tfrac14\, q\, \mathrm{tr}\,N$ with the corrected $q$ of (15), and $1/w = \mathrm{tr}\,N^{-1}$ is the sum of the two squared semiaxes divided by $\sigma_n^2$.

**Direction.**

$$
\tan 2\Phi = 2 N_{12} / (N_{11} - N_{22}) \tag{13}
$$

The paper calls this the direction of the major axis of the error ellipse, and for a window on an edge "the direction of the edge". See "Suspected misprints" for the branch ambiguity.

**Roundness**, two measures:

(a) eigenvalue ratio,

$$
SNR^2 = \mu_1/\mu_2 \quad (\ge 1) \tag{14}
$$

read as the signal to noise ratio at an edge. It can be tested with a Fisher test; it needs the eigenvalues. Degrees of freedom and significance level are not given.

(b) the measure used, as printed:

$$
q = 1 - \left[\frac{\mu_1 - \mu_2}{\mu_1 + \mu_2}\right]^2 = \frac{\mathrm{tr}^2 N}{4 \det N} = 1 - \left[\frac{SNR^2 - 1}{SNR^2 + 1}\right]^2 \tag{15, as printed}
$$

The middle expression is inverted: $q = 4\det N/\mathrm{tr}^2 N$ (derived from the first expression; Figs. 6 and 10 compute $q/4 = \det N/\mathrm{tr}^2 N$). $0 \le q \le 1$; $q = 1$ is a circle ($SNR = 1$), $q = 0$ an ideal edge ($\mu_2 = 0$). Inversely $SNR^2 = (1+\sqrt{1-q})/(1-\sqrt{1-q})$. The paper uses $q$ to keep selected points off edges.

## Colour and multichannel images (§1.1.3, mentioned "for the sake of completeness")

With $k$ channels, $\nabla g$ is the $2 \times k$ matrix of partial derivatives (16), and with noise covariance $C_{nn}$ of the channels

$$
W = \nabla g\, C_{nn}^{-1}\, \nabla g^T \tag{17}
$$

Two independent channels: $W = W_1/\sigma_1^2 + W_2/\sigma_2^2$ (18). If $\sigma_1 = \sigma_2$ and one channel does not contribute, the weight is halved. Two channels with equal gradients, equal noise variance and noise correlation $r$: $W = W_0 \cdot 2/(1+r)$ (20), $W_0$ from (8b). In (17)-(18) the noise variances are inside $W$, unlike (8b) with (10).

# Selecting optimal windows (§1.2)

Requirements: C1, the error ellipse close to a circle; C2, the error ellipse small. Steps (Fig. 3):

1. **Elements of $N$**: three convolutions, of the images $g_r^2$, $g_c^2$, $g_r g_c$ with a box filter. The window size is a free parameter; "for feature based matching windows of 5 x 5 or 7 x 7 pixels in all cases lead to satisfying results". A triangle filter, a Gaussian or an approximation of one may replace the box; these give "a unique, at least stable" maxima at step 4 in the presence of step edges, at the cost of one more parameter, the Gaussian width (no value given).
2. **$q(r,c)$ and $w(r,c)$** for all positions (the text cites Eqs. 12 and 14; $q$ is Eq. 15).
3. **Interest value:**

$$
w^*(r,c) = \begin{cases} w(r,c) & \text{if } q(r,c) > q_{lim} \text{ and } w(r,c) > w_{lim} \\ 0 & \text{else} \end{cases} \tag{19}
$$

4. **Non-maximum suppression**: $w^*$ is set to 0 at local non-maxima. The neighbourhood size must be specified; 3×3 is the smallest and yields windows whose centres are separated by at least one pixel; larger neighbourhoods separate more.
5. **Extract** all windows with $w^* \ne 0$.

## Thresholds

| Parameter | Value | Status in the paper |
|---|---|---|
| $q_{lim}$ | 0.5 to 0.75 | "experiments suggest ... work quite well"; said to correspond to semiaxis ratios 2 and $\sqrt3$ (see "Suspected misprints") |
| $w_{lim} = f \cdot w_{mean}$ | $f$ in 0.5 to 1.5 | tried; disadvantage: depends "in a non predictable manner" on edge content, edge sharpness and noise level |
| $w_{lim} = c \cdot w_{med}$ | $c = 5$ | preferred ("a better solution"); "good experiences" |

$w_{mean}$ is the mean and $w_{med}$ the median of $w$ over all window positions of the image. Reason for the median: flat areas cover "significantly more than 50 %" of normal imagery, so the median estimates the average weight of flat areas. Finding it needs about twice as many comparisons as there are window positions.

The noise level does not enter the selection thresholds explicitly; $w_{lim}$ is relative to the image's own statistics. $\sigma_n$ enters only the covariance (10).

## Remark on Dreschler and Nagel-Enkelmann (p. 11)

Maximising $g_r^2 + g_c^2$, the essential part of $w$ when the convolution (the regularisation) and the normalisation by the determinant are neglected, corresponds to $H \nabla g = 0$ with $H$ the Hessian, hence $\det H = 0$ when $\nabla g \ne 0$. In rotated coordinates $(u,v)$ with $g_u = 0$ this is $g_{vv} = 0$ (an inflection in the direction of steepest descent) with maximum curvature across; a maximum also requires $g_{vvv}\, g_v < 0$. The paper says the conditions are identical to those of Dreschler and Nagel, with two differences: (1) the gray level function is not modelled explicitly, so all corner types are handled, not only intersections of two edges; (2) the precise location can use larger windows, which "suggests that our estimation procedure is unbiased" and "much less noise sensitive". No experiment compares the two.

# No corner-versus-circle test

The paper gives no test for deciding whether a selected window holds a corner or a circular feature. It says the type need not be prespecified and "the classification can be done afterwards if necessary" (§0, p. 2), and in the conclusion: "the classification of the selected features has not been adressed. This topic needs further investigations" (§3). In Fig. 2 each simulated window is labelled x (edge elements, corner or intersection point) or o (slope elements, circle or disc centre); how the label was assigned is not stated. Derived: Eqs. 4, 8d and 11 give a residual variance for each of the two models, which could be compared; this is not in the paper (see "Verification run").

# Implementation (§2)

The paper analyses the selection step only (window selection, not point location) with respect to parallelism, using the levels of Hockney and Jesshope (job, program, instruction, arithmetic/bit); the program level is the one it addresses.

## Gradient operator and box filter

The implementation uses the Roberts gradient instead of row and column differences (§2.1). With $G$ the $n \times n$ image stored as a vector (§2.2, Example 1; Fig. 8):

$$
G_u(i) = G(i+n) - G(i+1), \qquad G_v(i) = G(i) - G(i+n+1)
$$

The paper says the results are unchanged and half as many operations are required.

Derived: with column-major (FORTRAN) storage these are, for the 2×2 cell with top-left pixel $(r,c)$, $G_u = g(r,c+1) - g(r+1,c)$ and $G_v = g(r,c) - g(r+1,c+1)$, which matches the signs in Fig. 8. With cell estimates $g_r$, $g_c$ (means of the two row and column differences) $G_u = g_c - g_r$ and $G_v = -(g_r + g_c)$, so $q$ is unchanged and $w$ is doubled; thresholds relative to $w_{med}$ or $w_{mean}$ are unaffected. The samples lie at half-pixel positions, and the location equations would need them there, in rotated axes or rotated back; the paper does not discuss this.

**Window size.** For a selected window of 5×5 gray values the box filter on the gradient images has size 4 (Fig. 8: 16 gradient positions; §2.2, Example 2). The 2-D box is separated into two 1-D filters ($1/16$ of a 4×4 box of ones $= 1/4$ column times $1/4$ row) computed recursively with two additions per pixel, so the time does not depend on the box size (§2.1). Row pass for size 4: store the sum of columns 1-4 in column 3; then column 4 = column 3 + input column 5 - input column 1, column 5 = column 4 + column 6 - column 2, and so on (Fig. 9). The column pass is analogous.

## Serial computer (§2.1, Fig. 6)

Four arrays of size $n \times n$. The implementation computes $q/4$ and compares it with $q_{lim}/4$. Non-maximum suppression runs in two passes: first 3×3, comparing neighbours with the centre in a spiral and stopping at the first larger value (centre set to 0); then the same on the remaining maxima with 5×5 or larger (Fig. 7), which avoids clusters and costs less than one large window. Output: a list of windows with row, column and weight. All arrays can be INTEGER, which requires normalisation along the operation sequence.

Operations per pixel, worst case with 3×3 maxima (Fig. 6): 23 additions, 9 multiplications, 1 division, 11 comparisons. CPU time is approximately proportional to the number of pixels ($\approx n^2$).

**Running times** of the window selection on a 70×70 pixel image, in core memory without disc access (p. 14):

| Computer | Time |
|---|---|
| Commodore AT | 6.7 s |
| Harris H100 | 9.4 s |
| SUN 3/75 | 2.1 s |
| HP1000-A900 | 4.2 s (derived by the authors from a 40×40 image, core memory limit) |

Window and suppression sizes of the benchmark are not stated. In the authors' feature-based matching algorithm (Förstner 1986) the interest operator on two images, without computing the optimal points, takes about 85 % of the total time (p. 14).

## Array processor SKY WARRIOR (§2.2)

Attached 32/64-bit floating-point processor, up to 15 Mflops. REAL arrays remove the INTEGER normalisation problem. Vectorised 3×3 suppression: 8 comparisons of $w^*$ with its shifted copies ("greater than"), the 8 results summed, positions with sum 8 listed. Looking for a lower sum (e.g. 7) is said to extract blobs and to lead to the approach of Zimmermann and Kories. This may take longer than serial code for larger windows. The benchmark was "in preparation".

## Pipeline processor (§2.3, Fig. 10)

A proposal, "not realized". Delay $1 + k + m$ video lines ($m$ convolution, $k$ suppression size); 11 lines for 5×5 convolution and 5×5 suppression.

# Experiments and reported precision

- Fig. 2: 18 simulated windows with edge or slope elements, the estimated point and its 99 % ellipse "estimated from fit of gray levels to model (cf. Förstner 1986)". Qualitative.
- Figs. 3-5: one image of toy blocks. 32 windows selected; Fig. 5 compares window centres with located points. The authors: the points "lie much better at the corners of the toy parts than the centres of the windows". Fictitious corners between a toy edge and the horizontal background edge are also found, and two overlapping windows yield the same point (p. 11).
- The paper reports no numerical accuracy: no error in pixels, no ground-truth comparison, no repeatability. Image size, window sizes, thresholds and $\sigma_n$ of Figs. 2-5 are not stated.

# Assumptions

1. Noise variance constant over the image (§1.1.1). Soft; it scales all precisions equally.
2. Gaussian observations, for the confidence ellipse (p. 7). Soft.
3. Matching task only: small shifts, linearised at zero (§1.1.1a). Hard for larger shifts.
4. Corner task: the edge elements of the window belong to lines through one point. Circle task: circular symmetry within the window (§1.1.1b, d). Hard.
5. Median threshold: flat areas cover more than 50 % of the image (p. 10). Soft.

# Failure regime

- A window on a straight edge has $\mu_2 \approx 0$: $q \approx 0$, the error ellipse is long along the edge (§1.1.2); $q_{lim}$ removes it.
- Flat windows: small $w$, removed by $w_{lim}$.
- At step edges, box filtering may not give unique or stable maxima (implied by the remark that smoother filters do, p. 10).
- Apparent junctions from occlusion are reported as corners (p. 11).
- Overlapping windows can return the same point (p. 11).

# Numerical sensitivity

- $w$ has units of squared gray-level gradient and depends on the gradient operator and filter normalisation; $q$ is dimensionless.
- INTEGER arithmetic needs normalisation and range adaptation to limit rounding errors (p. 13).
- Derived: (7c) and (9c) are singular when $\det N = 0$; selected windows have $q > q_{lim} > 0$, so $\det N > 0$. The paper does not say what to do when the estimated point falls outside its window.

# Verification run (not in the paper)

Own synthetic test of (7c), (9c), (4), (10), (11) by the verifier, 2027-01-02: contrast 100, Gaussian blur $\sigma_b$, white noise $\sigma_n$, mean Roberts differences at cell centres, 11×11 pixel window unless stated, random subpixel position and rotation.

- Noise-free error, $\sigma_b = 1$: disc and ring centre below 0.003 px; X-junction 0.01 px on average (at most 0.05); single 90° corner 0.17 px on average, because the estimate is displaced along the bisector into the corner's interior by blur (0.05 px at $\sigma_b = 0.5$, 0.45 px at $\sigma_b = 2$). "Suggests that our estimation procedure is unbiased" (p. 11) does not hold for a blurred single corner.
- Covariance (10) with the true $\sigma_n$: equal to the observed scatter for the circle centre at low noise (ratio of standard deviations 0.9 to 1.0 at $\sigma_n = 0.5$); about 3 times too small for corners. With the variance factor from (4) and (11) it was larger than the scatter in every run at $\sigma_n$ 0.5 to 5 (1.2 to 15 times in standard deviation, the excess growing as the noise falls), since the residuals also contain the deterministic misfit of a blurred edge and grow with the distance from the point; the estimated factor is not the gray-level noise. The bias of a corner is not covered by either.
- Wrong model: the circle model on a 90° corner is off by about 5 px, on an X-junction by about 0.5 px. The corner model on a centred disc finds the centre by symmetry, with about 3 times the scatter.
- The ratio of $e^TWe$ of the two models separates the types (circle below $\tfrac12$, corner above 2, undecided between) when the window half-width is at least $5\sigma_b$. Smaller windows see a blurred corner as a circle.

# Applicability

- Use when: point features with a predicted covariance are needed for matching; corners or centres of circular targets are to be located in a selected window without knowing the number of edges or rings.
- Don't use when: the features must be classified as corner or circle (not addressed); repetitive patterns must be down-weighted by the operator itself (seldomness not covered).
- Compared against: Moravec (1977), Hannah (1974), Dreschler (1981) and Nagel-Enkelmann, in prose only.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Moravec 1977 (not registered) | "In its original form it was just meant to find distinct points, like the MORAVEC-Operator (1977)"; window centres as points explain "the bias of the original operator as well as of MORAVEC's operator" (§0) | none (no id) | high | Predecessor. |
| Förstner 1986 (not registered) | "Also the operator presented here has been developed for the use of image matching (PADERES et. al. 1984, FÖRSTNER 1986)" (§0) | none (no id) | high | Earlier form of the same operator (window selection only). |
| Dreschler 1981; Nagel and Enkelmann (not registered) | "There is a direct relation of this type of window selection to the corner finder of Dreschler (1981) and Nagel/Enkelmann (1983)" (§1.2, Remark) | none (no id) | high | Two stated differences. |
| Zimmermann and Kories 1984, 1986 (not registered) | "This operation leads to the approach of ZIMMERMANN and KORIES" (§2.2) | none (no id) | medium | Variant of the suppression step that extracts blobs. |
| harris-corner-detector, shi-tomasi-corner-detector | not mentioned | none | high | Later work. The shared ground is the structure tensor (concept page). |

# Connections

- Builds on: Förstner 1986, Paderes, Mikhail and Förstner 1984, Moravec 1977, Mikhail and Ackermann 1976 (least squares). None registered.
- Enables: not stated beyond the applications listed (matching, tracking, analysis of polyhedra, targeted points).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Eq. 3: $h = A' W y$; it must be $h = A' W x$ ($x$ are the observations, $y$ the unknowns, Eq. 1).
2. Line equation (p. 4): printed "$r\cos\Phi + c\sin\Phi - 1 = 0$"; the "1" is the letter $l$ (the text defines $l$ next).
3. Eq. 12: $\mathrm{tr}N/\det N$ is $\mathrm{tr}\,N^{-1}$, the reciprocal of $1/\mathrm{tr}\,N^{-1}$. Fig. 6 multiplies $\mathrm{tr}\,N$ by $q/4$ and Fig. 10 divides $\det N$ by $\mathrm{tr}\,N$. The remark on p. 11 ("$g_r^2 + g_c^2$ is the essential part of $w$", neglecting "the normalization with the determinant") reads from the printed form; with the corrected form it holds at fixed roundness, since $w = \tfrac14 q\,\mathrm{tr}\,N$ (derived).
4. Eq. 15: $\mathrm{tr}^2 N/(4\det N)$ is $1/q$. It contradicts the stated range 0 to 1, the first expression of Eq. 15, and Figs. 6 and 10.
5. "Inversion of (14) yields $SNR^2 = \dots$": it is the inversion of Eq. 15.
6. $q_{lim}$ 0.5 and 0.75 "correspond to ratios 2 and $\sqrt3$ of the semiaxes". Derived: ratio $\sqrt3$ is $q = 0.75$, but $q = 0.5$ is ratio $1+\sqrt2 \approx 2.41$; ratio 2 is $q = 0.64$.
7. Eq. 13: $\tan 2\Phi$ fixes an axis only up to 90°. Derived: the principal branch $\tfrac12\,\mathrm{atan2}(2N_{12}, N_{11}-N_{22})$ is the dominant gradient direction (across an edge, the minor axis of the error ellipse); the edge direction and the major axis are 90° from it. $\Phi$ denotes the gradient angle elsewhere (§1.1.1).
8. Below Eq. 14: one eigenvalue is said to describe the gradient variance "in edge direction", the other "along the edge"; presumably across and along.
9. §1.2 cites $q$ as Eq. 14 (it is Eq. 15).
10. Eq. 20 appears before Eq. 19.
11. Text cites Nagel/Enkelmann (1983); the reference list has Nagel and Enkelmann (1986). Text cites Hockney and Jesshope (1982); the list has 1981.
12. Hough remark: $\sigma_a = \sigma_l/\cos\Phi = 1/|g_r|$ drops $\sigma_n$ (true only for $\sigma_n = 1$).
13. §2.1 recommends comparing with $q_{lim}/4$; Figs. 6 and 10 label the comparison on $q/4$ with $q_{lim}$. Fig. 6 takes $w_{lim}$ from the MEAN of $w$, while §1.2 prefers the median.
14. The serial suppression (stop at a larger value) keeps tied maxima; the vectorised one (sum 8 of "greater than") rejects them (derived).
15. Example 1 processes $n(n-1)-1$ elements for both gradients; entries that wrap from one image column to the next are not excluded (derived, assuming column-major storage).
16. Fig. 10 forms $G(i) - G(i+n+1)$ under the label $G_u$ and $G(i+n) - G(i+1)$ under $G_v$, the reverse of Example 1 and Fig. 8 (derived from the delays $D_{n+1}$, $D_1$, $D_n$). $w$ and $q$ do not change.

# Not stated

- A test between corner and circular feature; any classification.
- Numerical accuracy of the located points; any error measure, data set or ground truth.
- Gray value range and value of $\sigma_n$.
- Handling of image borders, for gradients, convolutions or suppression.
- The gradient operator for the location step ("any appropriate operator"), and how the Roberts samples are placed for it.
- Size of the location window relative to the selection window (only "5 x 5 and 16 x 16" as a range for location, 5×5 or 7×7 for selection).
- Origin of the window coordinates; treatment of a solution outside the window.
- Redundancy per task for Eq. 4; scaling of the 99 % ellipse.
- Gaussian width for the alternative filter; non-maximum suppression size recommended for use.
- Invariance or repeatability measurements, although invariance is listed as a requirement.

# Atlas update plan

No Förstner page exists. No relation is stated toward an existing page, so no `Relations:` line is recorded.

## NEW: forstner-interest-operator
Type: algorithm
Category: feature / corner detection
Primary source: this paper
- Goal: select windows by predicted precision, then locate a corner or a circle centre inside each with a covariance.
- Algorithm: $N$ from three filtered product images; $w = \det N/\mathrm{tr}\,N$ and $q = 4\det N/\mathrm{tr}^2 N$ (write the corrected forms and say that Eqs. 12 and 15 are printed inverted); Eq. 19 with $w_{lim} = 5\,w_{med}$, $q_{lim}$ 0.5 to 0.75; suppression; Eqs. 7c and 9c; Eqs. 10-11.
- Implementation: Roberts gradient, recursive box filter, two-pass suppression; the running times belong to 1987 hardware and a 70×70 image.
- Remarks: one selection for corners and circles; the choice between the two models is not addressed in the paper; no accuracy figures are reported in it.
- References: this paper.

## UPDATE: structure-tensor
Section: Mathematical Description
- The Förstner entry $\det(M)/\mathrm{tr}(M)$ and the reference line ($1/\mathrm{tr}(M^{-1}) = \det M/\mathrm{tr}M$) agree with the derivation; the printed Eq. 12 has the last ratio inverted, so do not copy it.
- Add the roundness $q = 4\det M/\mathrm{tr}^2 M$ and that the operator thresholds both $q$ and $w$ (Eq. 19).
- Add the covariance $\sigma_n^2 N^{-1}$ (Eq. 10) and that the same matrix serves the corner, the circle-centre (rotated by 90°) and the matching normal equations.
- Add `forstner1987-fast-operator` to `sources.references`.

## UPDATE: local-feature-detection
Section: corner responses
- One or two sentences: the selector that tests size and roundness of the predicted error ellipse, followed by least-squares location inside the window.

## UPDATE: image-gradient
Section: none required
- No edit proposed. The Roberts operator appears here as an implementation choice.

# Provenance

- Title, venue, summary, §0: pp. 1-2. Requirements, two-step procedure: §1, p. 2.
- Eqs. 1-4, window range 5×5 to 16×16, Eqs. 5-6b: §1.1.1, p. 3. Eqs. 7a-8b and remark: pp. 4-5. Eqs. 9a-9b: p. 5.
- Eqs. 6c, 7c/8c, 9c: §1.1.2, p. 5. Discussion, Eqs. 7d-7e: p. 6.
- Eqs. 10-13, 8d: p. 7. Eqs. 14-17: p. 8. Eqs. 18, 20, requirements C1-C2, step 1: p. 9.
- Window sizes 5×5 and 7×7, Eq. 19, $q_{lim}$, $w_{lim}$, suppression: p. 10 (thresholds, steps 2-5: pp. 10-11).
- Dreschler and Nagel remark, Figs. 4-5 text: p. 11. Parallelism levels: pp. 11-12. §2.1, Roberts gradient: pp. 12-14 (benchmark set-up p. 13, times p. 14). SKY WARRIOR: p. 14. Vector routines, Examples 1-2: p. 15. Example 2 steps, Example 3, §2.3: p. 16. §3 and references: p. 17.
- Figs. 1 and 5: p. 18. Fig. 2: p. 19. Fig. 3: p. 20. Fig. 4: p. 21. Fig. 6: pp. 22-23 (the lower part is on p. 22). Figs. 7-9: p. 24. Fig. 10: p. 25.

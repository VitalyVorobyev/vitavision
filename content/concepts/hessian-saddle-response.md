---
title: "Hessian Saddle Response"
date: 2026-05-02
summary: "A scalar response computed from the determinant of the image Hessian, negative at saddle points (X-corners), positive at blobs and near zero at edges and flat regions — a common X-corner discriminator (Chen-Zhang, PuzzleBoard; Laureano for refinement)."
tags: ["keypoint-detection", "blob-detection"]
author: "Vitaly Vorobyev"
domain: features
difficulty: intermediate
prerequisites:
  - image-gradient
sources:
  references:
    - chen2005-xcorner
    - stelldinger2024-puzzleboard
    - laureano2013-topological
    - placht2014-rochade
---

# Definition

The Hessian saddle response at a pixel $(x, y)$ in a Gaussian-smoothed image $r$ is

$$
S(x, y) = \det H = r_{xx}\,r_{yy} - r_{xy}^2,
$$

where $H = \begin{bmatrix} r_{xx} & r_{xy} \\ r_{xy} & r_{yy} \end{bmatrix}$ is the image Hessian and the second derivatives are computed via convolution with differential Gaussian kernels. At a checkerboard X-junction the smoothed intensity has the shape of a saddle: the Hessian is indefinite ($\lambda_1 > 0$, $\lambda_2 < 0$), so $\det H < 0$ and $S$ is strongly negative. In practice the bare determinant gives many false positives (PuzzleBoard §4.1 adds a trace penalty and a centrosymmetry check, see Variants). At blobs (both eigenvalues same sign) $\det H > 0$; at edges one eigenvalue vanishes and in flat regions both vanish, so $\det H \approx 0$. X-corners are detected as local minima of $S$ — equivalently, local maxima of $-S$.

The response is rotation-invariant by construction (both $\det H$ and $\mathrm{tr} H$ are invariants of $H$) and contrast-invariant up to a quadratic scale factor (under $I \to \rho I$, $H \to \rho H$ and $S \to \rho^2 S$).

# Mathematical Description

## Origin: Chen-Zhang 2005

The operator was introduced as a per-pixel X-corner detector in [chen2005-xcorner], replacing the Harris pixel-level detector with the Hessian determinant and the interpolation / quadratic-fit sub-pixel stage (cf. Lucchese-Mitra) with a closed-form Taylor saddle solve. The model assumes an ideal step-function X-corner $f(x, y) = \mathbf{1}[xy > 0]$ smoothed by a Gaussian kernel:

$$
r(x, y) = (g * f)(x, y), \qquad g(x, y) = \frac{1}{2\pi\sigma^2}\,e^{-(x^2+y^2)/(2\sigma^2)}.
$$

Under this model (Chen-Zhang Eq. 2: $r = \Phi(x)\Phi(y) + \Phi(-x)\Phi(-y)$, with $\Phi(x) = \frac{1}{\sqrt{2\pi}\,\sigma}\int_{-\infty}^{x} e^{-t^2/(2\sigma^2)}\,dt$), $r$ has saddle shape and $r_{xy} = 2\,\Phi'(x)\,\Phi'(y) = 2\,g(x, y)$ peaks at the junction while $r_{xx} = r_{yy} = 0$ there, so $S = -r_{xy}^2 = -1/(\pi^2\sigma^4)$ is strongly negative at the corner.

## Variants in the wild

Different algorithms apply the same operator with different sign conventions, smoothing choices, and refinement strategies:

:::definition[Sign conventions]
- **Chen-Zhang form.** $S = r_{xx}r_{yy} - r_{xy}^2$. Negative at corners. Detect minima of $S$.
- **Negated form.** $s = r_{xy}^2 - r_{xx}r_{yy}$. Positive at corners. Detect maxima of $s$.
- **Harris-penalised form (PuzzleBoard).** $s = f_{xy}^2 - f_{xx}f_{yy} - k(f_{xx}+f_{yy})^2$, with default $k = 1$. Adds a Harris-like trace penalty so the response is suppressed at edges where $\mathrm{tr}\,H$ is large but $\det H$ is small.
:::

:::definition[Subpixel refinement from the saddle]
Once the integer candidate $(x_0, y_0)$ is picked, the Taylor expansion of $r$ at the candidate gives a closed-form subpixel offset:

$$
H \begin{bmatrix} s \\ t \end{bmatrix} = -\begin{bmatrix} r_x \\ r_y \end{bmatrix}, \qquad (x_0 + s,\, y_0 + t) \in \mathbb{R}^2.
$$

The $2 \times 2$ solve costs Cramer's rule on the Hessian; no window fit, no iteration. This is the Chen-Zhang refinement directly; it is valid when the true corner lies within $\pm 0.5$ px of $(x_0, y_0)$ (Chen-Zhang §3). ROCHADE replaces it with a cone-filtered window quadratic fit (§2.2); PuzzleBoard uses a $3 \times 3$ grayscale centroid (§4.1).
:::

## Relation to the structure tensor

The Hessian saddle response is **not** the same as the [structure tensor](/atlas/structure-tensor) Harris response, despite the formal similarity in using a $2 \times 2$ matrix and its determinant:

| | Structure tensor $M$ | Hessian $H$ |
|---|---|---|
| Entries | $\sum_w I_x^2,\,\sum_w I_x I_y,\,\sum_w I_y^2$ | $r_{xx},\,r_{xy},\,r_{yy}$ |
| Built from | First derivatives, summed over a window | Second derivatives at a single pixel |
| What it measures | Gradient anisotropy in a neighbourhood | Local curvature at a point |
| Sign of $\det$ | Always $\geq 0$ (PSD) | Can be negative (indefinite) |
| Saddle response | Large at saddles, but equally at blobs and other corners | $\det H$ strongly negative at saddles only |

A Harris-style structure-tensor detector also peaks at X-junctions (Chen-Zhang §2), but equally at circular blobs and other corners; $\det H < 0$ is specific to saddles. PuzzleBoard (§4.1) argues that the Harris detector cannot distinguish checkerboard corners from circular blobs, which justifies the dedicated operator for chessboard detection.

## ChESS as an alternative discriminator

[ChESS corners](/atlas/chess-corners) (Bennett-Lasenby 2013) computes a different operator on a 16-sample ring around each pixel — the response $R = \text{sum response} - \text{diff response} - 16 \times \text{mean response}$ (Bennett-Lasenby §4). Algebraically this approximates the second harmonic of the discrete Fourier transform around the ring, which is also large at 4-quadrant alternation patterns. ChESS and the Hessian saddle response thus serve the **same role** (discriminate X-junctions from blobs/edges/flat) via different operators: ChESS is intensity-based; the Hessian is curvature-based and requires Gaussian pre-smoothing. Hessian outputs can also be reused downstream: PuzzleBoard takes the Hessian eigenvectors as the corner orientation when identifying grid neighbours (§4.2).

# Numerical Concerns

**Smoothing scale $\sigma$.** The Hessian is computed on a Gaussian-smoothed image. Chen-Zhang note that a preliminary low-pass filter is necessary to reduce noise, and use $\sigma = 3$ on $32 \times 32$-pixel checker fields.

**Kernel size.** With $\sigma = 3$, a Gaussian kernel of size $(2N+1)^2$ where $N = 4\lfloor\sigma\rfloor$ spans $25 \times 25$.

**Hessian-determinant numerical stability.** The closed-form subpixel solve divides by $\det H$. Near $\det H = 0$ (weak saddles, small fields), the offset $(s, t)$ blows up. Chen-Zhang assume $(s, t) \in [-0.5, 0.5]^2$ around the integer candidate. As an implementation convention (not from the paper), candidates with $|\det H|$ below a threshold can be rejected.

**Sign-convention ambiguity in code.** Implementation advice (not from the sources): different libraries adopt different sign conventions ($S$ vs $-S$). Wiring a saddle-detector that expects "minima of $S$" to a downstream NMS that expects "maxima" produces silent zero detections. Standardise the sign at the API boundary.

**8-bit vs floating-point.** Implementation advice (not from the sources): computing the Hessian in 32-bit float (or computing the differential Gaussian kernels at higher precision and storing the result in float32) avoids the rounding artefacts that produce spurious saddle minima at low-contrast textures.

**Edge / blob exclusion.** $\det H \approx 0$ at edges and small along their dominant direction; this is the operator's natural edge suppressor. The Harris-penalised form (PuzzleBoard) subtracts $k\,\mathrm{tr}^2 H$ to suppress edge-like points where $\det H$ is only slightly negative but $|\mathrm{tr}\,H|$ is large; PuzzleBoard also applies a centrosymmetry check to remove further false detections (§4.1).

# Where it appears

The Hessian saddle response appears in the chessboard X-corner cluster as follows:

- [chen2005-xcorner](https://citeseerx.ist.psu.edu/viewdoc/download?doi=10.1.1.87.5833&rep=rep1&type=pdf) — original publication; introduces both the operator and the Taylor-expansion subpixel solve in one paper. Not yet a standalone atlas page (foundational reference cited from the pages below).
- [laureano-topological-chessboard](/atlas/laureano-topological-chessboard) — applies $S = I_{xx}I_{yy} - I_{xy}^2$ as the subpixel refinement step at vertices that have already passed the topology filter (§5, Eq. 4 of the paper).
- [puzzleboard](/atlas/puzzleboard) — uses $s = f_{xy}^2 - f_{xx}f_{yy} - k(f_{xx}+f_{yy})^2$ with $k = 1$ as the per-pixel saddle response in §4.1; refinement via $3 \times 3$ grayscale centroid rather than Taylor solve.
- [rochade](/atlas/rochade) — does not use the Hessian response for detection (it takes degree-$\geq 3$ nodes of a thinned edge graph as saddle points, §2.1); refinement is a cone-filtered quadratic fit (§2.2) instead of the Chen-Zhang Taylor solve.
- [chess-corners](/atlas/chess-corners) — discriminates X-junctions via the DFT 2nd-harmonic instead of the Hessian. Listed here as the alternative operator playing the same role; consult the page for the trade-off.

# References

1. D. Chen, G. Zhang. *A New Sub-Pixel Detector for X-Corners in Camera Calibration Targets.* WSCG Short Paper, 2005. [pdf](https://citeseerx.ist.psu.edu/viewdoc/download?doi=10.1.1.87.5833&rep=rep1&type=pdf)
2. L. Lucchese, S. K. Mitra. *Using saddle points for subpixel feature detection in camera calibration targets.* IEEE Asia-Pacific Conference on Circuits and Systems, 2002. (Direct precursor; uses morphological shrinking + intensity interpolation instead of the Hessian determinant.)
3. P. Stelldinger, N. Schönherr, J. Biermann. *PuzzleBoard: A New Camera Calibration Pattern with Position Encoding.* arXiv:2409.20127, 2024. (Harris-penalised form.)
4. G. T. Laureano, M. S. V. de Paiva, A. S. da Silva. *Topological Detection of Chessboard Pattern for Camera Calibration.* 2013. (Subpixel via Chen-Zhang Hessian solve at topology-filtered vertices.)
5. S. Placht et al. *ROCHADE: Robust Checkerboard Advanced Detection.* ECCV 2014. (Edge-graph detection; cone-filtered quadratic saddle fit for refinement.)

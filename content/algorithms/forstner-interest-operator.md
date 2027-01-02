---
title: "Förstner Interest Operator"
date: 2027-01-02
summary: "Selects image windows whose predicted point error is small and round, then locates a corner or the centre of a circular feature in each with one 2×2 least-squares solve and a covariance."
tags: ["classical", "keypoint-detection", "subpixel"]
domain: features
tasks: [corner-detection, feature-detection]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [structure-tensor, image-gradient, non-maximum-suppression]
failureModes: []
sources:
  primary: forstner1987-fast-operator
  references: [duda2018-accurate, geiger2012-automatic]
  notes: |
    Normal matrix N = sum g g^T (§1.1.2); w = det N / tr N and
    q = 4 det N / tr^2 N (defined through Eqs. 12 and 15); selection
    Eq. 19; corner system Eqs. 7a-7c; circle system Eqs. 9a-9c;
    covariance Eqs. 4, 10, 11, 8d. Gradient placement and re-centring are
    conventions; the displacement and the residual comparison are
    synthetic tests added for this page.
---

# Goal

Find distinct points in a grey image and locate each one to subpixel accuracy. The input is the image. The output is a list of points, each with a position and a covariance matrix. A point is either a corner, where edge elements intersect, or the centre of a circular feature such as a disc, ring or hole. The operator first selects windows by the predicted precision of a point in them, without knowing which of the two kinds they hold. It then solves one linear system per window, without iteration.

# Algorithm

Let $g(r, c)$ denote the grey level, with $r$ the row (downwards) and $c$ the column (to the right).
Let $\nabla g = (g_r, g_c)^T$ denote the image gradient.
Let $p = (r, c)^T$ denote a pixel position relative to the window centre.
Let $y = (r_0, c_0)^T$ denote the unknown point.
Let $\sum$ denote a sum over the window.
Let $\sigma_n^2$ denote the variance of the image noise, assumed constant over the image.

## Window selection

:::definition[Normal matrix]
The [structure tensor](/atlas/structure-tensor) of the window with unit weights.

$$
N = \sum \nabla g\,\nabla g^T =
\begin{bmatrix}
\sum g_r^2 & \sum g_r g_c \\
\sum g_r g_c & \sum g_c^2
\end{bmatrix},
\qquad \mu_1 \ge \mu_2 \ge 0 \text{ its eigenvalues.}
$$
:::

:::definition[Weight]
Large when the predicted error ellipse of the point is small.

$$
w = \frac{1}{\operatorname{tr} N^{-1}} = \frac{\det N}{\operatorname{tr} N} = \frac{\mu_1 \mu_2}{\mu_1 + \mu_2}.
$$
:::

:::definition[Roundness]
Equal to 1 for a circular error ellipse and to 0 on a straight edge.

$$
q = 1 - \left(\frac{\mu_1 - \mu_2}{\mu_1 + \mu_2}\right)^2 = \frac{4 \det N}{\operatorname{tr}^2 N} \in [0, 1].
$$
:::

It follows that $w = \tfrac14\, q \operatorname{tr} N$, and that $q = 1 - C$ with $C$ the [coherence](/atlas/structure-tensor#anisotropy-and-coherence). Both measures need only the trace and the determinant.

:::definition[Interest value]
Both measures are thresholded before non-maximum suppression.

$$
w^* =
\begin{cases}
w & \text{if } q > q_{\lim} \text{ and } w > w_{\lim}, \\
0 & \text{otherwise.}
\end{cases}
$$
:::

According to the paper, $q_{\lim}$ between 0.5 and 0.75 worked well in the authors' experiments. The semiaxis ratio of the error ellipse is $\sqrt{\mu_1 / \mu_2}$, which is 2.41 at $q = 0.5$, 2 at $q = 0.64$ and $\sqrt3$ at $q = 0.75$.

The preferred threshold on the weight is $w_{\lim} = 5\,w_{\mathrm{med}}$, with $w_{\mathrm{med}}$ the median of $w$ over all window positions. The reason given is that flat areas cover more than half of a normal image. The alternative $w_{\lim} = f\,w_{\mathrm{mean}}$, with $f$ from 0.5 to 1.5, depends on image content and noise.

## Location

:::definition[Corner point]
Each gradient defines an edge element, a line through its pixel normal to $\nabla g$. The point closest to all lines, weighted by $\lVert\nabla g\rVert^2$, minimises

$$
\Omega_c(y) = \sum \big(\nabla g^T (p - y)\big)^2,
$$

which gives

$$
N\,y = h_c, \qquad h_c = \sum \nabla g\,\nabla g^T p =
\begin{bmatrix}
\sum g_r^2\, r + \sum g_r g_c\, c \\
\sum g_r g_c\, r + \sum g_c^2\, c
\end{bmatrix}.
$$
:::

:::definition[Circle centre]
Each line is turned by 90°, so that it runs along $\nabla g$. With $t = (-g_c,\; g_r)^T$, the centre minimises

$$
\Omega_o(y) = \sum \big(t^T (p - y)\big)^2,
$$

which gives $N_o\,y = h_o$ with

$$
N_o =
\begin{bmatrix}
\sum g_c^2 & -\sum g_r g_c \\
-\sum g_r g_c & \sum g_r^2
\end{bmatrix},
\qquad
h_o =
\begin{bmatrix}
\sum g_c^2\, r - \sum g_r g_c\, c \\
-\sum g_r g_c\, r + \sum g_r^2\, c
\end{bmatrix}.
$$
:::

$N_o$ has the eigenvalues of $N$, so one selection serves both models.

:::warning
A single blurred corner is displaced along the bisector into its interior, not towards the tip. In a calculation on synthetic images, which is not a result of the paper, the mean displacement of a 90° corner was 0.14 px. Conditions: Gaussian blur of 1 px standard deviation, no noise, $11 \times 11$ pixel window, random rotation, corner within half a pixel of the window centre.

The displacement grows with the blur and for sharper corners, and shrinks in a larger window. Solving again does not remove it. An X-junction is free of it by symmetry.
:::

## Covariance

:::definition[Covariance of the point]
The variance factor comes from the residuals at the solution $\hat y$.

$$
s^2 = \frac{\Omega(\hat y)}{n - 2}, \qquad D(\hat y) = s^2 N^{-1} \;\text{(corner)}, \qquad D(\hat y) = s^2 N_o^{-1} \;\text{(circle)}.
$$
:::

Here $n$ is the number of gradient samples, an implementation convention for the redundancy of the two-parameter fit. With noise variance $\sigma_n^2$ in place of $s^2$, the semiaxes of the error ellipse are $\sigma_n / \sqrt{\mu_1}$ and $\sigma_n / \sqrt{\mu_2}$.

## Procedure

:::algorithm[Förstner point detection and location]
::input[Grey image; selection window size; $q_{\lim}$; suppression neighbourhood.]
::output[Points with position and covariance.]

1. Compute the gradient images $g_r$ and $g_c$.
2. Sum $g_r^2$, $g_c^2$ and $g_r g_c$ over a window at every position.
3. Compute $w$ and $q$ at every position.
4. Set $w^*$ from the thresholds $q_{\lim}$ and $w_{\lim}$.
5. Suppress the non-maxima of $w^*$ in a neighbourhood of at least $3 \times 3$ and keep the remaining windows.
6. Solve $N y = h_c$ or $N_o y = h_o$ once in each window.
7. Compute $s^2$ and the covariance of the point.
:::

For feature-based matching the authors found selection windows of $5 \times 5$ or $7 \times 7$ pixels satisfactory in all cases, and name no data set. A triangle or Gaussian filter may replace the box filter of step 2, to obtain unique and stable maxima at step edges. For location the paper names windows between $5 \times 5$ and $16 \times 16$ pixels.

## Choosing between the two models

The paper does not address the classification of the selected points. Step 6 gives a residual sum for each model, $\Omega_c(\hat y_c)$ and $\Omega_o(\hat y_o)$, and the smaller one marks the better fit.

The comparison needs a window that is large against the blur, because a blurred corner tip looks like a circular arc. In the synthetic test of the warning above, the circle model had the smaller residual for every 90° corner in a $7 \times 7$ window and for about 2 % of them in an $11 \times 11$ window.

If the kind of feature is known, as for calibration targets, solve only that model. The wrong model can miss the point by several pixels.

```mermaid
flowchart TB
    A["window sums N"] --> B["thresholds on q and w,<br/>suppression of w*"]
    B --> C["corner<br/>N y = h_c"]
    B --> D["circle centre<br/>N_o y = h_o"]
```

# Implementation

Both location solutions and their residuals for one square window, in Rust:

```rust
#[derive(Debug, Clone, Copy)]
pub struct Location { pub r: f64, pub c: f64, pub omega: f64 } // r, c from the window centre

/// `win` holds m×m grey levels (m ≥ 2), row by row. Returns [corner, circle centre].
pub fn locate(win: &[f64], m: usize) -> Option<[Location; 2]> {
    let mid = (m as f64 - 1.0) / 2.0;
    let (mut a, mut b, mut d) = (0.0, 0.0, 0.0); // sums of gr², gr·gc, gc²
    let (mut hc, mut ho) = ([0.0; 2], [0.0; 2]); // right-hand sides
    let (mut lc, mut lo) = (0.0, 0.0); // observation terms of Ω
    for i in 0..m - 1 {
        for j in 0..m - 1 {
            let k = i * m + j;
            let (p, q, s, t) = (win[k], win[k + 1], win[k + m], win[k + m + 1]);
            let (gr, gc) = ((s + t - p - q) / 2.0, (q + t - p - s) / 2.0);
            let (r, c) = (i as f64 + 0.5 - mid, j as f64 + 0.5 - mid);
            let u = gr * r + gc * c; // ∇g·p, edge element
            let v = -gc * r + gr * c; // t·p, slope element
            (a, b, d) = (a + gr * gr, b + gr * gc, d + gc * gc);
            hc = [hc[0] + gr * u, hc[1] + gc * u];
            ho = [ho[0] - gc * v, ho[1] + gr * v];
            (lc, lo) = (lc + u * u, lo + v * v);
        }
    }
    let (tr, det) = (a + d, a * d - b * b); // N and N_o share both
    if det <= 1e-12 * tr * tr {
        return None; // flat window, or a single gradient direction
    }
    let fit = |r: f64, c: f64, l: f64, h: [f64; 2]| {
        Location { r, c, omega: (l - r * h[0] - c * h[1]).max(0.0) }
    };
    Some([
        fit((d * hc[0] - b * hc[1]) / det, (a * hc[1] - b * hc[0]) / det, lc, hc),
        fit((a * ho[0] + b * ho[1]) / det, (b * ho[0] + d * ho[1]) / det, lo, ho),
    ])
}
```

The function returns `None` for a flat window and for a straight edge along a grid axis or diagonal. At other edge angles, sampling leaves $\det N$ slightly positive and $q$ close to 0, which $q_{\lim}$ rejects. The residual count is $n = (m-1)^2$.

The following points are implementation conventions that the paper does not state.

- The gradient is the mean of the two row and column differences of each $2 \times 2$ cell, placed at the cell centre. The paper's implementation uses the Roberts differences for selection; with those, $w$ doubles and $q$ is unchanged.
- Coordinates are summed relative to the window centre. A solution outside the window is rejected.
- In a constant window $\operatorname{tr} N = 0$, and $w$ and $q$ are set to 0. On synthetic or saturated images the median of $w$ can be zero, so an absolute floor is needed.
- Re-centring the window on the rounded estimate and solving once more reduces the error of an off-centre feature.
- Equal maxima need a tie rule, windows that return the same point are merged, and windows that leave the image are skipped.

# Remarks

- Selection is linear in the number of pixels, and a recursive box filter makes its cost independent of the window size. Location is one $2 \times 2$ solve per window.
- The paper reports no location error in pixels, no ground truth and no repeatability. Its real-image test is qualitative: 32 windows on one image of toy blocks, with located points visibly closer to the corners than the window centres.
- Apparent junctions from occlusion are reported as corners. The paper lists low weight for repetitive patterns as a requirement but does not treat it.
- The covariance is not a calibrated error bar. The gradient noise enters a residual multiplied by the distance of the pixel from the point, which the weights ignore, and at a blurred edge the residuals also contain model misfit. Use the covariance as a relative weight and for the shape of the ellipse.
- The "Förstner" baseline of [localized Radon corners](/atlas/duda-radon-corners) is OpenCV's iterative `cornerSubPix`. The 1987 operator selects its own windows and solves once.
- The corner system is algebraically identical to the subpixel refinement (Eq. 3) of the [Geiger chessboard detector](/atlas/geiger-chessboard-detector).

# References

1. W. Förstner, E. Gülch. *A Fast Operator for Detection and Precise Location of Distinct Points, Corners and Centres of Circular Features.* ISPRS Intercommission Conference on Fast Processing of Photogrammetric Data, Interlaken, 1987. [PDF](https://www.ipb.uni-bonn.de/pdfs/Forstner1987Fast.pdf)
2. A. Duda, U. Frese. *Accurate Detection and Localization of Checkerboard Corners for Calibration.* British Machine Vision Conference (BMVC), 2018. [PDF](https://bmvc2018.org/contents/papers/0508.pdf)
3. A. Geiger, F. Moosmann, Ö. Car, B. Schuster. *Automatic Camera and Range Sensor Calibration Using a Single Shot.* IEEE ICRA, 2012. [PDF](https://www.cvlibs.net/publications/Geiger2012ICRA.pdf)

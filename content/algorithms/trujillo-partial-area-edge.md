---
title: "Partial-Area Subpixel Edge Location"
date: 2026-12-13
summary: "Subpixel edge localisation from an acquisition model rather than a gradient maximum: each pixel value is the area-weighted mix of the two intensities either side of the edge, so three column sums of a 5x3 window, together with two three-pixel corner averages that give the side intensities, determine in closed form the edge position, orientation, curvature and intensity step. Variants handle smoothed images, nearby edges (floating column limits) and high noise (iterative restoration)."
tags: ["subpixel", "classical"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-gradient, convolution]
failureModes: []
sources:
  primary: trujillo2013-partial-area
  notes: |
    Partial-area hypothesis $F_{ij} = (A S_A + B S_B)/h^2$ (§2); first-order
    window solution (Eq. 2-6), second-order with curvature (Eq. 7-9),
    octant handling (Eq. 10-12), smoothed variant (Eq. 13-15), floating
    limits for nearby edges (Eq. 16-20), iterative restoration (§6).
    Drafted from the research note, which was made from the authors'
    accepted manuscript (not the typeset journal article); equation and
    table numbers are those of the manuscript. Accuracy figures are the
    authors' own; competitors were not re-run, each comparison reproduces
    the competitor's published experiment.
---

# Goal

Given a grayscale image $F$ and a set of pixels crossed by an edge, estimate for each of them the subpixel position of the edge, its orientation, its curvature, and the two intensities $A$ and $B$ on either side (so that $|A-B|$ is the intensity step, or contrast). The method does not assume that the image is a continuous differentiable function whose gradient maximum marks the edge; it assumes the edge is a discontinuity and that each pixel integrates the intensity over its square footprint of side $h$. The edge pixels and the working octant are chosen first with an ordinary derivative-mask gradient test, so the method refines edge positions rather than detecting edges from scratch.

# Algorithm

Let $F_{ij}$ denote the pixel at column $i$, row $j$, and $h$ the pixel side. Let $A$ and $B$ denote the intensities on the two sides of the edge, and $S_A$, $S_B$ the pixel areas on each side, $S_A + S_B = h^2$.

:::definition[Partial-area hypothesis]
A pixel crossed by the edge takes the area-weighted mixture of the two side intensities (§2):

$$
F_{ij} = \frac{A\,S_A + B\,S_B}{h^2}.
$$

The more closely real pixel values obey this model, the more accurate the estimates; the paper states this as the premise of the method (§1).
:::

## First-order model

Take an edge $y = a + b x$ in coordinates centred on pixel $(i,j)$, with slope in $[0,1]$ (first octant). The $y$ axis points up, opposite to the row index $j$, and $A$ is the intensity below the edge (rows $j+1, j+2$), $B$ the one above (Fig. 3); the edge therefore crosses column $i$ at row $j - a$. Use a $5 \times 3$ window (five rows, three columns). The three column sums are

$$
S_L = \sum_{n=j-2}^{j+2} F_{i-1,n},\quad
S_M = \sum_{n=j-2}^{j+2} F_{i,n},\quad
S_R = \sum_{n=j-2}^{j+2} F_{i+1,n},
$$

and each is linear in the area under the line within its column (Eq. 2, 3): $S_L = 5B + (A-B)L/h^2$, with the column areas

$$
L = a h - b h^2 + \tfrac{5}{2} h^2,\quad
M = a h + \tfrac{5}{2} h^2,\quad
R = a h + b h^2 + \tfrac{5}{2} h^2 .
$$

Five rows are needed so that the edge crosses the window from its left to its right side. Solving the three linear equations for $a$ and $b$ gives, with $h = 1$ (§3.1),

$$
a = \frac{2 S_M - 5(A+B)}{2(A-B)},\qquad
b = \frac{S_R - S_L}{2(A-B)}.
$$

The side intensities are averages of three corner pixels of the window (Eq. 4):

$$
A = \tfrac13\,(F_{i,j+2} + F_{i+1,j+2} + F_{i+1,j+1}),\qquad
B = \tfrac13\,(F_{i-1,j-1} + F_{i-1,j-2} + F_{i,j-2}).
$$

The subpixel position is the point $(0, a)$, a vertical offset from the pixel centre (Eq. 5). The normal is

$$
\mathbf{N} = \frac{A-B}{\sqrt{1+b^2}}\,[\,b,\,-1\,],
$$

whose magnitude equals the intensity change (Eq. 6).

## Second-order model and curvature

Replace the line by a parabola $y = a + b x + c x^2$. The column areas become (Eq. 7)

$$
L = a h - b h^2 + \tfrac{13}{12} c h^3 + \tfrac52 h^2,\quad
M = a h + \tfrac{1}{12} c h^3 + \tfrac52 h^2,\quad
R = a h + b h^2 + \tfrac{13}{12} c h^3 + \tfrac52 h^2,
$$

and with $h = 1$ (Eq. 8)

$$
c = \frac{S_L + S_R - 2 S_M}{2(A-B)},\quad
b = \frac{S_R - S_L}{2(A-B)},\quad
a = \frac{2 S_M - 5(A+B)}{2(A-B)} - \frac{c}{12}.
$$

Position, intensity step and normal are computed as in the first-order case, and the curvature at $x = 0$ is (Eq. 9)

$$
K = \frac{2c}{(1+b^2)^{3/2}}.
$$

The first-order model is the special case $c = 0$. The paper recommends restricting to first order when the edge type is known in advance, for example in camera calibration with lines, because of possible noise or artifacts in the second-order term (§3.2).

## Choice of window by gradient direction

A preliminary gradient with ordinary derivative masks selects edge pixels and the window orientation (§3.3). Pixel $(i,j)$ is crossed by an edge with slope in $[-1,1]$ if

$$
|f_y(i,j)| > |f_x(i,j)| \quad\text{and}\quad |f_y(i,j-1)| \le |f_y(i,j)| \ge |f_y(i,j+1)|.
$$

For slope in $[-1,1]$ the window is the vertical $5\times3$ one and the position is a vertical offset. For $|\text{slope}| > 1$ the window is rotated to $3 \times 5$, the column sums become row sums, the curve is $x = a + b y + c y^2$, the position is the point $(a, 0)$ (a horizontal offset), and the test uses $f_x$ along the rows: $|f_x(i-1,j)| \le |f_x(i,j)| \ge |f_x(i+1,j)|$ with $|f_x| > |f_y|$.

For slope in $[-1,1]$ the corner pixels for $A$ and $B$ are mirrored with a sign $m$, $m = +1$ if $f_x f_y > 0$ and $m = -1$ if $f_x f_y < 0$ (Eq. 10, 11):

$$
A = \tfrac13\,(F_{i,j+2} + F_{i+m,j+2} + F_{i+m,j+1}),\qquad
B = \tfrac13\,(F_{i-m,j-1} + F_{i-m,j-2} + F_{i,j-2}).
$$

The curvature sign is made consistent with $K = 2 c\, n/(1+b^2)^{3/2}$, $n = +1$ if $f_y > 0$ and $n = -1$ if $f_y < 0$ (Eq. 12).

## Noisy images: smoothing and restoration

*Low noise (§4).* The image is smoothed with a symmetric $3 \times 3$ mask with centre coefficient $a_{00}$, edge-neighbour coefficient $a_{01}$ and corner coefficient $a_{11}$, $a_{00} > a_{01} > a_{11} > 0$ and $a_{00} + 4a_{01} + 4a_{11} = 1$, giving $G = K * F$. The aim is to recover the edge features of $F$ from $G$ alone. Column sums are taken in $G$ over seven pixels, the side columns shifted by $m$ rows along the slope ($S_L = \sum_{k=-3+m}^{3+m} G_{i-1,j+k}$, $S_M = \sum_{k=-3}^{3} G_{i,j+k}$, $S_R = \sum_{k=-3-m}^{3-m} G_{i+1,j+k}$; the shift is why $m$ appears in $b$), the analysis window becomes $9 \times 3$, and Eq. 13-14 rewrite the column sums with the mask coefficients. The solution (§4.1, $h=1$) is

$$
c = \frac{S_L + S_R - 2 S_M}{2(A-B)}\ (\text{or } 0),\quad
b = m + \frac{S_R - S_L}{2(A-B)},\quad
a = \frac{2 S_M - 7(A+B)}{2(A-B)} - \frac{(1 + 24 a_{01} + 48 a_{11})\,c}{12},
$$

and the side intensities come from the smoothed image (Eq. 15):

$$
B = \tfrac13\,(G_{i-m,j-3} + G_{i-m,j-4} + G_{i,j-4}),\qquad
A = \tfrac13\,(G_{i,j+4} + G_{i+m,j+4} + G_{i+m,j+3}).
$$

Position, normal and curvature then follow from Eq. 5, 6, 12.

*High noise (§6).* A single smoothing pass is "obviously not so accurate" at high noise, so detection is iterated with restoration:

1. Smooth $F_0$ with a $3\times3$ mask to get $G_0$ and run the smoothed-image detector, each edge pixel using its own neighbourhood.
2. At every edge pixel, synthesise a $9\times3$ subimage containing a perfect edge with the estimated position, orientation, curvature and step.
3. Combine all subimages into $F_1$. A counter image $C$ counts the subimages covering each pixel and an intensity image $I$ accumulates their values; $F_1 = G_0$ where $C = 0$ and $F_1 = I/C$ where $C > 0$. The middle column of each subimage receives a higher weight to speed up restoration (the weight value is not stated).
4. Repeat detection on $F_n$ for very noisy images.

For perfect edges, as defined by the hypothesis, $F_n = F_0$ at every iteration, regardless of orientation, subpixel position or intensity (§6.3). The cost per detection is $14N + 53N_p$ additions and $13N + 12N_p$ multiplications, and each restoration iteration adds $N + 190N_p$ additions and $400N_p$ multiplications, with $N$ the number of pixels and $N_p$ the number of edge pixels (§6.5).

## Nearby edges: floating limits

When a second edge lies inside the window, the column sums are truncated at the minimum of the derivative within each column (§5.1). Let $l_1..l_2$, $m_1..m_2$, $r_1..r_2$ be the limits of the left, middle and right columns. The side intensities then come from pixels at those limits, for positive slope (Eq. 16)

$$
B = \tfrac12\,(G_{i-1,j+l_1} + G_{i,j+m_1}),\qquad
A = \tfrac12\,(G_{i,j+m_2} + G_{i+1,j+r_2}),
$$

and the solution becomes (Eq. 20)

$$
\begin{aligned}
c &= \frac{S_L + S_R - 2 S_M}{2h(A-B)} + \frac{A(2m_2 - l_2 - r_2) - B(2m_1 - l_1 - r_1)}{2h(A-B)},\\
b &= \frac{S_R - S_L}{2(A-B)} + \frac{A(l_2 - r_2) - B(l_1 - r_1)}{2(A-B)},\\
a &= \frac{2 S_M - (1+2m_2)A - (1-2m_1)B}{2(A-B)}\,h - \frac{c\,h^2\,(1 + 24a_{01} + 48a_{11})}{12}.
\end{aligned}
$$

For extremely close edges, where the derivative at the section minimum is not zero and values beyond it are very high, an intermediate subimage of at most $11 \times 5$ is built from the original image with the upper edge removed (pixels above those used for $B$ set to $B$), smoothed, and the method is applied there (§5.2).

# Implementation

The first-order estimate from an unsmoothed $5\times3$ window, first octant (slope in $[0,1]$, $m=+1$), $h=1$:

```rust
/// Row-major grayscale image; (i, j) = (column, row). y points up (towards smaller j), so
/// the edge crosses column i at row j - a; A is the side below the edge (larger j).
/// Returns (a, b, step, normal) for the edge y = a + b x about pixel (i, j).
fn partial_area_first_order(
    img: &[f32], w: usize, i: usize, j: usize,
) -> Option<(f32, f32, f32, [f32; 2])> {
    let f = |di: isize, dj: isize| -> f32 {
        img[(j as isize + dj) as usize * w + (i as isize + di) as usize]
    };
    // Column sums over rows j-2..=j+2 at columns i-1, i, i+1.
    let col = |di: isize| (-2..=2).map(|dj| f(di, dj)).sum::<f32>();
    let (s_l, s_m, s_r) = (col(-1), col(0), col(1));

    // Side intensities from three window-corner pixels each (Eq. 4).
    let a_hi = (f(0, 2) + f(1, 2) + f(1, 1)) / 3.0;
    let b_lo = (f(-1, -1) + f(-1, -2) + f(0, -2)) / 3.0;

    let step = a_hi - b_lo;
    if step.abs() < 1e-6 { return None; } // estimates divide by A - B
    let a = (2.0 * s_m - 5.0 * (a_hi + b_lo)) / (2.0 * step);
    let b = (s_r - s_l) / (2.0 * step);
    // Normal N = (A-B)/sqrt(1+b^2) [b, -1]; |N| = |A-B|.
    let k = step / (1.0 + b * b).sqrt();
    Some((a, b, step, [k * b, -k]))
}
```

The subpixel position is the point $(0, a)$ relative to the pixel centre. The caller must have selected pixel $(i,j)$ with the gradient test above, must ensure the window lies inside the image, and must map other octants onto this one (mirror with $m$, or rotate to the $3\times5$ window). The second-order variant adds $c = (S_L + S_R - 2S_M)/(2(A-B))$, shifts $a$ by $-c/12$, and returns $K = 2c/(1+b^2)^{3/2}$.

# Remarks

- *Validity conditions (§3.4).* The window gives valid estimates when the edge can be approximated by a second-order curve, no other edge lies within the window, and the intensity on both sides is homogeneous. The first fails at corners and high-curvature edges, the second near close edges (handled by the floating limits), the third in highly textured areas.
- *Curvature limit (Appendix A).* For a circular edge of radius $R$, the edge can fail to cross the window from left to right when $R < R_{\min} = \tfrac{25}{4}\sqrt{2}\,h \approx 8.84\,h$. The error occurs only where the edge orientation at the vertical centre of the pixel is close to $45^\circ$; for radii between 5 pixels and $R_{\min}$ the fraction of pixels that can be affected is below 10% (assuming the crossing offset uniform on $[-h/2, h/2]$ and the tangent angle uniform on $[0, \pi/4]$).
- *Exactness claim.* The paper claims that position, orientation, curvature and contrast can be determined exactly for ideal straight or circular edges. Its own ideal-circle table does not show exact zeros: for a circle of radius 20 (intensity 0 outside, 255 inside, Table 1) the intensity error is 0.0 (average and maximum), the orientation error is 0.05 average and 0.17 maximum (degrees, per the text), the position error is 0.001% average and 0.006% maximum, and the estimated radius is 19.98 on average (range 19.96 to 19.98). Appendix A also states the method may not be exact at very high curvature. For comparison on the same circle, the traditional mask with $\alpha = 0.5$ has an intensity error of 6.34 average and 17.2 maximum and an orientation error of 0.80 and 1.70; a second-derivative mask gives radius 28.32 (range 12.49 to 32.45), and an analytic fit gives 24.32 (range 15.69 to 25.43).
- *Competitor comparisons.* In §7 the authors reproduce each competitor's published experiment and compare with the figures reported in that competitor's paper; the competitors were not re-run, and all numbers below are the authors' own.
  - Bin et al. (§7.1): ideal circle of radius 100 pixels, Gaussian noise with variance 1% of the edge contrast. Maximum position error 0.2300 pixel for Bin et al.; 0.0392 pixel for one iteration of the proposed method (an 82.9% reduction), with an average of 0.0132 pixel.
  - Da and Zhang (§7.2, Tables 4-5, error in the paper's units, apparently pixels): circle of radius 10 with $3\times3$ averaging, RMS 0.0259 (Da and Zhang) against 0.0297 for one iteration and 0.0210 for ten at 0% noise; at 3.16% noise 0.0333 against 0.0549 and 0.0318. The paper reports the RMS reduced by 18.9% (no noise) and 4.5% (3.16% noise) with ten iterations. For a blurred, noisy straight edge, RMS at 0% noise is 0.0416 (Da and Zhang) against 0.0100 and 0.0009; at 3.16% noise 0.0428 against 0.0518 and 0.0306 (reductions of 97.8% and 28.5% with ten iterations). With a single iteration the proposed method is therefore worse than Da and Zhang on the circle at every noise level.
  - Ye et al. (§7.3, Tables 6-7, straight edge): at 0% noise the proposed RMS is 0.0000 against 0.0029; at 20% noise the RMS is 0.0953 (Ye et al.) against 0.0263 and 0.0128 for one and ten iterations (an 86.5% improvement). At 10% noise Ye et al. have the lower RMS than the ten-iteration result (0.0032 against 0.0056). For a blurred edge, Ye et al. are better without noise (RMS 0.0010 against 0.0076 and 0.0050), and at 20% noise the ten-iteration RMS is reduced by 63.9% and the maximum by 87.5%.
  - Hermosilla et al. (§7.4): printed and scanned circle of fitted radius 15.66 pixels. The proposed method gives RMS position error 0.2387 pixel (0.0152 mm) after one iteration and 0.1684 pixel (0.0107 mm) after twenty, against a mean location error of 0.1700 mm reported for Hermosilla et al.; the paper claims 93.7% reduction in location error and 87.0% in orientation. Their orientation error is a difference of cosines (reported in mm), and the paper gives no unit for its own orientation error, so the 87.0% figure cannot be checked as like-for-like.
- *Real images.* For a camera photograph of a printed disk (§7.5, fitted radius 24 pixels) the RMS position error falls from 0.2514 pixel after one iteration to 0.2086 after 100, and the orientation RMS from 5.419 to 2.706 degrees: orientation errors of several degrees, larger than in the synthetic tests. On the REVIEW retinal-vessel benchmark (§7.6) the paper reports a lower standard deviation of the diameter error than the other automatic methods on both sets, the metric chosen because a constant bias can be corrected.
- *Numerical sensitivity.* Every estimate divides by $A-B$, so low-contrast edges amplify errors, and $A$, $B$ are averages of only three pixels each. The curvature depends on the second difference $S_L + S_R - 2S_M$ and so amplifies noise further, which is why first order is recommended when the edges are known to be straight.
- *Cost.* Detection is linear in the number of pixels plus the number of edge pixels; each restoration iteration adds a further cost linear in $N$ and $N_p$, and the paper recommends a small number of iterations when noise is very high (§6.5).

# References

1. A. Trujillo-Pino, K. Krissian, M. Alemán-Flores, D. Santana-Cedrés. *Accurate subpixel edge location based on partial area effect.* Image and Vision Computing, 31(1), 2013. DOI [10.1016/j.imavis.2012.10.005](https://doi.org/10.1016/j.imavis.2012.10.005)

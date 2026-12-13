---
paper_id: trujillo2013-partial-area
title: "Accurate subpixel edge location based on partial area effect"
authors: ["A. Trujillo-Pino", "K. Krissian", "M. Alemán-Flores", "D. Santana-Cedrés"]
year: 2013
url: https://accedacris.ulpgc.es/server/api/core/bitstreams/6fa8677b-a0bf-429d-aca6-d87b2b3a2b5b/content
created: 2026-12-13
relevant_atlas_pages: [canny-edge-detector, image-gradient, non-maximum-suppression, convolution]
---

# Setting

Subpixel estimation of edge position, orientation, curvature and the intensity step ("contrast") on grayscale images.
Input: a grayscale image `F` (pixel intensities); the pixels crossed by an edge are first found with an ordinary
derivative-mask gradient test (§3.3). Output, per edge pixel: subpixel position (a vertical or horizontal offset from the pixel centre,
Eq. 5), normal vector whose magnitude is the intensity change `A - B` (Eq. 6), and curvature `K` (Eq. 9/12), plus the two side
intensities `A`, `B` (§3.1). The paper claims exact recovery for ideal straight or circular edges (abstract; §8); on its ideal radius-20 circle the errors are small but nonzero (Table 1, §3.4), and Appendix A notes it may not be exact at very high curvature and
treats noise (§4, §6) and nearby edges (§5) as extensions. Sampled in a square pixel grid of side `h`.

# Core idea

Instead of assuming the image is a continuous differentiable function and looking for gradient maxima, the paper assumes an edge is a
discontinuity and each pixel value is the area-weighted mix of the two intensities it covers: `F_ij = (A S_A + B S_B)/h^2`,
with `S_A + S_B = h^2` (§2). For an edge `y = a + b x` (first order) or `y = a + b x + c x^2` (second order) in the first octant
(slope in [0,1] at x = 0), a 5x3 window centred on the pixel has column sums `S_L, S_M, S_R` that are linear in the areas under the
curve in each column (Eq. 2, 3, 7). Solving these three linear equations gives `a`, `b`, `c` in closed form given the side intensities
`A`, `B`, which are estimated from three corner pixels each (Eq. 4). Position, normal and curvature follow from `a, b, c`
(Eq. 5, 6, 9). With smoothing (§4) the column sums are taken in the smoothed image `G` over longer columns and the
equations are rewritten with the smoothing-kernel weights (Eq. 13-15); with nearby edges (§5) the column limits float to the
minima of the derivative (Eq. 16-20); with high noise (§6) the detected features are used to synthesize ideal 9x3 subimages that
are averaged into a restored image `F_1`, `F_2`, ..., and detection is repeated on `F_n`.

## First-order model (§3.1, Eq. 2-6)

Edge `y = a + b x`, coordinates centred on pixel (i, j). Pixel value `F(i,j) = B + (A-B) P_ij / h^2` where `P_ij` is the area
under the line within the pixel (§3.1). Window 5x3; column sums
`S_L = sum_{n=j-2}^{j+2} F_{i-1,n} = 5B + (A-B) L / h^2`, and likewise `S_M` (column i), `S_R` (column i+1) (Eq. 2).
Column areas: `L = a h - b h^2 + (5/2) h^2`, `M = a h + (5/2) h^2`, `R = a h + b h^2 + (5/2) h^2` (Eq. 3).
Solution: `a = (2 S_M - 5 (A+B)) h / (2 (A-B))`, `b = (S_R - S_L) / (2 (A-B))` (§3.1, unnumbered).
Side intensities from three window-corner pixels each: `A = (F_{i,j+2} + F_{i+1,j+2} + F_{i+1,j+1}) / 3`,
`B = (F_{i-1,j-1} + F_{i-1,j-2} + F_{i,j-2}) / 3` (Eq. 4).
Subpixel position: the point `(0, a)`, a vertical distance from the pixel centre (Eq. 5). Normal
`N = (A-B)/sqrt(1+b^2) [b, -1]`, magnitude equals the intensity change (Eq. 6).

## Second-order model (§3.2, Eq. 7-9)

Edge `y = a + b x + c x^2`. Column areas: `L = a h - b h^2 + (13/12) c h^3 + (5/2) h^2`, `M = a h + (1/12) c h^3 + (5/2) h^2`,
`R = a h + b h^2 + (13/12) c h^3 + (5/2) h^2` (Eq. 7). With h = 1:
`c = (S_L + S_R - 2 S_M) / (2 (A-B))`, `b = (S_R - S_L) / (2 (A-B))`, `a = (2 S_M - 5 (A+B)) / (2 (A-B)) - c/12` (Eq. 8).
Position, intensity change and normal are the same as in the linear case (Eq. 5, 4, 6); curvature at x = 0:
`K = 2c / (1 + b^2)^{3/2}` (Eq. 9). First order is the special case c = 0 (§3.2). The paper states the second-order window does not
always see the edge cross from left to right, with the failure analysed in Appendix A (§3.2).
The paper recommends restricting to first-order edges when the edge type is known a priori, e.g. camera calibration, "where corner are located using line" detection, because of possible noise or artifacts (§3.2).

## Generalisation to all octants (§3.3, Eq. 10-12)

For slope in [-1, 1], `A` and `B` use the opposite window corners, with sign `m = +1` if `f_x f_y > 0`, `m = -1` if `f_x f_y < 0` (Eq. 10, 11):
`A = (F_{i,j+2} + F_{i+m,j+2} + F_{i+m,j+1}) / 3`, `B = (F_{i-m,j-1} + F_{i-m,j-2} + F_{i,j-2}) / 3`.
Curvature sign is made consistent: `K = 2 c n / (1 + b^2)^{3/2}` with `n = +1` if `f_y > 0`, `-1` if `f_y < 0` (Eq. 12).
For |slope| > 1 the window is rotated (3x5), column sums become row sums, the curve is `x = a + b y + c y^2`, position is `(a, 0)`
(horizontal offset), and `A`, `B` use the analogous rotated corner formulas (§3.3).
Edge pixels are found by a preliminary gradient with ordinary derivative masks: pixel (i, j) is crossed by an edge with slope in
[-1, 1] if `|f_y(i,j)| > |f_x(i,j)|` and `|f_y(i,j-1)| <= |f_y(i,j)| >= |f_y(i,j+1)|` (§3.3). (Note: the manuscript's
condition for |slope| > 1 is printed as `|f_y(i+1,j)| <= |f_y(i,j)| >= |f_y(i+1,j)|`, i.e. `f_y` where the symmetric
analogue would use `f_x`, and `(i+1,j)` on both sides where the left term should be `(i-1,j)`; the intended test is presumably `|f_x(i-1,j)| <= |f_x(i,j)| >= |f_x(i+1,j)|`; reproduced as printed, apparent typos.)

## Window and limits construction

- Fixed window, unsmoothed: 5 rows x 3 columns for slope in [-1,1] (§3.1); five rows are needed so the edge crosses the window from left to right (§3.1, paraphrase).
- Conditions for the window to be valid in real images (§3.4): the edge is approximable by a second-order curve; there is no other edge within the window; the intensity on both sides is homogeneous. The paper says the first fails at corners/high-curvature edges, the second near close edges, the third in highly textured areas.
- After 3x3 smoothing the columns lengthen to 7 pixels (k from -3+m to 3+m etc.) and the analysis window becomes 9x3 (§5 intro: "each 9×3 subimage").
- Floating limits for nearby edges (§5.1): column sums run from `l1..l2` (left), `m1..m2` (middle), `r1..r2` (right), set by the pixels "where the derivatives are minimum within" the corresponding column.
- Very close edges (§5.2): an auxiliary 11x5 subimage is generated.

## Smoothed-image variant, low noise (§4, Eq. 13-15)

Smoothing mask `K` (3x3, symmetric) with coefficients `a00 (centre), a01 (4-neighbours), a11 (corners)`, `a00 > a01 > a11 > 0`
and `a00 + 4 a01 + 4 a11 = 1` (§4). `G = K * F`. The aim is to get edge features of `F` using only `G` (§4).
Column sums over `G`: `S_L = sum_{k=-3+m}^{3+m} G_{i-1,j+k} = (a00 + 2 a01)(L_{-1} + A + B) + (a01 + 2 a11)(L_{-2} + L_0 + 2(A+B))`,
`S_M` and `S_R` analogous with `M_{0}, M_{-1}, M_{1}` and `R_{1}, R_0, R_2` (Eq. 13). (The manuscript prints the `S_M` sum as
`G_{i-1,j+k}`, a typo for `G_{i,j+k}`: the M_i it expands into are sums of F_{i,j+k}, and the §5.1 floating-limit form prints S_M = sum G_{i,j+k}.) Partial column sums `L_i, M_i, R_i` in
terms of areas `Q_i, P_i, T_i` (Eq. 13-14): `Q_i = a h + b i h^2 + c h^3 (1/12 + i^2) + ((5+2m)/2) h^2`,
`P_i = a h + b i h^2 + c h^3 (1/12 + i^2) + (5/2) h^2`, `T_i = a h + b i h^2 + c h^3 (1/12 + i^2) + ((5-2m)/2) h^2`.
Coefficients (h = 1): `c = 0` (first order) or `(S_L + S_R - 2 S_M)/(2(A-B))` (second order);
`b = m + (S_R - S_L)/(2(A-B))`; `a = (2 S_M - 7(A+B)) / (2(A-B)) - (1 + 24 a01 + 48 a11) c / 12` (§4.1).
Final features computed with Eq. 5, 6, 12 (§4.1). Side intensities from the smoothed image:
`B = (G_{i-m,j-3} + G_{i-m,j-4} + G_{i,j-4}) / 3`, `A = (G_{i,j+4} + G_{i+m,j+4} + G_{i+m,j+3}) / 3` (Eq. 15).
For `|G_y| < |G_x|` the scheme is symmetrical (§4.1).

## Nearby edges (§5)

Floating limits make the sums stop near the minimum of the cross-section between the edges (§5.1, Fig. 14). Side intensities for positive slope:
`B = (G_{i-1,j+l1} + G_{i,j+m1}) / 2`, `A = (G_{i,j+m2} + G_{i+1,j+r2}) / 2` (Eq. 16); for negative slope
`B = (G_{i,j+m1} + G_{i+1,j+r1}) / 2`, `A = (G_{i-1,j+l2} + G_{i,j+m2}) / 2` (§5.1).
Generalised column area/sums: `P_{i,s,t} = int_{(i-1/2)h}^{(i+1/2)h} (a + b x + c x^2 + (t + 1/2) h) dx` (Eq. 17),
`M_{i,s,t} = (1/h^2)(A-B) P_{i,s,t} + B (t - s + 1)` (Eq. 18), and `S_{i,s,t}` (smoothed sum, Eq. 19) expressed with `a00, a01, a11`.
Solution (Eq. 20):
`c = (S_L + S_R - 2 S_M)/(2h(A-B)) + [A(2 m2 - l2 - r2) - B(2 m1 - l1 - r1)] / (2h(A-B))`,
`b = (S_R - S_L)/(2(A-B)) + [A(l2 - r2) - B(l1 - r1)] / (2(A-B))`,
`a = [2 S_M - (1 + 2 m2) A - (1 - 2 m1) B] h / (2(A-B)) - c h^2 (1 + 24 a01 + 48 a11)/12`.
Extremely close edges (§5.2): when the derivative at the section minimum is not zero and values past it are very high (Fig. 15d), the intermediate
intensity `B` is read from the original (unsmoothed) image, and an intermediate subimage `F'` of maximum size 11x5 is built that is
identical to `F` except that pixels above those used for `B` are set to `B` ("the upper edge removed", §5.2); `F'` is smoothed to `G'` and the method
is applied there (§5.2, Fig. 16d-e).

## Noise-handling iterative restoration (§6)

1. Smooth `F_0` with a 3x3 mask to get `G_0` (§6.1). 2. Run the §4-§5 detector on `G_0`, each edge pixel using its own neighbourhood (§6.1).
3. At every edge pixel, generate a 9x3 synthetic subimage containing a perfect edge from the estimated position, orientation, curvature and
step (§6.1, Fig. 18d). 4. Combine all subimages into `F_1` (§6.1). Implementation (§6.2): a counter image `C` (number of subimages covering each pixel) and an
intensity image `I` (cumulative intensity); at the end `F_1 = G_0` where `C = 0`, `F_1 = I/C` where `C > 0`. Iterate to `F_n` for very noisy images (§6.2).
A higher weight is given to the middle column of the synthetic subimage to "accelerate the restoration process" (§6.2) (the weight value is not stated); the side columns are kept so
undetected edge pixels can be restored after several iterations (§6.2).
Stated properties (§6.3): for perfect edges (per the initial hypothesis) `F_n = F_0` for any iteration, regardless of orientation,
subpixel position or intensity; a moderate-blur auto-focus effect (paper's term), since eq. 2 column sums stay valid if the blurred strip crosses the window
from left to right (Fig. 20); the paper compares with Perona-Malik diffusion (Fig. 21; qualitative).
Computational cost (§6.5, Tables 2-3): detection `14N + 53 Np` additions and `13N + 12 Np` multiplications; each restoration iteration
`N + 190 Np` additions and `400 Np` multiplications (`N` = image pixels, `Np` = edge pixels); total after n iterations
`A = (14+n)N + (53 + 190 n) Np`, `M = 13 N + (12 + 400 n) Np` (§6.5).

# Claimed contributions

The paper has no enumerated contribution list; the following are its own summary statements (abstract, §1, §8).

- C1: A new edge detector based on an edge and acquisition model derived from the partial area effect, "which does not assume continuity" in the image values (abstract).
- C2: Highly accurate extraction of position, orientation, curvature and contrast of the edges, even in difficult conditions (noisy images, blurred edges, low contrast areas, very close contours) (abstract; paraphrase).
- C3: For ideal straight or circular edges the features "can exactly be determined" (abstract; §8 "totally accurate for any position and orientation of the edge").
- C4: Extension to a smoothed image for low noise (§4, §8), to two edges within the same subimage (§5, §8), and an iterative restoration for high noise (§6, §8).
- C5: Comparison with four state-of-the-art subpixel detectors (Bin et al., Da and Zhang, Ye et al., Hermosilla et al.), plus real-image tests (§7, §8): improving "the results obtained by the other methods" in most cases (§8, "usually").

# Assumptions

1. Image acquisition follows the partial-area model: a pixel value is the area-weighted mix of the two side intensities (§2). Hard; the paper says that to the extent pixel values meet this hypothesis the results will be more accurate (§1, paraphrase).
2. Within the window, the edge is a straight line (first order) or parabola (second order) (§3.1, §3.2). The second-order window can be wrong for high curvature (Appendix A).
3. Exactly two homogeneous intensities `A` and `B` present on either side (§3.4 third condition); texture violates it.
4. No other edge inside the window, except where the nearby-edge extension (§5) applies (§3.4).
5. Edge pixels and the octant are chosen first using a conventional derivative-mask gradient (§3.3); the method refines, it does not detect from scratch (note's inference from §3.3).
6. Window size is tied to a pixel footprint of side `h`; assumes a square pixel grid (§2, §3.1).
7. Low-noise variant assumes a known symmetric 3x3 smoothing mask with `a00 > a01 > a11 > 0`, sum 1 (§4).

# Failure regime

- Corners and high-curvature edges violate the second-order approximation (§3.4); for circles the paper derives `R_min = (25/4) sqrt(2) h ~ 8.84 h` below which the edge can fail to cross the window from left to right (Appendix A). The error only happens when the edge orientation at the vertical centre of the pixel is close to 45 degrees; even for radii between 5 and `R_min` pixels the fraction of pixels that can have an error is lower than 10% (Appendix A, Fig. A.26b). The 10% figure assumes the crossing offset d uniform on [-h/2, h/2] and the tangent angle uniform on [0, pi/4] (Appendix A).
- Close edges break the single-edge window (§3.4); handled via floating limits (§5.1), and extremely close edges via the intermediate subimage (§5.2).
- Textured/non-homogeneous side regions break condition 3 (§3.4).
- High noise: with plain smoothing the results "are obviously not so accurate" (§4.2); needs the iterative restoration (§6). In Table 4/5/6/7 the single-iteration errors grow with noise level overall (Table 4 RMS dips at 0.31%: 0.0286 vs 0.0297 at 0%) (see Tables below).
- Table 9 (camera image of a printed circle) shows orientation errors of several degrees (RMS 5.419 deg after 1 iteration), larger than the synthetic experiments (§7.5).

# Numerical sensitivity

- The estimates divide by `A - B` (Eq. 4-8): low-contrast edges and errors in `A`, `B` propagate directly; `A`, `B` are averages of only three pixels each (Eq. 4, 15), so noise on those pixels enters. (note's inference from the equations.)
- The curvature `K` depends on `c`, a second difference of column sums divided by `2(A-B)` (Eq. 8, 9): amplifies noise; the paper recommends first order where straightness is known (§3.2).
- Computational cost (§6.5): detection is linear in image size plus edge pixels; the paper recommends a small number of restoration iterations when noise is very high (§6.5).
- No precision discussion in the paper (note's observation: the paper says nothing about 32- vs 64-bit).

# Applicability

- Use when: edges are near-ideal (step edges, locally straight or circular), sub-pixel position and orientation are needed with a known pixel-area acquisition model (§2, §3.4); measuring circles/lines for calibration (§3.2, Fig. 17 football-field lines); vessel diameter (§7.6).
- Don't use when: textured regions, corners (§3.4); the paper itself notes the method relies on the three conditions in §3.4.
- Compared against: Bin et al. (orthogonal Fourier-Mellin moments, §7.1), Da and Zhang (moment-based, §7.2), Ye et al. (least-squares blurred-edge model, §7.3), Hermosilla et al. (ENO interpolation, §7.4); and in §3.4 three other estimators (traditional masks with alpha = 0.5, a second-derivative mask, an analytic fit p(x, y) as in [28, 29]; Table 1), and in §7.6 methods from the REVIEW benchmark (Table 10).

## Reported accuracy

In §7 the authors reproduce each competitor's published experiment and compare against the figures reported in that competitor's paper (§7 intro); competitors were not re-run.

**Gradient-mask error analysis (§2.1, Eq. 1).** For a 1/2-slope edge with masks `M_x, M_y` (parameter `alpha`): `f_x = (6 - 5 alpha)/(16 h) (A-B)`, `f_y = (8 - alpha)/(16 h) (A-B)`, ratio `(6 - 5 alpha)/(8 - alpha)` which is not 1/2 in general; `||G|| = (A-B)/(16 h) sqrt(26 alpha^2 - 76 alpha + 100) != A - B` (§2.1).

**Table 1 (§3.4): circle, radius 20, intensity 0 outside / 255 inside.** Columns: intensity err (aver, max), orientation err (aver, max; degrees per text), position err % (aver, max), curvature radius (aver, min, max). True radius 20.

| Method | Inten aver | Inten max | Orient aver | Orient max | Pos % aver | Pos % max | R aver | R min | R max |
|---|---|---|---|---|---|---|---|---|---|
| Trad. alpha = 0.5 | 6.34 | 17.2 | 0.80 | 1.70 | - | - | - | - | - |
| Second der. | 3.22 | 4.31 | 0.81 | 1.72 | - | - | 28.32 | 12.49 | 32.45 |
| Analytic | 2.12 | 3.32 | 0.45 | 1.27 | - | - | 24.32 | 15.69 | 25.43 |
| Proposed | 0.0 | 0.0 | 0.05 | 0.17 | 0.001 | 0.006 | 19.98 | 19.96 | 19.98 |

The text says traditional methods have an intensity-change error close to 10% and an orientation error close to 5 degrees far from the main directions (§3.4, Fig. 7, circle radius 40).
Fig. 9 (real shirt buttons): visually radius between 3.5 and 4; method gives 3.78 (upper) and 3.60 (lower) mean curvature radius (§3.4).

**Table 4 (§7.2): circle, radius 10 px, 3x3 averaging, Gaussian noise; position error (units not stated; pixels?).** Da and Zhang vs proposed.

| noise std | D&Z RMS | D&Z MAX | 1 it RMS | 1 it MAX | 10 it RMS | 10 it MAX |
|---|---|---|---|---|---|---|
| 0.00% | 0.0259 | - | 0.0297 | 0.0440 | 0.0210 | 0.0291 |
| 0.31% | 0.0260 | 0.0271 | 0.0286 | 0.0484 | 0.0192 | 0.0275 |
| 1.00% | 0.0267 | 0.0294 | 0.0318 | 0.0560 | 0.0248 | 0.0048 |
| 3.16% | 0.0333 | 0.0425 | 0.0549 | 0.1500 | 0.0318 | 0.0719 |

The manuscript prints 0.0048 for this MAX (below the row's RMS 0.0248), which cannot be right for a maximum; a manuscript error, true value unknown.
Text (§7.2): at 3.16% noise RMS reduced by 4.5% vs Da and Zhang, at no noise by 18.9% (10 iterations).

**Table 5 (§7.2): straight edge, blurred and noisy.**

| noise std | D&Z RMS | D&Z MAX | 1 it RMS | 1 it MAX | 10 it RMS | 10 it MAX |
|---|---|---|---|---|---|---|
| 0.00% | 0.0416 | - | 0.0100 | 0.0185 | 0.0009 | 0.0019 |
| 0.31% | 0.0417 | 0.0424 | 0.0115 | 0.0274 | 0.0033 | 0.0085 |
| 1.00% | 0.0414 | 0.0429 | 0.0196 | 0.0492 | 0.0107 | 0.0242 |
| 3.16% | 0.0428 | 0.0474 | 0.0518 | 0.1610 | 0.0306 | 0.0625 |

Text: RMS reduced by 28.5% at 3.16% noise, by 97.8% without noise (§7.2).

**Table 6 (§7.3): perfect straight edge, additive Gaussian noise; Ye et al.**

| noise | Ye RMS | Ye MAX | 1 it RMS | 1 it MAX | 10 it RMS | 10 it MAX |
|---|---|---|---|---|---|---|
| 0.0% | 0.0029 | 0.0306 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| 10.0% | 0.0032 | 0.2254 | 0.0014 | 0.3891 | 0.0056 | 0.2839 |
| 20.0% | 0.0953 | 4.1490 | 0.0263 | 1.0768 | 0.0128 | 0.5322 |

Text: at 20% noise RMS improved by 86.5% (§7.3). Note the 10% row has Ye better than 10-iteration RMS (0.0032 vs 0.0056) and better than 1-iteration MAX.

**Table 7 (§7.3): blurred straight edge with noise.**

| noise | Ye RMS | Ye MAX | 1 it RMS | 1 it MAX | 10 it RMS | 10 it MAX |
|---|---|---|---|---|---|---|
| 0.0% | 0.0010 | 0.0046 | 0.0076 | 0.0764 | 0.0050 | 0.0094 |
| 10.0% | 0.0180 | 0.4121 | 0.0296 | 0.7005 | 0.0105 | 0.3685 |
| 20.0% | 0.1302 | 5.9518 | 0.0850 | 1.2203 | 0.0470 | 0.7420 |

Text: Ye et al. better without noise; at 20% noise RMS reduced by 63.9% and max by 87.5% with 10 iterations (§7.3).

**Bin et al. (§7.1, text only):** ideal circle of radius 100 px, Gaussian white noise with variance 1% of edge contrast. Bin: maximum error 0.2300 px. Proposed, 1 iteration: maximum 0.0392 px (82.9% reduction), average 0.0132 px.

**Table 8 (§7.4): printed and scanned circle (Hermosilla et al. experiment).** Fitted circle radius 15.66 px (circle of radius 1 mm printed and scanned; note's inference: 1 mm ~ 15.66 px, consistent with 0.2387 px = 0.0152 mm).

| iters | RMS pos (px) | RMS pos (mm) | max pos (px) | max pos (mm) | orient RMS | orient MAX |
|---|---|---|---|---|---|---|
| 1 | 0.2387 | 0.0152 | 0.4777 | 0.0305 | 0.0512 | 0.1421 |
| 10 | 0.1758 | 0.0112 | 0.5569 | 0.0355 | 0.0434 | 0.1307 |
| 20 | 0.1684 | 0.0107 | 0.5481 | 0.0350 | 0.0389 | 0.1068 |

Hermosilla et al. as reported in the paper: mean location error 0.1700 mm (std 0.1180 mm); mean orientation error 0.3000 (std 0.2800), measured as a difference between the cosines of the real and estimated angles (§7.4). Claimed reductions: 93.7% location, 87.0% orientation (§7.4). The comparison is orientation as cosine difference vs this paper's orientation unit (units of the orientation error columns in Table 8 are not stated; Table 9 states degrees) (`?`).

**Table 9 (§7.5): iPhone4 photograph at 20 cm of a printed black disk, radius 1 mm; fitted radius 24 px.**

| iters | RMS pos px | RMS pos mm | max pos px | max pos mm | orient RMS (deg) | orient MAX (deg) |
|---|---|---|---|---|---|---|
| 1 | 0.2514 | 0.0102 | 0.6501 | 0.0263 | 5.419 | 14.69 |
| 10 | 0.2398 | 0.0097 | 0.6393 | 0.0259 | 3.870 | 9.627 |
| 20 | 0.2327 | 0.0094 | 0.6232 | 0.0252 | 3.564 | 9.125 |
| 50 | 0.2200 | 0.0089 | 0.5798 | 0.0235 | 3.110 | 8.491 |
| 100 | 0.2086 | 0.0084 | 0.4952 | 0.0200 | 2.706 | 7.022 |

**Table 10 (§7.6): REVIEW retinal-vessel database, mean vessel diameter and std of error (KPIS: 164 profiles, three segments, two 3300x2600 images; CLRIS: 285 profiles, 21 segments, two 1440x2169 images).**

| Method | KPIS mean | KPIS sigma | CLRIS mean | CLRIS sigma |
|---|---|---|---|---|
| Standard | 7.52 | 0.00 | 13.80 | 0.00 |
| O1 | 7.00 | 0.23 | 13.19 | 0.57 |
| O2 | 7.60 | 0.21 | 13.68 | 0.70 |
| O3 | 7.97 | 0.23 | 14.52 | 0.57 |
| Gregson | 7.29 | 0.60 | 12.80 | 2.84 |
| 1DG | 4.95 | 0.40 | 6.30 | 4.14 |
| 2DG | 5.87 | 0.34 | 7.00 | 6.02 |
| ESP | 6.56 | 0.33 | 15.70 | 1.47 |
| Graph | 6.38 | 0.67 | 14.05 | 1.78 |
| Wavelets | 6.30 | 0.29 | 14.27 | 0.95 |
| Our algorithm | 6.84 | 0.28 | 14.55 | 0.89 |

The paper's claim: lower sigma than the other methods (automatic) in both sets (§7.6). (In the table the observers O1-O3 have sigma 0.21-0.23 on KPIS, lower than 0.28; the claim is against the automatic methods. In CLRIS "Our algorithm" sigma 0.89 vs Wavelets 0.95 and O1/O3 0.57.) The paper chooses sigma as the metric because a bias in the diameter can be corrected (§7.6, paraphrase).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + section) | proposed type | confidence | notes |
|---|---|---|---|---|
| tabatabai1984-subpixel-edge | "Mitchell [5], obtaining the edge parameters (location, orientation, background" (§1, preceded by "The first works were developed by Tabatabai and") | none (no edge) | low | Classified by the paper as moment-based prior work; no supersession claim; the paper says its approach "cannot exactly be assigned to any of the three categories". |
| devernay1995-subpixel-nms | "studies have been presented in [16] and [17]. They perform subpixel" (§1; [16] is Devernay 1995 INRIA report, in the paper's reference list) | none (no edge) | low | Listed as least-squares/interpolation-based prior work; Devernay's method is described in the same sentence as quadratic-fit gradient interpolation. No positioning beyond that. |
| steger1998-curvilinear | "interpolating the image data or its derivatives. Steger [19, 20] proposes a" (§1) | none (no edge) | low | References [19,20] are Steger's 1998 dissertation and a 2000 ISPRS paper, not the registered PAMI paper `steger1998-curvilinear`; the match is uncertain. Grouped as interpolation-based. |
| canny-edge-detector | "the way the edges are searched. Instead of" (§1) [continues: "analyzing maximum gradients or zero-crossings on a supposedly continuous signal..."] | none (Rule B / not a named target) | low | Contrasts with "standard techniques" of gradient maxima / zero crossings; Canny is not named. The paper does cite [25] (Canny-criteria subpixel detector) as prior interpolation-based work. |
| ye2005 (not registered), Bin, Da and Zhang, Hermosilla (not registered) | compared experimentally in §7 | none (no edge) | high | These counterparts have no Atlas page; the paper does not claim supersession in prose, only reported tables. |

Positioning, exact words: "this new method cannot exactly be assigned to" any of the three categories above (§1).

# Connections

- Builds on: [] (tabatabai1984-subpixel-edge, steger1998-curvilinear and devernay1995-subpixel-nms are cited only as prior subpixel work in §1; the paper says it fits none of those categories).
- Enables: []
- Refutes / supersedes: [] (the paper claims improved accuracy on specific benchmarks, not supersession).

Atlas pages candidates: `canny-edge-detector` (gradient-maximum edge detector the method is positioned against: "analyzing maximum gradients or zero-crossings"), `image-gradient` (the paper analyses the error of derivative masks, §2.1), `non-maximum-suppression`, `convolution` (smoothing mask K).

# Atlas update plan

## NEW: trujillo-partial-area-edge
Type: algorithm
Category: features (subpixel edge localisation)
Primary source: this paper
Criterion: a clear novel method (closed-form column-sum solution of an area-based edge model, with smoothing, nearby-edge and iterative-restoration extensions); substantive technical contribution not on any existing page. No existing page covers subpixel edge localisation by an acquisition model.
- Goal: edge pixel set -> subpixel position, orientation, curvature, step magnitude. Inputs: grayscale image; outputs per edge pixel as in Setting.
- Algorithm: partial-area model `F = (A S_A + B S_B)/h^2` (§2); 5x3 window column sums and Eq. 2-9; octant handling Eq. 10-12; smoothing variant Eq. 13-15; floating limits Eq. 16-20; iterative restoration (§6.1-6.2). Use first-order for known-straight edges (§3.2).
- Implementation: edge pixel prefilter via derivative masks (§3.3); window rules; complexity formula (§6.5); Table 2/3 counts.
- Remarks: three validity conditions (§3.4); R_min = (25/4) sqrt(2) h (Appendix A); accuracy tables 1, 4-10; note the reported-only-by-authors caveat; Table 4 typo.
- References: this paper; Tabatabai 1984, Steger 1998, Devernay 1995 only as `references` if their notes exist (they are registered without notes: tabatabai1984-subpixel-edge, steger1998-curvilinear; devernay1995-subpixel-nms is being noted in this wave).
- Relations: none confirmed. Candidate `compared_with` to a subpixel edge/NMS page only if one is authored and both notes exist (not proposed now).

## UPDATE: canny-edge-detector
Section: Remarks (optional). Possibly one bullet pointing to the subpixel alternative, only after the new page exists. No claim from this paper that Canny is superseded.

# Provenance

Source: authors' accepted manuscript from the ULPGC repository (43 manuscript pages, first page headed "*Manuscript"), not the typeset journal article of Image and Vision Computing 31(1), 2013. All locators below are section / equation / table / figure numbers of the manuscript; journal page numbers are not used. Metadata (title, authors, venue, DOI 10.1016/j.imavis.2012.10.005) from `docs/papers/index.yaml`.

- Partial-area model, `F_ij = (A S_A + B S_B)/h^2`: §2, unnumbered display after the intro.
- Gradient-mask error analysis, Eq. 1 and the `f_x`, `f_y`, `||G||` expressions: §2.1 (read on the rendered page; Fig. 2 slope-1/2 edge with `D = (A+3B)/4`, `C = (3A+B)/4`).
- First-order equations: §3.1, Eq. 2-6 (rendered page checked: Eq. 3, 4, 5, 6).
- Second-order equations: §3.2, Eq. 7, 8, 9 (rendered page checked).
- Octant generalisation: §3.3, Eq. 10-12 and the edge-pixel tests.
- Examples and Table 1: §3.4 (rendered page checked). Fig. 7 caption (curves for alpha = 0 and alpha = 2 - sqrt 2) is not reproduced.
- Smoothing mask, Eq. 13-15 (rendered pages checked; the middle-column sum is printed with `G_{i-1,j+k}`, apparent typo).
- Nearby edges: §5.1 Eq. 16-20 (Eq. 20 checked on the rendered page), §5.2 Fig. 15-16.
- Restoration: §6.1-6.3; complexity Tables 2, 3 (§6.5).
- Experiments: §7.1 (text), Tables 4-5 (§7.2), Tables 6-7 (§7.3), Table 8 (§7.4), Table 9 (§7.5), Table 10 (§7.6), all values read from rendered PDF pages for Tables 1, 4, 5, 6, 10; Tables 7-9 and 2-3 read from the extracted text.
- Appendix A: the manuscript prints R_min as "25/4 sqrt 2 h ~ 8.84"; numerically (25/4) sqrt(2) = 8.84 while 25/(4 sqrt 2) = 4.42, so the note reads it as `(25/4) sqrt(2) h` (note's inference from the printed 8.84).
- Counts: numbered equations 20 (Eq. 1-20) plus unnumbered `F_ij`, `F(i,j)`, `a`/`b` closed forms, `f_x`/`f_y`/`||G||`, `S_L` etc.; constants: window sizes 5x3, 9x3, 3x5, 11x5; `R_min ~ 8.84`; complexity coefficients (Tables 2-3); Table values above.

Verbatim quotes used (each on a single line of the cached .txt):
- "which does not assume continuity" (abstract)
- "grouped into three categories: moment-based, least-square-error-based and" (§1)
- "Mitchell [5], obtaining the edge parameters (location, orientation, background" (§1)
- "studies have been presented in [16] and [17]. They perform subpixel" (§1)
- "interpolating the image data or its derivatives. Steger [19, 20] proposes a" (§1)
- "this new method cannot exactly be assigned to" (§1)
- "the a priori knowledge of the type of edges may be helpful. In this kind of" (§3.2)
- "• there must be no other edge within this window," (§3.4)
- "Our method may not be exact when curvature is very high, and the edge" (Appendix A)

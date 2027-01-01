---
paper_id: leutenegger2011-brisk
title: "BRISK: Binary Robust Invariant Scalable Keypoints"
authors: ["S. Leutenegger", "M. Chli", "R. Siegwart"]
year: 2011
url: https://www.research-collection.ethz.ch/server/api/core/bitstreams/d66fc09b-57a1-40ec-b38c-28239a91c785/content
created: 2027-01-01
relevant_atlas_pages: [fast-corner-detector, brief, sift, surf, image-pyramid, scale-space, non-maximum-suppression, integral-image, feature-descriptors, feature-matching]
---

Cache edition note: the cached PDF is the ETH Research Collection copy. Its first page is a repository cover sheet; the paper follows as 8 pages with printed numbers 1-8 (PDF pages 2-9). Page numbers below are the paper's printed ones. The paper has no appendix. Bracketed numbers such as [4] are the paper's own reference numbers.

# Setting

Detection, description and matching of keypoints between two images of a scene, without prior knowledge of the scene or the camera poses (§5), under a constraint on computation time (§1). Detector output: sub-pixel image locations with a floating-point scale; descriptor output: a binary string per keypoint, compared by Hamming distance (§3.2, §3.3). The experiments use grey values at the sampling points (§1, §3.2.1). The paper states that the detector and the descriptor can each be combined with other methods (§3, p. 2).

# Core idea

FAST corner scores are computed on a pyramid of octaves and intra-octaves; a keypoint is a maximum of the score in the image plane and across neighbouring layers, refined to sub-pixel position and continuous scale by quadratic fits (§3.1). Around each keypoint a fixed pattern of points on concentric circles is sampled with Gaussian smoothing matched to the point spacing. Point pairs that are far apart give an orientation estimate; pairs that are close give, after the pattern is rotated and scaled, one brightness comparison per descriptor bit (§3.2). The AGAST implementation computes the scores (§3.4).

# Claimed contributions

From the list in §1, pp. 1-2, and the abstract.

- C1: "Scale-space keypoint detection": points of interest are identified across image and scale dimensions using a saliency criterion; keypoints are detected in octave layers and layers in between, with location and scale obtained "in the continuous domain via quadratic function fitting" (§1).
- C2: "Keypoint description": a sampling pattern on scaled concentric circles; local intensity gradients give the characteristic direction; the oriented pattern gives brightness comparisons "assembled into the binary BRISK descriptor" (§1).
- C3 (authors' claim about results): performance "as in state-of-the-art algorithms" on benchmark datasets "at a dramatically lower computational cost (an order of magnitude faster than SURF in cases)" (abstract).

# Scale-space keypoint detection (§3.1)

## Layers

$n$ octaves $c_i$ and $n$ intra-octaves $d_i$, $i = 0,\dots,n-1$, "typically $n = 4$" (p. 2).

- $c_0$ is the original image; each further octave is a half-sampling of the previous one.
- $d_0$ is $c_0$ down-sampled by 1.5; the further $d_i$ are successive half-samplings.
- Scale: $t(c_i) = 2^i$, $t(d_i) = 2^i \cdot 1.5$.

Derived: for $n = 4$ the scales in order are 1, 1.5, 2, 3, 4, 6, 8, 12.

## Segment test and score

FAST and AGAST offer several mask shapes; BRISK "mostly" uses the 9-16 mask: at least 9 consecutive pixels of the 16-pixel circle all sufficiently brighter or all darker than the centre (p. 3). The detector is run on every octave and intra-octave separately with the same threshold $T$ to find potential regions of interest.

The score $s$ of a point is "the maximum threshold still considering an image point a corner" (p. 3).

## Non-maximum suppression

Applied to the points of those regions (p. 3):

1. $s$ must satisfy the maximum condition against its 8 neighbours in the same layer.
2. The scores in the layer above and in the layer below must be lower. They are checked inside equally sized square patches whose side length "is chosen to be 2 pixels in the layer with the suspected maximum". Because the neighbouring layers have a different discretisation, "some interpolation is applied at the boundaries of the patch".

Bottom layer: to have a layer below $c_0$, a virtual intra-octave $d_{-1}$ is formed by applying the FAST 5-8 mask to $c_0$. The scores in the $d_{-1}$ patch are not required to be lower than the score of the examined point in $c_0$ (p. 3).

## Sub-pixel and continuous-scale refinement

(p. 3; Fig. 1)

1. In each of the three layers (the keypoint's, above, below) a 2-D quadratic is fitted by least squares to a $3\times3$ score patch, giving three sub-pixel refined saliency maxima.
2. A 1-D parabola is fitted through the three refined scores along the scale axis; its maximum gives the final score and scale estimate.
3. The image coordinates are re-interpolated between the patch maxima of the layers next to the determined scale.

Fig. 1 draws the scale axis as $\log_2 t$.

# Keypoint description (§3.2)

## Sampling pattern

$N$ locations equally spaced on circles concentric with the keypoint; $N = 60$ in the pattern of Fig. 3, which is drawn for scale $t = 1$. To avoid aliasing, point $p_i$ is smoothed with a Gaussian of standard deviation $\sigma_i$ "proportional to the distance between the points on the respective circle" (§3.2.1, p. 4). The pattern is positioned and scaled for each keypoint. The authors note a resemblance to the DAISY descriptor [15] but a different use (p. 4).

The text gives no radii, no point counts per circle and no $\sigma$ values. **Derived, measured from the vector paths of Fig. 3** (units are those of the figure's axes, at $t = 1$):

| circle | points | radius | drawn $\sigma$ |
|---|---|---|---|
| centre | 1 | 0 | 1.00 |
| 1 | 10 | 4.11 | 1.27 |
| 2 | 14 | 6.94 | 1.54 |
| 3 | 15 | 10.48 | 2.18 |
| 4 | 20 | 15.30 | 2.39 |

These radii agree to 0.01 with the constants of the authors' release (see Repository facts), which is the source to cite for the pattern. Every circle has one point at angle 0 on the horizontal axis. For circles 1-4 the drawn $\sigma$ equals $r\sin(\pi/n)$, half the distance between neighbouring points on the circle, to within 0.002. The centre point has no circle neighbour; its value is read as drawn (the release uses 0.83 in the same units).

## Pair sets

All pairs (Eq. 2), $N(N-1)/2$ of them:

$$
\mathcal{A} = \{(p_i,p_j)\in\mathbb{R}^2\times\mathbb{R}^2 \mid i<N \wedge j<i \wedge i,j\in\mathbb{N}\}
$$

Short-distance pairs $\mathcal{S}$ and the $L$ long-distance pairs $\mathcal{L}$ (Eq. 3):

$$
\mathcal{S} = \{(p_i,p_j)\in\mathcal{A} \mid \lVert p_j - p_i\rVert < \delta_{max}\},\qquad
\mathcal{L} = \{(p_i,p_j)\in\mathcal{A} \mid \lVert p_j - p_i\rVert > \delta_{min}\}
$$

with $\delta_{max} = 9.75\,t$ and $\delta_{min} = 13.67\,t$, $t$ the scale of the keypoint (p. 4). Pairs with a distance between the two thresholds are in neither set (derived from Eq. 3).

**Derived check** on the measured pattern: of the 1770 pairs, 512 are shorter than 9.75 and 870 are longer than 13.67. The first count equals the descriptor length stated in §3.2.2; the paper does not state $L$.

## Gradient and orientation

Local gradient of a pair, with $I(p,\sigma)$ the smoothed intensity (Eq. 1):

$$
g(p_i,p_j) = (p_j - p_i)\cdot\frac{I(p_j,\sigma_j) - I(p_i,\sigma_i)}{\lVert p_j - p_i\rVert^{2}}
$$

Characteristic direction from the long pairs (Eq. 4):

$$
g = \begin{pmatrix} g_x \\ g_y\end{pmatrix} = \frac{1}{L}\sum_{(p_i,p_j)\in\mathcal{L}} g(p_i,p_j)
$$

**Derived check** on a linear ramp $I(p) = a^{\top}p$: Eq. 4 returns the direction of $a$ to 0.1° and about half its length, because each pair contributes the projection $(u\,u^{\top})a$ on its unit direction $u$ and the mean of $u\,u^{\top}$ is $I/2$. The vector $g$ gives the direction and not the gradient magnitude.

The reason given for using only long pairs is the assumption that local gradients annihilate each other and are not needed for the global gradient; the authors say this was also confirmed by varying $\delta_{min}$, without reporting the variation (p. 4).

## Descriptor bits

The pattern is rotated by $\alpha = \operatorname{arctan2}(g_y, g_x)$ around the keypoint, and every short pair of the rotated pattern gives one bit (Eq. 5):

$$
b = \begin{cases}1, & I(p_j^{\alpha},\sigma_j) > I(p_i^{\alpha},\sigma_i)\\ 0, & \text{otherwise}\end{cases}
\qquad \forall (p_i^{\alpha},p_j^{\alpha})\in\mathcal{S}
$$

**Derived check** (this note's own run: random band-limited textures, smoothing evaluated in closed form, 300 trials with a random rotation and a scale factor between 1 and 2.8, Eqs. 1-5 as printed with the pattern above): median orientation error 0.3°, maximum 7°; median Hamming distance 2 of 512 for the same patch, against 228 for different patches. Without the rotation of the pattern a 30° rotation alone gives a median of 161. The textures are noise-free, so the numbers check the equations and say nothing about performance on images.

With the pattern and thresholds shown the string has 512 bits (64 bytes), the same length as BRIEF64 (p. 4).

Differences from BRIEF stated by the authors, besides pre-scaling and pre-rotation (p. 4): a deterministic pattern with uniform sampling-point density at a given radius, so that the smoothing does not blur two close points of a comparison into each other; far fewer sampling points than pairwise comparisons (a point takes part in several), which limits the intensity look-ups; comparisons restricted spatially, so that brightness variations only need to be locally consistent.

# Matching (§3.3)

Dissimilarity is the Hamming distance, as in BRIEF: bitwise XOR followed by a bit count (p. 4). The evaluation uses "similarity matching": every pair of keypoints whose distance is below a threshold is a match, as opposed to nearest-neighbour matching (§4, p. 5). The one threshold value given is 90 of 512, in the example of Fig. 8, with detection threshold 70 (§4.4, Fig. 8).

# Implementation notes (§3.4, p. 5)

- Built on the common 2-D feature interface of OpenCV 2.2.
- The AGAST implementation [10] computes the saliency scores; non-maximum suppression uses early termination to limit the number of score computations.
- Half-sampling and the 1.5 down-sampling use some SSE2 and SSSE3 instructions.
- A look-up table of discrete rotated and scaled pattern versions (point locations, smoothing-kernel properties, long and short pair indices) takes about 40 MB of RAM.
- Smoothing uses the integral image. In the final implementation the Gaussian is replaced by a square box mean filter with floating-point boundaries and side length $\rho = 2.6\,\sigma$.
- An SSE Hamming distance calculator matches at 6 times the speed of the OpenCV implementation of that time.

Derived: a box of side $2.6\sigma$ has a standard deviation of $2.6\sigma/\sqrt{12} \approx 0.75\sigma$.

# Repository facts (not statements of the paper)

The paper names a reference implementation at `www.asl.ethz.ch/people/lestefan/personal/BRISK` (footnote 1, p. 1; Fig. 8); that address returned 404 on 2027-01-01. The first author's release is `github.com/ethz-mrl/brisk` ("the Author's implementation of BRISK"), BSD 3-clause by its LICENSE file, not a fork, read at commit `fc746314179ca916357fa40151a8cda989944251`. OpenCV's version moved to `opencv/opencv_contrib`, `modules/xfeatures2d/src/brisk.cpp` (file header: BSD, same authors), read at commit `b0b0465381d21c685d26b32c85cece92b59ad8a6`.

- **Two patterns.** The release calls the pattern of the paper `briskV1`: 1, 10, 14, 15, 20 points on radii $0.85\cdot(0, 2.9, 4.9, 7.4, 10.8)$, short pairs below 5.85, long pairs above 8.2. Its default is `briskV2`, a different pattern with 66 points and 384 short pairs. OpenCV uses the first one.
- **Units.** Keypoint size is $12\,t$ and the pattern scale is size$/7.2 = t/0.6$. Dividing by 0.6 gives radii 4.11, 6.94, 10.48, 15.30 and thresholds 9.75 and 13.67, the values of Fig. 3 and §3.2.1. Counted on these constants: 512 short and 870 long pairs.
- **Smoothing.** Box of half-side $1.3\,r\sin(\pi/n)$, that is side $2.6\sigma$ with $\sigma = r\sin(\pi/n)$, half the spacing of neighbours on the circle; $\sigma = 0.5$ for the centre point (0.83 at $t=1$).
- **Look-up table.** 64 scales over a range of 30, 1024 rotations.
- **Signs.** Both versions accumulate $(p_j-p_i)(I_i-I_j)/\lVert p_j-p_i\rVert^2$, the negative of Eq. 1, so their angle differs by 180° from $\alpha$ of the paper; and they set a bit when $I_i > I_j$, the opposite of Eq. 5. Each choice is consistent within one implementation; strings of the two conventions cannot be matched with each other.
- **Scale refinement.** The parabola is fitted in the relative scale and not in its logarithm: abscissae 0.75, 1, 1.5 on octaves, 2/3, 1, 4/3 on intra-octaves, and 0.7, 1, 1.5 on $c_0$. The result is clamped to that interval.
- **Layers.** Pixel $x$ of a layer with scale $t$ maps to $t\,x + (t-1)/2$ in $c_0$. The top layer is checked only against the layer below, and its keypoints keep the scale of the layer. Keypoints whose pattern leaves the image are removed.

# Parameters

| symbol | value | where |
|---|---|---|
| $n$ (octaves, and intra-octaves) | typically 4 | §3.1 |
| first intra-octave factor | 1.5 | §3.1 |
| mask | FAST 9-16 "mostly"; FAST 5-8 for $d_{-1}$ | §3.1 |
| $T$ | 67 (Table 1), 70 (Fig. 8); constant across a sequence in Fig. 5 | §3.1, §4 |
| refinement patch | $3\times3$ scores per layer | §3.1 |
| $N$ | 60 | Fig. 3 |
| radii, points per circle | not in the text; see Repository facts | Fig. 3 |
| $\delta_{max}$ | $9.75\,t$ | §3.2.1 |
| $\delta_{min}$ | $13.67\,t$ | §3.2.1 |
| descriptor length | 512 bits | §3.2.2 |
| box side | $2.6\,\sigma$ | §3.4 |
| look-up table | about 40 MB | §3.4 |
| matching threshold (example) | 90 | Fig. 8 |

Frames and signs: $\alpha = \operatorname{arctan2}(g_y,g_x)$; a bit is 1 when the second point of the pair ($p_j$, $j<i$) is brighter than the first in the notation of Eq. 5. The direction of the image axes is not stated. The released code uses the opposite sign for both (see Repository facts).

# Reported results

## Protocol (§4, §4.1)

- Data and evaluation scripts (MATLAB) of Mikolajczyk and Schmid [12, 13]; sequences of six images, all pairs taken against image 1; planar scenes with ground-truth homography for viewpoint change.
- Sequences: Graffiti and Wall (viewpoint), Boat (zoom and rotation), Bikes and Trees (blur), Leuven (brightness), Ubc (JPEG).
- Compared: SIFT (OpenCV 2.2) and SURF (original implementation).
- Repeatability as in [13]: corresponding keypoints divided by the smaller number of keypoints visible in both images; a correspondence needs an intersection larger than 50 % of the union of the circle in one image and the projected (ellipse-like) region of the other. The authors note that the score depends strongly on the factor between scale and circle radius, and choose it so that average BRISK radii approximately match those of SURF and SIFT.
- Fig. 5: constant BRISK threshold across a sequence; the SURF Hessian threshold is adapted to give approximately the same number of correspondences.
- Fig. 6: detection thresholds adapted to give an approximately equal number of correspondences. The authors note that the results differ from those of [3], where all descriptors are extracted on the same Fast-Hessian regions.

## Repeatability, BRISK against SURF (Fig. 5; values measured on the vector bars, rounded to 1 point; counts printed above the bars)

| sequence | abscissa | BRISK (%) | SURF (%) | correspondences |
|---|---|---|---|---|
| Graffiti | viewpoint 20, 30, 40, 50° | 68, 61, 59, 29 | 71, 66, 56, 22 | 1504, 1284, 792, 187 |
| Wall | viewpoint 20, 30, 40, 50, 60° | 81, 77, 67, 53, 33 | 77, 74, 69, 58, 43 | 858, 752, 631, 421, 221 |
| Boat | scale about 1.1, 1.4, 1.9, 2.4, 2.8 | 75, 72, 65, 61, 44 | 76, 77, 74, 73, 51 | 3352, 2412, 1148, 698, 591 |
| Leuven | image 2, 3, 4, 5, 6 | 74, 72, 73, 69, 71 | 80, 82, 81, 78, 76 | 818, 622, 467, 356, 228 |

No bars are drawn for Graffiti at 60°. The sign of the difference changes with the sequence: BRISK is higher on Graffiti at 40° and 50° and on Wall at 20° and 30°, SURF on all other pairs, on Boat and Leuven without exception. Authors' summary: repeatability equivalent to SURF "as long as the image transformations applied are not too large", slightly inferior at larger transformations, at a clear advantage in cost (§4.1).

## Precision-recall of the whole pipeline (Fig. 6)

Order of the curves and recall at 1 − precision = 0.4, measured on the vector curves (one point of each curve; the curves can cross elsewhere). Counts are the similarity correspondences printed in each panel.

| panel | recall at 0.4 | correspondences SIFT / SURF / BRISK |
|---|---|---|
| Graffiti 1-3 | BRISK 0.22; SURF and SIFT near 0 | 1292 / 1338 / 1284 |
| Wall 1-4 | SURF 0.53, SIFT 0.43, BRISK 0.35 | 636 / 631 / 633 |
| rotation of 60° on Wall 1 | SIFT 0.72, BRISK 0.63, SURF 0.53 | 1020 / 1009 / 1049 |
| Boat 1-4 | SURF 0.38, BRISK 0.27, SIFT 0.19 | 1187 / 1147 / 1148 |
| Bikes 1-4 | SURF 0.64, BRISK 0.42, SIFT 0.33 | 660 / 465 / 476 |
| Trees 1-4 | SURF 0.29, BRISK 0.14, SIFT 0.06 | 2670 / 2714 / 2712 |
| Leuven 1-4 | SIFT 0.46, BRISK 0.44, SURF 0.33 | 458 / 467 / 467 |
| Ubc 1-4 | SURF 0.59, BRISK 0.56, SIFT 0.23 | 1555 / 1562 / 1645 |

- Trees: BRISK descriptors computed on SURF regions (red dotted curve, 2274 correspondences) come close to SURF (about 0.26 at 0.4, read). The authors attribute the weaker BRISK result to its detector: SURF detects 2606 and 2624 regions in the two images, BRISK 5949 in image 1 and 2004 in image 4. They state that the same holds for Bikes and that FAST saliency is inherently more sensitive to blur than blob-like detectors (§4.2).
- Authors' summary: BRISK is competitive with SIFT and SURF on all datasets and better in some cases; SIFT is significantly worse on Trees, Boat and Ubc, which they explain by limited detector repeatability; SIFT and BRISK handle pure in-plane rotation very well and better than SURF (§4.2).

## Against BRIEF64 (§4.2, Fig. 7)

SU-BRISK (single scale, unrotated) and S-BRISK (single scale, rotation invariant) and BRIEF64 are computed on the same AGAST keypoints of the original image, with the BRISK pattern scaled to the BRIEF patch size. Standard BRISK uses its own scale-invariant detector with the threshold adapted to match the number of correspondences: 850 (Wall 1-2) and 1530 (Boat 1-2).

- Wall 1-2 (no scale change, no in-plane rotation): SU-BRISK and BRIEF64 are very similar (about 0.85 recall at 1 − precision 0.4, read); S-BRISK about 0.65 and BRISK about 0.54 (read).
- Boat 1-2 (about 10° rotation and 10 % scale change): SU-BRISK is above BRIEF64 over most of the range; at low 1 − precision the order is S-BRISK, BRISK, SU-BRISK, BRIEF64 (read).
- The authors call the loss on Wall the "well known and intuitive price" of rotation and scale invariance.

## Timings (§4.3)

Laptop with a quad-core i7 2.67 GHz using one core, Ubuntu 10.04 32-bit; averages over 100 runs. Matching is brute force without early termination.

Table 1, detection and description, first Graffiti image, 800 × 640 pixels:

| | SIFT | SURF | BRISK |
|---|---|---|---|
| detection threshold | 4.4 | 45700 | 67 |
| points | 1851 | 1557 | 1051 |
| detection (ms) | 1611 | 107.9 | 17.20 |
| description (ms) | 9784 | 559.1 | 22.08 |
| total (ms) | 11395 | 667.0 | 39.28 |
| per point (ms) | 6.156 | 0.4284 | 0.03737 |

Table 2, matching, Graffiti images 1 and 3:

| | SIFT | SURF | BRISK |
|---|---|---|---|
| points in first image | 1851 | 1557 | 1051 |
| points in second image | 2347 | 1888 | 1385 |
| total (ms) | 291.6 | 194.6 | 29.92 |
| per comparison (ns) | 67.12 | 66.20 | 20.55 |

Derived from the tables: SURF against BRISK is 17.0× in total time for detection and description (6.3× detection, 25.3× description), 11.5× in total time per point, and 3.2× per descriptor comparison. The sums and per-point and per-comparison values of both tables are consistent with their inputs.

The authors add that BRISK can be made faster by reducing the number of sampling points at some expense of matching quality, and that scale or rotation invariance can be omitted (§4.3); no measurement of either speed gain is given.

# Assumptions

1. Keypoints are places where a FAST segment test fires; image structure without such corners produces no keypoints (§3.1). Hard.
2. The long-pair average of local gradients gives a repeatable direction; the paper states this as an assumption that local gradients cancel (§3.2.1). Soft.
3. One orientation and one scale per keypoint; viewpoint change is not modelled beyond rotation and scale (§3.1, §3.2). Soft: repeatability falls with viewpoint angle (Fig. 5a, b).
4. Brightness comparisons only require locally consistent brightness variation (§3.2.2).

# Failure regime

- Blur: the authors attribute the drop on Trees and Bikes to the sensitivity of FAST saliency to blur (§4.2).
- Large viewpoint or scale change: repeatability below SURF on Wall at 40-60° (Fig. 5b) and on Boat at scale 1.4 and above (Fig. 5c). On Graffiti at 40-50° BRISK is above SURF (Fig. 5a).
- Brightness change: repeatability 5 to 10 points below SURF on every pair of Leuven (Fig. 5d).
- Invariance has a cost when it is not needed: on Wall 1-2 the unrotated single-scale version has clearly higher recall than the rotation- and scale-invariant ones (Fig. 7a).

# Numerical sensitivity

- The pair sets are fixed by distance thresholds. Derived on the measured pattern: the 512th and 513th shortest pair distances are about 9.64 and 9.76, so $\delta_{max} = 9.75$ lies just below a group of equal distances; a pattern whose radii differ slightly from the measured ones can give a different descriptor length.
- Derived: multiplying pattern and thresholds by $t$ leaves the pair sets unchanged, and the factor $1/L$ of Eq. 4 does not affect $\alpha$.
- The authors state that repeatability depends largely on the factor between keypoint scale and region radius (§4.1).

# Applicability

- Use when: binary descriptors with scale and rotation invariance are needed under real-time or low-power constraints (§1, §5).
- Don't use when: rotation and scale are known to be absent (the unrotated single-scale variant or BRIEF gives higher recall, Fig. 7a); scenes dominated by blur, where the detector loses repeatability (§4.2).
- Compared against: SIFT, SURF (Figs. 5, 6, Tables 1, 2), BRIEF64 (Fig. 7).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| fast-corner-detector | "the FAST 9-16 detector is applied on each octave and intra-octave separately" (§3.1); "a novel scale-space FAST-based detector" (abstract) | feeds_into (FAST to BRISK) | high | FAST is a named component of the detector. |
| Mair et al. 2010, AGAST [10] (not registered) | "our detection methodology is inspired by the work of Mair et al. [10]"; "The detection process uses the AGAST implementation" (§3.1, §3.4) | none (no id) | high | Accelerated form of FAST. |
| brief | Brightness tests were "demonstrated in [4] to be very efficient, however here we employ it in a far more qualitative manner" (§3.2); matching "as done in BRIEF" (§3.3); "some fundamental differences" (§3.2.2) | feeds_into (BRIEF to BRISK) | medium | Binary comparison string and Hamming matching carried over; pattern and orientation differ. Fig. 7 compares the two on two image pairs only, which is too thin for compared_with. |
| sift | "we present evaluation of BRISK with respect to SURF and SIFT" (§2); "a dramatically faster alternative at comparable matching performance" (§5) | compared_with | medium | The SIFT tested is that of OpenCV 2.2, and it has no repeatability curve. Authors' claim of comparable quality; Fig. 6 shows it varies by sequence. |
| surf | "Perhaps the most relevant work tackling this problem is SURF" (§1); "BRISK achieves comparable quality of matching at much less computation time" (§1) | compared_with | high | Box-filter smoothing is also "inspired by [2]" (§3.4). |
| harris1988-corner (harris-corner-detector) | "one of the earliest and probably most well-known corner detectors" (§2) | none | high | Background only. |
| Tola et al., DAISY [15] (not registered) | "While this pattern resembles the DAISY descriptor [15] ... its use in BRISK is entirely different" (§3.2.1) | none (no id) | high | |
| monoslam | SLAM applications like [6] "need to employ probabilistic methods [5] for data association" (§1) | none | high | Motivation only. |

The paper does not mention ORB, and the ORB paper (same conference) does not mention BRISK: no relation between the two has support in either source.

# Connections

- Builds on: rosten2006-fast, calonder2010-brief; AGAST (Mair et al. 2010, not registered); box-filter smoothing on an integral image after bay2006-surf.
- Enables: not stated.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Fig. 6 is said to use thresholds giving an approximately equal number of correspondences (§4.2). In Fig. 6(e), Bikes, SIFT has 660 against 465 (SURF) and 476 (BRISK), about 40 % more.
2. §4.1 calls BRISK repeatability equivalent to SURF for transformations that are not too large. In Fig. 5(d), Leuven, SURF is higher at all five pairs, by 5 to 10 points (measured).
3. §4.2 explains SIFT's weaker results on Trees, Boat and Ubc by its limited detector repeatability; Fig. 5 shows no SIFT repeatability.
4. §4.3 says detection and description are "typically an order of magnitude faster" than SURF. From Table 1 this holds for description and the total; detection alone is 6.3× (derived), on one image.
5. §3.1 gives the patch side for the inter-layer check as "2 pixels", while the refinement uses $3\times3$ score patches. A side of 2 pixel units spanning three sample centres would reconcile them (derived reading; the paper does not say).
6. Fig. 3 and §3.2.1 describe Gaussian smoothing with $\sigma$; the final implementation uses a box mean of side $2.6\sigma$ (§3.4). Not a contradiction, but results refer to the box filter.

# Not stated

The release answers several of these points (see Repository facts); they remain absent from the paper.

- Circle radii, points per circle, $\sigma$ values and the proportionality constant (only Fig. 3 carries them).
- $L$, the number of long pairs; the order of the bits in the string.
- The factor between keypoint scale $t$ and the region radius used in the repeatability test.
- Default value of $T$, and the thresholds used for Figs. 5 and 6.
- The interpolation at patch boundaries; whether the 1-D parabola is fitted in $t$ or $\log_2 t$ (Fig. 1 draws $\log_2 t$); the scale assigned to $d_{-1}$.
- Which layers can report keypoints; in particular how the top layer $d_{n-1}$, which has no layer above, is treated.
- The down-sampling filter for half-sampling and for the factor 1.5.
- The number of discrete rotations and scales in the look-up table.
- Handling of keypoints whose pattern crosses the image border.
- Grey-value conversion and pixel type.
- The BRIEF patch size used for Fig. 7.
- SURF variant and descriptor length, and SIFT settings other than the detection threshold.
- Repeatability on Bikes, Trees and Ubc; any ablation of $N$, of the thresholds or of the box filter.

# Atlas update plan

No BRISK page exists. This paper warrants an algorithm page: a distinct detector and binary descriptor described on no current page. No relation is confirmed, so no `Relations:` line is recorded; the proposals are in the table above.

## NEW: brisk
Type: algorithm
Category: features (same family as `brief` and `orb`)
Primary source: this paper
- Goal: scale- and rotation-invariant keypoints with a 512-bit binary descriptor at low cost.
- Algorithm: pyramid of octaves and intra-octaves; FAST 9-16 score; non-maximum suppression across layers; quadratic refinement; pattern of Fig. 3; Eqs. 1-5; Hamming matching. Give radii, counts per circle and $\sigma$ as facts of the authors' release (commit above); the text does not state them and Fig. 3 agrees.
- Implementation: box mean of side $2.6\sigma$ on an integral image; look-up table over rotations and scales.
- Remarks: long pairs for orientation, short pairs for bits; cost of invariance against BRIEF (Fig. 7); sensitivity to blur; timings with hardware, image size and point counts (Tables 1, 2).
- References: this paper; `rosten2006-fast`; `calonder2010-brief`; `bay2006-surf`; `lowe2004-sift`.
- Relations (proposed, to confirm): FAST and BRIEF feed into it (authored on those pages); compared with SIFT and SURF.

## UPDATE: fast-corner-detector
Section: frontmatter relations
- Proposed `feeds_into` brisk, once the page exists.

## UPDATE: brief
Section: frontmatter relations, Remarks
- Proposed `feeds_into` brisk. One Remarks point: on Wall 1-2, BRIEF64 and the unrotated single-scale BRISK are very similar, and both are above the invariant versions (Fig. 7a).

## UPDATE: sift
Section: Remarks (already names BRISK as a possible descriptor partner for FAST)
- Once the page exists, link it. No other edit proposed.

# Provenance

- Claims and positioning: abstract and §1, pp. 1-2; §2, p. 2; §5, pp. 7-8.
- Layers, FAST masks, non-maximum suppression, refinement: §3.1, pp. 2-3; Fig. 1, p. 3; Fig. 2, p. 3.
- Sampling pattern, Fig. 3, Eqs. 1-4, thresholds: §3.2.1, p. 4. Eq. 5, length, differences from BRIEF: §3.2.2, p. 4. Matching: §3.3, p. 4.
- Implementation: §3.4, p. 5.
- Protocol and repeatability: §4, §4.1, p. 5; Figs. 4, 5, pp. 5-6. Precision-recall: §4.2, p. 6; Fig. 6, p. 6. BRIEF comparison: §4.2, p. 7; Fig. 7, p. 7.
- Timings: §4.3, p. 7; Tables 1, 2, p. 7. Example: §4.4, p. 7; Fig. 8, p. 8.

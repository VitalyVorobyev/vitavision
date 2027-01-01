---
title: "Feature Descriptors"
date: 2026-05-16
summary: "Fixed-length vectors encoding the local image appearance around a keypoint, built so the same physical point yields similar descriptors across views — the basis for descriptor matching."
tags: ["local-descriptors", "binary-descriptor"]
author: "Vitaly Vorobyev"
domain: features
difficulty: intermediate
prerequisites:
  - image-gradient
sources:
  primary: lowe2004-sift
  references:
    - dalal2005-hog
    - calonder2010-brief
    - rublee2011-orb
    - mikolajczyk2005-descriptors
    - leutenegger2011-brisk
    - alcantarilla2012-kaze
---

# Definition

A feature descriptor is a fixed-length vector encoding the local image appearance around a detected keypoint, constructed so that the same physical surface point produces vectors with small mutual distance across different views.

:::definition[Feature descriptor]
Given a grayscale image $I$ and a keypoint with location $(x, y)$, scale $\sigma$, and orientation $\theta$, a feature descriptor is a mapping

$$\phi : \mathcal{P}(I, x, y, \sigma, \theta) \;\longrightarrow\; \mathbb{R}^d \;\text{or}\; \{0, 1\}^d,$$

where $\mathcal{P}$ denotes the normalized image patch extracted at the keypoint's support region. With an affine-covariant detector the support region is an ellipse, mapped to a circle before description; Mikolajczyk and Schmid use a measurement region three times larger than the detected one. The invariance goal is that $\|\phi(I_1) - \phi(I_2)\|$ is small when $I_1$ and $I_2$ depict the same physical point under viewpoint change, illumination change, or noise, and large otherwise. For correspondence search, descriptors are compared under a distance suited to the descriptor: commonly Euclidean ($L_2$) for float histograms, Mahalanobis for filter responses and moments, Hamming for binary strings. Matches are then selected by nearest neighbour, by the ratio of the two nearest distances, or by a distance threshold alone ([feature matching](/atlas/feature-matching)).
:::

Descriptors differ in what they encode and how they achieve invariance. Gradient-orientation-histogram descriptors (SIFT, HOG) accumulate image gradient directions into spatial bins and normalize the histogram vector (SIFT: the whole descriptor; HOG: each overlapping block) to remove contrast variation. GLOH replaces SIFT's square grid by 17 log-polar cells with 16 orientations (272 bins), reduced to 128 by PCA. Low-dimensional families use filter responses or moments (steerable filters, differential invariants, complex filters, gradient moments). [KAZE](/atlas/kaze) uses the 64-value M-SURF descriptor: in its nonlinear scale space, the first derivatives and their absolute values are summed over $4 \times 4$ subregions around the keypoint. Binary descriptors (BRIEF, ORB, BRISK) replace the float vector with a bit string produced by pairwise pixel-intensity comparisons, enabling Hamming-distance matching via bitwise XOR and hardware popcount.

# Mathematical Description

## Gradient-orientation-histogram descriptors

### SIFT descriptor

SIFT builds its descriptor from image gradients sampled in the normalized frame of the keypoint. After assigning orientation $\theta$ by finding the dominant peak in a 36-bin gradient-orientation histogram computed over a Gaussian window with $\sigma_w = 1.5 \times \sigma_{\text{keypoint}}$, a $16 \times 16$ neighborhood is sampled in the keypoint's rotated coordinate frame. The neighborhood is divided into a $4 \times 4$ grid of cells; each cell accumulates an 8-bin orientation histogram, yielding

$$d_{\text{SIFT}} = 4 \times 4 \times 8 = 128 \text{ dimensions.}$$

Votes are weighted by gradient magnitude and by a Gaussian spatial window; trilinear interpolation distributes each vote across adjacent spatial cells and orientation bins. The resulting vector is $L_2$-normalized, each element clamped to $0.2$ to suppress nonlinear illumination effects, then renormalized:

$$\hat{\phi} = \frac{\phi}{\|\phi\|_2}, \quad \hat{\phi}_i \leftarrow \min(\hat{\phi}_i,\ 0.2), \quad \hat{\phi} \leftarrow \frac{\hat{\phi}}{\|\hat{\phi}\|_2}.$$

The $4 \times 4 \times 8$ configuration was determined by an experimental sweep over descriptor widths and orientation counts; on hard viewpoint changes, more orientations or a larger grid can hurt matching by making the descriptor more sensitive to distortion (in some simpler cases $5 \times 5$ and larger arrays still improved slightly).

### HOG descriptor

HOG computes a dense descriptor over a fixed detection window by dividing it into cells and grouping cells into normalized blocks. For the standard $64 \times 128$ pedestrian window, cells are $8 \times 8$ pixels; each pixel casts a gradient-magnitude-weighted vote into one of 9 unsigned orientation bins spanning $0°$–$180°$, with bilinear interpolation in both orientation and position. Cells are grouped into $2 \times 2$ cell blocks ($16 \times 16$ pixels) with a stride of 8 pixels (50% overlap):

$$d_{\text{HOG}} = 7 \times 15 \times 4 \times 9 = 3780 \text{ dimensions,}$$

where $7 \times 15$ counts the block positions across the window. Each block descriptor is normalized by L2-Hys: $L_2$-normalize the raw block vector, clip each element to $0.2$, then renormalize — the same clipping constant used in SIFT. Gradients are computed with the centred filter $[-1, 0, 1]$ without prior smoothing; moving from $\sigma = 0$ to $\sigma = 2$ Gaussian pre-smoothing reduces recall from 89% to 80% at $10^{-4}$ false positives per window. Unsigned orientations outperform signed for pedestrian detection because clothing colour variability makes gradient sign uninformative.

## Binary descriptors

### BRIEF

BRIEF encodes a Gaussian-smoothed patch of size $S \times S$ as a bit string by running $n_d$ pairwise pixel-intensity tests. Each bit is a single comparison:

$$\tau(p;\, x, y) := \begin{cases} 1 & \text{if } p(x) < p(y) \\ 0 & \text{otherwise} \end{cases}$$

where $p(x)$ is the smoothed intensity at location $x$. Packing $n_d$ tests yields

$$f_{n_d}(p) = \sum_{1 \le i \le n_d} 2^{i-1}\,\tau(p;\, x_i, y_i).$$

$n_d \in \{128, 256, 512\}$ bits correspond to BRIEF-16, BRIEF-32, BRIEF-64 (trailing number is storage in bytes); BRIEF-32 is the standard operating point. The pixel-pair offset table is drawn once from a zero-mean isotropic Gaussian with variance $\sigma^2 = S^2/25$, which holds a small advantage over the other random sampling geometries in most cases and clearly beats a regular polar layout. Patch smoothing (Gaussian $\sigma = 2$, $9 \times 9$ kernel) is mandatory — without it, each test evaluates a single noisy pixel. Matching uses Hamming distance,

$$d_H(\mathbf{b}_1, \mathbf{b}_2) = \text{popcount}(\mathbf{b}_1 \oplus \mathbf{b}_2),$$

computable with XOR and hardware `POPCNT` instructions (four 64-bit words for BRIEF-32). No orientation correction is applied; BRIEF is rotation-sensitive by design.

### ORB: steered BRIEF with learned uncorrelated tests

ORB replaces BRIEF's random test table with a rotation-corrected, learned set. Keypoint orientation is estimated by the intensity centroid of a circular patch:

$$\theta = \text{atan2}(m_{01},\, m_{10}), \quad m_{pq} = \sum_{x,y} x^p y^q\, I(x, y).$$

The orientation is discretized to a $12°$ step, enabling a precomputed lookup table of rotated test patterns. The steered descriptor evaluates 256 binary tests on a $31 \times 31$ patch, each comparing the mean intensity of two $5 \times 5$ sub-windows. The test table is selected by greedy search over ${\sim}205{,}590$ candidate pairs to maximize per-test variance (mean response near $0.5$) and minimize pairwise correlation — recovering the variance that naive steering of a Gaussian-random BRIEF table destroys.

### BRISK: fixed concentric pattern

[BRISK](/atlas/brisk) samples a fixed pattern of $N = 60$ points on circles concentric with the keypoint, scaled to the keypoint's scale, and smooths each point in proportion to the spacing of the points on its circle. Point pairs that are far apart give an orientation $\alpha$ from the average of their local intensity gradients. The pattern is rotated by $\alpha$, and every pair of nearby points gives one brightness comparison, 512 bits in total, matched by Hamming distance.

## Evaluating descriptors

Mikolajczyk and Schmid measure how many of the true region correspondences between two images a descriptor recovers, and at what share of false matches. The two images are related by a homography: the scene is planar or the camera position is fixed.

### Support region and normalisation

- For scale- and affine-covariant detectors the measurement region is three times larger than the detected region. Harris points keep a fixed $41 \times 41$ pixel window.
- The region, a circle or an ellipse, is mapped to a circular patch of size 41 pixels. A larger region is smoothed first with a Gaussian whose standard deviation is the ratio of the two sizes.
- Spin images, differential invariants and complex filters are rotation invariant by construction. For the other descriptors the patch is rotated to the dominant gradient orientation.
- Illumination change is modelled as $aI(\mathbf{x}) + b$ and removed by normalising the patch with the mean and standard deviation of its intensities.

### Recall and 1-precision

Let $A$ be a measurement region in the reference image and $B$ one in the second image, each a $3 \times 3$ symmetric conic matrix that is negative inside the region $R(\cdot)$. Let the homography $H$ map reference points to the second image. The overlap error is

$$
\epsilon_S = 1 - \frac{|R(A) \cap R(H^\top B H)|}{|R(A) \cup R(H^\top B H)|},
$$

with areas counted in pixels. The paper writes the ratio as $(A \cap H^\top B H) / (A \cup H^\top B H)$; the direction of $H$ and the conic form are conventions that make the expression exact. Two regions correspond, and a match between them is correct, when $\epsilon_S < 0.5$. Every other match is false.

$$
\text{recall} = \frac{\#\,\text{correct matches}}{\#\,\text{correspondences}}, \qquad 1 - \text{precision} = \frac{\#\,\text{false matches}}{\#\,\text{correct matches} + \#\,\text{false matches}}.
$$

A curve is traced by sweeping the threshold $t$ of the matcher, which is one of three: a threshold on the descriptor distance, the nearest neighbour under that threshold, or the nearest neighbour under a threshold on the ratio of the two nearest distances ([matching strategies](/atlas/feature-matching#matching-strategies)).

The overlap error at a fixed centre offset falls when both regions are enlarged: for an offset of 4 px it is 0.40 at radius 10 and 0.16 at radius 30 (derived). The factor of three is therefore part of the criterion. As an implementation convention, report the number of correspondences and the matcher with every recall value, and state whether the correspondences are counted as region pairs or as reference regions with at least one partner.

### Results of the 2005 comparison

- In an evaluation of ten descriptors on Harris- and Hessian-based regions of planar or fixed-camera image pairs (viewpoint, scale, rotation, blur, JPEG and illumination changes, mostly with distance-threshold matching), the authors report GLOH as best in most tests, closely followed by SIFT. The order of the two depends on scene and detector: SIFT is ahead in the textured viewpoint and blur tests, and on Harris-Laplace regions under scale change for 1-precision above 0.1. Each curve comes from one image pair, with correct matches defined by $\epsilon_S < 0.5$.
- Among the low-dimensional descriptors of that study (steerable filters with 14 values, gradient moments with 20, complex filters with 15, differential invariants with 8), gradient moments and steerable filters performed best, below the SIFT-based descriptors; on image rotation with fixed-size Harris patches the moments scored low.
- Descriptor results were slightly but systematically better on Hessian-based than on Harris-based regions, which the authors attribute to higher accuracy of the regions.
- On one structured viewpoint pair with Hessian-Affine regions, GLOH did best with 128 PCA components, slightly worse with 40 and much worse with all 272 dimensions.

The study does not include BRIEF, ORB, BRISK, SURF, HOG or descriptors computed by neural networks, and it does not test the difference-of-Gaussian detector.

# Numerical Concerns

**Histogram normalization and clamping.** Both SIFT and HOG $L_2$-normalize, clip each element at $0.2$, then renormalize. The clip threshold was determined experimentally for $L_2$-normalized float descriptors; it suppresses large gradient magnitudes caused by camera saturation or by illumination that affects differently oriented 3D surfaces unequally, without discarding orientation information. Omitting normalization entirely costs HOG roughly 27% recall at $10^{-4}$ false positives per window.

**Orientation quantization.** SIFT uses 8 orientation bins per cell; HOG uses 9 unsigned bins. Performance degrades sharply with fewer bins, and finer quantization yields diminishing returns while increasing dimension. Both interpolate votes across bin boundaries — trilinear for SIFT, bilinear for HOG — to remove discontinuities as the patch rotates.

**Rotation and scale handling.** SIFT achieves rotation invariance by rotating the descriptor grid to the dominant orientation and scale invariance by sampling the grid at the keypoint's scale. HOG achieves neither — it is a fixed-window, upright descriptor for sliding-window detection. BRIEF is rotation-sensitive above $10$–$15°$ in-plane rotation; ORB recovers rotation invariance through the intensity-centroid orientation discretized to $12°$ steps.

**Dimensionality and distance metric.** SIFT is a 128-D float vector (512 bytes); BRIEF-32 is 32 bytes — a $16\times$ storage reduction relative to 4-byte-float SIFT. Hamming distance over binary strings differs fundamentally from Euclidean distance over float vectors: non-matching BRIEF-32 distances are roughly Gaussian about 128 (of a maximum 256), giving clear separation from matching pairs at short to moderate baselines. Use the descriptor's native metric.

**Patch-smoothing consistency.** Descriptors are comparable only if computed with the same test pattern and the same smoothing kernel (an implementation convention). HOG's constraint is inverted — any significant Gaussian smoothing before gradient computation damages performance.

# Where it appears

The five registered pages below differ along the float-vs-binary and rotation-invariance axes; ORB and BRISK are both binary and rotation-invariant, and differ in how the tests are chosen and the orientation is found.

- [sift](/atlas/sift) — gradient-orientation-histogram descriptor; 128-D float vector from a $4 \times 4$ grid of 8-bin histograms; $L_2$-normalized with $0.2$ clamping; rotation invariance via dominant-orientation alignment, scale invariance via DoG keypoint detection.
- [hog-descriptor](/atlas/hog-descriptor) — dense gradient-orientation-histogram descriptor; 3780-D vector for a $64 \times 128$ window with L2-Hys normalization; no rotation or scale invariance; designed for sliding-window detection feeding a linear SVM rather than keypoint matching.
- [brief](/atlas/brief) — binary descriptor; $n_d \in \{128, 256, 512\}$ bits from pairwise pixel-intensity comparisons on a Gaussian-smoothed patch; Hamming-distance matching; rotation-sensitive; detector-agnostic.
- [orb](/atlas/orb) — rotation-invariant binary descriptor (rBRIEF) paired with an oriented FAST detector; 256-bit descriptor with orientation from the intensity centroid and a learned, variance-maximizing test table.
- [brisk](/atlas/brisk) — binary descriptor on a fixed concentric sampling pattern; 512 bits; orientation from long-distance point pairs; paired with its own scale-space FAST detector.

# References

1. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* International Journal of Computer Vision, 60(2):91–110, 2004.
2. N. Dalal, B. Triggs. *Histograms of Oriented Gradients for Human Detection.* IEEE CVPR, 2005.
3. M. Calonder, V. Lepetit, C. Strecha, P. Fua. *BRIEF: Binary Robust Independent Elementary Features.* ECCV, 2010.
4. E. Rublee, V. Rabaud, K. Konolige, G. Bradski. *ORB: An Efficient Alternative to SIFT or SURF.* IEEE ICCV, 2011.
5. K. Mikolajczyk, C. Schmid. *A Performance Evaluation of Local Descriptors.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 27(10):1615–1630, 2005.
6. S. Leutenegger, M. Chli, R. Siegwart. *BRISK: Binary Robust Invariant Scalable Keypoints.* IEEE ICCV, 2011.
7. P. F. Alcantarilla, A. Bartoli, A. J. Davison. *KAZE Features.* ECCV, 2012.

---
paper_id: mikolajczyk2005-descriptors
title: "A performance evaluation of local descriptors"
authors: ["K. Mikolajczyk", "C. Schmid"]
year: 2005
url: https://www.robots.ox.ac.uk/~vgg/research/affine/det_eval_files/mikolajczyk_pami2004.pdf
created: 2027-01-01
relevant_atlas_pages: [feature-descriptors, feature-matching, sift, surf, brief, hog-descriptor]
---

Cache edition note: the cached PDF (16 pages) is the published article, IEEE TPAMI vol. 27, no. 10, October 2005, pp. 1615-1630. Page numbers below are journal pages. The paper has no appendix and no numbered equations. Bracketed numbers such as [32] are the paper's own reference numbers. Values marked "read from plot" are estimates from the rendered figures.

# Setting

Comparison of local photometric descriptors computed on interest regions, for "matching and recognition of the same scene or object observed under different viewing conditions" (§1, p. 1615). Gray-value images only (§1). Input: two images related by a homography, regions from one of five detectors, and a descriptor per normalised region. Output: recall against 1-precision curves for the image pair, per descriptor. Object-category recognition and texture classification are outside the evaluation (§1, §5).

The authors' earlier version is CVPR 2003 [31]. This one adds descriptors, detectors and scene types, replaces the ROC criterion by recall-precision for image pairs, and introduces GLOH; "The ranking of the top descriptors is the same as in the ROC-based evaluation [31]" (§1, p. 1615).

# Core idea

Every descriptor is computed on the same normalised patches, and matches between two images are scored against ground truth given by a homography and an area-overlap test between regions. Varying the distance threshold of the matcher traces one curve per descriptor. The paper also proposes GLOH, SIFT computed on a log-polar location grid with 16 orientation bins and reduced to 128 dimensions by PCA (§3.2, p. 1619).

# Claimed contributions

No enumerated list. The authors' own statements:

- C1: an evaluation "for different descriptors, different interest regions, and for different matching approaches" (§1, p. 1615).
- C2: "our new descriptor, gradient location and orientation histogram (GLOH), which is an extension of the SIFT descriptor, is shown to outperform SIFT as well as the other descriptors" (§1, p. 1615).
- C3: "the ranking of the descriptors is mostly independent of the interest region detector and that the SIFT-based descriptors perform best. Moments and steerable filters show the best performance among the low dimensional descriptors." (Abstract, p. 1615).

# Support regions and normalisation

## Detectors (§3.1.1, p. 1618)

| Detector | Invariance stated | Construction |
|---|---|---|
| Harris points [15] | rotation | fixed 41×41 pixel neighbourhood centred on the point |
| Harris-Laplace [29] | rotation, scale | scale-adapted Harris function in space, Laplacian-of-Gaussian selection in scale; circular region; corner-like structures |
| Hessian-Laplace [25], [32] | rotation, scale | maxima of the Hessian determinant in space, of the LoG in scale; circular; blob-like |
| Harris-Affine [32] | affine | Harris-Laplace location and scale, affine adaptation by the second moment matrix |
| Hessian-Affine [33] | affine | Hessian-Laplace location and scale, affine adaptation |

The Laplace and Affine versions use the same points; only the region shape differs. Thresholds are those of [32] (not printed). 200 to 3,000 regions per image, depending on content.

Without an experiment in this paper, §3.1.1 states that Hessian-Laplace localises more accurately in scale space than DoG, "as DoG also responds to edges and detection is unstable in this case", and selects scale more accurately than Harris-Laplace.

## Normalisation (§3.1.2, p. 1618)

1. **Measurement region.** Three times larger than the detected region, for all scale and affine detectors. The reason given is that blob detectors put the signal changes on the blob boundary. Whether the factor is linear or in area is not said. Harris points keep the fixed 41×41 window.
2. **Shape and size.** The region (circle or ellipse) is mapped to a circular region of constant radius; the normalised patch size is "arbitrarily set to 41 pixels" (a similar size was used in [19], PCA-SIFT).
3. **Anti-aliasing.** Regions larger than the normalised size are smoothed first, with a Gaussian whose $\sigma$ is the ratio measurement region size / normalised region size.
4. **Rotation.** Spin images, differential invariants and complex filters are rotation invariant by construction. For the other descriptors the patch is rotated to the dominant gradient orientation, computed "in a small neighborhood of the region center": histogram of gradient angles weighted by gradient magnitude, largest bin (as in [25]). One orientation per region.
5. **Illumination.** Model $aI(\mathbf{x}) + b$. The patch is normalised with the mean and standard deviation of its pixel intensities; all evaluated regions are, "if not stated otherwise". Alternative for derivative descriptors (steerable filters, differential invariants): differentiation removes $b$, and dividing higher-order derivatives by the gradient magnitude raised to the appropriate power removes $a$. The paper says a similar normalisation is possible for moments and complex filters and was not implemented.

# Descriptors (§3.2, pp. 1618-1619)

Ten descriptors, computed on the normalised patches.

| Descriptor | Dim. | Construction | Distance |
|---|---|---|---|
| SIFT [25] | 128 | Lowe's code. 3-D histogram: 4×4 location grid × 8 orientations, weighted by gradient magnitude (§2.1). Normalised by the square root of the sum of squared components | Euclidean |
| GLOH (new) | 128 (from 272) | see below | Euclidean |
| Shape context [3] | 36 | Canny [5] edge points; 9 log-polar location bins with radii 6, 11, 15, four in angle (Fig. 1e); 4 orientations (horizontal, vertical, two diagonals). Authors' change: each point is weighted by gradient magnitude. They say the original used edge point locations only, not orientations | Euclidean |
| PCA-SIFT [19] | 36 (from 3,042) | gradients in $x$ and $y$ sampled at 39×39 locations, then PCA | Euclidean |
| Spin image [21] | 50 | 5 rings centred on the region, a 10-bin normalised intensity histogram in each | Euclidean |
| Steerable filters [12] | 14 | Gaussian derivatives with $\sigma = 6.7$ on the 41-pixel patch, up to 4th order, computed on the rotated patch | Mahalanobis |
| Differential invariants [20] | 8 | same derivatives, invariants up to 3rd order | Mahalanobis |
| Complex filters [37] | 15 | $K_{mn}(x,y) = (x+iy)^m (x-iy)^n G(x,y)$ on a unit disk sampled at 41×41, $m+n \le 6$; the modulus of each response is used; $m=n=0$ is the mean intensity (derived: with $m \ge n$ there are 16 such filters, 15 without $m=n=0$) | Mahalanobis |
| Moment invariants [43] ("gradient moments") | 20 | moments of the $x$ and $y$ derivative images up to order 2 and degree 2 (formula below); originally computed on colour images | Mahalanobis |
| Cross-correlation | 81 | region smoothed and sampled at 9×9 locations | cross-correlation |

$$
M^a_{pq} = \frac{1}{xy} \sum_{x,y} x^p y^q \,[I_d(x,y)]^a
$$

$p+q$ is the order, $a$ the degree, $I_d$ the image gradient in direction $d$. Dimension $2 \times 10$, without $M^a_{00}$. (§2.4 defines the moments of [43] as an integral of the intensity $I$ over a region.)

## GLOH in detail (§3.2, p. 1619)

Introduced as "an extension of the SIFT descriptor designed to increase its robustness and distinctiveness".

- Location grid: log-polar, 3 bins in radius with "the radius set to 6, 11, and 15", 8 in angle; the central bin is not divided in angle. 17 location bins ($1 + 2 \times 8$).
- Gradient orientations: 16 bins.
- Histogram: $17 \times 16 = 272$ values.
- PCA: covariance estimated on 47,000 image patches from various images, not the test images (§3.3.1); the 128 largest eigenvectors are used.

The paper introduces GLOH with "We compute the SIFT descriptor for a log-polar location grid", so magnitude weighting (§2.1) and normalisation of the histogram (§3.2) are presumably those of SIFT; it does not repeat them for GLOH. Not stated for GLOH: the unit of the radii (pixels of the 41-pixel patch is the natural reading), the angular origin of the bins, the orientation range (Fig. 1c draws 0 to $2\pi$ for SIFT), spatial Gaussian, interpolation between bins, whether normalisation or clipping comes before or after PCA, and mean subtraction in PCA.

## Distance and covariance estimation (§3.2, p. 1619)

- Mahalanobis: one covariance matrix $C$ per descriptor/detector combination, the same in all experiments. Estimated on 21 image sequences of planar scenes under all the evaluated transformations, distinct from the test data: about 15,000 chains of corresponding regions with at least three regions per chain, chains established with an independently estimated homography; the covariances of the individual chains are averaged. Diagonal covariance gave "nearly identical results".
- PCA uses a different covariance, computed from about 47,000 descriptors.

# Matching strategies (§4.1.1, p. 1622)

All three compare each descriptor of the reference image with each descriptor of the transformed image. $t$ is varied to draw the curve (§3.3.2).

1. **Threshold-based:** regions $A$ and $B$ are matched if the distance between $D_A$ and $D_B$ is below $t$. A descriptor can have several matches, several of them correct.
2. **Nearest neighbour (NN):** matched if $D_B$ is the nearest neighbour of $D_A$ and the distance is below $t$. A descriptor has only one match.
3. **Nearest neighbour distance ratio (NNDR):** as NN, with the threshold on the ratio of first to second neighbour distance,

$$
\frac{\|D_A - D_B\|}{\|D_A - D_C\|} < t,
$$

$D_B$ the first and $D_C$ the second nearest neighbour of $D_A$.

The paper uses threshold-based matching for its experiments after this comparison: nearest-neighbour techniques are difficult to apply when descriptors are searched in a large database, and threshold-based results "reflect the distribution of the descriptors in the space" (§4.1.1, pp. 1622-1623).

# Evaluation criterion (§3.3.2, pp. 1620-1621)

"Similar to the one proposed in [19]" (PCA-SIFT).

$$
\text{recall} = \frac{\#\,\text{correct matches}}{\#\,\text{correspondences}},
\qquad
1 - \text{precision} = \frac{\#\,\text{false matches}}{\#\,\text{correct matches} + \#\,\text{false matches}}
$$

Overlap error of two regions $A$, $B$ under the homography $H$ between the images:

$$
\epsilon_S = 1 - \frac{A \cap H^T B H}{A \cup H^T B H}
$$

- Computed numerically, by counting the pixels in the intersection and the union; details are deferred to [33].
- Computed for the **measurement regions**, the ones the descriptors use.
- A match is correct if $\epsilon_S < 0.5$; correspondences (the possible correct matches) are counted with the same test. Matches between regions with a larger error are not counted in recall.
- Why 50 % (§4.1.2, p. 1623): such regions "can be matched if they are centered on the same structure, unlike the regions which are shifted and only partially overlapping". With many detected regions, accidental overlap of regions on different structures is likely, and the wide tolerance yields many correspondences, "which also explains low recall".

Given recall $r$, precision $p$ and $N$ correspondences, correct matches are $Nr$ and false matches $Nr(1-p)/p$. The paper's example: $N = 3708$, $r = 0.3$, $1-p = 0.6$ gives 1,112 correct and 1,668 false matches. Recall and 1-precision "are independent terms": one is relative to correspondences, the other to the returned matches.

Reading curves (§3.3.2): a perfect descriptor has recall 1 at any precision. A horizontal curve means the recall is reached at high precision and is limited by the scene (similar structures) or by the remaining correspondences overlapping poorly. A slowly increasing curve shows the effect of the image degradation. Curves far apart or of different slopes show different distinctiveness and robustness.

# Data set (§3.3.1, pp. 1619-1620; Fig. 3, p. 1621)

Real images, six transformations. Rotation, scale change, viewpoint change and blur each have a **structured** scene (homogeneous regions with distinctive edge boundaries, e.g. graffiti, buildings) and a **textured** scene (repeated textures). JPEG and illumination have one scene each.

| Transformation | Fig. 3 panels | How it was produced | Magnitude |
|---|---|---|---|
| Rotation | a (structured), b (textured, scanned text per §4.3) | camera rotated about its optical axis | 30 to 45 degrees |
| Scale change (with rotation, §4.2) | c, d | camera zoom | factor 2 to 2.5; rotation 30 to 45 degrees |
| Viewpoint change | e, f | camera moved from fronto-parallel to a foreshortened view | "approximately 50-60 degrees" (see item 2 of the inconsistencies) |
| Blur | g, h | camera focus changed | not quantified |
| JPEG compression | i | `xv` image browser | quality parameter 5 % |
| Illumination | j | camera aperture varied | not quantified |

Scenes are planar or the camera position was fixed, so the images are related by a homography. Ground truth in two steps: an approximate homography from manually selected correspondences, warping the transformed image with it, then a robust small-baseline estimate of the residual homography from automatically detected and matched points [16]; the two are composed. Data: http://www.robots.ox.ac.uk/~vgg/research/affine.

The 21 sequences used for PCA and Mahalanobis covariances are a separate set.

The reported curves are for the image pairs of Fig. 3, one pair per figure. The paper says that performance is typically higher for smaller transformations with the same ranking, and that curves for large transformations are not smooth because correspondences are few; neither is shown.

# Results per transformation

Unless said otherwise: threshold-based matching, $\epsilon_S < 0.5$. "Corr." is the denominator on the plot's recall axis.

| Transformation (Fig.) | Regions, corr. | The authors' ranking or statement |
|---|---|---|
| Viewpoint 40-60°, structured (7a; same curves as 4a) | Hessian-Affine, 3708 | GLOH best (§4.1.4). Read from plot: second is SIFT above 1-precision of about 0.37 and PCA-SIFT below it; above about 0.8 SIFT passes GLOH |
| Viewpoint, structured (7b) | Harris-Affine, 2158 | slightly worse than on Hessian-Affine |
| Viewpoint, textured (7c, 7d) | Hessian-Affine 1740; Harris-Affine 1864 | SIFT best |
| Scale 2-2.5 + rotation, structured (8a, 8b) | Hessian-Laplace 3346; Harris-Laplace 2960 | GLOH best on Hessian-Laplace; on Harris-Laplace SIFT and shape context beat GLOH for 1-precision > 0.1 |
| Scale + rotation, textured (8c, 8d) | Hessian-Laplace 680; Harris-Laplace 289 | GLOH best on Hessian-Laplace (8c); SIFT and shape context on Harris-Laplace (8d); better than structured |
| Rotation 30-45°, structured (9a) | Harris points, 404 | all descriptors similar, curves horizontal; moments low |
| Rotation, scanned text (9b) | Harris points, 2563 | GLOH, SIFT, shape context best; moments, differential invariants, cross-correlation, complex filters fail |
| Blur, structured (10a) | Hessian-Affine, 3929 | GLOH and PCA-SIFT highest; shape context drops (edges disappear) |
| Blur, textured (10b) | Hessian-Affine, 5677 | all strongly affected; SIFT gives most matches; cross-correlation lowest of the high-dimensional, above the low-dimensional |
| JPEG, structured (11) | Hessian-Affine, 4371 | PCA-SIFT best at low false positive rate, SIFT above 0.2, GLOH between |
| Illumination (12b) | Hessian-Affine, 1882 | GLOH best; same score on Harris-Affine |

Plot readings at one operating point (approximate, read from plot, linear interpolation between markers):

| Figure, 1-precision | GLOH | SIFT | Shape context | PCA-SIFT |
|---|---|---|---|---|
| 7a, 0.6 | 0.30 | 0.25 | 0.21 | 0.20 |
| 7c, 0.5 | 0.33 | 0.37 | 0.33 | 0.17 |
| 8a, 0.2 | 0.42 | 0.35 | 0.33 | 0.30 |
| 8c, 0.2 | 0.63 | 0.61 | 0.59 | 0.46 |
| 10a, 0.33 | 0.40 | 0.31 | 0.20 | 0.37 |
| 12b, 0.5 | 0.49 | 0.47 | 0.47 | 0.37 |

Further statements, by section:

- **Viewpoint (§4.1, p. 1621):** "the most challenging transformation of the ones evaluated in this paper"; the local distortion is approximately affine; the pairs also contain some scale and brightness change.
- **Region and scene type (§4.1.4, p. 1624):** recall is better on the textured scene, but the structured scene (many corner-like structures) has far more regions, hence more accidental overlap, more correspondences and more correct matches in absolute number. The gap between SIFT-based and other descriptors is larger on the textured scene. GLOH on scale-invariant (Laplace) regions under viewpoint change is worse than many other descriptors, because those regions are not affine invariant.
- **Scale (§4.2, p. 1625):** all descriptors do better than under viewpoint change, since fewer region parameters are estimated. The structured scene has about 5 times (Hessian-Laplace) and 10 times (Harris-Laplace) more correspondences than the textured one. GLOH on affine regions scores slightly below the SIFT-based descriptors on scale-invariant regions and above all others.
- **Rotation (§4.3, pp. 1625-1627):** recall is below 1 because many correspondences are accidental (close Harris points with 41-pixel supports). With Harris points the only noise is localisation and orientation error, which matter less than the region error of Hessian-Affine. The orientation estimation error is judged small because the rotation-invariant descriptors do no better than those that rely on the estimated orientation. On the text image the descriptors "do not capture small variations in texture", giving many false matches.
- **Blur (§4.4, p. 1627):** all descriptors suffer although there is no geometric change; "the descriptors are not robust to such deformations. It is difficult to model these deformations, therefore, the comparisons on artificially generated data are frequently overly optimistic." GLOH on Harris-Affine is significantly lower than on Hessian-Affine; blur affects the Harris-Affine detector more. Har-Aff correspondences: 1,125 (structured), 6,197 (textured).
- **JPEG (§4.5, pp. 1627-1628):** better than blur, worse than rotation and scale change of structured scenes; every curve rises gradually, so every descriptor is affected. Har-Aff correspondences: 4,142.
- **Illumination (§4.6, p. 1628):** for steerable filters and differential invariants, patch normalisation is significantly better than the derivative-ratio invariants (Fig. 12a); "Theoretically, the two methods are equivalent", but the ratios amplify noise from region and location errors and from non-affine illumination changes. Without intensity normalisation the results are worse still, though not zero, since derivatives remove the offset. Har-Aff correspondences: 1,120.

## Matching example (§4.7, Fig. 13, Table 2, pp. 1628-1629)

Viewpoint change of more than 50 degrees; Hessian-Affine detects 2,511 and 2,337 regions; 747 correspondences; a fixed number of 400 nearest-neighbour matches.

| Descriptor | Recall | 1-precision | Correct of 400 |
|---|---|---|---|
| GLOH | 0.25 | 0.52 | 192 |
| SIFT | 0.24 | 0.56 | 177 |
| Shape context | 0.22 | 0.59 | 166 |
| PCA-SIFT | 0.19 | 0.65 | 139 |
| Moments | 0.18 | 0.67 | 133 |
| Cross-correlation | 0.15 | 0.72 | 113 |
| Steerable filters | 0.12 | 0.78 | 90 |
| Spin images | 0.09 | 0.84 | 64 |
| Differential invariants | 0.07 | 0.87 | 54 |
| Complex filters | 0.06 | 0.89 | 44 |

# Effect of the choices

## Matching strategy (§4.1.1, Fig. 4; one pair, Fig. 3e, Hessian-Affine)

- The ranking is similar for all three.
- Precision is higher for NN and NNDR than for thresholding: the nearest neighbour is mostly correct while the distance between similar descriptors varies strongly with the transformation; NN keeps only the best match. NNDR additionally penalises descriptors with many similar matches, which improves precision further.
- Under NNDR, SIFT is significantly better than PCA-SIFT, GLOH scores like SIFT, cross-correlation and complex filters do slightly better than under the other two strategies, and moments perform as well as cross-correlation and PCA-SIFT. (Read from plot 4c: below 1-precision of about 0.2, PCA-SIFT is above SIFT.)
- Correspondences on the axes: 3708 (threshold), 926 (NN and NNDR).

## Overlap error (§4.1.2, Fig. 5; same pair)

Distance threshold fixed per descriptor so that precision is 0.5; correspondences binned by overlap error (the "20 %" point covers 10 to 20 %).

- Recall falls as the error grows; ranking as before. Below 10 % there are few correspondences, and nearly 90 % are matched by the SIFT-based descriptors, PCA-SIFT, moments and cross-correlation (Fig. 5a).
- Cross-correlation falls faster than the other high-dimensional descriptors, read as lower robustness to detector inaccuracy.
- Most correspondences lie between 10 and 60 % overlap error, most correct matches between 10 and 40 % (Fig. 5b).
- GLOH on Hessian-Laplace has no correspondences below 20 % error; at large errors (read from plot: the 60 and 70 % points) it is slightly above the others because the error of circular regions is mainly a size difference, while the error of affine regions includes affine deformation.

Read from plot 5a, recall at the 20 / 30 / 40 / 50 % points: GLOH 0.72 / 0.62 / 0.43 / 0.21; SIFT 0.73 / 0.52 / 0.38 / 0.17; cross-correlation 0.54 / 0.47 / 0.25 / 0.15.

## Descriptor dimension (§4.1.3, Fig. 6, Table 1; same pair)

- Filter descriptors: higher order helps. Steerable filters 4th order (14) above 3rd (9), "small but noticeable"; differential invariants 3rd (9) above 2nd (5); complex filters 15 above 9. Steerable filters beat differential invariants of the same order; the products needed for rotation invariance add instability.
- GLOH: 128 best, 40 slightly lower, all 272 much lower.
- PCA-SIFT: 36 best against 20 and 100.
- Cross-correlation: 81 (9×9) best against 36 (6×6) and 400 (20×20).
- These dimensions (128, 36, 81) are used in all other experiments.

Read from plot 6b, recall at 1-precision 0.6: GLOH-128 0.30, GLOH-40 0.27, GLOH-272 0.20; PCA-SIFT 36 / 100 / 20 about 0.20 / 0.18 / 0.16; cross-correlation 81 / 36 / 400 about 0.10 / 0.07 / 0.025.

Table 1, eigenvalues of the PCA of the variance-normalised descriptors (sum of the first 10 / of all): PCA-SIFT 1.0839e12 / 1.9743e12; GLOH 1.4085e11 / 2.8277e11; SIFT 3.4210e9 / 6.4541e9; shape context 3.3582e9 / 7.1149e9; spin images 4.4791e9 / 5.2355e9; cross-correlation 1.0657e9 / 1.4076e9; steerable 4.1529e7 / 4.2909e7; differential invariants 2.5970e7 / 2.6349e7; complex 1.6328e7 / 1.8264e7; moments 1.3829e7 / 1.8100e7. The authors read the sums as captured variance, hence distinctiveness, and add that robustness is equally important, so rankings may differ in other experiments.

## Detector

- Ranking "mostly independent of the interest region detector" (Abstract).
- Hessian-based regions give slightly but systematically better results than Harris-based ones, attributed to higher accuracy (§4.1.4, §5); Laplacian scale selection suits blobs.
- Affine regions are needed under viewpoint change (§4.1.4); they can also be used under scale change with a suitable descriptor (§4.2).

## Region size

The paper has no experiment that varies it. The factor 3 and the 41-pixel patch are fixed (§3.1.2). §5 states that blob-like regions have no significant signal changes at the centre, "therefore descriptors perform better on larger neighborhoods".

# Conclusions as worded (§5, p. 1629)

- "In most of the tests, GLOH obtains the best results, closely followed by SIFT. This shows the robustness and the distinctive character of the region-based SIFT descriptor."
- "Shape context also shows a high performance. However, for textured scenes or when edges are not reliable, its score is lower."
- "The best low-dimensional descriptors are gradient moments and steerable filters. They can be considered as an alternative when the high dimensionality of the histogram-based descriptors is an issue."
- "Differential invariants give significantly worse results than steerable filters, which is surprising as they are based on the same basic components (Gaussian derivatives). The multiplication of derivatives necessary to obtain rotation invariance increases the instability."
- "Cross correlation gives unstable results. The performance depends on the accuracy of interest point and region detection, which decreases for significant geometric transformations."
- "The results are slightly but systematically better on Hessian regions than on Harris regions due to their higher accuracy."
- "The ranking of the descriptors is similar for different matching strategies. We can observe that SIFT gives relatively better results if nearest neighbor distance ratio is used for thresholding."
- "the comparison seems to indicate that robust region-based descriptors perform better than point-wise descriptors." The comparison is "not exhaustive".

Proposed as further work: more scene categories, correlation with patch alignment (for verification only, being very time consuming), recognition and classification of object and scene categories, texture classification.

# Assumptions

1. The images are related by a homography (planar scene or fixed camera position) (§3.3.1). Hard for the criterion.
2. A viewpoint change is locally approximately affine (§4.1).
3. Illumination change is affine in intensity, $aI+b$, for the patch normalisation to cancel it (§3.1.2).
4. Two regions with $\epsilon_S < 0.5$ show the same structure (§4.1.2); the paper notes that accidental overlaps also pass.

# Failure regime

- Blur: all descriptors, most on textured scenes (§4.4).
- Repeated fine structure (scanned text): low precision and recall (§4.3).
- JPEG at quality 5 %: all affected (§4.5).
- Scale-only regions under viewpoint change (§4.1.4).
- Shape context where edges are unreliable: strong blur, textured scenes (§4.4, §5).
- Cross-correlation under detector inaccuracy (§4.1.2, §5).

# Numerical sensitivity

- Ratios of derivatives amplify noise from location and region error (§4.6); products of derivatives for rotation invariance add instability (§4.1.3, §5).
- High-order, high-degree moments are sensitive to small geometric and photometric distortions (§2.4).
- More dimensions is not monotonically better for the sampled, PCA-reduced or raw high-dimensional descriptors (§4.1.3, Fig. 6b).

# Applicability

- Use when: a sourced definition of recall, 1-precision, overlap error and the NN / NNDR / threshold strategies is needed; a descriptor comparison on affine- or scale-normalised regions of planar scenes is needed; a description of GLOH.
- Don't use when: the question is about detectors' repeatability (companion comparison [33]), run time or memory, binary descriptors, learned descriptors, non-planar 3D scenes, or category recognition.
- Compared against: the ten descriptors above.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| sift | "We also propose an extension of the SIFT descriptor and show that it outperforms the original method." (Abstract) | none (no GLOH page) | high | Would be `extended_by` from sift to a GLOH page. |
| sift | "SIFT descriptors are computed for normalized image patches with the code provided by Lowe [25]." (§3.2) | none (self-contained use) | high | Only the descriptor of SIFT is evaluated; DoG detection is not. |
| harris1988-corner | "Harris points [15] are invariant to rotation." (§3.1.1) | none (component) | high | Used as a region detector. |
| canny1986-edge | "Edges are extracted by the Canny [5] detector." (§3.2) | none (data-flow) | high | Input of shape context. |
| mikolajczyk2005-affine-regions | "A comparison of state-of the art affine region detectors can be found in [33]." (§3.1) | none (companion study, no page) | high | Also the source of the overlap computation details. |
| matas2002-mser | "Matas et al. [28] introduced Maximally Stable Extremal Regions" (§3.1) | none | high | Mentioned, not evaluated. |

PCA-SIFT [19] (not registered): "a descriptor similar to the SIFT descriptor" that "performs better than the SIFT descriptor on artificially generated data" (§1.1). Shape context [3] (not registered): "similar to the SIFT descriptor, but is based on edges" (§3.2).

# Connections

- Builds on: lowe2004-sift (SIFT, dominant orientation), harris1988-corner, canny1986-edge; [19] (criterion), [29]-[33] (detectors, overlap error), none of these registered except mikolajczyk2005-affine-regions [33].
- Enables: none stated.
- Refutes / supersedes: none stated. The ranking puts PCA-SIFT below SIFT in most real-image tests, against [19]'s result on artificial data; the paper does not frame it as a refutation.

# Statements on existing Atlas pages

Caveat for all of them: this paper evaluates descriptors on Harris, Harris/Hessian-Laplace and Harris/Hessian-Affine regions. It never evaluates a DoG detector with SIFT, and SURF, BRIEF and HOG are not in it.

## feature-descriptors

| Page statement | This paper |
|---|---|
| A descriptor is computed on a normalised patch at a keypoint with location, scale, orientation | completes: the support region may be an affine (elliptical) region mapped to a circle, with the measurement region 3 times the detected one (§3.1.2) |
| "Matching is performed by nearest-neighbour search under the descriptor's native distance — Euclidean ($L_2$) for float vectors, Hamming for binary strings" | completes; too general, not wrong: nearest neighbour is two of the three strategies compared, and the Euclidean distance is used here for all histogram-based descriptors and PCA-SIFT. Missing are threshold-based matching, used for the main experiments (§4.1.1), and Mahalanobis distance (filters, moments) or cross-correlation (pixel samples) for other float descriptors (§3.2) |
| Gradient-orientation-histogram family (SIFT, HOG) | completes: GLOH (log-polar grid, 17 × 16, PCA to 128), shape context, PCA-SIFT, and non-histogram families (filters, moments, correlation) |
| SIFT descriptor: 4×4×8 = 128, magnitude-weighted, rotated to the dominant orientation | supports the grid, dimension, weighting and rotation (§2.1, §3.1.2, §3.2) |
| SIFT normalisation with clamping at 0.2 | not addressed; the paper's one-line description mentions only division by the Euclidean norm, while using Lowe's code |
| $16 \times 16$ sampling, Gaussian window, trilinear interpolation, 36-bin orientation histogram | not stated |
| "On hard viewpoint changes, more orientations or a larger grid can hurt matching" | no direct test. Fig. 6b shows PCA-reduced 128 well above all 272 dimensions of GLOH, which varies dimension after binning, not the binning itself |
| "Performance degrades sharply with fewer bins, and finer quantization yields diminishing returns" | not tested |
| "SIFT achieves rotation invariance by rotating the descriptor grid to the dominant orientation and scale invariance by sampling the grid at the keypoint's scale" | supports the approach (region-level normalisation, §3.1.2) |

## feature-matching

| Page statement | This paper |
|---|---|
| Nearest neighbour plus a filtering criterion | completes: NN with a distance threshold is one such filter; threshold-based matching without nearest neighbour is a third strategy, in which a descriptor can have several matches, so its output is not a partial assignment (§4.1.1) |
| "The simplest filter is the ratio test" | too strong: the plain distance threshold on the nearest neighbour is simpler, and the ratio test is described as similar to it with an additional penalty (§4.1.1) |
| Ratio test formula | supports (NNDR, §4.1.1), with the threshold swept, not fixed |
| A distinctive match has a uniquely close neighbour; ambiguous matches have two close candidates | supports: NNDR "penalizes the descriptors which have many similar matches" and raises precision (§4.1.1) |
| $\rho = 0.8$, 90 % false matches removed at under 5 % loss | not addressed (no threshold value is given) |
| "should be re-tuned for other descriptors", precision/recall trade-off | consistent with the evaluation by curves; not stated as a rule |
| "the distance metric must be appropriate to the descriptor type" | supports (§3.2 distance measure) |
| Repetitive texture makes descriptors ambiguous | supports for threshold-based matching on textured or text scenes (§4.3, §4.4); the ratio test is not examined there |
| "correspondence accuracy is the detector's keypoint accuracy" | not addressed; the paper shows that detector accuracy affects descriptor matching (§3.1.1, §4.1.2) |

The page has no definition of recall, 1-precision or overlap error; this paper supplies them (§3.3.2).

## sift

| Page statement | This paper |
|---|---|
| 128-D descriptor robust to scale, rotation, moderate affine and illumination change | supports for the descriptor on normalised regions: second to GLOH "in most of the tests" (§5). Affine robustness here comes partly from Harris/Hessian-Affine region normalisation, not from SIFT's DoG pipeline |
| $4\times4$ array of 8-bin histograms, magnitude-weighted, rotated to the keypoint orientation | supports (§2.1, §3.2) |
| Orientation from a magnitude-weighted gradient histogram | supports for the largest bin (§3.1.2); the paper's normalisation creates one orientation, no secondary peaks |
| "Matching accuracy remains above 50% out to a 50° planar viewpoint change" (Lowe) | not comparable: different detector, measure and images. Here recall at 40-60° on Hessian-Affine regions is well below 0.5 at moderate precision (Fig. 7a, read from plot) |
| DoG detector statements | not tested. §3.1.1 asserts Hessian-Laplace is more accurate than DoG and that DoG also responds to edges; no data here |
| "SURF also reports higher recall on the Mikolajczyk benchmark sequences" | this paper defines the criterion and the sequences but has no SURF result |

## surf, brief, hog-descriptor

No statement on these pages is supported or contradicted: SURF and BRIEF are later methods and HOG is not discussed. Two pieces of context: the surf page's limitation to scale and rotation invariance is in line with §4.1.4 for Laplacian-selected scale-invariant regions (SURF itself not tested); the sequences that the brief page names (Wall, Trees and others) are not named in this paper, and their correspondence to the panels of Fig. 3 is not stated here.

# Suspected misprints and inconsistencies

1. §4.3 says of rotation that "the number of correct matches is higher for the affine invariant detector". The Fig. 9 caption gives 311 Hessian-Affine correspondences against 404 on the axis for Harris points (structured), and 1,671 against 2,563 (textured), at a recall that is equal or lower over nearly the whole range, so the count of correct matches is lower (derived; read from plot, at 1-precision 0.5 about 160 against 225 in 9a and 280 against 500 in 9b). The sentence contradicts the figure.
2. Viewpoint angle: "approximately 50-60 degrees" (§3.3.1), "approximately 50 degrees" (§4.1), "40-60 degrees" (Fig. 7 caption), "more than 50 degrees" (§4.7).
3. Differential invariants have dimension 8 "up to third order" in §3.2, but §4.1.3 lists 5 and 9 for second and third order. Derived: a 2-D jet up to order 2 (3) has 6 (10) components and so 5 (9) independent rotation invariants including the intensity itself; without the intensity, the only one that depends on the offset $b$, 4 (8) remain. So 5 and 9 count the intensity and 8 does not.
4. Complex filters: §3.2 defines the set by $m+n \le 6$ (15 filters); the Fig. 6a legend reads "$m-n \le 6$" and "$m-n \le 2$"; §4.1.3 says "up to second and sixth order" with 9 and 15 dimensions. Derived, without $m=n=0$: $m+n \le 2$ gives only 3 filters, $m+n \le 6$ gives 15, and $m+n \le 6$ with $m-n \le 2$ gives exactly 9, so the legend is consistent with the counts and "order" in §4.1.3 means $m-n$ within the set of §3.2. Both conditions only select filters; neither creates the invariance. In polar coordinates $K_{mn} = r^{m+n} e^{i(m-n)\varphi} G$, so $m-n$ sets the phase change under rotation, and the modulus is rotation invariant for every $m, n$ (isotropic $G$).
5. §4.1.3 says PCA-SIFT has the largest eigenvalue sum, "followed by GLOH, SIFT, and the other descriptors". In Table 1 shape context has a larger total than SIFT, and spin images a larger sum of the first 10.
6. "False positive rate" is used for 1-precision (§4.1.2, §4.5, §4.7); §4.1.2 says 0.5 "false positive rate" where the Fig. 5 caption says "precision = 0.5" (the same number at that value).
7. §4.3 says of the text scene that "precision is low for all the descriptors"; in Fig. 9b the best curves have recall about 0.17 at 1-precision near 0, so what is low there is recall (read from plot).
8. Table 2 gives GLOH recall 0.25; $192/747 = 0.257$. The other rows round normally, so 0.25 is 0.257 truncated; the text of §4.7 repeats 0.25.
9. The moments formula normalises by $1/(xy)$ while $x, y$ are the summation variables; presumably the number of pixels.
10. Fig. 5b: the Hessian-Affine correspondence counts in the bins up to 50 % add to roughly 700 (read from plot), which matches neither the 3708 nor the 926 correspondences of Fig. 4 for the same pair and detector. The two panels of Fig. 5 agree with each other (5b correct matches divided by the bold line give the recalls of 5a). Their sum for GLOH, about 357 correct of 710, is a recall of 0.50 at precision 0.5, near the nearest-neighbour curves (Fig. 4b, 4c) and not the threshold curve (4a, about 0.26). The paper does not say how the three are counted.
11. §5 says that the score of shape context is lower for textured scenes. In the textured viewpoint scene shape context is level with GLOH (7c) or above it (7d) from 1-precision of about 0.4 upward, and in 8c and 8d it is close to SIFT (read from plot).
12. §5 says that GLOH is best "In most of the tests" and §1 that it outperforms SIFT. Read from plot, GLOH is the single best curve over most of its range in 6 of the 14 panels of Figs. 7 to 12b (7a, 7b, 8a, 8c, 10a, 12b); SIFT leads in 7c, 7d and 10b, SIFT and shape context in 8b and 8d, PCA-SIFT then SIFT in 11, and 9a and 9b have no single winner.

# Not stated

- Run time, memory and hardware for any descriptor or matcher.
- Any experiment on region size, measurement-region factor or normalised patch size.
- A recommended distance or ratio threshold.
- Whether the factor 3 is linear or in area; the size of the neighbourhood and number of bins of the dominant-orientation histogram.
- The GLOH details listed above; whether "272 dimensions" in Fig. 6b is the raw histogram or all PCA components.
- The definition of the norm in NNDR for the Mahalanobis descriptors, and of the cross-correlation measure (normalised or not; the patches are mean and standard deviation normalised).
- The homography convention and the form of $A$, $B$ in $\epsilon_S$ (ellipse or conic matrices); derived: $H^T B H$ expresses $B$ in the reference image if $H$ maps reference points to the other image, and it is exact only for the conic form.
- How a match between regions with an overlap error above 0.5 that lie on the same structure is counted (by the definition of a correct match it is false).
- Why correspondences differ between threshold (3708) and NN (926) matching. Derived: plausibly pairs of regions against reference regions with at least one correspondence.
- Amount of blur and of illumination change.
- Variation across image pairs: one pair per curve, no error bars.

# Atlas update plan

No new page proposed from this source alone. No relation is confirmed, so no `Relations:` line is recorded. Add `mikolajczyk2005-descriptors` to `sources.references` of each page updated.

## UPDATE: feature-descriptors
Section: Definition / Mathematical Description / Numerical Concerns
- Qualify the matching sentence in Definition: distance depends on the descriptor (Euclidean, Mahalanobis, correlation, Hamming) and matching need not be nearest neighbour.
- Add support-region normalisation, including affine regions (§3.1.2).
- Add GLOH as a log-polar variant of SIFT (§3.2) and one sentence on the low-dimensional families.
- If a comparison is quoted, give its conditions: Harris/Hessian regions, planar scenes, one image pair per test, "in most of the tests, GLOH obtains the best results, closely followed by SIFT".

## UPDATE: feature-matching
Section: Mathematical Description (evaluation and strategies)
- The three strategies with definitions and the effect on precision (§4.1.1).
- Recall, 1-precision, overlap error with $\epsilon_S < 0.5$ (§3.3.2).
- Threshold-based matching for search in large databases, as the authors' argument (§4.1.1).

## UPDATE: sift
Section: Remarks
- One bullet: on affine- and scale-normalised regions SIFT ranks with GLOH at the top of ten descriptors (§5); GLOH is a log-polar extension. State that DoG was not evaluated.

## UPDATE: surf
Section: none required.

## UPDATE: brief
Section: none required.

## UPDATE: hog-descriptor
Section: none required.

# Provenance

- Abstract, contributions, relation to [31]: p. 1615. Related work: §1.1, pp. 1615-1616.
- Descriptor families: §2, pp. 1616-1617; Figs. 1, 2, p. 1617.
- Detectors and normalisation: §3.1, pp. 1617-1618.
- Descriptors, distances, covariance: §3.2, pp. 1618-1619.
- Data set and ground truth: §3.3.1, pp. 1619-1620; Fig. 3, p. 1621.
- Criterion, overlap error, curve interpretation: §3.3.2, pp. 1620-1621.
- Matching strategies: §4.1.1, pp. 1622-1623, Fig. 4. Overlap: §4.1.2, p. 1623, Fig. 5. Dimension: §4.1.3, pp. 1623-1624, Fig. 6, Table 1. Region and scene: §4.1.4, p. 1624, Fig. 7.
- Scale: §4.2, pp. 1624-1625, Fig. 8. Rotation: §4.3, pp. 1625-1627, Fig. 9. Blur: §4.4, p. 1627, Fig. 10. JPEG: §4.5, pp. 1627-1628, Fig. 11. Illumination: §4.6, p. 1628, Fig. 12. Example: §4.7, pp. 1628-1629, Fig. 13, Table 2.
- Conclusions: §5, p. 1629.

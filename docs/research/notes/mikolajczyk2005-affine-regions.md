---
paper_id: mikolajczyk2005-affine-regions
title: "A Comparison of Affine Region Detectors"
authors: ["K. Mikolajczyk", "T. Tuytelaars", "C. Schmid", "A. Zisserman", "J. Matas", "F. Schaffalitzky", "T. Kadir", "L. Van Gool"]
year: 2005
url: https://www.robots.ox.ac.uk/~vgg/research/affine/det_eval_files/vibes_ijcv2004.pdf
created: 2027-01-01
relevant_atlas_pages: [harris-corner-detector, canny-edge-detector, sift, feature-matching, feature-descriptors, scale-space, homography]
---

Cache edition note: the cached PDF (30 pages) is the International Journal of Computer Vision article, doi 10.1007/s11263-005-3848-x, accepted May 2005, with "© 2006 Springer" and "First online version published in January, 2006". It has no printed page numbers; "p." below is the page of the cached file. There is no appendix.

Values marked "plot" are read from figures and are approximate (about ±2 percentage points for percentages, about ±5 % for counts).

# Setting

Comparison of detectors of affine covariant regions: regions detected independently in two views whose shape adapts to the image so that they cover the same surface patch (§1). The paper prefers "covariant" for regions and keeps "invariant" for the normalised patterns and descriptors (§1). An affinity suffices locally if the surface is locally planar (or the camera only rotates) and perspective effects are ignored; photometric change is modelled as linear in intensity (§1).

Inputs in the tests: 8 image sequences of planar scenes or from a fixed camera position, related by known homographies (§3). Outputs: per image a set of regions, all represented as ellipses (§2).

# Core idea

Six detectors, each run from binaries supplied by its authors with the authors' default parameters, are compared by two measures: repeatability (overlap of ellipses mapped by the ground-truth homography) and matching score (nearest neighbour in SIFT space checked against the same overlap). No detector is best for all scene types and transformations (§6).

# Claimed contributions

- C1: "a snapshot of the state of the art in affine covariant region detection": description and comparison of six methods (§1, §6), a claim for that time and these sequences.
- C2: "to establish a reference test set of images and performance software, so that future detectors can be evaluated in the same framework" (abstract); the "carefully designed test protocol" is listed as a contribution (§6).
- C3: The repeatability test of Mikolajczyk and Schmid (2002) is reused "with special attention paid to the effect of the different scales (region sizes)", and accuracy of region shape, scale and localisation is also measured (§1).

# The detectors (§2)

All outputs are compared as ellipses. Where the native region is not an ellipse (EBR parallelograms, MSER arbitrary shapes, IBR irregular outlines), the ellipse with the same first and second shape moments is used, an affine covariant construction. An ellipse can be matched only up to a rotation (§2, p. 5).

Not included: similarity-covariant detectors, line-based descriptor constructions, and the detectors of Lindeberg and Gårding (1997) and Baumberg (2000), "as they come very close to the Harris-Affine and Hessian-Affine detectors" (§1, p. 4).

## Harris-Affine and Hessian-Affine (§2.1)

Interest points in scale space, then an elliptical shape from the second moment matrix.

Harris-Affine points come from the second moment matrix

$$
M = \mu(\mathbf{x}, \sigma_I, \sigma_D) = \sigma_D^2\, g(\sigma_I) * \begin{bmatrix} I_x^2(\mathbf{x},\sigma_D) & I_x I_y(\mathbf{x},\sigma_D) \\ I_x I_y(\mathbf{x},\sigma_D) & I_y^2(\mathbf{x},\sigma_D) \end{bmatrix} \quad (1)
$$

with Gaussian derivatives at the differentiation scale $\sigma_D$ and Gaussian averaging at the integration scale $\sigma_I$; both eigenvalues must be significant (Harris detector).

Hessian-Affine points come from local maxima of the determinant of

$$
H(\mathbf{x},\sigma_D) = \begin{bmatrix} I_{xx}(\mathbf{x},\sigma_D) & I_{xy}(\mathbf{x},\sigma_D) \\ I_{xy}(\mathbf{x},\sigma_D) & I_{yy}(\mathbf{x},\sigma_D) \end{bmatrix} \quad (2)
$$

which responds to blobs and ridges; the determinant, unlike the trace (Laplacian), penalises very long structures.

Both: the characteristic scale is the extremum over scales of the Laplacian (Lindeberg 1998), chosen because it gave the best results in Mikolajczyk and Schmid (2001). Then the iterative shape estimation (Lindeberg and Gårding 1997):

1. Detect the initial region and select the scale.
2. Estimate the shape with the second moment matrix.
3. Normalise the affine region to a circular one, with $M^{1/2}$.
4. Go to step 2 if the eigenvalues of the second moment matrix for the new point are not equal.

If $\mathbf{x}'_R = M_R^{1/2}\mathbf{x}_R$ and $\mathbf{x}'_L = M_L^{1/2}\mathbf{x}_L$, then $\mathbf{x}'_L = R\,\mathbf{x}'_R$: the affinity is determined up to a rotation, which can be fixed e.g. by the dominant gradient orientation.

## EBR, edge-based regions (§2.2; Tuytelaars and Van Gool 1999, 2004)

- Start from a Harris corner $\mathbf{p}$ and a nearby Canny edge, extracted at multiple scales.
- Two points $\mathbf{p_1}, \mathbf{p_2}$ move away from the corner along the edge in both directions, coupled by $l_1 = l_2 = l$ with

$$
l_i = \int \mathrm{abs}\left(\left|\mathbf{p_i}^{(1)}(s_i)\;\; \mathbf{p} - \mathbf{p_i}(s_i)\right|\right) ds_i \quad (3)
$$

($|\cdot|$ a determinant, $\mathbf{p_i}^{(1)}$ the derivative with respect to the curve parameter $s_i$).
- Each $l$ gives the parallelogram $\Omega(l)$ spanned by $\mathbf{p_1}(l)-\mathbf{p}$ and $\mathbf{p_2}(l)-\mathbf{p}$. One or a few are selected where these go through an extremum (as printed, see misprint 1):

$$
\mathrm{Inv}_1 = abs\left(\frac{|\mathbf{p_1}-\mathbf{p_g}\;\; \mathbf{p_2}-\mathbf{p_g}|}{|\mathbf{p}-\mathbf{p_1}\;\; \mathbf{p}-\mathbf{p_2}|}\right)\frac{M^1_{00}}{\sqrt{M^2_{00}M^0_{00} - (M^1_{00})2}},\qquad
\mathrm{Inv}_2 = abs\left(\frac{|\mathbf{p}-\mathbf{p_g}\;\; \mathbf{q}-\mathbf{p_g}|}{|\mathbf{p}-\mathbf{p_1}\;\; \mathbf{p}-\mathbf{p_2}|}\right)\frac{M^1_{00}}{\sqrt{M^2_{00}M^0_{00} - (M^1_{00})2}}
$$

$$
M^n_{pq} = \int_\Omega I^n(x,y)\, x^p y^q\, dx\, dy, \qquad \mathbf{p_g} = \left(\frac{M^1_{10}}{M^1_{00}}, \frac{M^1_{01}}{M^1_{00}}\right) \quad (4)
$$

with $\mathbf{p_g}$ the intensity-weighted centre of gravity and $\mathbf{q}$ the corner opposite $\mathbf{p}$. The second factor is said to ensure invariance under an intensity offset.
- Straight edges ($l = 0$ along the whole edge): the two quantities are combined and locations where both reach a minimum fix $s_1, s_2$; the intersection of the two lines can replace the Harris corner.
- The parallelogram is replaced by the enclosed ellipse for this comparison; orientation information is lost.

## IBR, intensity extrema-based regions (§2.3; Tuytelaars and Van Gool 2000, 2004)

From intensity extrema detected at multiple scales, evaluate along each ray

$$
f_I(t) = \frac{abs(I(t) - I_0)}{\max\left(\frac{\int_0^t abs(I(t)-I_0)\,dt}{t},\, d\right)}
$$

with $I_0$ the intensity at the extremum and $d$ a small number against division by zero. The maxima of $f_I$ along the rays from one extremum are linked into a region, which is replaced by the ellipse with the same moments up to second order. The extremum point of $f_I$ is invariant to affine geometric and linear photometric transformations, given the ray.

## MSER (§2.4; Matas et al. 2002, 2004)

- A connected component of a thresholded image. Bright extremal regions have all pixels higher, dark ones lower, than all pixels on the outer boundary.
- The set $\mathcal{E}$ of extremal regions is unchanged by a monotonic change of intensity; continuous geometric transformations map connected components to connected components; there are no more extremal regions than image pixels.
- Enumeration: sort pixels, mark them in increasing or decreasing order, maintain components and areas by union-find; store each component's area as a function of intensity.
- Maximally stable ones: thresholds where "the relative area change as a function of relative change of threshold is at a local minimum".
- "The definition of MSER stability based on relative area change is only affine invariant (both photometrically and geometrically). Consequently, the process of MSER detection is affine covariant."
- Several nested regions are output where several thresholds are stable. Changing the ordering function gives other sets; those used here are "intensity induced MSERs".

This wording differs from matas2002-mser, which compares areas at indices $i \pm \Delta$ relative to the area at $i$. Derived: a relative threshold change $dt/t$ is unchanged by a contrast scale but not by an added offset.

## Salient regions (§2.5; Kadir et al. 2004)

- At each pixel, over ellipses with scale $s$ (major axis), orientation $\theta$ and axis ratio $\lambda$: entropy $\mathcal{H} = -\sum_I p(I)\log p(I)$ of the intensity pdf in the ellipse; keep extrema over scale.
- $\mathcal{W} = \dfrac{s^2}{2s-1}\sum_I \left|\dfrac{\partial p(I;s,\theta,\lambda)}{\partial s}\right|$, saliency $\mathcal{Y} = \mathcal{H}\mathcal{W}$.
- Candidates over the whole image are ranked and the top $P$ retained.

# Test data (§3, Fig. 9)

Six images per sequence with gradual change, about 800×640 pixels. The leftmost image is the reference, the one of highest quality.

| Sequence | Change | Scene type | x axis of the plots |
|---|---|---|---|
| Graffiti (9a) | viewpoint, from fronto-parallel to about 60° | structured | 20-60° |
| Wall (9b) | viewpoint | textured | 20-60° |
| Boat (9c) | zoom and rotation | structured | scale 1.1-2.8 |
| Bark (9d) | zoom and rotation | textured | scale 1.2-4 |
| Bikes (9e) | focus blur | structured | 2-6 |
| Trees (9f) | focus blur | textured | 2-6 |
| UBC (9g) | JPEG, made with the xv browser, quality 40 to 2 % | structured (buildings) | compression 60-98 % |
| Leuven (9h) | light, by camera aperture | not classed | 2-6 |

"Structured" means homogeneous regions with distinctive edge boundaries; "textured" means repeated textures (§3). The text states a scale change of about a factor of four.

Ground truth: an approximate homography from a few manually selected points warps the second image onto the reference; a robust small-baseline estimate on hundreds of automatically matched interest points gives a residual homography; the two are composed. RMS error below 1 pixel for every pair. The procedure was chosen to be independent of the detectors under test (§3).

# Region counts, sizes and run time (§3.1)

**Table 1.** Reference image of the Graffiti sequence, 800×640, Pentium 4 2 GHz Linux PC; code "not heavily optimized".

| Detector | Run time (min:sec) | Regions |
|---|---|---|
| Harris-Affine | 0:01.43 | 1791 |
| Hessian-Affine | 0:02.73 | 1649 |
| MSER | 0:00.66 | 533 |
| IBR | 0:10.82 | 679 |
| EBR | 2:44.59 | 1265 |
| Salient regions | 33:33.89 | 513 |

- Counts depend strongly on the scene: MSER gives about 2600 regions on the textured blur scene (9f) and 230 on the light change scene (9h).
- Region size (radius of the circle of equal area, i.e. geometric mean of the half-axes): Harris-Affine, Hessian-Affine and MSER give many very small regions; the others only larger ones (Fig. 10).
- Complexity as stated ($n$ pixels): Harris/Hessian points $O(n)$, scale and shape estimation $O((m+k)p)$ ($p$ points, $m$ scales, $k$ iterations); IBR $O(n)$ plus $O(p)$; EBR $O(n)$ plus $O(pd)$ ($d$ nearby edges per corner); salient $O(nl)$ plus $O(e)$ ($l$ ellipses per pixel, $e$ extrema); MSER $O(n)$ sort (BINSORT) plus $O(n\log\log n)$ union-find.

# Evaluation protocol

## Overlap error (§4.1)

Two regions correspond if

$$
1 - \frac{R_{\mu_a} \cap R_{(H^T\mu_b H)}}{R_{\mu_a} \cup R_{(H^T\mu_b H)}} < \epsilon_O
$$

where $R_\mu$ is the ellipse $x^T\mu x = 1$ and $H$ the homography relating the images; union and intersection areas are computed numerically. Derived: $H$ maps reference coordinates to the other image, and $\mu$ here is an ellipse matrix, not the second moment matrix of Eq. (1); the formula omits translation, and the exact procedure is in the authors' Matlab code.

- Default threshold $\epsilon_O = 40$ %.
- The paper: 20 % overlap error corresponds to only a 10 % difference in radius; regions with 50 % can still be matched with a robust descriptor (Fig. 12).

## Size normalisation (§4, §4.1)

Larger regions overlap better automatically, so rescaling alone could raise a detector's score (Fig. 11). Therefore the scale factor that turns the reference region into one of radius 30 pixels is applied to both the reference region and the mapped region before the overlap is computed. Derived from Fig. 11: the shapes are enlarged about their own centres, so the centre offset is not scaled. The normalisation is for comparing detectors only and is not meant for matching.

## Repeatability score (§4.1)

Number of region-to-region correspondences divided by the smaller of the numbers of regions in the two images, counting only regions in the part of the scene present in both. The absolute number of correspondences is reported too, because default parameters give very different region densities.

## Matching score (§5, §5.1)

- Each ellipse is mapped to a circular patch of 30×30 pixels and rotated by the dominant gradient orientation; descriptor SIFT, 128 dimensions (Lowe 1999), chosen following Mikolajczyk and Schmid (2003, 2005).
- A match is the nearest neighbour in descriptor space, Euclidean distance.
- It is correct if the overlap error is minimal and below 40 % ($\epsilon_O \le 0.4$); one match per region.
- Matching score = correct matches / smaller number of detected regions in the pair.
- Measurement region = 3 × the detected region in all matching experiments.
- "The results are rather indicative than quantitative", and may not hold for much larger numbers of features, e.g. in database retrieval.

# Results by sequence (Figs. 13-20, all plot)

Default parameters, $\epsilon_O = 40$ %, radius 30 px. Each cell lists the values at the x positions in the header. HarAff = Harris-Affine, HesAff = Hessian-Affine, Sal = salient.

**Repeatability (%)**

| Sequence (x) | HarAff | HesAff | MSER | IBR | EBR | Sal |
|---|---|---|---|---|---|---|
| Graffiti (20/30/40/50/60°) | 62/52/41/27/16 | 68/59/49/38/27 | 77/69/64/60/46 | 61/54/45/38/29 | 52/46/37/24/16 | 39/24/28/24/10 |
| Wall (20-60°) | 63/55/49/34/21 | 64/60/48/34/18 | 71/63/56/48/34 | 44/40/35/27/20 | 46/46/41/33/25 | 45/39/26/23/15 |
| Boat (1.1/1.4/1.9/2.4/2.8) | 64/62/51/47/23 | 71/67/65/61/30 | 63/63/54/50/22 | 49/51/41/33/20 | 57/60/50/37/27 | 36/26/19/15/4 |
| Bark (1.2/1.8/2.5/3/4) | 64/57/60/59/50 | 81/83/73/72 (marker hidden by the legend, interpolated)/71 | 69/56/53/43/33 | 44/40/35/18/7 | 17/10/1/4/0 | 43/15/43/0/0 |
| Bikes (2/3/4/5/6) | 63/62/55/53/48 | 76/77/77/72/70 | 72/63/54/47/38 | 54/51/47/46/42 | 63/64/67/66/66 | 49/42/47/49/32 |
| Trees (2-6) | 56/53/52/47/42 | 61/61/59/53/39 | 46/44/36/34/31 | 38/36/35/31/27 | 15/17/16/16/13 | 39/39/34/31/23 |
| UBC (60/80/90/95/98) | 91/88/81/76/65 | 95/91/89/82/75 | 63/60/52/43/28 | 61/54/45/34/24 | 58/59/50/48/45 | 53/50/47/41/31 |
| Leuven (2-6) | 64/59/56/52/49 | 73/69/64/62/60 | 78/76/75/78/72 | 59/54/51/54/54 | 60/57/55/49/49 | 39/31/(hidden)/29/20 |

**Matching score (%)**

| Sequence | HarAff | HesAff | MSER | IBR | EBR | Sal |
|---|---|---|---|---|---|---|
| Graffiti | 33/22/14/7/5 | 41/29/18/13/9 | 62/52/45/40/25 | 42/36/29/24/18 | 34/27/19/10/10 | 27/16/21/17/8 |
| Wall | 34/26/21/11/4 | 43/38/28/15/5 | 54/46/38/28/18 | 31/26/22/15/11 | 21/20/17/11/8 | 24/21/14/11/5 |
| Boat | 32/33/25/25/8 | 39/38/34/34/11 | 46/46/34/30/9 | 33/33/22/15/5 | 32/32/22/16/5 | 19/17/9/10/3 |
| Bark | 29/31/35/34/27 | 38/48/50/49/42 | 43/32/38/26/17 | 28/22/18/13/7 | 10/1/1/0/(hidden) | 26/8/29/0/0 |
| Bikes | 35/33/30/27/27 | 45/45/42/33/28 | 55/43/32/22/19 | 43/39/36/34/27 | 46/46/49/50/43 | 37/31/38/34/21 |
| Trees | 15/11/8/6/5 | 23/20/12/8/4 | 21/17/9/4/3 | 22/19/16/13/9 | 8/10/7/8/6 | 15/17/11/9/6 |
| UBC | 88/82/69/53/30 | 91/85/78/61/42 | 54/48/41/27/14 | 50/43/34/24/14 | 48/46/34/27/23 | 37/34/31/25/16 |
| Leuven | 39/33/32/27/21 | 44/34/31/26/25 | 65/63/60/64/58 | 49/43/38/39/39 | 42/37/34/30/30 | 28/22/17/18/11 |

**Absolute counts at the first and last x position** (first→last)

| Sequence | measure | HarAff | HesAff | MSER | IBR | EBR | Sal |
|---|---|---|---|---|---|---|---|
| Graffiti | correspondences | 900→110 | 1380→170 | 265→110 | 305→80 | 600→30 | 175→15 |
| Graffiti | correct matches | 480→30 | 750→45 | 210→60 | 210→50 | 390→15 | 120→8 |
| Wall | correspondences | 1175→255 | 405→80 | 1190→350 | 265→75 | 1320→295 | 240→50 |
| Wall | correct matches | 640→45 | 270→25 | 915→180 | 185→45 | 615→90 | 130→15 |
| Boat | correct matches | 800→45 | 885→55 | 540→18 | 235→8 | 470→8 | 200→8 |
| Bark | correct matches | 47→13 | 76→10 | 45→8 | 127→2 | 16→0 | 6→0 |
| Bikes | correct matches | 235→82 | 303→98 | 175→17 | 292→145 | 295→60 | 72→25 |
| Trees | correct matches | 780→105 | 645→112 | 495→28 | 265→110 | 57→18 | 190→38 |
| UBC | correct matches | 1230→400 | 1205→560 | 385→100 | 320→85 | 365→180 | 190→80 |
| Leuven | correct matches | 285→68 | 338→88 | 254→106 | 210→72 | 262→99 | 63→10 |

# Where MSER scores best and where it does not (derived from Figs. 13-20, plot)

| Sequence | Repeatability | Matching score | Correct matches (count) |
|---|---|---|---|
| Graffiti, viewpoint, structured | highest at every angle | highest at every angle | behind Hessian-Affine, Harris-Affine, EBR at small angles; highest only at 60° |
| Wall, viewpoint, textured | highest at every angle | highest at every angle | highest at every angle |
| Leuven, light | highest at every level | highest at every level | highest only at levels 5 and 6 |
| Boat, scale, structured | never highest; Hessian-Affine leads; MSER second or level with Harris-Affine up to scale 2.4, below EBR as well at 2.8 | highest at 1.1 and 1.4; level with Hessian-Affine at 1.9; below it at 2.4 and 2.8 | third, behind Hessian-Affine and Harris-Affine |
| Bark, scale, textured | never highest; second at 1.2, third from 2.5 on behind Hessian-Affine and Harris-Affine | highest only at 1.2 | never highest |
| Bikes, blur, structured | second at level 2, fifth at level 6 (only salient lower) | highest at level 2; lowest of six at 5 and 6 | fifth, and lowest of six at level 6 |
| Trees, blur, textured | third at every level | never highest; lowest of six at 5 and 6 | never highest |
| UBC, JPEG, structured | third at 60-90 %, about 30 points below the two Hessian/Harris detectors; fifth at 98 % | third at 60-90 %; at or near the bottom at 98 % | far below Hessian-Affine and Harris-Affine |

So MSER has the highest repeatability at every level in three sequences (Graffiti, Wall, Leuven) and Hessian-Affine in four (Boat, Bark, Bikes, UBC), plus Trees at levels 2-5. Number of corresponding regions: MSER is highest only at the large angles of Wall.

The paper's own wording:

- Viewpoint: "The best results are obtained with the MSER detector for both scene types. This is due to the high detection accuracy especially on the homogeneous regions with distinctive boundaries." (§4.2)
- Scale: "The Hessian-Affine detector performs best, followed by MSER and Harris-Affine detectors." (§4.2)
- Blur: curves of all detectors nearly horizontal except MSER, "clearly more sensitive", because region boundaries become smooth and the segmentation less accurate (§4.2).
- JPEG: "Hessian-Affine and Harris-Affine are clearly best suited" (§4.2).
- Light: all curves nearly horizontal; MSER has the highest repeatability (§4.2).
- General: "For most experiments the MSER regions or Hessian-Affine obtain the best repeatability score and are followed by Harris-Affine." (§4.2)

# Detailed tests on one Graffiti pair (§4.3, §5; 40° viewpoint change)

- **Overlap threshold (Fig. 21a).** Scores rise as $\epsilon_O$ is relaxed. Plot, repeatability at 10 % / 40 % / 60 %: MSER 32/64/73, Hessian-Affine 1/53/82, Harris-Affine 0/41/68, IBR 4/45/68, EBR 4/37/61, salient 0/28/59. The paper: Harris and Hessian detectors improve their rank as the threshold grows, so they are "less accurate than the others, at least for this type of scene". Derived: MSER leads up to 40 %, ties Hessian-Affine at 50 %, and is below it at 60 %.
- **Normalised size (Fig. 21b)**, radius 15 to 110 px: the order stays virtually the same, so the setup is not very sensitive to it; MSER highest throughout (61 to 70, plot).
- **Region density (Fig. 21c)**, by changing one significant parameter: "repeatability of MSER (92%) and IBR (63%) is high for a small number of regions (70) and decreases to 68% and 50% respectively for 350 detected regions", while the Harris, Hessian and salient detectors are low for few regions and rise above 300. The paper says the rank is unchanged over the available settings. EBR is not plotted.
- **Region size, without normalisation (Fig. 21d)**: MSER highest and nearly constant over sizes (about 40-53 %, plot); Hessian-Affine, Harris-Affine and IBR low for small regions, rising for medium ones, falling for large ones (Harris-Affine faster); EBR and salient low for small and medium sizes.
- **Measurement region size (Fig. 22c)**, factor 1 to 5: curves rise slightly; EBR peaks at 2, salient at 3; the order is unchanged except for EBR. Plot, MSER matching score 36 at factor 1, 43 at 3. The paper warns that a large factor can hurt in practice (occlusion, non-planarity), effects absent under homographies.
- **Correct against false matches (Fig. 22a, b)**, matches ranked by descriptor distance: MSER and IBR give many correct matches at a small threshold; "Up to 100 matches more than 90% are correct" (the plot shows about 90 % for MSER). For a few matches (e.g. for epipolar geometry) MSER or IBR is "the best choice for this type of scene"; "Above 200 matches, Hessian-Affine and Harris-Affine perform better, albeit at the cost of a large false positive rate." MSER's curve ends near 290 matches (plot).
- **Harris/Hessian in matching** (§5.2): their rank drops in matching score relative to repeatability because they find several slightly different regions on one structure; a match with overlap error below 40 % is counted wrong if another region has the smaller error.
- **Trees** (Fig. 18c): matching scores far below repeatability because of many similar local structures.

# Conclusions (§6), with their conditions

- Performance of all detectors declines slowly and at similar rates with increasing viewpoint change.
- No detector outperforms the others for all scene types and transformations.
- "In many cases the highest score is obtained by the MSER detector, followed by Hessian-Affine."
- MSER performs well on homogeneous regions with distinctive boundaries; so does IBR.
- Hessian-Affine and Harris-Affine give more regions, useful with occlusion and clutter.
- EBR suits scenes with intersections of edges.
- Salient regions scored low here but did well in object class recognition (Kadir et al. 2004, not measured here).
- The detectors are complementary, their regions overlap little or not at all; several should be used together by concatenating matches, at the cost of time. Which subset depends on the required number of regions and on processing time.
- Descriptor matching alone is not sufficient; geometric filtering is needed.
- Validity: the criteria hold only for planar scenes or camera rotation and zoom; repeatability at depth and orientation discontinuities is not evaluated.

Further observations of the paper (§4.2): the absolute number of correspondences usually falls faster than the relative one; viewpoint change is the hardest, then scale; Hessian-Affine and Harris-Affine often give several times more corresponding regions; Hessian-Affine almost systematically outperforms Harris-Affine, and MSER outperforms IBR.

# Assumptions

1. The two images are related by a homography (planar scene or fixed camera centre). Hard for the ground truth (§3, §6).
2. Local deformation is well approximated by an affinity; photometric change by a linear map (§1).
3. Each detector with its authors' default parameters is representative (§3.1). Region density is not equalised (§4).
4. Binaries are the authors' implementations; results are about these builds (§1).

# Failure regime

- MSER: blur (smooth boundaries, less accurate segmentation, §4.2).
- EBR: textured scenes without stable edges (repeatability below 20 % on Bark, §4.2); needs curves of sufficient length (§3.1).
- Salient: unstable on the textured scale scene because few regions are found (§4.2).
- All: repeated structures lower matching score (§5.2); repeatability never reaches 100 %, best observed 95 % (Hessian-Affine, JPEG), because of discretisation, noise, non-linear illumination, projective deformation and the limited range of region shapes (§4.2).

# Numerical sensitivity

- Results depend on the overlap threshold, and for some detectors on region density (Fig. 21); the normalised radius shifts the scores but hardly the order.
- The overlap areas are computed numerically (§4.1).

# Applicability

- Use when: choosing a detector for planar or rotating-camera matching under the five tested kinds of change.
- Don't use when: 3D scenes with depth discontinuities, databases much larger than one image pair, or detectors with tuned parameters (all outside the tests).
- Compared against: Harris-Affine, Hessian-Affine, MSER, EBR, IBR, salient regions.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| matas2002-mser | "a detector of 'maximally stable extremal regions', proposed by Matas et al. (2002)" (abstract, §2.4) | none (source of a compared detector) | high | J. Matas is a co-author of this comparison. |
| harris-corner-detector | "Interest points are either detected with the Harris detector or with a detector based on the Hessian matrix" (§2.1) | none (Harris-Affine has no page) | high | Would be `extended_by` towards a Harris-Affine page. |
| canny-edge-detector | EBR starts from a corner and "a nearby edge, extracted with the Canny edge detector" (§2.2) | none (EBR has no page) | high | Component of EBR. |
| sift | "we use the SIFT descriptor developed by Lowe (1999)" (§1, §5) | none (data-flow) | high | Evaluation tool. Harris-Affine and Hessian-Affine are not compared with the SIFT detector. |
| mikolajczyk2005-descriptors | SIFT "gave the best matching results in an evaluation of different descriptors computed on scale and affine invariant regions (Mikolajczyk and Schmid, 2003, 2005)" (§5) | none (no page) | high | Justifies the descriptor. |
| scale-space | "To deal with scale changes a scale selection method (Lindeberg, 1998) is applied." (§2.1) | none (shared concept) | high | Candidate `prerequisites` entry for a Harris/Hessian-Affine page. |
| homography | "in all cases the images are related by homographies" (§3) | none (shared concept) | high | Ground truth of the protocol. |
| Lindeberg and Gårding 1997; Baumberg 2000 (not registered) | not included "as they come very close to the Harris-Affine and Hessian-Affine detectors" (§1) | none (no id) | high | Shape adaptation used by both. |

No row proposes a typed edge between existing pages.

# Connections

- Builds on: harris1988-corner, canny1986-edge, matas2002-mser, lowe2004-sift (the descriptor is cited as Lowe 1999), mikolajczyk2005-descriptors.
- Enables: the test images, Matlab evaluation code and detector binaries were released (§1).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. $\mathrm{Inv}_1$, $\mathrm{Inv}_2$ (§2.2, p. 9): "$(M^1_{00})2$" is meant as $(M^1_{00})^2$. $M^2_{00}M^0_{00} - (M^1_{00})^2$ is area² × intensity variance. Derived and checked numerically: with the square both quantities are unchanged by intensity scale and offset; with a factor 2 they are not.
2. §2.1 (p. 8): shape estimation applies if "the signal to noise ratio is insignificant for this point"; the meaning is that the noise is insignificant (the ratio sufficient).
3. §4.3 (p. 21) says "Hessian-Laplace, Harris-Laplace" where Fig. 21c shows Hessian-Affine and Harris-Affine.
4. §1 (p. 2): "All the detectors presented here produce simply connected regions". A connected component of a thresholded image can have holes, so MSERs need not be simply connected (derived).
5. §2.5: candidates are first said to be ranked by "the magnitude of the derivative of the pdf with respect to scale", then by the saliency $\mathcal{Y} = \mathcal{H}\mathcal{W}$.
6. §4.2 ranks MSER second for scale change; on the textured scale scene (Fig. 16a) Harris-Affine is above MSER from scale 2.5 on (plot).
7. §6 says the highest score is in many cases MSER's, followed by Hessian-Affine; counted over the repeatability plots, Hessian-Affine leads in more sequences than MSER (derived, plot).
8. Hessian-Affine on the same Graffiti pair at 40 %, 30 px reads about 49 (Fig. 13a), 53 (Fig. 21a) and 47 (Fig. 21b), if the 40° point of Fig. 13 is that pair; the other five detectors agree across the three to within a point (plot).
9. Table 1 gives 1649 Hessian-Affine regions in the Graffiti reference image, but 1380 correspondences at 68 % repeatability (Fig. 13a, b) imply at least about 2000 regions in the smaller image of that pair (derived, plot). The same holds for 750 correct matches at 41 % (Fig. 13c, d). Either the count or the plotted runs differ from the table's. The histograms of Fig. 10 for the same reference image confirm this: their bars add up to about 1990 (Harris-Affine), 1990 (Hessian-Affine), 685 (MSER), 1480 (IBR), 2180 (EBR) and 405 (salient), against 1791, 1649, 533, 679, 1265 and 513 in Table 1 (derived, read from the vector graphics).
10. §3.1 gives 230 MSER regions for the light change scene, while Fig. 20a, b (305 correspondences at 78 %) imply about 390 regions in the smaller image of the first pair (derived, plot). The text does not say which image the 230 refers to.
11. §3 states a scale change of about four; the Boat plots end at 2.8, the Bark plots at 4.
12. §4.3 says salient repeatability increases for large regions; in Fig. 21d it falls from about 26 % at sizes 29-40 to about 12 % at the largest size (plot).
13. §4.1 uses $<\epsilon_O$ for correspondence, §5.1 $\epsilon_O \le 0.4$ for a correct match.
14. §4.2 says that under blur all curves are nearly horizontal except MSER's, and that on Bikes (Fig. 17) MSER "performs significantly worse than the others". In Fig. 17a MSER is second at level 2 and only drops to fifth by level 6; its curve is the steepest there (72 to 38). On Trees (Fig. 18a) Hessian-Affine falls more (61 to 39) than MSER (46 to 31) (plot).
15. §5.2 says that above 200 matches Hessian-Affine and Harris-Affine perform better. In Fig. 22 Hessian-Affine passes MSER between 210 and 260 matches; Harris-Affine stays below MSER up to the end of MSER's curve near 290 (plot).
16. §6 says that Hessian-Affine and Harris-Affine provide more regions than the other detectors. On Wall (Fig. 14b) Hessian-Affine has about 405 correspondences against about 1190 for MSER and 1320 for EBR; on Bark (Fig. 16b) IBR has the most at scale 1.2 (plot).

# Not stated

- Any detector parameter value: $\sigma_D/\sigma_I$, scale sampling, response thresholds, shape-adaptation convergence tolerance and iteration limit; $\Delta$ and area limits for MSER; EBR edge scales; IBR $d$, number of rays; salient $P$ and sampling of $s, \theta, \lambda$.
- Versions of the detector binaries (they are referred to a web site).
- The exact local mapping used to transfer ellipses under $H$ (left to the Matlab code).
- Whether repeatability correspondences are one-to-one.
- The blur and light values on the x axes in physical units.
- Numeric result tables; all results per sequence are plots.
- Run times for other images; memory use.
- Any repeated-trial or variance estimate.

# Atlas update plan

No page is warranted for the comparison itself. It is the evaluation source for a region-detector page and one of the sources of a possible survey concept. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: mser (page from matas2002-mser; additions from this paper)
- Remarks: repeatability and matching results with their conditions (highest on Graffiti, Wall, Leuven; not under blur, not first under scale change or JPEG). Date the claim (2005, these binaries, default parameters, one image pair per point).
- Run time and count: 0.66 s, 533 regions, 800×640, Pentium 4 2 GHz; do not set it against the 0.14 s of matas2002-mser (other image and machine).
- State the two wordings of the stability criterion.

## NEW: affine-covariant-regions (survey concept, possible later)
- Decision table: scene type and change against detector, from the sections above; run time and region count from Table 1.
- Definitions: covariant against invariant, distinguished against measurement region, overlap error, repeatability, matching score.
- Not ready under the site's survey rule: of the six detectors only MSER has a registered primary paper and note; Harris-Affine/Hessian-Affine, EBR, IBR and salient regions need theirs.

## UPDATE: harris-corner-detector
- Optional Remarks line: Harris-Affine adds Laplacian scale selection and second-moment shape adaptation to Harris points (§2.1).

## UPDATE: feature-matching
- Optional: overlap error, repeatability and matching score as the protocol for affine region matching (§4.1, §5.1), and the warning that descriptor matching alone is not sufficient (§6).

# Provenance

- Scope, definitions, assumptions on geometry and photometry: abstract, §1 (pp. 1-4).
- Common ellipse representation: §2 (pp. 4-5). Harris-Affine, Hessian-Affine: §2.1, Eqs. (1)-(2), Figs. 6-7 (pp. 6-9). EBR: §2.2, Eqs. (3)-(4), Fig. 8 (pp. 8-10). IBR: §2.3 (p. 10). MSER: §2.4 (pp. 10-11). Salient: §2.5 (p. 11).
- Data set and homographies: §3, Fig. 9 (pp. 11-13).
- Complexity, Table 1, density, size: §3.1, Fig. 10 (pp. 13-15).
- Overlap protocol and normalisation: §4, §4.1, Figs. 11-12 (pp. 15-17).
- Per-sequence results: §4.2, §5.2, Figs. 13-20 (pp. 16-26).
- Detailed tests: §4.3, Fig. 21 (pp. 20-22, 26). Matching protocol: §5, §5.1 (pp. 22-25). Correct/false matches: Fig. 22, pp. 26-28.
- Conclusions and validity: §6 (p. 28).
- Items marked "derived" are this note's own.

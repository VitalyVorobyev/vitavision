---
paper_id: lin2015-aanap
title: "Adaptive As-Natural-As-Possible Image Stitching"
authors: ["C.-C. Lin", "S. U. Pankanti", "K. Natesan Ramamurthy", "A. Y. Aravkin"]
year: 2015
url: https://www.cv-foundation.org/openaccess/content_cvpr_2015/papers/Lin_Adaptive_As-Natural-As-Possible_Image_2015_CVPR_paper.pdf
created: 2027-01-02
relevant_atlas_pages: [apap-image-stitching, homography, spatially-varying-image-stitching, dlt-normalisation, ransac, gao-dual-homography-stitching, lin-sva-stitching]
---

Cache edition note: the cached PDF is the CVF open-access version of the CVPR 2015 paper (9 pages, printed pages 1155-1163, no appendix). The paper mentions supplementary material with more results (§4), which is not in the cache. Bracketed numbers such as [12] are the paper's reference numbers.

# Setting

Stitching a target image $I$ to a reference image $I'$ when a single homography is not enough, with the aim of a natural-looking mosaic: local alignment in the overlap and little perspective distortion outside it (§1). Input: SIFT correspondences between the two images (§4). Output: a warp for the target and a matching warp for the reference (§3.4).

- **Models.** Homography (8 degrees of freedom, §3.1), its first-order linearisation (an affine map, §3.2), and a global similarity (§3.3; 4 degrees of freedom, derived).
- **Direction.** $\mathbf p'=\mathbf h(\mathbf p)$ maps a target point $\mathbf p$ to a reference point $\mathbf p'$ (§3.1). The global similarity enters Eq. 10 beside these homographies, so it has the same direction (derived).
- **Energy.** There is no energy over the warp. The only objective is the weighted DLT of Eq. 7, solved per location; the similarity and the blending weights come from rules, not from an optimisation.

# Core idea

Estimate local homographies by moving DLT in the overlap, as in APAP. Outside the overlap, replace projective extrapolation by a weighted combination of first-order Taylor expansions of the homography taken at anchor points on the overlap boundary. Find one global similarity from the group of matches whose similarity has the smallest rotation angle. Blend every local transform of the target with that similarity by a weight that varies along the line joining the image centres, and give the reference image the compensating warp so that the alignment is kept (§3).

# Claimed contributions

No enumerated list; statements of the abstract and §1:

- C1: "a smooth stitching field over the entire target image, while accounting for all the local transformation variations" (abstract).
- C2: perspective distortion in non-overlapping regions is mitigated "by linearizing the homography and slowly changing it to the global similarity" (abstract).
- C3: "a fully continuous and smooth stitching field with no bending artifacts" (§1, item a).
- C4: "improved perspective in the non-overlapping regions using a global similarity transform" (§1, item b).
- C5: "full benefits of the state-of-the-art alignment accuracy offered by APAP" (§1, item c).
- C6: "easily generalized to multiple images", obtains "the best perspective in the panorama" automatically, and is "more robust to parameter selection" (abstract).

C3 and C6 are not supported by a derivation or a dedicated experiment in the body.

# Local homography model (§3.1)

$$
\mathbf h_x(\mathbf p)=\frac{h_1x+h_2y+h_3}{h_7x+h_8y+h_9},\qquad
\mathbf h_y(\mathbf p)=\frac{h_4x+h_5y+h_6}{h_7x+h_8y+h_9} \tag{1, 2}
$$

$\hat{\mathbf p}'\sim\mathbf H\hat{\mathbf p}$ (Eq. 3), $\mathbf 0=\hat{\mathbf p}'\times\mathbf H\hat{\mathbf p}$ (Eq. 4). Two of the three rows of the linearised system (Eq. 5) are independent; with rows $\mathbf a_{i,1},\mathbf a_{i,2}$ per match,

$$
\mathbf h=\arg\min_{\mathbf h}\sum_{i=1}^{N}\Big\|\begin{bmatrix}\mathbf a_{i,1}\\\mathbf a_{i,2}\end{bmatrix}\mathbf h\Big\|^2=\arg\min\|\mathbf A\mathbf h\|^2,\qquad\|\mathbf h\|^2=1 \tag{6}
$$

Correct form of the two rows for row-stacked $\mathbf h=(h_1,\dots,h_9)$ (derived; see misprints 1-2):

$$
\begin{bmatrix}\mathbf 0^T&-\hat{\mathbf p}^T&y'\hat{\mathbf p}^T\\\hat{\mathbf p}^T&\mathbf 0^T&-x'\hat{\mathbf p}^T\end{bmatrix}\mathbf h=\mathbf 0
$$

Moving DLT, from APAP [12], at location $\mathbf p_j$:

$$
\mathbf h_j=\arg\min_{\mathbf h_j}\sum_{i=1}^{N}\omega_{i,j}\Big\|\begin{bmatrix}\mathbf a_{i,1}\\\mathbf a_{i,2}\end{bmatrix}\mathbf h\Big\|^2 \tag{7}
$$

rewritten by the paper as $\arg\min\|\mathbf W_j\mathbf A\mathbf h\|^2$ with $\mathbf W_j=\mathrm{diag}([\omega_{1,j}\,\omega_{1,j}\dots\omega_{N,j}\,\omega_{N,j}])$. The weight of [12] is the offset Gaussian $\omega_{i,j}=\max(\exp(-\|\mathbf p_i-\mathbf p_j\|^2/\sigma^2),\gamma)$, $\gamma\in[0,1]$.

**Choice here.** In the overlap, moving DLT is used "without offset" (that is $\gamma=0$). Local homographies can be computed only where the target overlaps the reference; elsewhere the linearisation of §3.2 is used. With $\gamma=0$ and plain projective extrapolation the warp is "wavy" because the Gaussian is isotropic (§3.1, Fig. 1(b)).

# Homography linearisation (§3.2)

1-D argument: for $x'=(ax+b)/(cx+d)$ estimated from correspondences, the relation stays non-linear outside their range, which in 2-D appears as severe perspective distortion.

$$
\mathbf h(\mathbf q)=\mathbf h(\mathbf p)+\mathbf J_{\mathbf h}(\mathbf p)(\mathbf q-\mathbf p)+o(\|\mathbf q-\mathbf p\|) \tag{8}
$$

The first two terms are the linearisation at $\mathbf p$, an affine map. Since the boundary between overlap and non-overlap has many points, $R$ anchor points $\{\mathbf p_i\}$ on it, "with possibly different local homographies", are used:

$$
\mathbf h^L(\mathbf q)=\sum_{i=1}^{R}\alpha_i\big(\mathbf h(\mathbf p_i)+\mathbf J_{\mathbf h}(\mathbf p_i)(\mathbf q-\mathbf p_i)\big) \tag{9}
$$

$\alpha_i$ is a function of $\|\mathbf q-\mathbf p_i\|$:

- Gaussian: $\alpha_i=\exp(-\|\mathbf q-\mathbf p_i\|^2/\sigma^2)$, which then needs the floor $\gamma$ to avoid wavy effects;
- Student's t: $\alpha_i=\big(1+\|\mathbf q-\mathbf p_i\|^2/\nu\big)^{-(\nu+1)/2}$, preferred: the tail decays slowly, so that far from the anchors all get similar weights.

The paper says the result has less perspective distortion than APAP, is similar to dual-homography warping [7] without estimating a distant and a ground plane, and does not need the case-by-case $\gamma$ of [12].

Derived:

- The text calls Eq. 9 a weighted average, so $\alpha_i$ must be divided by $\sum_k\alpha_k$; the formula omits this. Without it the mapped point is scaled by $\sum_k\alpha_k$ and collapses to the origin away from the anchors (checked).
- For a homography with $w=h_7x+h_8y+h_9$ and $(x',y')=\mathbf h(\mathbf p)$: $\mathbf J_{\mathbf h}=\frac1w\begin{bmatrix}h_1-x'h_7&h_2-x'h_8\\h_4-y'h_7&h_5-y'h_8\end{bmatrix}$ (agrees with a numerical Jacobian), and $\det\mathbf J_{\mathbf h}=\det\mathbf H/w^3$.
- With normalised weights Eq. 9 is, at each $\mathbf q$, an affine map with averaged coefficients. Because the weights vary with $\mathbf q$, it is not one affine map over the outside area.
- Eq. 9 at a boundary point is a mean over all anchors and need not equal the local homography there. No transition band between the two regimes is described, so continuity at the boundary does not follow from Eq. 9 alone. With distances in pixels, $\nu=5$ and dense anchors the nearest anchor dominates and the jump is small: on a synthetic field of local homographies at most 0.25 px for anchors 10 px apart, 1.6 px for 50 px and 3.3 px for 100 px (own check).
- The t weight has no length scale, so its shape depends on the coordinate units. In pixels with $\nu=5$ it is $0.17$ at 2 px, $1.1\cdot10^{-4}$ at 10 px and $8\cdot10^{-9}$ at 50 px.

# Global similarity (§3.3)

The similarity is meant to compensate the camera motion and to be used where the target does not overlap, since it adds no perspective distortion.

**Why not from all matches or from the global homography.** With several planes in the overlap, a fit to all matches may be far from the camera motion; SPHP derives its similarity from the global homography, which "may not approximate the camera motion well" (Fig. 2).

**Rationale for the plane.** Each scene plane makes an angle with the image projection plane and has its own homography; the plane most parallel to the image plane (smallest intersection angle) gives the optimal similarity.

**Procedure.**

1. Remove outliers from the matches with RANSAC, threshold $\varepsilon_g$.
2. RANSAC with threshold $\varepsilon_l<\varepsilon_g$ to find the homography of the plane with the most inliers; remove those inliers.
3. Repeat step 2 until the number of inliers is smaller than $\eta$.
4. Fit a similarity to each group of inliers.
5. Take the similarity with the smallest rotation angle.

Fig. 3 shows two groups and unassigned points on Temple; one group gives the chosen similarity.

Note (derived): the selection criterion is the in-plane rotation of the fitted similarity, whereas the rationale speaks of the angle between a scene plane and the image plane. The paper does not derive one from the other. The criterion favours the group that implies the least camera roll between the views. In a synthetic scene with a wall facing the reference camera and a ground plane, camera pan 20 degrees and no roll, the fitted rotations were 2.2 degrees (wall) and 1.0 degree (ground): the rule chose the ground, not the plane most parallel to the image (own check).

# Blending with the similarity (§3.4)

Adjusting only the non-overlapping area "may have an unnatural visual effect", so the local transforms of the entire target are updated:

$$
\hat{\mathbf H}_i^{(t)}=\mu_h\mathbf H_i^{(t)}+\mu_s\mathbf S,\qquad\mu_h+\mu_s=1,\ \mu_h,\mu_s\in[0,1] \tag{10}
$$

$\mathbf H_i^{(t)}$ is the $i$-th local homography of the target, $\mathbf S$ the global similarity. As printed:

$$
\mu_h(i)=\big\langle\overrightarrow{\kappa_m p(i)},\overrightarrow{\kappa_m\kappa_M}\big\rangle\,/\,\big|\overrightarrow{\kappa_m\kappa_M}\big| \tag{11}
\qquad
\mu_s(i)=1-\mu_h(i) \tag{12}
$$

$o_r$ and $o_t$ are the centres of the reference image and of the warped target; $\kappa$ is the projection of the warped target onto the direction $\overrightarrow{o_ro_t}$; $\kappa_m$, $\kappa_M$ are the points with the smallest and largest $\langle\overrightarrow{o_rp(i)},\overrightarrow{o_ro_t}\rangle$; $p(i)$ is the $i$-th location in the final panorama.

The reference image gets

$$
\hat{\mathbf H}_i^{(r)}=\hat{\mathbf H}_i^{(t)}\big(\mathbf H_i^{(t)}\big)^{-1} \tag{13}
$$

so that the previously aligned points stay aligned. Both images are therefore warped (Fig. 1(d)); the reference is not kept fixed.

Derived:

- A ramp from 0 to 1 needs $|\overrightarrow{\kappa_m\kappa_M}|^2$ in the denominator of Eq. 11.
- By the definitions, Eq. 11 is 0 at the end nearest the reference and 1 at the far end of the target. The stated aim, similarity in the non-overlapping part of the target, needs the opposite: $\mu_s$ rising towards $\kappa_M$. With the weights interchanged, $\mu_h=1$ on the reference side and Eq. 13 gives the identity there, so the far side of the reference stays unwarped (provided $\mu_h$ is clamped to 1 beyond $\kappa_m$). Fig. 1(d)-(e) show this arrangement: the left part of the reference and the right edge of the target keep a regular upright grid, and the left edge of the target keeps the slant it has in Fig. 1(c). The printed direction would warp the far side of the reference and leave $\mathbf H_i^{(t)}$ at the far end of the target (checked).
- Eq. 10 adds matrices, and a homography is defined only up to scale. The result depends on how $\mathbf H_i^{(t)}$ is normalised, and the paper states no normalisation. The unit-norm solution of Eq. 6 has an arbitrary scale and sign and cannot be used as it is.
- With $w_i=h_7x+h_8y+h_9$ at the location $\mathbf p_i$ itself, the blended matrix maps $\mathbf p_i$ to $(\mu_hw_i\mathbf h(\mathbf p_i)+\mu_s\mathbf S\mathbf p_i)/(\mu_hw_i+\mu_s)$. The affine transforms of Eq. 9 have $w_i=1$. With $h_9=1$ the homographies of the overlap have $w_i\ne1$ at the border, so the blended warp jumps there (3.4 px for a synthetic pan of 25 degrees), and the result also depends on the coordinate origin. Dividing each $\mathbf H_i^{(t)}$ by its own $w_i$ removes the jump and makes Eq. 10 at $\mathbf p_i$ the blend of mapped points $\mu_h\mathbf h(\mathbf p_i)+\mu_s\mathbf S\mathbf p_i$ (checked).
- Eq. 13 keeps matched points together for any scale and any weights (checked): at $\mathbf p'=\mathbf h(\mathbf p)$ it gives the same point as Eq. 10 at $\mathbf p$.
- The weight is a linear ramp, so the warp of the reference is continuous but has a kink at $\kappa_m$. At $\kappa_M$ the warp has the value of $\mathbf S$, while its Jacobian also contains the gradient of the ramp times $\mathbf S\mathbf p-\mathbf h(\mathbf p)$; the far end is a similarity in value, not exactly in shape (checked).

# Overlap, origin and multiple images

- **Overlap:** moving DLT without offset, then Eqs. 10-13.
- **Outside:** Eq. 9, then the same blending.
- **Coordinate origin and normalisation:** not stated.
- **More than two images:** claimed to generalise easily (abstract) and shown on two panoramas (Figs. 6-7, four input thumbnails each, read from the figures). §3 describes two images only; the multi-image procedure and the choice of reference or perspective are not described.

# Experiments (§4)

Data sets made available by the APAP authors [12]. Compared: Microsoft ICE [1], APAP [12], SPHP with a global homography [4], SPHP+APAP (local homographies from APAP), each with the parameters and code of its authors. Correspondences: SIFT [10].

## Parameters

| Symbol | Meaning | Value |
|---|---|---|
| $\sigma$ | moving DLT bandwidth | 12.5 |
| $\nu$ | Student's t | 5 |
| $\varepsilon_g$ | global RANSAC error threshold | 0.1 |
| $\varepsilon_l$ | local RANSAC error threshold | 0.001 |
| "$\kappa$" ($\eta$ in §3.3) | minimum number of inliers of a group | 50 |

Units are not given for any of these.

## Results

- Running time: "typically takes from 20 to 30 seconds with a 2.7GHz CPU and 16GB RAM to stitch two images with 800 × 600 resolution".
- No RMSE, PSNR, SSIM or other quantitative measure is reported. All comparisons are visual.
- Temple (Fig. 4): ICE keeps perspective but has some misalignment on the ground; APAP aligns the overlap well and distorts the non-overlap; SPHP keeps shape with parallax errors; SPHP+APAP reduces them, but in both SPHP variants the buildings on the right are not parallel to the temples, which the authors attribute to taking the similarity from the global homography; their result mitigates distortion and handles parallax (authors' reading).
- Railtracks (Fig. 5): parallax errors in ICE and SPHP, perspective issues in APAP; SPHP and SPHP+APAP "do not look natural" without manual correction of the rotation angle.
- Roundabout and skyline panoramas (Figs. 6-7): the authors report no visible parallax errors or perspective distortions.
- The authors conclude that their method "yields the best stitch compared to the state-of-the-art methods" (§5), on this visual evidence.

# Assumptions

1. An overlap with enough correct SIFT matches for moving DLT. Hard.
2. At least one group of $\eta$ or more matches consistent with a homography (needed by §3.3; derived).
3. The group with the smallest similarity rotation represents the camera motion (§3.3). Soft; derived as a condition of the rule.
4. Moderate parallax: compensation for large motion is left to future work (§5).

# Failure regime

- Large motion with parallax: future work proposes seam-cut methods (§5).
- Gaussian weighting without offset in extrapolation: "wavy" effects (§3.1-3.2).
- The paper shows no failure case of the proposed method.

# Numerical sensitivity

- $\gamma=0$ in the overlap: derived, a cell whose nearby matches are too few or degenerate has no floor to stabilise its homography. In a synthetic test with $\sigma=12.5$ px, a location whose nearest match was about 35 px away was already off by 29 px, and all weights underflow to 0 in double precision at a distance of 400 px.
- Eq. 10 needs a consistent scale of $\mathbf H$ (derived, above).
- $\sigma$ and the thresholds are tied to units that are not stated.
- The authors say the extrapolation is less dependent on parameters than APAP's $\gamma$; no sensitivity experiment is shown.

# Applicability

- Use when: an APAP-type alignment is wanted with a more similarity-like look outside the overlap, without choosing SPHP's parameters.
- Don't use when: large-baseline parallax needs a seam; a fixed, unwarped reference image is required (derived from Eq. 13).
- Compared against: ICE, APAP, SPHP, SPHP+APAP.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| apap-image-stitching | "To mitigate perspective distortion that occurs in As-Projective-As-Possible (APAP) [12] stitching, we linearize the homography in the regions that do not overlap with any other image." (§1) | extended_by (APAP → this) | high | Keeps moving DLT in the overlap, changes extrapolation and adds the similarity blend. Comparison is visual (Figs. 4-5). |
| chang2014-half-projective-warps | "The stitching provides for shape preservation, but does not guarantee against parallax." "it is sensitive to parameter selection" (§2) | compared_with | medium | Also says a single similarity from the global homography may not suffice with several planes (§2, §3.3). The comparison is by pictures only (Figs. 4-5). No parameter-sensitivity experiment is shown. |
| gao-dual-homography-stitching | the linearisation result "is similar to the stitching result using dual-homography warping [7]"; "is a generalized method in comparison of dual-homography method" (§3.2) | none | medium | The claim concerns the extrapolation step; no experiment against it. |
| lin-sva-stitching | SVA "fails to impose global projectivity. This drawback is alleviated by the APAP approach" (§2) | none | high | Positioning only. |
| zhang2014-parallax-tolerant-stitching | "tolerance to parallax can also be imposed [13]" (§1) | none | high | Cited once. |
| brown2007-panoramic-stitching | cited among works that pose assumptions on the stitching field [2] (§1) | none | high | No experiment; ICE [1] is a different entry. |
| ransac, homography, dlt-normalisation | used or underlying | none (shared concepts) | high | Candidate `prerequisites`: homography, ransac. The paper does not discuss DLT normalisation. |

# Connections

- Builds on: zaragoza2013-apap (moving DLT); SIFT; RANSAC.
- Enables: nothing stated.
- Refutes / supersedes: none; SPHP and APAP are compared visually.

# Suspected misprints and inconsistencies

1. Eq. 5: rows 2 and 3 have $-x\hat{\mathbf p}^T$ and $-y\hat{\mathbf p}^T$; $\hat{\mathbf p}'\times\mathbf H\hat{\mathbf p}$ gives $x'$ and $y'$ (derived, checked numerically: the printed rows 2-3 do not vanish for exact correspondences). The zero blocks are $\mathbf 0^T$ ($1\times3$), not $\mathbf 0_{3\times1}$.
2. §3.1: $\mathbf h_1,\mathbf h_2,\mathbf h_3$ are called the columns of $\mathbf H$; Eq. 5 holds when they are its rows.
3. Eq. 7 weights each squared residual by $\omega_{i,j}$, while $\|\mathbf W_j\mathbf A\mathbf h\|^2$ weights it by $\omega_{i,j}^2$. The second is the form of [12] (its Eqs. 7, 9, 10). With $\gamma=0$ the two differ only by $\sigma$ against $\sigma/\sqrt2$ (checked).
4. Eq. 9 has unnormalised weights although the text speaks of a weighted average.
5. §3.3 opens with "reduce the perspective distortion in the overlapping areas"; §3.2 and the abstract concern the non-overlapping areas.
6. The minimum inlier count is $\eta$ in §3.3 and $\kappa$ in §4; §3.4 uses $\kappa$ for projected points.
7. Eq. 11: the denominator should be the squared length, otherwise $\mu_h$ is a length and not in $[0,1]$ (confirmed: at $\kappa_M$ the printed form gives $|\overrightarrow{\kappa_m\kappa_M}|$).
8. Eqs. 11-12: $\mu_h$ and $\mu_s$ are interchanged relative to the stated aim (see §3.4 above). This rests on the paper's definitions of $\kappa_m$, $\kappa_M$, its abstract, §3.3 and Fig. 1(d)-(e), and was confirmed by computing both versions. Consistent form: $\mu_s(i)=\langle\overrightarrow{\kappa_mp(i)},\overrightarrow{\kappa_m\kappa_M}\rangle/|\overrightarrow{\kappa_m\kappa_M}|^2$ clamped to $[0,1]$, $\mu_h=1-\mu_s$.
9. $\mathbf p_i$ denotes matched points in Eqs. 6-7 and anchor points in Eq. 9; $\sigma$ appears in both the moving DLT weight and the Gaussian $\alpha_i$.
10. §3.2: "if h is differentiable at p, $\mathbf J_{\mathbf h}$(p) is invertible" is not an implication; the Jacobian is invertible when $\det\mathbf H\ne0$ (derived from $\det\mathbf J_{\mathbf h}=\det\mathbf H/w^3$).

# Not stated

- Grid or cell size of the moving DLT, or whether it is solved per pixel.
- Value of $\gamma$ if the Gaussian $\alpha_i$ is used.
- How the overlap and its boundary are found; number and spacing of anchor points.
- Units and normalisation of coordinates, $\sigma$, $\varepsilon_g$, $\varepsilon_l$.
- Scale normalisation of $\mathbf H$ before Eq. 10.
- How each similarity is fitted; RANSAC iteration counts; what is done if no group reaches $\eta$.
- Over which point set $\kappa_m$, $\kappa_M$ are taken (warped target or whole panorama), and clamping of $\mu$.
- Which $\mathbf H_i^{(t)}$ Eq. 13 uses for reference pixels with no corresponding target pixel.
- How the images are rasterised, blended or exposure-corrected.
- The multi-image procedure and how the "best perspective" is obtained.
- Implementation language, any quantitative measure, any failure case.

# Atlas update plan

No relation is confirmed, so no `Relations:` line is recorded. Proposed rows are in "Stated relations".

## NEW: aanap-image-stitching
Type: algorithm
Category: image stitching (domain `stitching`)
Primary source: this paper
- Goal: APAP-like alignment in the overlap with a warp that tends to a similarity away from it.
- Algorithm: moving DLT (Eq. 7) in the overlap; Eq. 9 outside, with normalised weights marked as derived; plane grouping and smallest-rotation similarity (§3.3); Eqs. 10, 13. Use the consistent form of Eqs. 11-12 given under misprint 8.
- Implementation: divide each local homography by its denominator at its own location before Eq. 10, or blend the mapped points (derived, implementation choice; $h_9=1$ leaves a jump at the overlap border); parameters of §4 with units not stated.
- Remarks: both images are warped; visual comparison only; 20-30 s for two $800\times600$ images (§4); large-motion parallax left to seam methods (§5); multi-image procedure not described.
- References: this paper; `zaragoza2013-apap`; `chang2014-half-projective-warps`.

## UPDATE: apap-image-stitching
Section: Remarks
- AANAP replaces APAP's projective extrapolation by linearised homographies and blends towards a similarity (§3.2, §3.4).

## UPDATE: spatially-varying-image-stitching
Section: When to choose what
- Add the choice of similarity: from the global homography (SPHP) against from the match group with the smallest rotation (AANAP) (§3.3).

## NEW: image-stitching
Type: concept
- Spatially varying warps: blend of local homographies, linearisation and a global similarity (Eqs. 9-13).

## NEW: half-projective-warps (primary source chang2014-half-projective-warps)
- The comparison remark with AANAP rests on §2 and §3.3 of this paper and Figs. 4-5 (visual).

# Provenance

- Abstract, contributions: p. 1155; §1, p. 1155. Related work: §2, pp. 1155-1156. Fig. 1: p. 1156.
- Eqs. 1-7, offset weight: §3.1, pp. 1156-1157.
- Eqs. 8-9, weights: §3.2, pp. 1157-1158.
- Global similarity, grouping: §3.3, p. 1158; Figs. 2-3.
- Eqs. 10-11: §3.4, p. 1159; Eqs. 12-13: p. 1160.
- Parameters, timing, results: §4, p. 1160; Figs. 4-7, pp. 1159, 1161-1162. Conclusion: §5, p. 1160.

---
paper_id: forster2014-svo
title: "SVO: Fast Semi-Direct Monocular Visual Odometry"
authors: ["C. Forster", "M. Pizzoli", "D. Scaramuzza"]
year: 2014
url: https://rpg.ifi.uzh.ch/docs/ICRA14_Forster.pdf
created: 2026-12-13
relevant_atlas_pages: [lucas-kanade, fast-corner-detector, shi-tomasi-corner-detector, bundle-adjustment, pose-estimation, epipolar-geometry, homography, optical-flow]
---

# Setting

Monocular visual odometry (VO) for micro aerial vehicles (MAVs): recover the 6-DoF camera pose per frame and a sparse 3D point map from a single calibrated camera (intrinsics known; Sec. III), in GPS-denied environments. Motivating configuration: a single downward-looking camera combined with an IMU, as proposed in prior MAV work [1]-[5] (§I); SVO itself uses the camera only. Input: a grayscale intensity image stream $I_k : \Omega \subset \mathbb{R}^2 \to \mathbb{R}$ (Sec. III). Output: the camera pose $\mathbf{T}_{k,w} \in SE(3)$ per frame plus a map of 3D points (Sec. III, Fig. 1). Scale is not observable from a single camera: that it is impossible to obtain the scale of the map through a Structure from Motion pipeline (§VII-A, paraphrase); the evaluation aligns scale on the first 10 measurements and reports the residual scale drift (Fig. 10).

The paper's own taxonomy (§I-A): feature-based methods (detect, descriptor-match, robustly estimate with epipolar geometry, refine by reprojection error) versus direct methods (estimate structure and motion from intensities; photometric error). SVO is positioned as combining the two.

# Core idea

SVO (Semi-direct Visual Odometry) runs two parallel threads (Fig. 1, §II). The **motion-estimation thread** has three steps per frame: (1) sparse model-based image alignment: the relative pose to the previous frame is found by minimising the photometric error of small patches around the projections of known 3D points (Sec. IV-A); (2) feature alignment: each projected 2D feature position is individually refined by aligning its patch against a reference patch in the closest keyframe, which gives subpixel correspondences at the cost of violating the epipolar constraint (Sec. IV-B); (3) pose and structure refinement: minimise the reprojection error left by step 2, as motion-only BA, then structure-only BA, optionally local BA (Sec. IV-C). The **mapping thread** keeps a probabilistic depth filter per candidate feature; the filter models each triangulated depth measurement as Gaussian inlier + uniform outlier mixture, and a 3D point enters the map only when its filter has converged (Sec. V). Feature extraction is only run when a keyframe is selected (§I-C, Fig. 1). The sparse image alignment step implicitly satisfies the epipolar constraint and ensures that there are no outliers, so feature alignment needs no separate outlier detection (§IV-D).

Equations (all numbered equations (1)-(14) plus two unnumbered ones were read on the rendered PDF pages 3-5):

- Projection / back-projection (Sec. III, eqs. 1-2): $\mathbf{u} = \pi({}_k\mathbf{p})$; ${}_k\mathbf{p} = \pi^{-1}(\mathbf{u}, d_\mathbf{u})$, $d_\mathbf{u} \in \mathbb{R}$ the depth, $\mathcal{R} \subseteq \Omega$ the domain where depth is known. World-to-camera: ${}_k\mathbf{p} = \mathbf{T}_{k,w}\cdot{}_w\mathbf{p}$; relative transform $\mathbf{T}_{k,k-1} = \mathbf{T}_{k,w}\cdot\mathbf{T}_{k-1,w}^{-1}$ (Sec. III prose).
- Twist parametrisation (Sec. III, eq. 3): $\mathbf{T}(\xi) = \exp(\hat\xi)$, $\xi = (\omega, \nu)^T \in \mathbb{R}^6$, $\omega$ angular and $\nu$ linear velocity; $\mathfrak{se}(3)$ is the tangent space of $SE(3)$ at the identity.
- Dense formulation (Sec. IV-A, eq. 4): $\mathbf{T}_{k,k-1} = \arg\min_\mathbf{T} \iint_{\bar{\mathcal R}} \rho[\delta I(\mathbf{T},\mathbf{u})]\,d\mathbf{u}$, the negative log-likelihood of intensity residuals.
- Photometric residual (eq. 5): $\delta I(\mathbf{T},\mathbf{u}) = I_k\big(\pi(\mathbf{T}\cdot\pi^{-1}(\mathbf{u}, d_\mathbf{u}))\big) - I_{k-1}(\mathbf{u})$ for all $\mathbf{u}\in\bar{\mathcal R}$.
- Visible domain (eq. 6): $\bar{\mathcal R} = \{\mathbf{u} \mid \mathbf{u}\in\mathcal R_{k-1} \wedge \pi(\mathbf{T}\cdot\pi^{-1}(\mathbf{u}, d_\mathbf{u}))\in\Omega_k\}$.
- With unit-variance normal residuals, $\rho[\cdot] \doteq \tfrac12\|\cdot\|^2$; in practice a robust cost must be applied [10] (paraphrase) (Sec. IV-A text after eq. 6).
- Sparse alignment (eq. 7): $\mathbf{T}_{k,k-1} = \arg\min \tfrac12\sum_{i\in\bar{\mathcal R}}\|\delta\mathbf{I}(\mathbf{T}_{k,k-1},\mathbf{u}_i)\|^2$ over $4\times4$ patches $\mathbf{I}(\mathbf{u}_i)$ at sparse feature locations whose depth $d_{\mathbf{u}_i}$ is known.
- Inverse compositional residual (eq. 8): $\delta\mathbf{I}(\xi,\mathbf{u}_i) = \mathbf{I}_k\big(\pi(\hat{\mathbf{T}}_{k,k-1}\cdot\mathbf{p}_i)\big) - \mathbf{I}_{k-1}\big(\pi(\mathbf{T}(\xi)\cdot\mathbf{p}_i)\big)$, $\mathbf{p}_i = \pi^{-1}(\mathbf{u}_i, d_{\mathbf{u}_i})$. Update (eq. 9): $\hat{\mathbf{T}}_{k,k-1} \leftarrow \hat{\mathbf{T}}_{k,k-1}\cdot\mathbf{T}(\xi)^{-1}$. Patches are not warped, for computing-speed reasons (paraphrase), valid for small frame-to-frame motions and small patch sizes (paraphrase).
- Gauss-Newton (eqs. 10-12): stationarity $\sum_{i\in\bar{\mathcal R}}\nabla\delta\mathbf{I}(\xi,\mathbf{u}_i)^\top\delta\mathbf{I}(\xi,\mathbf{u}_i) = 0$; linearisation $\delta\mathbf{I}(\xi,\mathbf{u}_i)\approx\delta\mathbf{I}(0,\mathbf{u}_i)+\nabla\delta\mathbf{I}(0,\mathbf{u}_i)\cdot\xi$; normal equations $\mathbf{J}^T\mathbf{J}\,\xi = -\mathbf{J}^T\delta\mathbf{I}(0)$. $\mathbf{J}_i := \nabla\delta\mathbf{I}(0,\mathbf{u}_i)$ is $16\times6$ (4x4 patch). Chain rule (unnumbered): $\partial\delta\mathbf{I}/\partial\xi = \partial I_{k-1}(\mathbf{a})/\partial\mathbf{a}|_{\mathbf{a}=\mathbf{u}_i}\cdot\partial\pi(\mathbf{b})/\partial\mathbf{b}|_{\mathbf{b}=\mathbf{p}_i}\cdot\partial\mathbf{T}(\xi)/\partial\xi|_{\xi=0}\cdot\mathbf{p}_i$ as printed; with eq. 8 the right-hand side needs a minus sign, because $\mathbf{I}_{k-1}$ is subtracted (derived). Without it eqs. 9 and 12 step away from the solution. The Jacobian can be precomputed because it stays constant over all iterations (paraphrase) (reference patch $\mathbf{I}_{k-1}(\mathbf{u}_i)$ and $\mathbf{p}_i$ fixed).
- Feature alignment (Sec. IV-B, eq. 13): $\mathbf{u}_i' = \arg\min_{\mathbf{u}_i'}\tfrac12\|\mathbf{I}_k(\mathbf{u}_i') - \mathbf{A}_i\cdot\mathbf{I}_r(\mathbf{u}_i)\|^2\ \forall i$, with $\mathbf{A}_i$ an affine warp of the reference patch, $8\times8$ patches, reference keyframe $r$ the one "that observes the point with the closest observation angle". Solved by the inverse compositional Lucas-Kanade algorithm [27] = Baker & Matthews, "Lucas-Kanade 20 Years On" (no registered paper id).
- Pose refinement (Sec. IV-C, eq. 14): $\mathbf{T}_{k,w} = \arg\min\tfrac12\sum_i\|\mathbf{u}_i - \pi(\mathbf{T}_{k,w}\,{}_w\mathbf{p}_i)\|^2$, motion-only BA; then structure-only BA over the observed points; then optional local BA over close keyframes and points.
- Depth-filter measurement model (Sec. V, unnumbered displayed equation): $p(\tilde d_i^k\mid d_i,\rho_i)=\rho_i\,\mathcal N(\tilde d_i^k\mid d_i,\tau_i^2)+(1-\rho_i)\,\mathcal U(\tilde d_i^k\mid d_i^{\min},d_i^{\max})$; $\rho_i$ inlier probability, $\tau_i^2$ variance of a good measurement computed geometrically by assuming a photometric disparity variance of one pixel in the image plane (paraphrase, citing [29]) (reference [29], Pizzoli, Forster, Scaramuzza, REMODE; no registered id).

**On the depth-filter posterior (checked against the PDF):** the paper states only the Gaussian + Uniform mixture above. The words "Beta" or "Gaussian x Beta" do not appear in the paper; the recursive Bayesian update is delegated: the recursive Bayesian update for this model is described in detail in [28] (paraphrase) (Vogiatzis and Hernandez, *Video-based, Real-Time Multi View Stereo*; not registered here). The only modification stated: "depth coordinates to deal with large scene depths." preceded by "inverse" (paper: use inverse depth coordinates, in contrast to [28]). The paper gives no update equations, no prior on $\rho$, and no convergence threshold value: it says only when the variance of the distribution becomes small enough (paraphrase) the point is inserted (Sec. V). Any Beta-distribution description of $\rho$ would have to come from [28], not from this paper.

# Claimed contributions

- C1: a novel semi-direct VO pipeline that is faster and more accurate than the current state-of-the-art for MAVs (§I-C, paraphrase; cache lines "The contributions of this paper are: (1) a novel semi-", "direct VO pipeline that is faster and more accurate than", "the current state-of-the-art for MAVs, (2) the integration").
- C2: the integration of a probabilistic mapping method robust to outlier measurements (§I-C, contribution (2); cache line "of a probabilistic mapping method that is robust to outlier").
- C3 (stated in the intro, not in the numbered list): feature correspondence is an implicit result of direct motion estimation rather than explicit feature extraction and matching (§I-C; cache line "tion rather than of explicit feature extraction and matching."), so features are extracted only at keyframe selection; advantage claimed increased speed from no feature extraction at every frame and increased accuracy through subpixel feature correspondence (§I-C, paraphrase).
- C4 (§I-C): "many (hundreds) of small patches" rather than few (tens) large planar patches, which the paper says increases robustness and allows neglecting the patch normals (paraphrase).
- C5 (§I-C): sparse depth information is sufficient for a rough motion estimate and for finding feature correspondences (paraphrase).
- C6: open-source release (abstract, §I): implementation released as open-source software.

Numbers claimed in the abstract: 55 fps on the onboard embedded computer, more than 300 fps on a consumer laptop (abstract; Figs. 13-14, §VII-B).

# Assumptions

1. Calibrated camera with known projection $\pi$ (Sec. III: "known from calibration"). Hard.
2. Photometric consistency between the previous frame and the current frame at the patch level (intensity residual, eq. 5); heavier tails from occlusions need a robust cost (Sec. IV-A). Soft. Whether SVO itself applies a robust cost in eq. 7 is not stated; eq. 7 is the plain least-squares form.
3. Small frame-to-frame motion and small patches: patches are not warped in the sparse alignment (Sec. IV-A); a coarse-to-fine pyramid is used for large motion (Sec. VI). Soft.
4. Locally planar scene for bootstrapping: "assume a locally planar scene and estimate a homography" (Sec. VI), as in PTAM.
5. Depth known (via the map) at the sparse feature locations being aligned (Sec. IV-A).
6. Static scene (note's inference: no dynamic-object handling is described; the paper does not state it).
7. Depth filter: a depth measurement is either a Gaussian around the true depth or uniform in $[d_i^{\min}, d_i^{\max}]$ (Sec. V); the good-measurement variance assumes one pixel of photometric disparity variance (Sec. V).

# Failure regime

Stated by the paper:

- Scale drift: the unknown scale and the scale drift motivate a camera-IMU state estimation system for MAV control (§VII-A, Fig. 10; scale change within roughly +-8 % on the plotted axis; reading from the plot axis only).
- Feature alignment deliberately violates the epipolar constraint: average residual "around 0.3 pixels" (Sec. IV-C; Fig. 11), so the third step is needed.
- Sparse image alignment alone: using the first step only results in significantly more drift than all three steps (Sec. IV-D, paraphrase of "We found empirically that using"), stated as an empirical finding without numbers.
- Rejected alternative, not an SVO failure: skipping step 1 and tracking all features directly over large distances (e.g. 30 pixels) needs a larger patch and a pyramidal implementation and may track some features inaccurately, requiring outlier detection (Sec. IV-D).
- Image-border / visibility: only points visible in the current image domain contribute (eq. 6).
- Not evaluated by the paper (note's inference, labelled): fast motion beyond the pyramid range, illumination changes, rolling shutter (the camera used is global shutter, footnote 1), non-planar start scene, and dynamic scenes; none are discussed.
- Depth filters start "with a high uncertainty" and the mean is set to the average scene depth in the reference frame (paraphrase) (Sec. V); convergence needs parallax (note's inference), and Fig. 6 shows little motion suffices in the demonstrated setting.

# Numerical sensitivity

- Pose parametrisation by $\mathfrak{se}(3)$ twists, minimal 6-vector (Sec. III). Gauss-Newton on $\mathbf{J}^T\mathbf{J}\xi=-\mathbf{J}^T\delta\mathbf{I}(0)$ (eq. 12), $\mathbf{J}_i$ of size $16\times6$ per feature (Sec. IV-A).
- Inverse compositional formulation: Jacobian precomputed once because the reference patch and $\mathbf{p}_i$ are fixed (Sec. IV-A).
- Image pyramid: 5 levels by half-sampling; optimise at coarsest to convergence, then next finer; stop after convergence on the third level (Sec. VI). Level numbering (whether level 0 is the finest) is not stated; third level as written.
- Inverse depth coordinates in the depth filter "to deal with large scene depths" (Sec. V).
- Epipolar search range: the search range corresponds to twice the standard deviation of the current depth estimate (paraphrase) (Sec. V).
- No float precision or conditioning analysis in the paper.

# Applicability

- Use when (paper's framing): MAV state estimation with a downward-looking camera and limited on-board compute; scenes with little, repetitive or high-frequency texture (abstract; §VII-C, Fig. 15, e.g. asphalt, grass).
- Don't use when (paper's statements): an absolute metric scale is required without other sensors (scale drift motivates camera-IMU state estimation, §VII-A, paraphrase).
- Compared against: PTAM as modified in Weiss et al. [2] (the best-performing monocular SLAM algorithm for MAVs "to our knowledge", §VII). The reason for not comparing with original PTAM: (cache lines "the original version of PTAM [16] is because it does not" and "handle large environments and is not robust enough in scenes", §VII).

Experimental setup and results (all in §VII unless stated):

| Item | Value | Locator |
|---|---|---|
| Camera | Matrix Vision BlueFox, global shutter, 752x480 pixels | footnote 1 |
| Laptop | Intel i7, 8 cores, 2.8 GHz | footnote 2 |
| Embedded platform | Odroid-U2, ARM Cortex A-9, 4 cores, 1.6 GHz | footnote 3, Fig. 17 |
| Core usage | at most 2 CPU cores used by the algorithm | §VII first paragraph |
| Parameter settings | fast: 120 max features / 10 max keyframes / no local BA; accurate: 200 / 50 / yes | Table I |
| Embedded platform setting | only the fast setting | §VII first paragraph |
| Accuracy dataset | also used in [2]; trajectory 84 m long; MAV about 1.2 m above flat ground; motion-capture ground truth | §VII-A, Fig. 7 |
| Alignment for plots | first 10 frames aligned with ground truth using Umeyama [31]; scale also aligned on the first 10 measurements | §VII-A |
| Pos-RMSE [m/s]: fast / accurate / PTAM | 0.0059 / 0.0051 / 0.0164 | Table II |
| Pos-Median [m/s] | 0.0047 / 0.0038 / 0.0142 | Table II |
| Rot-RMSE [deg/s] | 0.4295 / 0.4519 / 0.4585 | Table II |
| Rot-Median [deg/s] | 0.3686 / 0.3858 / 0.3808 | Table II |
| Laptop timing, fast setting: pyramid creation / sparse image alignment / feature alignment / refinement / total motion estimation | 0.06 / 0.81 / 1.73 / 0.16 / 3.04 ms | Fig. 13 |
| Embedded timing: same stages | 0.85 / 5.53 / 9.37 / 0.85 / 18.17 ms | Fig. 14 |
| Frame rate (SVO fast) | laptop faster than 300 fps; embedded 55 fps | §VII-B, abstract |
| Frame rate (PTAM) | 91 fps (laptop), 27 fps (embedded) | §VII-B |
| PTAM feature extraction | 7 ms (laptop), 16 ms (embedded); "constitutes the bulk of time in PTAM" | §VII-B |
| Features tracked | PTAM 160 to 220; SVO fast setting limited to 120 | §VII-B |
| Accurate setting | motion estimation 6 ms on laptop on average; local BA run at every keyframe, takes 14 ms | §VII-B |
| Mean reprojection residual after feature alignment | about 0.3 pixels | §IV-C, Fig. 11 |

Table II values are relative pose and rotation errors per second, following [32] (Sturm et al., TUM RGB-D benchmark), on the single 84 m trajectory.

Observations stated with the table: "both versions of SVO are more accurate than PTAM" (§VII-A, after Table II); rotation errors of the three are close (note's reading of Table II: Rot-Median is 0.3686 fast, 0.3808 PTAM, 0.3858 accurate, so SVO accurate is slightly above PTAM on that column and Rot-RMSE is lowest for fast; the text does not discuss this). The paper's suspected reason for the accuracy gap: PTAM of [2] does not extract features on the highest-resolution pyramid level and does not perform subpixel refinement for all features (paraphrase) (§VII-A; stated as suspicion: "We suspect"). The accuracy difference between fast and accurate "is not significant" (§VII-A). Mapping thread: on average faster than the motion estimation thread (§VII-B).

Cache check: 1/3.04 ms is about 329 fps (note's arithmetic, consistent with the stated faster-than-300-fps figure (cache line "The laptop is capable to process the frames faster than")); 1/18.17 ms is about 55 fps (note's arithmetic, consistent with the stated 55). Timing plot labels in Fig. 13/14 are printed beside box plots; the paper does not say whether they are means or medians, and the stage labels do not sum to the printed totals (2.76 vs 3.04 ms laptop, 16.60 vs 18.17 ms embedded); the numbers above are the labels printed on the figure.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| klein2007-ptam (PTAM; paper id registered) | "uses two parallel threads (as in [16]), one for estimating" (§II); bootstrapping "Like in [16], we" assume a locally planar scene and estimate a homography (§VI); and PTAM is "a feature-based SLAM algorithm" (§I-B) | feeds_into (SVO adopts PTAM's parallel tracking/mapping and keyframe structure) or compared_with (experiment vs PTAM variant of [2]) | low | The experimental comparison is against the modified PTAM of Weiss et al. [2], not original PTAM. Both klein2007-ptam and this note's page would need to exist; chronology 2007 <= 2014 OK. Orchestrator should decide between lineage (feeds_into, requires named internal component: the two-thread layout, keyframes and homography bootstrap) and peer comparison; paper says SVO combines the success factors of feature-based methods with the accuracy and speed of direct methods (§I, paraphrase). That sentence is on two lines in the cache; not quoted. |
| lucas-kanade | cache lines "This alignment is solved using the inverse compositional" and "Lucas-Kanade algorithm [27]. Contrary to the previous step," (§IV-B) | feeds_into (lucas-kanade -> new SVO page), authored on the lucas-kanade side | medium | Source cited is Baker and Matthews [27], the inverse-compositional framework, not Lucas-Kanade 1981 (lucas1981-lucas-kanade) directly. The step-1 sparse alignment also uses "the inverse compositional formulation [27]" (§IV-A). Role is a named building block of two of SVO's three steps. Caution: SVO's contribution is the pose-level photometric alignment, not LK itself. |
| fast-corner-detector | "at the FAST corner [30] with highest Shi-Tomasi score in" the cell (§VI) | none (data-flow) | high | FAST only seeds depth-filter locations; SVO's idea is not built on FAST (Rule C). Reference [30] is Rosten, Porter and Drummond, "FASTER and better", TPAMI 2010, not rosten2006-fast, the primary source of the Atlas page; registry has no id for [30] (note's check: only rosten2006-fast found). FAST corners are extracted "at every level of the image pyramid" (§VI). |
| shi-tomasi-corner-detector | "with highest Shi-Tomasi score in" (§VI, same sentence) | none (data-flow) | high | Used as the ranking score for FAST corners within a 30x30 cell. |
| DTAM (Newcombe et al. [15], no registered id) | "that computes a dense depthmap for each keyframe through" / "tationally very intensive and only possible through heavy" (§I-B, GPU parallelisation) | none (no registered id) | n/a | Named in prose only. |
| Engel et al. [23], semi-dense VO (no registered id; not engel2014-lsd-slam) | "uses only pixels characterized" by strong gradient; published during the review process (paraphrase) (§I-B) | none | n/a | [23] is *Semi-Dense Visual Odometry for a Monocular Camera* (ICCV, no year in cache) and is not LSD-SLAM. Do not link to engel2014-lsd-slam. |
| Vogiatzis and Hernandez [28] (no registered id) | "form mixture model distribution [28]: a good measurement" (§V) | none (no id) | n/a | The depth filter is built on [28]; SVO's stated modification is inverse depth. |

# Connections

- Builds on: [klein2007-ptam] (architecture, §II and §VI as above), Baker and Matthews [27] (printed as IJCV 2002) (inverse compositional LK; no registered id), Vogiatzis and Hernandez 2011 [28] (depth filter; no registered id), Rosten et al. 2010 [30] (FAST; no registered id), Strasdat et al. 2010 [17] (motion-only/structure-only/local BA; no registered id), Kümmerle et al. [25] (g2o, fast and established bundle-adjustment frameworks (paraphrase), §I-C).
- Related direct methods cited: Comport et al. [8], Tykkälä et al. [9], Kerl et al. [10], Meilland and Comport [11] (RGB-D/stereo direct alignment, §I-B); DTAM [15]; Engel et al. [23].
- Enables: other work cited by the paper itself: REMODE [29] (dense mapping with the same depth filter, §V), and the camera-IMU fusion of [33] (§VII-A). No other downstream claims are made by this paper.
- Refutes / supersedes: none stated.

# Atlas update plan

Role: **new page candidate** (no existing page has this paper as primary or reference; checked `content/**` for "svo" / "forster" / "semi-direct": no hits). Supplementary updates to existing pages below.

## NEW: svo-semi-direct-visual-odometry
Type: algorithm
Category: ? (pose / visual odometry; no matching category is registered in the schema read for this note; the orchestrator should choose, e.g. the domain used by `orb`)
Primary source: this paper
Criterion check: a clear novel method (semi-direct three-step motion estimation plus a Gaussian+uniform depth filter) with several technical contributions not described on any existing page. Concept-page route not applicable.
Bullets:
- Goal: sparse, feature-based-in-the-end monocular VO from photometric pose initialisation; inputs/outputs as in Setting.
- Algorithm: the three motion-estimation steps with eqs. 7-9, 12, 13, 14 and the mapping thread; patch sizes $4\times4$ and $8\times8$; 5-level pyramid stopped at the third level; keyframe rule 12 % of average scene depth; 30x30 cell grid with FAST+Shi-Tomasi seeding. A fixed number of keyframes is kept; on inserting a keyframe, the keyframe farthest from the current camera position is removed (§VI). A cell is seeded only if it has no 2D-to-3D correspondence yet; the same grid is used to reproject the map before feature alignment (§VI).
- Depth filter: mixture model equation above; the page must not claim a Beta posterior (not in this paper; refer to Vogiatzis and Hernandez).
- Remarks: complexity numbers from Table I, II and Figs. 13-14 with platform attached; scale drift; the stated PTAM comparison conditions (modified PTAM of [2], dataset 84 m).
- Relations (proposals only, not confirmed): see the Stated relations table; the lucas-kanade side requires an edit to that page's frontmatter, which belongs to a later `algo-page` run.
- References: this paper; Baker and Matthews (IJCV, printed as 2002); Vogiatzis and Hernandez 2011.

## UPDATE: lucas-kanade
Section: Remarks (or Affine and photometric generalisations)
- SVO uses the inverse compositional Lucas-Kanade formulation [27] (Baker and Matthews) in two places: eq. 8 for the 6-DoF pose update from $4\times4$ patches (Jacobian $16\times6$, precomputed) and eq. 13 for 2-D feature refinement with an affine-warped $8\times8$ reference patch (§IV-A, §IV-B). The current page describes the forward-additive translation form; no inverse-compositional material is there (grep of the page: no "inverse composit").
- Pose-parametrised variant: the warp is an $SE(3)$ transform of back-projected 3D points rather than an image-plane translation or affine map (eq. 8).
- Candidate relation as above (feeds_into to the new SVO page, medium, with caution).

## UPDATE: fast-corner-detector
Section: Remarks
- One-line mention: SVO seeds depth filters at the FAST corner with highest Shi-Tomasi score in each 30x30 cell, extracting FAST at every pyramid level (§VI). Cite [30] as Rosten, Porter, Drummond 2010 (a different paper than the page's primary). No relation edge (data-flow).

## UPDATE: bundle-adjustment
Section: Where it appears
- SVO's third step is motion-only BA (eq. 14, "well known problem of motion-only BA [17]"), then structure-only BA, then optional local BA over close keyframes; local BA is omitted in the fast setting and costs 14 ms per keyframe in the accurate setting (§IV-C, §VII-B, Table I).

## UPDATE: pose-estimation
Section: Where it appears / Nonlinear refinement
- Photometric (direct) pose initialisation: eq. 7 minimises patch photometric error instead of reprojection error, then eq. 14 refines on reprojection error.

## UPDATE: epipolar-geometry / homography
Section: Where it appears
- Depth-filter measurement search along the epipolar line of the reference ray (Fig. 5, §V); bootstrap by homography under a locally planar scene (§VI).

## UPDATE: shi-tomasi-corner-detector (optional)
- Shi-Tomasi score used as the within-cell ranking criterion for FAST corners (§VI).

# Provenance

All locators refer to the ICRA 2014 author copy (8 pages, two-column), read from the rendered PDF pages 3-7 (equations, Fig. 5, Fig. 6, Tables I-II, Figs. 7-17) and the `.txt` cache for prose.

- Abstract, §I (taxonomy, related work, contributions C1-C6): `.txt` lines 5-131.
- §II system overview and Fig. 1: lines 96-131.
- §III notation, eqs. 1-3: PDF p.3.
- §IV-A eqs. 4-12, patch size 4x4, Jacobian 16x6: PDF p.3-4.
- §IV-B eq. 13 and 8x8 affine patch: PDF p.4.
- §IV-C eq. 14, 0.3 pixels: PDF p.4; §IV-D discussion: PDF p.4-5.
- §V mixture model, search range of twice the standard deviation, inverse depth: PDF p.5 (equation as printed: $\rho_i\mathcal N(\tilde d_i^k|d_i,\tau_i^2)+(1-\rho_i)\mathcal U(\tilde d_i^k|d_i^{\min},d_i^{\max})$).
- §VI implementation: five pyramid levels, third-level stop, keyframe 12 %, 30x30 cells, FAST + Shi-Tomasi: PDF p.5.
- §VII: Table I, Table II, Figs. 7-17, footnotes 1-3: PDF p.6-7.
- Reference list [1]-[33]: `.txt` lines 546-631; reference-number lookups above were taken from it (e.g. [27] Baker and Matthews, IJCV 2002 vol. 56 no. 3 pp. 221-255 as printed in the list; [30] Rosten, Porter, Drummond, TPAMI vol. 32, 2010; [28] Vogiatzis and Hernandez, IVC 2011).

Cache notes: the `.txt` is a two-column interleave (prose lines contain fragments of the other column) and hyphenates across lines; equations are garbled in it and were read from the PDF. The PDF is complete (8 pages). The cache is the author copy and has no `.html`.

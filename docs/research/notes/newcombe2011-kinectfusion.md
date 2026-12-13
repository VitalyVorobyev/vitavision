---
paper_id: newcombe2011-kinectfusion
title: "KinectFusion: Real-Time Dense Surface Mapping and Tracking"
authors: ["R. A. Newcombe", "S. Izadi", "O. Hilliges", "D. Molyneaux", "D. Kim", "A. J. Davison", "P. Kohli", "J. Shotton", "S. Hodges", "A. Fitzgibbon"]
year: 2011
url: https://www.doc.ic.ac.uk/~ajd/Publications/newcombe_etal_ismar2011.pdf
created: 2026-12-13
relevant_atlas_pages: [icp-registration, pose-estimation, bundle-adjustment]
---

# Setting

Real-time 6-DOF tracking of a handheld depth camera and incremental dense surface reconstruction of room-sized indoor scenes, from a depth stream alone (no RGB, no features, no other infrastructure). Source: ISMAR 2011 author copy; no HTML edition exists, so the text was read from the `.txt` and every equation, figure and table checked on the rendered PDF pages 3-8 (page numbers below are PDF pages).

Inputs (§2.1, §3.1, §3.2):
- Kinect depth stream: "a 11-bit 640x480 depth map is generated at 30Hz" (§2.1); the raw depth map R_k(u) is calibrated (metric) depth per pixel; one constant calibration matrix K (§3.1). Depth maps contain "holes" (IR-non-reflective materials, thin structures, glancing incidence) and motion blur gives missing data (§2.1).
- Small inter-frame motion is assumed: "by maintaining a high tracking frame-rate, we can assume small motion from one frame to the next" (§3.5).
- Working volume with conservative sensor range "≈ [0.4, 8] meters for the Kinect" (§3.4); the Conclusions say the system "works well for mapping medium sized room with volumes of ≤ 7m^3" (§6, as printed).

Outputs: camera pose T_{g,k} in SE3 per frame (Eq. 1), a global truncated signed distance function S_k(p) = [F_k(p), W_k(p)] (Eq. 5) whose zero level set is the surface, and per-frame predicted vertex/normal maps (raycast, §3.4). GPU (GPGPU) implementation; tracking and mapping at the 30 Hz sensor rate in "constant time" for a fixed voxel resolution (§1, §4.2).

# Core idea

The system has four components (§3, Fig. 3): (1) surface measurement: bilateral-filter the raw depth, back-project to a vertex map, compute a normal map by cross product of neighbouring vertex differences, build an L = 3 pyramid; (2) pose estimation: multi-scale ICP of the live measurement against a surface prediction raycast from the global model, using projective data association and the point-to-plane metric; (3) surface reconstruction update: fuse the raw (unfiltered) depth into a volumetric TSDF with a per-voxel weighted running average; (4) surface prediction: raycast the TSDF zero crossing into the camera at the current pose estimate. Tracking against the fused model rather than the previous frame "close[s] the loop between mapping and localisation" (§3, "Surface prediction").

**Surface measurement (§3.2).** Bilateral filter of the raw depth (Eq. 2):
D_k(u) = (1/W_p) Σ_{q∈U} N_{σs}(||u − q||_2) N_{σr}(||R_k(u) − R_k(q)||_2) R_k(q), with N_σ(t) = exp(−t² σ^{−2}) and W_p a normalising constant. Vertex map V_k(u) = D_k(u) K^{−1} u̇ (Eq. 3). Normal map (Eq. 4): N_k(u) = ν[(V_k(u+1,v) − V_k(u,v)) × (V_k(u,v+1) − V_k(u,v))], ν[x] = x/||x||_2. A validity mask M_k(u) is 1 where the depth measurement gives a valid vertex, 0 where depth is missing. Pyramid: L = 3 levels; bottom level = bilateral-filtered depth; D^{l+1} is "computed from D^l by block averaging followed by sub-sampling to half the resolution", with values used in the average "only if they are within 3σ_r of the central pixel"; vertex and normal pyramids from Eqs. 3-4 per level. Global-frame vertex V^g_k(u) = T_{g,k} V̇_k(u), normal N^g_k(u) = R_{g,k} N_k(u). The paper states the bilateral filtering "greatly increases the quality of the normal maps produced, improving the data association required in tracking" and shows (Fig. 7) fewer compatibility outliers with it.

**TSDF fusion (§3.3).** A projective TSDF per frame (Eqs. 6-9):
- F_{Rk}(p) = Ψ(λ^{−1} ||(t_{g,k} − p)||_2 − R_k(x)) (Eq. 6), λ = ||K^{−1} ẋ||_2 (Eq. 7), x = ⌊π(K T_{g,k}^{−1} p)⌋ (Eq. 8; nearest-neighbour lookup, no depth interpolation "to prevent smearing of measurements at depth discontinuities"), Ψ(η) = min(1, η/µ) sgn(η) if η ≥ −µ, null otherwise (Eq. 9).
- Weight W_{Rk}(p) "proportional to cos(θ)/R_k(x)", θ the angle between the pixel ray and the surface normal measurement; "simply letting W_{Rk}(p) = 1 ... provides good results".
- Incremental L2 optimum: the fused value minimises Σ_k ||W_{Rk} F_{Rk} − F||_2 (Eq. 10) and is obtained as a weighted running average, point-wise where F_{Rk}(p) ≠ null (Eqs. 11-12): F_k = (W_{k−1} F_{k−1} + W_{Rk} F_{Rk}) / (W_{k−1} + W_{Rk}), W_k = W_{k−1} + W_{Rk}. Weight truncation W_k ← min(W_{k−1} + W_{Rk}, W_η) (Eq. 13) gives "a moving average surface reconstruction ... enabling reconstruction in scenes with dynamic object motion".
- The raw depth, not the bilateral-filtered depth, is fused: "The early filtering removes desired high frequency structure and noise alike which would reduce the ability to reconstruct finer scale structures."
- Storage: 16 bits per component of S(p); "experimentally we have verified that as few as 6 bits are required for the SDF value". Update speed "over 65 gigavoxels/second (≈ 2ms per full volume update for a 512³ voxel reconstruction)".
- The projective TSDF is "only correct exactly at the surface ... or if there is only a single point measurement in isolation"; the cos(θ) correction of Frisken-Perry [11] is not applied: "approximation within the truncation region for 100s or more fused TSDFs from multiple viewpoints ... converges towards an SDF with a pseudo-Euclidean metric that does not hinder mapping and tracking performance". The truncation is "scaled to ensure that a surface measurement ... is represented by at least one non truncated voxel value" either side, and "the support is increased linearly with distance from the sensor center".

**Raycast (§3.4).** Per-pixel ray T_{g,k} K^{−1} u̇ marched from the minimum depth until a +ve to −ve zero crossing; stops on a −ve to +ve back-face crossing or on exiting the volume (non-surface pixel). Normal from the numerical gradient of the TSDF (Eq. 14): R_{g,k} N̂_k = N̂^g_k(u) = ν[∇F(p)], ∇F = [∂F/∂x, ∂F/∂y, ∂F/∂z]^T, scaled per dimension for voxel anisotropy. Ray skipping: step "< µ" while F(p) holds +ve truncated values; Fig. 6 reports ≈6× fewer steps (70 vs 480 maximum iterations in the colour scale; black 10 vs 60). Sub-voxel intersection by linear interpolation of the two trilinearly interpolated values either side of the crossing (Eq. 15): t* = t − Δt F⁺_t / (F⁺_{t+Δt} − F⁺_t). A min/max macro-block acceleration structure is rejected because of the continual TSDF update.

**Pose estimation (§3.5)** — the part that touches the Atlas ICP page; see "ICP details" below.

**ICP details (§3.5).** Live measurement (V_k, N_k) is aligned to the model prediction of the previous frame (V̂_{k−1}, N̂_{k−1}) (predicted with the previous pose T_{g,k−1}). Frame-to-frame tracking "is obtained simply by setting (V̂_{k−1}, N̂_{k−1}) ← (V_{k−1}, N_{k−1})" (used only as the experimental baseline).
- Energy (Eq. 16): E(T_{g,k}) = Σ_{u∈U, Ω_k(u)≠null} || (T_{g,k} V̇_k(u) − V̂^g_{k−1}(û))^T N̂^g_{k−1}(û) ||_2, "under the L2 norm" (as printed the norm is written as ||·||_2 of a scalar residual; the linearised solve of Eq. 22 squares it).
- Projective data association: û = π(K T̃_{k−1,k} V̇_k(u)) with T̃_{k−1,k} = T_{g,k−1}^{−1} T̃^z_{g,k}; the correspondence Ω(u) ≠ null iff (Eq. 17) M_k(u) = 1, and ||T̃^z_{g,k} V̇_k(u) − V̂^g_{k−1}(û)||_2 ≤ ε_d, and ⟨R̃^z_{g,k} N_k(u), N̂^g_{k−1}(û)⟩ ≤ ε_θ (inequality direction as printed; the prose calls it a threshold on the "difference in normal values" (§3.5), so an angle bound is intended). T̃^{z=0}_{g,k} is "initialised with the previous frame pose T_{g,k}" (as printed; the previous pose T_{g,k−1} is presumably meant — note's inference). The numerical values of ε_d and ε_θ are not given in the paper (only "threshold parameters of our system").
- Linearisation (Eqs. 18-21): small-angle incremental transform T̃^z_inc = [R̃^z | t̃^z] = [[1, α, −γ, t_x], [−α, 1, β, t_y], [γ, −β, 1, t_z]] (Eq. 18), update T̃^z_{g,k} = T̃^z_inc T̃^{z−1}_{g,k}, parameter vector x = (β, γ, α, t_x, t_y, t_z)^T ∈ R^6 (Eq. 19), incremental point transfer T̃^z_{g,k} V̇_k(u) = R̃^z Ṽ^g_k(u) + t̃^z = G(u) x + Ṽ^g_k(u) (Eq. 20), G(u) = [[Ṽ^g_k(u)]_× | I_{3×3}] (Eq. 21), where Ṽ^g_k(u) = T̃^{z−1}_{g,k} V̇_k(u).
- Solve: min_{x∈R^6} Σ ||E||_2^2 (Eq. 22), E = N̂^g_{k−1}(û)^T (G(u) x + Ṽ^g_k(u) − V̂^g_{k−1}(û)) (Eq. 23); normal equations Σ A^T A x = Σ A^T b (Eq. 24) with A^T = G^T(u) N̂^g_{k−1}(û) (Eq. 25), b = N̂^g_{k−1}(û)^T (V̂^g_{k−1}(û) − Ṽ^g_k(u)) (Eq. 26). One 6×6 symmetric system; each summand computed in parallel on the GPU, summed by parallel tree reduction (Harris et al. [13]), upper-triangular part only; x "efficiently computed using a Cholesky decomposition on the host (CPU)", "coerced back into an SE3 transform" and composed onto the previous estimate.
- Coarse-to-fine: "using the bottom 3 levels of a vertex and normal map pyramid. We iterate for a maximum of z_max = [4, 5, 10] iterations in levels [3, 2, 1] respectively, starting with the coarsest level 3"; final pose T_{g,k} ← T̃^{z_max}_{g,k}.
- Stability/validity check: a check on the null space of the normal system ("to ensure it is adequately constrained") and a threshold on the magnitude of the incremental parameters x ("to ensure the small angle assumption was not drastically broken"); failing either puts the system in re-localisation mode. Relocalisation is interactive: the last known pose provides the prediction and the user aligns the live frame with what is displayed.

# Claimed contributions

No enumerated contribution list; the paper's own statements of novelty (§1, §6):

- C1: first system for real-time dense volumetric reconstruction of room-scale scenes with a handheld Kinect: "what we believe is the first system which permits real-time, dense volumetric reconstruction of complex room-sized scenes using a handheld Kinect depth sensor" (§1).
- C2: tracking always against the fully fused model: "A key novelty is that tracking, performed at 30Hz frame-rate, is always relative to the fully up-to-date fused dense model, and we demonstrate the advantages this offers" (§1; Fig. 8, Fig. 11).
- C3: uses all depth data rather than a feature subset: "continuously tracks the 6 degrees-of-freedom (6DOF) pose of the sensor using all of the live data available from the Kinect sensor rather than an abstracted feature subset" (§1).
- C4: depth-only operation, robust to lighting: "By using only depth data, our system can work in complete darkness" (§1).
- C5: fully parallel GPU design with constant-time tracking and mapping for a fixed volume resolution (§1, §4.2, §6 point (3)); the Conclusions list the "key concepts" as (1) always up-to-date TSDF surface representation, (2) accurate and robust camera tracking, (3) fully parallel algorithms (§6).
- C6: the weighted-running-average projective TSDF with truncation, a moving-average variant via W_η, and a space-skipping raycast with sub-voxel interpolation (§3.3-3.4; contributions of detail, not labelled as novel by the paper).

# Assumptions

1. Small inter-frame motion (hard; linearisation of the point-plane metric and projective association both rely on it): "As inter-frame sensor motion increases the assumptions made in both linearisation of the point-plane error metric and the projective data association can be broken" (§3.5).
2. Scene geometry constrains all 6 DOF (hard in the degenerate case; silent unless the null-space check catches it): "if the currently observable surface geometry does not provide point-plane pairs that constrain the full 6DOF of the linear system then an arbitrary solution within the remaining free DOFs can be obtained" (§3.5).
3. Depth data is a dense regular image grid so projective association is available (§2.3, §3.5).
4. The model prediction is treated as exact: tracking "estimating the pose of the sensor on the assumption that the current scene model is perfectly accurate" is how the paper describes the PTAM-style split (§2.2); this system tracks against the fused prediction with fixed K (§3.1).
5. Static scene by default (soft): the moving-average weight truncation (Eq. 13) permits some dynamic content; Fig. 7 shows a person stepping into the scene producing compatibility outliers (§3.5, §5).
6. Metric noise handling relies on truncation: true surface within ±µ of the measured depth (§3.3). Value of µ not stated in the text read.
7. Fixed-size volume; the paper states ≤ 7 m³ works well (§6).

# Failure regime

- "The main failure case in standard indoor scenes is when the sensor is faced by a large planar scene which fills most of its field of view. A planar scene leaves three of the sensor's 6DOF motion unconstrained in the linear systems null space, resulting in tracking drifting or failure" (§4.3).
- Fast motion breaks the small-motion assumptions and causes tracking failure; mitigation is the stability/validity check and interactive relocalisation (§3.5). The paper claims agile motion is nevertheless tracked ("our video demonstrates ... agile motion tracking successfully through even rapid motion", §4.3) — evidence is the video, not the paper's figures.
- Depth holes, thin structures, glancing angles and motion blur give invalid pixels (§2.1).
- Drift on large trajectories and loop closure: "very large exploratory sequences would lead to reconstructions with inevitable drift which would be apparent in the form of misalignments upon trajectory loop closures" (§6). No global optimisation; loop-closure behaviour on the turntable is "interesting convergence ... without an explicit global optimisation" (§4.1); small loop-closure artefacts remain (diagonal slash across the books, Fig. 8 caption).
- Frame-to-frame ICP drifts rapidly (Fig. 8a); with every 8th frame drift is "drastically reduced" but frame-to-model gives "drift-free operation without explicit global optimisation" (Fig. 11).
- Memory: dense volume "would require too much memory" for building-scale scenes (§6); sparsity/octrees named as future work.
- Relocalisation for large models is an open problem (§6).
- Evidence for the drift claims is qualitative only: the paper reports no numerical trajectory or reconstruction error; the loop-closure experiments (Figs. 8, 10, 11) use a fixed Kinect observing a tabletop on a turntable, treated as equivalent to a circular camera path (§4.1).

# Numerical sensitivity

- Pose update is a small-angle linearisation (Eq. 18) solved by Cholesky on a 6×6 normal matrix; the null-space check guards the rank-deficient case (§3.5). Step magnitude threshold on x guards the small-angle assumption. Specific numeric thresholds are not given.
- TSDF storage precision: 16 bits per component, "as few as 6 bits" suffice for the SDF value (§3.3).
- The bilateral filter is applied for tracking (normals, association) but not for fusion (§3.3, §3.2).
- Normals from neighbour cross products (Eq. 4) are noise-sensitive; the paper's remedy is the bilateral prefilter (§3.2, Fig. 7).
- Truncation region and weight cap (µ, W_η) numeric values: not given in the text read; the paper does not tabulate any parameter values (searched the whole `.txt`; no parameter table exists).

# Applicability

- Use when (as the paper states it): room-sized indoor mapping with a handheld depth camera and GPU; AR/interaction requiring a dense, current surface (§1, §5); small-scale object scanning is supported but is not the focus (§2.5).
- Don't use when: large planar views fill the field of view (§4.3); very fast motion; building-scale environments without sub-mapping (§6).
- Compared against (the paper's own experiments): frame-to-frame ICP (Fig. 8a, Fig. 11a), frame-to-model ICP (Fig. 8b-d, Fig. 11b); keyframe/anchor-scan idea mentioned (§4.1). Memory/time scaling: Fig. 12 (64³ voxels, every 6th frame, 64× less memory); Fig. 13 (timings 64³ to 512³, in a 3 m³ volume).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| icp-registration (besl1992-icp) | "the ICP concept introduced in [3] which poses data alignment as a nonlinear optimisation problem in which correspondences between scans are approximated using the closest pairs of points" (§2.3, [3] = Besl and McKay 1992) | feeds_into (icp-registration -> a future KinectFusion page), medium | medium | The paper names ICP as the basis of its tracker ("coarse-to-fine iterative closest point (ICP) algorithm", Abstract) but substitutes the Chen-Medioni point-plane metric [5] and Blais-Levine projective association [4] for Besl-McKay's point-to-point metric and closest-point search. Edge would be authored on icp-registration targeting a new KinectFusion page, only if one is written; chronology 1992 <= 2011 satisfied. Add a `caution:` that KinectFusion uses a point-to-plane variant. |
| Chen-Medioni point-plane ICP [5] (no paper id, no page) | "the point-plane metric [5] which was shown to improve convergence rates and is the preferred algorithm when surface normal measurements are available" (§2.3) | none (no page / not registered) | - | Cannot link; mention by citation only. |
| Blais-Levine projective data association [4] (no paper id, no page) | "a drastic speed up introduced by the projective data association algorithm [4]" (§2.3) | none | - | |
| Rusinkiewicz et al. real-time 3D model acquisition [23] (no paper id, no page) | "combined a real-time frame-to-frame ICP implementation using the point-plane metric and projective data association together with a point based occupancy averaging and splat rendering"; "the possibility of using such an accumulated global reconstruction for resolving ambiguities that occur with frame-to-frame ICP. ... we are able to achieve both these goals in our system" (§2.5) | none (no page) | - | Closest precursor named by the paper; paper id not in the index as far as checked. |
| Curless-Levoy volumetric SDF [7] (no page) | "signed distance function (SDF) introduced in [7]"; running average "[7]" (§2.4, §3.3) | none | - | Source of the TSDF and weighted-average fusion. |
| klein2007-ptam | "the more accurate Parallel Tracking and Mapping (PTAM) system [17]"; "PTAM's mapping component is nothing but bundle adjustment"; "PTAM's principle of splitting tracking and mapping can be taken much further" (§1, §2.2) | none (Rule B: feature-based monocular vs dense depth are different problem classes; paper offers no peer-choice claim) | - | Positioning is lineage prose; a relation needs the PTAM note and a decision. |
| davison2007-monoslam | "the first 'monocular SLAM' system capable of producing a globally consistent maps in real-time ... was based on probabilistic filtering of a joint state" [8]; "limited to these due the high computational cost of filtering a large state vector" (§2.2) | none | - | The paper cites MonoSLAM as Davison [8] (ICCV 2003), not the 2007 TPAMI paper. |
| Henry et al. RGB-D mapping [14] (no page) | "ICP alignment between depth scans initialised by RGB feature matching ... the tracking front end was not designed to provide real-time performance needed for useful augmented reality" (§2.5) | none | - | |
| Hernandez et al. [15] (no page) | "Unlike frame-to-frame pose estimation as performed in [15], we close the loop between mapping and localisation" (§3) | none | - | Note: [15] is a multi-view stereo probabilistic visibility paper; attribution of "frame-to-frame pose estimation" to it is the paper's own wording. |

# Connections

- Builds on: [besl1992-icp] (ICP, §2.3); also cited but not in the registry as known here: Chen-Medioni 1992 point-plane [5], Blais-Levine 1995 projective association [4], Curless-Levoy 1996 volumetric TSDF [7], Rusinkiewicz et al. 2002 [23], Zhang 1994 [31], Tomasi-Manduchi 1998 bilateral filter [27], Lorensen-Cline marching cubes [18], Parker et al. 1998 [21].
- Positioned against: [klein2007-ptam], [davison2007-monoslam] (cited as Davison 2003).
- Enables: not stated in the paper beyond "an enabler for many AR and interaction scenarios" (§1) and the companion UIST 2011 paper [16] (Izadi et al., KinectFusion: real-time 3D reconstruction and interaction).
- Refutes / supersedes: none claimed.

# Atlas update plan

Role: supplementary update for `icp-registration` (the page's `sources.primary` is besl1992-icp; this paper is a modern application and variant, not a correction). New-page candidate evaluated below.

## UPDATE: icp-registration
Section: Algorithm / Remarks (and Relations, only if a KinectFusion page is authored)
Verified against the page as read on disk (content/algorithms/icp-registration.md): the page presents Besl-McKay point-to-point ICP only (closed-form quaternion step, exact closest-point operator, monotone convergence theorem, Table I experiments). It contains no mention of the point-to-plane metric, projective data association, or a small-angle linearised solve. Its Remarks do not mention depth cameras or real-time use.
- Possible Remarks bullet (citing this paper, not Besl-McKay): a widely used variant replaces the closest-point search by projective data association on depth images (project the current vertex into the model's image, test vertex-distance and normal compatibility), replaces point-to-point by the point-to-plane residual (T V − V̂)^T N̂ (Eq. 16), and replaces the closed-form motion step by a linearised 6×6 normal system under a small-angle assumption (Eqs. 18-26), run coarse-to-fine over a 3-level pyramid with z_max = [4, 5, 10] iterations at levels [3, 2, 1] (§3.5). Cite as the variant used in this paper, not as the definition of ICP.
- If added, the monotone-convergence guarantee stated on the page does NOT carry over: the page's own proof requires exact closest points and an exact least-squares step; this paper uses projective (approximate) association, a linearisation, a fixed iteration cap, and makes no convergence claim (no convergence statement appears in the paper — searched for "converge"; the other mentions are the cited convergence-rate gain of the point-plane metric [5] (§2.3), the fused projective TSDF converging to a pseudo-Euclidean SDF (§3.3) and the empirical turntable loop behaviour of the whole system (§4.1)).
- Relations: none confirmed. Proposal only, subject to user confirmation and only if a KinectFusion page is authored: { type: feeds_into, target: <kinectfusion page slug>, confidence: medium, caution: "KinectFusion tracks with a point-to-plane, projective-association ICP variant rather than Besl-McKay point-to-point." }
- References: add this paper to `sources.references` only if the bullet above is added.

## UPDATE: pose-estimation
Section: Where it appears (optional)
- The concept page covers absolute pose (PnP) and relative pose (essential matrix). KinectFusion estimates pose by dense depth alignment (no correspondences from features), so it does not fit either sub-problem; only mention if the page gains a "pose from dense/range data" paragraph. Optional, low priority; no edit needed otherwise.

## UPDATE: bundle-adjustment
Section: Where it appears (optional)
- The paper states "PTAM's mapping component is nothing but bundle adjustment" (§2.2) and that KinectFusion does no global joint optimisation (§4.1, §6). Not a correction to the page; at most a contrast sentence. No edit needed.

## NEW: kinectfusion-dense-slam (candidate, defer decision)
Type: algorithm
Category: geometry / SLAM (dense RGB-free depth SLAM)
Primary source: this paper
Criterion: "clear novel method with at least one substantive technical contribution not already described on an existing page" (paper-ingest Step 5). Met on substance: the projective TSDF with weighted running average (Eqs. 5-13), raycast surface prediction (Eqs. 14-15) and frame-to-model point-to-plane tracking (Eqs. 16-26) are not described on any existing page, and all are specified fully enough in this paper to draft Goal, Algorithm and Implementation. The page should be authored only after the page's cited sources have notes; Curless-Levoy [7], Chen-Medioni [5] and Blais-Levine [4] have no registered ids/notes yet (checked docs/research/notes and docs/papers/index.yaml for besl, chen, curless, blais, rusinkiewicz: only besl1992-icp exists). Because Wave 9 is a SLAM/VO wave, the page fits the roadmap but the decision belongs to the orchestrator.
- Goal: dense real-time depth-camera tracking and mapping with a TSDF map, in constant time per frame.
- Algorithm: surface measurement (Eqs. 2-4, L = 3 pyramid); TSDF fusion (Eqs. 5-13); raycast (Eqs. 14-15); tracking (Eqs. 16-26); coarse-to-fine [4, 5, 10]; null-space and step-size checks.
- Remarks: failure on planar views (§4.3); drift without global optimisation (§6); memory scaling (Fig. 12-13).
- Prerequisites: icp-registration (exists), pose-estimation (exists). No separate concept pages are proposed: the signed-distance-function representation would need >=3 distinct sources to qualify and only [7] and this paper are in hand.

# Provenance

Page numbers are PDF pages of the cached `newcombe2011-kinectfusion.pdf`.

- Equations 1-4: p. 4; 5-13: p. 5 (§3.1-3.3) (checked on rendered pages; Eq. 2 normaliser W_p; N_σ(t) = exp(−t² σ^{−2}) is the paper's own definition). Eq. 10 prints with an unbalanced parenthesis, "min ‖W_{Rk} F_{Rk} − F)‖_2", as in the paper.
- Equations 14-15: §3.4, p. 6. Fig. 5-6: p. 6.
- Equations 16-17: §3.5, p. 6. Eq. 18: p. 6; Eqs. 19-26: §3.5, p. 7. §3.5 first sentence of the Sensor Pose Estimation paragraph writes T_{w,k} where T_{g,k} is meant (typo in the paper).
- Equation count: 26 numbered equations (Eqs. 1-26).
- Constants: L = 3 (§3.2); 3σ_r depth-boundary cutoff (§3.2); z_max = [4, 5, 10] at levels [3, 2, 1] (§3.5); Kinect range ≈ [0.4, 8] m (§3.4); 640×480, 11-bit, 30 Hz (§2.1); >65 gigavoxels/s, ≈ 2 ms per full 512³ update (§3.3); 16 bits per component, 6 bits suffice for SDF value (§3.3); ≈6× raycast speed-up (Fig. 6 caption); default volume 256³ voxels, turntable ≈ 19 s, N = 560, M = 4, every 8th frame (Fig. 11), every 6th frame and 64³ (Fig. 12), 64³ to 512³ in 3 m³ (Fig. 13) (§4.1-4.2); volumes ≤ 7 m³ (§6, as printed); 9 million point measurements/s (§3.3). Count of numeric constants with values recorded in this note: 17. Parameters named but with no value in the paper: σ_s, σ_r, µ, W_η, ε_d, ε_θ, the stability thresholds (no parameter table; searched the full `.txt`).
- Quotes: all single-line verified against the `.txt` for: "A key novelty", "work in complete darkness", "the first system which permits", "limited drift" (abstract), "PTAM's mapping component is nothing but bundle adjustment", "ICP concept introduced", "point-plane metric [5] which was shown to improve convergence", "preferred algorithm when surface normal", "projective data association algorithm [4]", "dense iterated close point based pose estimation", "A planar scene leaves", "is when the sensor is faced by a large planar". The longer quotes above wrap across lines in the two-column `.txt`; they were read on the rendered pages. Where a quote spans columns, treat the wording as paraphrase-checked rather than grep-checked.
- Experiments: §4.1 pp. 7-9 (Fig. 8-9 p. 8, Fig. 10-12 p. 9); timings Fig. 13 §4.2 (figure only, no tables with numbers); failure modes §4.3; limitations and extensions §6.
- Cache observations: `.txt` is a two-column layout with interleaved columns and garbled equations (Eqs. 14-26 partly missing from the text); the PDF is complete (10 pages; pp. 3-8 viewed). No HTML edition.

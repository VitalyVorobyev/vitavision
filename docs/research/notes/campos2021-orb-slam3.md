---
paper_id: campos2021-orb-slam3
title: "ORB-SLAM3: An Accurate Open-Source Library for Visual, Visual-Inertial, and Multimap SLAM"
authors: ["C. Campos", "R. Elvira", "J. J. G. Rodríguez", "J. M. M. Montiel", "J. D. Tardós"]
year: 2021
url: https://arxiv.org/pdf/2007.11898
created: 2026-12-13
relevant_atlas_pages: [bundle-adjustment, pose-estimation, feature-matching, epipolar-geometry, orb, epnp, kannala-brandt-model, fischler-bolles-ransac, lucas-kanade, pinhole-camera-model, camera-distortion-models]
---

# Setting

Problem: real-time SLAM from a camera (monocular, stereo or RGB-D, pin-hole or fisheye) optionally combined with an IMU, over long sessions in which tracking may be lost and areas may be revisited later or in a different session (Abstract; §I; §III). The paper defines the goal of visual SLAM as using on-board sensors to build a map of the environment and compute in real-time the pose of the agent in that map (§I), in contrast with VO, which focuses on ego-motion, not on building a map (§I).

Inputs: image streams from one or two calibrated cameras (pin-hole or Kannala-Brandt fisheye, §IV), optionally RGB-D, and optionally IMU measurements; the camera-body extrinsic T_CB in SE(3) is "known from calibration" (§V-A, after Eq. 3). For stereo the rig is two monocular cameras with a constant relative SE(3) transform and optionally a common observed region; rectified images are not required (§IV-B). Outputs: a set of disconnected maps (the Atlas) of keyframes and map points, and the pose of each frame w.r.t. the active map; in visual-inertial mode also body velocity, gravity direction and IMU biases (§III, §V-A). "This is essentially a system paper" (§I): the contribution is the library [5] plus three algorithmic novelties (see Claimed contributions).

# Core idea

The system is built on ORB-SLAM2 [3] and ORB-SLAM-VI [4] (§III) and keeps their parallel structure: a tracking thread (minimises reprojection error of matched map features against the active map, decides keyframes; in VI mode adds inertial residuals), a local-mapping thread (adds/removes keyframes and points, local visual or visual-inertial BA, IMU initialisation/refinement), and a loop-and-map-merging thread (§III, Fig. 1). The paper classifies data association as short-term (last few seconds), mid-term (close map elements with small accumulated drift, used in BA like short-term ones, "the key of the better accuracy obtained by our system") and long-term (place recognition; loop detection, map merging, relocalization) (§I).

Three technical novelties: (1) a visual-inertial initialisation posed entirely as MAP estimation in three steps — vision-only, inertial-only, joint visual-inertial (§V-B); (2) a place-recognition method that geometrically verifies DBoW2 candidates first and then checks local consistency against three covisible keyframes already in the map, instead of waiting for three consecutive DBoW2 hits (§VI-A); (3) the Atlas, a set of disconnected maps in which tracking-loss starts a new map that is later merged on place recognition through a welding-window BA followed by an essential-graph pose-graph optimisation (§III, §VI-B/C). Camera-model abstraction (projection/unprojection/Jacobian in separate modules) lets the pipeline use pin-hole or Kannala-Brandt fisheye (§IV), with MLPnP replacing ePnP for relocalization because MLPnP "uses projective rays as input" (§IV-A).

Equations (numbered as in the paper; page 6-7 of the PDF, symbols checked on the rendered page):

- Eq. 1: state S_i = {T_i, v_i, b^g_i, b^a_i}; T_i = [R_i, p_i] in SE(3) body pose, v_i velocity in world frame, b^g, b^a gyro and accelerometer biases assumed to evolve according to a Brownian motion (§V-A).
- Eq. 2: inertial residual r_I(i,i+1) = [r_dR, r_dv, r_dp] with r_dR = Log(dR(i,i+1)^T R_i^T R_(i+1)); r_dv = R_i^T (v_(i+1) - v_i - g dt) - dv(i,i+1); r_dp = R_i^T (p_j - p_i - v_i dt - (1/2) g dt^2) - dp(i,i+1). The paper defines it by adopting the residual of [61] (§V-A). As printed, the last residual contains "p_j" where p_(i+1) is evidently meant, and dt^2 carries no subscript (note's inference; the symbol p_j is also used for 3D points elsewhere in §V-A).
- Eq. 3: reprojection error r_ij = u_ij - Pi(T_CB T_i^(-1) ⊕ x_j); Pi projection for the camera model, u_ij observation with covariance Sigma_ij, ⊕ the SE(3) action on R^3 (§V-A).
- Eq. 4: visual-inertial problem over k+1 keyframes and l points: min over {S_0..S_k}, X of [ sum_(i=1..k) ||r_I(i-1,i)||^2_(Sigma_I^-1) + sum_(j=0..l-1) sum_(i in K^j) rho_Hub(||r_ij||_(Sigma_ij^-1)) ]; K^j = keyframes observing point j. Huber kernel on reprojection only, since miss-associations do not exist for inertial residuals (§V-A). As printed the inertial covariance index is Sigma_I(i,i+1) while the residual is r_I(i-1,i) (index inconsistency in the paper, note's inference).
- Eq. 5: inertial-only state Y_k = {s, R_wg, b, v̄_(0:k)}; s in R+ visual-scale factor; R_wg in SO(3) with g = R_wg g_I, g_I = (0,0,G)^T; b = (b^a, b^g) in R^6 constant during initialisation; v̄ up-to-scale velocities (§V-B step 2).
- Eq. 6-7: p(Y_k | I_0:k) ∝ p(I_0:k | Y_k) p(Y_k); under independence Y*_k = argmax ( p(Y_k) prod_(i=1..k) p(I_(i-1,i) | s, R_wg, b, v̄_(i-1), v̄_i) ) (§V-B).
- Eq. 8: with Gaussian errors, Y*_k = argmin ( ||b||^2_(Sigma_b^-1) + sum_(i=1..k) ||r_I(i-1,i)||^2_(Sigma_I(i-1,i)^-1) ): no visual residuals (up-to-scale trajectory held constant), plus a prior residual pushing biases toward zero (§V-B).
- Eq. 9: R_wg^new = R_wg^old Exp(d_alpha_g, d_beta_g, 0) — two-angle retraction because rotation about gravity does not change gravity (§V-B).
- Eq. 10: s^new = s^old exp(d_s) — keeps scale positive (§V-B).

Procedure details for the initialisation (§V-B): step 1 runs monocular SLAM for 2 s with keyframes inserted at 4 Hz, giving k = 10 poses and hundreds of points, optimised with visual-only BA; step 2 solves Eq. 8, after which poses, velocities and points are scaled by s and rotated to align z with gravity, biases updated and preintegration repeated; step 3 is a joint visual-inertial optimisation (Fig. 2a) with common biases for all keyframes and the same bias prior. Stereo-inertial initialisation fixes s = 1 and removes it from the variables (§V-B). Place recognition (§VI-A): query DBoW2 for the three most similar keyframes excluding those covisible with K_a; local window around each K_m; RANSAC with Horn's algorithm on minimal sets of three 3D-3D map-point matches for T_am (Sim(3) in pure monocular or immature monocular-inertial maps, SE(3) otherwise); guided matching and non-linear refinement of T_am with bidirectional reprojection error and Huber; verification by three covisible keyframes (stop on three verifying or two consecutive failures); in the VI case a pitch/roll threshold check (step 6).

# Claimed contributions

- C1: "This is essentially a system paper, whose most important" contribution is the ORB-SLAM3 library itself [5], the most complete and accurate visual, visual-inertial and multi-map SLAM system to date (§I).
- C2: Monocular and stereo visual-inertial SLAM that fully relies on Maximum-a-Posteriori (MAP) estimation, even during the IMU initialization phase (§I bullet 1; Abstract "first main novelty"). The initialisation "was previously presented in [6]"; new here is integration with ORB-SLAM-VI [4], the extension to stereo-inertial and a thorough evaluation in public datasets (§I).
- C3: "Improved-recall place recognition" (§I bullet 2): candidates are geometrically checked first, then checked for local consistency with three covisible keyframes that in most occasions are already in the map (§I), instead of DBoW2's temporal consistency over three consecutive keyframes.
- C4: "ORB-SLAM Atlas, the first complete multi-map SLAM" system handling visual and visual-inertial, monocular and stereo configurations, with place recognition, relocalization, loop closure and map merging (§I bullet 3). A preliminary visual-only version was presented in [10] (§I).
- C5: "An abstract camera representation making the SLAM" code agnostic of the camera model, with pin-hole [11] and fisheye [12] implementations provided (§I bullet 4).
- C6 (accuracy claim): the system is two to ten times more accurate than previous approaches (Abstract); in all sensor configurations it is as robust as the best systems available in the literature, and significantly more accurate; stereo-inertial reaches an average 3.5 cm on EuRoC and 9 mm on TUM-VI room sequences (Abstract; Tables II, IV). These are the authors' claims; see Numerical sensitivity for the table values and caveats on the comparison.
- C7 (first-use claim): the first system able to reuse in all the algorithm stages all previous information, including co-visible keyframes widely separated in time or ... from a previous mapping session (Abstract); and in §VIII the first visual and visual-inertial system capable of effectively exploiting short-term, mid-term, long-term and multi-map data associations (paraphrase across lines).
- C8: fast IMU initialisation: 5% scale error within 2 s, converging to 1% scale error in 15 s (§II-B, §V-B).

# Assumptions

1. Hard: camera intrinsics (and for fisheye, the Kannala-Brandt parameters) and the camera-IMU extrinsic T_CB are known from calibration (§IV, §V-A after Eq. 3); the camera module must provide projection, unprojection and Jacobian (§IV).
2. Hard (VI mode): IMU noise statistics are available because preintegration covariances Sigma_I are used (§V-A, Eq. 4, Eq. 8); the bias prior covariance Sigma_b encodes prior knowledge about the range of values IMU biases may take (§V-B).
3. Hard (monocular): initial map is up to scale; metric scale is recovered only from IMU (or stereo/RGB-D) (§V-B).
4. Soft: biases are assumed constant during the initialisation window (§V-B step 2) and Brownian-motion-evolving afterwards (§V-A).
5. Soft: the scene provides enough texture for ORB features; the paper lists low-texture environments as the main failure case (§VIII).
6. Soft: for stereo, an optional common field of view; features seen in only one camera are used as monocular observations (§IV-B).
7. Assumed by the Atlas design: the visual vocabulary/DBoW2 database is shared across maps and place recognition needs no initial pose guess (§III, §VI).

# Failure regime

- Low-texture environments: "The main failure case of ORB-SLAM3 is low-texture" environments; direct methods are said to be more robust there but limited to short-term and mid-term association; descriptor matching "seems to be less robust for tracking than Lucas-Kanade" (§VIII).
- Slow motion / no roll-pitch rotation (e.g. a car on flat ground): IMU parameters are hard to initialise; in slow-motion cases initialization may fail to converge to accurate solutions in just 15 seconds, motivating the scale-refinement step (§V-B, §VIII).
- Far scenery (outdoors): scarcity of close features lets scale and accelerometer bias drift, giving errors of 10 to 70 m in some long outdoor TUM-VI sequences; outdoors1 shows about 60 m drift single-session (§VII-B, §VII-C). Distant sky points in fisheye images introduced drift; the authors discard points beyond 20 m on outdoor sequences only (§VII-B).
- Pure rotations during exploration prevent depth estimation in monocular-inertial (§VIII).
- Tracking loss: VI system is "visually lost" with fewer than 15 tracked map points; short-term lost uses IMU prediction and a wide search window for up to 5 s, then a new map is started; a map is discarded if the system is lost within 15 s after IMU initialisation (§V-D).
- TUM-VI slides sequences (dark tube, almost no features): pure visual would be lost; ORB-SLAM3 processes them, but VINS-Mono and BASALT (Lucas-Kanade tracking) sometimes beat it (§VII-B, Table III).
- Stereo-inertial lower accuracy than mono-inertial on two Machine Hall sequences; the authors hypothesize that greater depth scene for MH sequences may lead to less accurate stereo triangulation (§VII-A; hypothesis stated as such) (Table II ATE shows stereo-inertial worse only on MH05, 0.082 vs 0.057; quote the text's two sequences with care.)
- Full BA after loop closure is skipped in the visual-inertial case when the number of keyframes exceeds a threshold, to avoid huge computational cost (§VI-D).

# Numerical sensitivity

- Residual weighting: all residuals use Mahalanobis norms with covariances (Sigma_ij for reprojection, Sigma_I for preintegration, Sigma_b for biases); Huber robust kernel only on reprojection terms (Eq. 4, §V-A).
- Parameterisations: scale updated multiplicatively, s^new = s^old exp(d_s) (Eq. 10); gravity rotation updated with two angles (Eq. 9) (§V-B).
- Preintegration is repeated after bias update aiming to reduce future linearization errors (§V-B).
- Observability: scale/bias estimation is better when tracked points are within about 5 m (room, corridor sequences) and degrades with distant points (§VII-B).
- Tracking solves a simplified problem optimising only the last two frames with map points fixed; mapping optimises a sliding window of keyframes plus observations from covisible keyframes held fixed (§V-C).
- Metric: RMS ATE after Sim(3) alignment (monocular) or SE(3) (others); scale error |1-s|; ORB-SLAM3 values are the median over 10 runs (Table II), 3 runs (Tables III, IV) and 5 runs (Table V); CPU only, Intel Core i7-7700 3.6 GHz, 32 GB (§VII).

Key reported numbers (EuRoC, Table II, "Avg" column; * marks systems that did not complete all sequences and averages only successful ones, footnote 1; averages are therefore not like-for-like):

| Config | System | Avg ATE (m) |
|---|---|---|
| Monocular | ORB-SLAM3 | 0.041* (V203 not solved) |
| Monocular | ORB-SLAM [4] | 0.047*; DSO 0.601; SVO 0.294*; DSM 0.126 |
| Stereo | ORB-SLAM3 | 0.084 (all 11 sequences; V203 = 0.521) |
| Stereo | ORB-SLAM2 [3] | 0.044* (V203 missing); VINS-Fusion 0.424*; SVO 0.159 |
| Mono-inertial | ORB-SLAM3 | 0.043 (scale error 0.9 %) |
| Mono-inertial | VINS-Mono 0.110; VI-DSO 0.089 (0.7 %); ORB-SLAM-VI 0.075*; OKVIS 0.231; ROVIO 0.224; MSCKF 0.414 | |
| Stereo-inertial | ORB-SLAM3 | 0.035 (scale error 0.6 %) |
| Stereo-inertial | BASALT 0.051*; Kimera 0.119; VINS-Fusion 0.138 | |

Observation (note's inference): the stereo ORB-SLAM3 average (0.084) is worse than ORB-SLAM2's (0.044*) in the table, but the ORB-SLAM2 average excludes the unsolved V203 sequence while ORB-SLAM3's includes it; on the ten sequences both solve, per-sequence results are mixed (ORB-SLAM2 lower on MH02, V102, V103, V201; tie on V101; ORB-SLAM3 lower on the other five) and the ten-sequence mean is 0.040 (ORB-SLAM3) vs 0.044 (ORB-SLAM2), consistent with the text that ORB-SLAM3 is more precise than ORB-SLAM2 in stereo (§VII-A).

Footnotes to Table II that qualify comparisons: results of other systems are "reported by the authors of each system" except where noted; some errors use raw GT, some keyframe trajectory instead of full trajectory (footnotes 2, 3); VINS-Mono and stereo-inertial VINS-Fusion values (footnote 4; MSCKF, OKVIS and ROVIO values are taken from [78], footnote 5) were "obtained by ourselves, running the code with its default configuration".

TUM-VI (Table III, median of 3): room sequences ORB-SLAM3 stereo-inertial 0.01 m for most (vs BASALT 0.02-0.13, OKVIS 0.03-0.11, ROVIO 0.05-0.33); Table IV room averages: Mono 0.039, Stereo 0.068, Mono-Inertial 0.011, Stereo-Inertial 0.009 m. The paper notes the monocular advantage over stereo is only apparent: monocular is up-to-scale and aligned with 7 DoF, stereo with 6 DoF. Magistrale (up to about 900 m): errors around 1 m except one near 5 m; outdoors: 10 to 70 m, ORB-SLAM3 best of the compared systems in outdoor sequences (§VII-B). Other systems' Table III values are from [82]; in Table III, * means one of the three ORB-SLAM3 runs failed. Table V values for CCM-SLAM and VINS-Mono are those reported by their authors.

Multi-session EuRoC (Table V, median of 5): ORB-SLAM3 Mono 0.030 / 0.058 / 0.058 / 0.284 m (MH01-03 / MH01-05 / V101-103 / V201-203); CCM-SLAM mono MH01-03 0.077; ORB-SLAM3 mono-inertial MH01-05 0.065 vs VINS-Mono 0.210; ORB-SLAM3 stereo-inertial 0.041 / 0.047 / 0.031 / 0.046. Text: ORB-SLAM3 "more than doubles" competing methods; 2.6x better than VINS-Mono single-session and 3.2x multi-session (§VII-C). (The multi-session monocular V201-203 row, 0.284, is the worst entry and the stereo-inertial figure on MH01-03, 0.041, is higher than the mono-inertial 0.037; both visible in Table V.)

Timing (EuRoC V202, Table VI, 752x480, 20 Hz camera, mean ± std in ms): tracking total ORB-SLAM2 stereo 37.87±7.49; ORB-SLAM3 mono 21.52±6.45, stereo 31.48±5.80, mono-inertial 23.22±14.98, stereo-inertial 33.05±9.29; mapping total 173.81±139.07 (ORB-SLAM2), 266.61±207.80, 158.84±147.84, 191.50±80.54, 196.61±54.52 (ORB-SLAM3 in the same column order); IMU integration 0.18±0.11 (mono-inertial) and 0.22±0.20 (stereo-inertial). The paper claims real time at 30-40 frames and 3-6 keyframes per second (§VII-D). Table VII (multi-session run on EuRoC V201, V202, V203): place recognition total 3.92±3.28 ms (mono), 5.26±4.39 (stereo), 3.45±2.81 (mono-inertial), 5.89±4.29 (stereo-inertial); the text says the novel place recognition "only takes 10 ms per keyframe" (§VII-D; the table totals are lower than that figure). Merge totals 221.90 / 120.63 / 287.33 / 187.82 ms; loop closing totals (without full BA) 570.39 / 118.62 / - / 124.77 ms; full BA 4010 ms (mono), 1118 ms (stereo), 1367 ms (stereo-inertial). The authors do not compare running time against other systems (§VII-D).

# Applicability

- Use when: a robust, metrically-accurate, reusable map is needed from stereo-inertial or monocular-inertial hardware (the authors: there is no question, stereo-inertial SLAM provides the most robust and accurate solution, §VIII); when sessions must be merged; when fisheye or non-rectified stereo cameras are used (§IV).
- Use monocular-inertial instead of stereo-inertial when stereo is undesirable for bulk, cost or processing, accepting that pure rotations prevent depth estimation (§VIII).
- Use stereo (not inertial) for applications with slow motion or without roll and pitch rotations, such as a car on flat ground (§VIII).
- Don't use when: the environment is low-texture (§VIII) or has mostly distant points (outdoor drift, §VII-B).
- Compared against (in the paper): ORB-SLAM2, ORB-SLAM-VI, DSO, SVO, DSM, VINS-Mono, VINS-Fusion, VI-DSO, OKVIS, ROVIO, MSCKF, BASALT, Kimera, CCM-SLAM (§II, Tables I-III, V).

# Stated relations

Targets: the paper has no Atlas page yet (a NEW page is proposed below), so the table lists the counterpart of each statement. Targets named by paper id are registered in `docs/papers/index.yaml`; the rest are slugs that exist on disk. Rows are evidence for edges on the future orb-slam3 page or on the counterpart's page; proposals only. Rule A/B/C refer to CLAUDE.md.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| murartal2017-orb-slam2 | ORB-SLAM3 is built on ORB-SLAM2 [3] and ORB-SLAM-VI [4] (§III); the system components are parallel to those of ORB-SLAM2 with some significant novelties (§III) | generalized_by (on the ORB-SLAM2 side, target orb-slam3) | medium | Rule A weak form: ORB-SLAM3 covers all ORB-SLAM2 sensor configurations plus VI, multi-map, fisheye (§I, §III, Table II); not declared obsolete, so caution e.g. "Same pipeline extended; ORB-SLAM2 remains the simpler visual-only system". Sibling note murartal2017-orb-slam2 is being written; confirm there. |
| murartal2015-orb-slam | "In this work we build on ORB-SLAM [2], [3]" (§I; the text on one line reads "In this work we build on ORB-SLAM [2], [3] and ORB-" with the rest on the next line) | extended_by (via ORB-SLAM2 chain) | medium | Cited as [2], [3] jointly with ORB-SLAM2; edge to the original ORB-SLAM page is best left to the chain through ORB-SLAM2 (note's inference). |
| ORB-SLAM-VI [4] (no paper id registered in docs/papers/index.yaml; named in prose) | "In this work we build on ORB-SLAM-VI and extend it to" stereo-inertial SLAM (§II-B); its initialization was too slow, failing in some challenging scenarios (§V) | none (no registered target) | n/a | Paper [4] is not in the index; if ever registered, extended_by with the same logic as ORB-SLAM2. |
| orb | ORB descriptors provide short-term and mid-term data association in ORB-SLAM and are what ORB-SLAM3 matches (§II-A; paraphrase across lines) | feeds_into (orb to orb-slam3) | medium | ORB features are an incorporated named component of the ORB-SLAM family; the paper does not cite the ORB paper (Rublee et al.) in the sections read, so the intellectual-lineage claim is the family's, not stated in this paper (note's inference). Chronology ok (2011 to 2021). Author on the orb page side or omit; user to decide. |
| epnp | ORB-SLAM solves the relocalization problem by setting a Perspective-n-Points solver based on the ePnP algorithm [73]; we have adopted Maximum Likelihood Perspective-n-Point algorithm MLPnP (§IV-A) | none (replaced component) | high | ORB-SLAM3 replaces ePnP with MLPnP because ePnP assumes a calibrated pin-hole camera; no edge between pages; mention in the epnp Remarks/UPDATE only if desired. |
| kannala-brandt-model | "apart from the pin-hole model, we provide the Kannala-Brandt" fisheye model (§IV) | none (prerequisite only) | n/a | Used as a camera-model module, not "building on its idea"; may be better expressed as a Remarks mention. Chronology ok (2006). |
| davison2007-monoslam | "Monocular SLAM was first solved in MonoSLAM" using an EKF and Shi-Tomasi points (§II-A) | none (history) | n/a | Historical background; no relation stated. Rule A would not apply (no supersession claim). |
| klein2007-ptam | "The most representative system was PTAM [16]" (§II-A); "Keyframe-based techniques are more accurate than filtering for" the same cost (§II-A, reference [55]) | none | n/a | Background; ORB-SLAM3 does not claim to extend PTAM directly. |
| engel2014-lsd-slam | LSD-SLAM [20] map estimation was reduced to pose-graph (PG) optimization, achieving lower accuracy than PTAM and ORB-SLAM (§II-A; paraphrase across lines) | none | n/a | Positioned as a less accurate direct method; Table I rates it "Good" accuracy and "Fair" robustness. Do not use compared_with from this one-line claim (promotional framing). |
| forster2014-svo | SVO "is extremely efficient but, being a" pure VO method it only performs short-term data association, which limits its accuracy (§II-A) | none | n/a | Positioning claim only. |
| engel2018-dso | DSO is able to compute accurate camera poses in situations where point detectors perform poorly (§II-A); In all cases, the lack of integration of short, mid, and long-term data association results in lower accuracy than our proposal (§II-A, across lines) | none | n/a | Cross-paradigm (direct vs feature); the paper itself concludes accuracy depends on data-association coverage rather than direct vs feature (§VIII). |
| qin2018-vins-mono | "VINS-Mono [7] is a very accurate and robust monocular-" inertial odometry system with loop closing; Feature tracking is performed with Lucas-Kanade tracker, being slightly more robust than descriptor matching (§II-B); ORB-SLAM3 2.6x more accurate single-session and 3.2x multi-session (§VII-C) | compared_with | medium | Peer practitioner choice (same problem, monocular-inertial with loop closing). Tiebreaker for the hosting page: older paper hosts, so the comparison belongs on the VINS-Mono side (2018 < 2021). Requires both notes (qin2018 note is being written). |
| mourikis2007-msckf | Research in tightly coupled approaches can be traced back to MSCKF [33] where EKF quadratic cost is avoided by feature marginalization (§II-B) | none | n/a | Lineage statement about the field; not about ORB-SLAM3's method. |
| teed2021-droid-slam | not cited in the text read (concurrent work) | none | n/a | No stated relation. |

# Connections

- Builds on: [murartal2015-orb-slam, murartal2017-orb-slam2] (stated, §I, §III); ORB-SLAM-VI [4] and the initialisation paper [6] (no ids registered); preintegration theory [60] and manifold formulation [61]; DBoW2 [9], [75]; Kannala-Brandt [12] (kannala2006-generic is registered); MLPnP [74]; Horn's algorithm [77]; keyframe-BA formulation of OKVIS [39] (visual-inertial SLAM can be posed as a keyframe-based minimization problem [39], §V-A).
- Positioned in the qualitative Table I: [davison2007-monoslam, klein2007-ptam, mourikis2007-msckf, engel2014-lsd-slam, forster2014-svo, engel2018-dso, qin2018-vins-mono (as VINS-Fusion [7], [44])]; experimentally compared: Tables II, III, V use DSO, SVO, DSM, ORB-SLAM/2/VI, VINS-Mono/Fusion, VI-DSO, OKVIS, ROVIO, MSCKF, BASALT, Kimera, CCM-SLAM.
- Enables: the paper itself states no downstream papers.
- Refutes / supersedes: the paper does not claim to supersede ORB-SLAM2; it says its place recognition and local-window mid-term matching explain the better accuracy obtained by ORB-SLAM3 compared with ORB-SLAM2 (§VI, across lines).

# Atlas update plan

## NEW: orb-slam3
Type: algorithm
Category: slam (domain: geometry; tags: slam, visual-inertial, place-recognition; closest existing schema domain to be checked at drafting)
Primary source: this paper
Page-criterion check: a clear system paper but with at least three distinct technical contributions not on any existing page (MAP-based VI initialisation, improved-recall place recognition with multi-keyframe verification, Atlas multi-map merging with welding-window BA). The orchestrator should confirm with the sibling notes murartal2015-orb-slam and murartal2017-orb-slam2 whether a single "orb-slam" family page absorbs these (note's inference: ORB-SLAM3 reads best as its own page because the novelties are algorithmic, but drafted prose must stay at the level the paper states, since much of the machinery is inherited from [2]-[4] and cited, not re-derived).
- Goal: real-time visual / visual-inertial / multi-map SLAM, monocular/stereo/RGB-D, pin-hole and fisheye; library [5].
- Algorithm: (a) state and Eqs. 1-4 (visual-inertial BA with Huber on reprojection only); (b) three-step MAP IMU initialisation, Eqs. 5-10, constants k = 10, 2 s, 4 Hz, BA at 5 s and 15 s, scale refinement every 10 s until 100 keyframes or 75 s; (c) place recognition steps 1-6 (§VI-A); (d) visual and visual-inertial map merging (welding window, welding BA, essential-graph optimisation, §VI-B/C); (e) loop closing and full BA (§VI-D); (f) tracking-loss handling (15 map points; 5 s; 15 s map discard, §V-D); (g) non-rectified stereo and camera abstraction (§IV).
- Implementation: no code in the paper; reference library [5] (license and commit must be verified separately via `sources.impl` rules; not verified here).
- Remarks (algorithm register, no personal benchmarks): the three-way data-association taxonomy (§I) and the failure cases in Failure regime; keep the EuRoC numbers out or cite the table with its footnotes.
- Relations to author after user confirmation (none auto-committed): `extended_by` is authored on the ORB-SLAM2 page; `compared_with` qin2018-vins-mono (on the VINS-Mono page, older host); `feeds_into` from orb if approved. No relation to epnp or the direct-method papers (see Stated relations).
- Prerequisites candidates (existing slugs): bundle-adjustment, pose-estimation, feature-matching, orb, pinhole-camera-model, camera-distortion-models, kannala-brandt-model, fischler-bolles-ransac.
- Concept candidate (note's inference, not a recommendation to author now): a concept on visual-inertial state estimation / IMU preintegration would need >=3 sources and the Survey-concept rule (three surveyed methods with notes: qin2018-vins-mono, mourikis2007-msckf, this paper); defer until those notes exist.

## UPDATE: bundle-adjustment
Section: Where it appears (and possibly Mathematical Description, robust costs)
- Add that ORB-SLAM3 uses BA in several forms: local visual-inertial BA over a sliding window of keyframes with covisible keyframes' poses fixed, welding-window BA for map merging, and full BA after loop closure (§III, §V-C, §VI-B/D); the objective is Eq. 4 (Huber on reprojection, Mahalanobis-weighted preintegration residuals; Huber omitted for inertial residuals).
- Possible one-line on gauge fixing in welding BA: keyframes of M_m outside the welding window that observe local points are included with fixed poses (§VI-B step 3).

## UPDATE: pose-estimation
Section: Absolute pose: Perspective-n-Point / Where it appears
- ORB-SLAM relocalization used ePnP; ORB-SLAM3 adopts MLPnP because it works on projective rays and so is independent of the camera model (§IV-A). Paper reference for MLPnP is [74] (Urban et al.), not registered as a source here.
- Horn's algorithm on minimal sets of three 3D-3D matches in RANSAC is used for aligning maps in place recognition, Sim(3) or SE(3) (§VI-A step 3).

## UPDATE: feature-matching
Section: Where it appears / Numerical Concerns
- ORB descriptor matching with Hamming-distance thresholds and a ratio test to the second-closest candidate is the "elementary operation" of all geometric verification steps (§VI-A); DBoW2 raw queries give precision and recall in the order of 50-80% and temporal/geometric checks move this to 100% precision and 30-40% recall (§VI, refs [9], [75]; numbers are the paper's citation of DBoW2).
- The paper concludes that descriptor matching solves long-term and multi-map association but "seems to be less robust for tracking than Lucas-Kanade" (§VIII).

## UPDATE: orb
Section: Remarks (or Where it appears)
- ORB-SLAM3 uses ORB features; 1500 points per image (mono-inertial) and 1000 (stereo-inertial) after CLAHE on TUM-VI; 1000 (mono) and 1200 (stereo) in the EuRoC timing runs (§VII-B, Table VI). Only add if a page-level used in SLAM bullet is wanted; the algorithm register keeps the page about the algorithm.

## UPDATE: kannala-brandt-model
Section: Remarks / Where it appears
- ORB-SLAM3 adopts the Kannala-Brandt model [12] as its fisheye model and explains why rectifying fisheye images or coordinates is problematic for SLAM (§IV).

## UPDATE: epnp
Section: Remarks
- Optional: ORB-SLAM replaced by MLPnP in ORB-SLAM3 because ePnP assumes a calibrated pin-hole camera "along all its formulation" (§IV-A). No relation edge (see Stated relations).

## UPDATE: epipolar-geometry
Section: none recommended
- The paper does not rely on rectified stereo (§IV-B) but does not use epipolar geometry beyond that statement; no update planned.

# Provenance

- Abstract, §I (contributions, data-association taxonomy, "essentially a system paper"): PDF pp. 1-3.
- §II Related Work and Table I (qualitative rating of systems): pp. 3-5; footnotes of Table I (MSCKF patented, SVO 2.0 not open source).
- §III System overview, Fig. 1: pp. 5-6. §IV Camera model, §IV-A relocalization (MLPnP vs ePnP), §IV-B non-rectified stereo: p. 6.
- §V-A Eqs. 1-4, p. 6-7 (symbols read on the rendered page; Eq. 2 printed "p_j", Eq. 4 index mismatch noted above). §V-B Eqs. 5-10 and steps 1-3, p. 7-8; constants k = 10, 2 s, 4 Hz, 5% / 1% scale error, BAs at 5 s and 15 s, scale refinement every 10 s, 100 keyframes / 75 s: p. 7-8. §V-C and §V-D (15 map points, 5 s, 15 s): p. 8.
- §VI intro, §VI-A steps 1-6, p. 9; §VI-B/C/D, Fig. 3, p. 10.
- §VII (setup, Fig. 4, Table II): pp. 11-12; Table III and Table IV: p. 13; Table V: p. 13; §VII-C multi-session and Figs. 5-6: pp. 13-14; §VII-D, Table VI, Table VII: pp. 14-15; §VIII Conclusions: pp. 15-16.
- Equations and tables were read from the rendered PDF pages; prose was cross-checked against the ar5iv HTML (`docs/papers/.cache/campos2021-orb-slam3.html`) rendering, whose LaTeX alt-text matched the printed equations. The two-column .txt interleaves columns; quoted strings were checked to occur within a single line of the .txt after whitespace collapsing; statements without quote marks reproduce wording that wraps across lines of the two-column .txt (verified on the rendered PDF pages and in the HTML), so treat them as close paraphrase.

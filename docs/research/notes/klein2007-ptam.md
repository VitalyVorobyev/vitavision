---
paper_id: klein2007-ptam
title: "Parallel Tracking and Mapping for Small AR Workspaces"
authors: ["G. Klein", "D. W. Murray"]
year: 2007
url: https://www.robots.ox.ac.uk/~gk/publications/KleinMurray2007ISMAR.pdf
created: 2026-12-13
relevant_atlas_pages: [bundle-adjustment, pose-estimation, feature-matching, epipolar-geometry, pinhole-camera-model, camera-distortion-models, ransac, fischler-bolles-ransac, fast-corner-detector, shi-tomasi-corner-detector, lucas-kanade]
---

# Setting

Problem: estimate the pose of a calibrated, hand-held monocular camera in a previously unknown scene, with no known objects or initialisation target, while building a map of that scene (§1, p.1). The intended use is augmented reality in a small workspace: the scene "should be mostly static, i.e. not deformable, and it should be small" (§1), where "small" means the user spends most time in the same place (a desk, one corner of a room, one building facade) (§1).

Inputs: a 640x480 greyscale video stream at 30 Hz from a wide-angle (2.1 mm lens) camera, with known intrinsics (f_u, f_v, u_0, v_0) and a known radial-distortion parameter omega (§5.1, §5.2 Eq. 3). Outputs: a camera pose E_CW in SE(3) per frame (§5.2), and a map of M point features (each a locally planar textured patch with a world position, unit normal and reference to source pixels) plus N keyframes (§4). Reported operating sizes: M = 2000 to 6000 points and N = 40 to 120 keyframes (§4). The map has arbitrary scale and is aligned with one camera at the origin after initialisation; metric scale is imposed by assuming a 10 cm stereo baseline (§6.1). A dominant plane is extracted via RANSAC and placed at z=0 for AR content (§6.1).

# Core idea

Tracking and mapping are split into two separately scheduled threads on a dual-core machine (§2, Abstract). The tracker, freed from map updates, estimates the camera pose every frame using a coarse-to-fine, two-stage patch search and a robust (Tukey) reprojection-error minimisation against the current map (§5.4, §5.5). The mapper works only on keyframes, not every frame, and refines the whole map with batch bundle adjustment (Levenberg-Marquardt with a Tukey M-estimator) plus a local variant over the newest keyframe and the four keyframes nearest to it (§6.3). The map is initialised from a five-point stereo pair triangulation (§6.1) and grown by epipolar search between the new keyframe and its nearest keyframe (§6.2). Because tracking is no longer "probabilistically slaved to the map-making procedure" (§2), any robust tracking method can be used, and the map can hold thousands of lower-quality features rather than "a sparse map of high quality features" as in MonoSLAM [5] (§9).

Equations (all numbered as in the paper; see Provenance):

- Eq. 1: p_jC = E_CW p_jW (world to camera frame).
- Eq. 2: (u_i, v_i)^T = CamProj(E_CW p_iW).
- Eq. 3-5: pinhole projection with FOV-model radial distortion: CamProj((x,y,z,1)^T) = (u_0, v_0)^T + [[f_u, 0],[0, f_v]] * (r'/r) * (x/z, y/z)^T, with r = sqrt((x^2 + y^2)/z^2) and r' = (1/omega) arctan(2 r tan(omega/2)). The distortion model is cited to Devernay and Faugeras (reference [6]; the paper calls it "the FOV-model of [6]").
- Eq. 6: pose update by left-multiplication, E'_CW = M E_CW = exp(mu) E_CW, with mu a six-vector minimal parametrisation of M in SE(3). The paper states that "typically the first three elements of mu represent a translation and the latter three elements represent a rotation axis and magnitude" (§5.2).
- Eq. 7: patch warp A = [[du_c/du_s, du_c/dv_s],[dv_c/du_s, dv_c/dv_s]], where (u_s, v_s) are pixel displacements in the patch's source pyramid level and (u_c, v_c) displacements in the current frame's level 0. A is found by back-projecting unit source pixel displacements onto the patch plane and projecting into the current frame (§5.3).
- Pyramid-level selection: level l chosen so that det(A)/4^l is closest to unity (§5.3, text following Eq. 7).
- Eq. 8: mu' = argmin_mu sum_{j in S} Obj(|e_j|/sigma_j, sigma_T), with Obj the Tukey biweight and sigma_T a robust (median-based) standard deviation estimate from all residuals; ten iterations of reweighted least squares.
- Eq. 9: e_j = (u_hat_j, v_hat_j)^T - CamProj(exp(mu) E_CW p_j), the reprojection error.
- Measurement noise per observation: sigma^2 = 2^(2l) times the 2x2 identity, in level-0 pixel units, l the pyramid level (§5.4).
- Eq. 10: global bundle adjustment, {mu_2..mu_N}, {p'_1..p'_M} = argmin sum_{i=1..N} sum_{j in S_i} Obj(|e_ji|/sigma_ji, sigma_T). Keyframe 1 is a fixed datum.
- Eq. 11: local bundle adjustment, {mu_x in X}, {p'_z in Z} = argmin sum_{i in X u Y} sum_{j in Z n S_i} Obj(i, j); X = five keyframes (newest plus its four nearest), Z = all map points visible in X, Y = keyframes (not in X) with any measurement of a point in Z, held fixed (§6.3).

Descriptions of the construction:

- Tracking loop (§5): decaying-velocity motion model prior (§5.1); project map points; search 50 coarsest-scale features over a large radius; update pose; re-project up to 1000 points and search a tight radius; final pose from coarse and fine measurements together (§5, §5.5).
- Patch search (§5.3): affine-warp an 8x8 template with A/2^l using bilinear interpolation, subtract mean intensity, evaluate zero-mean SSD at FAST corner locations within a fixed-radius circle, accept the best if below a threshold. Optional sub-pixel refinement by the inverse compositional approach of Baker and Matthews, minimising over translation and mean intensity, applied only to a subset because it is expensive.
- FAST-10 corners computed on each of four pyramid levels without non-maximal suppression for tracking (§5.1); non-maximal suppression and Shi-Tomasi score thresholding are applied only when selecting new-point candidates in a keyframe (§6.2).
- Map initialisation (§6.1): key press, 1000 2D patch-tracks at maximal FAST corners in the lowest pyramid level, user translates the camera, second key press; five-point algorithm with RANSAC gives an essential matrix and a triangulated base map, refined by bundle adjustment.
- Keyframe insertion (§6.2): tracking quality good, more than twenty frames since the last keyframe, and camera a minimum distance (scaled by mean observed depth) from the nearest keypoint already in the map.
- Tracking quality (§5.6): the fraction of attempted feature observations that succeed; below a threshold the frame may not be sent as a keyframe, and below a lower threshold for more than a few frames tracking is declared lost and the relocalisation of [30] runs.
- New points (§6.2): Shi-Tomasi-thresholded, non-max-suppressed FAST corners away from existing observations are candidates; the closest keyframe (by camera position) is the second view; zero-mean SSD along the epipolar line, no template warping, same pyramid level only, search range limited by a depth prior from the keyframe's existing points; a match is triangulated and inserted. The mapper first re-measures map features the tracker skipped.
- Data association refinement (§6.4): in idle time, new measurements of existing points in old keyframes; outlier measurements in the Tukey zero-weight region get a "second chance" re-measurement with a tighter search before permanent removal.
- Failure recovery: the paper implements the relocalisation method of reference [30] (Williams, Klein and Reid, ICCV 2007) (§5.6).

# Claimed contributions

The paper has no enumerated contribution list; the statements below are the explicit method/claim summaries (Abstract, §2, §9).

- C1: Separate tracking and mapping into two parallel threads, "one thread deals with the task of robustly tracking erratic hand-held motion, while the other produces a 3D map of point features from previously observed video frames" (Abstract). Also §2 bullet: "Tracking and Mapping are separated, and run in two parallel".
- C2: Keyframe-based mapping with batch optimisation: "Mapping is based on keyframes, which are processed using" batch techniques (bundle adjustment) (§2 bullets). The Abstract says this "allows the use of computationally expensive batch optimisation techniques not usually associated with real-time operation".
- C3: Stereo initialisation with the five-point algorithm and epipolar search for new points (§2: "The map is densely intialised from a stereo pair (5-Point Al-" gorithm; "New points are initialised with an epipolar search.").
- C4: Large maps of thousands of landmarks tracked at frame rate: "produces detailed maps with thousands of landmarks which can be tracked at frame-rate, with an accuracy and robustness rivalling that of state-of-the-art model-based systems" (Abstract).
- C5: Quantitative claim against EKF-SLAM on a synthetic sequence: 6 mm vs 135 mm standard deviation from ground truth over an 18.2 m trajectory (§7.3).
- C6: "We believe the level of tracking robustness and accuracy we achieve" "significantly advances the state-of-the art" (§9, spans two lines of the text).

# Assumptions

1. Camera is calibrated; intrinsics and the FOV-model distortion parameter omega are known (§5.2). Hard.
2. Scene is mostly static, not deformable, and small (§1); and "reasonably textured, relatively static, and not substantially self-occluding" (§9). Hard for the first; soft for texture.
3. User cooperation at initialisation: place camera above the workspace, key press, translate smoothly, second key press (§6.1). Hard.
4. Tracking depends on the FAST corner detector firing: "tracking can only proceed when the FAST corner detector fires" (§8.1). Hard.
5. Metric scale is not recovered from images: it is imposed by assuming a 10 cm translation between the stereo pair (§6.1). The map has arbitrary scale otherwise.
6. Patches are initialised with a normal parallel to the imaging plane of the first frame observing them, and the normal is not optimised (§6.5). Soft, approximation.
7. Measurement noise model: sigma^2 = 2^(2l) I in level-0 units (§5.4). Soft.
8. A dual-core machine is used; tracking and mapping run in separate threads (Abstract, §6.5).
9. The dominant plane is used for AR content; the paper says the system "makes no fundamental assumption of planarity" (§3), the plane is extracted only for the AR application (§1, §6.1).

# Failure regime

Listed by the paper itself (§8.1, §8.2, §7.2):

- Rapid camera motion produces motion blur that "can decimate most corners features in the image", causing tracking failure (§8.1).
- Repeated structure "still produces large numbers of outliers in the map (due to the epipolar search making incorrect correspondences)" and "if tracking falls into a local minimum and a keyframe is then inserted, the whole map could be corrupted" (§8.1).
- Three mapping failure types: failed initial stereo (noticed by the user, who repeats it); insertion of incorrect information when tracking has failed but quality heuristics did not detect it; and permanent substantial change of the real scene (§8.1).
- Map-size scaling: the largest map (11000 points, 280 keyframes, full 360 degree single-office) impairs the ability to add keyframes; practical limit around 6000 points and 150 keyframes (§7.2). Global BA cannot keep up beyond about 100 keyframes and is almost always aborted during exploration (§7.2, Table 2 discussion).
- Large loop closure is not designed for: "the problem lies in the fact that the tracker's M-Estimator is not informed of feature-map uncertainties" (§8.2).
- No self-occlusion model of the map; unexplained absence of expected features degrades quality estimates and may wrongly remove features as outliers (§8.2).
- Jitter: the two-stage coarse tracking can increase jitter; mitigated by disabling the coarse stage when the motion model believes the camera nearly stationary (§6.5).
- Tracking lost around frame 1320 of the desk video required relocalisation costing up to 90 ms per frame; near frame 1530, large numbers of features in view raised per-frame time to about 30 ms (§7.1).
- Synthetic scenario of continual exploration with no re-visiting is described as "neither system's strong point" and the produced map of 6600 features has "several" clear outliers (§7.3).

# Numerical sensitivity

- Pose parametrised on the SE(3) Lie group by a six-vector mu with exponential map and left-multiplied increments (Eq. 6); partial derivatives of CamProj are obtained in closed form (§5.2).
- The tracker recomputes full non-linear projections and Jacobians only every fourth M-estimator iteration (§6.5).
- Robust objective: Tukey biweight with median-based sigma_T; ten IRLS iterations in tracking (§5.4). The same M-estimator is used inside bundle adjustment (Eq. 10), described as "almost textbook" Levenberg-Marquardt BA (Appendix 6.6 of Hartley and Zisserman, reference [12]) (§6.3).
- BA complexity: sparse structure reduces cubic factorisation from O((N+M)^3) to O(N^3); in practice dominated by O(N^2 M) camera-point-camera outer products; local BA is approximately O(NM) worst case (§6.3).
- Pixel-level search: integer pixel accuracy is "not sufficiently accurate" at high pyramid levels, hence sub-pixel refinement on a subset (§5.3).
- Precision (32 vs 64 bit): not discussed in the paper. Image dynamic range: patches are mean-subtracted for lighting resilience (§5.3).

# Applicability

- Use when: a calibrated monocular hand-held camera must be tracked at frame rate in a small, mostly static, textured workspace, with a one-off user-assisted initialisation (§1, §9).
- Don't use when: large-scale exploration or large loop closure is needed (§1, §8.2); the scene is deforming, untextured, or permanently changing (§8.1, §9); the scene is dominated by motion blur or lacks FAST corners (§8.1).
- Compared against: EKF-SLAM implementation of reference [30] (Williams et al.) built on Davison's SceneLib (§7.3), with JCBB data association (§7.3); contrasted in §2 with Davison et al. (MonoSLAM, reference [5]) and Eade and Drummond (references [7], [8]).
- Subjective comparison (§7.4): no 'SLAM wiggle' needed, works best when the user pauses at a point of interest then moves on; multiple pyramid levels let the user zoom in closer and faster; more features reduce jitter; as the map grows EKF-SLAM's frame-rate drops while PTAM's frame-rate holds but exploration of new areas slows.

Quantitative results (all from §7; tables from the PDF):

- Table 1 (tracking time, map M=4000): keyframe preparation 2.2 ms; feature projection 3.5 ms; patch search 9.8 ms; iterative pose update 3.7 ms; total 19.2 ms.
- Table 2 (BA timings, mean): keyframes 2-49 / 50-99 / 100-149: local BA 170 ms / 270 ms / 440 ms; global BA 380 ms / 1.7 s / 6.9 s.
- Desk video: 1656 frames, final map 57 keyframes and 4997 points; feature distribution from finest to coarsest pyramid level 51%, 33%, 9%, 7% (§7.1). Typical tracking ~20 ms per frame (§7.1). Figure 1 caption: ~3000 points, 1000 searched, 660 successful, 18 ms.
- Synthetic comparison (§7.3): 600 frames, 600x480 (as printed), camera path 18.2 m; proposed method 6600 features and std deviation from ground truth 6 mm; EKF-SLAM 114 features and 135 mm; trajectories aligned over 6-DOF rigid plus 1-DOF scale. Per-frame time ~20 ms constant for the proposed system; EKF-SLAM scales quadratically from 3 ms to 40 ms (including mapping).
- Comparison caveats (§7.3): one synthetic sequence that includes the EKF system's initialisation target; comparator is the SceneLib EKF-SLAM of [30], not MonoSLAM [5]; continual exploration is 'not typical usage in an AR context'; EKF-SLAM's 114 features all appear inliers and carry accessible covariance, PTAM's covariance is implicit and 'not trivial to access'; errors are mostly in z, and EKF-SLAM also slightly underestimates the wall angle.
- Initialisation takes around three seconds including user interaction (§6.1, §9).
- Hardware: Intel Core 2 Duo 2.66 GHz, Linux, C++ with libCVD and TooN; "not been highly optimised" (§6.5).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + section) | proposed type | confidence | notes |
|---|---|---|---|---|
| davison2007-monoslam | "neither system provides the robustness we would like for AR use." (§2; the "two most convincing systems" are Davison et al [5] and Eade and Drummond [7,8]) | compared_with | medium | Peer monocular-SLAM design choice (incremental EKF vs keyframe BA with separate threads); the paper's framing is promotional. Rule A (supersession) is not stated by the paper; PTAM does not claim to generalise MonoSLAM. Pairwise-comparison pages are prohibited: relation plus an inline "When to choose" section on one host. Chronology: MonoSLAM is cited as "to appear" in TPAMI 2007. |
| fast-corner-detector (rosten2006-fast) | "detector on each pyramid level." following "we run the FAST-10 [23] corner" (§5.1, line break) | feeds_into (FAST to PTAM page, if one is authored) | low | Component use, not lineage in the "conceived building on" sense; per CLAUDE.md `feeds_into` is not a data-flow edge. Likely no edge; prefer mention in the PTAM page prose and a "Where it appears" bullet. |
| shi-tomasi-corner-detector (shi-tomasi1994-features) | "suppression and thresholding based on Shi-Tomasi [24] score are now" (§6.2) | none | high | Component use; same reasoning as above. |
| bundle-adjustment (concept) | "we use an almost textbook implementation of Levenberg-Marquardt bundle adjustment" (§6.3, from the sentence beginning "Apart from the inclusion of the Tukey M-estimator") | none (concept link via prerequisites) | high | The paper cites Hartley and Zisserman Appendix 6.6 and Nister et al. / Mouragnon et al. / Engels et al. (refs [20], [18], [9]) for real-time visual odometry with local BA. |
| Mouragnon et al. 2006 [18] and Nistér, Naroditsky and Bergen visual odometry (CVPR 2004) [20] (neither in index.yaml; not nister2004-five-point) | "we are more directly inspired by its recent successful applications to real-time visual odometry and tracking [20, 18, 9]" (§2) | none (not in index) | low | Visual-odometry local BA over recent frames; the paper contrasts: "our method is different in that we attempt to build a long-term map in which features are constantly re-visited, and we can afford expensive full-map optimisations" (§2). Do not invent slugs. |
| Stewénius, Engels and Nistér 2006 [27] (not in index.yaml; nister2004-five-point is not cited) | "five-point stereo [27] and then track" (§2; also §6.1) | none | medium | Initialisation uses 'the five-point stereo algorithm of [27]' = Stewénius, Engels and Nistér, ISPRS J. Photogramm. Remote Sens. 60:284-294, 2006. Nistér 2004 is not cited; a page should name the Stewénius et al. solver and may link the five-point problem generally, not cite nister2004-five-point as PTAM's source. |

Rules B and C: no cross-domain edges proposed.

# Connections

- Builds on: [rosten2006-fast, shi-tomasi1994-features, fischler1981-ransac, triggs2000-bundle-adjustment (the BA lineage; PTAM itself cites Hartley and Zisserman 2004 and not Triggs), the five-point solver of Stewénius, Engels and Nistér 2006 [27] (not in index.yaml; nister2004-five-point is not cited)]
- Enables: [] (no downstream claims are made by this paper; later-paper relationships are left to the notes of those papers)
- Refutes / supersedes: [] (the paper positions itself against MonoSLAM and Eade-Drummond but states no supersession)
- Contemporaneous: [davison2007-monoslam]

# Atlas update plan

## NEW: ptam
Type: algorithm
Category: SLAM / visual odometry (check the category list in the schema; the wave-9 batch decides the exact value)
Primary source: this paper (klein2007-ptam)
Page criterion: the paper is a method paper with a complete algorithm (tracker plus mapper), equations (1-11) and quantitative results, so an algorithm page is warranted; whether a SLAM survey concept page is needed is a batch-level decision (survey concept requires at least 3 methods with notes).
- Goal: real-time pose of a calibrated hand-held monocular camera in an unknown small workspace, plus a keyframe point map (Setting).
- Algorithm: two-thread architecture (Figure 2 flowchart); tracker (§5.1-5.6, Eq. 6-9); mapper (§6.1-6.4, Eq. 10-11); initialisation by five-point plus RANSAC; keyframe insertion rule.
- Implementation: Eq. 1-9 as given; parameters: 4-level pyramid, 8x8 patches, 50 coarse and up to 1000 fine searches, FAST-10, 10 IRLS iterations, 20 frames between keyframes, local BA over 5 keyframes.
- Remarks: scaling limits (6000 points / 150 keyframes), no loop closure, failure modes (§8), comparison with EKF-SLAM (§7.3-7.4) kept as one "When to choose" style paragraph if a `compared_with` edge to davison2007-monoslam is confirmed.
- Relations (proposals only, not auto-committed): compared_with davison2007-monoslam, confidence medium.
- References: this paper; rosten2006-fast; shi-tomasi1994-features; fischler1981-ransac; hartley and zisserman 2004 (not in index? check).

## UPDATE: bundle-adjustment
Section: Where it appears
- Add a bullet: PTAM (klein2007-ptam) runs global BA and a local BA over the newest keyframe and its four nearest keyframes plus all points they see, using every measurement of those points (other keyframes held fixed) (Eq. 10, 11) with a Tukey robust kernel, §6.3; timings in Table 2. Link only after the `ptam` page exists.

## UPDATE: pose-estimation
Section: Where it appears (optional)
- Tracker pose update is a robust, Tukey-weighted minimisation of reprojection error over SE(3) increments (Eq. 8-9, §5.4); initial relative pose from five-point plus RANSAC (§6.1).

## UPDATE: feature-matching
Section: Where it appears (optional)
- Zero-mean SSD patch search over affine-warped 8x8 templates at FAST corner locations, with pyramid-level selection by det(A) (§5.3); epipolar-line search with a depth prior for new points (§6.2).

# Provenance

All locators refer to the author copy of the paper (ISMAR 2007), 10 pages; equations checked on the rendered PDF pages 3-5, not the garbled text.

- Setting: §1 p.1 (scene constraints, "small"); §4 p.2-3 (map content, 8x8 patches, M and N ranges, four-level pyramid 640x480 to 80x60); §5.1 p.3 (camera, frame rate, FAST-10 without NMS, decaying velocity model); §6.1 p.4-5 (10 cm scale assumption, plane RANSAC, three seconds).
- Eq. 1-2: §5.2 p.3. Eq. 3-5 (CamProj, r, r' with FOV-model): §5.2 p.3. Eq. 6 (SE(3) update, exp map, six-vector): §5.2 p.3. Eq. 7 (warp A): §5.3 p.3. Pyramid level choice det(A)/4^l: §5.3 p.3-4. Eq. 8, 9: §5.4 p.4. Eq. 10: §6.3 p.5. Eq. 11: §6.3 p.5. Total equations: 11 (numbered), plus two unnumbered statements (level selection rule, sigma^2 = 2^(2l)).
- Constants: 50 coarse features, 1000 fine (§5, §5.5); 8x8 patches (§4, §5.3); 4 pyramid levels (§4); 640x480 and 80x60 (§4); 2.1 mm lens, 30 Hz (§5.1); sigma^2 = 2^(2l) (§5.4); ten IRLS iterations (§5.4); Jacobian recomputation every 4th iteration (§6.5); 1000 initial patch-tracks (§6.1); 10 cm baseline (§6.1); 20 frames between keyframes (§6.2); five keyframes in local BA (§6.3); M = 2000-6000, N = 40-120 (§4); 11000 points / 280 keyframes largest map, 6000 / 150 practical (§7.2); Table 1 values (§7.1, p.6); Table 2 values (§7.2, p.6); desk video 1656 frames, 57 keyframes, 4997 points, 51/33/9/7 percent (§7.1); synthetic 600 frames, 18.2 m, 6 mm vs 135 mm, 6600 vs 114 features, 20 ms vs 3 to 40 ms (§7.3); Core 2 Duo 2.66 GHz (§6.5); 90 ms relocalisation and 30 ms at frame 1530 (§7.1). Roughly 35 distinct constants.
- Quotes verified verbatim against single lines of the `.txt`: "Tracking and Mapping are separated, and run in two parallel" (§2); "Mapping is based on keyframes, which are processed using" (§2); "neither system provides the robustness we would like for AR use." (§2); "using a far denser map of lower-quality features." (§9); "should be mostly static, i.e. not deformable, and it should be small" (§1); "Finally, the system is not designed to close large loops in the" (§8.2); "We believe the level of tracking robustness and accuracy we achieve" (§9); "method desired can be used (here, we use a coarse-to-fine approach" (§2).
- Source-copy notes: no `.html`; text OCR is clean except for equations, which are garbled in the `.txt` (Eq. 3 matrix layout, Eq. 5, Eq. 7, Eq. 10-11 braces); the PDF rendering is correct for all of them. Table 1 and Table 2 values were read from both text and PDF page 6. The Figure 5 synthetic sequence is described as 600x480 in §7.3 text ("600 frames at 600x480 resolution"), which differs from the 640x480 of the live camera; this is as printed (PDF p.8); the paper states no other resolution for the synthetic sequence, so a page should omit the resolution or quote 600×480 as printed.
- Not verified here: Hartley and Zisserman 2004 being absent from index.yaml; the exact schema category value for the new page.

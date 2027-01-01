---
paper_id: nister2004-visual-odometry
title: "Visual odometry"
authors: ["D. Nistér", "O. Naroditsky", "J. Bergen"]
year: 2004
url: https://doi.org/10.1109/CVPR.2004.1315094
created: 2027-01-01
relevant_atlas_pages: [visual-slam, nister-five-point, harris-corner-detector, fischler-bolles-ransac, ransac, klt-tracker, monoslam, pose-estimation, bundle-adjustment]
---

Cache edition note: the cached PDF has 8 pages, the same count as the published CVPR 2004 paper (vol. 1, pp. 652-659, DOI record). Title and the three authors agree with the bibliographic record. Page numbers below are the PDF's printed numbers 1-8.

# Setting

Real-time estimation of the motion of a single moving camera or of a stereo head from video alone, with low delay, for navigation. Calibrated framework (§1). No prior knowledge of the scene or the motion (Abstract). The output can be combined with GPS, inertial sensors or wheel encoders (Abstract). Monocular input gives poses up to scale per reconstruction, with the scale chained between reconstructions (§4.1); stereo input gives metric scale from the known baseline (§4.2).

# Core idea

Harris corners are detected in every frame, matched between frame pairs by normalised correlation with a mutual-consistency check, and linked into tracks. Geometry is then estimated from the tracks by hypothesise-and-test: preemptive RANSAC over minimal solvers, followed by iterative refinement. The monocular scheme initialises with the five-point solver over three frames and continues with three-point camera pose against triangulated points; the stereo scheme triangulates with the rig and estimates the rig pose with the three-point solver. A "firewall" limits how far back observations are used for triangulation, which stops errors from propagating.

# Claimed contributions

- C1: A real-time, low-delay ego-motion system for a single camera or a stereo head (Abstract). "We presented a system for real-time ego-motion estimation" (§6).
- C2: A complete description of the system, including tracking and robust estimation. "This is the first time we" "present all the details of our system, including feature track-" (§6; the word continues on the next line). §1 says some components are given in detail in earlier work and not reproduced.
- C3: Trajectories from images alone "viously unseen distances and periods of time." (Abstract; the first word is "previously", hyphenated in the print).
- C4: Quantitative evaluation against integrated differential GPS and inertial navigation (§5, §6).

# Algorithm

## Feature detection (§2)

8-bit images; Harris corners in each frame.

- $I_x$, $I_y$ from filters of the type $[-1\ 0\ 1]$, shifted down by one bit before the products. (The printed pseudocode subtracts right from left and bottom from top; the sign does not affect the products.)
- $I_xI_x$, $I_xI_y$, $I_yI_y$ are smoothed vertically and then horizontally with the binomial filter $[1\ 4\ 6\ 4\ 1]$, giving $G_{xx}, G_{xy}, G_{yy}$.
- Strength $s = d - kt^2$ with $d = G_{xx}G_{yy} - G_{xy}G_{xy}$, $t = G_{xx} + G_{yy}$, $k = 0.06$, in floating point.
- A feature is a pixel stronger than all others in its $5 \times 5$ neighbourhood. No subpixel detection.
- No absolute or global threshold on strength. A local saturation typically allows up to 5000 points, 100 in each of $10 \times 10$ buckets, survivors chosen by strength with quickselect. (As printed; $10 \times 10$ buckets of 100 would allow 10000, so the numbers do not agree, and the paper does not resolve this.) The limit is described as generous and for low-resolution images cannot be reached.

## Matching and tracking (§3)

- A feature is matched to every feature of the other image within a disparity limit: typically 10 % of the image size, sometimes 3 % to 30 % depending on speed requirements and smoothness of the input.
- Normalised correlation over an $11 \times 11$ window with uniform weighting. Each patch is stored as an $n = 121$ byte vector (padded to 128) with precomputed

$$
A = \sum I \;(1), \quad B = \sum I^2 \;(2), \quad C = \frac{1}{\sqrt{nB - A^2}} \;(3),
$$

so that each candidate pair needs one scalar product $D = \sum I_1 I_2$ (4), and the correlation is

$$
(nD - A_1A_2)\,C_1C_2 \quad (5).
$$

- A match is accepted only if each feature is the other's best (mutual consistency).
- Accepted matches are linked into tracks; the paper does not distinguish matching from tracking. Unlike the KLT tracker, features are detected in all frames and only feature-to-feature matches are allowed.

## Monocular scheme (§4.1)

1. Track over some frames. Estimate the relative poses of three of the frames with the five-point algorithm and preemptive RANSAC, then iterative refinement.
2. Triangulate the tracks from the first and last observation of each, with closed-form optimal triangulation under directional error (Oliensis and Genc). After the first pass, estimate the scale factor to the previous trajectory with another preemptive RANSAC and move the reconstruction into the previous coordinate system.
3. Track further frames; compute each camera pose from the known 3D points with the three-point algorithm (Haralick et al.), preemptive RANSAC and iterative refinement.
4. Re-triangulate from the first and last observations. Repeat from step 3 a number of times.
5. Repeat from step 1 a number of times.
6. Insert a firewall and repeat from step 1.

**Firewall.** Triangulation never uses observations beyond the most recent firewall; for triangulation, the frame after it counts as the first frame. The state before a firewall then affects only the coordinate system of later poses. It protects against propagation of gross errors and against slow error build-up that refinement does not remove.

The choice of frames for relative orientation in the real-time system is described as simplistic. A variant with model selection was promising offline but not yet fast enough to improve real-time results.

## Stereo scheme (§4.2)

1. Match features between left and right images and triangulate.
2. Track over some frames; compute the pose of the rig with preemptive RANSAC and iterative refinement. Hypotheses come from the three-point algorithm on the left image; scoring and refinement use reprojection errors in both frames of the pair.
3. Repeat step 2 a number of times.
4. Triangulate all new matches from left and right; repeat from step 2 a number of times.
5. Re-triangulate all 3D points to set up a firewall; repeat from step 2.

Design reasons given:

- Absolute orientation between two stereo triangulations was tried and found much inferior: triangulation is uncertain in depth, which is devastating for aligning small point sets.
- Three-point pose works on image quantities, so depth uncertainty largely cancels.
- Using one image for hypotheses biases the result; without scoring and optimising on both views there is a drift or torsion that grows with the frequency of re-triangulation. With both views the estimate does not drift when the rig is motionless.
- A generalised three-point algorithm for non-concurrent rays, developed by the authors, is said to make it possible to draw minimal sets from both images.
- Frequent re-triangulation (firewalls, new features) trades against using points triangulated as far back as possible (less drift).

## Preemptive RANSAC and scoring (§4.3)

- Typically 500 minimal random samples, each with the smallest number of correspondences that gives a unique solution; the hypotheses compete in preemptive scoring (the scheme itself is in Nistér, ICCV 2003, and is not reproduced here). The winner is refined iteratively with support as the objective.
- Support is a robust reprojection error with a Cauchy distribution: a scaled squared error $u$ contributes $-\ln(1+u)$ to the log-likelihood. To save logarithms, errors are grouped in tens,

$$
-\ln \prod_{i=1}^{10} (1 + u_i) \quad (6),
$$

with larger groups avoided to stay in floating-point range.
- Three-view relative pose hypotheses are scored with a closed-form trifocal Sampson error; their refinement is a complete, hand-optimised bundle adjustment.

# Reported results

## Speed

- "All of the processing runs at" "video rates on a 1GHz Pentium III class machine." (§1).
- On the vehicle the frame rate "was limited to around 13Hz." because of other tasks running on the system (§5.1). The vehicle's computer is not named.
- MMX is used for the corner filters and the correlation; non-maximum suppression is plain C. No per-stage timing table is given.

## Vehicle setup (§5, §5.1)

Autonomous ground vehicle with differential GPS (RT-2 mode, up to 2 cm relative accuracy) and a high-precision inertial navigation system; the integrated DGPS/INS output is treated as ground truth. Synchronised analog cameras, horizontal field of view 50 degrees, $720 \times 240$ image fields, stereo pair tilted about 10 degrees towards the side of the vehicle, baseline 28 cm. The two coordinate systems are aligned by a least-squares fit of the first twenty poses; no scale is fitted. The trajectory is estimated as general 3D motion, with no upright or ground-plane constraint. The navigation system takes position from DGPS when both are available and orientation always from the inertial sensors.

## Distance travelled (Table 1, stereo)

| Run | Frames | DGPS (m) | Visual odometry (m) | % error |
|---|---|---|---|---|
| Loops | 1602 | 185.88 | 183.90 | 1.07 |
| Meadow | 2263 | 266.16 | 279.77 | 4.86 |
| Woods | 2944 | 365.96 | 372.02 | 1.63 |

The measure is the relative error of total path length, not a position error. Check of this note: no single column is the denominator of all three percentages. Loops (1.07) corresponds to the difference divided by the DGPS length (1.065 %; 1.08 % by the visual-odometry length); Meadow (4.86) and Woods (1.63) correspond to division by the visual-odometry length. One rule does reproduce all three: division by the larger of the two lengths. The paper does not state its formula. Divided by the DGPS length, Meadow and Woods would be 5.11 % and 1.66 %.

## Loops run (Fig. 5)

Three tight laps of about 20 m diameter, 184 m in total; "trip is only 4.1 meters." is the error in distance between the end points.

## Heading against the inertial sensor (Table 2, frame to frame)

| Run | Std. dev. (deg) | Mean (deg) |
|---|---|---|
| Loops | 0.50 | $1.47\cdot10^{-2}$ |
| Meadow | 0.59 | $-1.02\cdot10^{-2}$ |
| Woods | 0.53 | $2.39\cdot10^{-4}$ |

The authors read the near-zero mean as absence of bias and note that the magnitudes depend on speed and cornering. In most cases heading is recovered with sub-degree accuracy (Fig. 7).

## Other

- Fig. 1: a monocular aerial sequence (qualitative) and a stereo ground-vehicle path over 600 m with three tight loops; no error figures for either.
- §5.4, Fig. 8: poses merged with stereo obstacle detection into a map from about 500 separate pose estimates.
- The monocular scheme has no quantitative evaluation in this paper.

# Assumptions

1. Calibrated camera or stereo rig (hard).
2. Video input, so that image distortion between consecutive frames is fairly small and Harris detections repeat (hard for the tracker; §2).
3. Displacement between matched frames within the disparity limit (hard).
4. For metric scale, a stereo pair of known baseline.
5. Enough inlier correspondences for preemptive RANSAC over minimal samples to find a good hypothesis.
6. Reprojection errors modelled by a Cauchy distribution (soft).

# Failure regime

- Error accumulates by dead reckoning; the firewall limits propagation but does not remove drift (§4.1, §5.3). The paper describes no loop closure, relocalisation or global bundle adjustment.
- Incorrect poses give incorrectly placed 3D points, which hurt later poses; without a firewall the system "will never recover" (§4.1).
- Monocular ego-motion is harder with small motion; many of its difficulties are attributed to small motions. The stereo scheme works even without camera motion (§4.2).
- Small calibration errors bias stereo triangulation; scoring on one view only then produces constant drift or torsion (§4.2).
- The paper does not report failure cases from its runs, and does not discuss moving objects, illumination change or textureless scenes.

# Numerical sensitivity

- Fixed-point data widths in the detector: 8-bit inputs to the products, 16-bit outputs, 32-bit filter outputs; the response is computed in floating point (§2).
- The grouped logarithm of Eq. 6 is limited to groups of ten by floating-point range (§4.3).
- Depth of triangulated points is the least certain quantity, which drives the choice of three-point pose over 3D-3D alignment (§4.2).

# Applicability

- Use when: real-time relative motion is needed from a calibrated camera or stereo head, as a stand-alone navigation aid or as a complement to GPS and wheel odometry, for example during GPS dropouts or wheel slip (§5.4).
- Don't use when: a globally consistent map or drift-free position over long routes is required; the paper offers no mechanism for either.
- Compared against: DGPS/INS as ground truth; no comparison with other visual systems.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| nister-five-point | "using the 5-point algorithm [13] and preemptive" (§4.1) | feeds_into (five-point → this system) | high | Named component of the monocular scheme. Reference [13] is the CVPR 2003 version of the solver. Not used in the stereo scheme. |
| harris-corner-detector | "In each frame, we detect Harris corners [7]." (§2) | feeds_into (Harris → this system) | medium | Named front end, re-implemented with its own filters and bucketing. |
| klt-tracker | "In contrast to the KLT tracker [21], we detect features in" (§3) | none (Rule B) | medium | A contrast of tracking strategy; a point tracker and an odometry system are not peer methods. Reference [21] is Shi and Tomasi. |
| fischler-bolles-ransac | "For all the camera motion estimation, we use preeemptive" "RANSAC as presented in [15]." (§4.3; "preeemptive" as printed) | none (data-flow) | high | Preemptive RANSAC is the subject of Nistér 2003, which is not registered. |
| monoslam | "closely related to [3, 2, 10]." (§1) | none | medium | [3] is Davison's ICCV 2003 paper, not the source of that page. The sentence groups real-time calibrated systems and states no further relation. |
| kneip-p3p, lambda-twist-p3p | "3D points using the 3-point algorithm [6] and preemp-" (§4.1) | none (data-flow) | high | The paper cites Haralick et al. 1994; both pages describe later solvers. |
| Nistér 2000; Fitzgibbon and Zisserman 1998; Pollefeys et al. 2002; Boujou; Chiuso et al. 2000; Jin et al. 2000 (not registered) | "a develop-" "ment in the direction taken e.g. by authors [11, 5, 18] and" (§1) | none (no id, no page) | high | [11, 5, 18] and Boujou are predecessors in feature-track-based motion estimation; the paper's stated difference from them is real-time and calibrated operation. Chiuso et al. and Jin et al. are instead in the "closely related" real-time, calibrated group with [3]. |

# Connections

- Builds on: nister2004-five-point (cited as the CVPR 2003 paper), harris1988-corner; Nistér 2003 preemptive RANSAC, Haralick et al. 1994, Oliensis and Genc 1999, the generalised three-point solver (cited, not registered). Cited without being built on: shi-tomasi1994-features (as the KLT tracker, for contrast, §3) and fischler1981-ransac (reference list only).
- Enables: cited, according to `docs/papers/index.yaml`, by davison2007-monoslam and klein2007-ptam.
- Refutes / supersedes: none stated.

# Atlas update plan

**Judgement: supports an algorithm page of its own.** Reasons: it describes a complete method with inputs, outputs, two enumerated procedures, constants and a ground-truth evaluation, none of which is on a current page; the `visual-slam` concept surveys twelve methods and defines visual odometry but has no source for this feature-based pipeline. Limits for the page author: preemptive RANSAC is only referenced, the monocular scheme has no quantitative results, and several "a certain number" parameters (frames per stage, repetitions) are not given, so an implementation cannot be completed from this paper alone.

Relations below are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: nister-visual-odometry
Type: algorithm
Category: geometry
Primary source: this paper
- Goal: frame-rate camera or stereo-rig poses from video alone; metric with stereo, scale-chained with one camera.
- Algorithm: detection constants, correlation matching with mutual check (Eqs. 1-5), monocular and stereo procedures, firewall, Cauchy support (Eq. 6).
- Implementation: the grouped-logarithm score or the precomputed correlation.
- Remarks: stereo preference and the two-view scoring; drift without loop closure; speed with its hardware condition; Table 1 as path-length error, with the lengths and the note on the denominator, or quote the raw lengths only; heading statistics with the 50 degree, 28 cm, $720 \times 240$ setup.
- Prerequisites candidates: epipolar-geometry, pose-estimation, feature-matching, ransac, bundle-adjustment.
- Proposed (unconfirmed, authored on the component pages): `feeds_into` from `nister-five-point` and from `harris-corner-detector` to this slug.

## UPDATE: visual-slam
Section: Definition; Decision table; Mathematical Description; References
- Add this paper to `sources.references`.
- Table row: calibrated monocular or stereo; points triangulated from feature tracks and re-triangulated; reprojection error with a Cauchy model; preemptive RANSAC with iterative refinement and a firewall; no loop closure or relocalisation described. The page summary and source notes state a count of twelve methods, which would need updating.
- Optional: the note's definition that the system's output is what the authors call visual odometry: "generates what we" "call visual odometry, i.e. motion estimates from visual input" (Abstract).

## UPDATE: nister-five-point
Section: Remarks
- One sentence: the solver initialises the monocular scheme of the authors' real-time visual odometry over three frames; link the new page if authored.

## UPDATE: ransac
Section: variants
- Optional: preemptive scoring with typically 500 samples as used here. A statement of the scheme itself needs the 2003 paper, which is not registered.

# Provenance

- Page range 652-659: DOI record for 10.1109/CVPR.2004.1315094, not the PDF.
- Abstract, positioning, speed statement: Abstract, §1, pp. 1-2.
- Detector and pseudocode: §2, pp. 2-3. Matching, Eqs. 1-5: §3, p. 3.
- Monocular scheme and firewall: §4.1, pp. 3-4. Stereo scheme: §4.2, pp. 4-5. Preemptive RANSAC, Eq. 6: §4.3, pp. 5-6.
- Setup: §5, §5.1, p. 6; Table 1, §5.2-5.3: pp. 6-7; Fig. 5, Table 2, Figs. 6-7, §5.4: pp. 7-8; conclusions §6, p. 7.
- Table 1 denominator check: computed in this note from the printed lengths.

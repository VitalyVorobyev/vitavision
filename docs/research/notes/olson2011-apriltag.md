---
paper_id: olson2011-apriltag
title: "AprilTag: A robust and flexible visual fiducial system"
authors: ["E. Olson"]
year: 2011
url: https://april.eecs.umich.edu/media/pdfs/olson2011tags.pdf
created: 2026-12-13
relevant_atlas_pages: [homography, pose-estimation, image-gradient, pinhole-camera-model, felzenszwalb-graph-segmentation, zhang-planar-calibration]
---

# Setting

A visual fiducial system: square planar tags with a black/white border and a small binary payload ("perhaps 12 bits" of information; tags of "about 49 to 100 pixels, including the payload" per §I), detected in a single image, giving the camera-relative 6 DOF pose of each tag. Multiple tags per image are supported (§I).

- Input: a grayscale-style intensity image (the method uses gradient direction and magnitude, §III-A); the camera focal length and the physical tag size are needed for pose (§III-C: computing the tag's position and orientation requires the camera's focal length and the physical size of the tag). A user-specified Hamming threshold controls acceptance (§V-B).
- Output: for each accepted tag, its id (from the code book), the 3x3 homography, and the rotation R and translation T of the tag relative to the camera (§III-C).
- The system has two named components: the tag detector (§III, with payload reading in §IV) and the coding system (§V) (§III: the system is composed of two major components, the tag detector and the coding system).
- The detector is deliberately permissive: §III says the quad detector has a very low false negative rate and consequently a high false positive rate, and that the coding system is relied on to reduce the false positive rate to useful levels.

# Core idea

Detection (§III-A to §III-C):

1. Compute the image gradient (direction and magnitude) at every pixel, after low-pass filtering the image (recommended sigma = 0.8). Build a graph with one node per pixel and edges between adjacent pixels weighted by the difference in gradient direction; sort edges by increasing weight (fixed-point quantised, linear-time counting sort) and process them with union-find, joining two components n and m when both conditions of Eq. (1) hold. Each resulting component gets a line segment by gradient-magnitude-weighted least squares, oriented so that dark is on its left and light on its right.
2. Find quads by depth-four depth-first search over the directed segments: depth one considers all segments; depths two to four consider segments that begin "close enough" to where the previous one ended and obey counter-clockwise winding. Quad corners are the intersections of the four fitted lines.
3. Compute the 3x3 homography from tag coordinates (centre at [0 0 1]^T, tag extends one unit in x and y) to the image by DLT; recover R and T by factoring H = sPE (Eq. 2-3), fixing the scale s from unit-norm rotation columns, the sign from T_z < 0, the third column by cross product, and projecting R to a proper rotation by polar decomposition.

Payload decoding (§IV): map each bit-cell centre through the homography, and threshold with a spatially varying threshold: two models I(x,y) = Ax + Bxy + Cy + D (Eq. 4), one fit to the border's black samples and one to its white samples; the threshold is the average of the two predicted intensities.

Coding (§V): a modified lexicode (parameters n bits, minimum Hamming distance d; written "36h10" for n=36, d=10) generated greedily, with (i) the minimum distance enforced across all four rotations of every candidate, (ii) rejection of candidates whose rectangle-covering complexity is below a threshold (typically 10), where complexity is the number of rectangles needed to generate the tag's 2D pattern (a solid square needs one, a black-white-black stripe two), approximated greedily by repeatedly adding the rectangle that most reduces the error (§V-A), and (iii) candidates tried in the order b, b+p, b+2p, ... (p a large prime, lowest n bits kept) rather than 0, 1, 2, ... (empirically lower false-positive scores, at the cost of fewer distinguishable codes because the packing is less efficient, §V-A) A received word is matched against every codeword by Hamming distance and accepted if the best distance is under the user's threshold.

Equations (as printed):

- Eq. (1): D(n ∪ m) <= min(D(n), D(m)) + K_D/|n ∪ m| and M(n ∪ m) <= min(M(n), M(m)) + K_M/|n ∪ m|, where D(n) and M(n) are the range (max minus min) of gradient direction and magnitude over component n; join n and m if both hold.
- Eq. (2): [h_ij] (3x3) = s P E = s [[fx,0,0,0],[0,fy,0,0],[0,0,1,0]] · [[R00,R01,Tx],[R10,R11,Ty],[R20,R21,Tz],[0,0,1]], with P the 3x4 projection matrix (assumed known) and E the 4x3 truncated extrinsics matrix (third column of the 4x4 extrinsics removed because tag points have z = 0).
- Eq. (3): h00 = s R00 fx, h01 = s R01 fx, h02 = s Tx fx, "..." (remaining entries elided in the paper).
- Eq. (4): I(x,y) = Ax + Bxy + Cy + D (four parameters, least-squares regression; one model for black, one for white).
- Unnumbered (§V-A): a lexicode corrects floor((d-1)/2) bit errors and detects d/2 bit errors.
- Unnumbered (§V-A): the generation order (b, b+1p, b+2p, b+3p, ...) with the lowest n bits kept.
- Unnumbered (§V-B): theoretical false-positive probability = (number of accepted codewords) / 2^n for a random bit pattern.

# Claimed contributions

- C1: a method for robustly detecting visual fiducials, via a graph-based image segmentation algorithm based on local gradients that allows lines to be precisely estimated, plus a quad extraction method that can handle significant occlusions (§I, first bullet; the text begins "We describe a method for robustly detecting visual fidu-").
- C2: a demonstration that the detection system gives significantly better localization accuracy than previous systems (§I, second bullet, begins "We demonstrate that our detection system provides"; evidence §VI-B).
- C3: a new coding system addressing problems unique to 2D barcoding systems: robustness to rotation and robustness to false positives arising from natural imagery (§I, third bullet, begins "We describe a new coding system that address problems"; evidence §V, §VI-A).
- C4: a specified set of benchmarks with results, to allow better comparisons of fiducial systems in future (§I, fourth bullet, begins "We specify and provide results on a set of benchmarks").
- C5 (stated outside the bullet list): in contrast to previous methods (including ARTag and Studierstube Tracker), the implementation is released under an Open Source license and its algorithms are well documented (§I, begins "In contrast to previous methods (including ARTag and"); evaluation code is also released (§I, §VII).

# Assumptions

1. Hard: the tag is a planar square with a darker interior than exterior bordered by black/white edges (the detector looks for four-sided regions, "quads", with a darker interior than their exterior, §III); points on the tag lie at z = 0 (§III-C).
2. Hard for pose: the camera projection matrix P (focal lengths) is known and the physical tag size is known (§III-C). Eq. (2) as printed has no principal-point terms (note's inference: pixel coordinates are taken relative to the principal point; the paper does not say so).
3. Soft: line segments are long enough to be fit from many pixels; the paper says corner estimates are accurate to a small fraction of a pixel because lines are fit from many pixels (§III-B).
4. Soft: the image is low-pass filtered so gradient directions are consistent; even modest amounts of noise cause local gradient directions to vary, inhibiting the growth of the components (§III-A).
5. Soft: the lighting model within a tag is well approximated by the bilinear-plus-offset surface of Eq. (4) fitted to the border samples (§IV).
6. Soft: random-payload false-positive analysis assumes every codeword is equally likely to occur by chance; the paper's own experiment shows real scenes are biased toward simple patterns (§V-B, Fig. 6 caption).

# Failure regime

Only what the paper states:

- Segmentation is sensitive to noise unless the image is low-pass filtered (§III-A).
- Half-resolution segmentation gives a 4x speedup at the cost of a modestly reduced detection range, since very small quads may no longer be detected (§III-A).
- The quad search is permissive, so false quads occur: Fig. 4 caption reports four quads detected in an image containing two tags; the extra two (three tag edges plus the paper edge; a quad around one payload bit) are eventually discarded because their payload is invalid.
- Simple payloads (all zeros, a solid black square) commonly occur in natural scenes, resulting in false positives (§V-A).
- More aggressive error correction raises the false-positive rate (§V-B table).
- Decoding cost is linear in code-book size (§V-B), described as negligible relative to image processing.
- Higher image resolutions significantly impact runtime due to the graph-based clustering (§VI-B); segmentation is "the slowest phase" (§III-A).
- Detection rate falls as the tag rotates away from the camera and as distance grows; ARToolkitPlus's falls sooner (Figs. 9, 10; numbers below). Real-world performance will be lower than these synthetic experiments due to noise, lighting variation, and other non-idealities such as lens distortion or tag non-planarity (§VI-B). The paper gives no real-world quantitative evaluation.

# Numerical sensitivity

- Edge weights are quantised to fixed-point so a linear-time counting sort applies (§III-A).
- D() must handle 2π wrap-around; "useful edges will have a span of much less than π degrees" (§III-A).
- The K parameters allow extra intra-component variation that rapidly shrinks as the components become larger; during early iterations the K parameters essentially allow each component to learn its intra-cluster variation (§III-A).
- The DLT-plus-normalisation does not guarantee an orthonormal R, so polar decomposition (minimising the Frobenius norm of the error, citing Shoemake and Duff) is applied (§III-C).
- s is the geometric average of the magnitudes of the two known rotation columns; its sign comes from T_z < 0 (§III-C; note the paper's convention places a visible tag at negative T_z).
- Lexicode generation: 5x5 codes "in seconds or minutes", 6x6 codes "several days of CPU time" (§V-A).
- K_D = 100 and K_M = 1200 are the experimental values; the paper gives no units for them (edge weights are stored as quantised fixed-point numbers) and says the algorithm works well over a broad range of values (§III-A).

# Applicability

- Use when (paper's framing): low-resolution, unevenly lit, rotated or cluttered scenes needing a small-payload id plus 6 DOF pose (§I); robotics, AR, ground truth (§I).
- Don't use when: a large data payload is needed (QR codes carry "hundreds of bytes", §I); the paper does not discuss non-planar tags.
- Compared against: ARToolkitPlus (detector and two coding schemes), ARTag (coding scheme; its detector is not public) (§V-B, §VI).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| felzenszwalb-graph-segmentation | "The clustering algorithm is similar to the graph-based" / "method of Felzenszwalb [19]" (§III-A); "The conditions are adapted from [19]" (§III-A) | feeds_into | medium | Chronology 2004 <= 2011 satisfied; adapts the merge criterion as a named component. Confirm against that page's year/source before use. |
| ARToolkit (no paper id registered; Kato and Billinghurst 1999 [11]) | "ARToolkit [11] was among the first tag tracking systems," (§II); binarisation by a user threshold, not robust to changes in illumination; correlation decoding is slow (§II) | none (no registered source / page) | - | Name in prose only. |
| ARTag (no paper id registered; Fiala 2005 [3]) | "ARTag [3] provided improved detection and coding" (§II); abstract: "to the ARTag system, our method is fully open and the" (the sentence begins "While similar in concept"); "our coding system" outperforms ARTag's (§II) | none (no registered source / page) | - | Name in prose only. A peer-comparison edge would need an ARTag page. |
| ARToolkitPlus (Wagner et al. [2]) | "being later work, our experiments show that these encoding" ... "in turn is outperformed by our coding system." (§II, about ARToolkitPlus and Studierstube coding systems relative to ARTag); detector comparison in §VI-B | none (no registered source / page) | - | The only open-source system the paper compares in detail (§I). |
| garrido-jurado2014-aruco | not mentioned (the paper is earlier) | none | - | No edge from this paper; any link belongs on the later paper's side. |
| zhang-planar-calibration, homography | The paper uses the DLT homography [22] and factors H into intrinsics-known extrinsics (§III-C); it does not mention Zhang | none (data-flow / Rule C) | - | Shared machinery documented on the `homography` page; no positioning statement. |

# Connections

- Builds on: Felzenszwalb and Huttenlocher 2004 (graph segmentation, ref [19]); Hartley and Zisserman DLT (ref [22]); Fiala ARTag 2005 (ref [3]); lexicodes (Trachtenberg et al., ref [24]; Brualdi and Pless, ref [25]); Shoemake and Duff polar decomposition (ref [23]). Of these only the Felzenszwalb page exists in the Atlas (`felzenszwalb-graph-segmentation`); the others have no registered paper id in this note's scope.
- Enables: none stated in the paper.
- Refutes / supersedes: none stated; the paper claims improvement over ARToolkitPlus and ARTag, none of which have Atlas pages.

# Atlas update plan

## NEW: apriltag
Type: algorithm
Category: calibration / fiducial markers (suggest `calibration`; confirm against the schema's domain list)
Primary source: this paper (olson2011-apriltag)
Criterion check: a distinct method with substantive technical contributions (graph-based line clustering with Eq. 1, depth-limited quad search, homography to pose factorisation, spatially varying threshold, modified lexicode with rotation and complexity constraints); no existing page covers it.
Bullets:
- Goal: planar square fiducials with a small payload, detected in one image, giving id and 6 DOF pose; permissive quad detector plus a coding system that removes false positives.
- Algorithm: the three detection stages (gradient + graph clustering with Eq. 1, K_D = 100, K_M = 1200, sigma = 0.8; depth-4 quad search with threshold 2 x segment length + 5 px; DLT homography and Eq. 2-3 factoring with polar decomposition); payload read with Eq. 4 spatially varying threshold; decoding by Hamming match against the code book.
- Coding: lexicode parameters n and d (xhd naming), floor((d-1)/2) correct / d/2 detect, rotation constraint over four rotations, rectangle-covering complexity rejection (threshold typically 10), b + i p generation order; families named in the paper: 36h9 (4164 codes), 36h10 (2221), 36h15 (27), 25h9 (used in the Fig. 6 experiment; code count not stated).
- Remarks: table of FP rates vs bits corrected (36h10 and 36h15); synthetic localisation results (Figs. 9-10) as the paper's evidence; no real-world quantitative evaluation in the paper.
- Prerequisites to consider: homography, pose-estimation, image-gradient, pinhole-camera-model (Felzenszwalb lineage carried by the feeds_into edge on that page, not a prerequisite). Do not add an ARToolkit/ARTag edge (no pages).
- References: this paper; Felzenszwalb 2004 (`felzenszwalb2004-graph-segm`); Hartley and Zisserman.
- Do not add a survey concept page yet: the concept-page rule needs >=3 surveyed methods with notes; only this note and the sibling `garrido-jurado2014-aruco` exist for fiducial families.

## UPDATE: felzenszwalb-graph-segmentation
Section: frontmatter relations[]
- Add { type: feeds_into, target: apriltag, confidence: medium, caution: "Adapts FH's size-adaptive merge test to gradient-direction and magnitude ranges; not FH verbatim." } once the apriltag page is non-draft (§III-A).

## UPDATE: homography
Section: Where it appears / References
Bullet: AprilTag computes the tag-to-image homography by DLT and factors H = sPE (Eq. 2-3) with the third rotation column from a cross product and polar decomposition (§III-C). Optional; only if a fitting subsection exists.

## UPDATE: pose-estimation
Section: Where it appears
Bullet: a planar-target pose route from a single homography with known fx, fy and tag size (§III-C, Eq. 2-3); no PnP refinement is described.

# Provenance

All locators refer to the 8-page ICRA 2011 PDF (cache `docs/papers/.cache/olson2011-apriltag.pdf`); equations and tables checked on the page images.

- Abstract and §I (p.1): 12-bit payload, 49 to 100 pixel tags, QR alignment markers about 268 pixels, contribution bullets, open-source claim.
- §II (p.2): ARToolkit, ARTag, ARToolkitPlus, Studierstube; colour, retro-reflector and Bokode tags; LED and NorthStar systems.
- §III intro and Fig. 3, 4 (pp.2-3): the very low false negative rate quote; Fig. 3 caption (gradient magnitude, direction, components, weighted least squares fit; dark left, light right; notches point toward the lighter region); Fig. 4 caption (four quads detected; white dots sample the border; yellow dots are payload bits).
- §III-A (p.3-4): Eq. (1), K_D = 100, K_M = 1200, counting sort, union-find, sigma = 0.8, 4x speedup at half resolution.
- §III-B (p.4): depth-4 DFS, threshold "twice the length of the line plus five additional pixels", 2D lookup table, winding rule and no segment reuse, corners as line intersections.
- §III-C (p.4): Eq. (2), (3), s from geometric mean of two column magnitudes, T_z < 0, cross product, polar decomposition.
- §IV (pp.4-5): Eq. (4) and threshold as the average of black and white model predictions.
- §V-A (p.5): lexicode definition, floor((d-1)/2) / d/2, "36h10" naming, rotation constraint, complexity rejection (threshold typically 10), b + i p order, 3x3 to 6x6 generality, 5x5 seconds or minutes, 6x6 several days.
- §V-B (pp.5-6): FP table (bits corrected 0-7 for 36h10 / 36h15), "27" vs "2221" codewords, coding-scheme table, 25% range gain for 16-bit tags (LabelMe corpus: §VI-A).
- §VI-A (p.6-7): Fig. 6 (ten variants of the 25h9 family, minimum complexity 1 to 10; beyond complexity 8 better than theory; c = 9 and 10 below the random-payload rate), Fig. 7 ranking.
- §VI-B (p.7-8): ray-traced images 400 x 400, pinhole lens, focal length 400 pixels; Figs. 8-10; speed.

Numbers copied from the PDF tables:

| Bits corrected | 36h10 FP (%) | 36h15 FP (%) |
|---|---|---|
| 0 | 0.000001 | 0.000000 |
| 1 | 0.000041 | 0.000002 |
| 2 | 0.000744 | 0.000029 |
| 3 | 0.008714 | 0.000341 |
| 4 | 0.074459 | 0.002912 |
| 5 | 0.495232 | 0.019370 |
| 6 | N/A | 0.104403 |
| 7 | N/A | 0.468827 |

(§V-B table; the paper's text introduces it as the theoretical, random-payload rate. Recomputed from N * sum_{i<=t} C(36,i) / 2^36, the printed columns correspond to N = 767 (36h10) and N = 30 (36h15), not the stated 2221 and 27 (which give e.g. 0.215612 % and 0.002621 % at 4 bits); quote them as printed and do not present them as derived from the stated family sizes.)

| Encoding scheme | Length | Unique codes | Min. Hamming |
|---|---|---|---|
| ARToolkit+ (simple) | 36 | 512 | 4 |
| ARToolkit+ (BCH) | 36 | 4096 | 2 |
| ARTag | 36 | 2046 | 4 |
| Proposed (36h9) | 36 | 4164 | 9 |
| Proposed (36h10) | 36 | 2221 | 10 |

(§V-B second table.) Fig. 5 plots the distribution of pairwise Hamming distances for ARToolkit+ Simple, ARToolkit+ BCH, ARTag and Proposed (36h10); the caption says the proposed scheme guarantees its minimum "by construction" while other systems have some very similar codewords.

Experimental results with their locators (figure values are read from plots and approximate; text statements are exact):

- Fig. 7 / §VI-A: on LabelMe (180,829 images, none containing these tags), ranking by false positives: ARToolkitPlus-BCH highest, then ARTag, then proposed 36h10 (generated with minimum complexity 10), "This is a central result of this" (paper), §VI-A. ARTP-Simple performs about the same as 36h10 but, with one quarter as many distinguishable tags (512 vs 2221), has a correspondingly lower false-positive rate (the caption ranks 36h15 and ARToolkitPlus-Simple best); 36h15 (27 codewords) has an exceptionally low rate. Fig. 7 y-axis spans 0 to 0.5 % over 0-4 bits corrected.
- Fig. 6: y-axis 0 to 0.025 % over 0-4 bits corrected; ten 25h9 variants with minimum complexity 1 to 10 (text says complexities ranging from 1 to 10; caption says c=2 to c=10).
- Fig. 9 (§VI-B, orientation accuracy, range fixed, off-axis angle phi from 0 to 90 degrees): proposed method has much lower orientation error (near zero at most angles, rising at large phi) than ARToolkitPlus (about 2 degrees at mid angles, rising to about 4 or 5 near 80 degrees; approximate, from the plot) and a higher detection rate at large phi (ARToolkitPlus's detection rate starts falling near 50 degrees and approaches zero by about 85 degrees; the proposed method stays near 1 until about 80 degrees; approximate, from the plot).
- Fig. 10 (§VI-B, distance accuracy, phi = 0): text says the proposed detector works reliably to 50 m, while the ARToolkitPlus detection rate drops to under 50% at around 25 m; caption: "over twice the working detection range". Plot (approximate): range error for ARToolkitPlus reaches roughly 9 m by about 45 to 57 m; the proposed method's error reaches roughly 12 m near 78 m.
- Fig. 8 example: tag 10 m from the camera, normal 30.3 degrees off the camera direction.
- Speed (§VI-B): Java implementation, 30 fps on VGA images (Intel Core2 at 2.6 GHz); a C port is "ongoing".
- No quantitative real-world localisation experiment is reported.

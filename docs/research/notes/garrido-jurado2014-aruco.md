---
paper_id: garrido-jurado2014-aruco
title: "Automatic generation and detection of highly reliable fiducial markers under occlusion"
authors: ["S. Garrido-Jurado", "R. Muñoz-Salinas", "F. J. Madrid-Cuevas", "M. J. Marín-Jiménez"]
year: 2014
url: https://cs-courses.mines.edu/csci507/schedule/24/ArUco.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, homography, pinhole-camera-model, puzzleboard]
---

# Setting

Pattern Recognition 47 (2014), pp. 2280-2292 (the cache is the 13-page published article; PDF page k is article page 2279+k). The paper proposes a square binary fiducial marker system for camera pose estimation (augmented reality, robot localisation) with three parts: (1) an algorithm that generates a marker dictionary of configurable size (number of markers) and number of bits, (2) a detector with a dictionary-search error-correction rule, (3) an occlusion-mask method for augmented reality built on marker boards and colour segmentation (Abstract; §1).

Inputs. Detection: a gray-scale image (§4: we take as input a gray-scale image); a dictionary D of n x n-bit markers. Pose estimation assumes a calibrated camera (§1: "given that the camera is properly calibrated"). Occlusion mask: a colour image of a marker board (the paper uses the hue channel only), a board pose, and one unoccluded view to build the colour map (§5).

Outputs. Dictionary: m markers with minimum inter-marker and self distance tau-hat (Eq. 10). Detector: marker ids with corner locations and (optionally) camera pose. Occlusion: a binary mask of visible board pixels (Fig. 6b).

Marker geometry: an (n+2) x (n+2) grid whose external cells are black, leaving an n x n coding grid (§3.1, Fig. 3 shows n = 5, 6, 8).

# Core idea

*Dictionary generation (§3).* Start from an empty dictionary and repeatedly draw a candidate marker, accept it only if its distance to the dictionary and its own rotation self-distance are both at least a target tau, and lower tau by one after psi consecutive rejections (Algorithm 1, §3.1; the self-distance test is stated in §3.3). A marker is a tuple of n words m = (w_0, ..., w_{n-1}), each word n bits (Eqs. 2-3; W is the set of all words, |W| = 2^n). A candidate is built by drawing n words from W with replacement, where the probability of word w_i is (Eq. 4, §3.2)

P{w = w_i} = T(w_i) O(w_i, D) / sum_{w_j in W} T(w_j) O(w_j, D).

Bit-transition term (Eq. 5): T(w_i) = 1 - ( sum_{j=0}^{n-2} delta(w_i^{j+1}, w_i^j) ) / (n-1), with delta = 1 if both elements are equal, else 0; T is in [0,1] and is "proportional to the number of bit transitions". The paper's worked example: the words 010110 and 000011 give T = 4/5 and T = 1/5 (§3.2).

Occurrence term (Eq. 6): O(w_i, D) = 1 - ( sum_{m_i in D} sum_{w_j in m_i} delta(w_j, w_i) ) / (n |D|) if |D| != 0, and 1 otherwise. It is 1 if w_i is not in D and tends to 0 as w_i appears more often; the case |D| = 0 is set to 1 so that all words have the same probability of being selected (§3.2).

Distances (§3.3). Rotation-invariant marker distance (Eq. 7): D(m_i, m_j) = min_{k in {0,1,2,3}} H(m_i, R_k(m_j)), where H is the sum of the Hamming distances between corresponding words and R_k rotates the grid by k x 90 degrees clockwise. Distance to a dictionary (Eq. 8): D(m_i, D) = min_{m_j in D} D(m_i, m_j). Marker self-distance (Eq. 9): S(m_i) = min_{k in {1,2,3}} H(m_i, R_k(m_i)). A marker is added only if both S(m_i) >= tau and D(m_i, D) >= tau. The dictionary's achieved quality (Eq. 10): tau-hat(D) = min{ min_{m_i in D} S(m_i), min_{m_i != m_j in D} D(m_i, m_j) }, the last tau employed for a generated dictionary; it is computable for any dictionary.

Initial target distance and the stated maximum bound (§3.4, Table 1, Table 2, Eqs. 11-13). On the first iteration only the self-distance applies, so the maximum self-distance S*_n of an n x n marker is the maximum distance any dictionary of such markers can have. Under 90-degree rotation each bit (x, y) cycles through a "quartet" of four positions {(x,y), (n-y-1,x), (n-x-1,n-y-1), (y,n-x-1)} (Fig. 4); the number of quartets is C = floor(n^2/4) (Eq. 11; for odd n the central bit is a quartet by itself that adds no distance). There are only 6 quartet groups Q1..Q6 (Table 1); Q3 and Q4 dominate the Pareto front, and S*_n is obtained by assigning the groups {Q3, Q3, Q4} repeatedly until the C quartets are filled. The closed form is (Eq. 12)

S*_n = 2 floor(4C/3),

and tau^0 = S*_n (Eq. 13). The paper reaches Eq. 12 from Pareto dominance of Q3/Q4 and "a brief analysis", checked on n = 2, 3, 4; no formal proof is given (§3.4). Stated instances: 2x2 (C=1) S* = 2; 3x3 (C=2) S* = 4; 4x4 (C=4) S* = 10 with groups {Q3, Q3, Q4, Q3} (Table 2: totals 10, 12, 10 for 90/180/270 degrees; min = 10). For the 6x6 experiments the paper uses tau^0 = 24 (§6.2).

*Detection (§4).* Pipeline in the order the paper lists: (i) image segmentation by local adaptive thresholding (Canny was the "initial approach" but very slow for our real-time purposes); (ii) contour extraction (Suzuki-Abe), polygonal approximation (Douglas-Peucker), discard contours that are not 4-vertex polygons, keep only external contours; (iii) code extraction: remove perspective by computing a homography, threshold the warped image with Otsu's method, divide the binarised image into a regular grid, assign each cell the majority value of its pixels; reject if any border bit is not zero (If all the bits of the border are zero, then the inner grid is analyzed); (iv) identification: four identifiers (one per rotation) are looked up in D; if any is found the candidate is valid; D is held as a balanced binary tree keyed by the integer formed by concatenating the marker bits, giving O(4 log2 |D|); (v) error correction if no exact match: errors of at most floor((tau-hat - 1)/2) bits can be detected and corrected; compute the distance (Eq. 8) of the candidate to all markers in D; if it is <= floor((tau-hat - 1)/2) the nearest marker is taken as correct; cost O(4|D|); (vi) corner refinement by linear regression of the marker side pixels and intersection of the fitted lines; pose by iteratively minimising reprojection error of the corners (using for instance the Levenberg-Marquardt algorithm - given as an example, not a fixed choice).

The paper states that the image-analysis steps are not a novel contribution; only the code identification and error correction are new, and the side-line regression for corners was also used in ARTag, ARToolKit and ARToolKitPlus (§4).

*Occlusion (§5).* Use marker boards (several markers whose corners are expressed in a common frame) for robustness, and a colour map of the board to compute a per-pixel occlusion mask so virtual content is rendered only on visible board pixels. Details in the equations list and Provenance below.

# Claimed contributions

- C1: A generator of configurable dictionaries (size and number of bits) maximising inter-marker distance and bit transitions; in the process we derive the maximum theoretical inter-marker distance that dictionaries of square binary markers can have (Abstract; §1; §3.4).
- C2: a method for automatically detecting the markers and correcting possible errors, whose correction capability is floor((tau-hat - 1)/2) bits and so exceeds ARToolKitPlus (none) and ARTag (two) (Abstract; §4).
- C3: An occlusion solution for AR: "multiple markers are combined with an occlusion mask calculated by color segmentation" (Abstract; §1, §5).
- C4: Experimental claim: our proposal obtains dictionaries with higher inter-marker distances and lower false negative rates than state-of-the-art systems, and provides an effective solution to the occlusion problem (Abstract). The Conclusions (§7) additionally list "false positive rate" among the measures where the dictionaries "outperform state-of-the-art systems"; §6.4 itself reports that no false positives were detected by any method (see Experiments).
- C5: The work is released in the ArUco library, BSD licence (§1; §6; §7). BSD is stated in §6.

# Assumptions

1. (hard) Markers are square, with a black one-cell border, planar, and observed under projective distortion removable by a homography (§3.1, §4).
2. (hard) The camera is calibrated for pose recovery from four corners (§1).
3. (soft) The Otsu step assumes a bimodal intensity distribution of the rectified marker ("which holds true in this case", §4).
4. (hard for the occlusion mask) An unoccluded view of the board exists to build the colour map, and the board pose is estimated well enough that homography H_m maps board pixels to the map (§5).
5. (soft) The colour-map grid is relatively small compared to the size of the board in the images, so each cell contains pixels of the two main board colours and is modelled by a two-Gaussian mixture (§5).
6. (soft) Occluders have tonalities different from the board hue (§6.6.2).
7. Marker reflection (mirror view) is treated as optional; the paper calls it an uncommon case in fiducial marker applications (§6.2, paraphrase of its statement).

# Failure regime

- Corrections beyond floor((tau-hat - 1)/2) bits can yield a wrong nearest marker; with a distance bound, an error of more bits may land closer to another marker (§3, intro to §3: a few erroneous bits can lead to another valid marker of the dictionary, and the error could not be even detected).
- Occlusion mask: as any color-based method, it is sensitive to lighting conditions, i.e., too bright or too dark regions make it impossible to detect the markers nor to obtain a precise occlusion mask (§6.6.2, Fig. 16: a lamp saturates the lower right of the board, the hue channel there is unreliable, producing segmentation errors).
- Pose under marker-removal occlusion: error "insignificant until the occlusion degree is above 85%" and larger for larger camera-board distance (§6.6.1, Figs. 13-14).
- Green-and-blue markers show higher vertex jitter than black-and-white ones (hue channel has less contrast) (§6.5, Fig. 12).
- Local-thresholding parameters, polygon-approximation tolerance and Otsu/grid cell-sampling details are not stated in the paper (?); behaviour at extreme blur or very small markers is not studied.

# Numerical sensitivity

- Dictionary generation is stochastic and sub-optimal; run-to-run variation of tau-hat(D) is reported as standard deviation over 30 runs: mostly at most 0.5, rising to 1.4 (with reflection) and 0.7 (without) when generating the first markers; the maximum standard deviation of bit transitions over all cases was 1.7 (§6.2, §6.3, Fig. 8).
- Generation time grows with the imposed distance; for 6x6 markers with psi = 5000: approximately 8, 20 and 90 minutes for 10, 100 and 1000 markers (§6.1). The first elements are the slowest because the high inter-distances imposed. As tau decreases, the computation speed increases.
- Correction search is linear in |D| (O(4|D|)) but "highly parallelizable" (§4).
- Hue-only colour model chosen because it provides the highest robustness to lighting changes and shadows (§5, as observed by the authors).
- Mask computation can be sped up by downsampling image pixels (factor 4 in Fig. 6) and assigning the same value to neighbours (§5).
- Noise robustness: false-negative rate vs additive Gaussian noise level sigma (Fig. 10; units of sigma not stated in the paper, ?).

# Applicability

- Use when: a square-fiducial dictionary of a chosen size/bit count is needed; real-time marker detection with error correction (11.08 ms/image at |D| = 24, 640x480, single core); AR with user occlusion of a board of known colours.
- Don't use when: the scene is poorly or saturatingly lit and the colour mask is needed (Fig. 16); only a few pixels per marker bit are available (not tested in the paper, ?).
- Compared against (in the paper): ARTag (dictionary distance, bit transitions, noise robustness, vertex jitter), ARToolKitPlus (noise robustness, jitter, min BCH distance), ARToolKit and BinARyID (discussion), see Experiments.

# Experiments (every reported number)

All in §6; figure values below were read off plots and are approximate where marked "approx".

- **6.1 Processing time.** Dictionary |D| = 24; 6000 images of 640 x 480, indoor sequences with several markers and marker boards; single core of Intel Core 2 Quad 2.40 GHz, 2048 MB RAM, Ubuntu 12.04, load average 0.1. Table 3: candidates detection 8.17 ms/image; marker identification 0.17 ms/candidate; error correction 0.71 ms/candidate; total (|D| = 24) 11.08 ms/image. Dictionary generation: 6x6 markers, psi = 5000: ~8, ~20, ~90 min for sizes 10, 100, 1000. Colour map creation 170 ms, occlusion mask 4 ms (sequences of §6.6; board average 320 x 240 pixels).
- **6.2 Dictionary distances.** Compared with the first 1000 ARTag-recommended markers added incrementally (Fiala's 6x6 dictionary used in a specific order). Generator: tau^0 = 24, decrement by one after psi = 5000 unproductive iterations; means over 30 runs; also tested with the reflection condition. Fig. 7 (approx): ArUco starts near 23 and falls to 12 within the first ~50 markers, stays about 11-10 through ~800 markers and ends at 9 at 1000; ARTag starts near 16-15, is 10 until ~270 markers, 8 until ~830 and 6 at 1000; ArUco-with-reflection ends at 9 as well. Text: our system outperforms the ARTag dictionaries in the majority of the cases and obtains the same results in the worst ones; with reflection it still outperforms the ARTag results in most cases. ARToolKitPlus not plotted (no recommended order); its minimum distance over all BCH markers is 2. Fig. 8: std dev of tau-hat over the 30 runs.
- **6.3 Bit transitions.** Fig. 9 (approx): ArUco mean ~16.5 transitions per marker (starts ~17.4), ARTag ~15 (starts ~12); transitions are summed over the words of the marker; ARToolKitPlus BCH mean 15.0 over all its markers (stated in text).
- **6.4 Error detection / false negatives.** 100 test images per system, markers of each system seen at different distances and viewpoints, same positions across systems; additive Gaussian noise levels sigma up to about 145 on the Fig. 10 axis. Text: the proposed method is more robust against high amounts of noise than the rest; ARToolKitPlus rate "increases sharply for high levels of noise"; ARTag has "higher sensitivity for low levels of noise" but is nearly as robust as the proposed method at high levels. Fig. 10 at sigma ~145 (approx): ArUco ~0.52, ARTag ~0.53, ARToolKitPlus ~0.96. no false positives have been detected by any method in the video sequences tested. Note: this paper's false positives are not detected by checking redundant bits but analyzing the distance to the dictionary markers (§6.4).
- **6.5 Vertex jitter.** Fixed camera, then moved farther from the markers; std dev of estimated corner locations per frame; four methods: polygonal approximation only (no refinement), ArUco, ARToolKitPlus, ARTag; black-and-white and green-and-blue markers; box plot (Fig. 12, whiskers min-max). Text: jitter is lower for black-and-white than green-and-blue; no refinement is worst; ArUco is "similar" to ARToolKitPlus and ARTag, differences can be attributed to implementation details. Fig. 12 (approx, whisker maxima in px): None B&W ~1.4; ArUco B&W ~0.2; ARToolKitPlus B&W ~0.25; ARTag B&W ~0.7; None chromatic ~2.25; ArUco chromatic ~0.85; ARToolKitPlus chromatic ~0.9; ARTag chromatic ~1.85.
- **6.6 Occlusion.** Parameters: theta_c = 10^-4, gamma_c = 50, n_c = m_c = 5 (good results in a wide range of sequences). 6.6.1: board of 24 markers, video without occlusion; ground-truth pose = average over frames (assuming Gaussian noise); occlusion simulated by randomly removing a percentage of detected markers per frame; three camera-to-board distances. Rotation error phi(q1, q2) = 1 - |q1 . q2| (unit quaternions, range [0,1], ref. [47]); translation error Euclidean. Result: error "insignificant until the occlusion degree is above 85%"; error grows with distance (Figs. 13-14). 6.6.2: qualitative, green-and-blue board, virtual floor and character, hand and real objects not overdrawn (Fig. 15); failure with a lamp saturating the board (Fig. 16). No comparison with ARTag/ARToolKit/ARToolKitPlus because the estimation of the occlusion mask is not present in any of the previous works.

Other single numbers: error-correction example 6x6 bits, 30 markers, tau-hat = 12, hence floor((12-1)/2) = 5 correctable bits (§4); if our method is employed with the ARTag dictionary of 30 markers, for instance, we could recover from errors of 5 bits, instead of the 2 bits they can recover from (§4).

# Equations and constants (for counting)

Numbered equations: 1 (argmax of tau-hat), 2-3 (marker, word), 4 (word probability), 5 (T), 6 (O), 7 (D(m_i,m_j)), 8 (D(m_i,D)), 9 (S), 10 (tau-hat), 11 (C), 12 (S*_n), 13 (tau^0 = S*_n), 14 (2-Gaussian mixture P(u,c) = sum_{k=1,2} pi_k^c N_k^c(u | mu_k^c, Sigma_k^c), sum pi_k^c = 1), 15 (smoothed probability), 16 (weight w). Unnumbered: p_m = H_m p, p_c = [p_m], correction bound floor((tau-hat - 1)/2), rotation error phi = 1 - |q1 . q2|. Count: 16 numbered equations (Eqs. 1-16; Eqs. 2 and 3 are the marker and word definitions) + 4 unnumbered = 20.

Colour-map equations (§5):
- Eq. 14 pdf in cell c: P(u, c) = sum_{k=1,2} pi_k N_k^c(u | mu_k^c, Sigma_k^c); parameters by Expectation-Maximisation; the colour u is the hue (§5).
- Eq. 15: P-bar(p) = sum_{c in H(p_c)} w(p_m, c) P(p_u, c) / sum_{c in H(p_c)} w(p_m, c), where p_u is the pixel colour and H(p_c) subset of M are the nearest neighbor cells of p_c (their count is not stated, ?).
- Eq. 16: w(p_m, c) = (2 - |p_m - c|_1)^2, a weighting factor based on the L1-norm between the mapped value p_m and the center of the cell c. The value 2 represents the maximum possible L1 distance between neighbors.
- Segmentation rule: a pixel is flagged as occluded when its probability is below theta_c (§5: analyzing if the probability of a pixel is below a certain threshold theta_c; with Eq. 15 the smoothed probability replaces the hard-cell value).
- Map update: the probability distribution of the map cells is recalculated using only the visible pixels of the board, only for cells with |I_c| > gamma_c; can run every frame or less often (§5).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| ARTag (Fiala 2010; no paper id registered) | "occlusion, ARTag still has a main drawback: it cannot detect" (§2); "Its main drawback is that the proposed" dictionary is "fixed to 36 bits" with at most two correctable bits (§2); the authors also state they use multiple markers to handle occlusion (as in ARTag) (§2) | no edge (no Atlas page; if one is later written, compared_with would be the candidate since both are square-binary systems) | low | Paper compares dictionary distance, bit transitions, noise, jitter against ARTag (§6.2-6.5). Chronology: ARTag 2010 < this paper 2014. |
| ARToolKitPlus (Wagner and Schmalstieg 2007; no paper id registered) | "cannot perform error correction" (§2, for its BCH markers); "improves some of the features of ARToolKit" (§2) | no edge (no Atlas page) | low | Used as a comparison system in §6.4-6.5. |
| ARToolKit (Kato and Billinghurst 1999; no paper id registered) | "very sensitive to varying lighting conditions" (§2, its fixed global threshold); "template matching approach to identify markers" (§2) | no edge (no Atlas page) | low | Background only; not an experimental baseline except through jitter text. |
| BinARyID (Flohr and Fischer 2007) | "achieves Hamming distance of one between two markers and does" not present error correction (§2) | no edge (no Atlas page) | low | Background only. |
| olson2011-apriltag | not cited. A grep of the cache for the strings April and Olson returns no hits | no edge | n/a | The paper does not mention AprilTag; sibling note olson2011-apriltag is independent (2011 < 2014 but this paper does not cite it). |

What the paper itself says about the three systems asked about, in its own words:
- ARTag: improves the robustness to lighting and partial occlusion by using an edge- based square detection method instead of a fixed threshold; includes checksum bits for error detection and correction; recommends using its dictionary markers in a specific order to maximise inter-marker distances; its dictionary is fixed to 36 bits and corrects at most two erroneous bits regardless of the distances of the markers in use (§2). Handles occlusion by tolerating small breaks in square sides and by using several markers; it cannot detect occlusion precisely (§2). In experiments, ArUco dictionaries beat ARTag's recommended order on tau-hat and bit transitions, and ARTag is more noise sensitive at low noise (§6.2-6.4).
- ARToolKitPlus: adds automatic global-threshold update from previously detected markers and binary codes with error detection and correction; the last known version uses a BCH code for 36-bit markers with minimum Hamming distance two, so it detects at most a one-bit error and corrects none; the project was halted and followed by Studierstube Tracker, not publicly available (§2). Minimum distance over all BCH markers is 2, mean bit transitions 15.0 (§6.2, §6.3).
- AprilTag: not mentioned.

# Connections

- Builds on (cited as antecedents in the paper): ARToolKit (Kato and Billinghurst 1999), ARTag (Fiala 2010), ARToolKitPlus (Wagner and Schmalstieg 2007), BinARyID (Flohr and Fischer 2007), Matrix (Rekimoto 1998); none registered in docs/papers/index.yaml (checked: only a Shu/Brunton/Fiala paper exists there, unrelated). Image-processing steps cite Suzuki-Abe, Douglas-Peucker, Otsu, Levenberg-Marquardt, EM (§4, §5).
- Enables: the ArUco library (§1); sibling note olson2011-apriltag covers a concurrent-era alternative (not cited by this paper).
- Refutes / supersedes: none stated.

# Atlas update plan

Existing pages checked: `pose-estimation`, `homography`, `pinhole-camera-model` (concepts), `puzzleboard` (mentions ArUco marker size only). There is no `aruco`, `apriltag`, `charuco` or fiducial-marker page in `content/{algorithms,models,concepts}`.

## NEW: aruco-fiducial-markers
Type: algorithm
Category: calibration-targets / fiducial markers (confirm against the schema's category list before drafting)
Primary source: this paper
Criterion: met, in the note's judgement. It is a clear method with substantive, novel technical content not on any existing page: the stochastic dictionary generator with the distance bound S*_n = 2 floor(4C/3), the dictionary-search error-correction rule, and the colour-map occlusion mask. Do not frame the page as ARTag/AprilTag comparison; use `relations[]` only once confirmed (see Stated relations; every row is no-edge for lack of pages).
- Goal: square binary fiducial markers with a configurable dictionary and pose from four corners.
- Algorithm: (a) dictionary generation, Eqs. 4-13 and Algorithm 1; (b) detection pipeline of §4 with the error-correction bound floor((tau-hat - 1)/2); (c) occlusion mask, Eqs. 14-16 (could be a short section).
- Implementation: dictionary lookup by integer key in a balanced tree, O(4 log2 |D|), correction O(4|D|); Table 3 timings; parameters theta_c, gamma_c, n_c, m_c.
- Remarks: the paper's own limits (lighting-sensitive mask, 85% occlusion tolerance); keep page about the algorithm, no benchmarks of other implementations (project memory rule).
- References: this paper as primary; any ARTag/ARToolKitPlus source only after registering and ingesting it.

## UPDATE: pose-estimation
Section: references / where it appears (optional). Fiducial markers give 2D-3D correspondences from four marker corners with a calibrated camera (§1). Add only if the new page is written; reference by slug.

# Provenance

- Abstract, §1 (p. 2280): contributions, ArUco library, motivation for configurable dictionaries and occlusion.
- §2 (pp. 2281-2282): related work on ARToolKit, Matrix, ARTag, ARToolKitPlus, BinARyID; occlusion categories (depth-, model-, colour-based); "we employ blue and green markers" for segmentation.
- §3 intro and §3.1 (p. 2282-2283): Eq. 1, Algorithm 1, Eqs. 2-3, tau^0, psi; PDF p. 4 for Algorithm 1.
- §3.2 (p. 2283): Eqs. 4-6, examples 4/5 and 1/5. PDF page 4 image confirms the sums (Eq. 5 index j = 0..n-2, denominator n - 1; Eq. 6 denominator n|D|).
- §3.3 (p. 2283): Eqs. 7-10. Note: the first sentence of §3.3 says a marker is added if its distance to the markers in the dictionary is below tau; Algorithm 1 and the closing paragraph of §3.3 say at least tau (>=), so "below" is a wording slip in the paper (note's inference). §3.1 also writes "greater than a minimum value τ" and §3.3 "above τ" for the self-distance; the >= of Algorithm 1 and the §3.3 summary is taken as operative (note's inference).
- §3.4 (p. 2284): Eqs. 11-13, Tables 1 and 2, Fig. 4. Arithmetic checks (note's inference): C for n = 2, 3, 4, 6 is 1, 2, 4, 9, and 2 floor(4C/3) = 2, 4, 10, 24, consistent with the stated 2, 4, 10 and with tau^0 = 24 in §6.2.
- §4 (pp. 2285-2286): pipeline, correction rule, complexities, ARTag/ARToolKitPlus correction comparison, example tau-hat = 12.
- §5 (p. 2286-2287): colour map, Eqs. 14-16, update rule, downsampling factor 4 (Fig. 6 text).
- §6.1 (p. 2287): Table 3, timing setup. §6.2 Fig. 7 and Fig. 8 (pp. 2287-2288). §6.3 Fig. 9 (p. 2288). §6.4 Fig. 10 (p. 2288). §6.5 Fig. 12 (p. 2289). §6.6 parameters and Figs. 13-16 (pp. 2289-2291). §7 conclusions (p. 2290).
- Figure-derived values (Figs. 7, 9, 10, 12) were read off the rendered PDF pages and are approximate.

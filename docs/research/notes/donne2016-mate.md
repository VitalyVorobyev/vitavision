---
paper_id: donne2016-mate
title: "MATE: Machine Learning for Adaptive Calibration Template Detection"
authors: ["S. Donné", "J. De Vylder", "B. Goossens", "W. Philips"]
year: 2016
url: https://biblio.ugent.be/publication/8132952/file/8132956.pdf
created: 2026-05-01
refreshed: 2026-12-22
relevant_atlas_pages: [mate-checkerboard-detector, ccdn-checkerboard-detector, ccs-camera-calibration, wu-deep-checkerboard-detector, chessboard-x-corner-detection, chess-corners]
---

# Setting

**Problem class.** Per-pixel detection of the inner corners of a planar checkerboard, as the
correspondence step of camera calibration. The detector is a small convolutional network
trained on annotated checkerboard images.

**Inputs.** Grayscale image; the first layer extends to $C > 1$ input channels (Eq. 4). Board
dimensions are not an input. The first kernel has to cover the corner under focal blur, which
ties the method to image scale: the 4000 × 3000 GoPro images are processed at half resolution
for this reason (§3.2).

**Outputs.** A single-channel response map $L_3(X)$, one value per pixel. Non-maximum
suppression and a threshold of 0.5 turn it into integer-pixel corner candidates (§3.1, §3.3).
Sub-pixel refinement (the paper points to ROCHADE and Lucchese–Mitra, §3) and checkerboard
construction are separate steps outside the paper's evaluation.

# Core idea

Three convolutions with a ReLU after each (§2, Fig. 3):

$$
\begin{aligned}
L_{1,i}(X) &= \max(W_{1,i} * X + b_{1,i}, 0), & i &= 1 \ldots 16 & \text{(1)} \\
L_{2,j}(X) &= \max\Bigl(\textstyle\sum_{i=1}^{16} a_{i,j} L_{1,i}(X) + b_{2,j}, 0\Bigr), & j &= 1 \ldots 8 & \text{(2)} \\
L_3(X) &= \max\Bigl(\textstyle\sum_{j=1}^{8} W_{3,j} * L_{2,j}(X) + b_3, 0\Bigr) & & & \text{(3)}
\end{aligned}
$$

$W_{1,i}$ is 13 × 13 (radius 6), the second layer is pointwise, and $W_{3,j}$ is 3 × 3. There is no
pooling and no stride; the output is dense. The parameter count is
$16(Cd^2 + 1) + 8(16 + 1) + (8 \cdot 3^2 + 1)$; with $C = 1$, $d = 13$ this is
2720 + 136 + 73 = 2929 (§2). A 640 × 480 image has 291,716 effective samples after border
pixels are discounted, which equals 626 × 466, i.e. a 7-pixel margin and a 15 × 15 receptive
field (the factorisation is arithmetic, not stated in the paper).

The loss is a one-sided squared difference (Eq. 5), weighted by class frequency (Eq. 6):

$$
\Phi(\vec p) = \sum_{(x,y) \in \Omega}
\begin{cases}
\frac{1}{N_P} \max(1 - L_3(X)(x,y), 0)^2 & G(x,y) = 1 \\
\frac{1}{N_N} \max(L_3(X)(x,y), 0)^2 & G(x,y) = 0
\end{cases}
$$

$G$ is the binary corner mask, $N_P$ and $N_N$ the numbers of positive and negative ground-truth
pixels. Corner responses above 1 are not penalised; the paper compares the margin to a support
vector machine. Pixels near the image border and near a ground-truth corner are ignored, which
makes training tolerant to small annotation errors; non-maximum suppression later selects one
candidate per peak (§3.1).

The network is motivated as a generalisation of circular-boundary detectors: ChESS's sum,
difference, neighbour-mean and local-mean terms can be implemented by the first layer, its
sum-, difference- and mean-responses by the second (with doubled channels, so that ReLUs form
absolute values), and its final score by the third (§2.2).

**Training data (§3.1).** 85 captured images (Logitech C930e Pro at full HD, resized to
960 × 540) with cluttered backgrounds and varied board orientation; their 90/180/270° rotations,
half of them intensity-inverted. Together: $P_\text{clean}$. $P_\text{full}$ adds radial and tangential
distortion (five parameters, uniform in [0, 0.1]) and Gaussian noise (standard deviation 0.1).
MATE* is trained on $P_\text{clean}$, MATE on $P_\text{full}$ (§3.2). Ground truth: four outer corners
marked by hand, inner corners interpolated, local convergence to the saddle point, manual check.

**Optimisation.** SGD with a momentum term (§3.1). The side studies use batches of 500,000
backpropagations, about one image: up to 1,000 iterations in the training-set-size study (Fig. 9)
and 10,000 in the kernel-radius study (§3.5). Learning rate, momentum coefficient,
initialisation and the iteration count of the two main networks are not stated.

# Claimed contributions

- C1: A corner detector that is "a convolutional neural network (CNN) trained on a large set of example chessboard images, which generalizes several existing solutions" (Abstract).
- C2: "The trained network that we evaluate is as accurate as existing techniques while offering improved execution time and increased adaptability to specific situations with little effort" (Abstract). Calibration against the tables: the time advantage holds only against ROCHADE; ChESS is faster in all four tables.
- C3: Robustness to lens distortion and sensor noise, and to perspective deformation that is not explicitly in the training set at extreme angles (Abstract; §3.3, Fig. 8).
- C4: Adaptivity: the same architecture retrained for a CMYK hexagonal calibration board (§3.6, Fig. 13; qualitative only).

The paper does not claim to be the first learned checkerboard-corner detector.

# Assumptions

1. (hard) The first kernel covers the blurred corner. Radius 6 is "more than sufficient" for the evaluated scenes (§2); larger blur or resolution needs a larger kernel or down-sampling.
2. (hard) The training set is representative of the input images; robustness to noise and distortion comes from including them in training (§2.2).
3. (soft) A single threshold suits all images. 0.5 is the default and can be moved to trade precision against recall (§3.1, Fig. 12).
4. (soft) Downstream board construction tolerates false positives. The authors use MATE rather than MATE* because their construction algorithms cope with the increase (§3.3).

# Failure regime

- **False positives and double detections of the distortion- and noise-trained network.** MATE has the highest count of both among the five methods in Tables 1–4: 40, 40, 492 and 389 false positives; 2.444, 4.147, 0.809 and 4.556 % double detections. The paper describes this as the price of fewer false negatives (§3.3).
- **Clean-trained network under distortion and noise.** MATE* misses 10.556 % of corners on GoPro, against 4.556 % for MATE (Table 4). The text says that MATE* "does not lose much accuracy over MATE on the GoPro dataset", but the table gives 1.323 px against 0.835 px.
- **Extreme skew.** MATE detects the full board at 70° and misses some corners at 80°; MATE* loses corners from 60° (Fig. 8, read from the plot).
- **Small first kernels.** Radii of 2 and 3 pixels give "an exorbitant number of false positives", up to several hundred per frame for radius 2 on GoPro (§3.5).
- **Noise-free images with known board size.** OCamCalib is better on uEye and GoPro (Tables 3–4); it needs the board dimensions and a white border (§3.3).

# Numerical sensitivity

- **Kernel radius.** Larger radii suppress false positives and lose some recall (Fig. 10); in the threshold sweep, radii 6 and 9 dominate radius 2 (Fig. 12). Processing time grows with the square of the kernel size, roughly doubling between radii 6 and 9 (Fig. 11, read from the plot).
- **Class imbalance.** 48 positives per image in the authors' training set, against 291,716 samples in the paper's 640 × 480 example; handled by the $1/N_P$, $1/N_N$ weights (§2, Eq. 6).
- **Training-set size.** More training images raise recall and admit more false positives; few images over-fit, with fewer false positives and lower recall (§3.4, Fig. 9).
- **Cost.** $(16d^2 + 191)N$ additions and multiplications and $25N$ comparisons for $N$ pixels (§2.1).

# Applicability

- Use when: corner candidates are needed without the board dimensions, under lens distortion, noise or strong skew, and a later stage removes false positives.
- Use when: a non-standard target needs a corner detector and training images can be annotated.
- Don't use when: the board dimensions are known, the board has a white border and images are noise-free; OCamCalib is more accurate there.
- Don't use when: false positives cannot be filtered downstream; MATE* or ChESS give far fewer on uEye.
- Compared against (accuracy px / complete boards / missed % / double % / false positives / ms):

| Method | uEye (Table 3) | GoPro (Table 4) |
|---|---|---|
| MATE* | 0.886 / 181 of 206 / 3.497 / 0.009 / 12 / 531 | 1.323 / 81 of 100 / 10.556 / 0.000 / 12 / 1209 |
| MATE | 1.009 / 186 of 206 / 3.065 / 0.809 / 492 / 529 | 0.835 / 86 of 100 / 4.556 / 4.556 / 389 / 1205 |
| ChESS | 0.946 / 175 of 206 / 3.398 / 0.000 / 11 / 473 | 1.389 / 80 of 100 / 5.481 / 0.222 / 56 / 1080 |
| ROCHADE | 1.510 / 186 of 206 / 2.895 / 0.000 / 1 / 6753 | 1.807 / 80 of 100 / 5.593 / 0.000 / 3 / 6688 |
| OCamCalib | 0.319 / 206 of 206 / 0.000 / 0.000 / 0 / 261 | 0.458 / 100 of 100 / 0.537 / 0.000 / 0 / 533 |

Training sets, same columns:

| Method | $P_\text{clean}$ (Table 1) | $P_\text{full}$ (Table 2) |
|---|---|---|
| MATE* | 1.009 / 104 of 104 / 0.000 / 0.000 / 0 / 246 | 0.810 / 66 of 104 / 1.162 / 0.020 / 0 / 242 |
| MATE | 1.160 / 103 of 104 / 0.020 / 2.444 / 40 / 264 | 0.999 / 81 of 104 / 0.62 / 4.147 / 40 / 246 |
| ChESS | 1.094 / 104 of 104 / 0.000 / 0.280 / 10 / 212 | 1.042 / 73 of 104 / 0.842 / 0.902 / 15 / 209 |
| ROCHADE | 1.130 / 104 of 104 / 0.000 / 0.000 / 0 / 6458 | 0.423 / 38 of 104 / 54.899 / 0.000 / 0 / 6642 |
| OCamCalib | 0.758 / 52 of 52 / 1.202 / 0.000 / 0 / 160 | 1.084 / 52 of 52 / 30.967 / 0.000 / 1 / 243 |

Evaluation protocol (§3.3): raw detections, linked to the closest ground-truth corner, correct
below 5 px. OCamCalib runs only on the non-inverted half of the training sets and self-reports
complete boards. ChESS was re-implemented in Quasar. Timing hardware is not stated.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| chess-corners | "the approach from [20] can be directly mapped onto the proposed network" (§2.2) | learned_alternative_of | high | ChESS is also a baseline in Tables 1–4 and Fig. 8. |
| rochade | "the trained neural network is able to match or outperform other, hand-designed, corner-point detectors in all tested scenarios" (§3.3) | none | — | Baseline and source of the uEye and GoPro sets. Full board detector, wider scope than MATE. |
| rufli2008-blurred | "it is hard to beat the performance of OCamCalib, which uses higher-level info" (§3.3) | none | — | Baseline that uses board-level information; no edge proposed. |
| lucchese2003-saddle | corner candidates "can be refined using sub-pixel precision approaches such as those from [14,37]" (§3) | none | — | Data flow only. |
| rosten2006-fast | FAST "is built upon machine learning foundations" (Existing Methods) | none | — | Cited as earlier use of machine learning for corner detection. |

# Connections

- Builds on: [bennett2013-chess, placht2014-rochade, rufli2008-blurred, rosten2006-fast, lucchese2003-saddle]
- Enables: [chen2023-ccdn, zhang2022-learning-based, wu2021-highly]
- Refutes / supersedes: none. CCDN (chen2023-ccdn) quotes the MATE rows of Tables 3–4 rather than retraining the network, because "the training details and the hyper parameters of MATE are not available" (CCDN §4).

# Atlas update plan

## UPDATE: mate-checkerboard-detector

Section: Architecture
- Three convolutions (13 × 13 × 16, 1 × 1 × 8, 3 × 3 × 1), no pooling, dense output, 2,929 parameters.
- Loss: class-balanced one-sided squared difference (Eq. 6). Read-out: non-maximum suppression, then threshold 0.5.

Section: Assessment
- Keep MATE and MATE* apart: MATE is the variant with many false positives, MATE* the one with few.
- State the timing result as measured: faster than ROCHADE, slower than ChESS.
- Do not state that MATE is the first learned checkerboard detector; the paper does not say so.

Section: When to choose MATE over CCDN
- MATE figures come from this paper's Tables 3–4; CCDN figures from the CCDN paper, which did not rerun MATE.

## UPDATE: ccdn-checkerboard-detector

- Class balancing and non-maximum suppression are already in MATE. CCDN's changes are depth, cross-entropy, the image-relative threshold and cluster pruning.

## UPDATE: chessboard-x-corner-detection

- MATE's output is dense; its read-out is non-maximum suppression and a fixed threshold.

# Provenance

Source: `docs/papers/.cache/donne2016-mate.pdf` (17 pages, Ghent University repository copy).

- §2, p. 3–4: layer descriptions, radius 6, Fig. 3, Eq. (1)–(3), parameter formula, 2929 parameters, 291,716 samples. P. 5: 48 positives, Eq. (4).
- §2.1, p. 5: operation counts. §2.2, p. 5: mapping of ChESS onto the layers.
- §3.1, p. 5–7: SGD and momentum, 85 images, augmentation, annotation, Eq. (5)–(6), threshold 0.5, ignored pixels, Quasar.
- §3.2, p. 7–8: definition of MATE and MATE*, uEye 1280 × 1024, GoPro 4000 × 3000 at half resolution.
- §3.3, p. 8–11: protocol, Tables 1–4, Fig. 8, discussion of OCamCalib.
- §3.4, p. 11–12: training-set size, Fig. 9. §3.5, p. 12–14: kernel radius, Fig. 10–12. §3.6, p. 14: hexagonal board, Fig. 13.

Inconsistencies inside the paper:

- §2 calls radius 6 "slightly larger than the radius in [20]" (ChESS); §3.5 says that ChESS "has the same spatial radius".
- Tables 1–2 count 104 checkerboards, while §3.1 gives 85 captured images; the relation is not explained.
- §1 says one network is trained on distorted images "with nearly no noise" and the other also on noisy images; §3.1–3.2 train MATE* on the clean set, without added distortion.

Misquotes in CCDN (chen2023-ccdn): 2939 parameters (§2.1), against 2929 here; GoPro missed rate 4.566 % (Table 2), against 4.556 % in Table 4 here.

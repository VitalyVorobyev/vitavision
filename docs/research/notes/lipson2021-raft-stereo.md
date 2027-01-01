---
paper_id: lipson2021-raft-stereo
title: "RAFT-Stereo: Multilevel Recurrent Field Transforms for Stereo Matching"
authors: ["L. Lipson", "Z. Teed", "J. Deng"]
year: 2021
url: https://arxiv.org/pdf/2109.07547
created: 2027-01-01
relevant_atlas_pages: [raft, optical-flow, stereo-rectification, convolutional-neural-network]
---

Cache edition note: the cached PDF is arXiv:2109.07547v1 (stamp "15 Sep 2021"), 10 pages without printed page numbers and without an appendix. The 3DV 2021 proceedings version was not compared. Page numbers below are PDF pages 1-10. The last line of the Table 6 caption is partly clipped on the rendered page; its wording was checked against the text layer.

# Setting

Two-view stereo on rectified pairs. Input: a left image $I_L$ and a right image $I_R$. Output: a disparity field $\mathbf d$ "giving the horizontal displacement for every pixel in $I_L$" (§3), at full input resolution after learned upsampling. Calibration parameters are needed only afterwards, to turn disparity into depth or points (§1).

Sign and direction, as far as the paper states them: the field is defined on the left image; in rectified stereo "the x-displacement is always positive" and the y-displacement is always 0 (§1); "we can typically assume that all disparities are positive" (§3.2). The estimate starts at $\mathbf d_0 = \mathbf 0$ (§3.3). The paper does not write the correspondence as $x_R = x_L - d$ or $x_R = x_L + d$, nor how $\mathbf d$ maps to the third index of the correlation volume.

# Core idea

RAFT (optical flow) is specialised to rectified stereo: the all-pairs 4D correlation volume becomes a 3D volume that correlates only pixels of the same row, and the recurrent update keeps hidden states at several resolutions so that information travels further across the image. Disparity is refined iteratively from zero with correlation lookups, then upsampled by RAFT's convex combination. Only 2D convolutions and one matrix multiplication are used, no 3D convolutions over a cost volume (§1, §3).

# Claimed contributions

The paper has no enumerated list; these are its own statements.

- C1: "Our main contribution is a new stereo network which unifies stereo and optical flow approaches." (§1)
- C2: "We introduce multi-level convolutional GRUs, which more efficiently propagate information across the image." (Abstract)
- C3: "A modified version of RAFT-Stereo can perform accurate real-time inference." (Abstract)
- C4: Better cross-dataset generalisation than existing networks when trained only on synthetic data (§1).
- C5: "ranks first on the Middlebury leaderboard, outperforming the next best method on 1px error by 29% and outperforms all published work on the ETH3D two-view stereo benchmark" (Abstract), at the time of writing.
- C6: Applies directly to megapixel images without resizing or patches; trades accuracy for time by stopping early; needs no extra loss terms (§1).

# Algorithm

## Feature and context encoders (§3.1, p. 3)

- Feature encoder, applied to both images: residual blocks and downsampling layers, output at $1/4$ or $1/8$ of the input resolution "with 256 channels, depending on the number of downsampling layers used in our experiments". Instance normalisation.
- Context encoder, applied to the left image only: identical architecture with batch normalisation instead of instance normalisation. Its features initialise the hidden state of the update operator and are injected into the GRU at each iteration.
- §4.6 mentions "specific context features for that resolution" for each GRU level.
- No layer table is printed.

## Correlation volume (§3.2, Eq. 1, p. 3)

With feature maps $\mathbf f, \mathbf g \in \mathbb R^{H\times W\times D}$ of the left and right image ($H$, $W$, $D$ here are feature-map height, width and channels):

$$
\mathbf C_{ijk} = \sum_h \mathbf f_{ijh} \cdot \mathbf g_{ikh}, \qquad \mathbf C \in \mathbb R^{H\times W\times W} \qquad (1)
$$

Dot products of feature vectors that share the row index $i$, computed as one matrix multiplication, a small fraction of runtime. Only positive disparities would be needed, but the full $W\times W$ volume is computed because matrix multiplication is highly optimised and no custom GPU kernel is needed.

Derived: the shape follows from $i \in [1,H]$, $j, k \in [1,W]$; no normalisation factor appears in Eq. 1.

## Correlation pyramid and lookup (§3.2, Figs. 1-2, pp. 2-4)

- Four levels. Each next level is average-pooled along the last dimension only, 1D, kernel 2, stride 2, giving $\mathbf C^{k+1}$ of size $H\times W\times W/2^k$. The first two dimensions keep the feature resolution, which the authors say preserves fine structures.
- Lookup operator $L_{\mathbf C}$: a 1D grid of integer offsets around the current disparity estimate, read from every level with linear interpolation, then concatenated into one feature map. Fig. 2 draws a radius $r$; no value of $r$ is given anywhere in the paper.

Derived: the four levels together hold $1 + 1/2 + 1/4 + 1/8 = 1.875$ times the entries of level 1.

## Update operator (§3.3, Fig. 3, p. 4)

Predictions $\{\mathbf d_1, \ldots, \mathbf d_N\}$ from $\mathbf d_0 = \mathbf 0$. In each iteration: lookup at the current disparity; correlation features through 2 convolutional layers; current disparity through 2 convolutional layers; these are concatenated with the context features and injected into the GRU; the new hidden state predicts the disparity update. The GRU equations are not repeated in this paper.

Multiple hidden states. RAFT updates at one fixed high resolution, where the receptive field grows slowly with the number of updates, a problem in large textureless regions. RAFT-Stereo runs GRUs at $1/8$, $1/16$ and $1/32$ of the input resolution at once, "cross-connected by using each other's hidden states as input". The highest-resolution GRU does the correlation lookup and produces the disparity update. Fig. 3 as drawn: the $1/16$ GRU receives the downsampled $1/8$ state, its own state, the upsampled $1/32$ state and a downsampled disparity; the $1/8$ GRU receives its own state, the upsampled $1/16$ state and the lookup; the $1/32$ GRU receives only its own state and the downsampled disparity. A higher-resolution variant uses $1/4$, $1/8$, $1/16$.

## Upsampling (§3.3, p. 4)

The disparity field lives at $1/4$ or $1/8$ resolution. As in RAFT, each full-resolution value is a convex combination of the $3\times3$ coarse neighbours; the weights are predicted by the highest-resolution GRU.

## Slow-Fast GRU (§3.4, p. 4; §4.6, p. 8)

A GRU update at $1/8$ takes about 4 times the FLOPs of one at $1/16$, so the low-resolution states are updated several times for each update of the $1/8$ state. In Table 6 "Slow-Fast" updates the lowest, middle and highest resolution 30, 20 and 10 times; "Regular" updates each 32 times; §4.6 says both use the same model weights.

Real-time configuration (§4.7): Slow-Fast GRUs at two levels ($1/8$ and $1/16$), a single backbone, and the authors' own bilinear sampler in CUDA because PyTorch's default one was a runtime bottleneck.

## Single and separate backbones (§4.6)

The default uses separate networks for correlation features and context features. A single backbone producing both is faster with no loss on the ablation set (Table 6) and is used in the real-time version.

## Memory-efficient correlation (§4.4, p. 6)

For high resolution the authors adapt RAFT's implementation that computes correlation features on the fly instead of storing the volume, now in 3D (referring to §3.2 of RAFT).

## Loss (§3.5, Eq. 2, p. 4)

$$
\mathcal L = \sum_{i=1}^{N} \gamma^{N-i} \, \lVert \mathbf d_{gt} - \mathbf d_i \rVert_1, \qquad \gamma = 0.9 \qquad (2)
$$

## Changes against RAFT

Differences from teed2020-raft. The first column is this paper's; the RAFT values are taken from the RAFT note, not from this paper.

| item | RAFT-Stereo | RAFT |
|---|---|---|
| correlation volume | same row only, $H\times W\times W$ (Eq. 1) | all pairs, $H\times W\times H\times W$ |
| pyramid pooling | last dimension, 1D, kernel 2 stride 2 per level | last two dimensions, kernels 1, 2, 4, 8 |
| lookup | 1D grid, linear interpolation | 2D grid, bilinear |
| hidden state | GRUs at $1/8$, $1/16$, $1/32$ (or $1/4$, $1/8$, $1/16$) | one ConvGRU at $1/8$ |
| output field | 1 component (horizontal) | 2 components |
| working resolution | $1/4$ or $1/8$ | $1/8$ |
| loss weight $\gamma$ | 0.9 | 0.8 |
| updates | 16 or 22 in training, 32 or 80 in evaluation | 12 in training, 32 (Sintel) or 24 (KITTI) at inference |
| added options | Slow-Fast schedule, shared backbone | n/a |

Kept from RAFT: feature and context encoders, correlation pyramid and lookup, GRU-based update with correlation, field and context inputs, convex upsampling (§3).

## Training (§4, pp. 4-6)

- PyTorch, two RTX 6000 GPUs, all modules from random initialisation, AdamW.
- One-cycle learning-rate schedule "with a minimum learning rate of $1e^{-4}$".
- Final models: 200k steps, batch 8, 22 disparity updates. Ablations: 100k steps, batch 6, 16 updates.
- Crops: "All RAFT-Stereo experiments were trained on random 360x720 crops (excluding benchmark submissions)".
- Augmentation in all experiments except ablations: image saturation between 0 (grey) and 1.4; the right image perturbed to simulate imperfect rectification (called vertical perturbation in §4.4); images and disparity stretched by random factors in $[2^{-0.2}, 2^{0.4}]$.
- Evaluation uses 32 updates in ablations and 80 in Table 1.
- Pre-training data: Scene Flow (§4).
- KITTI-2015 submission (§4.2): 5k iterations of fine-tuning on the KITTI training set, $320\times1000$ crops, minimum learning rate $1e^{-5}$, data augmentation.
- ETH3D (§4.3): the set is too small for training; the network is additionally fine-tuned on grey-scale Scene Flow images with gamma adjustment to imitate the often over-exposed black-and-white ETH3D images; 80 iterations at evaluation.
- Middlebury submission (§4.4): after Scene Flow pre-training, 4000 steps on $384\times1000$ crops of the 23 training pairs, batch 2, 22 updates in training and 32 at inference; no augmentation beyond stretching, saturation and vertical perturbation.

# Reported results

## Zero-shot synthetic-to-real (Table 1, p. 5)

All methods trained on Scene Flow, tested on the validation sets of KITTI-2015, Middlebury and ETH3D. Metric: percentage of pixels with end-point error above 3 px (KITTI), 2 px (Middlebury) or 1 px (ETH3D). The authors' numbers are averages of six independent training runs evaluated after 200k steps.

| Method | KITTI-15 | Middlebury full | half | quarter | ETH3D |
|---|---|---|---|---|---|
| HD3 | 26.5 | 50.3 | 37.9 | 20.3 | 54.2 |
| gwcnet | 22.7 | 47.1 | 34.2 | 18.1 | 30.1 |
| PSMNet | 16.3 | 39.5 | 25.1 | 14.2 | 23.8 |
| GANet | 11.7 | 32.2 | 20.3 | 11.2 | 14.1 |
| DSMNet | 6.5 | 21.8 | 13.8 | 8.1 | 6.2 |
| RAFT-Stereo | 5.74 | 18.33 | 12.59 | 9.36 | 3.28 |

RAFT-Stereo has the lowest error in all columns except Middlebury quarter, where DSMNet is lower.

## KITTI-2015 leaderboard (Table 2, p. 5)

Percentage of erroneous pixels, "EPE > 3.0 px" (caption), published methods only.

| Method | all | foreground | background |
|---|---|---|---|
| AcfNet | 1.89 | 3.80 | 1.51 |
| AMNet | 1.84 | 3.43 | 1.53 |
| OptStereo | 1.82 | 3.43 | 1.50 |
| GANet-deep | 1.81 | 3.46 | 1.48 |
| SUW-Stereo | 1.80 | 3.45 | 1.47 |
| GANet + DSMNet | 1.77 | 3.23 | 1.48 |
| CSPN | 1.74 | 2.88 | 1.51 |
| LEAStereo | 1.65 | 2.91 | 1.40 |
| RAFT-Stereo | 1.96 | 2.89 | 1.75 |

Second on foreground pixels; on all and background pixels its error is the highest of the methods listed.

## ETH3D two-view test leaderboard (Table 3, §4.3, p. 6)

Lower is better; bad $t$ = percentage of pixels with error above $t$ px.

| Method | bad 0.5 | bad 1.0 | bad 2.0 | AvgErr |
|---|---|---|---|---|
| HSM | 10.88 | 4.00 | 1.36 | 0.28 |
| NOSS-ROB | 10.99 | 3.30 | 1.29 | 0.31 |
| iResNet | 10.26 | 3.68 | 1.00 | 0.24 |
| AdaStereo | 10.22 | 3.09 | 0.65 | 0.24 |
| HIT-Net | 7.83 | 2.79 | 0.80 | 0.20 |
| RAFT-Stereo | 7.04 | 2.44 | 0.44 | 0.18 |

The authors rank first among published methods on each metric at submission, using synthetic training data only.

## Middlebury test leaderboard (Table 4, §4.4, p. 6)

| Method | AvgErr | MedErr | bad 0.5 | bad 1.0 | bad 2.0 | bad 4.0 |
|---|---|---|---|---|---|---|
| EdgeStereo | 2.68 | 0.72 | 55.6 | 32.4 | 18.7 | 10.8 |
| HSM-Net | 2.07 | 0.56 | 50.7 | 24.6 | 10.2 | 4.83 |
| LEAStereo | 1.43 | 0.53 | 49.5 | 20.8 | 7.15 | 2.75 |
| MC-CNN | 2.63 | 0.44 | 40.1 | 16.1 | 6.35 | 3.81 |
| LocalExp | 2.24 | 0.43 | 38.7 | 13.9 | 5.43 | 3.69 |
| CRLE | 2.25 | 0.42 | 38.1 | 13.4 | 5.75 | 3.90 |
| HITNet | 1.71 | 0.40 | 34.2 | 13.3 | 6.46 | 3.81 |
| NOSS-ROB | 2.08 | 0.42 | 38.2 | 13.2 | 5.01 | 3.46 |
| RAFT-Stereo | 1.27 | 0.26 | 27.7 | 9.37 | 4.74 | 2.75 |

bad columns in percent; the table does not print the unit of AvgErr and MedErr. Derived: 29% (Abstract) is 13.2 to 9.37 on bad 1.0; the "26% reduction" on bad 2.0 over "the next best end-to-end deep learning method" (§4.4) is HITNet's 6.46 to 4.74. Fig. 5 compares disparity maps with LEAStereo and HITNet. The authors state that RAFT-Stereo outputs full resolution ($1900\times3000$) while 33 of the remaining 34 best leaderboard methods upsample from half resolution.

## Additional synthetic training data (Table 5, §4.5, p. 7)

Falling Things (61.5K stereo pairs), Tartan Air (296K), Sintel-Stereo (2.1K), balanced to equal shares; two runs averaged; model with a single hidden state, random cropping and vertical perturbation only. The table does not print the error threshold.

| Scene Flow | Falling Things | Tartan Air | Sintel | ETH3D | KITTI-15 | Middlebury (full) |
|---|---|---|---|---|---|---|
| yes | - | - | - | 4.44 | 6.37 | 23.40 |
| - | yes | - | - | 26.93 | 6.13 | 25.39 |
| - | - | yes | - | 4.62 | 5.87 | 26.28 |
| yes | yes | - | - | 25.2 | 5.88 | 20.95 |
| yes | yes | yes | - | 7.65 | 5.76 | 20.65 |
| yes | yes | yes | yes | 5.65 | 5.62 | 21.99 |

No one combination is best on all three sets.

## Ablations, run time and parameters (Table 6, p. 8)

1 px error (percent) on the held-out FlyingThings3D test set, which the authors used for all design decisions of the zero-shot and real-time experiments; 100k steps on $320\times720$ Scene Flow crops with vertical perturbation as the only augmentation; two runs averaged. Runtimes on $1248\times384$ images (KITTI resolution). Underlined settings are those of the final model.

| Experiment | Setting | Error | Runtime (s) | Parameters |
|---|---|---|---|---|
| GRU levels | 3 (final) | 9.40 | 0.132 | 11.23M |
| | 1 | 9.64 | 0.091 | 9.46M |
| Backbone | single | 9.37 | 0.121 | 10.75M |
| | separate (final) | 9.40 | 0.132 | 11.23M |
| Resolution | 1/4 (final) | 7.92 | 0.338 | 11.12M |
| | 1/8 | 9.40 | 0.132 | 11.23M |
| Slow-Fast | regular (final) | 9.40 | 0.132 | 11.23M |
| | slow-fast | 9.98 | 0.063 | 11.23M |
| Collapsed cost volume | RAFT | - | 0.224 | 5.26M |
| | RAFT-Stereo | - | 0.132 | 11.23M |

Derived reading: the rows with 9.40 / 0.132 s / 11.23M are one baseline (3 levels, separate backbones, $1/8$, regular). The final model uses $1/4$, so its figures are those of the $1/4$ row (7.92, 0.338 s, 11.12M), not 0.132 s.

- $1/4$ resolution "uses approximately 4x as much GPU memory" and generalises significantly better (§4.6). It is obtained by a smaller stride in the extractors and a proportionally smaller upsampling mask.
- The two extra GRU levels cost 1.77M parameters and 0.041 s (derived from the first two printed rows). In the official code the 1-level configuration still instantiates modules it never uses: 9.46M are allocated and 5.29M receive gradients, so 1.77M understates the cost of the extra levels (see "Official code").
- Apart from the 256 channels of the encoder output the paper gives no layer widths, so the parameter counts cannot be recomputed from it; the official code reproduces them (see "Official code").

## Real time (§4.7, Fig. 6, p. 8)

26 FPS on $1248\times384$ images with the real-time configuration, with 5.91 D1 error (percent) on KITTI-2015 in the zero-shot setting, against 6.5 for DSMNet. The axis of Fig. 6 defines this D1 as "% EPE > 3px", without a relative bound. Fig. 6 (log FPS axis, values read from the plot): base RAFT-Stereo about 3.4 FPS at 5.74; real-time about 26 FPS; DSMNet about 0.65 FPS; GANet about 0.55 FPS at 11.7; EdgeStereo about 3.1 FPS at 12.5; PSMNet about 2.5 FPS at 16.3.

## Memory (derived)

The paper prints no memory figure. For one correlation pyramid in 32-bit floats at $1/4$ resolution: a $1248\times384$ input gives $96\times312\times312\times1.875$ values (about 70 MB); a $3000\times1900$ input gives $475\times750\times750\times1.875$ (about 2.0 GB). Feature maps, hidden states and activations are not included.

# Official code

`https://github.com/princeton-vl/RAFT-Stereo` (Abstract). It is the only code repository the paper names; no commit or licence is stated.

State on GitHub (API, 2027-01-01): exists, not a fork, not archived, `LICENSE` is MIT, head of `main` is `6e93ed2169bd858dbb43033988563f3b0bb49506` (2026-08-03).

Read or run at that commit. These are properties of the code, not statements of the paper:

- Sign and index: the network regresses $x_R - x_L = -d$ (the data loader stacks `-disp` and zeros as the target flow), starting from zero. The volume is indexed [row, left column, right column], so a disparity $d$ at feature resolution is read at $k = j - d$ of Eq. 1 (confirmed on synthetic shifted features).
- The correlation is divided by $\sqrt D$, which Eq. 1 does not have.
- Lookup radius 4, so 9 samples on each of 4 levels, 36 channels. Hidden and context widths 128.
- The $1/32$ GRU receives the pooled $1/16$ state; neither coarse GRU receives the disparity, unlike Fig. 3.
- The update gradient is stopped through the current disparity; gradient norm clipped to 1.0; maximum learning rate $2\times10^{-4}$ and weight decay $10^{-5}$ by default.
- The loss weight is $\gamma^{15/(N-1)}$ in place of $\gamma$, which equals Eq. 2 only for $N = 16$.
- Parameters, counted by building the models: 11.23M (base, $1/8$), 9.46M (1 level), 10.75M (shared backbone), 11.12M ($1/4$), the four counts of Table 6 for RAFT-Stereo. Ten Slow-Fast iterations run the GRUs 30, 20 and 10 times, as in §4.6.
- The README runs the real-time model with 7 iterations; the paper does not give this number.

# Assumptions

1. The pair is rectified: matches lie on the same row (hard; §1, Eq. 1). Training adds a perturbation of the right image to cope with imperfect rectification, as found in ETH3D and Middlebury (§4); the tolerated vertical error is not quantified.
2. Disparities are positive (§1, §3.2).
3. Synthetic pre-training data with dense ground truth.
4. Enough GPU memory for a $H\times W\times W$ volume at $1/4$ or $1/8$ resolution, or use of the on-the-fly correlation.

# Failure regime

- The paper has no failure analysis.
- A single-resolution update operator has a receptive field that grows slowly with iterations, which the authors call problematic for large textureless regions; the multilevel GRU is their remedy (§3.3). The measured effect in Table 6 is 9.64 to 9.40 on FlyingThings3D.
- Training data choice changes the zero-shot error strongly, for example ETH3D 26.93 when trained on Falling Things only (Table 5).
- On KITTI-2015 background and all pixels it is behind the listed published methods (Table 2).
- $1/8$ resolution is faster and less accurate than $1/4$ (Table 6).

# Numerical sensitivity

- Eq. 1 is an unnormalised dot product (derived from the equation); feature normalisation comes only from the encoder's instance normalisation.
- Accuracy grows with the number of updates: the authors note a gain on the ETH3D validation set from many iterations, which cost no extra memory (§4.3). The paper gives no table of error against iteration count.
- Gradient clipping, weight decay, precision and gradient handling through $\mathbf d$ between iterations are not discussed.

# Applicability

- Use when: rectified pairs, high resolution, and no labelled data from the target domain.
- Use the real-time configuration when about 26 FPS at KITTI resolution matters more than the last accuracy.
- Don't use when: the pair is not rectified (use an optical flow method; Table 6 compares only runtime and parameters with RAFT, not accuracy).
- Compared against: HD3, gwcnet, PSMNet, GANet, DSMNet, LEAStereo, HITNet, CSPN, AcfNet and others (Tables 1-4), RAFT (Table 6).

# Not stated

- The lookup radius $r$.
- The relation between $\mathbf d$, the sign of the image-coordinate shift and the index $k$ of Eq. 1.
- Layer tables of the encoders, GRUs and output heads; hidden-state and context channel counts; how context features at the three scales are produced.
- GRU equations and the formula of the convex upsampling (left to RAFT).
- The GPU used for the runtimes (two RTX 6000 are named for training only), the number of updates behind the 26 FPS figure, and which configuration and iteration count the blue point of Fig. 6 is.
- Memory in absolute terms.
- Maximum learning rate of the schedule, weight decay, gradient clipping.
- Size of the right-image perturbation.
- Scene Flow subsets and pass used for pre-training.
- Batch size of the KITTI fine-tuning and which KITTI years it uses; learning rate of the Middlebury fine-tuning.
- Accuracy of the real-time configuration on Middlebury and ETH3D.

# Suspected misprints and contradictions

1. §3.4: Slow-Fast reduces runtime "from 0.132s to 0.05s, a 52% decrease". Reason: Table 6 gives 0.063 s, and 0.132 to 0.063 is 52% (0.05 would be 62%). 0.063 s is the consistent value.
2. §3.4 says "we train a version" that updates the coarse states more often; §4.6 says Slow-Fast and Regular use the same model weights.
3. §3.2: "The kth level of the pyramid is constructed from the volume at level k"; it must be level $k+1$ from level $k$, as the rest of the sentence ($\mathbf C^{k+1}$) shows.
4. Fig. 2 draws three pyramid levels; the text and Fig. 1 have four (the figure may be schematic).
5. §4: all experiments except benchmark submissions use $360\times720$ crops; Table 6 says the ablations use $320\times720$. The official code defaults to $320\times720$, and the README command for the final model does not override it, so the $360$ has no support there.
6. §4.3: "bad 1-pixel error ... of 2.44, outperforming the next best result of 2.69 by 9.3%". Reason: Table 3 has no 2.69; the next best bad 1.0 there is 2.79 (HIT-Net), a 12.5% difference. The leaderboard value or the table is out of date.
7. §4.3 calls the results in "table 1 and in table 3" validation results; Table 3 is the test leaderboard.
8. §4.4 says the model can output full-resolution "dense optical flow" for $1900\times3000$; disparity is meant.
9. Fig. 3 draws no input from the $1/16$ state into the $1/32$ GRU, while §3.3 and the caption describe exchange between adjacent resolutions. The official code has this input.
10. Table 2 defines the KITTI-2015 error as EPE > 3.0 px only. The KITTI 2015 benchmark's D1 definition also has a relative 5% bound; the benchmark page (cvlibs.net, read 2027-01-01) calls a pixel correct if the error is below 3 px or below 5%, and leaderboard values (Table 2) come from that server. The zero-shot values (Table 1, Fig. 6) use the 3 px bound alone, as their caption and axis say and as `evaluate_stereo.py` computes.
11. Fig. 6 pairs the base model's 5.74 error, which is the Table 1 value obtained with 80 updates (§4), with about 3.4 FPS (0.29 s). Table 6 gives 0.338 s (3.0 FPS) for the $1/4$ model with 32 updates, so 5.74 and 3.4 FPS cannot be one documented run.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| raft (teed2020-raft) | "a new deep architecture for rectified stereo based on the optical flow network RAFT" (Abstract); "The overall design is based on RAFT" (§1) | raft `feeds_into` the new raft-stereo page | high | Different task (stereo against flow), RAFT's design as named building block, 2020 before 2021. Authored on `raft`. Not `extended_by`: the task changes. |
| kendall2017-gcnet (no page yet) | "GCNet[19] was one of the first papers to propose this approach" (§2); "RAFT-Stereo uses only 2D convolutions and a lightweight cost volume" against 3D networks (§1) | none | medium | The paper reports no number against GC-Net; the contrast is with the 3D-convolution family as a whole. |
| HITNet, DSMNet, LEAStereo, PSMNet, GANet (not registered) | HITNet needs extra loss terms and keeps a full-resolution prediction (§2); DSMNet "still uses 3D convolutions" (§2); numbers in Tables 1-4 | none (no id, no page) | high | Peers at that time. |
| hirschmuller2008-sgm (no page) | 3D convolutions "aim to act as a differentiable approximation to classical filtering algorithms such as SGM" (§2) | none | high | A statement about other networks. |

# Connections

- Builds on: teed2020-raft (design, lookup, convex upsampling, memory-efficient correlation), ioffe2015-batchnorm and instance normalisation (encoders).
- Related work it cites: kendall2017-gcnet, yao2018-mvsnet (among 3D cost-volume networks, §1), hirschmuller2008-sgm.
- Enables: none stated.
- Refutes / supersedes: none stated.

# Atlas update plan

No stereo-matching page exists in `content/`. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: raft-stereo
Type: model
Category: depth (stereo)
Primary source: this paper
- Motivation: one recurrent design for flow and rectified stereo, without 3D convolutions; generalisation from synthetic data (§1).
- Architecture: encoders (§3.1) → row-wise correlation (Eq. 1) and 1D pyramid (§3.2) → multilevel GRU (§3.3, Fig. 3) → convex upsampling. Prerequisites: `convolutional-neural-network`, `stereo-rectification`.
- Training: Eq. 2 with $\gamma=0.9$; Scene Flow, then benchmark-specific fine-tuning (§4).
- Assessment: zero-shot Table 1 (DSMNet better on Middlebury quarter); ETH3D and Middlebury first at submission; KITTI-2015 mixed (Table 2); runtime with the $1/4$ against $1/8$ distinction (Table 6); hardware of runtimes not stated.
- Implementations: official repository `princeton-vl/RAFT-Stereo`; commit `6e93ed2169bd858dbb43033988563f3b0bb49506`, MIT (verified 2027-01-01).

## UPDATE: raft
Section: relations (only if confirmed) and Assessment
- RAFT-Stereo restricts the correlation volume to rows and adds multilevel GRUs (Abstract, §3); Table 6 gives 0.224 s and 5.26M for RAFT against 0.132 s and 11.23M for the $1/8$ RAFT-Stereo at $1248\times384$.

## UPDATE: optical-flow
Section: Where it appears
- At most one sentence: rectified stereo is the case with zero vertical displacement, which RAFT-Stereo uses to reduce RAFT's 4D volume to 3D (§1, §3.2).

# Provenance

- Claims, code URL, sign statements: Abstract, §1, p. 1; Fig. 1 and contributions, p. 2.
- Related work: §2, pp. 2-3.
- Encoders, Eq. 1, pyramid, lookup: §3.1-3.2, p. 3; Fig. 2, p. 4.
- Update operator, multilevel GRU, Fig. 3, upsampling, Slow-Fast, Eq. 2: §3.3-3.5, p. 4.
- Implementation and training schedule: §4, pp. 4-5. Zero-shot: Table 1, §4.1, p. 5. KITTI: Table 2, §4.2, p. 5.
- ETH3D: §4.3, Table 3, p. 6; Fig. 4, p. 5. Middlebury: §4.4, Table 4, p. 6; Fig. 5, p. 7.
- Synthetic data: §4.5, pp. 6-7, Table 5, p. 7. Ablations: §4.6, pp. 7-8, Table 6, p. 8.
- Real time: §4.7, Fig. 6, p. 8. Conclusion: §5, p. 8. References: pp. 9-10.

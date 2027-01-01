---
paper_id: doersch2023-tapir
title: "TAPIR: Tracking Any Point with per-frame Initialization and temporal Refinement"
authors: ["C. Doersch", "Y. Yang", "M. Vecerik", "D. Gokay", "A. Gupta", "Y. Aytar", "J. Carreira", "A. Zisserman"]
year: 2023
url: https://arxiv.org/pdf/2306.08637
created: 2027-01-01
relevant_atlas_pages: [optical-flow, raft, resnet]
---

Cache edition note: the cached PDF is arXiv:2306.08637v2 (30 Aug 2023), 19 pages: main text pp. 1-11, references pp. 11-14, appendices A-D pp. 14-19. The ICCV 2023 version was not compared. Page, section, table and equation numbers below are those of this file. Bracketed numbers such as [13] are the paper's own reference numbers.

# Setting

"Tracking Any Point" (TAP), a formulation taken from [13] (TAP-Vid): given a video and (potentially dense) query points on solid surfaces, output where each point is in every other frame in which it is visible, and say in which frames it is not (§1).

- Input: a video of $T$ frames, $H \times W$, and a query point (a location in one frame) (§3).
- Output per query and per frame $t$: a 2-D location $p_t = (x_t, y_t)$, a probability $o_t$ that the point is occluded, and a probability $u_t$ that the estimated location is not accurate (§3, §3.1).
- Training and evaluation resolution: $256 \times 256$ (§5). Higher resolutions use the procedure of §4.
- Training data: synthetic only (Kubric) (§5).
- The whole video is processed at once; the layers are convolutional in time (§1).

# Core idea

Two stages (§1, §3). First, a matching stage compares the query feature with every feature of each frame independently (a cost volume) and turns the result into an initial position, occlusion and uncertainty per frame, with no temporal continuity, so that a point can be found again after an occlusion. Second, an iterative refinement compares the query feature with features in a small neighbourhood of the current track at several resolutions and lets a depthwise-convolutional network over time update position, occlusion, uncertainty and the query feature itself. Both stages depend mostly on dot products between features, not on the features alone, which the authors give as a guard against overfitting to synthetic features (§3). The matching stage follows TAP-Net [13], the refinement follows PIPs [20] (§1, §2).

# Claimed contributions

The paper's own list (§1, p. 2):

- C1: "We propose a new model for long term point tracking, bridging the gap between TAP-Net and PIPs."
- C2: "We show that the model achieves state-of-the-art results on the challenging TAP-Vid benchmark, with a significant boost on performance."
- C3: "We provide an extensive analysis of the architectural decisions that matter for high-performance point tracking."
- C4: "We provide a proof-of-concept of video prediction enabled by TAPIR's high-quality trajectories."
- C5: after analysing components, "careful tuning of hyperparameters across entire method" to release the best-performing model (github.com/deepmind/tapnet).

§1 also names three design decisions: coarse-to-fine; fully convolutional in time; a self-supervised estimate of the model's own position uncertainty.

# What comes from TAP-Net and from PIPs

The descriptions of both prior methods are this paper's.

- TAP-Net [13]: global search on every frame independently, robust to occlusion, but it ignores the continuity of video and gives "jittery, unrealistic tracks" (§1). TAPIR takes from it the cost-volume initialization, the TSM-ResNet-18 feature network for both stages, end-to-end training and the relative scaling of the position and occlusion losses (§3.1, §3.2 "Discussion", §C.1).
- PIPs [20]: refinement by local search around an initial track with smoothing over time; it processes a video sequentially in fixed chunks (8 frames, §3.2), each initialized from the output of the last, which "struggles with occlusion and is difficult to parallelize" (§1). PIPs needs about 1 month on one V100 GPU for TAP-Vid-Kinetics, roughly 30 minutes per 10-second clip, with the open-source chaining code (§1, §5.3). TAPIR takes from it the multi-scale local score maps and the iterative updates; the depthwise-convolution network is modelled on the MLP-Mixer that PIPs uses (§3.2).
- PIPs trains at feature stride 8 and switches to stride 4 only at test time; the authors say this introduces a train/test gap and train with stride 4 (§3.2).

Table 1 (p. 3):

| | TAP-Net | PIPs | TAPIR |
|---|---|---|---|
| Per-frame initialization | yes | no | yes |
| Fully convolutional in time | yes | no | yes |
| Temporal refinement | no | yes | yes |
| Multi-scale feature | no | yes | yes |
| Stride-4 feature | no | test time only | yes |
| Parallel inference | yes | no | yes |
| Uncertainty estimate | no | no | yes |
| Parameters | 2.8 M | 28.7 M | 29.3 M |

The "simple combination" used in ablations (§3.2 "Discussion", Fig. 3 centre) is TAP-Net initialization followed by PIPs-style chunked MLP-Mixer refinement, without chaining. Relative to it TAPIR adds the depthwise-convolutional update network (no fixed sequence length) and the uncertainty estimate.

# Matching stage (§3.1, §C.1)

**Features (§C.1, main experiments).** A TSM-ResNet-18 [33] as in TAP-Net: time shifting in the first two blocks, dilated convolutions instead of striding in later blocks, giving a stride-8 grid. Outputs of unit 2 (stride 8) and unit 0 (stride 4) are used, both normalized across channels. The stride-8 map is $F \in \mathbb{R}^{T \times H/8 \times W/8 \times C}$ (§3.1).

**Cost volume.** The query feature $F_q$ is bilinearly interpolated from $F$ at the query location. For each frame its dot product with every feature gives a volume of shape $H/8 \times W/8 \times 1$ per query (§3.1). Derived: $32 \times 32$ at $256 \times 256$.

**Post-processing ConvNet (§C.1).** A convolution with 16 channels and ReLU gives an embedding $e$; a second convolution to one channel gives the position heatmap. A strided convolution on $e$ (32 channels), ReLU, global spatial average pooling and an MLP (256 units, ReLU, projection to 2 units) give the two logits $o^0_t$ (occlusion) and $u^0_t$ (uncertainty). Kernel sizes are not stated.

**Spatial soft argmax (§3.1).** Softmax over space; all heatmap values "too far from the argmax position" are set to zero; the output $p^0_t$ is the average of the cell positions weighted by the remaining values. The thresholding is meant to suppress spurious matches and to stop the network averaging between several matches. The radius is not stated. The authors note that the initialization alone struggles to localize to better than a few pixels at the original resolution because of the 8-pixel stride.

## Uncertainty and visibility (§3.1)

Motivation given: in Average Jaccard a prediction at a wrong location for a visible point counts both as a false positive and as a false negative, so a wrong location is worse than a wrong "occluded". The occlusion branch therefore outputs a second logit, the probability $u_t$ that the prediction is farther than a threshold $\delta$ from the ground truth, even if the model says the point is visible.

Loss for one frame, applied to $(p^0_t, o^0_t, u^0_t)$ and to every refinement output; hats denote ground truth except on $\hat u_t$, which is a target computed from the model's own output:

$$
\mathcal{L}(p_t, o_t, u_t) = \mathrm{Huber}(\hat p_t, p_t)\,(1-\hat o_t) + \mathrm{BCE}(\hat o_t, o_t) + \mathrm{BCE}(\hat u_t, u_t)\,(1-\hat o_t) \tag{1}
$$

$$
\hat u_t = \begin{cases} 1 & \text{if } d(\hat p_t, p_t) > \delta \\ 0 & \text{otherwise} \end{cases}
$$

$d$ is the Euclidean distance; $\hat o_t \in \{0,1\}$; $o_t$ and $u_t$ pass through sigmoids. Position and uncertainty terms are switched off on frames whose ground truth is occluded.

At test time the point is output as visible if

$$
(1 - u_t)\,(1 - o_t) > 0.5 .
$$

Weights and thresholds: the paper prints no numerical loss weights; it uses "the same relative scaling of the Huber and BCE as in TAP-Net", and the uncertainty loss is weighted like the occlusion loss (§C.1). The Huber transition point is not stated. $\delta$ is not stated for the main model; the released model uses an "expected distance threshold" of 6 (§6; unit not stated).

# Refinement (§3.2, §C.1)

Each iteration $i$ computes residuals $(\Delta p^i_t, \Delta o^i_t, \Delta u^i_t, \Delta F_{q,t,i})$, added to position, occlusion, uncertainty and query feature. $\Delta F_{q,t,i}$ has shape $T \times C$, so after the first iteration each frame uses a slightly different query feature.

**Local score maps.** For each frame, a $7 \times 7$ patch of dot products centred at the current position, on each of $L$ pyramid levels, giving $7 \cdot 7 \cdot L$ values (§3.2):

- level 0: on the 64-channel stride-4 feature map, with its own query feature interpolated from that map;
- levels 1 to $L-1$: the stride-8 features $F$ average-pooled to stride $8 \cdot 2^{l-1}$, compared with $F_q$.

Derived: with $L = 5$ the strides are 4, 8, 16, 32 and 64. $L = 5$ in most experiments, to match PIPs; the released model uses $L = 3$ (§5, §6).

**Input of the update network.** A tensor of shape $T \times (C + K + 4)$: $C$ query-feature channels, $K = H' W' L$ flattened score values ($H' = W' = 7$), and 4 values for position, occlusion and uncertainty (§3.2). $o^i_t$ and $u^i_t$ enter as raw logits and $F_{q,t,i}$ unmodified; in the higher-resolution versions $F_{q,t,i}$ is the concatenation of the 64-channel and the 256-dimensional features (§C.1). From $p^i_t$ the temporal mean of $x$ and of $y$ over the whole segment is subtracted, occlusion ignored, so that the input is roughly invariant to a spatial shift of the whole video up to truncation of the score maps (PIPs subtracts the initial estimate per chunk instead) (§C.1). Derived, for $L = 5$: $C = 320$, $K = 245$, 569 input channels.

**Network (§3.2, §C.1).** Linear projection to 512 channels per frame; 12 blocks, each a $1 \times 1$ convolutional residual unit followed by a depthwise residual unit (temporal); projection back to the output size. Each unit is: convolution raising the per-frame dimension to 2048, GeLU, convolution back to 512, residual add. For the depthwise unit, four depthwise convolutions run in parallel on the same input, then GeLU, then a second depthwise convolution on each, and the four outputs are summed, so that each output channel only receives its own input channel. Temporal kernel size and padding are not stated. The network replaces the PIPs MLP-Mixer (cross-channel layers become $1 \times 1$ convolutions, within-channel layers depthwise convolutions) and runs on sequences of any length.

**Iterations.** The same parameters are reused at every iteration, with loss (1) on every output, each iteration weighted like the initialization (§3.2). Training and testing use the same number of iterations (§5.3); 4 in all experiments outside Table 7.

# Training data (§3.3, §C.2)

- Kubric MOVi-E [17]: realistic renderings of objects falling onto a flat surface. The camera moves but always looks at one point at the centre of the workspace, so static parts of the scene rotate about it in the image; models trained on it "tend to fail on real-world videos with panning" (§3.3). The observed symptom was failure on background points that left the image early (§C.2).
- "Panning MOVi-E": the look-at point moves on a random linear trajectory. Start point $a$ in a sphere of radius 4 units (workspace), above the ground, at most 1 unit high; a "travel through" point $b$ in a sphere of radius 1 unit at the centre, above the ground; end point $c = b + \gamma (b - a)$ with $\gamma$ random in $[0, 0.5]$. The look-at point runs from $a$ to $c$ or from $c$ to $a$ with probability 50 % each. The camera centre starts 6 to 12 units from the workspace centre. 100K training videos; all other parameters as in Kubric (§C.2). §3.3 states the constraint on both end points as less than 1.5 units above the ground and within a radius of 4 units.

# Training settings

Main experiments (§5 "Implementation Details", §C.1):

- 50,000 steps; cosine learning-rate schedule, peak $1 \times 10^{-3}$, 1,000 warm-up steps.
- 64 TPU-v3 cores, four 24-frame videos per core per step.
- AdamW, $\beta_1 = 0.9$, $\beta_2 = 0.95$, weight decay $1 \times 10^{-2}$.
- Cross-replica batch normalization in the backbone only (the released model uses instance normalization).
- 256 query points per video, Kubric default sampling. Refinement is run on only 32 query points per batch, resampled at every iteration, because all points ran out of memory "with a batch size of 4" (§C.1).

# Released (open-source) model (§6, Table 8)

Differences from the paper's main model, chosen by "more detailed hyperparameter tuning":

- Backbone: a single-frame ResNet-style network (Pre-ResNet18 without the max-pooling layer), four layers of widths [64, 128, 256, 256], 2 blocks each, strides [1, 2, 2, 1]. Pyramid features come from ResLayer2 (64×64) and ResLayer4 (32×32) on a 256×256 image; the high-resolution feature has 128 channels instead of 64. Instance normalization. The authors report about 1 % overall gain on DAVIS and Kinetics from these changes.
- Softmax temperature 20.0 ("marginally better than 10.0"); $L = 3$; 4 iterations; distance threshold 6.
- 50,000 steps, batch 8 per TPU device, 1,000 warm-up steps, base learning rate 0.001, cosine schedule, weight decay 0.1, AdamW.
- Two checkpoints, trained on the public MOVi-E and on the panning set. The authors say the public-Kubric one may be suboptimal with moving cameras, particularly for points that leave the frame.

AJ (Table 8; query mode not stated; derived: probably strided, because the text compares it with the main model and 62.4 on DAVIS lies near the strided 61.3, not the query-first 56.2):

| | Kinetics | DAVIS | RGB-Stacking | Kubric |
|---|---|---|---|---|
| TAPIR tuned (MOVi-E) | 60.2 | 62.9 | 73.3 | 88.3 |
| TAPIR tuned (Panning Kubric) | 58.2 | 62.4 | 69.1 | 85.8 |

# High-resolution videos (§4, §5.2)

Running the per-frame initialization on a large grid is "likely to lead to false positives", since the model is tuned to discriminate among $32 \times 32$ features. Instead: an image pyramid from $256 \times 256$ to the original resolution, logarithmically spaced, at most a factor 2 between levels. Initialize at $256 \times 256$, then run the refinement at every level with the same number of iterations. Each level takes the position from the previous one; occlusion and uncertainty are re-initialized from the track initialization (otherwise the model becomes overconfident). The final output is the average over all refinement resolutions.

Table 4 (videos resized to at most 1080×1920 for DAVIS and 720×1280 for Kinetics; 8 TPU-v3 devices, each with a subset of frames):

| | Kinetics AJ / $\delta$ / OA | DAVIS AJ / $\delta$ / OA |
|---|---|---|
| TAPIR 256×256 | 57.2 / 70.1 / 87.8 | 61.3 / 73.6 / 88.8 |
| TAPIR Hi-Res | 60.0 / 72.1 / 86.7 | 65.7 / 77.6 / 86.7 |

Position accuracy rises, occlusion accuracy falls; the authors suggest large context helps with occlusion.

# Evaluation protocol and metrics

Benchmark: TAP-Vid [13] (§5): DAVIS (complex motion, large scale changes), Kinetics (over 1000 labelled YouTube videos, with cuts and camera shake), RGB-Stacking (synthetic robotics, large textureless regions), Kubric MOVi-E (has a validation set used for comparison).

Metrics as this paper words them (Table 2 caption):

- $<\delta^x_{avg}$: "the fraction of points unoccluded in the ground truth, where the prediction is within a threshold, ignoring the occlusion estimate".
- OA (occlusion accuracy): "the accuracy of predicting occlusion".
- AJ (Average Jaccard): "considers both position and occlusion accuracy". It uses 5 thresholds, each half the next (§5.1), and a wrong location counts as both a false positive and a false negative (§3.1).

The paper does not give the five threshold values, the Jaccard formula, or the averaging over points and videos. (`karaev2024-cotracker` §4, following TAP-Vid, states the thresholds as 1, 2, 4, 8 and 16 pixels at $256 \times 256$; that is a statement of that paper, and it gives no Jaccard formula either. The definitions are in `doersch2022-tap-vid` §4.3: thresholds 1, 2, 4, 8, 16 px at $256 \times 256$; Jaccard = TP / (TP + FP + FN). Cite that paper for them.)

Query modes (§5.1):

- **strided** (Table 2, the main one): query points sampled from the ground-truth tracks once every 5 frames, so one trajectory is queried several times;
- **query first** (Table 3): only the first point of each trajectory; the authors call these points slightly harder because more frames lie between query and target.

Model selection: all training is on Kubric; the best model was selected "primarily by observing DAVIS", with no automated evaluation for tuning or selection on any data set (§5). DAVIS numbers are therefore not from a held-out set. (`doersch2022-tap-vid` §4.3 itself recommends DAVIS as the validation set and the other sets for testing only.)

# Results

Table 2, strided, 256×256 (AJ / $<\delta^x_{avg}$ / OA):

| Method | Kinetics | Kubric | DAVIS | RGB-Stacking |
|---|---|---|---|---|
| COTR [29] | 19.0 / 38.8 / 57.4 | 40.1 / 60.7 / 78.55 | 35.4 / 51.3 / 80.2 | 6.8 / 13.5 / 79.1 |
| Kubric-VFS-Like [17] | 40.5 / 59.0 / 80.0 | 51.9 / 69.8 / 84.6 | 33.1 / 48.5 / 79.4 | 57.9 / 72.6 / 91.9 |
| RAFT [67] | 34.5 / 52.5 / 79.7 | 41.2 / 58.2 / 86.4 | 30.0 / 46.3 / 79.6 | 44.0 / 58.6 / 90.4 |
| PIPs [20] | 35.3 / 54.8 / 77.4 | 59.1 / 74.8 / 88.6 | 42.0 / 59.4 / 82.1 | 37.3 / 51.0 / 91.6 |
| TAP-Net [13] | 46.6 / 60.9 / 85.0 | 65.4 / 77.7 / 93.0 | 38.4 / 53.1 / 82.3 | 59.9 / 72.8 / 90.4 |
| TAPIR (MOVi-E) | 57.1 / 70.0 / 87.6 | 84.3 / 91.8 / 95.8 | 59.8 / 72.3 / 87.6 | 66.2 / 77.4 / 93.3 |
| TAPIR (Panning MOVi-E) | 57.2 / 70.1 / 87.8 | 84.7 / 92.1 / 95.8 | 61.3 / 73.6 / 88.8 | 62.7 / 74.6 / 91.6 |

Table 3, query first (AJ / $<\delta^x_{avg}$ / OA):

| Method | Kinetics | DAVIS | RGB-Stacking |
|---|---|---|---|
| TAP-Net | 38.5 / 54.4 / 80.6 | 33.0 / 48.6 / 78.8 | 53.5 / 68.1 / 86.3 |
| TAP-Net (Panning MOVi-E) | 39.5 / 56.2 / 81.4 | 36.0 / 52.9 / 80.1 | 50.1 / 65.7 / 88.3 |
| TAPIR (MOVi-E) | 49.6 / 64.2 / 85.2 | 55.3 / 69.4 / 84.4 | 56.2 / 70.0 / 89.3 |
| TAPIR (Panning MOVi-E) | 49.6 / 64.2 / 85.0 | 56.2 / 70.0 / 86.5 | 55.5 / 69.7 / 88.0 |

The COTR, Kubric-VFS-Like, RAFT and TAP-Net rows equal Table 3 of `doersch2022-tap-vid` (derived by comparison), where the COTR Kinetics values are marked as measured on a subset; that mark is missing here. Only the PIPs Kinetics row differs (35.1 / 54.8 / 77.1 there).

The authors' reading of Table 2 (§5.1): +10.6 AJ points over the best prior model on Kinetics (TAP-Net), +19.3 on DAVIS (PIPs), +6.3 on RGB-Stacking (MOVi-E model); most of the gain comes from the model, not the new data set. The panning data mainly helps DAVIS; on RGB-Stacking (static cameras) the MOVi-E model is better. They add that the panning data makes the most difference on backgrounds when the camera pans, which is "not well represented in TAP-Vid's query points". They suggest that TAPIR's reliance on temporal continuity is less useful on Kinetics (cuts, camera shake) and that it helps less with textureless objects.

# Ablations

All AJ. Columns: Kinetics / DAVIS / RGB-Stacking / Kubric. Models of Tables 5 and 6 are trained on Panning MOVi-E, except the original PIPs.

Table 5:

| Model | AJ |
|---|---|
| PIPs (own training data) | 35.3 / 42.0 / 37.3 / 59.1 |
| TAP-Net (Panning MOVi-E) | 48.3 / 41.1 / 59.2 / 65.4 |
| Chain-free PIPs (TAPIR backbone, constant initialization at the query point, independent 8-frame chunks, MLP-Mixer) | 47.2 / 43.3 / 61.3 / 75.3 |
| Simple combination | 52.9 / 50.0 / 62.7 / 78.1 |
| TAPIR | 57.2 / 61.3 / 62.7 / 84.7 |

Table 6 (remove one component):

| Model | AJ |
|---|---|
| Full | 57.2 / 61.3 / 62.7 / 84.7 |
| no depthwise conv (chunked MLP-Mixer) | 54.9 / 53.8 / 61.9 / 79.7 |
| no uncertainty estimate (TAP-Net losses) | 54.4 / 58.6 / 61.5 / 83.4 |
| no higher-resolution feature (4 levels, no stride 4) | 54.0 / 54.0 / 59.5 / 80.4 |
| no TAP-Net initialization (constant) | 54.7 / 59.3 / 60.3 / 84.1 |
| no iterative refinement | 48.1 / 41.6 / 60.3 / 64.9 |

Table 7 (number of refinement iterations, same in training and testing):

| Iterations | AJ |
|---|---|
| 0 | 48.1 / 41.6 / 60.3 / 64.9 |
| 1 | 55.7 / 55.0 / 62.7 / 80.1 |
| 2 | 56.7 / 58.8 / 62.0 / 83.1 |
| 3 | 56.8 / 60.6 / 60.9 / 84.1 |
| 4 | 57.2 / 61.3 / 62.7 / 84.7 |
| 5 | 57.8 / 61.6 / 61.5 / 84.3 |
| 6 | 57.2 / 60.4 / 56.6 / 82.9 |

The decline after 5 iterations suggests to the authors some degenerate behaviour such as oversmoothing (§5.3).

Appendix B:

- RNN across time on the matching-stage heatmaps, as a substitute for PIPs chaining (Table 10): plain 57.1 / 61.1 / 59.6 / 84.6, gated 57.6 / 61.1 / 59.5 / 84.5. Not adopted.
- Update-layer type (Table 11): MLP-Mixer 54.9 / 53.8 / 61.9 / 79.7; dense 1-D convolution (almost four times the parameters of the refinement network) 56.9 / 60.9 / 61.3 / 84.6; depthwise 57.2 / 61.3 / 62.7 / 84.7.
- Pyramid levels, removing the coarsest (Table 12): 5: 57.2 / 61.3 / 62.7 / 84.7; 4: 57.5 / 61.3 / 61.6 / 84.9; 3: 57.9 / 61.5 / 63.0 / 84.8; 2: 57.2 / 61.0 / 61.2 / 84.4.
- Temporal shift module removed (Table 13): 57.1 / 61.0 / 59.4 / 84.3. The authors conclude it can be dropped for real data.

RNN details (§B.1), for completeness: local correlations $S_{t,x,y} = \{F_{t,x,y}\cdot F_{t-1,i,j} \mid x-1 \le i \le x+1;\ y-1 \le j \le y+1\}$ (Eq. 2, frame 0 wraps to the last frame), two Conv+ReLU layers of 256 channels, global average pooling, projection to $P_t \in \mathbb{R}^{32}$. Per query, a state $R_t \in \mathbb{R}^{H \times W \times 1}$ (zero at the first frame): cost volume through a conv layer to 32 channels, concatenated with $R_{t-1}$, conv with 32 channels, multiplied by the broadcast $P_t$, conv to 1 channel, softmax.

# Run time (§5.1, §A, Table 9)

DAVIS video `horsejump-high` at 256×256, one V100 GPU, average of 5 runs, JAX with JIT; query points sampled at random on the first frame. Seconds:

| Frames | 10 points: TAP-Net / PIPs / TAPIR | 20 points | 50 points |
|---|---|---|---|
| 8 | 0.02 / 1.3 / 0.08 | 0.02 / 2.4 / 0.08 | 0.02 / 6.2 / 0.09 |
| 25 | 0.05 / 3.4 / 0.12 | 0.05 / 7.2 / 0.13 | 0.05 / 17.9 / 0.15 |
| 50 | 0.09 / 6.9 / 0.20 | 0.09 / 14.0 / 0.21 | 0.09 / 34.5 / 0.25 |

§5.1 summarises this for 50 points as TAPIR within 0.3 s, "roughly 150 frames per second". The authors attribute the weak dependence on the number of points to feature computation and GPU overhead dominating.

# Online or causal use

The paper describes no online or causal variant. It notes that the temporal shift module makes features of a frame depend on later frames, which is awkward online (§B.4), and reports that removing it costs 0.1 AJ on Kinetics and 0.3 on DAVIS (Table 13). The refinement convolutions and the mean subtraction of §C.1 still run over the whole segment; causal forms of them are not discussed.

# Assumptions

1. The query point lies on a solid surface (§1). Hard: the task is defined for physical surface points.
2. The appearance of the point stays similar enough to the query feature for the per-frame global match to find it (§8). Soft: the query feature is updated during refinement.
3. Synthetic training transfers to real video; camera motion in training affects behaviour on panning videos (§3.3, §C.2). Soft.
4. Inputs near the training resolution for the matching stage; larger images need the pyramid of §4. Soft.

# Failure regime

Stated by the authors:

- Difficulty in precisely perceiving the boundary between background and foreground (§8).
- May struggle with large appearance changes (§8).
- Less improvement on textureless objects (RGB-Stacking, §5.1).
- Temporal continuity helps less on videos with cuts or camera shake (§5.1, a suggestion).
- More than 5 refinement iterations degrade results (Table 7).
- Direct matching on high-resolution grids is likely to give false positives (§4).
- With training on MOVi-E only: failures on panning videos, particularly for points that leave the frame (§3.3, §6, §C.2).

# Numerical sensitivity

- Features are normalized across channels before the dot products (§C.1).
- Softmax temperature 10 against 20 has a marginal effect (§6); how the temperature enters (multiplier or divisor) is not stated.
- Subtracting the temporal mean position gives approximate shift invariance of the update network (§C.1).
- Logits, not probabilities, are fed back into the update network (§C.1).

# Applicability

- Use when: long-range tracks of arbitrary surface points with occlusion flags are needed and the whole clip is available.
- Don't use when: frames arrive one at a time and latency matters (no causal variant in this paper); precise behaviour at occlusion boundaries is required (§8).
- Compared against: TAP-Net, PIPs, RAFT, COTR, Kubric-VFS-Like (Table 2).

# Side application: animating still images (§7, §D)

A proof of concept, separate from the tracker. Two diffusion models trained on pseudo-ground-truth from TAPIR (internal set of 1M clips, 24 frames, 256×256; a 64×64 grid of queries on the first frame): a trajectory model that denoises a $24 \times 64 \times 64 \times 3$ array (relative $x$, $y$, occlusion; positions scaled so that 1 is a motion of 256 px) conditioned on the first frame, and a video model that renders frames from the first frame and the trajectories. Occlusion $\tilde o_t = \pm 1$ is smoothed to $\bar o_t = \tilde o_t (1 - (2/3)^{|t - \hat t|})$, $\hat t$ the nearest time with a different value, then rescaled to (0, 0.2). The trajectory model follows DDPM with a cosine rule and predicts clean data; the video model predicts the noise residual. Both about 200K iterations, cosine schedule, batch 4096 and 256, on a 2×2×2 TPU-v3 pod. No quantitative evaluation is given.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| TAP-Net (`doersch2022-tap-vid`, registered, no page) | "two existing architectures already have some of the pieces we need: TAP-Net [13] and Persistent Independent Particles (PIPs)" (§1); "Our model ... Note that we adopt TAP-Net's feature network for both initialization and refinement" (§3.2) | none (no page) | high | Source of the matching stage. If it gets a page: feeds_into tapir. |
| PIPs (Harley et al. 2022, not registered) | "PIPs, meanwhile, gives a recipe for refinement" (§1); "Our work instead builds on two recent works, TAP-Net [13] and ... PIPs [20]" (§2) | none (no id) | high | Source of the refinement stage. If registered with a page: feeds_into tapir. |
| raft | Optical flow "operates only on subsequent frames, with no simple method to track across long videos" (§2); RAFT is a baseline in Table 2 | none (Rule B) | medium | Different problem (dense two-frame flow) though evaluated on TAP-Vid here; this paper does not say how RAFT is turned into tracks. `doersch2022-tap-vid` (appendix I) does: frame-to-frame flow is integrated from the query point, and a point is occluded only when it leaves the frame. |
| resnet | Features "computed with a standard TSM-ResNet-18 [33] backbone" (§3.1); "Pre-ResNet18" for the released model (§6) | none (backbone choice) | medium | The paper does not present TAPIR as building on ResNet as a method. |
| COTR [29], Kubric-VFS-Like [17] (not registered) | Baselines in Table 2 | none (no id) | high | |
| lucas1981-lucas-kanade, horn1981-horn-schunck | Cited as optical flow (§2) | none (background) | high | No method taken from them. |

The paper does not mention CoTracker. A `compared_with` link to it rests on `karaev2024-cotracker`, which uses TAPIR as a baseline.

# Connections

- Builds on: TAP-Net [13] (`doersch2022-tap-vid`), PIPs [20] (not registered); TSM [33]; the MLP-Mixer design used in PIPs; Kubric [17].
- Enables: the paper names video prediction (§7). `karaev2024-cotracker` compares with TAPIR (a statement of that paper, not of this one).
- Refutes / supersedes: none stated beyond the benchmark comparisons.

# Suspected misprints and inconsistencies

1. §B.3 says TAPIR extracts "a full feature pyramid for the video by max pooling"; §3.2 says the levels are computed "by spatially average-pooling", and §6 says a pyramid level "consists of averaging the ResNet output". "Max pooling" is wrong: two other passages contradict it, and the released code calls `avg_pool` (see Repository facts).
2. Confirmed inconsistency; Eq. 2 with the wrap-around sentence is the consistent reading. §B.1 describes correlations with "nearby features in frame $t+1$"; Eq. 2 uses $F_{t-1}$, and the wrap-around sentence also refers to $t-1$. The same paragraph calls the correlations $D$ and then $S$, and writes $P_t$ and $P^t$.
3. Confirmed: Table 10 caption says "we do not see a detriment either", which holds for Kinetics, DAVIS and Kubric (within 0.2, or better); RGB-Stacking falls from 62.7 to 59.6 and 59.5 in that table.
4. §1 says TAPIR outperforms TAP-Net by about 20 % on DAVIS and PIPs by about 20 % on Kinetics. Both differences hold (derived from Table 2: 22.9 and 21.9 AJ points), but each is against the weaker of the two baselines on that data set; against the better one the gains are 19.3 (DAVIS) and 10.6 (Kinetics), as §5.1 states.
5. §3.2 places the stride-4 score map on the "input convolution map" of the TSM-ResNet; §C.1 takes it from the output of "unit 0". Possibly the same tensor.
6. §D.0.2: the set of offsets is printed as $\{(0,0),(-2,0),(0,-2),(2,0),0,2)\}$; the last element should be $(0,2)$.
7. §A says run time "is independent of the number of points"; Table 9 shows TAPIR at 50 frames going from 0.20 s (10 points) to 0.25 s (50 points).

# Not stated

Searched in the whole paper, appendices included. Values marked (R) are in Repository facts.

- The five thresholds of AJ and $\delta_{avg}$, the Jaccard formula (both in `doersch2022-tap-vid` §4.3), and how values are averaged; the resolution at which distances are measured for the high-resolution runs.
- Soft-argmax radius (R); form of the softmax temperature (R); value in the main model (implied 10.0 by the §6 comparison, not said).
- Huber transition point (R); numerical loss weights (R); $\delta$ of the main model; unit of the threshold 6 (R). For TAP-Net, to which §C.1 refers for the relative scaling, `doersch2022-tap-vid` gives a radius of typically 5 grid cells, a Huber threshold of 1/32 in coordinates scaled to $[-1, 1]$ (4 px at 256) and $\lambda = 100$.
- Loss averaging over frames, points and iterations; whether gradients are stopped between iterations.
- Kernel sizes of all convolutions (temporal: R), temporal padding (R), and the maximum clip length that fits in memory.
- How query points in later frames and frames before the query are treated during training.
- Pixel coordinate convention (centre or corner).
- Device count for training the released model; parameter count of the released model.
- How RAFT, COTR and Kubric-VFS-Like were run for Table 2 (described in `doersch2022-tap-vid`, from which the values are taken).
- Memory use; run time on the high-resolution videos.

# Repository facts (not statements of the paper)

`google-deepmind/tapnet` (the paper's `deepmind/tapnet` link redirects there), read on 2027-01-01 through the GitHub API: not a fork, Apache-2.0, head `ceedd60bb9f6c9f7c74796e4445aff6c6ddf7c9b`. The README at that head puts the released checkpoints, TAPIR included, under Apache-2.0 and the TAP-Vid annotations under CC-BY. The repository now also serves later models (BootsTAPIR, TAPNext), whose numbers are not this paper's.

The constants below are from commit `e8236e9f08d8bf362d2727c5a73be11b43120329` (31 Aug 2023, one day after arXiv v2). They describe the released model of §6, not the main model.

- Soft argmax: radius 5 grid cells (strict inequality), cell centres at +0.5, renormalized by the remaining mass. The temperature 20 multiplies the heatmap before the softmax.
- Huber on the Euclidean error in pixels, transition at 4 px, at $256 \times 256$. The weight of the position term against 1 for the occlusion and the uncertainty terms is 0.05 from commit `e8cda0708d68915e90683a3d246cfb0ed095bdec` (4 Sep 2023) on; the commit before it writes the scale differently (400 divided by two dimensions of the video tensor, frames and height).
- $\delta = 6$ pixels at training resolution; the prediction is detached in the uncertainty term, so that term does not move the position.
- Visibility: occluded if $1 - (1-o)(1-u) > 0.5$, the rule of §3.1.
- Temporal depthwise kernels of size 3 with "same" padding; pyramid levels by `avg_pool`.
- The position input of the update network is set to zero. This differs from §C.1, which subtracts the temporal mean.
- The training configuration has 100,000 steps against 50,000 in §6.
- A causal ("online") TAPIR with its own checkpoint is in the repository since June 2023; the paper does not describe or evaluate it.

# Atlas update plan

No page for point tracking exists. The paper warrants a model page. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: tapir
Type: model
Category: features (family `optical-flow-and-tracking` in `content/families.yaml`)
Primary source: this paper
- Motivation: the TAP task; what per-frame matching and local temporal refinement each lack alone.
- Architecture: cost volume and soft argmax; two logits and the visibility rule; Eq. 1; score maps, depthwise network, 4 iterations; panning data. Keep the paper model and the released model apart.
- Assessment: Table 2 with the query mode named; model selection on DAVIS; Table 6; run time with V100; no online variant; §8 limits.
- Implementations: github.com/google-deepmind/tapnet (§6); licence and commits under Repository facts.
- Relations: compared_with cotracker, hosted here (older paper), to confirm; none to existing pages. Prerequisite candidates: optical-flow, convolutional-neural-network.
- References: this paper; `doersch2022-tap-vid` for the metrics.

## UPDATE: optical-flow
Section: Where it appears (or equivalent)
- Optional sentence: long-range point tracking with occlusion is a different task from two-frame flow (§2).

# Provenance

- Task, design decisions, TAP-Net and PIPs summary, contributions: §1, pp. 1-2; Fig. 1. Related work: §2, p. 2.
- Table 1, Fig. 2, model overview: §3, p. 3.
- Matching, soft argmax: §3.1, pp. 3-4; uncertainty, Eq. 1, visibility rule: §3.1, p. 4.
- Refinement: §3.2, pp. 4-5; Fig. 3, p. 6; "Discussion", p. 5.
- Training data: §3.3, p. 5; §C.2, p. 17. High resolution: §4, p. 5; §5.2 and Table 4, p. 7.
- Benchmark, model selection: §5, pp. 5-6. Training settings: §5, p. 6; §C.1, pp. 16-17.
- Table 2, Table 3, query modes, run-time summary: §5.1, pp. 6-7.
- Ablations: §5.3, pp. 7-9; Tables 5-7.
- Released model, Table 8: §6, p. 9.
- Animation: §7, pp. 10; §D, pp. 17-19. Limitations: §8, pp. 10-11.
- Run time, Table 9: §A, p. 14. Tables 10-13: §B, pp. 14-16. Implementation details: §C.1, pp. 16-17.

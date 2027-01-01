---
paper_id: karaev2024-cotracker
title: "CoTracker: It Is Better to Track Together"
authors: ["N. Karaev", "I. Rocco", "B. Graham", "N. Neverova", "A. Vedaldi", "C. Rupprecht"]
year: 2024
url: https://arxiv.org/pdf/2307.07635
created: 2027-01-01
relevant_atlas_pages: [raft, optical-flow, transformer, attention-mechanism]
---

Cache edition note: the cached PDF is arXiv:2307.07635v3 (1 Oct 2024), 24 pages: main text pp. 1-14, references pp. 15-18, appendices A-F pp. 18-24. It does not say what changed between arXiv versions. The ECCV 2024 proceedings version was not compared. Page, section, table and equation numbers below are those of this file. Bracketed numbers such as [58] are the paper's own reference numbers.

# Setting

Tracking a set of 2-D points through a video $V = (I_t)_{t=1}^{T}$ of RGB frames $I_t \in \mathbb{R}^{3 \times H \times W}$ with dynamic objects and a moving camera (§1, §3).

- Input: the video and, for each of $N$ tracks, a starting location and time $(P^i_{t^i}, t^i)$.
- Output: locations $\hat P^i_t = (\hat x^i_t, \hat y^i_t)$ and visibility flags $\hat v^i_t$ for all $t \ge t^i$.
- Each point is assumed visible at its start, $v^i_{t^i} = 1$, to make the task unambiguous (§3).
- Training data: synthetic (§4).
- Online: the video is processed in overlapping short windows (§3.3).

# Core idea

One transformer refines all tracks of a window together. It works on a grid of tokens indexed by time and by track, each token holding position, visibility, appearance and local correlation of one track in one frame, and it alternates attention along time and across tracks, so that tracks can use each other (§3.1, §3.2). A small set of learned "proxy" tracks replaces all-to-all attention between tracks, which lets very many tracks be processed on one GPU (§3.2). Long videos are handled by sliding the window with half overlap and initializing each window from the previous one; training unrolls this recurrence (§3.3). At test time, extra support points that nobody asked for are tracked as well, to give context (§3.4).

# Claimed contributions

The paper's own list (§1, p. 3):

- C1: "we introduce the concept of *joint point tracking* by sharing information between tracked points through an attention mechanism".
- C2: "we propose to use *support points* to provide additional context for point tracking".
- C3: "we *reduce the model's memory complexity* with proxy tokens".
- C4: "we propose an *unrolled model training strategy*, which further improves tracking and occlusion accuracy".

The paper also claims state-of-the-art results "in several benchmarks compared to prior trackers" (§1, §5), on the benchmarks and protocols of §4.

# Assumptions

1. Points are visible at their starting time (§3). Hard, by task definition.
2. The video is continuous. CoTracker "is designed for continuous videos"; TAP-Vid-Kinetics has videos made of separate chunks, which the authors give as a reason for the small gap to TAPIR there (§C).
3. Appearance and motion learned on synthetic rigid objects transfer to real video (§4.3). Soft.
4. Points carry mutual information (for example the same object or the same camera motion); this is what joint tracking exploits (§1, §4.2). Soft: single points need support points.
5. Window length $T$ is even (§3.3, footnote 3). Implementation constraint.

# Architecture (§3.1, §3.2, §D)

## Feature CNN

Dense $d$-dimensional features $\phi(I_t) \in \mathbb{R}^{d \times H/k \times W/k}$, $k = 4$, trained end to end (§3.1). $S = 4$ scales $\phi_s(I_t)$ obtained by average pooling the base features. The CNN is "the same as the one used in PIPs": one $7 \times 7$ convolution with stride 2, eight residual blocks with $3 \times 3$ kernels and instance normalization, two final convolutions $3 \times 3$ and $1 \times 1$; $d = 128$ channels, stride 4, input $384 \times 512$ (§D). Derived: a $96 \times 128$ base map.

## Track features

$Q^i_t \in \mathbb{R}^d$ describes the appearance of track $i$ at time $t$. It is time dependent to follow appearance changes, initialized by broadcasting the image feature sampled at the start location, $\phi(I_{t^i})[P^i_{t^i}/k]$, and updated by the transformer.

## Correlation features (recomputed at every iteration, Fig. 4)

$$
[C^i_t]_{s\delta} = \big\langle Q^i_t,\; \phi_s(I_t)\big[\hat P^i_t / ks + \delta\big] \big\rangle,\qquad s = 1,\dots,S,\;\; \delta \in \mathbb{Z}^2,\; \|\delta\|_\infty \le \Delta
$$

as printed (the divisor $ks$ is discussed under misprints). Sampling is bilinear with border padding. With $S = 4$, $\Delta = 3$ the dimension is $(2\Delta+1)^2 S = 196$. The paper says the construction is similar to RAFT [58].

## Tokens

$$
G^i_t = \Big(\hat P^i_t - \hat P^i_1,\;\; \hat v^i_t,\;\; Q^i_t,\;\; C^i_t,\;\; \eta(\hat P^i_t - \hat P^i_1)\Big) + \eta'(\hat P^i_1) + \eta'(t) \tag{1}
$$

| Component | Meaning | Dimension |
|---|---|---|
| $\hat P^i_t - \hat P^i_1$ | displacement from the location at $t = 1$ | 2 |
| $\hat v^i_t$ | visibility | 1 (derived) |
| $Q^i_t$ | appearance | $d = 128$ |
| $C^i_t$ | correlation | 196 |
| $\eta(\hat P^i_t - \hat P^i_1)$ | sinusoidal encoding of the displacement | not stated |
| $\eta'(\hat P^i_1)$, $\eta'(t)$ | encodings of start location and time, added | "with appropriate dimensions" |

The authors found it beneficial to encode the first-frame position and the displacement from it separately (§3.1).

Output tokens: $O^i_t = (\Delta \hat P^i_t, \Delta Q^i_t)$.

## Factorised attention and proxy tracks (§3.2)

Attention layers alternate between the time dimension and the track dimension (factorisation after [2]). The paper gives the reduction as from $O(N^2 T^2)$ to $O(N^2 + T^2)$.

$K \ll N$ proxy tracks are learned fixed tokens, concatenated to the real tracks at the input and discarded at the output. In time attention, real and proxy tracks are treated identically. In track attention, real tracks cross-attend to the proxies "but not each other", giving a cost of $O(NK + K^2 + T^2)$. The authors liken the proxies to registers [17] and distinguish them from DETR-style learned queries [9]. How the proxies read from the real tracks is not stated. Derived: they must, since otherwise no information could pass between real tracks; the released code does it (see Repository facts).

$K = 64$ gave the best results (Table 6). Depth: Fig. 4 marks the alternating time/track block with "×6", and §4.2 speaks of "six cross-track attention layers". Hidden width and head count are not stated.

## Iterations and visibility (§3.1)

The transformer is applied $M$ times:

$$
O(\Delta\hat P, \Delta Q) = \Psi\big(G(\hat P^{(m)}, \hat v^{(0)}, Q^{(m)})\big),\qquad
\hat P^{(m+1)} = \hat P^{(m)} + \Delta\hat P,\quad Q^{(m+1)} = Q^{(m)} + \Delta Q .
$$

Visibility is not updated iteratively; it is computed once after the last application, $\hat v^{(M)} = \sigma(W Q^{(M)})$, with $\sigma$ the sigmoid and $W$ learned weights. The authors found iterative visibility updates did not help, "likely" because visibility needs an accurate location first.

Initialization ($m = 0$): start location, visibility 1 and start appearance are broadcast to all $t = 1 \dots T$. There is no matching stage.

$M = 4$ in training, $M = 6$ in evaluation (§D). In Fig. 11 (read from plot, $\delta^{vis}_{avg}$, data set not named in the caption) accuracy goes from about 0.685 at 1 update to about 0.756 at 4, stays within about 0.005 up to 11, and falls to about 0.737 at 16. The text calls it stable for 4-8.

# Windowed inference and unrolled training (§3.3, §D)

A video of length $T' > T$ is split into $J = \lceil 2T'/T - 1 \rceil$ windows of length $T$ with an overlap of $T/2$; the last window is shorter if $T/2$ does not divide $T'$. $T = 8$ in the reported model.

For window $j+1$: $\hat P^{(0,j+1)}$ takes the last $T/2$ positions of $\hat P^{(M,j)}$ for the overlapping frames, and copies of the last predicted position for the new frames (see misprint 3). The same rule applies to $\hat v$. $Q^{(0,j)}$ is always reset to the feature of the track's starting location.

§D adds that binary masks of shape $(N, T)$ are concatenated with the visibility logits when passing information between windows: in the first window 1 from the start frame of the track on, 0 before; in later windows 1 for the first $T/2$ frames and 0 for the rest. A point not yet visible in the current window is masked out of cross-track attention.

Derived: the causality is per window, not per frame; all frames of a window are read together, and the window advances by $T/2 = 4$ frames.

New points can be added at any time. For batching, enough tokens for all tracks are allocated and unused ones masked (§4).

Derived from the formula: 5 windows for the 24-frame Kubric training clips, 13 for the 56-frame PointOdyssey clips.

# Loss (§3.3)

$$
\mathcal{L}_1(\hat P, P) = \sum_{j=1}^{J}\sum_{m=1}^{M} \gamma^{M-m}\,\big\|\hat P^{(m,j)} - P^{(j)}\big\|,\qquad \gamma = 0.8 \tag{2}
$$

$P^{(j)}$ is the ground truth restricted to window $j$; trajectories that start inside a window are padded backwards.

$$
\mathcal{L}_2(\hat v, v) = \sum_{j=1}^{J} \mathrm{CE}\big(\hat v^{(M,j)}, v^{(j)}\big)
$$

The norm in Eq. 2 is not specified, and the weight between $\mathcal{L}_1$ and $\mathcal{L}_2$ is not stated. Only "a moderate number" of windows enters the training loss; at test time the recurrence is unrolled for as long as the video.

# Training (§4 "Implementation details", §D)

- Main model: TAP-Vid-Kubric [18], 6,000 sequences of $T' = 24$ frames (rigid objects falling under gravity, Kubric engine), window $T = 8$.
- 50,000 iterations, 40 hours, 32 NVIDIA A100 80 GB GPUs, batch size 1 per §4; §D says batch 32 over 32 GPUs.
- $N = 768$ tracks per batch after augmentation, sampled preferentially on objects, with points visible in the first or the middle frame; tracking starts from the first or from a random visible frame.
- AdamW, learning rate $5 \times 10^{-4}$ (printed "$5e^{-4}$"), linear 1-cycle schedule.
- Augmentations: colour jitter, Gaussian blur; occlusion augmentation (a random rectangle painted with its mean colour or replaced by another patch of the same image); random height and width scaling per frame. Magnitudes are not stated.
- Second model: PointOdyssey train split, sequences of $T' = 56$, 128 tracks.

# Support points (§3.4, §4.2, §A)

Extra points, used only at inference:

- **global**: a regular grid over the whole image;
- **local**: a grid centred on the target point.

Configuration used for all TAP-Vid evaluation: 25 global (5×5) and 64 local (8×8) points (§A, Fig. 9). The extent and spacing of the local grid are not stated.

It was selected on TAP-Vid-DAVIS itself, by $\delta^{vis}_{avg}$ over grid sizes 4×4 to 10×10 (Fig. 9: values from 0.730 to 0.758; 25+64 gives 0.757), preferring 25+64 for speed and occlusion accuracy (89.3 against 88.7).

Table 7 (DAVIS First, one target point at a time):

| global | local | AJ | $\delta_{avg}$ | OA |
|---|---|---|---|---|
| no | no | 55.6 | 70.1 | 83.0 |
| yes | no | 56.8 | 71.2 | 85.8 |
| no | yes | 60.4 | 75.4 | 87.3 |
| yes | yes | 62.2 | 75.7 | 89.3 |

The authors presume local points help more because they lie on the same object, and that the combination lets the model follow both camera and object motion (§4.2). §A: SIFT-detected support points are better than a uniform global grid, but a local grid is much better than either (Fig. 8; in the plot SIFT is clearly ahead of the global grid only from 36 points on).

**Why it matters for comparison (§4.2).** Benchmark points "might be biased for objects" (particularly evident in TAP-Vid-DAVIS), so passing several of them to a joint tracker together could reveal object outlines, that is, leak ground-truth information. For TAP-Vid the authors therefore give the model one benchmark point at a time, plus support points. They state that TAP-Vid "explicitly prohibits" tracking more than one ground-truth point at a time; no such rule was found in the text of `doersch2022-tap-vid` (arXiv), so quote it as this paper's statement. The trackers that process points independently are unaffected by the rule; for CoTracker every TAP-Vid number is that of one target plus 89 support points. On PointOdyssey and Dynamic Replica all target points are tracked jointly (§4.1). §4.1 also says the same support-point configuration is used "across all benchmarks"; whether support points are added to the joint runs on those two data sets is not clear from the text.

# Evaluation protocol (§4)

Data sets:

- TAP-Vid-DAVIS: 30 real sequences of about 100 frames.
- TAP-Vid-RGB-Stacking: 50 synthetic sequences of 200-300 frames (robot manipulation).
- TAP-Vid-Kinetics (§C): 1144 videos of about 250 frames, some of them discontinuous.
- PointOdyssey: 100 synthetic sequences, several thousand frames.
- Dynamic Replica: synthetic, 500 sequences of 300 frames (articulated people and animals); the "valid" split.

Query protocols:

- **first**: each point queried once, at the first frame where it is visible; only later frames are predicted (causal operation);
- **strided**: points queried every 5 frames, tracking in both directions; causal trackers (CoTracker, PIPs, PIPs++) are run twice, on the video and on its reverse.

Metrics (as defined in this paper, following TAP-Vid [18]):

- OA: accuracy of occlusion prediction treated as binary classification.
- $\delta^{vis}_{avg}$: fraction of visible points tracked within 1, 2, 4, 8 and 16 pixels, averaged over the thresholds.
- AJ (Average Jaccard): "measuring jointly geometric and occlusion prediction accuracy". No formula is given; it is in `doersch2022-tap-vid` §4.3.
- For TAP-Vid, the thresholds of $\delta^{vis}_{avg}$ and AJ are applied after virtually resizing images to $256 \times 256$. TAP-Vid evaluates visible points only.
- PointOdyssey and Dynamic Replica: $\delta^{occ}_{avg}$ and $\delta_{avg}$ are the same measure on occluded and on all points; PointOdyssey also reports Survival, the average fraction of video frames until failure (error above 50 pixels).

Resolution: TAP-Vid videos are downsampled to $256 \times 256$ and then resized to each tracker's native resolution ($384 \times 512$ for PIPs and CoTracker, $512 \times 896$ for PIPs++). For Dynamic Replica and PointOdyssey videos are resized to the native resolution.

**RGB-Stacking frame rate.** For RGB-S the authors keep every 5th frame, because online trackers are at a disadvantage on long videos with slow motion (Table 1 caption). These RGB-S numbers are therefore not on the standard frame sequence.

# Results

Table 1 (AJ / $\delta^{vis}_{avg}$ / OA). Training data: K Kubric, K++ Kubric and more, FT FlyingThings++, PO PointOdyssey.

| Method | Train | DAVIS First | DAVIS Strided | RGB-S First (every 5th frame) |
|---|---|---|---|---|
| TAP-Net | K | 33.0 / 48.6 / 78.8 | 38.4 / 53.1 / 82.3 | — |
| OmniMotion | — | 52.8 / 66.9 / 87.1 | 51.7 / 67.5 / 85.3 | 69.5 / 82.4 / 90.3 |
| PIPs | FT++ | 42.2 / 64.8 / 77.7 | 52.4 / 70.0 / 83.6 | — / 59.1 / — |
| MFT | K++ | 47.3 / 66.8 / 77.8 | 56.1 / 70.8 / 86.9 | — |
| PIPs++ | PO | — / 69.1 / — | — / 73.7 / — | — / 77.8 / — |
| TAPIR | K | 56.2 / 70.0 / 86.5 | 61.3 / 73.6 / 88.8 | 60.3 / 74.1 / 85.5 |
| CoTracker | K | 62.2 / 75.7 / 89.3 | 65.9 / 79.4 / 89.9 | 71.6 / 83.3 / 89.6 |

TAPIR and OmniMotion see all frames at once; CoTracker is online over a causal sliding window (Table 1 caption).

Table 2, PointOdyssey, all methods trained on PointOdyssey ($\delta_{avg}$ / $\delta^{vis}_{avg}$ / $\delta^{occ}_{avg}$ / Survival):

| Method | Values |
|---|---|
| TAP-Net | 28.4 / — / — / 18.3 |
| PIPs | 27.3 / — / — / 42.3 |
| PIPs++ (released code and model) | 29.0 / 32.4 / 18.8 / 47.0 |
| CoTracker | 30.2 / 32.7 / 24.2 / 55.2 |

Table 3, Dynamic Replica ($\delta_{avg}$ / $\delta^{vis}_{avg}$ / $\delta^{occ}_{avg}$):

| Method | Values |
|---|---|
| TAP-Net | 45.5 / 53.3 / 20.0 |
| PIPs | 41.0 / 47.1 / 21.0 |
| PIPs++ | 55.5 / 64.0 / 28.5 |
| TAPIR | 56.8 / 66.1 / 27.2 |
| CoTracker | 61.6 / 68.9 / 37.6 |

§4 says "We evaluate models trained on Kubric" on Dynamic Replica; Table 1 lists PIPs and PIPs++ as trained on other data, and which checkpoints Table 3 uses for them is not stated.

Table 10, TAP-Vid-Kinetics First (AJ / $\delta^{vis}_{avg}$ / OA): PIPs++ — / 58.5 / —; TAPIR 49.6 / 64.2 / 85.0; CoTracker 48.8 / 64.5 / 85.8. CoTracker is below TAPIR in AJ here.

§4.1: on PointOdyssey, CoTracker with an 8-frame window has a higher survival rate than PIPs++ with a 128-frame window, which the authors attribute to unrolled training.

# Ablations

**Joint tracking (Table 4).**

| Mode | DAVIS First AJ / $\delta_{avg}$ / OA | Dynamic Replica $\delta_{avg}$ / vis / occ |
|---|---|---|
| no joint | 55.6 / 70.1 / 83.0 | 54.4 / 62.4 / 28.8 |
| joint | 62.2 / 75.7 / 89.3 | 61.6 / 68.9 / 37.6 |

§4.2 describes the ablation as removing cross-track attention, replacing the six cross-track layers "with twelve time-attention layers" to keep the model size. The table caption describes it as one target with or without support points (DAVIS), and targets separately or jointly (Dynamic Replica). The DAVIS "no joint" row equals the no-support row of Table 7 (see misprint 4). On Dynamic Replica the authors note occluded points gain more than visible ones: 28.8 to 37.6 (+30.6 % relative) against 62.4 to 68.9 (+10.4 %).

**Unrolled training (Table 5, DAVIS First).** Without: 44.6 / 60.5 / 75.3. With: 62.2 / 75.7 / 89.3. What replaces it when switched off is not described.

**Proxy tokens (Table 6, DAVIS First; maximum tracks on an 80 GB GPU).**

| Proxies | AJ / $\delta_{avg}$ / OA | Max tracks | Time [s] |
|---|---|---|---|
| 0 | 61.6 / 75.6 / 88.3 | 9.4k | 207.3 |
| 32 | 60.2 / 74.4 / 88.5 | 69.2k | 26.8 |
| 64 | 62.2 / 75.7 / 89.3 | 69.2k | 27.9 |
| 128 | 60.9 / 74.8 / 88.4 | 69.2k | 30.1 |

The authors: 7.4 times more points than full self-attention, up to a 263×263 grid, and 7 times faster "for the maximum number of tracked points". The video and the number of points behind the Time column are not stated.

**Window size (Tables 8 and 9, DAVIS First, AJ / $\delta$ / OA).**

| $T$ | trained and tested at $T$ | trained at 8, tested at $T$ |
|---|---|---|
| 4 | 56.7 / 73.1 / 86.5 | 54.9 / 70.8 / 83.2 |
| 8 | 62.2 / 75.7 / 89.3 | 62.2 / 75.7 / 89.3 |
| 16 | 61.1 / 75.5 / 88.4 | 54.6 / 68.8 / 82.9 |

The authors explain that the training clips have only 24 frames, trading context length against practice in propagating across windows (§A).

**Feature stride (Table 11, DAVIS First).** Stride 8: 52.5 / 68.6 / 85.7. Stride 4: 62.2 / 75.7 / 89.3.

# Run time (§B, Fig. 10)

50-frame video at $256 \times 256$, points on a regular grid in the first frame, NVIDIA A40 48 GB, time for the whole video. The text: CoTracker is slower than TAPIR but faster than PIPs++. Read from the plot, at 10,000 points: TAPIR about 10 s, CoTracker about 20 s, PIPs++ about 26 s; for small point counts CoTracker is the slowest of the three (about 1.4 s at 1 point), and it becomes faster than PIPs++ only between the plotted points at about 1,000 and 2,154. No frame rate is stated.

# Failure regime

- The authors: it "still occasionally makes tracking mistakes that a human would not make" and, trained on synthetic data only, "sometimes does not generalize well to complex visual scenes with reflections and shadows"; it tends to track shadows together with the objects that cast them (§4.3).
- Discontinuous videos violate the design assumption (§C).
- Single points without context lose accuracy (Table 7).
- A test window different from the training window loses accuracy (Table 9).
- More than about 8 updates slowly degrades accuracy (§D, Fig. 11).

# Numerical sensitivity

- Coordinate convention (§F, "Technical note"): element $i$ of a tensor is a unit tile with centre $u(i) = i + \tfrac12$. For a filter layer of size $F$, padding $P$, stride $S$: $i_1 = \alpha i_2 + \beta$ with $\alpha = S$, $\beta = (F-1)/2 - P$; chains compose as $\alpha_n = \alpha_{n-1}\alpha_{n-1,n}$, $\beta_n = \beta_{n-1} + \alpha_{n-1}\beta_{n-1,n}$. The appendix also works out `align_corners` True and False for interpolation and `grid_sample`. It does not say which option the tracker uses.
- Features are sampled bilinearly with border padding (§3.1).
- Tokens encode positions relative to the first-frame location, plus the absolute start location (Eq. 1).

# Applicability

- Use when: many points must be tracked online through occlusion, including points that leave the field of view, on continuous video.
- Don't use when: videos contain cuts; shadows or reflections must not be followed; the lowest latency for a handful of points matters (Fig. 10).
- Compared against: TAP-Net, PIPs, PIPs++, TAPIR, OmniMotion, MFT.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| raft | "we adopt correlation features ... similar to RAFT [58]" (§3.1); "CoTracker also uses 4D cost volumes and iterated updates but is applied to tracking" (§2) | raft feeds_into cotracker (authored on raft) | medium | Named components taken over; the update network is a transformer and the task differs. |
| doersch2023-tapir | Baseline in Tables 1, 3, 10; TAPIR "further improved tracking with a two-stage, feed-forward point tracker" (§2) and tracks points independently (§1) | compared_with | high | Same task and benchmarks; online and joint against offline and independent. By the older-paper rule a comparison section would sit on the TAPIR page. |
| PIPs (Harley et al. 2022, not registered) | "Our CNN is the same as the one used in PIPs" (§D); PIPs predicts in a sliding window but "cannot track a point beyond the duration of a window" (§2) | none (no id) | high | If registered with a page: feeds_into cotracker. |
| TAP-Net / TAP-Vid [18] (`doersch2022-tap-vid`, no page) | Benchmark, training data and baseline; TAP-Vid tracks points independently (§2) | none (no page) | high | |
| PIPs++ / PointOdyssey [69] (not registered) | "PIPs++ still tracks points independently" (§2) | none (no id) | high | |
| transformer, attention-mechanism | Transformer [60] with time/track factorised attention [2] (§3.2) | none (prerequisite candidates) | high | |
| detr | DETR uses learned queries; "Our proxy tokens are different" (§3.2) | none | high | Explicit non-relation. |
| lucas1981-lucas-kanade, horn1981-horn-schunck | Brightness-constancy optical flow (§2) | none (background) | high | |

## Statements about other methods that are this paper's claims

Record them as such; they are not verified against those papers here.

- RAFT "introduced incremental flow updates" and inspired several follow-ups; DCFlow introduced the 4D cost volume (§2).
- Chaining optical flow over time accumulates drift [24]; warm-started RAFT is not designed for long-term tracking or long occlusions (§2).
- Particle Video [48] "introduced the problem of Tracking Any Point in a video (TAP)" and tracked points jointly; PIPs tracks through occlusion better by predicting in a sliding window and restarting from the last frame where the point was visible; PIPs cannot track beyond a window; PIPs and TAP-Vid track points independently (§2). (`doersch2023-tapir` attributes the "Tracking Any Point" formulation to TAP-Vid.)
- TAPIR is "inspired by TAP-Vid and PIPs": "TAP-Vid-like matching and PIPs-like refinement" (§2); its matching stage, inspired by TAP-Net, can help on videos made of separate chunks (§C).
- TAPIR "works well for visible points but fails to handle occluded points", which then move "chaotically"; many PIPs++ points get "stuck" on the front of a car (Fig. 6 caption, one example video).
- TAPIR and PIPs++ "employ modern architectures such as transformers" (§1). See misprint 5.

# Connections

- Builds on: RAFT (`teed2020-raft`), PIPs [24] (CNN, windowed refinement), time/track factorised attention [2], registers [17] (`darcet2023-registers` appears in the index `cites`; no research note).
- Enables: the authors name 3-D reconstruction as future integration (§5).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. §3.1 writes $C^i_t \in \mathbb{R}^S$ and, in the same paragraph, gives its dimension as $(2\Delta+1)^2 S = 196$.
2. §3.1: the scales are described with resolution $H/(k 2^{s-1})$ (average pooling), but the lookup divides positions by $ks$. With $s = 3, 4$ these are 12 and 16 against strides 16 and 32. The divisor should be $k 2^{s-1}$: confirmed on synthetic feature maps (with $ks$ the correlation peak leaves the $7 \times 7$ patch centre at scales 3 and 4) and by the released code.
3. §3.3: the new frames of window 2 are "copies of the last time $t = T/2 - 1$ from $\hat P^{(M,1)}$". As a frame of window 1 that is a middle frame; counted from 0 inside the overlapping half it is its last frame, which may be what was meant. The intended value is the last predicted position (Fig. 4 caption: "the last predicted positions for the unseen frames"; the released code does the same).
4. Table 4 has two descriptions (§4.2 text: cross-track attention removed and replaced; caption: with or without support points, separately or jointly). The DAVIS "no joint" values 55.6 / 70.1 / 83.0 are identical to Table 7 without support points, which is a run of the full model. A retrained model without cross-track attention matching all three is unlikely, so the DAVIS column probably comes from the caption's procedure. Use the caption for both columns, and do not present Table 4 as an architecture ablation.
5. §1 calls TAPIR an example of a tracker employing "transformers". The TAPIR paper (`doersch2023-tapir`) describes a model of convolutions and dot products.
6. §3.2 gives factorised attention as $O(N^2 + T^2)$. Derived: over the whole grid the count is $O(N^2 T + N T^2)$, and with proxies $O((NK + K^2)T + (N+K)T^2)$; the printed orders are per slice at best.
7. Eq. 1 and the text: "initial location at time $t = 1$" is written $\hat P^i_1$ (an estimate) in Eq. 1 and $P^i_1$ in the text.
8. §D: the masks are said to indicate "where the model needs to make predictions", yet in later windows they are 0 on the new frames. The released code has the opposite: 0 on the overlapping frames, 1 on the new ones. The printed description of the later windows is probably inverted.
9. §4.2 concludes that unrolled training helps to track over periods more than 10 times longer than the training sequences, from Table 5 on DAVIS, whose videos are about 100 frames against 24 in training (12 times the 8-frame window).
10. §A says the effect of the grid sizes is below one percentage point "for a wide variety of configurations"; Fig. 9 spans 73.0 to 75.8.
11. Table 10 heads the method column "Stride".
12. §F, sampling layer with `align_corners` False: from $u_1 = \tfrac{W_1}{2}(u_2+1)$ with $\alpha_{12} = W_1/2$, derived $\beta_{12} = 3W_1/4 - 1/2$; the paper prints $-1/2 - W_1/4$ (confirmed numerically). For `align_corners` True the printed $\beta_{12} = (W_1-1)/2$ relates $i_1$ to $u_2$; with the appendix's own $i_2 = u_2 - 1/2$ it would be $3(W_1-1)/4$. Further down, "$i_1(i_2) = i_1 + \tfrac12$" should read $i_2 + \tfrac12$.
13. References [24] and [25] are the same PIPs paper.
14. §4.2 says proxy tokens give "higher accuracy than the naive self-attention"; in Table 6 this holds for 64 proxies only. With 32 and 128 the AJ (60.2, 60.9) is below the run without proxies (61.6).

Cross-paper differences (derived by comparing with `doersch2023-tapir`):

- TAPIR's DAVIS values in Table 1 equal that paper's Panning MOVi-E model (query first 56.2, strided 61.3), though the Train column says only "K"; its Kinetics values in Table 10 equal the same model (49.6 / 64.2 / 85.0). Whether they were copied or measured again is not stated.
- TAPIR's values on RGB-S (every 5th frame), on Dynamic Replica and in Fig. 10 are not in that paper; they are this paper's measurements.
- TAPIR on RGB-S First is 60.3 here against 55.5 there; this paper subsamples the frames.
- PIPs on DAVIS Strided is AJ 52.4 here against 42.0 there; the protocols differ (this paper runs causal trackers in both directions, at $384 \times 512$). TAP-Net values agree.

# Not stated

Searched in the whole paper, appendices included. Values marked (R) are in Repository facts.

- Transformer width, number of heads, feed-forward size, parameter count; number of time-attention layers as a separate figure; how proxies attend to real tracks (R for this line); whether proxies differ per window.
- Dimensions and form of $\eta$ and $\eta'$ (R).
- Norm of Eq. 2 (R); weight between position and visibility loss (R); whether occluded points enter Eq. 2; whether gradients pass between iterations and between windows; number of windows in the training loss (derived 5 from $T' = 24$).
- Visibility threshold at test time (R).
- The AJ formula.
- Layout, spacing and query frame of the support grids (R).
- Weight decay, gradient clipping, augmentation magnitudes.
- Resolution at which PointOdyssey and Dynamic Replica thresholds are applied; resolution TAPIR was run at in the comparisons.
- What "no unrolled training" does instead.
- Differences between arXiv versions.

# Repository facts (not statements of the paper)

`facebookresearch/co-tracker` (linked from the project page), read on 2027-01-01 through the GitHub API: not a fork, licence file CC-BY-NC 4.0 (README: "the majority"; parts from PIPs are MIT and from TAP-Vid Apache-2.0), head `82e02e8029753ad4ef13cf06be7f4fc5facdda4d`. The Hugging Face model card `facebook/cotracker` states cc-by-nc-4.0 for the weights `cotracker2.pth` and `cotracker2v1.pth`.

Which version is the paper's:

- The head serves CoTracker3, a different paper (arXiv:2410.11831). Do not pin the head for this model.
- `f8fab323c4f4d3aeaa797670554a957ff2a7e9a7` (27 Dec 2023, "release cotracker 2.0") is the release that the README ties to the updated paper (arXiv v2, 26 Dec 2023). v2 already has the DAVIS values of Table 1 (62.2 / 75.7 / 89.3). This is the commit for the model of this note, called CoTracker2 in the repository.
- Tag `v1.0` (`8d364031971f6b3efec945dd15c468a183e58212`) is the model of arXiv v1, which reports 60.6 / 75.4 / 89.3 on DAVIS First.
- CoTracker2.1 (25 Sep 2024, `5951295e0ac49068824f75a497ae6749379ec62b`) is a later checkpoint.
- The README at the 2.0 release says that bugs were fixed and the model retrained after the paper was updated; the released checkpoint gives 60.9 / 75.4 / 88.4 on DAVIS First and 65.1 / 79.0 / 89.4 on DAVIS Strided, slightly below Table 1.

Constants at `f8fab323`:

- Transformer: width 384, 8 heads, 6 time and 6 track blocks, feed-forward ratio 4. In each track block the proxies cross-attend to the real tracks, then attend to themselves, then the real tracks cross-attend to the proxies.
- Input token of 456 values: 130 for displacement and its encoding, 196 correlations, 128 track features, 2 for mask and visibility.
- Correlation lookup divides by $4 \cdot 2^{s-1}$; correlations are scaled by $1/\sqrt{d}$.
- Position loss: L1 (mean over $x$ and $y$). Visibility loss: class-balanced cross entropy with weight 10. Positions are detached between iterations.
- A point is visible if the predicted visibility exceeds 0.9.
- TAP-Vid evaluation: 5×5 points over the image and 8×8 points over a 50×50 pixel square (at $384 \times 512$) around the target, all queried in the target's query frame.

# Atlas update plan

No page for point tracking exists. The paper warrants a model page. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: cotracker
Type: model
Category: features (family `optical-flow-and-tracking` in `content/families.yaml`)
Primary source: this paper
- Motivation: independent trackers ignore dependencies between points.
- Architecture: feature CNN and correlation; token of Eq. 1; time/track attention with proxies; $M$ updates; half-overlapping windows and unrolled training; Eq. 2.
- Assessment: state the protocol with every number (query mode, one point at a time with 25+64 support points, RGB-S subsampling); support configuration and selection on DAVIS; Kinetics AJ below TAPIR; §4.3 limits.
- Implementations: the paper names https://co-tracker.github.io/; repository, licence and the commit of the paper's model are under Repository facts.
- Relations (to confirm): compared_with tapir, placed on the TAPIR side; raft feeds_into cotracker on the raft page; cotracker feeds_into vggt (stated by `wang2025-vggt`, not by this paper). Prerequisite candidates: optical-flow, transformer, attention-mechanism, convolutional-neural-network.
- References: this paper; `doersch2023-tapir`; `teed2020-raft`; `doersch2022-tap-vid` for the metrics.

## UPDATE: raft
Section: frontmatter relations
- Proposed `feeds_into` edge to cotracker, medium, once the page exists and the row is confirmed.

## UPDATE: optical-flow
Section: Where it appears (or equivalent)
- Optional sentence: multi-frame point tracking as a neighbouring task; chained two-frame flow drifts (this paper's claim, §2).

# Provenance

- Problem, contributions: §1, pp. 1-3; Figs. 1, 2. Related work: §2, pp. 3-4.
- Task definition, features: §3, §3.1, p. 5; Fig. 3. Track features, correlation, Eq. 1, iterations, visibility: §3.1, p. 6.
- Factorised attention, proxies: §3.2, pp. 6-7; Fig. 4. Windows, Eq. 2, visibility loss: §3.3, pp. 7-8. Support points: §3.4, p. 8; Fig. 5.
- Data sets, protocols, metrics: §4, pp. 9-10. Training, resolution: §4, pp. 10-11.
- Tables 1-3: pp. 11-12. Tables 4-7, ablation text: §4.2, pp. 12-13. Fig. 6, p. 10; Fig. 7 and limitations §4.3, p. 14.
- §A (support points, window size; Figs. 8, 9; Tables 8, 9), pp. 18-19. §B (Fig. 10), pp. 19, 21. §C (Table 10), p. 20. §D (CNN, Table 11, masks, updates, training, augmentations; Fig. 11), pp. 20-21. §F, pp. 22-24.

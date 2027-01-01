---
paper_id: doersch2022-tap-vid
title: "TAP-Vid: A Benchmark for Tracking Any Point in a Video"
authors: ["C. Doersch", "A. Gupta", "L. Markeeva", "A. Recasens", "L. Smaira", "Y. Aytar", "J. Carreira", "A. Zisserman", "Y. Yang"]
year: 2022
url: https://arxiv.org/pdf/2211.03726
created: 2027-01-01
relevant_atlas_pages: [optical-flow, raft]
---

Cache edition note: the cached PDF is arXiv:2211.03726v2 (31 Mar 2023), 34 pages, footer "36th Conference on Neural Information Processing Systems (NeurIPS 2022) Track on Datasets and Benchmarks". Main text pp. 1-14 (p. 14 acknowledgements), references pp. 15-20, appendices A-J pp. 20-34. The proceedings version was not compared. Page, section, table, figure and equation numbers below are those of this file. Bracketed numbers such as [20] are the paper's own reference numbers.

# Setting

The paper formalizes a task it names Tracking Any Point (TAP): long-term motion estimation of points on physical surfaces in real scenes, including deformable and weakly textured ones, with occlusion estimation (§1). It describes the task as an extension of optical flow to longer timeframes with occlusion, or of structure-from-motion keypoint matching to typical real videos (§1).

# Task definition

- **Input** (§3, Fig. 1): a video clip (for example 10 s long) and a set of query points $(x, y, t)$: $x, y$ the 2-D position in pixel coordinates, $t$ the frame.
- **Output** (§3), for each query point: one position $(x_t, y_t)$ per frame, and a binary value $o_t$ saying whether the point is occluded on that frame. The whole video is covered (Fig. 1).
- **Meaning of a track** (Fig. 1): the same physical point on the same surface.
- **Positions during occlusion** are "typically assumed to be meaningless" (§3).
- **Which points count** (§1): the target point and surface must be determinable unambiguously from a single pixel query; transparent objects, liquids and gases are excluded. On real data the objects chosen are solid, standalone entities (§4, Stage 1). Synthetic data also covers textureless points (§1) and static objects and background (§3.1, App. D).
- **Out of frame** counts as occlusion in the annotator guidelines: the track ends at the last frame before occlusion, "e.g., because the object moves outside of the frame" (Fig. 13, p. 25).
- The benchmark does not require every point to be labelled; the paper says the labelled points must be "a sufficiently random sample of all trackable points" and prefers few points on many videos (§3).

# Core idea

The benchmark, TAP-Vid, combines two real data sets with human-annotated tracks (Kinetics, DAVIS) and two synthetic ones with simulator ground truth (Kubric, RGB-Stacking) (§3). Real annotation is made affordable by a track assist that fits a path to the RAFT flow of the video between sparse manual clicks (§4.2). The baseline model TAP-Net compares the feature at the query with the features of every frame (a cost volume) and predicts, independently per frame, a position and an occlusion logit (§6.1). The suggested protocol is to train on Kubric and test on the others (§3, §4.3).

# Claimed contributions

The paper's statements:

- C1: "First, we design and validate an algorithm which assists annotators to more accurately track points." (§1)
- C2: "Second, we build an evaluation dataset with 31,951 (31,301+650) points tracked across 1,219 (1,189 + 30) real videos." (§1)
- C3: "Third, we explore several baseline algorithms, and we compare our point tracking dataset to the closest existing point tracking dataset—JHMDB human keypoint tracking [30]—demonstrating that training using our formulation of the problem can increase performance on this far more limited dataset." (§1)
- C4: "no dataset or benchmark for evaluation existed, until now" (Abstract); the problem is formalized and named TAP (Abstract).
- C5: TAP-Net is "the first end-to-end deep learning algorithm we are aware of for tracking any point" (§6.1).

# Metrics (§4.3, pp. 7-8)

All three are computed on images "resized to 256x256", with position errors in pixels of that frame. PCK scales its threshold to a body; these metrics do not (§4.3). Table 2 gives "Eval resolution 256x256" for all four data sets.

Thresholds: $\delta \in \{1, 2, 4, 8, 16\}$ pixels. Appendix F writes them as $\delta^x$ with $\delta = 2$, $x = 0,\dots,4$ (Tables 5, 6).

1. **Occlusion Accuracy (OA).** Classification accuracy of the occlusion prediction, on each frame. Visible and occluded frames both count.
2. **$<\delta^x$ and $<\delta^x_{avg}$.** Only frames where the point is visible (in the ground truth). $<\delta^x$ is the fraction of points within the threshold of their ground truth; $<\delta^x_{avg}$ is the mean over the five thresholds. The predicted occlusion flag does not enter.
3. **Jaccard at $\delta$, and Average Jaccard (AJ).** TP / (TP + FP + FN), with, in the paper's words:
   - true positives: "points within the threshold of any visible ground truth points";
   - false positives: "points that are predicted visible, but the ground truth is either occluded or farther than the threshold";
   - false negatives: "groundtruth visible points that are predicted as occluded or the prediction is farther than the threshold".
   AJ is the mean of the Jaccard values over the same five thresholds.

Derived formalisation (the paper prints no formula). Over the evaluated (query, frame) pairs $i$, let $v_i$ be ground-truth visibility, $\hat v_i$ predicted visibility, $e_i = \lVert \hat p_i - p_i \rVert_2$ at $256 \times 256$:

$$
\mathrm{OA} = \frac{\#\{i : \hat v_i = v_i\}}{\#\{i\}}, \qquad
{<}\delta = \frac{\#\{i : v_i \wedge e_i < \delta\}}{\#\{i : v_i\}},
$$

$$
\mathrm{TP}_\delta = \#\{v_i \wedge \hat v_i \wedge e_i < \delta\},\quad
\mathrm{FP}_\delta = \#\{\hat v_i \wedge (\neg v_i \vee e_i \ge \delta)\},\quad
\mathrm{FN}_\delta = \#\{v_i \wedge (\neg\hat v_i \vee e_i \ge \delta)\}.
$$

Derived consequences: TP requires predicted visibility, since a visible point predicted occluded is listed as a false negative; a visible point predicted visible but too far counts as both FP and FN; TP + FN is the number of ground-truth visible pairs, so the denominator is that number plus FP.

Strictness of "within": §4.3 says "within"; App. F says "less than $\delta^x$". The strict form is used above.

**Which frames count.** In "first" mode the frames before the query frame are ignored (App. H). Whether the query frame itself counts has no general rule in the paper. App. I says, only about the Kubric-VFS-Like baseline compared with its original publication, that "unlike the original work, we include the query points in the evaluation"; the released evaluator leaves the query frame out (see Repository facts).

**Not stated** (the released code settles these, see Repository facts): whether counts are pooled per video, per track or over a data set, and in what order they are averaged over videos and thresholds; how a non-square video is resized (aspect ratio); the pixel coordinate convention.

# Query modes (App. H, p. 29)

- **Strided** (used "for most of this work"): every 5 frames starting at frame 0, a query is sampled for every visible point. Several queries can therefore share one target trajectory.
- **First**: the query is the first frame where the point is visible, and tracking is into the future only; predictions for earlier frames are ignored in evaluation, so that researchers are not encouraged to hardcode them as occluded. The authors call it harder, because the query frame is on average farther from each output frame, and potentially relevant for an online setting.
- Kubric uses neither: it has a different, randomized sampling described in [18] (App. H).

Table 8, TAP-Net, same output tracks (column order AJ / $<\delta^x_{avg}$ / OA; the table prints no column names, and its "Strided" row equals the TAP-Net row of Table 3):

| Query mode | Kinetics | DAVIS | RGB-Stacking |
|---|---|---|---|
| Strided | 46.6 / 60.9 / 85.0 | 38.4 / 53.1 / 82.3 | 59.9 / 72.8 / 90.4 |
| First | 38.5 / 54.4 / 80.6 | 33.0 / 48.6 / 78.8 | 53.5 / 68.1 / 86.3 |

Derived: Table 3 is therefore strided for TAP-Net. COTR used queries from a single frame only (App. I).

The authors note that query sampling can be improved: some queries may be ambiguous, for example behind translucent objects or very close to occlusion boundaries (App. H).

# Data sets (§3, §3.1, Table 2)

| Data set | Videos | Avg. points per video | Frames | Source resolution | Real / sim | Ground truth |
|---|---|---|---|---|---|---|
| TAP-Vid-Kinetics | 1,189 | 26.3 | 250 | ≥720p | real | human annotation with flow assist |
| TAP-Vid-DAVIS | 30 | 21.7 | 34-104 | 1080p | real | human annotation with flow assist |
| TAP-Vid-Kubric | 38,325 / 799 | "flexible" | 24 | 256×256 | sim | simulator |
| TAP-Vid-RGB-Stacking | 50 | 30 | 250 | 256×256 | sim | simulator |

All are evaluated at 256×256. Annotations are released under CC BY 4.0 (§3).

- **Kinetics.** Videos of the Kinetics-700 validation set, sampled at random among those available at 720p; 10-second clips resampled to 25 fps. Unstructured YouTube clips, often with several moving objects, moving or shaking cameras and poor lighting. The paper warns the video count may change as videos are removed from YouTube (footnote 1, p. 2). 31,301 points (§1).
- **DAVIS.** The 30 videos of the DAVIS 2017 validation set. Up to 5 objects and 5 points per object; annotated at 1080p. 650 points (§1).
- **Kubric.** MOVi-E: about 20 objects dropped into a synthetic scene, Bullet physics, ray-traced Blender rendering. Main source of supervised training data and also an evaluation set; the 799-video validation set is held out for testing. Training augmentation: crops with aspect ratio up to 2:1 and as little as 30 % of the pixels. Table 2 says there are functionally unlimited points per video.
- **RGB-Stacking.** 50 episodes of a simulated robotic stacking environment [36], teleoperators moving geometric shapes; triplet-4 object set, front-left camera. 30 points per video taken from the first frame, 20 on moving objects and 10 on static objects or background. Textureless, rotationally symmetric objects with frequent occlusion by the gripper.

## Synthetic ground truth (App. D, pp. 20, 25)

Both simulators contain only rigid objects. Query points are chosen in pixel space (so the query is visible). The point is located in the object's local frame, with coordinate maps (Kubric) or by back-projection with the depth map and the inverse object transform; its 3-D world position in every other frame follows from the known object transforms; it is projected into the image. A point is marked occluded if it is behind the rendered depth by a margin of 1 %, where the depth compared with is the maximum of the 4 pixels nearest the reprojected point.

- Kubric: exactly 256 query points per video, balanced over objects including the background, capped at 0.16 % of the pixels of each object. Objects are sorted by pixel count and served smallest first: with $K$ objects left and $P$ pixels on the smallest, $N = \lfloor \min(0.0016\,P,\; 256/K) \rfloor$ points are taken, then $256 \leftarrow 256 - N$ and $K \leftarrow K - 1$.
- RGB-Stacking: 600 query points sampled uniformly from the first frame and tracked, then 30 chosen, 20 with significant motion and 10 with minimal or none.

**Not stated:** whether $P$ counts pixels in one frame or over the video (derived: 0.16 % of one 256×256 frame is about 105 pixels, fewer than 256); the frames Kubric queries come from; how points leaving the image are labelled; the RGB-Stacking frame rate.

# Annotation of real videos (§4, pp. 5-7)

15 annotators from Google's crowdsourcing pool, paid hourly.

1. **Object selection.** Up to $K$ objects ($K = 10$ Kinetics, $5$ DAVIS), priority to salient, long-visible, moving and sounding objects; a box every 30 frames (no automatic box tracking) and a text label.
2. **Point annotation.** $M$ points per object ($M = 3$ Kinetics, $5$ DAVIS). Positions are given for the visible frames and invisible frames are marked; the track assist turns sparse clicks into dense tracks. Annotators may add as many clicks as needed.
3. **Iterative refinement.** A second annotator checks and corrects every point, and so on until the last annotator agrees with all previous labels.

A 10 s video takes about 3.3 annotator hours, often with 4-5 annotators in refinement (§4, §1).

Interface (§4.1, based on [33]): a track starts with an ENTER point, continues with MOVE points and ends at an EXIT point; after an occlusion it restarts with a new ENTER. Guidelines (Fig. 13): prefer locations where the plotted marker lies wholly inside the object; spread points over parts; accept or edit assisted positions according to a pictorial overlap schematic (no numeric tolerance).

## Track assist (§4.2, p. 7)

RAFT flow is computed for the whole video. A first click $p_s$ on frame $s$ is propagated frame by frame to the end, with bilinear interpolation. A second click $p_t$ on frame $t$ gives

$$
\arg\min_{\rho \in \mathcal{P}_{s:t}} \sum_{i=s}^{t-1} \big\lVert (\rho_{i+1} - \rho_i) - \mathcal{F}(p_i) \big\rVert^2
\quad \text{s.t.}\quad \rho_s = p_s,\ \rho_t = p_t \tag{1}
$$

(as printed; see misprints), where $\rho_i \in \mathbb{Z}^2$ and $\mathcal{F}: \mathbb{Z}^2 \to \mathbb{R}^2$ is the flow. It is solved as a shortest path with a form of Dijkstra's algorithm on a graph whose nodes are pixels per frame, each pixel of frame $i$ joined to every pixel of frame $i+1$; typically a few seconds, even over dozens of frames. If two clicks are closer than 5 frames, interpolation is linear; annotators can choose linear interpolation at any time. Occlusions are not handled by the flow: annotators end tracks by hand.

On average 10.2 manual clicks per contiguous visible segment and about 57 points per segment, at least 2 clicks per segment except rare one-frame segments. Derived: most real-data ground-truth positions are therefore interpolated, not clicked.

# Validation of the annotation

## Against simulator ground truth (§5.2, App. F.1, Table 5)

10 Kubric videos of 2 s, camera jitter added, frame rate raised from 12 to 25 fps; 3 points on up to 10 objects, chosen visible in the first frame and used as queries; annotated at 1024×1024, evaluated at 256×256.

| | AJ | $<\delta^x_{avg}$ | OA | <1 px | <2 px | <4 px | <8 px | <16 px |
|---|---|---|---|---|---|---|---|---|
| Without flow assist | 74.7 | 83.1 | 97.4 | 41.2 | 78.8 | 96.3 | 99.5 | 100.0 |
| With flow assist | 81.4 | 90.0 | 96.9 | 66.6 | 87.5 | 96.2 | 99.5 | 100.0 |

Jaccard at 1, 2, 4, 8, 16 px: without 25.8, 64.2, 90.5, 96.2, 96.9; with 49.5, 76.1, 90.0, 95.2, 96.0. Derived reading: the gain is at 1 and 2 px; at 4 px and above the assisted values are equal or slightly lower, as is OA. Annotation time fell from 50 to 36 minutes per video ("28%").

## Inter-annotator agreement on DAVIS (§5.2, App. F.2, Table 6)

The 650 first-frame points of the first round were annotated again by different human raters, and the human tracks were compared at 256×256.

| OA | <1 px | <2 px | <4 px | <8 px | <16 px |
|---|---|---|---|---|---|
| 95.5 | 51.8 | 78.3 | 92.5 | 98.7 | 100.0 |

Mean distance between two independent human tracks of the same point: 1.46 px at 256×256 (§5.2). AJ and $<\delta^x_{avg}$ are not reported; derived mean of the five position values: 84.3. The number of raters and which pair of annotations each figure compares are not fully specified (§5.2 speaks of a second round against the first, App. F.2 of 2 raters).

# Statistics of the Kinetics tracks (§5.1, Fig. 6, App. E)

- "Most tracks span the entire duration of the clip (250 frames), are not occluded (55%)"; more than 70 % have at most 2 visible segments.
- Trajectory diameter (largest distance between two positions of one point): "almost uniform coverage of diameters up to 55% of the image dimensions" (§5.1).
- At least 85 % of videos have 5 or more motion clusters; 532 Kinetics-700 action categories.
- Clustering (App. E, Listing 1): agglomerative, single linkage; distance between tracks is the mean Euclidean distance over jointly visible frames after removing the mean offset, undefined with too little overlap; merge threshold 2 px (2/256).
- Labelled objects (App. J): 26.1 % on humans, 23.4 % on clothing, 50.4 % other.

# TAP-Net (§6.1, App. G)

## Features and cost volume (§6.1.1, Fig. 7)

A TSM-ResNet-18 [41] with time shifting in the first two layers only, because single-frame feature maps and larger temporal footprints tended to do worse. ResNet-18 structure without bottleneck units, 2 units per layer, no temporal downsampling, temporal receptive field 9 frames, 256 output channels (App. G). The feature grid has $h' = h/8$, $w' = w/8$ (Fig. 7). Derived: 32×32×256 per frame for a 256×256 input.

The query feature $F_q$ is read from the grid of frame $t_q$ by bilinear interpolation at $(i_q, j_q)$. The cost volume is

$$
C_{qijt} = F_q^{\top} F_{ijt},
$$

followed by a ReLU. Each frame's slice is then processed independently (§6.1.2).

## Two branches (§6.1.2, Fig. 8, App. G)

- Shared: Conv 3×3, stride 1, 16 units, ReLU.
- Occlusion: Conv 3×3, stride 2, 32 units; spatial average pooling; linear, 16 units; ReLU; linear to one logit.
- Position: Conv 3×3, stride 1, 1 unit; spatial softmax; soft argmax.

With $S_{qijt}$ the softmax activation, $G_{ij} \in \mathbb{R}^2$ the image-coordinate position of grid cell $(i,j)$ and $(\hat i_{qt}, \hat j_{qt})$ the argmax of $S_{qt}$:

$$
p_{qt} = \frac{\sum_{ij} \mathbb{1}\big(\lVert (\hat i_{qt}, \hat j_{qt}) - (i,j) \rVert_2 < \tau\big)\, S_{qijt}\, G_{ij}}
{\sum_{ij} \mathbb{1}\big(\lVert (\hat i_{qt}, \hat j_{qt}) - (i,j) \rVert_2 < \tau\big)\, S_{qijt}} \tag{2}
$$

$\tau$ is a constant, "typically equal to 5 grid cells". The threshold and argmax are not differentiable; the authors state gradients still point the right way because errors shift the softmax mass towards the truth [37]. Derived: 5 cells are 40 px of a 256×256 input.

## Loss (§6.1.3, Eq. 3; App. G)

Per query point, as printed:

$$
L(\hat p, \hat o, p^{gt}, o^{gt}) = \sum_t (1 - o_t^{gt})\, L_H(\hat p_t, p_t^{gt}) - \lambda \big[ \log(\hat o)\, o^{gt} + \log(1 - \hat o)(1 - o^{gt}) \big] \tag{3}
$$

- $o = 1$ means occluded. Position is penalized only on visible frames; occlusion is a sigmoid cross entropy.
- $L_H$ is the Huber loss on the Euclidean distance between predicted and true position, both rescaled to $[-1, 1]$; threshold $1/32$, "which corresponds to 4 pixels error in the 256×256 images we train on".
- $\lambda = 100$, because "The Huber loss is scaled much smaller than the sigmoid cross entropy" (App. G). See misprints for the term it multiplies.

## Training (App. G.1, §3.1)

| Setting | Value |
|---|---|
| Data | MOVi-E, 24-frame videos, trained at 256×256 |
| Augmentation | crop, aspect ratio up to 2:1, down to 30 % of pixels (§3.1) |
| Hardware | 64 TPU-v3 cores, 4 videos per core |
| Steps | 50,000 |
| Learning rate | cosine schedule, peak $2\times10^{-3}$, 5,000 warmup steps |
| Optimizer | AdamW: $\beta_1 = 0.9$, $\beta_2 = 0.95$, weight decay $10^{-2}$ applied after the Adam rescaling |
| Normalization | cross-replica batch norm in the backbone; none in or after the cost volume |
| Duration | about 24 h per experiment; about 25 full-scale experiments |

Hyperparameters (learning rate, model size, optimizer) were tuned on transfer performance, "primarily on DAVIS".

Query points: App. D gives exactly 256 per Kubric video with the sampling above, without naming the training split separately.

**Not stated:** probability threshold that turns $\hat o$ into an occlusion flag; softmax temperature; how the ResNet reaches stride 8; feature normalization; whether a ReLU follows the stride-2 convolution; run time, parameter count and memory of TAP-Net.

## Ablations on TAP-Vid-Kinetics (App. G.2, Table 7)

| Variant | AJ | $<\delta^x_{avg}$ | OA |
|---|---|---|---|
| Full model | 46.6 | 60.9 | 85.0 |
| ResNet-18 (no temporal receptive field) | 46.0 | 60.7 | 85.8 |
| Full TSM (shift in every layer) | 45.4 | 60.1 | 83.7 |
| No soft argmax (2-layer MLP, 128 hidden units) | 45.8 | 59.0 | 84.6 |

The authors offer as possible interpretations that full time shifting lets the network memorize Kubric motions, that a little temporal context helps segment the object, and that soft argmax enforces matching. The full model leads by 0.6 to 1.2 points of AJ and 0.2 to 1.9 of $<\delta^x_{avg}$; ResNet-18 has the higher OA.

# Baselines (§6, App. I, pp. 29-30)

| Method | What it is | How adapted | Occlusion |
|---|---|---|---|
| Kubric-VFS-Like [18] | contrastive features (points on a trajectory against points off it), trained on Kubric, inspired by VFS [86] | dot product of query feature with every frame, spatial soft argmax as in Eq. 2; ResNet-18 backbone; query points included in evaluation | cycle consistency: match back from the target frame to the query frame |
| RAFT [70] | two-frame optical flow | flow integrated frame by frame from the query, bilinear interpolation; outside the frame, flow of the nearest visible pixel | only when outside the frame |
| COTR [31] | transformer correspondence for image pairs, trained on MegaDepth | query frame paired with each other frame; 1 s per pair with 30 points, so queries taken from a single frame only | cycle consistency: occluded if the returned point is more than 48 px from the query |
| PIPs [20] (concurrent) | iterative MLP-Mixer refinement on 8-frame segments with local correlations, trained on FlyingThings3D (§7) | chained segments, restarted from the last position estimated visible; run forward and backward from each query | its visibility estimate, threshold 0.5 |

PIPs needed more than 30 minutes per 250-frame 256×256 video, so on Kinetics it was run on 167 random videos, with all points of each (GCP machine, 1 V100, about 100 hours) (App. I).

**Not stated:** how RAFT and Kubric-VFS-Like handle frames before a strided query; which frame COTR's queries come from; the resolution of the 48 px threshold; the size of COTR's Kinetics subset; the cycle-consistency threshold of Kubric-VFS-Like; RAFT's weights and training data.

# Results

## Table 3 (p. 12): AJ / $<\delta^x_{avg}$ / OA, 256×256

| Method | Kinetics | Kubric | DAVIS | RGB-Stacking |
|---|---|---|---|---|
| COTR | 19.0* / 38.8* / 57.4* | 40.1 / 60.7 / 78.5 | 35.4 / 51.3 / 80.2 | 6.8 / 13.5 / 79.1 |
| Kubric-VFS-Like | 40.5 / 59.0 / 80.0 | 51.9 / 69.8 / 84.6 | 33.1 / 48.5 / 79.4 | 57.9 / 72.6 / 91.9 |
| RAFT | 34.5 / 52.5 / 79.7 | 41.2 / 58.2 / 86.4 | 30.0 / 46.3 / 79.6 | 44.0 / 58.6 / 90.4 |
| PIPs | 35.1 / 54.8 / 77.1 | 59.1 / 74.8 / 88.6 | 42.0 / 59.4 / 82.1 | 37.3 / 51.0 / 91.6 |
| TAP-Net | 46.6 / 60.9 / 85.0 | 65.4 / 77.7 / 93.0 | 38.4 / 53.1 / 82.3 | 59.9 / 72.8 / 90.4 |

\* random subset of Kinetics. PIPs on Kinetics is also a subset (167 videos, App. I) but carries no star.

The authors' reading (§7): TAP-Net outperforms the prior baselines and is competitive with the concurrent PIPs, which is best on DAVIS (AJ and $<\delta^x_{avg}$). Their explanations (several are hedged): Kubric-VFS-Like loses on occlusion detection and precision (no end-to-end training); COTR was trained on rigid scenes and struggles with moving objects, and "most likely" degenerates on textureless RGB-Stacking; chained RAFT accumulates error and cannot easily detect occlusion; PIPs searches locally, so after a loss of more than 8 frames or a cut it is "likely" to fail, which suits DAVIS's continuous shots and hurts on Kinetics.

Full-resolution DAVIS (1080p), PIPs only (§7): AJ 42.0 → 48.6, $<\delta^x_{avg}$ 59.4 → 66.6, OA 82.1 → 83. The authors call this not a fair comparison and pose full-resolution evaluation as a separate challenge.

## JHMDB transfer (§7.1, Table 4)

The Kubric-trained TAP-Net is fine-tuned on Kinetics or on JHMDB: no augmentation, 256×256, 128 queries per video drawn uniformly from all unoccluded tracked points, 1 video per TPU core, 64 TPU-v3 cores, Adam, 5,000 steps (100 warmup, then cosine), learning rate $10^{-5}$. JHMDB fine-tuning uses train+val; evaluation is on its val split. The fine-tuned models are thus evaluated on images they trained on for their own data set (the paper says so).

| TAP-Net | Kinetics | Kubric | DAVIS | RGB-Stacking | JHMDB PCK@0.1 / @0.2 |
|---|---|---|---|---|---|
| Kubric only | 46.6 / 60.9 / 85.0 | 65.4 / 77.7 / 93.0 | 38.4 / 53.1 / 82.3 | 59.9 / 72.8 / 90.4 | 62.3 / 79.8 |
| Fine-tune Kinetics | 51.6 / 64.9 / 90.4 | 59.9 / 73.1 / 90.8 | 41.5 / 56.0 / 82.4 | 63.2 / 74.7 / 90.2 | 63.4 / 80.1 |
| Fine-tune JHMDB | 36.4 / 58.6 / 71.3 | 51.4 / 69.9 / 83.9 | 31.6 / 49.0 / 77.0 | 53.0 / 69.1 / 90.9 | 71.3 / 87.7 |

The authors' account of why JHMDB is a poor point-tracking benchmark (§7.1): it tracks 15 human joints, which lie inside the body at unknown depth; annotators estimate joints even when occluded; it carries no occlusion information. The normalization of its PCK is not stated here.

# Assumptions

1. Hard (task definition): the queried surface point is unambiguous from one pixel; not a liquid, gas or transparent object (§1, §8).
2. Hard (synthetic ground truth): all objects are rigid (App. D).
3. Soft (real ground truth): annotators can perceive the motion of the point; limited to textured points, with occasional errors (§8). The flow assist helps only as far as the clicks correct its drift (§4.2).
4. Soft (comparability): numbers refer to 256×256 input and a stated query mode (§4.3, App. H).
5. Soft (TAP-Net): each frame is matched separately, with temporal context only from the backbone (§6.1).

# Failure regime

- Real annotation: no liquids or transparent objects; only textured points; careless errors remain (§8).
- Queries behind translucent objects or very close to occlusion boundaries may be ambiguous (App. H).
- Kubric performance "may not correlate very well" with the other data sets because of domain overfitting, especially for larger models (§4.3).
- TAP-Net memorizing Kubric motion patterns is raised as a possibility and open challenge (App. G.2).
- Baselines: see the authors' reading under Table 3.

# Numerical sensitivity

- Thresholds are absolute pixels at 256×256, so any change of evaluation resolution changes the meaning of every number (§4.3).
- Derived, assuming the aspect ratio is not preserved (not stated): for a 1920×1080 source, 1 px at 256×256 is 7.5 px horizontally and about 4.2 px vertically.
- The reference itself has finite precision: two human tracks differ by 1.46 px on average on DAVIS, agreeing within 1 px for 51.8 % of points (Table 6).
- Query mode moves TAP-Net's AJ by 5.4 to 8.1 points (derived from Table 8).

# Applicability

- Use when: evaluating long-range tracking of arbitrary surface points with occlusion; the recommended protocol is to train only on TAP-Vid-Kubric, validate many experiments on TAP-Vid-DAVIS and keep the rest for testing; automated validation (for example architecture search) on the held-out sets, including DAVIS, is discouraged (§4.3).
- Don't use when: the targets are liquids or transparent objects (§8); real ground truth on textureless surfaces is needed (§8); precision finer than the annotation agreement is to be measured (derived from Table 6).
- Compared against: COTR, Kubric-VFS-Like, RAFT, PIPs (Table 3); JHMDB as a data set (§7.1).

# Limits named by the authors

Liquids and transparent objects; imperfect human annotation, textured points only (§8). Ethics (§8): real data from public sources, so personal information and bias need care; removed YouTube videos are removed from the data set; training on synthetic data should reduce learned bias. Query ambiguity (App. H). Full-resolution evaluation is left open (§7).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| raft | "modern optical flow algorithms like RAFT [70] can track a point somewhat reliably over a few frames" (§4.2); "We extend this state-of-the-art optical flow algorithm to multiple frames" (§6) | none (Rule B) | medium | Component of the annotation tool and a chained baseline. Dense two-frame flow is a different task. |
| lucas1981-lucas-kanade, horn1981-horn-schunck | "Optical Flow estimates dense motion, but only between image pairs [22, 44]" (§2) | none (background) | high | Cited as optical flow; nothing is said to be built on them. |
| PIPs [20] (not registered) | "a concurrent work PIPs [20] ... using a sim2real setup similar to TAP-Net" (§2) | none (no id) | high | Concurrent work and baseline; would be parallel_foundation_with if both had pages. |
| sift, surf ([42, 43, 4]) | "A few early hand-engineered works address long-term tracking of surface points [4, 42, 43, 57, 62, 81], though without learning, these approaches are brittle" (§2) | none (background) | medium | General statement about a group of works. |
| superpoint, COTR ([12, 31]) | "Structure-From-Motion (SFM) [12, 31, 47, 52] relies on sparse keypoint matches given image pairs of rigid scenes, and typically ignores occlusion" (§2) | none (Rule B) | high | |
| Particle Video [57] (not registered) | PIPs is "inspired by Particle Videos [57]" (§2) | none | high | A statement about PIPs. |
| cost volumes [23, 58, 90] (not registered) | "Our approach is inspired by cost volumes" (§6.1) | none (no id) | high | TAP-Net's stated antecedent. |

# Connections

- Builds on: Kubric / MOVi-E [18]; RGB-Stacking [36]; Kinetics [7]; DAVIS 2017 [53]; RAFT [70]; TSM [41]; cost volumes [23, 58, 90]; soft argmax [37]; annotation interface [33].
- Enables: `doersch2023-tapir` and `karaev2024-cotracker` use TAP-Vid (statements of those papers).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Eq. 3 multiplies the cross-entropy term by $\lambda$, while App. G gives as the reason for $\lambda = 100$ that the Huber loss is much smaller than the cross entropy. Weighting the larger term by 100 would widen the gap. Derived, assuming the standard Huber form: with threshold 1/32 and coordinates in $[-1,1]$ the Huber value stays below 0.09, against $\ln 2 \approx 0.69$ for an undecided occlusion output. $\lambda$ belongs to the position term: the released code computes $100\,L_H + L_{occ}$ (see Repository facts). The cross-entropy term also lacks the index $t$.
2. App. G prints the distance as $\lVert(\hat x, \hat y) - (x^{gt}, y^{gt})\rVert_2 = \sqrt{(x - \hat x^{gt})^2 + (y - \hat y^{gt})^2}$: the hats are on the wrong terms. It is introduced as "for each coordinate" but is one value per point.
3. Eq. 1 writes $\mathcal{F}(p_i)$; $p_i$ is defined only at the two clicks. The flow of frame $i$ at $\rho_i$ is evidently meant; $\mathcal{F}$ carries no frame index.
4. §7.1 gives 1,280 videos for TAP-Vid-Kinetics; §1, Table 1 and Table 2 give 1,189. Derived: 31,301 points / 1,189 = 26.3, the average of Table 2, so 1,189 is the consistent value (1,280 would give 24.5).
5. §7.1: "58.6 $<\delta^x_{avg}$ on Kinetics, and 36.4 Average Jaccard, versus 46.6 and 60.9 respectively" has the two comparison values in the reverse order (60.9 is $<\delta^x_{avg}$, 46.6 is AJ).
6. Table 3 bolds PIPs's DAVIS OA of 82.1; TAP-Net's 82.3 is higher. Table 4 bolds the RGB-Stacking OA of 90.4 (Kubric only); the JHMDB-tuned model has 90.9, which also contradicts the caption's claim that this fine-tuning harms every data set except JHMDB, for that one metric.
7. Table 3's caption writes "AO" for OA and says TAP-Net "outperforms all prior works, often by a wide margin"; on RGB-Stacking OA, Kubric-VFS-Like (91.9) is higher than TAP-Net (90.4), as is the concurrent PIPs (91.6). §7 likewise says "by a large margin" on all 4 data sets; on DAVIS the best prior baseline, COTR, is 3.0 AJ below TAP-Net.
8. Table 3 stars COTR's Kinetics values as a subset but not PIPs's, which App. I says came from 167 videos.
9. The validation Kubric videos are "2 seconds (50 frames at 25 FPS)" in §5.2 and "2-seconds (24-frame)" in App. F.1. Derived: both are 2 s. 24 frames is the clip at Kubric's 12 fps; the same paragraph of App. F.1 raises the rate to 25 fps, which gives the 50 frames that were annotated. An unclear wording, not a contradiction.
10. §4, Stage 2, says annotators "must annotate every other frame", then that labelling every frame is prohibitive and the assist fills the tracks; what is clicked versus produced is described more precisely in §4.2.
11. Listing 1 returns an undefined track distance for `<= 10` jointly visible frames; App. E says "less than 10".
12. App. F.1: "for $<\delta^0$ (1 pixel away) it has increased by over 25% in absolute terms" follows a clause about the error rate, but it is the accuracy that rose (41.2 → 66.6).
13. §3 says the three non-Kubric sets are held out "exclusively for testing"; App. G.1 says hyperparameters were tuned primarily on DAVIS, and §4.3 recommends DAVIS for validation. TAP-Net's DAVIS numbers are on its tuning set.
14. §6.1.1 writes the query's feature grid as $F_t$ where $F_{t_q}$ is meant (Fig. 7).
15. §5.1 says most tracks span all 250 frames; in the Fig. 6 track-length histogram the last bin holds under 0.4 of the tracks (read from the plot). The sentence may mean the most common length.

# Not stated (summary)

Aggregation order of all metrics; a general rule for the query frame; resizing of non-square video; pixel-coordinate convention; TAP-Net's occlusion threshold, run time, size; behaviour of RAFT and Kubric-VFS-Like before a strided query; several synthetic-sampling details (above); spread over seeds or confidence intervals for any result.

# Repository facts (not statements of the paper)

`google-deepmind/tapnet` (the paper's `deepmind/tapnet` link redirects there), read on 2027-01-01 through the GitHub API: not a fork, Apache-2.0, head `ceedd60bb9f6c9f7c74796e4445aff6c6ddf7c9b`. The state nearest before arXiv v2 in the evaluator file is `b6da145f1a6c6d924f39fff64d3e98301a0bb4ca` (26 Jan 2023). Both agree unless noted.

Metrics, `compute_tapvid_metrics` in `evaluation_datasets.py` (`tapnet/tapvid/` at the head):

- Distance test strict: squared error below the squared threshold.
- The query frame is not evaluated, in either mode (since `4438dde0a3e5d07c27cb3ae7263dc6a52fc6840e`, 10 Oct 2022, before arXiv v1). Strided: all other frames, before and after the query. First: only frames after the query.
- "First" mode before `3c127551a880808cbcbe98c03323935cdf2174c3` (13 Jul 2023, "bugfix query first evaluation") indexed the wrong axis and did not remove the frames before the query. Whether Table 8 was computed with that code is not known.
- Counts are pooled over all (query, frame) pairs of one video, the ratio is taken per video and threshold, then averaged over the five thresholds, then over videos with equal weight ("a simple mean of the metrics across the full set of videos").
- Videos are resized directly to 256×256, without keeping the aspect ratio; coordinates are raster coordinates with (0, 0) at the upper-left corner of the upper-left pixel.
- README: the output for one query point should not depend on the other queries; this is not enforced by the code.

TAP-Net at `b6da145`:

- Loss: 100 × Huber + occlusion cross entropy, each averaged over queries and frames; Huber transition at 4 px, scaled by 4/256² to the $[-1, 1]$ range.
- Occluded if the logit is above 0 (probability above 0.5). Features are normalized to unit length; the heatmap is multiplied by 10 before the softmax; no ReLU acts on the cost volume itself, unlike §6.1.1. At the query frame the query position is returned unchanged.
- The cycle-consistency limit of 48 px is used for Kubric-VFS-Like, at 256×256.
- The README speaks of 1,000 Kinetics videos; the training configuration has 100,000 steps against 50,000 in App. G.1.

# Atlas update plan

No page for point tracking exists (checked in `content/{algorithms,models,concepts}`). No relation to an existing page is confirmed, so no `Relations:` line is recorded.

## NEW: point-tracking
Type: concept (survey)
Category: features (family `optical-flow-and-tracking` in `content/families.yaml`)
Primary source: this paper
- Definition: query $(x, y, t)$, per-frame position and occlusion flag; which surfaces count; difference from two-frame flow and from keypoint matching.
- Mathematical description: OA, $<\delta^x_{avg}$, AJ with the thresholds and the 256×256 frame; label any formula as a formalisation of the prose; first and strided query modes.
- Numerical concerns: query mode and resolution with every number; annotation precision (Table 6); aggregation and the query frame are not specified by the paper, only by the released evaluator.
- Data: the four-data-set table; how real and synthetic ground truth were made.
- Methods: TAP-Net from this paper; TAPIR and CoTracker from their notes.
- References: this paper; `doersch2023-tapir`; `karaev2024-cotracker`.

## UPDATE: optical-flow
Section: Where it appears (or equivalent)
- Optional sentence: tracking a point over a whole video with occlusion is a separate task; chaining two-frame flow accumulates error (§7, App. I).

## UPDATE: raft
Section: body text on uses (no relation edge)
- Optional sentence: RAFT flow drives the TAP-Vid annotation assist (§4.2); chained RAFT is a baseline, 30.0 AJ on TAP-Vid-DAVIS strided at 256×256 (Table 3, App. H).

# Provenance

- Task: Abstract; §1, pp. 1-2; Fig. 1, p. 2; §3, p. 4. Contributions: §1, p. 2; §6.1, p. 10. Related work: §2, pp. 2-4; Table 1, p. 4.
- Data sets: §3 and §3.1, pp. 4-5; Table 2, p. 5; App. D, pp. 20, 25.
- Annotation: §4, pp. 5-6; Figs. 4, 5, p. 6; §4.1, §4.2, Eq. 1, p. 7; App. C, p. 20; Fig. 13, p. 25.
- Metrics and protocol: §4.3, pp. 7-8; App. F, Tables 5, 6, pp. 27-28; App. H, Table 8, p. 29.
- Statistics: §5.1, Fig. 6, pp. 8-9; App. E, Listing 1, pp. 25-26; App. J, p. 30.
- Validation: §5.2, p. 9; App. F.1, F.2, p. 27.
- TAP-Net: §6.1, Figs. 7, 8, Eqs. 2, 3, pp. 9-11; App. G, G.1, pp. 27-28; G.2, Table 7, pp. 28-29.
- Baselines: §6, p. 9; App. I, pp. 29-30. Results: §7, Table 3, pp. 11-12; §7.1, Table 4, pp. 12-13.
- Limits: §8, p. 13; App. H, p. 29.

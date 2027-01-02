---
paper_id: nie2023-udis-plus-plus
title: "Parallax-Tolerant Unsupervised Deep Image Stitching"
authors: ["L. Nie", "C. Lin", "K. Liao", "S. Liu", "Y. Zhao"]
year: 2023
url: https://arxiv.org/pdf/2302.08207
created: 2027-01-02
relevant_atlas_pages: [spatially-varying-image-stitching, homography, apap-image-stitching, resnet, unet-segmentation]
---

Cache edition note: the cached PDF is arXiv:2302.08207v2 (22 Jul 2023), 20 pages. Pages 1-10 are the main paper and references, pages 11-20 the supplementary material (its §§A-E, cited below as "Supp. A" etc.). The registry gives the venue as ICCV 2023; the published conference version was not compared. Bracketed numbers such as [41] are the paper's reference numbers.

# Setting

Two-image stitching. Input: a reference image $I_r$ and a target image $I_t$ with overlapping regions (§3, p. 3). Output of the first stage: a warp and the two warped images $I_{wr}, I_{wt}$. Output of the second stage: two composition masks $M_{cr}, M_{ct}$ and the stitched image

$$
S = M_{cr} \times I_{wr} + M_{ct} \times I_{wt} \qquad \text{(Eq. 1)}.
$$

The method is named UDIS++ (Abstract). Both stages are trained without stitched ground-truth labels (§1, §3). Code: https://github.com/nie-lang/UDIS2 (Abstract; licence not stated in the paper). What the code at a pinned commit does is recorded apart from the paper in "Repository facts".

# Core idea

A first network predicts a global homography, as four corner motions, and then residual motions of a regular grid of thin-plate-spline (TPS) control points on the target image; the control points with their total motions define a TPS warp (§3.1, Fig. 2). It is trained with a photometric L1 loss in the overlap plus two constraints on the shape of the control mesh (Eqs. 5-8). A second, UNet-like network takes the two warped images and predicts a soft composition mask, trained with a boundary loss that fixes the ends of a "seam" and two smoothness losses that shape it (§3.2, Eqs. 9-12). For data unlike the training data, the warp stage is further optimised per input with the TPS photometric term alone (§3.3, Eq. 13).

# Claimed contributions

Quoted or paraphrased from §1, p. 2 (the authors' claims).

- C1: "a robust and flexible warp by parameterizing the homography and thin-plate spline into unified representations, realizing unsupervised content alignment and shape preservation in various scenes".
- C2: a composition approach that generates "seamless stitched images via unsupervised learning for composition masks"; compared with the reconstruction of [41] it "eliminates parallax artifacts without introducing undesirable blurs".
- C3: "a simple iterative strategy to enhance warp adaption in different datasets and resolutions".
- Further claim (Supp. B.4, p. 12): "the first deep learning-based stitching scheme that utilizes TPS transformations"; earlier TPS stitching methods are described there as traditional feature-based ones (ELA [28] as the example).

# Warp model (§3.1)

## Homography (§3.1.1)

8 degrees of freedom. Parameterised as the motions of four vertices (the 4-pt parameterisation of [9]) and solved to a $3\times3$ matrix by DLT (§3.1.1, p. 3). The paper gives the guarantee of non-singularity as the reason, citing [39].

## Thin-plate spline (Eqs. 2-4)

Two sets of control points in one-to-one correspondence: $P=[p_1,\dots,p_N]^T$ on a "flat image" and $P'=[p'_1,\dots,p'_N]^T$ on the warped image, $p_i,p'_i\in\mathbb R^{2\times1}$.

$$
p' = \mathcal T(p) = C + Mp + \sum_{i=1}^{N} w_i\, O(\lVert p-p_i\rVert_2), \qquad O(r)=r^2\log r^2 \qquad \text{(Eq. 2)}
$$

with $C\in\mathbb R^{2\times1}$, $M\in\mathbb R^{2\times2}$, $w_i\in\mathbb R^{2\times1}$, under the side conditions

$$
\sum_{i=1}^N w_i = 0 \quad\text{and}\quad \sum_{i=1}^N p_i w_i^T = 0 \qquad \text{(Eq. 3)}.
$$

$$
\begin{bmatrix} C\\ M\\ W\end{bmatrix} =
\begin{bmatrix} \mathbb 1 & P & K\\ 0 & 0 & \mathbb 1^T\\ 0 & 0 & P^T\end{bmatrix}^{-1}
\begin{bmatrix} P'\\ 0\\ 0\end{bmatrix} \qquad \text{(Eq. 4)}
$$

$\mathbb 1$ is an $N\times1$ vector of ones, $k_{ij}=O(\lVert p_i-p_j\rVert_2)$ (see the misprint list on transposes).

Control points: $(U+1)\times(V+1)$ points "evenly distributed on the target image" (§3.1.1); $U=V=12$, so $13\times13$ (§4.1). Derived: $N=169$, the system of Eq. 4 has size $N+3=172$, and the TPS is fixed by $2N=338$ numbers (the control-point positions).

Direction as written: the flat image is the target image, and $\mathcal T$ maps a point of the target image to its position in the warped image (§3.1.1; Supp. B.1, p. 11, calls $\mathcal T(p)-p$ the motion of a control point). Supp. B.3 says the warped target is produced by backward interpolation (for each point of the warped image, find its location in the target image, then sample bilinearly). Which TPS is solved to get that backward map (source and destination sets swapped, or another construction) is not stated; the repository swaps the sets (see Repository facts).

## Thin-plate energy (Supp. B.1, Eqs. 14-15)

$$
\varepsilon = \varepsilon_{alignment} + \lambda\,\varepsilon_{distortion},\quad
\varepsilon_{alignment}=\sum_{i=1}^N \lVert p'-\mathcal T(p)\rVert^2,
$$
$$
\varepsilon_{distortion}=\iint_{\mathbb R^2}\left(\Big(\tfrac{\partial^2\mathcal T}{\partial x^2}\Big)^2+2\Big(\tfrac{\partial^2\mathcal T}{\partial x\,\partial y}\Big)^2+\Big(\tfrac{\partial^2\mathcal T}{\partial y^2}\Big)^2\right)dx\,dy .
$$

This $\lambda$ is the TPS smoothing factor, not the $\lambda$ of Eq. 6. The implementation sets it to 0, so the warp is required to reproduce the predicted control-point motions (Supp. B.1).

## Why TPS and not a multi-homography mesh (§3.1.1; Supp. B.3)

In the authors' account, backward warping with a mesh of homographies needs, for each output pixel, the cell of an irregular and possibly non-convex warped mesh that contains it, which is hard to run in parallel on a GPU; with TPS all pixels share one function (Eq. 16, a repeat of Eq. 2) influenced by all control points, so the warp parallelises. No timing of the two inside training is reported.

# Warp network (§3.1.2, Fig. 2)

1. Backbone: ResNet50 with pretrained parameters, weights shared between $I_r$ and $I_t$. The text says it maps a 3-channel image to semantic features at 1/16 of the original resolution; features at 1/8 are used in the second step.
2. Contextual correlation layer [43] on $F_r^{1/16}, F_t^{1/16}$, which aggregates the correlation into 2-channel feature flows.
3. Regression network 1: outputs the 4-pt motion (8 numbers, derived); DLT gives $\mathcal H$.
4. $F_t^{1/8}$ is warped by $\mathcal H$.
5. Second contextual correlation layer on $F_r^{1/8}$ and the warped $F_t^{1/8}$.
6. Regression network 2: outputs the residual motion of each control point.
7. Total motion = initial motion given by $\mathcal H$ plus residual; TPS parameters by Eq. 4; warp by TPS.

Layer counts, channel numbers and other details of the two regression networks are not given: Supp. A says they were left out deliberately and refers to the code. The internals of the correlation layer are in [43], not in this paper.

# Warp losses (§3.1.3)

$$
\mathcal L^w = \mathcal L^w_{alignment} + \omega\,\mathcal L^w_{distortion}, \qquad \omega = 10 \qquad \text{(Eq. 5; §4.1)}
$$

## Alignment (Eq. 6)

$$
\begin{aligned}
\mathcal L^w_{alignment} ={}& \lambda\lVert I_r\cdot\varphi(\mathbb 1,\mathcal H)-\varphi(I_t,\mathcal H)\rVert_1 \\
&+ \lambda\lVert I_t\cdot\varphi(\mathbb 1,\mathcal H^{-1})-\varphi(I_r,\mathcal H^{-1})\rVert_1 \\
&+ \lVert I_r\cdot\varphi(\mathbb 1,\mathcal{TPS})-\varphi(I_t,\mathcal{TPS})\rVert_1 , \qquad \lambda = 3 \ (\S 4.1).
\end{aligned}
$$

$\varphi(\cdot,\cdot)$ is the warping operation and $\mathbb 1$ an all-one matrix of the resolution of $I_r$. $\varphi(\mathbb 1,\cdot)$ therefore acts as the validity mask of the warped image, so each term compares the two images where the warped one has content (derived). The homography is penalised in both directions (target into the reference frame, reference into the target frame); the TPS only in one (target into the reference frame). Whether the L1 norm is a sum or a mean, and how colour channels are combined, are not stated.

## Distortion (Eqs. 7-8)

Adjacent control points "in the warped target image" are linked into a mesh. Table 4's caption writes the distortion term as $\ell_{inter}+\ell_{intra}$ (unit weights).

Intra-grid constraint, penalising edges longer than a threshold:

$$
\ell_{intra} = \frac{1}{(U+1)\times V}\sum_{\{\vec e_{hor}\}}\sigma\Big(\langle\vec e,\vec i\rangle-\tfrac{2W}{V}\Big) + \frac{1}{U\times(V+1)}\sum_{\{\vec e_{ver}\}}\sigma\Big(\langle\vec e,\vec j\rangle-\tfrac{2H}{U}\Big) \qquad \text{(Eq. 7)}
$$

$\vec i,\vec j$ are the horizontal and vertical unit vectors, $\sigma$ is ReLU. $W, H$ are not defined in the text; from the formula they are the image width and height (derived; $W$ is also the TPS weight matrix of Eq. 4). The sums run over all horizontal and all vertical edges, with no overlap mask. Derived: $V$ is the number of cells horizontally and $U$ vertically, there are $13\times12=156$ edges of each kind, and an edge is penalised only when its signed projection on its axis exceeds twice the initial cell size. A short, collapsed or reversed edge costs nothing in this term.

Inter-grid constraint, keeping successive edges (horizontal or vertical) collinear:

$$
\ell_{inter} = \frac{1}{Q}\sum_{\{\vec e_{s1},\vec e_{s2}\}} S_{s1,s2}\cdot\Big(1-\frac{\langle\vec e_{s1},\vec e_{s2}\rangle}{\lVert\vec e_{s1}\rVert\cdot\lVert\vec e_{s2}\rVert}\Big) \qquad \text{(Eq. 8)}
$$

$Q$ is the number of edge pairs; $S_{s1,s2}$ is 1 if the pair lies in a non-overlapping region and 0 otherwise. How a pair is judged to lie in such a region is not stated. Derived: if successive pairs are counted in both directions, $13\times11=143$ horizontal plus 143 vertical pairs, $Q=286$.

Alternative tried and dropped (§3.1.3, p. 4): fitting a similarity transform by DLT to every non-overlapping cell and using the 4-pt projective error as loss, as in traditional methods [16, 37]; the authors report that it "does not work in deep learning schemes".

# Content outside the overlap

- The alignment loss (Eq. 6) has no data outside the overlap.
- The warp there is the same single TPS; all control points influence every pixel (Supp. B.3). Its shape is constrained by $\ell_{inter}$ (non-overlap only) and $\ell_{intra}$ (everywhere) (§3.1.3; Supp. B.2).
- No explicit transition from the local warp to a homography or similarity is used.
- The reference image enters composition as $I_{wr}$, placed on a larger canvas; the figures show it only shifted, and only the target deformed (Figs. 2, 23; derived from the figures and Eqs. 6, 13). How the canvas size is computed is not stated.

# Composition network (§3.2)

Motivation (§3.2.1): dynamic programming is not differentiable and the integer labels of graph cuts truncate gradients, so the hard label is relaxed to a soft mask with real values.

Architecture (§3.2.2): UNet-like [45]. A first design that concatenated the warped images at the input was replaced, because it mixed the two images' features too early. In the final design the encoder processes $I_{wr}$ and $I_{wt}$ separately with shared weights; in place of the skip connections, the features of $I_{wt}$ are subtracted from those of $I_{wr}$ and the residuals at each resolution go to the decoder. The last layer has 1 filter and a sigmoid and gives $M_{cr}$. $M_{ct}$ is "easily obtained by simple post-processing" (the operation is not stated). Depth and channel numbers are not stated.

## Losses

$$
\mathcal L^c = \alpha\,\mathcal L^c_{boundary} + \beta\,\mathcal L^c_{smoothness},\qquad \alpha=10{,}000,\ \beta=1{,}000 \qquad \text{(Eq. 9; §4.1)}
$$

Boundary term (Eqs. 10 and 17, identical):

$$
\mathcal L^c_{boundary} = \lVert (S-I_{wr})\cdot M_{br}\rVert_1 + \lVert (S-I_{wt})\cdot M_{bt}\rVert_1 .
$$

Boundary masks from the warped validity masks $M_r, M_t$ (Supp. C.1, Eq. 18):

$$
M_{br} = M_r\cdot\mathscr E(M_t), \qquad M_{bt} = M_t\cdot\mathscr E(M_r),
$$

$\mathscr E$ being edge extraction, implementable with convolution layers with Sobel filters. So $M_{br}$ is the part of the target's outline that lies inside the reference, where $S$ is pushed to the reference; $M_{bt}$ is the converse (derived reading of Eq. 18 and Fig. 9). The two masks share two intersection pixels; the ambiguity there fixes the two end points of the "seam" (§3.2.3; Supp. C.1, Fig. 9a).

Smoothness term: $\mathcal L^c_{smoothness}=\ell_D+\ell_S$ (§3.2.3), with $D=(I_{wr}-I_{wt})^2$:

$$
\ell_D = \sum_{i,j}\lvert M^{i,j}_{cr}-M^{i+1,j}_{cr}\rvert\,(D^{i,j}+D^{i+1,j}) + \sum_{i,j}\lvert M^{i,j}_{cr}-M^{i,j+1}_{cr}\rvert\,(D^{i,j}+D^{i,j+1}) \qquad \text{(Eq. 11)}
$$

$$
\ell_S = \sum_{i,j}\lvert M^{i,j}_{cr}-M^{i+1,j}_{cr}\rvert\cdot\lvert S^{i,j}-S^{i+1,j}\rvert + \sum_{i,j}\lvert M^{i,j}_{cr}-M^{i,j+1}_{cr}\rvert\cdot\lvert S^{i,j}-S^{i,j+1}\rvert \qquad \text{(Eq. 12)}
$$

Each horizontal and vertical neighbour pair enters each term once (one forward difference per direction). $\ell_D$ places the mask transition where the warped images agree; $\ell_S$ asks for a smooth result across the transition. The restriction of the sums to the overlap, any normalisation and the treatment of colour channels are not stated.

The photometric difference is used only in training; inference takes the two warped images and predicts the mask (§3.2.3). The authors' robustness argument is that the network learns feature differences that show misalignment invisible in the colour difference, illustrated by one low-light example (Supp. D.1, Fig. 11b).

The learned transition is much wider than a binary seam-cutting boundary (Supp. C.2, Fig. 10); for this reason and because the mask values are real, the authors give no quantitative metric for composition (§4.2.2; Supp. C.2).

# Iterative warp adaptation (§3.3)

$$
\mathcal L^w_{adaption} = \lVert I_r\cdot\varphi(\mathbb 1,\mathcal{TPS})-\varphi(I_t,\mathcal{TPS})\rVert_1 \qquad \text{(Eq. 13)}
$$

Starts from the pretrained warp model; the homography alignment loss and the distortion loss of Eq. 5 are removed, on the argument that the pretrained model already learned them. No labels. It can run on a single sample. It stops when the iteration number reaches $T=50$ or when "consecutive optimization errors (Eq. 13) are lower than $\tau$", $\tau=10^{-4}$ (§3.3, §4.1). The sentence leaves open whether the error itself or its change is compared with $\tau$; the repository compares the change. About 0.1 s per iteration (§3.3; image size and hardware not given in that sentence). Which parameters are updated, the optimiser and the learning rate of adaptation are not stated. Not applied to UDIS-D images (Fig. 23 caption). Examples: Fig. 3 ("railtrack", iterations 0, 10, 20, 30), Figs. 5, 19, 23.

# Training (§4.1)

| Item | Value |
|---|---|
| Training data | UDIS-D [41] |
| Epochs, warp / composition | 100 / 50 |
| Optimiser | Adam |
| Learning rate | initial $10^{-4}$, exponential decay (rate not stated) |
| $\omega$, $\lambda$ (warp) | 10, 3 |
| $\alpha$, $\beta$ (composition) | 10,000, 1,000 |
| Control points | $(12+1)\times(12+1)$ |
| $\tau$, $T$ (adaptation) | $10^{-4}$, 50 |
| Framework, GPU | PyTorch, one NVIDIA RTX 3090 Ti |

Not stated: training-set size, training resolution, batch size, augmentation, data set of the ResNet50 pretraining, whether the backbone is frozen. The two stages have separate epoch counts and losses; the composition stage takes the warped images as input (§3).

# Reported results

## Warp, quantitative (Table 1, p. 7)

Data: UDIS-D test set, 1,106 samples. Metrics: PSNR and SSIM, "the same metrics as UDIS [41]" (§4.2.1); the image region over which they are computed is not stated in this paper. Samples are split into Easy / Moderate / Hard "according to the performance as [41, 43]"; the ratios are not stated here. All methods, including the authors', use average fusion, so the table measures the warp only. The repository's evaluation script settles the region and the split (see Repository facts). SIFT+RANSAC is the authors' implementation; the other baselines use official code with default parameters. $I_{3\times3}$ is the identity ("no warping"), also substituted when a traditional method crashes on a sample; the number of such samples is not stated.

| Method | PSNR Easy | Mod. | Hard | Avg. | SSIM Easy | Mod. | Hard | Avg. |
|---|---|---|---|---|---|---|---|---|
| $I_{3\times3}$ | 15.87 | 12.76 | 10.68 | 12.86 | 0.530 | 0.286 | 0.146 | 0.303 |
| SIFT [38] + RANSAC [12] | 28.75 | 24.08 | 18.55 | 23.27 | 0.916 | 0.833 | 0.636 | 0.779 |
| APAP [50] | 27.96 | 24.39 | 20.21 | 23.79 | 0.901 | 0.837 | 0.682 | 0.794 |
| ELA [28] | 29.36 | 25.10 | 19.19 | 24.01 | 0.917 | 0.855 | 0.691 | 0.808 |
| SPW [32] | 26.98 | 22.67 | 16.77 | 21.60 | 0.880 | 0.758 | 0.490 | 0.687 |
| LPC [19] | 26.94 | 22.63 | 19.31 | 22.59 | 0.878 | 0.764 | 0.610 | 0.736 |
| UDIS warp [41] | 25.16 | 20.96 | 18.36 | 21.17 | 0.834 | 0.669 | 0.495 | 0.648 |
| Proposed warp | 30.19 | 25.84 | 21.57 | 25.43 | 0.933 | 0.875 | 0.739 | 0.838 |

Derived: every "Average" equals $0.3\,\text{Easy}+0.3\,\text{Moderate}+0.4\,\text{Hard}$ to within 0.01, which is consistent with a 30/30/40 split.

## Ablations on UDIS-D (Supp. E.5, p. 15)

Table 4, distortion terms:

| Loss | PSNR | SSIM |
|---|---|---|
| without $\ell_{inter}+\ell_{intra}$ | 25.54 | 0.841 |
| without $\ell_{intra}$ | 25.53 | 0.840 |
| without $\ell_{inter}$ | 25.48 | 0.839 |
| full | 25.43 | 0.838 |

The effect of these terms on shape is shown qualitatively only (Fig. 7 top): the authors attribute structural preservation to $\ell_{inter}$ and reduced projective distortion to $\ell_{intra}$ (§4.3).

Table 5, warp architecture:

| Architecture | PSNR | SSIM |
|---|---|---|
| Homography + Homography | 24.46 | 0.802 |
| TPS + TPS | 25.31 | 0.836 |
| Homography + TPS | 25.43 | 0.838 |

The text adds that homography + TPS has "less computational cost" than TPS + TPS; no cost figures are given.

Composition smoothness terms: qualitative only (Fig. 7 bottom: without both, without $\ell_D$, without $\ell_S$, full). No ablation of the boundary term, the Siamese encoder, the residual skips or the adaptation is tabulated.

## Running time

Table 2, warp, elapsed seconds per case. CPU: Intel i7-9750H 2.60 GHz; GPU: NVIDIA RTX 3090 Ti. Data: one column per traditional data set.

| Method | Railtrack [50], $1500\times2000$ | Fence [34], $1088\times816$ | Carpark [13], $490\times653$ |
|---|---|---|---|
| APAP [50], CPU | 20.921 | 4.427 | 2.005 |
| ELA [28], CPU | 18.982 | 4.739 | 2.179 |
| SPW [32], CPU | 227.762 | 4.787 | 6.583 |
| LPC [19], CPU | 2805.3 | 9.115 | 40.443 |
| Proposed warp, CPU | 12.073 | 5.025 | 3.486 |
| Proposed warp, GPU | 0.731 | 0.210 | 0.117 |

Table 3, composition on images already warped by the proposed warp, elapsed seconds, same hardware:

| Method | Railtrack, $1831\times3193$ | Fence, $1298\times1320$ | Carpark, $718\times1186$ |
|---|---|---|---|
| Perception-based seam cutting [30], CPU | 46.657 | 4.058 | 0.873 |
| Reconstruction [41], CPU | 304.963 | 80.837 | 10.734 |
| Proposed composition, CPU | 22.778 | 6.666 | 3.286 |
| Proposed composition, GPU | 0.532 | 0.143 | 0.071 |

The speed advantage claimed in the text is "with GPU acceleration". On CPU the proposed warp is slower than APAP and ELA on Carpark and than APAP, ELA and SPW on Fence, and the proposed composition is slower than seam cutting [30] on Fence and Carpark (read from Tables 2-3). Derived GPU sum of warp and composition: 1.263 s, 0.353 s, 0.188 s. Whether adaptation iterations are included is not stated.

## User study (Supp. E.3, Fig. 13, p. 14)

20 participants (10 with a computer-vision background, 10 without), each comparing on all 1,106 UDIS-D test cases the complete method with LPC [19] + seam cutting and with UDIS [41] + reconstruction; order randomised, zoom allowed. Percentages are printed on the bars.

| Comparison | Both good | Both bad | Proposed preferred | Other preferred |
|---|---|---|---|---|
| vs. LPC | 83.36 | 1.45 | 10.94 | 4.25 |
| vs. UDIS | 89.63 | 0.99 | 7.23 | 2.15 |

## Qualitative results

- Warp on UDIS-D: Figs. 4, 18; projective distortion against APAP: Fig. 12. Warp on other data: Fig. 5 ("boardingBridge" [28], $1440\times2160$), Fig. 19 ("Gym" $960\times1280$ and "Building" $960\times720$ [28]), each with and without adaptation.
- Composition: Figs. 6 and 20 warp the images by SIFT+RANSAC, to show parallax artifacts more clearly (§4.2.2; Fig. 20 caption), not by the proposed warp. Fig. 10 compares the masks with those of seam cutting [30].
- Complete pipeline: Fig. 21; traditional data sets [28, 35, 50, 13, 51]: Fig. 22; intermediate results on a case from [35] ($750\times1000$ inputs; $826\times1444$ warped, $823\times1451$ after adaptation): Fig. 23.
- Low texture and low light: Fig. 17, where the authors report that the traditional method shown (LPC) fails for lack of geometric features.

## More than two images (Supp. E.6, p. 15)

The method is for two images. The authors say several images can be handled "by performing multiple pairwise stitching" and show one four-image result (Fig. 16, data from [14]). Order, choice of reference, canvas, any global alignment and drift handling are not stated.

# Assumptions

1. Two images with an overlap; one is the reference and defines the output frame (§3). Hard.
2. The overlap carries enough photometric agreement to drive an L1 loss (Eq. 6); no exposure or colour compensation is described. Soft (derived).
3. A homography followed by a smooth TPS on a $13\times13$ grid is enough for coarse alignment; remaining parallax is left to the composition mask (§1, §3; derived). Soft.
4. The TPS interpolates the predicted control motions exactly (Supp. B.1).
5. Inputs resemble UDIS-D, or per-input adaptation is run (§1, §3.3). Soft.
6. Traditional feature requirements (points, lines, edges) are not needed; the authors argue this from learned semantic features (§1; Supp. D.1).

# Failure regime

- The paper has no limitations or failure-case section for the proposed method.
- Reported quality falls with difficulty: 30.19 dB (Easy) to 21.57 dB (Hard) PSNR on UDIS-D (Table 1).
- Cross-data-set and cross-resolution use shows residual misalignment that the adaptation is meant to reduce (§3.3, Figs. 3, 23).
- Derived: $\ell_{intra}$ does not penalise collapsed or folded cells; no loss term listed does so directly, apart from the angle term $\ell_{inter}$ outside the overlap.
- Derived: a single smooth TPS cannot represent discontinuities of the displacement field at depth edges or disocclusions; there the result depends on the mask avoiding the misaligned content.

# Numerical sensitivity

- Homography: 4-pt parameterisation chosen over matrix regression (§3.1.1). DLT coordinate normalisation, image coordinate origin and any normalisation of coordinates for the TPS are not stated.
- $O(r)=r^2\log r^2$ needs its limit value 0 on the diagonal of $K$ (derived; not stated).
- In the direction written in Eq. 4, the matrix depends only on the fixed regular grid, so its inverse could be precomputed (derived). This does not hold if source and destination are swapped for backward warping.
- Eq. 8 divides by edge lengths; no guard is stated (derived).
- The balance of the loss weights depends on whether norms and sums are averaged, which is not stated; the large $\alpha,\beta$ cannot be reused without that (derived).
- $\tau=10^{-4}$ likewise depends on the normalisation of Eq. 13 (derived).

# Applicability

- Use when (the authors' case): two views with large parallax, low texture or low light where feature-based warps fail; a GPU is available (§1, §5).
- Don't use when (derived): no GPU and small images, where Tables 2-3 show some traditional methods are faster; a multi-image panorama needing global alignment.
- Compared against: SIFT+RANSAC (the AutoStitch [4] pipeline), APAP [50], ELA [28], SPW [32], LPC [19], UDIS warp [41] (warp); perception-based seam cutting [30], UDIS reconstruction [41] (composition); LPC and UDIS pipelines (complete).

# Stated relations

Paper-id or slug targets only. Slugs checked on disk; ids checked in `docs/papers/index.yaml`. UDIS [41] (the authors' earlier method, TIP 2021) and ELA, SPW, LPC have no page and no registry entry, so they are named here in prose: the paper positions UDIS++ against UDIS as replacing feature-to-pixel reconstruction, which blurs parallax regions, by a learned mask, and the homography by homography + TPS (§1, §2.2, §3.2.1).

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| apap-image-stitching | "The TPS warp is more appropriate than the traditional mesh-based multi-homography warp [50] in deep stitching" (Supp. B.3); compared in Tables 1-2 | learned_alternative_of (authored on udis-plus-plus) | medium | Direct quantitative comparison; APAP with default parameters and average fusion. |
| brown2007-panoramic-stitching | "SIFT [38]+RANSAC [12] (the pipeline of AutoStitch [4])" (§4.2.1) | none | - | The baseline is the authors' own two-image SIFT+RANSAC warp; the multi-image system of [4] (bundle adjustment, multi-band blending) is neither run nor replaced. |
| kwatra2003-graphcut-textures | seam cutting by "dynamic programming [2] or graph-cut optimization [22] ... shows over-reliance on photometric differences. An intuitive idea is to cooperate the motivation of seam cutting into a learning framework" (§3.2.1) | none | - | [22] is cited as the optimiser of seam cutting and is not run; the comparison is with seam cutting [30] (pictures and time). The method of [22] is texture synthesis, which UDIS++ does not address. Link in prose. |
| resnet | "we adopt ResNet50 [17] with pretrained parameters as our backbone" (§3.1.2) | feeds_into (authored on resnet) | medium | Backbone only; the contribution is the warp and the composition, and no other backbone is tested. |
| unet-segmentation | "exploit the UNet-like network [45] as our composition network" (§3.2.2) | feeds_into (authored on unet-segmentation) | medium | Skips replaced by feature residuals of a shared encoder. |
| zhang2014-parallax-tolerant-stitching | seam cutting "is also applied in image alignment to find the best alignment warp with minimal seam-based cost [14, 51, 35, 29]" (§2.1) | none | - | Cited only; its data appear in Fig. 22. |
| lin2015-aanap | SIFT is used for "AANAP [34] ... for better shape preservation" (§2.1, paraphrased grouping) | none | - | Cited only; "Fence" data used in Tables 2-3. |
| chang2014-half-projective-warps | "SPHP [5] ... for better shape preservation" (§2.1) | none | - | Cited only. |
| gao2011-dual-homography | DHW among the "flexible warps" (§2.1) | none | - | Cited only; "Carpark" data used in Tables 2-3. |
| lin2011-svastitching | SVA among the "flexible warps" (§2.1) | none | - | Cited only. |

# Connections

- Builds on: UDIS [41], contextual correlation [43], mesh-shape penalty of deep rectangling [42], 4-pt homography parameterisation [9], TPS [3, 20], he2016-resnet, ronneberger2015-unet.
- Enables: not stated.
- Refutes / supersedes: none claimed formally; the authors report better results than UDIS [41] on UDIS-D (Table 1, Fig. 13).

# Suspected misprints and inconsistencies

1. Supp. E.5: "the SSIM merely decreases 0.03" with the distortion terms. Table 4 gives 0.841 to 0.838, a decrease of 0.003.
2. §1, p. 2: low-texture and large-parallax examples are referred to as "Fig. 9b" and "Fig. 9a"; they are Fig. 1b and Fig. 1a. Fig. 9 is the supplementary boundary-term figure. §4.2.3 likewise sends the reader to "Fig. 9" for the complete-framework comparison with LPC and UDIS, which is Fig. 1 (and Fig. 21). The main text also cites supplementary "Section 2.1", "2.3" and "3.1", which are B.1, B.3 and C.1 in this edition.
3. §2.1: "DFW [13] adopted line segments"; [13] is the dual-homography paper (DHW). Dual-feature warping is reference [31].
4. §3.1.1, after Eq. 4: $W=[w_i,\dots,w_N]^T$ should read $[w_1,\dots,w_N]^T$.
5. Eq. 4 stacks $C$ and $M$, declared as $2\times1$ and $2\times2$, against $P'$ with one point per row; for the product to conform the unknowns must be $C^T$, $M^T$ and rows $w_i^T$ (derived from the dimensions, and confirmed numerically: reading the $2\times2$ block as $M$ instead of $M^T$ breaks Eq. 2).
6. Supp. Eq. 15 writes $\sum_{i=1}^N\lVert p'-\mathcal T(p)\rVert^2$ without the index on $p', p$.
7. The symbol $\lambda$ has two meanings: homography alignment weight (Eq. 6, value 3) and TPS smoothing factor (Eq. 14, value 0). $W$ is both the TPS weight matrix (Eq. 4) and, apparently, the image width (Eq. 7).

# Not stated

In the paper; the next section gives what the repository does on many of these points.

- Network: layers and channels of the regression networks and of the composition network; correlation-layer details; input resolution fed to the network; how motions and warps are rescaled between feature, training and full resolution, including for high-resolution inputs.
- Warp: direction used for backward sampling; coordinate origin and normalisation; canvas size; the test for "non-overlapping" in $S_{s1,s2}$; which four vertices carry the 4-pt motion (Fig. 2 draws the corners of a rectangle).
- Losses: sum or mean, colour-channel handling, image intensity range; overlap restriction of Eqs. 11-12; post-processing that gives $M_{ct}$.
- Training: see the list under Training.
- Evaluation: region of PSNR and SSIM; Easy/Moderate/Hard ratios and the method that ranks the samples; number of traditional-method crashes; whether UDIS was retrained; model size, parameter count, memory.
- Adaptation: updated parameters, optimiser, learning rate, quantitative gain.
- Multi-image: see Supp. E.6 summary above.
- Limitations of the method.

# Repository facts (not statements of the paper)

Read at commit `b4158950ab1411268c67a48169ba732a19d399d0` (2024-10-29, head of `main`) of https://github.com/nie-lang/UDIS2, the repository named in the Abstract. It is not a fork and not archived, has no tags or releases, and carries an Apache-2.0 `LICENSE`. The code was read, not run. Trained weights are linked from the two readme files (Google Drive, Baidu Cloud) without a licence statement of their own.

Warp (`Warp/Codes/network.py`, `utils/torch_tps_transform.py`, `grid_res.py`)

- Size: images are resized to $512\times512$; the fully connected layers fix this input size. At other sizes the predicted motions are multiplied by $W/512$ and $H/512$.
- Homography: the 8 outputs are the motions of the image corners $(0,0),(W,0),(0,H),(W,H)$. $\mathcal H$ maps a pixel of the reference frame to the target image, which is the map needed to sample the target. The initial control points are $\mathcal H^{-1}$ of the regular grid, so they lie in the reference frame; the residual motions are added there.
- TPS for sampling the target: the centres are the moved control points and the values are the regular grid points, that is, Eq. 4 with $P$ and $P'$ exchanged. Its matrix depends on the prediction and is inverted (in double precision) for every pair. The TPS in the direction of Eq. 2 is used only to carry the validity mask back to the target.
- TPS coordinates: $x$ and $y$ are scaled separately to $[-1,1]$; the kernel is $r^2\log(r^2+10^{-6})$.
- Overlap test for $S_{s1,s2}$: the mask is averaged over each cell of the target grid; a cell with a mean below 0.9 is non-overlapping, and a pair counts when both neighbouring cells are.
- Backbone: torchvision's pretrained ResNet50 up to `layer3` (1/16) with `layer2` for 1/8; it is trained with the rest (all parameters go to the optimiser).
- Correlation layer: L2-normalised features, $3\times3$ patches of the target features as filters, softmax with scale 10, expected displacement in two channels.
- Regression network 1: six $3\times3$ convolutions (64, 64, 128, 128, 256, 256) with three poolings, then 4096, 1024, 8. Network 2: eight convolutions (up to 512) with four poolings, then 4096, 2048, 338.
- Canvas: bounding box of the reference image and the moved control points; the reference is only translated.

Losses (`Warp/Codes/loss.py`, `Composition/Codes/loss.py`)

- Images are in $[-1,1]$; every photometric norm or sum is a mean over all pixels of the frame and all channels, not over the overlap.
- Eq. 6 is computed after adding a per-channel constant to the unwarped image that equalises the means in the overlap. The paper does not mention this.
- $\ell_{inter}$ is the mean for horizontal plus the mean for vertical pairs, each summed over the two sides of a cell, so its value is about four times that of Eq. 8 (derived). $\ell_{intra}$ is Eq. 7 with $W=H=512$.
- $\mathscr E$ is not a Sobel filter: the complement of the mask is dilated seven times with a $3\times3$ kernel and multiplied by the mask, a band 7 pixels wide inside the outline.
- $D$ is multiplied by the overlap mask; $S$ is not.

Composition (`Composition/Codes/network.py`): five levels (32, 64, 128, 256, 512 channels; dilations 1 to 5) and four decoder levels. The sigmoid output is used in the overlap only: $M_{cr}=M_r-M_rM_t+M_rM_t\,o$ and $M_{ct}=M_t-M_rM_t+M_rM_t(1-o)$.

Training: Adam $(0.9, 0.999)$, learning rate times 0.97 per epoch, gradient norm clipped at 3, batch 4 (warp) and 1 (composition), random exchange of the two images, and for the warp random brightness and colour factors in $[0.7,1.3]$.

Adaptation (`Warp/Codes/test_other.py`): all network parameters, backbone included, are updated with Adam on the $512\times512$ pair, starting from the optimiser state stored in the checkpoint; the decay factor 0.97 is applied per iteration. It stops when three successive changes of the loss are at most $10^{-4}$, or after 50 iterations.

Evaluation (`Warp/Codes/test.py`): both images are multiplied by the warped mask and PSNR and SSIM are taken over the whole reference frame, so the zeros outside the overlap count as perfect agreement. The scores are sorted from high to low, PSNR and SSIM separately, and cut after 331 and 663 samples (the last slice drops the lowest score); the three groups are therefore ranked by the method's own score, not by a fixed list of samples. How the baselines of Table 1 were split is not in the repository.

Parameters, derived from the layer sizes: warp network 78.0 M (8.5 M in the backbone part, 22.1 M and 47.3 M in the regression networks), composition network 8.6 M.

# Atlas update plan

A model page is warranted: a two-network, self-supervised stitching method described on no current page. The relations in the table above are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: udis-plus-plus
Type: model
Category: domain `stitching` (family per `content/families.yaml`, added in the same change)
Primary source: this paper
- Motivation: feature-based warps need geometric structure and get slow; the earlier deep method (UDIS) blurs large parallax. State as the authors' positioning.
- Architecture: warp network (ResNet50, two contextual correlations, 4-pt homography, then $13\times13$ TPS control residuals); composition network (shared encoder, residual skips, sigmoid mask).
- Training objective: Eqs. 5-8 and 9-12 with weights; boundary masks Eq. 18; note that normalisation is not given.
- Test-time adaptation: Eq. 13, $T$, $\tau$, 0.1 s per iteration.
- Assessment: Table 1 with data set and average-fusion condition; Tables 4-5; user study; GPU and CPU times together; two-image scope; composition evaluated only visually.
- Implementations: the repository named in the Abstract (Apache-2.0, commit in Repository facts).
- Prerequisite candidates: homography, convolutional-neural-network, spatially-varying-image-stitching (and `image-stitching` once written).
- References: this paper; `he2016-resnet`, `ronneberger2015-unet`, `zaragoza2013-apap`.

## UPDATE: spatially-varying-image-stitching
Section: Where it appears, or a short closing paragraph
- One or two sentences: a learned member of the family predicts homography plus TPS control motions without feature matches, then a soft composition mask (§3). Do not extend the 2011-2013 decision table with its PSNR figures; the protocols differ (derived).

## UPDATE: resnet
Section: relations / Where it appears
- Candidate `feeds_into` udis-plus-plus (medium; backbone, §3.1.2), after confirmation.

## UPDATE: unet-segmentation
Section: relations / Where it appears
- Candidate `feeds_into` udis-plus-plus (composition network, §3.2.2), after confirmation.

# Provenance

- Abstract, Fig. 1, positioning, contributions: Abstract, §1, pp. 1-2.
- Related work: §2, pp. 2-3.
- Eq. 1: §3, p. 3. Homography, Eqs. 2-4, control grid: §3.1.1, p. 3.
- Network: §3.1.2 and Fig. 2, p. 4. Eqs. 5-8: §3.1.3, p. 4.
- Composition, Eqs. 9-12: §3.2, p. 5. Eq. 13, adaptation: §3.3, pp. 5-6; Fig. 3.
- Data, settings, constants: §4.1, p. 6. Protocol: §4.2, p. 6. Table 1: p. 7. Tables 2-3, ablation text: §4.3, p. 8.
- Conclusion: §5, p. 8.
- Missing layer details: Supp. A, p. 11. TPS energy, Eqs. 14-16: Supp. B.1-B.2, p. 11. Mesh vs. TPS: Supp. B.3, pp. 11-12. TPS novelty claim: Supp. B.4, p. 12.
- Boundary masks, Eqs. 17-18, Fig. 9; seam width: Supp. C, p. 12; Fig. 10, p. 13.
- Robustness and distortion analysis: Supp. D, pp. 13-14.
- User study: Supp. E.3, Fig. 13, p. 14. Tables 4-5, multi-image: Supp. E.5-E.6, p. 15.
- Additional figures 16-23: pp. 15-20.

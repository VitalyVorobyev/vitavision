---
title: "UDIS++"
date: 2027-01-02
summary: "Two-image stitching with two networks trained without stitched ground truth: one predicts a homography and a thin-plate-spline warp, the other a soft seam mask that composes the warped images."
tags: ["deep-learning", "two-view-geometry"]
domain: stitching
tasks: [image-stitching]
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: cnn
params: "78.0M warp, 8.6M composition (counted from the official code)"
prerequisites: [image-stitching, homography, convolutional-neural-network]
failureModes: []
relations:
  - type: learned_alternative_of
    target: apap-image-stitching
    confidence: medium
    caution: "Replaces the warp; the accuracy comparison covers the warp alone, on UDIS-D, the authors' own data set, with average fusion."
sources:
  primary: nie2023-udis-plus-plus
  references:
    - he2016-resnet
    - ronneberger2015-unet
    - zaragoza2013-apap
    - kwatra2003-graphcut-textures
  notes: |
    arXiv 2302.08207v2 with supplement. §3.1 homography and thin-plate
    spline (Eqs. 2-4), warp losses (Eqs. 5-8). §3.2 composition network
    and losses (Eqs. 9-12), Supp. C boundary masks (Eq. 18). §3.3
    adaptation (Eq. 13). §4.1 settings, Table 1 warp accuracy, Tables 2-3
    run time, Fig. 13 user study, Tables 4-5 ablations, Supp. B.3 spline
    versus homography mesh. Statements on the official code refer to the
    pinned commit. Parameter counts are counted from layer sizes.
implementations:
  - role: official
    repo: https://github.com/nie-lang/UDIS2
    commit: b4158950ab1411268c67a48169ba732a19d399d0
    framework: pytorch
    license: Apache-2.0
draft: false
---

# Motivation

UDIS++ [stitches two images](/atlas/image-stitching) with parallax. The input is a reference image $I_r$ and a target image $I_t$ that overlap. A first network predicts a warp: a [homography](/atlas/homography) followed by a thin-plate spline. A second network predicts a soft mask that composes the two warped images. Neither needs stitched ground truth. Unlike feature-based [spatially varying warps](/atlas/spatially-varying-image-stitching) such as [APAP](/atlas/apap-image-stitching), it does not rely on matched keypoints.

# Architecture

**Family & shape.** Two [convolutional networks](/atlas/convolutional-neural-network), trained one after the other. The warp network takes $I_r$, $I_t$ and returns the warped images $I_{wr}$, $I_{wt}$ on a common canvas. The composition network takes these and returns masks $M_{cr}$, $M_{ct}$. The official code resizes the input of the warp network to $512\times512$ and runs the composition network on the full canvas.

**Blocks.**

| Stage | Computation |
|---|---|
| Features | a pretrained [ResNet](/atlas/resnet)-50, shared between the images; maps at 1/16 and 1/8 resolution |
| Global step | contextual correlation at 1/16, then a regression network that outputs the motions of four vertices; direct linear transform (DLT) gives $\mathcal H$ |
| Local step | features of $I_t$ at 1/8 warped by $\mathcal H$, second correlation, second regression network that outputs a residual motion per control point |
| Warp | control-point motion from $\mathcal H$ plus residual; thin-plate spline; warp of $I_t$ |
| Composition | [U-Net](/atlas/unet-segmentation)-like network with a shared encoder; differences of the two encoders' features replace the skip connections; one sigmoid output |

The contextual correlation layer turns the correlation of two feature maps into a 2-channel feature flow. The control points form a $13\times13$ grid on the target image. The paper gives no layer counts for the regression and composition networks and refers to the code.

The warp is a homography followed by a spline. The homography has 8 degrees of freedom and gives the global alignment. The paper parameterises it by four vertex motions and cites a guarantee of non-singularity as the reason. The spline then adds local deformation from 169 control points.

:::definition[Thin-plate-spline warp]
$p_i$ are the control points on the target image, $p'_i$ their positions after warping, and $N = 169$. $C\in\mathbb R^2$, $M\in\mathbb R^{2\times2}$ and $w_i\in\mathbb R^2$ are solved from the point pairs. $O(0)=0$.

$$
\mathcal T(p) = C + Mp + \sum_{i=1}^{N} w_i\,O(\lVert p-p_i\rVert_2),\qquad O(r) = r^2\log r^2,
$$

$$
\sum_{i=1}^N w_i = 0,\qquad \sum_{i=1}^N p_i\,w_i^{\mathsf T} = 0.
$$
:::

With $P, P'$ the $N\times2$ matrices of points, $W$ the matrix with rows $w_i^{\mathsf T}$, $K_{ij} = O(\lVert p_i-p_j\rVert_2)$ and $\mathbf 1$ a vector of ones, the coefficients solve one linear system of size 172:

$$
\begin{bmatrix} C^{\mathsf T}\\ M^{\mathsf T}\\ W\end{bmatrix} =
\begin{bmatrix} \mathbf 1 & P & K\\ 0 & 0 & \mathbf 1^{\mathsf T}\\ 0 & 0 & P^{\mathsf T}\end{bmatrix}^{-1}
\begin{bmatrix} P'\\ 0\\ 0\end{bmatrix}.
$$

The spline is not smoothed, so it reproduces the predicted control-point motions exactly. The alternative in the style of APAP is a mesh of homographies. The authors argue that backward warping through such a mesh must find, for each output pixel, its cell in an irregular and possibly non-convex mesh, which is hard to parallelise on a GPU. A spline uses one function for all pixels. The paper gives no timing of the two. On the authors' UDIS-D data set, homography plus spline reaches 25.43 dB PSNR, against 25.31 dB for two spline stages and 24.46 dB for two homography stages (Table 5; the scores are discussed below).

The paper's $\mathcal T$ maps a target point into the warped frame. Images are sampled backward, and the paper does not say how the backward map is obtained. In the official code:

- $\mathcal H$ maps a pixel of the reference frame to the target image.
- The initial control points are $\mathcal H^{-1}$ of a regular grid, and the residual motions are added in the reference frame.
- The sampling spline is fitted from the moved control points to the regular grid. It is exact at the control points but is not the inverse of $\mathcal T$ between them.

The seam mask is trained to stand in for a cut. A dynamic-programming seam is not differentiable, and the integer labels of [graph cuts](/atlas/graphcut-textures) truncate gradients. The mask is therefore real-valued:

:::definition[Composite]
$\times$ is the pixel-wise product.

$$
S = M_{cr}\times I_{wr} + M_{ct}\times I_{wt}.
$$
:::

:::definition[Composition loss]
$M_r, M_t$ are the validity masks of the warped images and $\mathscr E$ is edge extraction. $M_{br}=M_r\cdot\mathscr E(M_t)$ and $M_{bt}=M_t\cdot\mathscr E(M_r)$. $\mathcal N$ holds each horizontal and vertical neighbour pair once, and $D=(I_{wr}-I_{wt})^2$.

$$
\mathcal L^c = 10\,000\,\mathcal L_{boundary} + 1000\,(\ell_D+\ell_S),
$$

$$
\mathcal L_{boundary} = \lVert (S-I_{wr})\cdot M_{br}\rVert_1 + \lVert (S-I_{wt})\cdot M_{bt}\rVert_1,
$$

$$
\ell_D = \sum_{(a,b)\in\mathcal N} \lvert M_{cr}^a - M_{cr}^b\rvert\,(D^a+D^b),
$$

$$
\ell_S = \sum_{(a,b)\in\mathcal N} \lvert M_{cr}^a - M_{cr}^b\rvert\,\lvert S^a - S^b\rvert.
$$
:::

- The boundary term fixes where the seam starts and ends. $M_{br}$ is the part of the target's outline inside the reference, where $S$ must equal the reference. $M_{bt}$ is the converse. The two masks meet in two pixels, which become the end points of the seam.
- $\ell_D$ makes mask transitions cheap only where the two warped images agree.
- $\ell_S$ asks for a smooth composite across the transition.

The photometric difference $D$ is used only in training. At inference the network sees the two warped images. The learned transition is much wider than a binary seam, so the authors give no quantitative metric for the composition.

The NumPy sketch below covers the spline, the composite and the two smoothness terms. The mask is restricted to the overlap as in the official code.

```python
import numpy as np

def kernel(a, b):                      # O(r) = r^2 log r^2, O(0) = 0
    r2 = ((a[:, None] - b[None]) ** 2).sum(-1)
    return r2 * np.log(np.where(r2 > 0, r2, 1.0))

def tps_fit(src, dst):                 # (N, 2) twice -> (N+3, 2): C^T, M^T, w_i^T
    n = len(src)
    A = np.zeros((n + 3, n + 3))
    A[:n, 0], A[:n, 1:3], A[:n, 3:] = 1, src, kernel(src, src)
    A[n, 3:], A[n+1:, 3:] = 1, src.T   # side conditions
    return np.linalg.solve(A, np.vstack([dst, np.zeros((3, 2))]))

def tps_map(th, src, q):               # q: (Q, 2), same units as src
    return th[0] + q @ th[1:3] + kernel(q, src) @ th[3:]

def composite(iwr, iwt, mr, mt, o):    # images (H, W, 3); masks, o (H, W, 1)
    both = mr * mt
    mcr = mr - both + both * o         # o: sigmoid output of the network
    mct = mt - both + both * (1 - o)
    return mcr * iwr + mct * iwt, mcr

def smoothness(mcr, s, iwr, iwt, both):  # l_D + l_S, as means
    d, loss = both * (iwr - iwt) ** 2, 0.0
    for ax in (0, 1):                  # each neighbour pair once
        n = d.shape[ax]
        pair = d.take(range(n - 1), ax) + d.take(range(1, n), ax)
        dm = np.abs(np.diff(mcr, axis=ax))
        loss += (dm * pair).mean() + (dm * np.abs(np.diff(s, axis=ax))).mean()
    return loss
```

The paper does not give these implementation points:

- Scale coordinates before solving. One common factor leaves the spline unchanged; different factors for $x$ and $y$ change it. The official code scales them separately.
- Solve in double precision. With the point sets exchanged, as above, the matrix depends on the prediction and is solved for every pair.
- The system is singular when two control points coincide or when all of them lie on one line.
- Guard the edge norms in $\ell_{inter}$ against zero, and check the warped mesh for folds.

**Training.** Data: UDIS-D, from the earlier UDIS paper by the same five authors. Adam, initial learning rate $10^{-4}$ with exponential decay, 100 epochs for the warp and 50 for the composition, PyTorch on one RTX 3090 Ti. The paper does not state the training-set size, batch size or augmentation.

:::definition[Warp loss]
$\varphi(I,G)$ warps image $I$ by the warp $G$, $\mathbb 1$ is an all-one image, and $\mathcal T$ is the spline warp. $\varphi(\mathbb 1,G)$ is the validity mask of the warped image.

$$
\mathcal L^w = \mathcal L_{align} + 10\,(\ell_{inter}+\ell_{intra}),
$$

$$
\begin{aligned}
\mathcal L_{align} ={}& 3\,\lVert I_r\cdot\varphi(\mathbb 1,\mathcal H)-\varphi(I_t,\mathcal H)\rVert_1 \\
&+ 3\,\lVert I_t\cdot\varphi(\mathbb 1,\mathcal H^{-1})-\varphi(I_r,\mathcal H^{-1})\rVert_1 \\
&+ \lVert I_r\cdot\varphi(\mathbb 1,\mathcal T)-\varphi(I_t,\mathcal T)\rVert_1 .
\end{aligned}
$$
:::

:::definition[Mesh shape terms]
$\vec e$ are the edges of the warped control mesh, $\vec i,\vec j$ the unit vectors, $\sigma$ is ReLU, $U=V=12$, and here $W$, $H$ are the image width and height. $Q$ counts pairs of successive edges, and $S_{s1,s2}$ is 1 for a pair outside the overlap, else 0.

$$
\begin{aligned}
\ell_{intra} ={}& \operatorname{mean}_{hor}\,\sigma\big(\langle\vec e,\vec i\rangle - 2W/V\big) \\
&+ \operatorname{mean}_{ver}\,\sigma\big(\langle\vec e,\vec j\rangle - 2H/U\big),
\end{aligned}
$$

$$
\ell_{inter} = \frac1Q\sum S_{s1,s2}\left(1-\frac{\langle\vec e_{s1},\vec e_{s2}\rangle}{\lVert\vec e_{s1}\rVert\,\lVert\vec e_{s2}\rVert}\right).
$$
:::

$\ell_{intra}$ penalises edges that stretch beyond twice the initial cell size, on all edges. $\ell_{inter}$ keeps successive edges collinear where no image data constrains the warp. Neither term tests for a fold. $\ell_{inter}$ reacts to one only outside the overlap, and only where an edge turns against the next one.

The official code differs from the text or adds to it:

- Images lie in $[-1,1]$. Photometric norms are means over the whole frame and all channels, and the weights 10 000 and 1000 belong to these means.
- Before the alignment loss, a per-channel constant equalises the image means in the overlap.
- $\mathscr E$ is a band 7 pixels wide inside the mask outline, made by dilation, not a Sobel filter.

For other data, the warp network can be further optimised on the input pair itself.

:::definition[Adaptation loss]
Only the spline alignment term remains. The paper stops after at most 50 iterations, or at a threshold of $10^{-4}$.

$$
\mathcal L^w_{adapt} = \lVert I_r\cdot\varphi(\mathbb 1,\mathcal T)-\varphi(I_t,\mathcal T)\rVert_1 .
$$
:::

The authors give about 0.1 s per iteration, without image size or hardware in that statement. The official code updates all parameters, backbone included. It stops when three successive changes of the loss are at most $10^{-4}$. The paper does not apply adaptation to UDIS-D.

Table 1 measures the warp alone: every method uses average fusion, without adaptation. The paper does not say over which region PSNR and SSIM are taken. The official evaluation script multiplies both images by the mask of the warped target and scores the whole reference frame, so the zeros outside the overlap count as perfect agreement. For one image pair whose 0-1 mask covers a fraction $f$ of the reference frame, the definition of PSNR gives

$$
\mathrm{PSNR}_{frame} = \mathrm{PSNR}_{overlap} - 10\log_{10} f .
$$

Here $\mathrm{PSNR}_{overlap}$ is taken over the pixels of the mask only. For such a pair the script's value is 3.0 dB higher at $f=0.5$ and 6.0 dB higher at $f=0.25$. SSIM is 1 in every window where both images are zero, which raises the frame mean whenever the other windows score below 1. The paper does not give the overlap fractions, so the offset in its averages is unknown. Do not compare these values with PSNR or SSIM computed over another region.

The Easy, Moderate and Hard groups are divided by performance. In the script they are not fixed lists of samples: it sorts the warp's own PSNR scores, and separately its SSIM scores, and cuts each sorted list into three parts.

Averages on the UDIS-D test set, 1106 pairs, as reported by the authors (Table 1):

| Warp | PSNR, dB | SSIM |
|---|---|---|
| none (identity) | 12.86 | 0.303 |
| SIFT and RANSAC | 23.27 | 0.779 |
| APAP | 23.79 | 0.794 |
| ELA | 24.01 | 0.808 |
| SPW | 21.60 | 0.687 |
| LPC | 22.59 | 0.736 |
| UDIS warp | 21.17 | 0.648 |
| UDIS++ warp | 25.43 | 0.838 |

SIFT with RANSAC is the authors' implementation. The other baselines ran official code with default parameters. The identity replaces the result where a traditional method crashes, and the number of such samples is not stated. The UDIS++ average falls from 30.19 dB on the easy part to 21.57 dB on the hard part.

**Complexity.** The official code has 78.0M parameters in the warp network and 8.6M in the composition network (counted from the layer sizes). The paper reports no FLOPs. Seconds per case, on an RTX 3090 Ti and an i7-9750H CPU (Tables 2, 3):

| Stage and input size | GPU | CPU |
|---|---|---|
| Warp, $1500\times2000$ | 0.73 | 12.1 |
| Warp, $490\times653$ | 0.12 | 3.5 |
| Composition, $1831\times3193$ | 0.53 | 22.8 |
| Composition, $718\times1186$ | 0.07 | 3.3 |

# Implementations

The authors' PyTorch code is under Apache-2.0. Its readme files link trained weights without a separate licence statement.

# Assessment

**Novelty.**

- Predicts a homography and spline control-point residuals in one network, without matched keypoints. The authors state that it is the first deep stitching method to use thin-plate splines.
- Learns a soft composition mask without labels, in place of a seam found by dynamic programming or graph cuts, and in place of the image reconstruction of UDIS.
- Refines the warp on each input pair with the unsupervised alignment loss.

**Strengths.**

- On UDIS-D with average fusion, 25.43 dB and 0.838, against 24.01 dB and 0.808 for ELA, the best baseline on average, and 23.79 dB and 0.794 for APAP (Table 1).
- In a study with 20 participants on the UDIS-D test set, the full method was preferred in 10.94% of cases and LPC with seam cutting in 4.25%. Against UDIS the figures are 7.23% and 2.15%. Most cases showed no preference (Fig. 13).

**Limitations.**

- The method takes two images. The authors propose repeated pairwise stitching for more and show one four-image result; no global alignment is described.
- The composition is assessed by pictures, the user study and run time. Removing both shape terms changes warp PSNR from 25.43 to 25.54 dB, and their benefit is shown by pictures only (Table 4).
- One smooth spline cannot represent a jump of the displacement at a depth edge. There the result depends on the mask avoiding the misaligned content.
- On the CPU, the warp is slower than APAP and ELA on two of the three timed pairs: 5.0 s and 3.5 s, against 4.4 s and 2.0 s for APAP and 4.7 s and 2.2 s for ELA (Table 2).

# References

1. L. Nie, C. Lin, K. Liao, S. Liu, Y. Zhao. *Parallax-Tolerant Unsupervised Deep Image Stitching.* IEEE/CVF ICCV, 2023. [arXiv:2302.08207](https://arxiv.org/pdf/2302.08207)
2. K. He, X. Zhang, S. Ren, J. Sun. *Deep Residual Learning for Image Recognition.* CVPR, 2016. [arXiv:1512.03385](https://arxiv.org/abs/1512.03385)
3. O. Ronneberger, P. Fischer, T. Brox. *U-Net: Convolutional Networks for Biomedical Image Segmentation.* MICCAI, 2015. [arXiv:1505.04597](https://arxiv.org/abs/1505.04597)
4. J. Zaragoza, T.-J. Chin, M. S. Brown, D. Suter. *As-Projective-As-Possible Image Stitching with Moving DLT.* IEEE CVPR, 2013. DOI: [10.1109/CVPR.2013.303](https://doi.org/10.1109/CVPR.2013.303)
5. V. Kwatra, A. Schödl, I. Essa, G. Turk, A. Bobick. *Graphcut Textures: Image and Video Synthesis Using Graph Cuts.* ACM SIGGRAPH, 2003. DOI: [10.1145/882262.882264](https://doi.org/10.1145/882262.882264)

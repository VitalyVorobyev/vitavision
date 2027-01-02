---
paper_id: chang2014-half-projective-warps
title: "Shape-Preserving Half-Projective Warps for Image Stitching"
authors: ["C.-H. Chang", "Y. Sato", "Y.-Y. Chuang"]
year: 2014
url: https://www.cv-foundation.org/openaccess/content_cvpr_2014/papers/Chang_Shape-Preserving_Half-Projective_Warps_2014_CVPR_paper.pdf
created: 2027-01-02
relevant_atlas_pages: [homography, apap-image-stitching, spatially-varying-image-stitching, gao-dual-homography-stitching, lin-sva-stitching]
---

Cache edition note: the cached PDF is the CVF open-access version of the CVPR 2014 paper (8 pages, no appendix). Page numbers below are those of the cached file, 1-8. Bracketed numbers such as [13] are the paper's reference numbers.

# Setting

Stitching two or more images when a single projective warp aligns the overlap but stretches and enlarges the rest of the warped image (§1). The input is a projective transformation (homography) $\hat H$ relating two images; in the experiments it comes from VLFeat SIFT matching and RANSAC (§5). The output is a warping function $w:\mathbb{R}^2\to\mathbb{R}^2$, $(x,y)\mapsto(x',y')$ (§3).

- **Model.** $\hat H$ has 8 degrees of freedom (§3.1); the similarity $S$ has 4 parameters $\alpha,\beta,t_x,t_y$ (Eq. 18). The warp adds two parameters $u_1,u_2$ to $\hat H$; $S$ and the transition functions are determined by $\hat H$, $u_1$, $u_2$ (§3.3; the count "8 + 2" is derived).
- **Direction.** For two images, $H_{12}$ maps a point $(x_2,y_2)$ of $I_2$ to $(x_1,y_1)$ in $I_1$. $I_2$ is warped by $w$, built from $\hat H=H_{12}$, and $I_1$ by $w\circ H_{12}^{-1}$ (§4.1, Fig. 4). All maps are stated forward, from image coordinates to the stitched image.
- **Aim.** Projective on one side of a line, similarity far on the other, $C^1$ in between (§3).

# Core idea

Rotate the image coordinates so that the homography's denominator depends on one coordinate $u$ only (§3.1). Keep the homography for $u\le u_1$, use a similarity for $u\ge u_2$, and join them by a transition that is quadratic in $u$ and linear in $v$, with value and first derivative matched at both lines (§3.2-3.3). Choose $u_1,u_2$ so that the Jacobians of the warps of both images are as close as possible to similarity matrices (§4.1). The same construction, applied as a second warp after APAP, gives APAP's local alignment with less distortion (§4.2).

# Claimed contributions

The paper has no enumerated list. Its statements (§1, pp. 1-2; abstract):

- C1: "This paper proposes a novel parametric warp, the shape-preserving half-projective warp, which is a spatial combination of a projective transformation and a similarity transformation."
- C2: the similarity is determined from the homography "by a novel extrapolation scheme of the projective transformation", which also forms "a smooth transition" between the two regions.
- C3: "We also propose a scheme to integrate the proposed warp with the APAP warp."
- C4: "With the proposed warp, the field of view can be extended without severe distortion on sizes, shapes and lines."

# Analysis of the homography (§3.1)

$$
\begin{bmatrix}x'\\y'\\1\end{bmatrix}\sim
\begin{bmatrix}\hat h_1&\hat h_2&\hat h_3\\ \hat h_4&\hat h_5&\hat h_6\\ \hat h_7&\hat h_8&1\end{bmatrix}
\begin{bmatrix}x\\y\\1\end{bmatrix} \tag{1}
$$

## Change of coordinates

$$
\begin{bmatrix}x\\y\end{bmatrix}=\begin{bmatrix}\cos\theta&-\sin\theta\\ \sin\theta&\cos\theta\end{bmatrix}\begin{bmatrix}u\\v\end{bmatrix} \tag{3}
\qquad\qquad
\theta=\operatorname{atan2}(-\hat h_8,\,-\hat h_7) \tag{4}
$$

In the new coordinates

$$
\begin{bmatrix}x'\\y'\\1\end{bmatrix}\sim
\begin{bmatrix}h_1&h_2&h_3\\h_4&h_5&h_6\\-c&0&1\end{bmatrix}
\begin{bmatrix}u\\v\\1\end{bmatrix} \tag{5}
$$

with the left $2\times2$ block equal to $\hat h$'s block times the rotation (Eq. 6), $(h_3,h_6)=(\hat h_3,\hat h_6)$ (Eq. 7) and $c=\sqrt{\hat h_7^2+\hat h_8^2}$ (Eq. 8). Hence

$$
H_x(u,v)=\frac{h_1u+h_2v+h_3}{1-cu} \tag{9}
\qquad
H_y(u,v)=\frac{h_4u+h_5v+h_6}{1-cu} \tag{10}
$$

The paper attributes the coordinate change to Chum et al. [4], who used it for the geometric error of homographies.

## (i) Change of scale

Decomposition into an affine and a pure projective part, following Chum and Matas [3]:

$$
H=\underbrace{\begin{bmatrix}h_1+ch_3&h_2&h_3\\h_4+ch_6&h_5&h_6\\0&0&1\end{bmatrix}}_{H_A}
\underbrace{\begin{bmatrix}1&0&0\\0&1&0\\-c&0&1\end{bmatrix}}_{H_P} \tag{11}
$$

$$
\det J(u,v)=\det J_A\cdot\det J_P=\frac{s_A}{(1-cu)^3} \tag{12}
$$

$s_A=\det J_A$ is constant. The local area change depends on $u$ only and grows with $u$. Derived: $s_A=(h_1+ch_3)h_5-h_2(h_4+ch_6)$; the statement holds on the side $u<1/c$ of the line $u=1/c$, where the denominator of Eqs. 9-10 vanishes.

## (ii) Linearity

On a line $u=u_0$ both coordinates are linear in $v$ (Eqs. 13-14):

$$
x'=\frac{h_2}{1-cu_0}v+\frac{h_1u_0+h_3}{1-cu_0},\qquad
y'=\frac{h_5}{1-cu_0}v+\frac{h_4u_0+h_6}{1-cu_0}
$$

So $H$ preserves ratios of distances along lines parallel to the $v$-axis.

## (iii) Ruled surfaces

A function $k(u,v)=f(u)v+g(u)$ has a ruled surface as its graph (Eq. 15). $H_x$ and $H_y$ have this form.

# Half-projective warp

## $C^0$ version (§3.2)

Half-planes $R_H=\{u\le u_1\}$ (homography) and $R_L=\{u>u_1\}$ (similarity). Continuity on the partition line is possible only because the line is $u=\text{const}$ (property ii). Requiring $S(u_1,v)=H(u_1,v)$ for all $v$ determines $S$:

$$
S(u,v)=\frac{1}{1-cu_1}\left(\begin{bmatrix}h_5&h_2\\-h_2&h_5\end{bmatrix}\begin{bmatrix}u\\v\end{bmatrix}+\begin{bmatrix}(h_1-h_5)u_1+h_3\\(h_4+h_2)u_1+h_6\end{bmatrix}\right) \tag{16}
$$

Lines crossing $u=u_1$ bend suddenly (§3.2, Fig. 3(c)).

## $C^1$ version (§3.3)

$R_L$ is split into $R_T=\{u_1<u<u_2\}$ and $R_S=\{u_2\le u\}$ (Fig. 2(c)):

$$
w(u,v)=\begin{cases}H(u,v)&(u,v)\in R_H\\T(u,v)&(u,v)\in R_T\\S(u,v)&(u,v)\in R_S\end{cases} \tag{17}
$$

$$
S(u,v)=\begin{bmatrix}\alpha&-\beta\\\beta&\alpha\end{bmatrix}\begin{bmatrix}u\\v\end{bmatrix}+\begin{bmatrix}t_x\\t_y\end{bmatrix} \tag{18}
\qquad
T(u,v)=\begin{bmatrix}f_x(u)\\f_y(u)\end{bmatrix}v+\begin{bmatrix}g_x(u)\\g_y(u)\end{bmatrix} \tag{19}
$$

$f_x,f_y,g_x,g_y$ are polynomials in $u$. The whole warp is $w_x=F_x(u)v+G_x(u)$, $w_y=F_y(u)v+G_y(u)$ (Eq. 20), with, on $R_H$, $R_T$, $R_S$ in turn (Eqs. 21-22):

$$
F_x=\Big\{\tfrac{h_2}{1-cu},\; f_x(u),\; -\beta\Big\},\qquad
G_x=\Big\{\tfrac{h_1u+h_3}{1-cu},\; g_x(u),\; \alpha u+t_x\Big\}
$$

("$F_y$ and $G_y$ can be expressed similarly"). The $C^1$ conditions for $F_x$:

| Condition | Meaning | Eq. |
|---|---|---|
| $f_x(u_1)=\frac{h_2}{1-cu_1}$ | $F_x(u_1)$ continuous | 23 |
| $f_x'(u_1)=\frac{ch_2}{(1-cu_1)^2}$ | $F_x'(u_1)$ continuous | 24 |
| $f_x(u_2)=-\beta$ | $F_x(u_2)$ continuous | 25 |
| $f_x'(u_2)=0$ | $F_x'(u_2)$ continuous | 26 |

Four linear constraints allow four unknowns: $\beta$ and a quadratic $f_x$, from a $4\times4$ system. In the same way $F_y$ gives $f_y$ and $\alpha$, then $G_x$ gives $g_x$ and $t_x$, and $G_y$ gives $g_y$ and $t_y$.

### Closed form of the coefficients (derived; not printed in the paper)

Let $a=1/(1-cu_1)$, $d=u_2-u_1$, $\kappa=a+\tfrac12 c\,d\,a^2$.

$$
\alpha=\kappa h_5,\qquad\beta=-\kappa h_2
$$

$$
f_x(u)=\kappa h_2-\frac{c h_2a^2}{2d}(u_2-u)^2,\qquad
f_y(u)=\kappa h_5-\frac{c h_5a^2}{2d}(u_2-u)^2
$$

With $p_x=(h_1+ch_3)a^2$ and $p_y=(h_4+ch_6)a^2$:

$$
g_x(u)=(h_1u_1+h_3)a+p_x(u-u_1)+\frac{\alpha-p_x}{2d}(u-u_1)^2
$$

$$
g_y(u)=(h_4u_1+h_6)a+p_y(u-u_1)+\frac{\beta-p_y}{2d}(u-u_1)^2
$$

$$
t_x=(h_1u_1+h_3)a+\tfrac d2(p_x+\alpha)-\alpha u_2,\qquad
t_y=(h_4u_1+h_6)a+\tfrac d2(p_y+\beta)-\beta u_2
$$

Checked numerically on 200 random homographies: value and Jacobian are continuous at $u_1$ and $u_2$. As $d\to0$, $\kappa\to a$ and $\alpha,\beta$ become those of Eq. 16. The rotation angle of $S$ in $(u,v)$ coordinates, $\operatorname{atan2}(\beta,\alpha)=\operatorname{atan2}(-h_2,h_5)$ (for $\kappa>0$), does not depend on $u_1,u_2$; they set only its scale and translation. In $(x,y)$ coordinates the angle is $\operatorname{atan2}(-h_2,h_5)-\theta$. The construction needs $u_1<1/c$; $u_2$ has no such limit, and the warp stays finite on image points beyond $u=1/c$.

### Invertibility (derived; not in the paper)

$f_x=h_2\varphi(u)$ and $f_y=h_5\varphi(u)$ with the same $\varphi(u)=\kappa-\frac{ca^2}{2d}(u_2-u)^2>0$, so the lines $u=\text{const}$ map to parallel lines of direction $(h_2,h_5)$. Hence

$$
\det J_T=\varphi(u)\,\big(h_5g_x'(u)-h_2g_y'(u)\big),
$$

which does not depend on $v$. The second factor is linear in $u$, from $s_Aa^2$ at $u_1$ to $\kappa(h_2^2+h_5^2)$ at $u_2$. So $T$ cannot fold when $s_A>0$ and $u_1<1/c$, and $w$ is one-to-one on the plane. The inverse is closed form: $n=h_5x'-h_2y'$ depends on $u$ only and is increasing; solve it for $u$ (linear equation in $R_H$ and $R_S$, quadratic in $R_T$), then $v$ from the linear equation in $v$. Checked on 300 random homographies with $s_A>0$.

# Image stitching (§4.1)

## Choice of $u_1,u_2$

Each image $I_i$ has a cost measuring the deviation of its warp $w_i$ from the nearest similarity:

$$
E_i(u_1,u_2)=\min_{a_i,b_i}\iint_{(x,y)\in\Omega_i}\Big\|J_i(x,y;u_1,u_2)-\begin{bmatrix}a_i&-b_i\\b_i&a_i\end{bmatrix}\Big\|_F^2\,dx\,dy \tag{27}
$$

$\Omega_i$ is the rectangular domain of $I_i$, $J_i$ the Jacobian of $w_i$. For two images $E=E_1+E_2$ with $w_1=w\circ H_{12}^{-1}$ and $w_2=w$. Both terms have unit weight. The energy is non-linear in $(u_1,u_2)$ and is minimised by regular sampling of the parameter space, taking the sample of lowest energy. The paper says that minimising an individual $E_i$ could just give a similarity, while the joint optimisation "finds a good compromise between the requirements of alignment and similarity".

Derived:

- $a_i$ is the mean over $\Omega_i$ of $(J_{11}+J_{22})/2$, and $b_i$ the mean of $(J_{21}-J_{12})/2$. There is one similarity per image, not per point.
- The integral is over image area, not normalised by it, and each image is counted once over its own domain.
- Eq. 27 is not invariant to the scale of the output. As $u_1,u_2\to-\infty$ the scale $\kappa$ of $S$ tends to 0, both warps shrink, and $E\to0$. The minimum is therefore meaningful only over a bounded sampling range, which the paper does not state (checked on synthetic pans of 20-35 degrees: with $u_1,u_2$ inside the extent of $I_2$ the minimum is an interior one).
- In the same synthetic pans the minimiser has $u_1$ and $u_2$ inside the overlap, so the homography is kept on a part of the overlap only. Alignment is not affected, for the next reason.
- For any $(u_1,u_2)$, a point $p$ of $I_2$ and the point $H_{12}p$ of $I_1$ both map to $w(p)$. Alignment under the homography model is therefore the same for every $(u_1,u_2)$, and Eq. 27 has no alignment term.

## Overlap and outside area

The method computes no overlap mask in the construction or in Eq. 27. The intended behaviour is projective in the overlap and similarity outside (§1), but the position of $R_H$, $R_T$, $R_S$ comes only from $u_1,u_2$ (derived). For $u\le u_1$ on $I_2$, $I_1$'s warp $w\circ H_{12}^{-1}$ is the identity at the corresponding points; elsewhere $I_1$ is warped too (derived).

## Sequences

For $\{I_1,\dots,I_n\}$ all images are stitched at once ("group-wise"). The method finds $H_{i,i+1}$ for each pair of neighbours and $H_{1n}$ between the first and the last image; $H_{1n}$ is used to derive $w$. $I_n$ is warped by $w$ and each other $I_i$ by $w\circ H_{in}^{-1}$ (§4.1, Fig. 5). $H_{in}$ maps $I_n$ to $I_i$, as $H_{12}$ maps $I_2$ to $I_1$ (reading of the notation and Fig. 5).

# Combination with APAP (§4.2)

Replacing the projective warp inside moving DLT by the half-projective warp would need spatially varying $(u_1,u_2)$, which the authors call "nontrivial and unintuitive". Instead the warp is read as $H$ followed by a post warp $w\circ H^{-1}$ (Fig. 6(a)), which changes only $R_L$. Because APAP follows a projective transformation globally, it is treated as a projective warp and the post warp is applied to its output:

$$
w\circ H^{-1}\circ w_{\text{APAP}} \tag{28}
$$

Fig. 6(c): $I_1$ is warped by $w\circ H_{12}^{-1}$ and $I_2$ by $w\circ H_{12}^{-1}\circ w_{\text{APAP}}$, with $w_{\text{APAP}}$ mapping $I_2$ to $I_1$. Derived: corresponding points under APAP stay together, since both images pass through the same post warp.

# Experiments (§5)

- Compared with the projective warp and AutoStitch [1] (which assumes a common camera centre and a 3-D rotation model). For the projective warp the reference image was chosen by hand to give the least distortion.
- Features and model: VLFeat SIFT, RANSAC for the homography. Compositing: linear blending.
- MATLAB, 3.4 GHz CPU, 4 GB RAM. Two $800\times600$ images: around 5 s to find $u_1,u_2$, and less than 2 s for warp construction and image warping together.
- All results are visual. No RMSE, PSNR, SSIM or other number on alignment or distortion is reported.
- Fig. 7, three examples: the projective warp keeps lines straight but distorts sizes, shapes and orientations; AutoStitch reduces area distortion but curves some lines; the proposed warp reduces projective distortion, with line distortion only within $R_T$ (authors' reading).
- Fig. 8, ten images: AutoStitch gives heavy shape distortion; the projective warp distorts both ends; the proposed warp has much less distortion.
- Fig. 9, three examples, APAP against APAP plus the proposed warp: the authors say these scenes cannot be aligned well by a single homography, and that the combination keeps APAP's alignment and adjusts the overall shape.

# Assumptions

1. A homography relating the images is available (§3). Hard.
2. A projective warp alone aligns accurately only for planar scenes or parallax-free camera motion (§1). The half-projective warp is not designed to improve alignment; it "pays more attention on preserving perspectives but not alignment accuracy" (§4.2). Soft.
3. With APAP, APAP's warp follows a projective transformation globally (§4.2).
4. Derived: $u_1<1/c$.

# Failure regime

- Scenes full of line structures: the parameter selection does not use image content such as line features, so the chosen $u_1,u_2$ "can be ineffective in reducing line distortion" (§6).
- $C^0$ version: lines bend at $u=u_1$ (§3.2).
- $C^1$ version: line distortion within $R_T$ (§5).
- Parallax: alignment errors of the homography remain without a local method (§4.2).

# Numerical sensitivity

- $\theta$ and the orientation of $R_H$/$R_S$ come from $\hat h_7,\hat h_8$. Derived: for a nearly affine homography ($c\to0$) the area factor of Eq. 12 is nearly constant, and $\theta$ is ill-determined by noise in $\hat h_7,\hat h_8$. For $c=0$ Eqs. 23-26 still have a solution ($a=\kappa=1$) for any direction $\theta$, but the resulting $S$ depends on that arbitrary direction, unless the homography is itself a similarity, where $w=H$. The paper does not discuss this.
- Derived: $1/(1-cu_1)$ and its square enter the coefficients, which grow without bound as $u_1\to1/c$; $u_2-u_1$ is a divisor in $f$ and $g$.
- The values of $u_1,u_2$ depend on the coordinate origin and units, since they are positions along the rotated axis; the warp itself does not change when the origin moves and $u_1,u_2$ are shifted with it (derived, checked). Two conditions come from $\hat h_9=1$: the origin must not lie on the line $u=1/c$, and the image must lie on the same side of that line as the origin, at least for $u\le u_1$. An origin inside the image meets both when the line does not cross the image (derived).

# Applicability

- Use when: a global or APAP alignment exists and the extrapolated part of the warped images is stretched or enlarged; each view should keep its own perspective.
- Don't use when: the problem is alignment error from parallax (use a local or seam-based method); a single-perspective mosaic is wanted (derived from the aim in §1).
- Compared against: projective warp, AutoStitch, APAP (with and without the post warp).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| apap-image-stitching | "since the APAP warp attempts to resemble a projective warp globally, it suffers from the same problem as the projective warp: shape/area distortion" (§1); "one of the state-of-the-art image alignment methods in terms of alignment accuracy" (§4.2) | compared_with | medium | The two are also combined (Eq. 28), so a caution should say they are complementary; the paper compares APAP with APAP plus this warp, not the two warps alone. The core warp (§3-4.1) is not built on APAP. Comparison is visual (Fig. 9). |
| brown2007-panoramic-stitching (AutoStitch) | "AutoStitch can reduce area distortion. However, it curves some important lines." (§5) | compared_with | medium | Visual comparison only (Figs. 7-8). |
| homography | "Our approach is based on an analysis of projective transformations." (§2) | none (shared concept) | high | Candidate `prerequisites` entry. |
| gao-dual-homography-stitching | "Since their warp is based on projective transformations, the resulting image suffers from projective distortion" (§2) | none | high | Positioning only; no experiment. |
| lin-sva-stitching | "a smoothly varying affine stitching field which is globally affine while allowing local deformations" (§2) | none | high | No experiment. |
| Chum, Pajdla and Sturm [4]; Chum and Matas [3] (not registered) | change of coordinates and analysis of local scale change (§2, §3.1) | none (no id) | high | Mathematical building blocks. |

# Connections

- Builds on: [4] (coordinate change), [3] (scale-change analysis and decomposition); uses APAP [13] in the combined variant; SIFT and RANSAC for estimation.
- Enables: lin2015-aanap discusses it as prior work (that paper's statement, not this one's).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. §3.1 (iii): "$\mathbf r(v)$ is called the director curve"; the parameterisation $\mathbf p(u)+v\,\mathbf r(u)$ and Eq. 15 show it is $\mathbf r(u)$.
2. §3.3: "From property(iii) in Section 3.2"; property (iii) is listed in §3.1.
3. §4.1: the joint optimisation is said to balance "alignment and similarity", while Eq. 27 has no alignment term. Alignment is fixed by $w_1=w\circ H_{12}^{-1}$ (derived, see above).

No error was found in Eqs. 3-16 and 23-26 (derived check).

# Not stated

- The origin and units of the image coordinates. Fig. 3(a) appears to put the axes' crossing near the image centre (read from the figure).
- The sampled range and step of $(u_1,u_2)$, the constraint between them, and how the integral of Eq. 27 is discretised.
- The explicit coefficients of $f$, $g$, $\alpha$, $\beta$, $t_x$, $t_y$ (only the constraints are given).
- What happens for $u_1$ or $u_2$ near or beyond $1/c$, and for $c=0$ (derived answers above).
- Whether $T$ can fold (derived answer above: not when $s_A>0$).
- How the warp is inverted or rasterised (a closed-form inverse is derived above).
- The energy for more than two images, and how $H_{1n}$ and $H_{in}$ are computed when $I_1$ and $I_n$ do not overlap.
- SIFT and RANSAC settings; grid size of the APAP runs.
- Any quantitative accuracy or distortion measure.

# Atlas update plan

No relation is confirmed, so no `Relations:` line is recorded. Proposed rows are in "Stated relations".

## NEW: half-projective-warps
Type: algorithm
Category: image stitching (domain `stitching`)
Primary source: this paper
- Goal: extend a homography-based stitch into the non-overlapping area without the projective stretching, ending in a similarity.
- Algorithm: Eqs. 3-10 (rotation), Eq. 12 (area factor), Eq. 17 with Eqs. 18-19, the $C^1$ conditions 23-26, Eq. 27 for $u_1,u_2$. Closed-form coefficients only if marked as derived.
- Implementation: $w$ on $I_2$, $w\circ H_{12}^{-1}$ on $I_1$; state that sampling range, origin and rasterisation are not given; note $u_1<1/c$, the bounded sampling range and the closed-form inverse as derived.
- Remarks: APAP combination (Eq. 28); no alignment gain by itself; line bending in $R_T$; line-rich scenes (§6); no quantitative evaluation; 5 s plus under 2 s on $800\times600$ in MATLAB (§5).
- References: this paper; `zaragoza2013-apap`; `brown2007-panoramic-stitching`.

## UPDATE: apap-image-stitching
Section: Remarks
- The extrapolated region keeps projective area and shape distortion; a post warp $w\circ H^{-1}\circ w_{\text{APAP}}$ from Chang et al. reduces it (§4.2, visual evidence, Fig. 9).

## UPDATE: spatially-varying-image-stitching
Section: When to choose what
- Add distortion outside the overlap as a separate axis from alignment accuracy, with this warp as one remedy (§1, §4.2).

## NEW: image-stitching
Type: concept
- Spatially varying warps: half-projective warp as the projective-to-similarity transition (Eq. 17), composable after a local alignment.

# Provenance

- Abstract, introduction, positioning: §1-2, pp. 1-2.
- Definition of $w$: §3, p. 2. Eqs. 1-10: §3.1, p. 3. Eqs. 11-14: p. 3. Eq. 15 and property (iii): p. 4.
- $C^0$ warp, Eq. 16: §3.2, p. 4. Eqs. 17-22: §3.3, pp. 4-5. Eqs. 23-26: p. 5. Figs. 2-3.
- Eq. 27, $w_1,w_2$: §4.1, pp. 5-6. Sampling and sequences: p. 6. Figs. 4-5.
- APAP combination, Eq. 28: §4.2, p. 6; Fig. 6, p. 7.
- Experiments, settings, timing: §5, p. 6; Figs. 7-9, pp. 7-8. Limitation: §6, p. 8.

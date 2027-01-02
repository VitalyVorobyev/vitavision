---
paper_id: shum1997-panoramic-mosaics
title: "Panoramic Image Mosaics"
authors: ["H.-Y. Shum", "R. Szeliski"]
year: 1997
url: https://pages.cs.wisc.edu/~dyer/cs766/readings/shum97.pdf
created: 2027-01-02
relevant_atlas_pages: [homography, bundle-adjustment, lucas-kanade, image-pyramid, spatially-varying-image-stitching]
---

Edition note: this note is of Microsoft Research technical report MSR-TR-97-23 (the cached file, 53 PDF pages: title pages, printed pages 1-50, Appendix A on pp. 47-50). A journal version appeared in IJCV 36(2) in 2000 and a correction to it in IJCV 48(2), 2002 (reference list of [szeliski2006-stitching-tutorial]). Neither was read, and nothing below is a statement about them. Page numbers are printed page numbers (PDF page = printed page + 3). Bracketed keys such as [BAHH92] are the report's own.

# Setting

Building a full-view panoramic mosaic (covering the viewing sphere) from many ordinary perspective images taken with a hand-held camera or camcorder, without the level tripod and parallax-free panning that cylindrical mosaics need (§1, pp. 1-2).

- Input: a sequence of overlapping colour images (three colour channels are used in the error; intensity also possible, footnote 7, p. 9). In the experiments neighbouring images overlap by about 50% (§8, p. 28).
- Camera model: ideal pinhole rotating about its centre of projection; focal length may be unknown (§3.2, §5). Small translation, radial distortion, a misplaced optical centre and moving objects are treated as residual errors, handled by the local warp (§7, p. 26).
- Output: the mosaic is the set of input images with one transformation each (rotation and focal length, or a homography); optionally converted to a cylindrical or spherical map or to texture maps on a polyhedron (§1 p. 4, §9).

Pipeline (Fig. 1, p. 3): focal length estimate from a small planar-projective mosaic (§5) → sequential rotational mosaic with patch-based alignment (§3, §4) → block adjustment (§6) → deghosting (§7) → mosaic → environment map (§9).

# Core idea

Do not project the images onto a cylinder or sphere while registering; keep with each image a rotation $\mathbf{R}_k$ and focal length $f_k$ and register in the input image's own coordinates, which avoids the singularities at the poles (§1, p. 2). Each new image is registered to the mosaic by Gauss-Newton style incremental motion estimation on a pyramid, with the gradient and error sums collected per small patch. Accumulated error is then removed by a block adjustment over ray directions of patch-centre correspondences, and what the rotational model cannot explain is reduced by warping every image by a smooth field interpolated from its average pairwise patch displacements.

# Claimed contributions

The report has no enumerated list. Its own statements:

- C1: a "rotational mosaic representation that associates a rotation matrix (and optionally a focal length) with each input image" (Abstract).
- C2: "A patch-based alignment algorithm is developed to quickly align two images given motion models" (Abstract).
- C3: "Techniques for estimating and refining camera focal lengths" (Abstract).
- C4: global alignment (block adjustment) over the whole sequence, "which results in an optimally registered image mosaic" (Abstract).
- C5: local alignment (deghosting) that warps each image from pairwise local registrations, to compensate small parallax and other unmodelled distortions (Abstract).
- C6: an "inverse texture mapping algorithm" for extracting environment maps (Abstract).
- C7: with global and local alignment, full-view mosaics from hand-held cameras (Abstract; §10, p. 41: "easy to quickly and reliably construct high-quality full view panoramic mosaics from arbitrary collections of images").

# Conventions (frames, signs, directions)

- Image coordinates $\mathbf{x}=(x,y,1)$; the origin is taken at the image centre, $c_x=c_y=0$. The report says mislocating the centre "does not seem to affect mosaic registration algorithms very much" (§3.2, p. 11). Square pixels, no skew (form of $\mathbf{V}$).
- World point $\mathbf{p}=(X,Y,Z)$, camera at the origin, $\mathbf{x}\sim\mathbf{T}\mathbf{V}\mathbf{R}\mathbf{p}$ (Eq. 23) with $\mathbf{T}$ the translation by $(c_x,c_y)$ and $\mathbf{V}=\mathrm{diag}(f,f,1)$. So $\mathbf{R}$ maps world to camera and $\mathbf{p}\sim\mathbf{R}^{-1}\mathbf{V}^{-1}\mathbf{x}$.
- Pairwise map $\mathbf{M}\sim\mathbf{V}_k\mathbf{R}_k\mathbf{R}_l^{-1}\mathbf{V}_l^{-1}=\mathbf{V}_k\mathbf{R}_{kl}\mathbf{V}_l^{-1}$ (Eq. 24). Derived from Eq. 23: it sends pixels of image $l$ to pixels of image $k$.
- Registration direction: $\mathbf{x}'=\mathbf{f}(\mathbf{x};\mathbf{m})$ and the warped image $\tilde I_1(\mathbf{x})=I_1(\mathbf{f}(\mathbf{x};\mathbf{m}))$ (Eq. 9), so the motion maps coordinates of the fixed image $I_0$ into the resampled image $I_1$ (backward warp). The report is not consistent about which of the two is the new image: §3 (p. 7) registers the new input image against a warped version of the mosaic, so $I_1$ is the mosaic, while Eqs. 24 and 25 update $\mathbf{R}_k$, the rotation of the image that plays $I_1$, and p. 14 says that only the newest image is adjusted. The consequence for the update is in misprint 1. Bilinear resampling (§3, p. 7).
- Environment maps: spherical ray $X=\cos\phi\sin\theta$, $Y=\sin\phi$, $Z=\cos\phi\cos\theta$ (§9, p. 36).

# Cylindrical and spherical panoramas (§2, pp. 4-6)

$$
\theta=\tan^{-1}(X/Z),\quad v=Y/\sqrt{X^2+Z^2} \qquad (1,2)
$$
$$
\theta=\tan^{-1}(X/Z),\quad \phi=\tan^{-1}\!\big(Y/\sqrt{X^2+Z^2}\big) \qquad (3,4)
$$

With known focal length and a level tripod, images are warped to these coordinates and registration is a pure translation; a vertical $t_y$ is estimated as well as $t_x$ to absorb jitter and optical twist (p. 5):

$$
E(\delta\mathbf{t})=\sum_i[I_1(\mathbf{x}'_i+\delta\mathbf{t})-I_0(\mathbf{x}_i)]^2\approx\sum_i[\mathbf{g}_i^T\delta\mathbf{t}+e_i]^2 \qquad (5,6)
$$
$$
\Big(\sum_i\mathbf{g}_i\mathbf{g}_i^T\Big)\delta\mathbf{t}=-\sum_i e_i\mathbf{g}_i \qquad (7)
$$

with $\mathbf{x}'_i=\mathbf{x}_i+\mathbf{t}$, $e_i=I_1(\mathbf{x}'_i)-I_0(\mathbf{x}_i)$, $\mathbf{g}_i^T=\nabla I_1(\mathbf{x}'_i)$; hierarchical coarse-to-fine for large displacements.

**Feathering** (p. 5-6). Each warped image gets a distance map $d(\mathbf{x})$ (city block or Euclidean distance to the nearest transparent, $\alpha=0$, or border pixel):

$$
C(\mathbf{x})=\frac{\sum_k w(d(\mathbf{x}))\,\tilde I_k(\mathbf{x})}{\sum_k w(d(\mathbf{x}))} \qquad (8)
$$

with $w$ monotonic; "we currently use $w(x)=x$". The printed equation omits the image index on $d$ (it is per image). This is the only blending rule in the report; the environment maps reuse it (§9, p. 36). No seam selection, exposure compensation or multi-band blending.

Limits stated for the cylindrical/spherical route (p. 6): pure panning only; bad sampling at the poles causes large registration errors (cylindrical coordinates become undefined there, footnote 1); the focal length must be known, and estimating it by registering images "is not very accurate".

# Sequential registration (§3, pp. 7-14)

Each input image in turn is aligned with the mosaic built from all previous images (optionally only with the previous image, to speed up; footnote 2, p. 7). The framework is the hierarchical one of Bergen et al. [BAHH92]: pyramid, motion estimation, warping, coarse-to-fine refinement. Estimation is always between the new input image and a warped version of the mosaic (p. 7), so only an incremental motion is solved for, then composed into the parameters, and the loop repeats.

## 8-parameter homography (§3.1)

$$
\mathbf{x}'\sim\mathbf{M}\mathbf{x},\quad \mathbf{M}=\begin{bmatrix}m_0&m_1&m_2\\m_3&m_4&m_5\\m_6&m_7&m_8\end{bmatrix} \qquad (10\text{-}12)
$$
$$
\mathbf{M}\leftarrow(\mathbf{I}+\mathbf{D})\mathbf{M},\qquad \mathbf{D}=\begin{bmatrix}d_0&d_1&d_2\\d_3&d_4&d_5\\d_6&d_7&d_8\end{bmatrix} \qquad (13,14)
$$
$$
x''=\frac{(1+d_0)x+d_1y+d_2}{d_6x+d_7y+(1+d_8)},\quad y''=\frac{d_3x+(1+d_4)y+d_5}{d_6x+d_7y+(1+d_8)} \qquad (15,16)
$$
$$
E(\mathbf{d})=\sum_i[\tilde I_1(\mathbf{x}''_i)-I_0(\mathbf{x}_i)]^2\approx\sum_i[\mathbf{g}_i^T\mathbf{J}_i^T\mathbf{d}+e_i]^2 \qquad (17,18)
$$

with $e_i=\tilde I_1(\mathbf{x}_i)-I_0(\mathbf{x}_i)$, $\mathbf{g}_i^T=\nabla\tilde I_1(\mathbf{x}_i)$, and

$$
\mathbf{J}_{\mathbf d}(\mathbf{x})=\begin{bmatrix}x&y&1&0&0&0&-x^2&-xy&-x\\0&0&0&x&y&1&-xy&-y^2&-y\end{bmatrix}^{T} \qquad (19)
$$
$$
\mathbf{A}\mathbf{d}=-\mathbf{b},\quad \mathbf{A}=\sum_i\mathbf{J}_i\mathbf{g}_i\mathbf{g}_i^T\mathbf{J}_i^T,\quad \mathbf{b}=\sum_i e_i\,\mathbf{J}_i\mathbf{g}_i \qquad (20\text{-}22)
$$

Solved by Cholesky decomposition. $\mathbf{A}$ is singular unless one of $\{d_0,d_4,d_8\}$ is eliminated; $d_8=0$, giving an $8\times8$ system (p. 9). Normalisation used "in practice" (footnote 4, p. 8): $\mathbf{M}\leftarrow\mathbf{T}(\mathbf{I}+\mathbf{D})\mathbf{T}^{-1}\mathbf{M}$, with $\mathbf{T}$ moving the origin from the top-left corner to the image centre, to improve conditioning and speed convergence. Robust error metrics are only pointed to ([BR96, SA96], footnote 6).

The report's assessment (p. 9-11): works well if the initial estimate is close enough; having more free parameters than needed it "suffers from slow convergence and sometimes gets stuck in local minima", so the rotational model is preferred. Translation is the special case using only $m_2,m_5$, with $\mathbf{J}$ the $2\times2$ identity.

## 3-parameter rotation (§3.2)

Focal length assumed known and common, $\mathbf{V}_k=\mathbf{V}$. With angular velocity $\boldsymbol\Omega=(\omega_x,\omega_y,\omega_z)$:

$$
\mathbf{R}_{kl}\leftarrow\hat{\mathbf R}(\boldsymbol\Omega)\mathbf{R}_{kl}\quad\text{or}\quad\mathbf{M}\leftarrow\mathbf{V}\hat{\mathbf R}(\boldsymbol\Omega)\mathbf{R}_{kl}\mathbf{V}^{-1} \qquad (25)
$$
$$
\hat{\mathbf R}(\hat{\mathbf n},\theta)=\mathbf{I}+\sin\theta\,\mathbf{X}(\hat{\mathbf n})+(1-\cos\theta)\,\mathbf{X}(\hat{\mathbf n})^2 \qquad (26)
$$

with $\theta=\|\boldsymbol\Omega\|$, $\hat{\mathbf n}=\boldsymbol\Omega/\theta$ and

$$
\mathbf{X}(\boldsymbol\Omega)=\begin{bmatrix}0&-\omega_z&\omega_y\\\omega_z&0&-\omega_x\\-\omega_y&\omega_x&0\end{bmatrix}
$$

To first order $\mathbf{M}'\approx(\mathbf{I}+\mathbf{D}_\Omega)\mathbf{M}$ (Eq. 27), with

$$
\mathbf{D}_\Omega=\mathbf{V}\mathbf{X}(\boldsymbol\Omega)\mathbf{V}^{-1}=\begin{bmatrix}0&-\omega_z&f\omega_y\\\omega_z&0&-f\omega_x\\-\omega_y/f&\omega_x/f&0\end{bmatrix}
$$
$$
\mathbf{J}_\Omega=\frac{\partial\mathbf{x}''}{\partial\boldsymbol\Omega}=\begin{bmatrix}-xy/f&f+x^2/f&-y\\-f-y^2/f&xy/f&x\end{bmatrix}^{T} \qquad (28)
$$

Same pipeline as the homography with $\mathbf{J}_\Omega$, giving a $3\times3$ system. Footnote 9: this is the rotational component of the instantaneous rigid flow of [BAHH92]. The report adds that three parameters are much easier to adjust interactively than eight (p. 12).

## Focal length and other parameters as motion parameters (§3.3)

- Per-image zoom: $f_k\leftarrow(1+e_k)f_k$, $\mathbf{M}\leftarrow(\mathbf{I}+e_k\mathbf{D}_{110})\mathbf{M}$ with $\mathbf{D}_{110}=\mathrm{diag}(1,1,0)$; the Jacobian is a dilation with entries $(x,y)$ (Eq. 29). For video with variable focal length.
- One global focal length: $\mathbf{M}\leftarrow(\mathbf{I}+e\mathbf{D}_{110})\mathbf{V}\mathbf{R}_k\mathbf{R}_l^{-1}\mathbf{V}^{-1}(\mathbf{I}-e\mathbf{D}_{110})\approx(\mathbf{I}+e\mathbf{D}_e)\mathbf{M}$, $\mathbf{D}_e=\mathbf{D}_{110}-\mathbf{M}\mathbf{D}_{110}\mathbf{M}^{-1}$ (Eqs. 30, 31). Not usable in the sequential stage, which adjusts only the newest image (p. 14).
- Any parameter $p$ of $\mathbf{M}(p)$ (optical centre, aspect ratio, radial distortion): $\mathbf{M}\leftarrow\mathbf{M}(p+\delta p)\approx(\mathbf{I}+\delta p\,\frac{\partial\mathbf{M}}{\partial p}\mathbf{M}^{-1})\mathbf{M}$ (Eq. 32).

# Patch-based alignment (§4, pp. 14-17)

Stated drawbacks of accumulating Eqs. 21-22 per pixel: local minima, outliers, cost.

**Per-patch sums** (§4.1). Take $\mathbf{J}(\mathbf{x}_i)=\mathbf{J}_j$ constant in patch $\mathcal P_j$ (for example evaluated at the patch centre):

$$
\mathbf{A}\approx\sum_j\mathbf{J}_j\mathbf{A}_j\mathbf{J}_j^T,\quad\mathbf{A}_j=\sum_{i\in\mathcal P_j}\mathbf{g}_i\mathbf{g}_i^T;\qquad\mathbf{b}\approx\sum_j\mathbf{J}_j\mathbf{b}_j,\quad\mathbf{b}_j=\sum_{i\in\mathcal P_j}e_i\mathbf{g}_i \qquad (33,34)
$$

$\mathbf{A}_j,\mathbf{b}_j$ are the terms of patch-based optical flow [LK81, BAHH92]; the extra per-pixel cost is 10 multiply/add operations, and $\mathbf{J}_j$ and the big sums are evaluated once per patch. The report has not observed worse convergence with its $8\times8$ patches (p. 15).

**Local search** (§4.2). Coarse-to-fine uses typically 3 or 4 pyramid levels; it can still fail when the misregistration exceeds the scale of significant image detail. Before the first gradient step at a level, each patch can be searched independently over integer shifts in $\pm s$ pixels, $(2s+1)^2$ evaluations; usually only at the coarsest level. Phase correlation for a whole-image translation is mentioned as a possibility (footnote 11), not as used.

**Turning the search result into $\mathbf{A}_j,\mathbf{b}_j$.** The patch error surface is

$$
E(\mathbf{u}_j)=\mathbf{u}_j^T\mathbf{A}_j\mathbf{u}_j+2\mathbf{u}_j^T\mathbf{b}_j+c=(\mathbf{u}_j-\mathbf{u}_j^*)^T\mathbf{A}_j(\mathbf{u}_j-\mathbf{u}_j^*)+c',\qquad\mathbf{u}_j^*=-\mathbf{A}_j^{-1}\mathbf{b}_j \qquad (35,36)
$$

Option 1: fit a bivariate quadratic to the error at the best integer shift and its 4 nearest neighbours ("more points can be used"). Option 2 (preferred): recompute $\hat{\mathbf A}_j,\hat{\mathbf b}_j$ by gradients with the image shifted by the best shift $\mathbf{u}_0$, solve $\hat{\mathbf u}_j^*=\hat{\mathbf A}_j^{-1}\hat{\mathbf b}_j$ (Eq. 37 as printed; sign, see below), then $\mathbf{u}_j^*=\hat{\mathbf u}_j^*+\mathbf{u}_0$, equivalent to $\mathbf{A}_j=\hat{\mathbf A}_j$, $\mathbf{b}_j=\hat{\mathbf b}_j-\mathbf{A}_j\mathbf{u}_0$ (Eqs. 38, 39). Preferred because $\mathbf{A}_j$ stays non-negative definite and "better reflects the certainty in a local match".

# Focal length estimation (§5, pp. 17-18)

From a homography between two images of a rotating camera, centred coordinates, $m_8=1$:

$$
\mathbf{M}\sim\mathbf{V}_1\mathbf{R}\mathbf{V}_0^{-1}\sim\begin{bmatrix}r_{00}&r_{01}&r_{02}f_0\\r_{10}&r_{11}&r_{12}f_0\\r_{20}/f_1&r_{21}/f_1&r_{22}f_0/f_1\end{bmatrix} \qquad (40)
$$

Equal norm and orthogonality of the first two rows and of the first two columns of $\mathbf{R}$:

$$
m_0^2+m_1^2+m_2^2/f_0^2=m_3^2+m_4^2+m_5^2/f_0^2,\qquad m_0m_3+m_1m_4+m_2m_5/f_0^2=0 \qquad (41,42)
$$
$$
m_0^2+m_3^2+m_6^2f_1^2=m_1^2+m_4^2+m_7^2f_1^2,\qquad m_0m_1+m_3m_4+m_6m_7f_1^2=0 \qquad (43,44)
$$
$$
f_0^2=\frac{m_5^2-m_2^2}{m_0^2+m_1^2-m_3^2-m_4^2}\quad\text{or}\quad f_0^2=-\frac{m_2m_5}{m_0m_3+m_1m_4}
$$

Similar results give $f_1$ (not printed). For one fixed focal length $f=\sqrt{f_1f_0}$; with several estimates the median is used.

Derived: $f_1^2=(m_1^2+m_4^2-m_0^2-m_3^2)/(m_6^2-m_7^2)$ or $f_1^2=-(m_0m_1+m_3m_4)/(m_6m_7)$. For a pure pan about the $y$ axis the second form of both $f_0^2$ and $f_1^2$ is $0/0$ and only the first is usable. In general, for $\mathbf{R}=[r_{ij}]$: the first form of $f_0^2$ is $0/0$ when $|r_{02}|=|r_{12}|$, the second when $r_{02}r_{12}=0$; for $f_1^2$ the same with $r_{20},r_{21}$. Pan and tilt leave only the first forms, an axis along the image diagonal only the second, and a rotation about the optical axis none. All four forms recover $f_0,f_1$ exactly on noise-free synthetic rotations outside these cases (this note's check). The report does not say what to do when noise makes a right-hand side negative.

## Gap closing (§5.1, pp. 18-19)

Register the same image at the start and the end of the sequence. The quotient of its two rotation matrices is the misregistration; it is distributed evenly by converting it to a quaternion and "dividing the quaternion by the number of images in the sequence (for lack of a better guess)". Converted to a gap angle $\theta_g$, it updates the focal length:

$$
f'=(360^\circ-\theta_g)\,f/360^\circ
$$

Derived: "dividing the quaternion" has to be read as dividing the rotation angle; dividing all four components and renormalising returns the same rotation. The sign of $\theta_g$ for an overlap is not stated (the formula implies positive for a gap; a synthetic sweep confirms it). The update is a first-order correction: on a synthetic sweep with true $f=468$ and a start of 510, one step gives about 470, and repeated registration and correction converges to 468.

Example (Fig. 5): with a wrong $f=510$ the gap is $32^\circ$; closing it gives $f=468$. The report calls the first a 9% focal error and notes that both mosaics show little visual misregistration except at the gap. (Derived: $(360-32)\cdot510/360=464.7$.) Number of images and image size for this figure are not given. Gap closing "works only well" for uniform pure-panning steps along a great circle of the viewing sphere (§1 p. 2, §8.1 pp. 28-30).

# Block adjustment (§6, pp. 19-25)

Similar to "simultaneous bundle block adjustment" of photogrammetry [Wol74], with (p. 19-20): correspondences obtained automatically by patch alignment; an objective on ray directions in a rotational representation; hard linear constraints for identical focal lengths and repeated frames (footnote 13: using some frames twice, e.g. first and last, and tying them here).

## Correspondences (§6.1)

- Each image is divided into patches (e.g. $16\times16$); patch centres are candidate features.
- The match is found by the local-search patch alignment of §4.2, not by the current transforms $\mathbf{M}_k\mathbf{M}_l^{-1}$. The same results are reused for deghosting.
- Only image pairs with significant overlap are examined ("for example, more than a quarter of the image size").
- Only confident patches: a threshold on the smaller eigenvalue of the $2\times2$ patch Hessian (value not given); the eigenvalue ratio "can also be used" against the aperture problem. Raw intensity error is rejected as a criterion because of exposure differences and vignetting.

For patch $j$ of image $k$, $\mathcal N_{jk}$ is the set of overlapping images that contain the patch completely, $n_{jk}=|\mathcal N_{jk}|$. With $I_0=$ image $k$, $I_1=$ image $l$, the search returns $\mathbf{u}_{jl}$; $\tilde{\mathbf x}_{jl}=\mathbf{x}_{jk}+\mathbf{u}_{jl}$ in the warped image, and the point in image $l$ is $\mathbf{x}_{jl}\sim\mathbf{M}_l\mathbf{M}_k^{-1}\tilde{\mathbf x}_{jl}$.

## Objectives (§6.2)

Screen coordinates, $\mathcal P$ the projection:

$$
E(\{\mathbf{M}_k\})=\sum_{j,k,l\in\mathcal N_{jk}}\|\mathbf{x}_{jk}-\mathcal P(\mathbf{M}_k\mathbf{M}_l^{-1}\mathbf{x}_{jl})\|^2 \qquad (45)
$$

Can carry match certainty as a matrix norm from $\mathbf{A}_{jk}$, but has complicated gradients.

Ray directions, pose and structure, with unit vectors $\mathbf{p}_j$:

$$
E(\{\mathbf{R}_k,f_k\},\{\mathbf{p}_j\})=\sum_{j,k}\|\mathbf{R}_k^{-1}\hat{\mathbf x}_{jk}-\mathbf{p}_j\|^2,\quad\hat{\mathbf x}_{jk}=\frac{(x_{jk},y_{jk},f_k)^T}{l_{jk}},\quad l_{jk}=\sqrt{x_{jk}^2+y_{jk}^2+f_k^2} \qquad (46\text{-}48)
$$

Each block can be solved alone, but alternation converges slowly (spring-chain analogy, footnote 14).

Pose only (the form used):

$$
E(\{\mathbf{R}_k,f_k\})=\sum_{j,k,l\in\mathcal N_{jk}}\|\mathbf{R}_k^{-1}\hat{\mathbf x}_{jk}-\mathbf{R}_l^{-1}\hat{\mathbf x}_{jl}\|^2 \qquad (49)
$$

Residual: difference of two unit vectors (no weight, no robust function). The sum runs over every patch $j$ of every image $k$ and every other image $l\in\mathcal N_{jk}$. Derived: since image $l$ has its own patches that are matched into $k$, each overlapping image pair contributes two sets of correspondences, one per direction. Rays afterwards:

$$
\mathbf{p}_j\sim\frac{1}{n_{jk}+1}\sum_{l\in\mathcal N_{jk}\cup k}\mathbf{R}_l^{-1}\mathbf{V}_l^{-1}\mathbf{x}_{jl} \qquad (50)
$$

## Solution (§6.3)

$$
\mathbf{R}_k^{-1}\leftarrow\hat{\mathbf R}(\boldsymbol\Omega_k)\mathbf{R}_k^{-1},\qquad f_k\leftarrow f_k+\delta f_k \qquad (51)
$$

$$
E=\sum\|\mathbf{H}_{jk}\mathbf{y}_k-\mathbf{H}_{jl}\mathbf{y}_l+\mathbf{e}_j\|^2,\quad\mathbf{e}_j=\mathbf{p}_{jk}-\mathbf{p}_{jl},\quad\mathbf{y}_k=\begin{bmatrix}\boldsymbol\Omega_k\\\delta f_k\end{bmatrix} \qquad (52)
$$

$$
\frac{\partial\mathbf{p}_{jk}}{\partial\boldsymbol\Omega_k}=-\mathbf{X}(\mathbf{p}_{jk}),\qquad\frac{\partial\mathbf{p}_{jk}}{\partial f_k}=\mathbf{R}_k^{-1}\begin{bmatrix}-x_{jk}f_k\\-y_{jk}f_k\\l_{jk}^2-f_k^2\end{bmatrix}\Big/l_{jk}^3 \qquad (53,54)
$$

($\mathbf{H}_{jk}$ is the $3\times4$ concatenation of these two.) Normal equations $\mathbf{A}\mathbf{y}=-\mathbf{b}$ (Eq. 56) with $4\times4$ blocks and $4\times1$ vectors:

$$
\mathbf{A}_{kk}=\sum_j\mathbf{H}_{jk}^T\mathbf{H}_{jk},\;\;\mathbf{A}_{kl}=-\sum_j\mathbf{H}_{jk}^T\mathbf{H}_{jl},\;\;\mathbf{b}_k=\sum_j\mathbf{H}_{jk}^T\mathbf{e}_j,\;\;\mathbf{b}_l=-\sum_j\mathbf{H}_{jl}^T\mathbf{e}_j \qquad (57\text{-}60)
$$

(Derived: $\mathbf{A}_{kk}$ and $\mathbf{b}_k$ accumulate over all partner images of $k$; the printed sums name only $j$.) Solved with a symmetric positive definite solver, with hard linear constraints (Appendix A). Listed constraints (p. 25): $\boldsymbol\Omega_0=0$ (first frame fixed, e.g. as world frame); $\delta f_k=0$ for all $N$ frames (focal lengths known); $\delta f_k=\delta f_0$ (common unknown focal length, after setting them equal); $\delta f_k=\delta f_l$, $\boldsymbol\Omega_k=\boldsymbol\Omega_l$ (same frame used twice, after setting $f_k=f_l$, $\mathbf{R}_k=\mathbf{R}_l$). Converges in "several iterations"; the solver takes much less time than building the correspondences.

Footnote 15: sequential pairwise alignment is the special case where earlier frames are fixed.

## Screen-coordinate variant (§6.4)

With $\mathbf{M}_k\leftarrow(\mathbf{I}+\mathbf{D}_k)\mathbf{M}_k$ (Eq. 61) and $\mathbf{M}_{kl}=\mathbf{M}_k\mathbf{M}_l^{-1}$: $\mathbf{D}_{kl}=\mathbf{D}_k-\mathbf{M}_{kl}\mathbf{D}_l\mathbf{M}_{kl}^{-1}$ to first order, so $\mathbf{J}_k=\partial\mathbf{d}_{kl}/\partial\mathbf{d}_k=\mathbf{I}$ and $\mathbf{J}_l=\partial\mathbf{d}_{kl}/\partial\mathbf{d}_l$ is read off the same linear relation (Eq. 62). The pairwise $8\times8$ patch-based system is expanded into four $8\times8$ blocks. No experiment is said to use this variant.

# Deghosting (§7, pp. 26-28)

Considered and not adopted: flow of all images to one base image (only for a few images); estimating camera motion and residual parallax (would not compensate other distortions); flow from each image to the current mosaic (fails when ghosting is present). Adopted: flow between all pairs by the patch alignment of §4.2, without a preferred base.

Target position of patch centre $j$ of image $k$ is the reprojection of the ray (Eq. 50):

$$
\bar{\mathbf x}_{jk}\sim\mathbf{V}_k\mathbf{R}_k\frac{1}{n_{jk}+1}\sum_{l\in\mathcal N_{jk}\cup k}\mathbf{R}_l^{-1}\mathbf{V}_l^{-1}\mathbf{x}_{jl}=\frac{1}{n_{jk}+1}\Big(\mathbf{x}_{jk}+\sum_{l\in\mathcal N_{jk}}\tilde{\mathbf x}_{jl}\Big) \qquad (63)
$$
$$
\bar{\mathbf u}_{jk}=\bar{\mathbf x}_{jk}-\mathbf{x}_{jk}=\frac{1}{n_{jk}+1}\sum_{l\in\mathcal N_{jk}}\mathbf{u}_{jl} \qquad (64)
$$

So the correction is the mean pairwise displacement scaled by $n_{jk}/(n_{jk}+1)$, which prevents overshooting (with two images each moves half way). Each image can be treated without knowing how its neighbours are warped. For homographies, replace $\mathbf{V}\mathbf{R}$ by $\mathbf{M}$ (Eq. 65). Derived: the second equality in (63) and (65) averages the dehomogenised points; a sum of homogeneous vectors with different third components weights them unequally, so it is exact only when those components agree.

**Warp.** Inverse mapping (forward mapping rejected: cost, tears, foldovers), through the same code that does cylindrical warping and radial undistortion. Input samples are the negative flows $-\bar{\mathbf u}_{jk}$ located at $\bar{\mathbf x}_{jk}=\mathbf{x}_{jk}+\bar{\mathbf u}_{jk}$. A tent (bilinear) function, currently twice the patch size, is placed on each sample; the accumulated flow is divided by the accumulated weight plus a small amount, "say 0.1", which rounds the transition into regions without estimates (and makes the interpolant no longer exactly reproducing, footnote 16). Each pixel of the new image $I'_k$ takes its value from $I_k$ at the interpolated offset.

Deghosting may be applied repeatedly, updating the warp field incrementally; the experiments go from large to small patches. Footnote 17 (p. 32): the minimum norm field is selected at each deghosting step.

# Environment map construction (§9, pp. 35-39)

**Spherical map** (p. 36): for each map pixel $(\theta,\phi)$ form the unit ray, map it into each image $k$ by $\mathbf{x}\sim\mathbf{T}_k\mathbf{V}_k\mathbf{R}_k\mathbf{p}$, feather the samples. Drawbacks stated: needs a special viewer without texture hardware, and distorts around the poles.

**Texture-mapped polyhedron** (pp. 36-38): any triangulated surface with 3D vertices and $(u,v)$ coordinates (cube with six maps, subdivided dodecahedron, tessellated globe). Triangles give a closed-form projective map per face.

1. Paint each triangle in $(u,v)$ space a unique pseudocolour (RGB buffer, $2^{24}$ colours), then dilate into invisible pixels to close gaps and allow bilinear and MIP filtering.
2. Per triangle find $\mathbf{M}_T$ with $\mathbf{u}_i=\mathbf{M}_T\mathbf{p}_i$ at its three vertices: $\mathbf{M}_T=\mathbf{U}\mathbf{P}^{-1}$, $\mathbf{U}=[\mathbf{u}_0|\mathbf{u}_1|\mathbf{u}_2]$, $\mathbf{P}=[\mathbf{p}_0|\mathbf{p}_1|\mathbf{p}_2]$. This maps 3D directions to $(u,v)$.
3. Over the triangle's bounding box, enlarged by the dilation amount, blend all input images by $\mathbf{u}=\mathbf{M}_T\mathbf{R}_k^{-1}\mathbf{V}_k^{-1}\mathbf{x}$. This is a full 8-parameter perspective map, not the 6-parameter affine map obtained from the projected vertices, whose error on large facets "would be quite large".
4. Write the composite into the texture where the pseudocolour matches the face id.

For arbitrary objects with occlusion: render the pseudocoloured model into each input image with a z-buffer (item buffer) and let only matching pixels contribute. Rendering uses "a simple 3D viewer" on Direct3D, on a PC without hardware graphics acceleration.

# Experiments (§8, pp. 28-35; Figs. 5, 8-16)

Common setting (p. 28): real sequences, rotational representation with unknown focal length, about 50% overlap between neighbours. Typical settings: patch size 16, alignment accuracy 0.04 pixel, 3 pyramid levels. Timing on a Pentium 200 MHz PC: "a few seconds" to align two $384\times300$ images with about 30 pixels initial misregistration (rotational model); "several minutes" for the block adjustment of 20 images with patch size 16 and search range 4.

All results are pictures. No RMSE, reprojection error, PSNR or comparison with ground truth is reported for any experiment.

| Experiment | Data | Settings and numbers | Reported outcome |
|---|---|---|---|
| Gap closing (Fig. 5, §5.1) | a panning sequence, size not given | $f=510$: gap $32^\circ$; $f=468$ | gap removed |
| Global 1 (Fig. 8a,b) | 24 images, $384\times300$, room with two paintings | initial $f=256$ → adjusted $f=251.8$ | large gap and double painting removed |
| Global 2 (Fig. 8c,d) | 10 images, camera tilted up (skylight, banner) | not given | double image no longer apparent |
| Deghosting, parallax (Fig. 9) | 2 hand-held images, Kodak DC40, stop sign in front | one step with patch 32; then 32, 16, 8; search range half the patch size | ghost reduced, then removed further |
| Deghosting, distortion (Fig. 10) | 2 images, Pulnix camera, Fujinon F2.8 wide angle lens | patch 32, search range 16; then 32, 16, 8 | flow grows towards corners; not the true radial distortion |
| Shuttle flight deck (Fig. 11) | 14 hand-held images, significant parallax | not given | big gap (repeated "1 2 3"); block adjustment leaves some ghosting near the right pilot chair; deghosting gives "virtually perfect" (caption) |
| Lobby (Figs. 12, 13, 15) | three tripod sequences at three tilts: 22 + 22 + 10 = 54 images; input "$300\times384$ with focal length 268" | global and local alignment | more than two thirds of the sphere including the top; rendered views twice the input size, "equivalent to vertical field of view 110 degrees" |
| Conference room (Fig. 14) | 75 hand-held digital camera images | cube map | shown |
| Hallway and sitting area (Fig. 16) | 36 images | cube map | shown |

Figure 4 shows four hand-held images with non-panning rotation registered by the 3-parameter model. Derived: $2\arctan(384/268)=110.2^\circ$, so the 110 degrees is consistent with a view 768 pixels high at $f=268$.

Flow colour coding (§8.2): red is rightward motion, bright green upward. The parametric radial model (quadratic plus quartic) would be needed to recover true distortion (p. 32); footnote 17 says the recovered field need not be the distortion, especially with few images.

# Appendix A: linearly constrained least squares (pp. 47-50)

Solve $\mathbf{A}\mathbf{x}=\mathbf{b}$ in the least-squares sense subject to $\mathbf{C}\mathbf{x}=\mathbf{q}$ (Eqs. 66-69).

- **Lagrange multipliers** (A.1): with $\mathbf{H}=\sum_i\mathbf{A}_i\mathbf{A}_i^T$ ($\mathbf{A}_i$ the rows), $\mathbf{d}=\sum_i\mathbf{A}_ib_i$: $\begin{bmatrix}\mathbf{H}&\mathbf{C}^T\\\mathbf{C}&0\end{bmatrix}\begin{bmatrix}\mathbf{x}\\\lambda\end{bmatrix}=\begin{bmatrix}\mathbf{d}\\\mathbf{q}\end{bmatrix}$ (Eq. 73, printed with $\mathbf{g}$ for $\mathbf{q}$). Closed form with $\mathbf{P}=(\mathbf{C}\mathbf{H}^{-1}\mathbf{C}^T)^{-1}$, $\mathbf{K}=\mathbf{H}^{-1}\mathbf{C}^T\mathbf{P}$ (Eq. 74); needs extra inversions.
- **Elimination** (A.2): one constraint $\mathbf{c}^T\mathbf{x}=q$, scaled so its largest entry $c_k=1$; with $\mathbf{H}_k$ the $k$th column of $\mathbf{H}=\mathbf{A}^T\mathbf{A}$, $h_{kk}$ its diagonal element, $\mathbf{d}=\mathbf{A}^T\mathbf{b}$:
$$
\tilde{\mathbf H}=\mathbf{H}-\mathbf{c}\mathbf{H}_k^T-\mathbf{H}_k\mathbf{c}^T+(1+h_{kk})\mathbf{c}\mathbf{c}^T,\qquad\tilde{\mathbf d}=\mathbf{d}-\mathbf{H}_kq-\mathbf{c}\,d_k+(1+h_{kk})\mathbf{c}\,q
$$
$\tilde{\mathbf H}$ is symmetric positive definite and of the same size. Scaling the constraint row differently changes $\tilde{\mathbf H}$ but not the solution (the report gives the variant with $2h_{kk}$, which results from a scale of $\sqrt{h_{kk}}$, not $h_{kk}$ as printed); soft equations must not be rescaled (footnote 20). Several constraints are applied one at a time; "The order of adding multiple constraints does not matter".
- Derived (this note's numeric check): one constraint, constraints on disjoint variables, and the "all $f_k$ equal $f_0$" pattern with $f_k$ eliminated agree with the Lagrange solution to rounding. Applied one at a time to $c_1=(1,0.5,0,0,0)$ then $c_2=(0.3,0,1,0,0)$, where $c_2$ contains the variable already eliminated for $c_1$, the first constraint is violated; the reverse order is exact. So the claim holds only if no constraint contains a variable that an earlier one eliminated. It also fails for the report's own "all $f_k$ equal $f_0$" list if $\delta f_0$ is eliminated each time, which the rule "largest entry" permits because both entries have magnitude 1. In general a later constraint must first be reduced by the earlier ones (Gaussian elimination on $\mathbf{C}$); with that reduction every order is exact.
- **QR** (A.3): $\mathbf{C}^T=\mathbf{Q}[\mathbf{R};0]$, $\mathbf{Q}^T\mathbf{x}=[\mathbf{x}_1;\mathbf{x}_2]$, $\mathbf{A}\mathbf{Q}=(\mathbf{A}_1,\mathbf{A}_2)$; solve $\mathbf{R}^T\mathbf{x}_1=\mathbf{q}$, then $\min\|\mathbf{A}_2\mathbf{x}_2-(\mathbf{b}-\mathbf{A}_1\mathbf{x}_1)\|^2$. Needs two factorisations; for many constraints.

# Constants and settings

| Item | Value | Where |
|---|---|---|
| Pyramid levels | 3 or 4 typically; 3 in experiments | §4.2, §8 |
| Alignment patch size | $8\times8$ ("currently use") ; 16 typical in experiments | §4.1; §8 |
| Feature patch size for block adjustment | e.g. $16\times16$ | §6.1 |
| Alignment accuracy | 0.04 pixel | §8 |
| Local search range | 4 (block adjustment timing); half the patch size (deghosting) | §8, §8.2 |
| Pair selection | overlap more than about a quarter of the image | §6.1 |
| Patch confidence | threshold on minimum eigenvalue, value not given | §6.1 |
| Deghosting tent size | twice the patch size | §7 |
| Deghosting weight floor | 0.1 ("say") | §7 |
| Deghosting patch schedule | 32, 16, 8 | §8.2 |
| Homography gauge | $d_8=0$ | §3.1 |
| Feathering weight | $w(x)=x$ on border distance | §2 |
| Typical neighbour overlap | about 50% | §8 |

# Assumptions

1. Camera rotates about its optical centre (hard for the global model; small translation is tolerated through deghosting; footnote 19: "relatively small").
2. Pinhole with square pixels, zero skew, principal point at the image centre (soft for the centre, per §3.2; radial distortion only via deghosting).
3. An initial alignment close enough for gradient descent, extended by pyramid and local search; misregistration below the scale of significant detail (§4.2) (hard).
4. Common focal length for the rotational sequential stage, known or estimated beforehand from homographies (§3.2, §5).
5. Brightness constancy between images: the error is a raw squared colour difference. The report notes exposure differences and vignetting (§6.1) but models neither.
6. Image order is a sequence in which each new image overlaps the mosaic. Finding which images overlap in an unordered set is not addressed.

# Failure regime

- 8-parameter model: slow convergence, local minima (p. 9-11).
- Misregistration larger than the scale of image detail defeats coarse-to-fine (p. 15).
- Sequential registration accumulates error: gaps or overlaps, ghosting (§5.1, §6).
- Large parallax or distortion: a single deghosting step with large patches leaves artefacts; repeat with smaller patches (p. 31, §10). Significant translation needs another model such as the manifold mosaic of [Pel97], which is no longer metric (footnote 19).
- Focal length from homographies is "not very accurate" (p. 6).
- Untextured patches are excluded from features; the aperture problem is a named risk (§6.1).

# Numerical sensitivity

- Centre the coordinate origin for the homography update (footnote 4).
- One diagonal parameter of $\mathbf{D}$ must be removed, else $\mathbf{A}$ is singular (p. 9).
- Preferred $\mathbf{A}_j$ construction keeps it non-negative definite (p. 17).
- Derived: $\mathbf{A}$ of Eq. 56 is symmetric positive semidefinite, not definite from symmetry alone; a rotation gauge such as $\boldsymbol\Omega_0=0$ is needed before a Cholesky solve.
- Derived: Eq. 49 is not weighted by focal length. All unit rays become parallel as the focal lengths grow and the rotations shrink, so $E\to0$ for $f\to\infty$ and the wanted solution is only a local minimum. On synthetic points (true $f=468$, 1 px noise) a closed $360^\circ$ ring gave $f$ within 0.5 px, an open chain gave 500 to 600 or diverged, and multiplying each residual by $\sqrt{f_kf_l}$ removed most of the bias. The report does not discuss this; [szeliski2006-stitching-tutorial] §5.1 states the bias and that weight.
- Patch-sum quantities "could potentially" be computed in fixed point (p. 15).

# Applicability

- Use when: a rotating (possibly hand-held) perspective camera, ordered overlapping frames, full-sphere coverage wanted, small parallax.
- Don't use when: the camera translates significantly; the image set is unordered; exposure changes are large (not modelled).
- Compared against (qualitatively): cylindrical/spherical mosaics; the 8-parameter homography; gap closing; per-image flow to a base or to the mosaic.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| lucas-kanade | "Aj and bj are the terms that appear in patch-based optical flow algorithms [LK81, BAHH92]" (§4.1) | feeds_into (lucas-kanade → this method) | medium | patch flow is a named internal component; the report credits Bergen et al. [BAHH92] for the hierarchical framework (§3) |
| homography | "8-parameter planar projective transformations" as one of two motion models (§3, p. 7) | none (prerequisite) | high | concept page |
| bundle-adjustment | "Our method is similar to the 'simultaneous bundle block adjustment' [Wol74] technique used in photogrammetry" (§6) | none (prerequisite) | high | rotation-only, ray-direction form |
| image-pyramid | "hierarchical motion estimation framework ... (i) pyramid construction" (§3) | none (prerequisite) | high | |
| burt1983-multiresolution-spline | cited as [BA83] among applications, "even simple photo editing" (§1) | none | high | the report blends by feathering, not by the multiresolution spline |
| cylindrical mosaics [MB95, Che95, Sze96] | "most of the results to date have been limited to cylindrical panoramas" (§1) | none (no Atlas page) | — | |
| [SS97] (SIGGRAPH 1997, Szeliski and Shum) | source of the term "rotational mosaics" (§1) | none (not registered) | — | earlier publication of part of the material |

# Connections

- Builds on: hierarchical model-based motion estimation [BAHH92]; Lucas-Kanade patch flow [LK81]; photogrammetric bundle block adjustment [Wol74]; Szeliski's planar-projective video mosaics [Sze94, Sze96]; [SS97].
- Enables: not stated by the report (later stitching work is outside it).
- Refutes / supersedes: none stated.

# Suspected misprints and internal contradictions

1. **Composition order (Eqs. 13, 25, 27).** With $\tilde I_1(\mathbf{x})=I_1(\mathbf{M}\mathbf{x})$ (Eq. 9), warping $\tilde I_1$ by $\mathbf{I}+\mathbf{D}$, which is what Eqs. 17-19 linearise, gives $I_1(\mathbf{M}(\mathbf{I}+\mathbf{D})\mathbf{x})$, so the matching update is $\mathbf{M}\leftarrow\mathbf{M}(\mathbf{I}+\mathbf{D})$ (rotation: $\mathbf{R}_{kl}\leftarrow\mathbf{R}_{kl}\hat{\mathbf R}$). The text says resampling with $(\mathbf{I}+\mathbf{D})\mathbf{M}\mathbf{x}$ is the same (p. 8); matrices do not commute. This note's check (8-parameter Gauss-Newton with the Jacobian of Eq. 19 on a synthetic pair): with in-plane rotation 0° both orders converge; at 30° the printed order stalls at a mean error of 0.62 px, at 90° and 180° it diverges, while $\mathbf{M}(\mathbf{I}+\mathbf{D})$ converges to rounding in all four cases. Two pairings are consistent (derived, both checked on synthetic images). (a) Gradient of $\tilde I_1$ and Jacobian at $\mathbf{x}$, as in Eqs. 18, 19, 28: $\mathbf{M}\leftarrow\mathbf{M}(\mathbf{I}+\mathbf{D})$, with the focal length of $I_0$ in $\mathbf{D}_\Omega$; with $I_0=$ image $l$ and $I_1=$ image $k$ this is $\mathbf{R}_l\leftarrow\hat{\mathbf R}(-\boldsymbol\Omega)\mathbf{R}_l$ when image $l$ is the one adjusted. (b) Gradient of $I_1$ and Jacobian both at $\mathbf{x}'=\mathbf{M}\mathbf{x}$: $\mathbf{M}\leftarrow(\mathbf{I}+\mathbf{D})\mathbf{M}$, $\mathbf{R}_k\leftarrow\hat{\mathbf R}(\boldsymbol\Omega)\mathbf{R}_k$, with the focal length of $I_1$; this is the form that [szeliski2006-stitching-tutorial] Eqs. 132-135 give for point matches. The printed order with the Jacobian of (a) multiplies the rotation error by up to $2\sin(\varphi/2)$ per iteration, $\varphi$ the rotation angle between the two images: linear convergence below $60^\circ$ and divergence above, for the 3-parameter model; for 8 parameters the limit is $30^\circ$. Neighbouring images are usually within that range, which is why the printed order can still appear to work.
2. Fig. 3 draws $e_i$ as $I_0-\tilde I_1$; the text after Eq. 18 has $e_i=\tilde I_1-I_0$. With $\mathbf{A}\mathbf{d}=-\mathbf{b}$ the text's sign is the consistent one.
3. Eq. 19 (and 28) label the transposed matrix $\mathbf{J}=\partial\mathbf{x}''/\partial\mathbf{d}$; $\mathbf{J}$ as used is $9\times2$, the transpose of that derivative. The Jacobian for the zoom parameter (p. 13) is called a diagonal matrix with entries $(x,y)$; $\partial\mathbf{x}''/\partial e_k$ is the vector $(x,y)^T$.
4. p. 18: the condition "if $m_0m_3\neq m_1m_4$" should be $m_0m_3+m_1m_4\neq0$ (the denominator); [szeliski2006-stitching-tutorial] Eq. 140 prints it that way. The printed condition is wrong in both directions: it rejects a usable rotation about the axis $(1,1,0)$ and accepts $\mathbf{R}_y\mathbf{R}_z$, where the formula is $0/0$.
5. Eq. 37 lacks a minus sign: by Eq. 36, $\hat{\mathbf u}^*_j=-\hat{\mathbf A}_j^{-1}\hat{\mathbf b}_j$; Eq. 39 agrees with the minus sign.
6. p. 16: a quadratic with a symmetric $2\times2$ matrix has 6 unknowns counting $c$ (the text counts the 5 in $\mathbf{A}_j,\mathbf{b}_j$), and the centre plus 4 axis neighbours carry no information on the cross term $a_{xy}$.
7. $\mathbf{H}_{jk}$ (p. 24) is typeset as a vertical stack; it has to be side by side ($3\times4$) to multiply $\mathbf{y}_k$.
8. Eq. 54: $\partial\tilde{\mathbf x}_{jk}/\partial f_j$ should be $\partial\hat{\mathbf x}_{jk}/\partial f_k$.
9. Eq. 55: $[\mathbf{y}_j;\mathbf{y}_k]$ should be $[\mathbf{y}_k;\mathbf{y}_l]$, and $\mathbf{e}_i$ should be $\mathbf{e}_j$ (which also depends on $k,l$).
10. Constraint list (p. 25): indices $j$ and $k$ are mixed; "Frame $j$ is the same as frame $k$" should read frame $l$; the range $1,\dots,N$ for equal focal lengths should end at $N-1$.
11. §6.4 writes the pairwise system as $\mathbf{A}\mathbf{d}_{kl}=\mathbf{b}$; Eq. 20 has $-\mathbf{b}$.
12. Fig. 9 caption: "(e) flow field of the left image; (d) the left image" is reversed with respect to the figure and the text of §8.2 (9d is the flow field).
13. Eq. 72 should be $\mathbf{C}_j^T\mathbf{x}-q_j=0$; Eq. 73's right-hand side $\mathbf{g}$ is the constraint vector $\mathbf{q}$.
14. Eq. 76: $\tilde{\mathbf A}\mathbf{x}=\tilde{\mathbf d}$ with $\tilde{\mathbf d}=\mathbf{d}-\mathbf{A}_kq$ should use the observation vector, $\tilde{\mathbf b}=\mathbf{b}-\mathbf{A}_kq$ ($\mathbf{d}$ is $\mathbf{A}^T\mathbf{b}$); the final expression for $\tilde{\mathbf d}$ is right. The $2h_{kk}$ variant on p. 49 needs the constraint scaled by $\sqrt{h_{kk}}$, not $h_{kk}$.
15. Patch size is $8\times8$ in §4.1 and 16 in §8 (different remarks about "current" or "typical" use, not necessarily an error).
16. Lobby images are "$300\times384$" (§8.3), other sequences "$384\times300$".
17. §9, step 2 is titled "$(u,v,1)\to(X,Y,Z)$", but $\mathbf{u}_i=\mathbf{M}_T\mathbf{p}_i$ maps directions to texture coordinates, as the text then says (pp. 37-38).

# Not stated

- Any quantitative accuracy measure, ground truth or failure rate.
- Number of Gauss-Newton iterations, convergence test, damping; how "alignment accuracy 0.04 pixel" is measured or used.
- Eigenvalue threshold for feature patches; outlier rejection or robust weighting in block adjustment and deghosting (none is described).
- How the sequential stage blends or updates the mosaic it registers against, and how undefined mosaic pixels are excluded from the error sums.
- How the order of images or the overlapping pairs are found, beyond the overlap criterion.
- Running time of deghosting and of environment map construction; memory.
- Exposure or colour compensation; seam selection.
- Value of the threshold $s$ for the coarsest-level search in sequential registration.

# Atlas update plan

## NEW: shum-szeliski-panoramic-mosaics
Type: algorithm
Category: ? (planned in the wave-14 slug list; choose from schema at drafting)
Primary source: this paper
- Goal: full-view mosaic from a rotating hand-held camera; per-image $\mathbf{R}_k,f_k$; no intermediate cylindrical surface.
- Algorithm: conventions (centred origin, $\mathbf{p}\to$ pixel by $\mathbf{V}\mathbf{R}$); rotational incremental registration (Eqs. 26, 28) with the composition order of item 1 stated correctly and marked as a correction of the report; patch sums (Eqs. 33, 34); focal length from homography (Eqs. 40-44, corrected condition); block adjustment (Eqs. 47-49, 53, 54, gauge); deghosting (Eq. 64, inverse warp with tent interpolation).
- Implementation: one of the rotational Gauss-Newton step, or the deghosting displacement; settings table above.
- Remarks: 3 versus 8 parameters; gap closing and its restriction to uniform panning; feathering only; no quantitative evaluation in the report; journal version and its correction (IJCV 48(2), 2002) were not read.
- Prerequisites candidates: homography, bundle-adjustment, image-pyramid (all on disk); image-stitching once it exists.
- References: this report.
Relations (proposals, to be authored on the lucas-kanade side):
- { type: feeds_into, target: shum-szeliski-panoramic-mosaics, confidence: medium } on `lucas-kanade`.

## UPDATE: homography
Section: where it appears / references
- The focal-length-from-homography formulas for a rotating camera (Eqs. 40-44) and $\mathbf{M}\sim\mathbf{V}_1\mathbf{R}\mathbf{V}_0^{-1}$, if the page wants a panorama application.

## UPDATE: bundle-adjustment
Section: where it appears
- Rotation-plus-focal block adjustment on ray directions (Eq. 49) without structure unknowns.

# Provenance

Printed pages of MSR-TR-97-23, read from page renders.

- Pipeline: Fig. 1, p. 3. Cylindrical/spherical, Eqs. 1-8: pp. 4-6.
- Sequential framework and homography, Eqs. 9-22, Fig. 3, footnotes 2-8: pp. 7-11.
- Rotation and other parameters, Eqs. 23-32: pp. 11-14.
- Patch alignment and local search, Eqs. 33-39: pp. 14-17.
- Focal length and gap closing, Eqs. 40-44, Fig. 5: pp. 17-19.
- Block adjustment, Eqs. 45-62, Figs. 6, 7: pp. 19-25.
- Deghosting, Eqs. 63-65: pp. 26-28.
- Experiments, Figs. 8-13: pp. 28-35. Environment maps, Figs. 13-16: pp. 35-40.
- Discussion: pp. 39-41. Appendix A, Eqs. 66-78: pp. 47-50.
- "Derived" checks were run for this note with synthetic data; they are not results of the report.

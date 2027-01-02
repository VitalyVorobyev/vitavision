---
paper_id: szeliski2006-stitching-tutorial
title: "Image Alignment and Stitching: A Tutorial"
authors: ["R. Szeliski"]
year: 2006
url: https://people.cs.umass.edu/~elm/Teaching/Docs/Image%20Align%20Szel.pdf
created: 2027-01-02
relevant_atlas_pages: [spatially-varying-image-stitching, homography, bundle-adjustment, ransac, image-pyramid, sift, lucas-kanade, inverse-compositional-alignment, energy-minimization, camera-distortion-models, feature-matching, local-feature-detection]
---

Edition note: the cached file (89 PDF pages) is Microsoft Research technical report MSR-TR-2004-92, "Last updated, December 10, 2006"; its title page says a shorter version appeared in Paragios et al. (eds.), Handbook of Mathematical Models in Computer Vision, Springer 2005, pp. 273-292. The index entry registers this technical report. A publication of the same title in Foundations and Trends in Computer Graphics and Vision (doi 10.1561/0600000009) is a different edition and was not read or compared: its section numbers, equation numbers, pages and text can differ. All locators below are of the technical report, with printed page numbers (PDF page = printed page + 2). Contents: §1-§7 (pp. 1-69), then references; no appendix. It is a single-author survey written in the first person; statements of preference below are the author's, and results attributed to other papers are as the tutorial reports them.

# Setting

Alignment and stitching of partially overlapping images into mosaics. Alignment estimates a motion model relating pixel coordinates; stitching warps the aligned images onto a compositing surface and blends them "in a seamless manner" despite parallax, scene motion and exposure differences (abstract; §1, p. 2).

# Core idea

The pipeline the tutorial is organised by (§1, p. 2): choose a motion model (§2); estimate pairwise alignment directly from pixels (§3) or from features (§4); make all alignments globally consistent, remove residual parallax, find which images overlap (§5); choose the compositing surface and view, select pixels/seams, blend and compensate exposure (§6); open problems (§7).

# Taxonomy

| Stage | Choices treated | § |
|---|---|---|
| Motion model | translation, Euclidean, similarity, affine, projective; 3D rotation with focal length; cylindrical, spherical, polar coordinates; lens distortion | 2 |
| Alignment criterion | direct: SSD, robust, SAD, weighted SSD, bias and gain, correlation, NCC | 3.1 |
| Direct search | full search, hierarchical, Fourier (incl. phase correlation), incremental (Lucas-Kanade), parametric, patch-based, compositional, inverse compositional | 3.2-3.5 |
| Features | keypoint detectors, descriptors, indexing, RANSAC / LMS, least-squares registration | 4.1-4.3 |
| Global registration | sequential + gap closing; pairwise 2D; full bundle adjustment 2D; 3D rays; pairwise 3D rays; up vector | 4.3, 5.1 |
| Residual misalignment | distortion estimation, 3D bundle adjustment with dense stereo, plane sweep in overlaps, single-source selection, local alignment | 5.2 |
| Panorama discovery | pairwise matching and connected components | 5.3 |
| Compositing surface | flat, cylindrical, spherical, cube map and other environment-map surfaces; view selection; resampling | 6.1 |
| Pixel selection and weighting | average, median, centre weighting / feathering, p-norm, Voronoi, dynamic-programming seam, ROD vertex cover, graph-cut MRF | 6.2 |
| Blending and exposure | Laplacian pyramid, gradient domain (Poisson, GIST), block transfer functions, HDR | 6.3 |

# §2 Motion models (pp. 2-15)

## Coordinates (§2 intro, pp. 2-3)

Normalised device coordinates are used throughout: $[-1,1]$ on the longer axis, $[-a,a]$ on the shorter, $a$ the inverse aspect ratio; $x=(2\bar x-W)/S$, $y=(2\bar y-H)/S$, $S=\max(W,H)$ (Eq. 1). In a pyramid, halve $S$ at each decimation instead of recomputing it. Origin at the image centre, so the principal point is set to zero (footnote 2, p. 6).

## 2D transforms (§2.1, pp. 3-5; Table 1, p. 5)

| Model | Form $\mathbf{x}'=$ | D.o.f. | Preserves |
|---|---|---|---|
| translation | $[\mathbf{I}\,\vert\,\mathbf{t}]\tilde{\mathbf x}$ | 2 | orientation |
| rigid (Euclidean) | $[\mathbf{R}\,\vert\,\mathbf{t}]\tilde{\mathbf x}$ | 3 | lengths |
| similarity | $[s\mathbf{R}\,\vert\,\mathbf{t}]\tilde{\mathbf x}$ | 4 | angles |
| affine | $\mathbf{A}\tilde{\mathbf x}$, $\mathbf{A}$ $2\times3$ | 6 | parallelism |
| projective | $\tilde{\mathbf x}'\sim\tilde{\mathbf H}\tilde{\mathbf x}$, $3\times3$ | 8 | straight lines |

The sets are nested groups.

## 3D and rotational models (§2.2, pp. 5-10)

- $x=fX/Z$, $y=fY/Z$; field of view $\theta=2\tan^{-1}(1/f)$ (Eqs. 9, 10). 35 mm equivalent: multiply $f$ by 17.5; pixels: by $S/2$.
- $\mathbf{K}=\mathrm{diag}(f,f,1)$; the text says this simple form "provides high-quality results when stitching images from regular cameras" (p. 6).
- Two cameras: $\tilde{\mathbf x}_1\sim\mathbf{P}_1\mathbf{E}_1\mathbf{E}_0^{-1}\mathbf{P}_0^{-1}\tilde{\mathbf x}_0=\mathbf{M}_{10}\tilde{\mathbf x}_0$ (Eq. 17), needing depth. Planar scene: $\tilde{\mathbf x}_1\sim\tilde{\mathbf H}_{10}\tilde{\mathbf x}_0$ (Eq. 18), which justifies the 8-parameter model for mosaics of planar scenes. Footnote 4: with a calibrated camera and many images of one plane, 6 d.o.f. per image would suffice.
- Pure rotation (equivalently all points very far away): $\tilde{\mathbf H}_{10}=\mathbf{K}_1\mathbf{R}_{10}\mathbf{K}_0^{-1}$, $\mathbf{R}_{10}=\mathbf{R}_1\mathbf{R}_0^{-1}$, or $(x_1,y_1,f_1)^T\sim\mathbf{R}_{10}(x_0,y_0,f_0)^T$ (Eqs. 19-21). This gives 3, 4 or 5 parameters per pair for focal length known, fixed (common unknown) or variable. $\tilde{\mathbf H}_{10}$ maps image 0 to image 1.
- The rotation-plus-focal form is "intrinsically more stable" than an 8-d.o.f. homography and "the method of choice for large-scale image stitching" (p. 9; repeated §4.3, p. 42).
- Rotation parameterisations (pp. 9-10): matrix needs re-orthonormalisation; Euler angles "a bad idea"; axis-angle minimal but not unique; unit quaternions $(\mathbf v,w)=(\sin\frac\theta2\hat{\mathbf n},\cos\frac\theta2)$ preferred by the author for composition and interpolation, with incremental axis-angle for updates. Rodriguez formula $\mathbf{I}+\sin\theta[\hat{\mathbf n}]_\times+(1-\cos\theta)[\hat{\mathbf n}]_\times^2$ (Eq. 24).

## Cylindrical, spherical, polar (§2.3, pp. 11-13)

Camera canonical ($\mathbf R=\mathbf I$, $y$ vertical), ray $(x,y,f)$, output scale $s$ ($s=f$ minimises central distortion; may be changed for output resolution).

$$
\text{cylinder: } x'=s\tan^{-1}\frac xf,\;\; y'=s\frac{y}{\sqrt{x^2+f^2}};\quad \text{inverse } x=f\tan\frac{x'}s,\;\; y=f\frac{y'}s\sec\frac{x'}s \qquad (31\text{-}34)
$$
$$
\text{sphere: } x'=s\tan^{-1}\frac xf,\;\; y'=s\tan^{-1}\frac{y}{\sqrt{x^2+f^2}};\quad \text{inverse } x=f\tan\frac{x'}s,\;\; y=f\tan\frac{y'}s\sec\frac{x'}s \qquad (36\text{-}39)
$$

Polar (pole on the optic axis): $x'=s\frac xr\tan^{-1}\frac rz$, $y'=s\frac yr\tan^{-1}\frac rz$, $r=\sqrt{x^2+y^2}$ (Eqs. 40-42); also a first model of fisheye lenses.

When to use (pp. 11-13): warping first and aligning by pure translation "only works if the images are all taken with a level camera or with a known tilt angle"; cylindrical stitching is most used when the camera is level and rotates about the vertical axis (footnote 6: small tilts sometimes absorbed by vertical translation); spherical is useful for a full sphere or hemisphere; with a pan-tilt head and known angles, rays are rotated first and then projected. It is described as a good introductory class project because perspective alignment is avoided.

## Lens distortion (§2.4, pp. 14-15)

$$
x'=x(1+\kappa_1r^2+\kappa_2r^4),\quad y'=y(1+\kappa_1r^2+\kappa_2r^4) \qquad (43)
$$

Tangential terms are "usually not necessary for consumer-level stitching". Estimation: plumb line, or jointly with alignment over overlapping images (Sawhney and Kumar 1999; Stein 1997). Fisheye lenses are to first order equidistance projectors and need a different model (Xiong and Turkowski 1997). Fully general pixel-to-ray models exist.

# §3 Direct (pixel-based) alignment (pp. 15-33)

Here $I_0$ is the template and $I_1$ is sampled at $\mathbf x_i+\mathbf u$ or $\mathbf x'(\mathbf x_i;\mathbf p)$, so the motion maps template coordinates into $I_1$.

## Error metrics (§3.1, pp. 16-18)

- $E_{\rm SSD}(\mathbf u)=\sum_i e_i^2$, $e_i=I_1(\mathbf x_i+\mathbf u)-I_0(\mathbf x_i)$ (Eq. 44); sum over template pixels. Bilinear interpolation is usual, bicubic "should yield slightly better results"; colour by summing over three channels, or another space, or luminance.
- Robust: $\sum\rho(e_i)$ (Eq. 45); SAD (46), not differentiable at 0; Geman-McClure $x^2/(1+x^2/a^2)$ (47). Threshold can come from $1.4\cdot\mathrm{med}_i|e_i|$.
- Weighted: $E_{\rm WSSD}=\sum_i w_0(\mathbf x)w_1(\mathbf x_i+\mathbf u)e_i^2$ (48), weights zero outside valid areas. Large search ranges bias towards small overlap; divide by $A=\sum_iw_0w_1$ and report $\mathrm{RMS}=\sqrt{E_{\rm WSSD}/A}$ (49, 50).
- Exposure: bias and gain $I_1(\mathbf x+\mathbf u)=(1+\alpha)I_0(\mathbf x)+\beta$, $\alpha$ gain, $\beta$ bias (51, 52); per colour channel may be needed. Alternatives: band-pass filtering, rank transforms, mutual information.
- Correlation $\sum I_0I_1$ is not exposure-invariant (a bright patch can win); NCC (54) is in $[-1,1]$, undefined at zero variance, degrades for noisy low-contrast regions.

## Search (§3.2-3.3, pp. 19-23)

- Hierarchical: prefilter and subsample; full search over $2^{-l}[-S,S]^2$ at the coarsest level; predict $\hat{\mathbf u}^{(l-1)}=2\mathbf u^{(l)}$ and search e.g. $\pm1$. "Usually works almost as well" as full search and is much faster. (The doubling applies to integer pixel units, footnote 10.)
- Fourier (when the search range is a significant fraction of the image, as in stitching): cross-correlation and SSD by FFT, $O(NM\log NM)$ against $O(N^2M^2)$; plain forms assume circular shifts. Windowed correlation and a windowed SSD by FFT (Eqs. 63-67); the author says he has not seen the latter written down before. Phase correlation (68) gives an ideal spike but can be worse at low SNR. Rotation and scale by (log-)polar resampling; with translation (De Castro and Morandi 1987) only for large overlap.

## Incremental refinement (§3.4, pp. 23-28)

Gauss-Newton on SSD with row-vector gradient $\mathbf J_1=\nabla I_1(\mathbf x_i+\mathbf u)$:

$$
\mathbf A\Delta\mathbf u=\mathbf b,\quad\mathbf A=\sum_i\mathbf J_1^T\mathbf J_1,\quad\mathbf b=-\sum_ie_i\mathbf J_1^T \qquad (81\text{-}83)
$$

- Template gradient $\mathbf J_0$ may replace $\mathbf J_1$, allowing precomputation (85).
- Stop when $\|\mathbf u\|$ of the correction falls below a threshold, "say 1/10th of a pixel"; only a few iterations near the solution.
- Aperture problem: $\mathbf A$ rank deficient. Mitigation: small value on the diagonal, or add a small fraction (say 5%) of the larger eigenvalue to the smaller.
- Covariance $\Sigma_u=\sigma_n^2\mathbf A^{-1}$ (86), for larger noise a lower bound.
- Bias-gain version solves a $4\times4$ system; weighted version (89); robust version by iteratively reweighted least squares with $w(e)=\rho'(e)/e$ (90-92). Using only the 5-10% highest-gradient pixels costs little for large images (reported from Baker et al. 2003a).

## Parametric motion (§3.5, pp. 28-33)

Jacobians at $\mathbf p=0$ parameterisations for translation, Euclidean, similarity, affine in Table 2 (p. 29). Homography with $h_{22}=1$, identity at zero (97), $D$ its denominator:

$$
\mathbf J_{x'}=\frac1D\begin{bmatrix}x&y&1&0&0&0&-x'x&-x'y\\0&0&0&x&y&1&-y'x&-y'y\end{bmatrix} \qquad (98)
$$

$\mathbf A=\sum\mathbf J_{x'}^T[\nabla I_1^T\nabla I_1]\mathbf J_{x'}$, $\mathbf b=-\sum\mathbf J_{x'}^T[e_i\nabla I_1^T]$ (99, 100); cost $O(n^2N)$ for $n$ parameters.

- Patch approximation (Shum and Szeliski 2000): $\mathbf A_j=\sum_{P_j}\nabla I_1^T\nabla I_1$, $\mathbf b_j=\sum_{P_j}e_i\nabla I_1^T$; $\mathbf A\approx\sum_j\mathbf J^T(\hat{\mathbf x}_j)\mathbf A_j\mathbf J(\hat{\mathbf x}_j)$, $\mathbf b\approx-\sum_j\mathbf J^T(\hat{\mathbf x}_j)\mathbf b_j$, $\hat{\mathbf x}_j$ the patch centre (101-104). "In practice, this works quite well."
- Forward compositional (attributed to Szeliski and Shum 1997; name from Baker and Matthews 2004): warp $I_1$ by the current estimate, solve for an increment about $\mathbf p=0$ with Jacobian (108) $=$ (98) at $D=1$, $x'=x$, $y'=y$; compose the increment before the current motion.
- Inverse compositional: linearise on the template, precompute steepest-descent images and Hessian, compose the inverse increment; "the preferred approach of those surveyed" by Baker and Matthews (p. 31).

# §4 Feature-based registration (pp. 33-47)

## Keypoints and descriptors (§4.1-4.2, pp. 33-38)

- Detectors from the gradient second-moment matrix (derivative scale $\sigma_d$, integration scale $\sigma_i$): smallest eigenvalue; Harris $\det-\alpha\,\mathrm{tr}^2$ with $\alpha=0.06$; Triggs $\lambda_0-\alpha\lambda_1$, $\alpha=0.05$; Brown et al. $\det/\mathrm{tr}$ (Eqs. 110-117). Förstner (1994) uses $\sigma_d=0.7$, $\sigma_i=2$. Schmid et al. (2000) found an improved Harris with $\sigma_d=1$, $\sigma_i=2$ best (repeatability at $\epsilon=1.5$ px). Scale invariance by scale-space maxima over sub-octave pyramids.
- Video or rectified stereo: compare patches directly (detect then track). Unordered collections or large motion: detect in all images then match (pp. 36-37).
- Descriptors: Mikolajczyk and Schmid (2005) found SIFT generally best, then steerable filters, then cross-correlation. For tasks without large foreshortening, such as stitching, normalised intensity patches (MOPS) "perform reasonably well" (p. 38).
- Indexing: brute force is quadratic; best-bin-first k-d tree, locality-sensitive hashing, Haar-wavelet hashing, metric trees.

## Robust estimation (§4.2, pp. 39-40)

Residual $\mathbf r_i=\tilde{\mathbf x}'_i(\mathbf x_i;\mathbf p)-\hat{\mathbf x}'_i$ (118). RANSAC counts $\|\mathbf r_i\|\le\epsilon$, $\epsilon$ "often is around 1-3 pixels"; LMedS takes the median. $1-P=(1-p^k)^S$, $S=\log(1-P)/\log(1-p^k)$ (119, 120); for $P=0.99$: $(k,p,S)=(3,0.5,35),(6,0.6,97),(6,0.5,293)$ (Stewart 1999). Use the minimum sample size. PROSAC samples confident matches first.

## Geometric registration (§4.3, pp. 40-46)

- $E_{\rm LS}=\sum_i\|\mathbf r_i\|^2$ (121); linear for translation, similarity, affine. Weighted $\sum\sigma_i^{-2}\|\mathbf r_i\|^2$, or with information matrix $\sigma_n^{-2}\mathbf A_i$ (122, 123); robust $\sum\rho$ by IRLS (124), even after RANSAC.
- Homography: linear initialisation (126); re-weighting by $1/D$ is better with noisy data (127); Gauss-Newton on the true residual, with downhill checks as in Levenberg-Marquardt, converges to a minimum (128, 129). Compositional form: $D=1$, Jacobian (130).
- Rotational update on the target side: $\tilde{\mathbf H}\leftarrow\mathbf D\tilde{\mathbf H}_{10}$, $\mathbf D=\mathbf K_1\mathbf R(\vec\omega)\mathbf K_1^{-1}$,
$$
\begin{bmatrix}\hat x'-x\\\hat y'-y\end{bmatrix}=\begin{bmatrix}-xy/f_1&f_1+x^2/f_1&-y\\-(f_1+y^2/f_1)&xy/f_1&x\end{bmatrix}\vec\omega,\quad\mathbf R_1\leftarrow\mathbf R(\vec\omega)\mathbf R_1 \qquad (135)
$$
with $(x,y)$ the predicted target location; it depends on $f_1$, not $f_0$.
- Focal length initialisation from $\tilde{\mathbf H}_{10}=[h_{ij}]$ (136-140):
$$
f_0^2=\frac{h_{12}^2-h_{02}^2}{h_{00}^2+h_{01}^2-h_{10}^2-h_{11}^2}\quad\text{or}\quad f_0^2=-\frac{h_{02}h_{12}}{h_{00}h_{10}+h_{01}h_{11}}
$$
If neither condition holds use dot products with the third row; $f_1$ from the columns; one focal length: $f=\sqrt{f_1f_0}$; median over several estimates. The text says "the equations given in (Szeliski and Shum 1997) are erroneous; the correct equations can be found in (Shum and Szeliski 2000)" (p. 44); this refers to the SIGGRAPH 1997 paper.
- Gap closing (p. 45): match first and last image, divide the "error quaternion" by the number of images (roughly constant inter-frame rotation assumed), $f'=f(1-\theta_g/360^\circ)$; example $f=510$, gap $32^\circ$, corrected $f=468$ (9% error). Works only for a "one-dimensional" panorama turning in one direction.

## Direct versus feature-based (§4.4, pp. 46-47)

- The author "used to be firmly in the direct matching camp"; early feature methods failed in too textured or untextured regions, with uneven distribution, and with rotation or foreshortening.
- Today features are "remarkably robust"; with well distributed features and repeatable descriptors, enough correspondences for stitching "can usually be found". They match across scale, orientation and foreshortening.
- Direct methods use all pixels and weight them properly under the noise model; on blurry low-gradient images they may succeed where detectors fail, which he calls rare in consumer imaging.
- Their biggest disadvantage is a limited range of convergence; in practice more than two or three pyramid levels is hard. For sequential video frames direct usually works; for partially overlapping photo panoramas "they fail too often to be useful".
- Role left for direct: after feature alignment, refine with patch-based alignment. With a virtual feature at each patch centre the two give the same answer given correct correspondences; outliers (parallax, moving objects) must still be handled, and the denser patch correspondences are potentially more useful for local misregistration.
- Related statement in §1 (p. 2): features are more robust to scene movement, potentially faster, and can "recognize panoramas" from unordered sets.

# §5 Global registration (pp. 47-55)

## Bundle adjustment (§5.1, pp. 48-50)

Sequential addition accumulates error; simultaneous least squares over all images is "a better alternative" than gap closing. Pose is $(\mathbf R_j,f_j)$ (homography formulations possible); $\hat{\mathbf x}_{ij}$ is observed feature $i$ in image $j$, $c_{ij}$ its inverse variance (0 if unseen; $2\times2$ inverse covariance possible). $\tilde{\mathbf x}_{ij}\sim\mathbf K_j\mathbf R_j\mathbf x_i$, $\mathbf x_i\sim\mathbf R_j^{-1}\mathbf K_j^{-1}\tilde{\mathbf x}_{ij}$ (142); $\tilde{\mathbf x}_{ik}\sim\mathbf K_k\mathbf R_k\mathbf R_j^{-1}\mathbf K_j^{-1}\tilde{\mathbf x}_{ij}$ (143). Initial values from chaining pairwise alignments.

| Energy | Sum | Remarks as stated |
|---|---|---|
| $E_{\rm all-pairs-2D}$ (144): $\sum_i\sum_{jk}c_{ij}c_{ik}\|\tilde{\mathbf x}_{ik}(\hat{\mathbf x}_{ij};\mathbf R_j,f_j,\mathbf R_k,f_k)-\hat{\mathbf x}_{ik}\|^2$ | features, image pairs | image-plane error; errors-in-variables in principle, works in practice with enough features; a feature seen $m$ times counts $\binom m2$ times; derivatives cumbersome |
| $E_{\rm BA-2D}$ (145): $\sum_i\sum_jc_{ij}\|\tilde{\mathbf x}_{ij}(\mathbf x_i;\mathbf R_j,f_j)-\hat{\mathbf x}_{ij}\|^2$ | features, images | true bundle adjustment with 3D points; more variables, possibly slower; sparse techniques help |
| $E_{\rm BA-3D}$ (146): $\sum_i\sum_jc_{ij}\|\tilde{\mathbf x}_i(\hat{\mathbf x}_{ij};\mathbf R_j,f_j)-\mathbf x_i\|^2$ | features, images | ray space; no particular advantage; bias to longer focal lengths |
| $E_{\rm all-pairs-3D}$ (147): $\sum_i\sum_{jk}c_{ij}c_{ik}\|\tilde{\mathbf x}_i(\hat{\mathbf x}_{ij};\mathbf R_j,f_j)-\tilde{\mathbf x}_i(\hat{\mathbf x}_{ik};\mathbf R_k,f_k)\|^2$ | features, image pairs | rays eliminated; simplest updates; over-weights frequent features; used by Shum and Szeliski (2000) and by Brown et al. (2005) |

For (147) the author multiplies each 3D residual by $\sqrt{f_jf_k}$ to reduce the focal bias (a virtual camera of intermediate focal length), which "seems to work well in practice". Derived: without the weight the energy tends to 0 as all focal lengths grow, so the wanted solution is only a local minimum; on synthetic points with 1 px noise and true $f=468$ the unweighted form gave 500 to 600 or diverged when the images did not close a $360^\circ$ ring, the weighted form stayed within about 2%, and with a closed ring both were correct. A global rotation of all $\mathbf R_j$ is a gauge freedom; Levenberg-Marquardt is said to handle it (footnote 20).

**Up vector** (pp. 50-51): post-multiply all $\mathbf R_k$ by $\mathbf R_g$ so that the world $y$ axis projects perpendicular to every image $x$ axis, $\hat{\mathbf\imath}^T\mathbf R_k\mathbf R_g\hat{\mathbf\jmath}=0$ (149). Column $\mathbf r_{g1}$ is the smallest eigenvector of $\sum_k\mathbf r_{k0}\mathbf r_{k0}^T$, $\mathbf r_{k0}$ the first row of $\mathbf R_k$ (150); the other columns prefer the world $z$ axis close to the average camera $z$ axis (three steps on p. 51; see misprints). Assumes the camera's horizontal edge was usually kept level.

## Parallax removal (§5.2, pp. 51-53)

Causes: unmodelled radial distortion, 3D parallax, small scene motion (branches), large scene motion (people). "Each of these problems can be treated with a different approach":

| Cause or size | Approach | Stated limit |
|---|---|---|
| radial distortion | calibrate first (plumb line) or estimate from overlaps | |
| 3D parallax | full 3D bundle adjustment, then dense stereo and reprojection to one viewpoint | more expensive; stereo may be impossible with partial overlap |
| parallax with partial overlap | correct only in overlaps by Multi-Perspective Plane Sweep (Kang et al. 2004; Uyttendaele et al. 2004) | |
| very large motion (objects appear/disappear) | select pixels from one image at a time (§6.2) | |
| reasonably small motion, "on the order of a few pixels" | 2D motion estimation before blending, local alignment (Shum and Szeliski 2000; Kang et al. 2003); also covers distortion and parallax | weaker model, may fail more often or add distortions |

Local alignment (Shum and Szeliski 2000): after (147), $\bar{\mathbf x}_i\sim\sum_jc_{ij}\tilde{\mathbf x}_i(\hat{\mathbf x}_{ij};\mathbf R_j,f_j)$, reproject to $\bar{\mathbf x}_{ij}$, $\mathbf u_{ij}=\bar{\mathbf x}_{ij}-\mathbf x_{ij}$ (151, 152); inverse warp with $-\mathbf u_{ij}$ placed at $\bar{\mathbf x}_{ij}$, bilinear kernels; features at patch centres, patch size controlling smoothness. Kang et al. (2003) instead use dense flow to a central reference image with photo-consistency checks; needing a reference makes it less applicable to general mosaics.

## Recognizing panoramas (§5.3, pp. 53-55)

Ordered sequences with known first and last image: bundle adjustment with topology inference (Sawhney and Kumar 1999). Unordered (Brown and Lowe 2003): SIFT for all images in an index, best match per feature per image pair, RANSAC with a pair of matches hypothesising a similarity model, connected components of the overlap graph. Hardest part in practice: deciding which pairs really overlap; repeated structures (windows) give false matches; a direct pixel comparison helps but can fail with moving objects. "No magic bullet."

# §6 Compositing (pp. 56-68)

## Surface, view, resampling (§6.1, pp. 56-58)

| Surface | Stated use |
|---|---|
| flat (one reference image's plane) | few images; straight lines stay straight; "severely distorted once the field of view exceeds 90° or so" |
| cylindrical, spherical | "the usual choice" for larger panoramas |
| cube map and other environment-map surfaces, cartographic projections | full viewing sphere |

The choice depends on the application: local undistorted appearance (straight lines) against uniform sampling; automatic choice and smooth transitions are left as future research.

View: flat composite, the geometrically most central image (e.g. whose $z$ axis is closest to the average); partial sphere, the same; full $360^\circ$, the middle or first image of the sequence; user control "is often highly desirable".

Mapping: flat and distortion-free gives the homography (19); other surfaces map every output pixel to a ray and back into each image (lookup tables, or a coarse grid with interpolation); texture-mapped polyhedra need a little overdraw. Downsampling needs prefiltering (MIP map, elliptical weighted average; cubic interpolation with adaptive prefilter for best quality).

## Selection and weighting (§6.2, pp. 58-63)

Perfectly registered and equally exposed images make this easy; real ones give seams (exposure), blur (misregistration) and ghosts (moving objects). Figure 21 (p. 59) shows the methods on one image set (visual only).

| Method | Definition | Stated behaviour |
|---|---|---|
| average | $C=\sum_kw_k\tilde I_k/\sum_kw_k$ with $w_k=1$ on valid pixels (153) | "usually does not work very well" |
| median | per pixel | often removes rapidly moving objects, if they are the only problem |
| feathering | $w_k$ = Euclidean distance to nearest invalid pixel (154) | reasonable over exposure differences; blur and ghosting remain; not the same as the "over" operator |
| p-norm | $w_k^p$, large $p$ | reasonable tradeoff between exposure differences and blur (Figure uses $p=10$) |
| Voronoi | $p\to\infty$: $l=\arg\max_kw_k$ (155, 156) | artistic guidance and high-overlap manifold mosaics; very hard seams when exposures vary |
| minimum likelihood, centre weighting | selection criteria | can keep multiple copies of a moving object |

Seams:

- Voronoi seams "totally ignore the local image structure"; seams should lie where images agree.
- Pair of images: dynamic program from one short edge of the overlap to the other (Milgram; Davis 1998; Efros and Freeman 2001). It "does not readily generalize" to many images.
- Xiong and Turkowski (1998): Voronoi seams then Laplacian blending, sequentially; some artefacts.
- Uyttendaele et al. (2001): regions of difference (RODs) between overlapping pairs as graph vertices, edges where RODs overlap in the composite; remove a weighted vertex cover (weights: summed feather weights, so regions near image edges go first), then feather.
- Agarwala et al. (2004): minimise $\mathcal C_D+\mathcal C_S$ over the labelling $l(\mathbf x)$, $\mathcal C_D=\sum_{\mathbf x}D_{l(\mathbf x)}(\mathbf x)$, $\mathcal C_S=\sum_{(\mathbf x,\mathbf y)\in\mathcal N}S_{l(\mathbf x),l(\mathbf y)}(\mathbf x,\mathbf y)$ (157, 158), $\mathcal N$ the 4-neighbour pairs (ordered or unordered not stated). Colour seam cost (used by Kwatra et al. 2003 and Agarwala et al. 2004):
$$
S=\|\tilde I_{l(\mathbf x)}(\mathbf x)-\tilde I_{l(\mathbf y)}(\mathbf x)\|+\|\tilde I_{l(\mathbf x)}(\mathbf y)-\tilde I_{l(\mathbf y)}(\mathbf y)\| \qquad (159)
$$
Unit weight between data and seam terms as written. Gradient and edge terms are possible. The energy is an MRF energy; minimisation can be NP-hard; approximations are simulated annealing, graph cuts, loopy belief propagation; Kwatra and Agarwala cycle through $\alpha$-expansions, each a max-flow (Boykov et al. 2001). For Figure 21g: large data penalty on invalid pixels, 0 on valid.
- Comparison (p. 63): graph cuts and vertex cover "often produce similar looking results", graph cuts "significantly slower since it optimizes over all pixels", vertex cover "more sensitive to the thresholds used to determine regions of difference".
- Soille (2006): watershed seams along strong consistent edges.

## Blending (§6.3, pp. 64-66)

Feathering can do it, but balancing low-frequency exposure smoothing against sharpness is difficult with one transition width (a high exponent helps).

- **Laplacian pyramid** (Burt and Adelson 1983): transition width depends on frequency. Band-pass pyramid per warped image (kernel $\frac1{16}(1,4,6,4,1)$, subsample by 2; invalid and edge pixels filled from neighbours); Gaussian pyramid of each mask as per-level weights; sum the levels.
- **Gradient domain**: Pérez et al. (2003) copy gradients and solve a Poisson equation with Dirichlet conditions at the boundary, equivalent to adding a membrane interpolant of the boundary mismatch; Peleg (1981) earlier added a smooth function. Agarwala et al. (2004), multi-source: $\min_C\|\nabla C-\nabla\tilde I_{l(\mathbf x)}\|^2$ (160) with forward differences $C(\mathbf x+\hat{\mathbf\imath})-C(\mathbf x)=\tilde I_{l(\mathbf x)}(\mathbf x+\hat{\mathbf\imath})-\tilde I_{l(\mathbf x)}(\mathbf x)$ and the same in $y$ (161, 162), Neumann boundary, at seams the average of the two sources' gradients (footnote 22). Defined up to an additive constant: the user fixes one pixel; the author suggests a weak bias to the original colours may be better. Solvers: multigrid (Fattal et al.), hierarchical basis preconditioned conjugate gradient. "Work very well in practice", but large gradients near seams can create double edges.
- **GIST** (Levin et al. 2004b): variants including feathered gradients and L1 reconstruction; preferred GIST1-$\ell_1$, L1 on a feathered cost on the gradients, solved by an iterative median multigrid; in their visual comparisons similar to optimal seam on gradients and "significantly improving on pyramid blending and feathering".

## Exposure compensation (§6.3, pp. 66-68)

- Pyramid and gradient blending handle moderate exposure differences; large ones may need other approaches.
- Uyttendaele et al. (2001): block-wise quadratic transfer function from each image to an initial feathered composite, averaged with neighbours, splined to per pixel, re-composite, repeat (typically 3 times); better than feathering alone and handles local variation such as vignetting.
- HDR radiance map, "a more principled approach": $I_k(\mathbf x)=f(c_kR(\mathbf x);\mathbf p)$ (163); response models of Mann and Picard, Debevec and Malik, Mitsunaga and Nayar (polynomial of order $N\le10$ for the inverse); then tone mapping. Most methods assume a fixed camera. Kang et al. (2003) add local motion estimation; panning with exposure change and scene motion remains hard (Eden et al. 2006).

# §7 Extensions and open issues (pp. 68-69)

- Super-resolution needs aliasing in the imager and very accurate motion; more than $2\times$ is difficult in practice.
- Video stitching: independent motion, zoom; median or layers for moving objects.
- Moving cameras: thin centre strips (VideoBrush), adaptive manifolds, concentric mosaics.
- Open: reliability of automated stitching (spurious and repeated matches against tolerance to moving people); parallax "has also not been adequately solved". Small parallax can often be disguised by local warping and seam selection; high overlap: concentric mosaics, panoramas with parallax, seam selection with user guidance; hardest is limited overlap with large parallax, since depth is only available in overlaps.

# Assumptions

1. Motion is one of the parametric models: a plane or pure rotation for the homography (hard; violations are the subject of §5.2).
2. Square pixels, no skew, centred principal point in the rotational form (§2.2).
3. Direct methods: brightness constancy up to bias and gain, and an initial estimate within the convergence range (§3.1, §4.4).
4. Gap closing: one-directional sweep with roughly equal steps (§4.3).
5. Up vector: camera usually held with a level horizontal edge (§5.1).
6. Laplacian and gradient-domain blending: moderate exposure differences (§6.3).

# Failure regime

- Repeated texture gives false pairwise matches (§5.3, Fig. 19); pixel validation fails with moving objects (Fig. 20).
- Aperture problem and textureless areas make $\mathbf A$ ill-conditioned (§3.4).
- Large parallax with limited overlap (§7).
- Flat surface beyond about $90^\circ$ (§6.1).

# Numerical sensitivity

- Normalised device coordinates (§2); they also mean that pixel thresholds quoted in the text (1-3 px, 0.1 px) need conversion (derived).
- Homography linear solution weights points unequally; reweight or iterate with downhill checks (§4.3).
- Rotation-plus-focal estimation more stable than homography (§2.2).
- 3D-ray residuals favour long focal lengths (§5.1).

# Applicability

- Use when: a source for the structure of the stitching field up to 2006 and for its statements on choosing between methods.
- Don't use when: describing spatially varying warps (beyond the local alignment of §5.2 and the Multi-Perspective Plane Sweep, the report treats none), learned methods, or work after 2006; running times and quantitative comparisons (the report gives none of its own).
- Compared against: the choices in the tables above.

# Statements on when to use what (index for the survey page)

| Statement | § / p. |
|---|---|
| rotation + focal length is the method of choice for large-scale stitching | 2.2 / 9 |
| cylindrical/translation only with level camera or known tilt | 2.3 / 11-12 |
| spherical for full sphere or hemisphere | 2.3 / 12 |
| Fourier alignment when the search range is a large fraction of the image | 3.3 / 20 |
| direct for sequential video; features for partially overlapping photo panoramas; direct patch refinement after features | 4.4 / 46-47 |
| features recognise panoramas in unordered sets | 1 / 2 |
| gap closing only for one-dimensional panoramas; global least squares is better | 4.3 / 45, 5.1 / 48 |
| parallax treatment by cause and magnitude | 5.2 / 51-52 |
| flat surface for few images and under about 90°; cylinder or sphere beyond | 6.1 / 56 |
| median for fast movers; seams where images agree; DP only for pairs | 6.2 / 58-61 |
| graph cuts against vertex cover | 6.2 / 63 |
| pyramid or gradient blending for moderate exposure differences, else transfer functions or HDR | 6.3 / 66 |

# Stated relations

The tutorial's statements between methods that have or are planned to have Atlas pages. They are the survey author's statements, not those of the methods' own papers.

| target (paper-id or slug) | claim (§) | proposed type | confidence | notes |
|---|---|---|---|---|
| burt1983-multiresolution-spline vs perez2003-poisson-image-editing | gradient domain blending is "an alternative approach to multi-band image blending" (§6.3) | compared_with (multiband-blending, poisson-image-editing) | medium | confirm against those notes |
| boykov2001-fast-energy-minimization → kwatra2003-graphcut-textures | Kwatra et al. and Agarwala et al. use graph cuts, cycling $\alpha$-expansions (Boykov et al. 2001) (§6.2) | feeds_into | low | confirm in the Kwatra note; second-hand here |
| shum1997-panoramic-mosaics → Brown et al. 2005 (MOPS) | pairwise 3D-ray energy "used both by Shum and Szeliski (2000) and in our current work (Brown et al. 2005)" (§5.1) | none from this source for brown2007-panoramic-stitching | low | the tutorial does not cite the 2007 paper; it cites Shum and Szeliski (2000), not the 1997 report, for this energy. The registered 1997 report is cited in §5.1 for the image-plane pairwise energy (144) and for homography formulations |
| sift → Brown and Lowe 2003 | panorama recognition extracts SIFT features, then RANSAC (§5.3) | feeds_into (to brown-lowe page) | medium | 2003 conference paper; confirm in the 2007 note |
| lucas-kanade → shum-szeliski page | patch-based approximation of parametric Lucas-Kanade (§3.5) | feeds_into | medium | also in the 1997 note |

No relation to spatially varying stitching pages (gao, lin-sva, apap, half-projective, parallax-tolerant, aanap, udis++): all are later or not discussed.

# Connections

- Builds on: the motion-estimation line of Lucas and Kanade (1981) and Bergen et al. (1992); Baker and Matthews (2004) for the incremental variants; Shum and Szeliski (2000) for global and local alignment; Brown and Lowe (2003) for recognition; Burt and Adelson (1983), Pérez et al. (2003), Agarwala et al. (2004), Uyttendaele et al. (2001), Levin et al. (2004b) for compositing.
- Enables: not applicable.
- Refutes / supersedes: notes the focal-length equations of Szeliski and Shum (1997, SIGGRAPH) as erroneous (p. 44).

# Suspected misprints and internal inconsistencies

1. §2.4, p. 14: points are said to be displaced "away (barrel distortion) or towards (pincushion distortion)" the centre; the usual meaning is the reverse.
2. Eq. 114, p. 34: the discriminant is $(a_{00}-a_{11})^2+a_{01}a_{10}$; the eigenvalues of a symmetric $2\times2$ matrix need $4a_{01}a_{10}$.
3. Eq. 134, p. 43: the fourth entry of the left tuple, $h_{00}$, should be $h_{10}$.
4. Up-vector step 2, p. 51: $\mathbf r_{g0}=\mathcal N((\sum_k\mathbf r_{k2})\times\mathbf r_{g1})$ makes $\mathbf r_{g2}=\mathbf r_{g0}\times\mathbf r_{g1}$ point opposite to the average camera $z$ axis, for either sign of $\mathbf r_{g1}$ (derived: $(\mathbf k\times\mathbf r)\times\mathbf r=-(\mathbf k-(\mathbf k\cdot\mathbf r)\mathbf r)$). The operands should be swapped. The sign of the eigenvector $\mathbf r_{g1}$ (upright or upside down) is also left open; derived: take the sign for which $\mathbf r_{g1}\cdot\sum_k\mathbf r_{k1}>0$ ($\mathbf r_{k1}$ the second row of $\mathbf R_k$). If all images share one $x$ axis (a single image or a pure tilt) the scatter matrix has rank 1 and $\mathbf r_{g1}$ is not determined.
5. "Prepended" is used for two matrix orders: in §3.5 (Eqs. 105-107) the increment acts on template coordinates ($\mathbf H\,\Delta\mathbf H$); in Eq. 132 it acts on target coordinates ($\mathbf D\,\mathbf H$). Each is consistent with the Jacobian of its own section (derived).
6. Figure 21 (p. 59) has panels (a)-(h): (g) graph-cut seams with Poisson blending, (h) pyramid blending. p. 64 cites "Figure 21i" for pyramid blending and p. 65 cites Figure 21h for gradient-domain blending.
7. Eq. 59, p. 20: the shift theorem for $I_1(\mathbf x+\mathbf u)$ normally has $e^{+2\pi j\,\mathbf u\cdot\mathbf f}$ under the usual forward transform. Related: $\mathcal I_0\mathcal I_1^*$ in Eqs. 60, 62, 66 and 68 is the transform of the correlation at $-\mathbf u$; with a standard FFT the peak appears at $-\mathbf u$, and $\mathcal I_0^*\mathcal I_1$ gives it at $\mathbf u$ (checked numerically, also for the windowed SSD).
8. Eqs. 121 and 141: the summation sign is missing on the right-hand form.
9. §2.2, p. 6: "17.5 (the half-width of a 35mm photo negative frame)"; a $36\times24$ mm frame has half-width 18 mm.
10. Eq. 75, p. 23: the right-hand side should be $\tilde I_0$.
11. p. 65: "only defined up to an additive constraint" should read constant.

# Not stated

- Any experiment of its own with numbers: no data set, image size, RMSE, PSNR, running time or hardware (the only numeric example is gap closing).
- Weights between seam and data terms beyond those quoted; thresholds for regions of difference.
- Number of pyramid levels for Laplacian blending.
- How masks are made (hard label maps against valid-pixel masks) when pyramid blending follows seam selection.
- Spatially varying warps with several homographies, seam-driven alignment, learned methods.

# Atlas update plan

## NEW: image-stitching
Type: concept (survey; this report is the main source, with at least three surveyed method papers that have notes)
- Definition: align, then composite; direct against feature-based (§1, §4.4).
- Mathematical description: 2D hierarchy table (Table 1); rotational homography (19); cylindrical and spherical maps (31-39); global objectives (144-147); seam energy (157-159); gradient-domain objective (160).
- Decision table near the top: from "Statements on when to use what".
- Global alignment: sequential and gap closing, bundle adjustment variants, up vector (with the corrected order), recognition.
- Spatially varying warps: this report gives only local alignment (§5.2); take the rest from the method notes.
- Compositing: surfaces, seams, blending, exposure.
- Numerical concerns: normalised coordinates, focal bias of ray residuals, aperture problem, repeated structure.
- Caveat: cite the technical report MSR-TR-2004-92; locators here are its own, not those of the Foundations and Trends edition.

## UPDATE: spatially-varying-image-stitching
Section: context / references
- Classical baseline: global motion plus local alignment and seam selection; parallax stated as not adequately solved as of 2006 (§7).

## UPDATE: homography
Section: applications
- Rotational form and focal length from a homography (Eqs. 136-140).

# Provenance

Technical report MSR-TR-2004-92 (10 December 2006), printed pages; equations and tables checked against page renders.

- §1 pp. 1-2; §2 pp. 2-15 (Eqs. 1-43, Table 1).
- §3 pp. 15-33 (Eqs. 44-109, Table 2).
- §4 pp. 33-47 (Eqs. 110-140).
- §5 pp. 47-55 (Eqs. 141-152).
- §6 pp. 56-68 (Eqs. 153-163, Figs. 21-25).
- §7 pp. 68-69.

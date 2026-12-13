---
paper_id: heikkila2000-circular
title: "Geometric camera calibration using circular control points"
authors: ["J. Heikkilä"]
year: 2000
url: https://bibbase.org/service/mendeley/bddcf02d-403b-3b06-9def-6d15cc293e20/file/091e8721-0bb5-eed1-4dcc-c081b46bcaf3/00879788.pdf.pdf
created: 2026-12-13
relevant_atlas_pages: [camera-distortion-models, pinhole-camera-model, tsai-versatile-calibration, zhang-planar-calibration, bundle-adjustment, homography]
---

# Setting

IEEE TPAMI 22(10), pp. 1066–1077 (12-page published article). Geometric calibration of a CCD camera for precise 3D vision: given known 3D coordinates of control points (circular landmarks of known radius $r$, or radius 0 for point-like marks), the observed image coordinates of the ellipse centres, and known pixel/physical conversion factors $D_u, D_v$, estimate eight intrinsic parameters $\boldsymbol\theta_{int}=[s,f,u_0,v_0,k_1,k_2,p_1,p_2]^T$ and six extrinsic parameters per frame $\boldsymbol\theta_{ext}=[t_x,t_y,t_z,\omega,\varphi,\kappa]^T$ (§4, p. 1069–1070). Target accuracy: "an accuracy of 1/50 of the pixel size" (§1; Abstract). Multiframe calibration shares intrinsics across frames (§4). Planar or non-planar control points are both handled (§4, Step 1).

# Core idea

The paper states two main improvements: a camera model that maps in both directions (forward: 3D to distorted image; backward: distorted image to lines of sight or a known 3D plane) and elimination of the bias caused by treating the centre of a projected circle's ellipse as the projection of the circle centre (§1, §3).

Pinhole model (Eq. 1): $[u,v,1]^T \propto [\lambda u,\lambda v,\lambda]^T=\mathbf F[X,Y,Z,1]^T=\mathbf P\mathbf M[X,Y,Z,1]^T$ with $\mathbf P=\begin{bmatrix}sf&0&u_0&0\\0&f&v_0&0\\0&0&1&0\end{bmatrix}$ (Eq. 2) and $\mathbf M=\begin{bmatrix}\mathbf R&\mathbf t\\0&1\end{bmatrix}$ (Eq. 3); $s$ is the aspect ratio. Euler angles extracted by Eq. 4 ($\varphi=\sin^{-1}r_{31}$, etc.; singular at $r_{31}=\pm1$).

Distortion: radial plus decentering, written as a correction from distorted $\mathbf a_d$ to corrected $\mathbf a_c$: $\mathbf a_c=\mathbf a_d+\mathcal F_D(\mathbf a_d,\boldsymbol\delta)$ (Eq. 5, 6), with $\bar u_d=u_d-u_0$, $\bar v_d=v_d-v_0$, $r_d=\sqrt{\bar u_d^2+\bar v_d^2}$. The paper's Eq. 6 (all signs positive; read on p. 1068) is $\mathcal F_D=\begin{bmatrix}\bar u_d(k_1r_d^2+k_2r_d^4+k_3r_d^6+\dots)+(2p_1\bar u_d\bar v_d+p_2(r_d^2+2\bar u_d^2))(1+p_3r_d^2+\dots)\\ \bar v_d(k_1r_d^2+k_2r_d^4+k_3r_d^6+\dots)+(p_1(r_d^2+2\bar v_d^2)+2p_2\bar u_d\bar v_d)(1+p_3r_d^2+\dots)\end{bmatrix}$, $\boldsymbol\delta=[k_1,k_2,\dots,p_1,p_2,\dots]^T$.

Inverse distortion (nonrecursive): since no analytic inverse exists, take a first-order Taylor expansion of $\mathcal F_D$ about $\mathbf a_c$ (Eq. 9, 10), giving $\mathbf a_d=\mathbf a_c-(\mathbf I+\mathbf D(\mathbf a_c))^{-1}\mathcal F_D(\mathbf a_c,\boldsymbol\delta)$ (Eq. 11), and since the elements of $\mathbf D$ are small, $\mathbf a_d\approx\mathbf a_c-\frac{1}{d_{11}+d_{22}+1}\mathcal F_D(\mathbf a_c,\boldsymbol\delta)\equiv\mathbf a_c-\mathcal F_D^*(\mathbf a_c,\boldsymbol\delta)$ (Eq. 12). For two radial and two decentering coefficients the factor is $1/(4k_1r_c^2+6k_2r_c^4+8p_1\bar v_c+8p_2\bar u_c+1)$ (Eq. 13). This forward model lets least squares run on observed (distorted) coordinates.

Circle projection: a circle of radius $r$ at the origin of plane frame $H$ has conic matrix $\mathbf Q=\mathrm{diag}(-1/r^2,-1/r^2,1)$ (p. 1069; the .txt drops the minus signs). The plane-to-image map is $\mathbf F\mathbf H$ with $\mathbf H=\begin{bmatrix}\mathbf h_1&\mathbf h_2&\mathbf h_0\\0&0&1\end{bmatrix}$ (Eq. 14); the image conic is $\mathbf S=((\mathbf F\mathbf H)^{-1})^T\mathbf Q(\mathbf F\mathbf H)^{-1}$ (Eq. 17, 18). The ellipse centre (Eq. 19) is $\lambda[\mathbf e_c;1]=\mathbf S^{-1}[0,0,1]^T$, which combines to $\lambda[\mathbf e_c;1]=\mathbf F\mathbf G\mathbf f_3$ (Eq. 20), $\mathbf G=\mathbf H\mathbf Q^{-1}\mathbf H^T$, $\mathbf f_3$ the last row of $\mathbf F$ (as printed). Then $\mathbf e_d=\mathbf e_c-\mathcal F_D^*(\mathbf e_c,\boldsymbol\delta)$ (Eq. 21).

Three-step procedure (§4):
1. Initialisation: set nominal focal length, aspect ratio and image centre, build $\mathbf P$; estimate $\hat{\mathbf F}$ linearly; $\hat{\mathbf F}=\mathbf P\hat{\mathbf M}=[\mathbf P_{13}\hat{\mathbf R}\ \ \mathbf P_{13}\hat{\mathbf t}]$ (Eq. 23); $\hat{\mathbf R}=\mathbf P_{13}^{-1}\hat{\mathbf F}_{13}$, $\hat{\mathbf t}=\mathbf P_{13}^{-1}\hat{\mathbf F}_4$ (Eq. 24, 25); orthogonalise by SVD $\hat{\mathbf R}=\mathbf U\Sigma\mathbf V^T$, $\hat{\mathbf R}'=\mathbf U\Sigma'\mathbf V^T$ with $\Sigma'=\mathrm{diag}(1,1,|\mathbf U\mathbf V^T|)$ (Eq. 26, 27). For coplanar points only two columns of $\hat{\mathbf R}'$ are estimated, the third from orthogonality. Initial vector $\hat{\boldsymbol\theta}_0=[1,f_0,N_u/2,N_v/2,0,0,0,0,\boldsymbol\theta_{ext}^T(1),\dots]^T$ (Eq. 28), $f_0$ nominal focal length, $N_u,N_v$ image dimensions.
2. Iterative search: minimise $J(\boldsymbol\theta)=\mathbf y^T(\boldsymbol\theta)\mathbf C_e^{-1}\mathbf y(\boldsymbol\theta)$ (Eq. 29), $\mathbf y$ stacking $\mathbf e_o(n,k)-\mathbf e_d(n,k)$ over $N$ points and $K$ frames; $\mathbf C_e$ block-diagonal (Eq. 30), per-block covariance of ellipse centre, estimable from $W$ repeated images by the sample covariance (Eq. 31); $\hat{\boldsymbol\theta}=\arg\min J$ (Eq. 32); Levenberg–Marquardt is named as a suitable optimiser.
3. Backward model: sample a grid of about 1,000 to 2,000 points (for example 40 by 40) extending approximately 5-10 percent outside the effective image region; stack the linear system $[\mathbf a_c(i)-\mathbf a_d(i)]=[\mathbf B(i)]\boldsymbol\delta$ (Eq. 33, $\mathbf B(i)$ as printed) and re-solve for backward-model distortion parameters by pseudoinverse $\hat{\boldsymbol\delta}'=[\mathbf B]^+[\mathbf a_c-\mathbf a_d]$ (Eq. 34). Other intrinsics are shared between forward and backward models.

# Claimed contributions

The paper has no enumerated list; the Abstract states what it introduces.

- C1: Abstract: "bias correction for circular control" points and "a nonrecursive method for reversing the distortion model" (Abstract; also §1 "the elimination of the bias in the coordinates of the circular control points")
- C2: A camera model "which allows accurate mapping in both directions" (§1; §2, Eq. 12-13; §4 Step 3).
- C3: Accuracy analysis and error-source discussion: Abstract: "The accuracy analysis is presented" and the error sources discussed (Abstract; §5, §6).
- C4: Conclusions: accuracy of 1/50 pixel "is achievable with this technique if error sources, such as line jitter and chromatic aberration, are eliminated" (quote spans two lines in the cache; text confirmed on the PDF) (§7).

# Assumptions

1. Hard: 3D control-point coordinates, radius $r$ and $D_u,D_v$ known in advance (§4); target relative accuracy "should be better that the accuracy aspired to in the image space", example 2 µm for 100 mm target at 1/50 pixel (§6, Calibration target).
2. Hard: principal point coincides with the centre of distortion in the model (§6, Insufficient projection model, citing Willson and Shafer).
3. Hard: pinhole (single projection centre) geometry; the paper notes real optics deviate, especially for large apertures and short distances (§6).
4. Soft: initialisation uses nominal focal length, aspect ratio 1 and image centre, ignoring distortion (Eq. 28); the paper says it is "more reliable" (§4 Step 1) than decomposing a noisy linear $\mathbf F$ (§4 Step 1).
5. Soft: $\mathbf C_e^{-1}$ may be omitted when noise is i.i.d. or $\mathbf C_e$ unknown; the paper says i.i.d. is generally not fulfilled because variance depends on ellipse size and inclined ellipses have nonzero covariance (§4 Step 2).
6. The inverse-distortion Taylor step assumes elements of $\mathbf D(\mathbf a_c)$ are small, $\ll1$ (§2, after Eq. 11).
7. Only radial and decentering distortion; linear (axis non-orthogonality) distortion is neglected, since it is "less than 0.01 pixels" for near-rectangular CCDs (§2).

# Failure regime

- Real image residual 0.048 pixels (horizontal) and 0.038 pixels (vertical) versus about 0.01 for synthetic (§5.1).
- Illumination: switching fluorescent to halogen light shifted detected points by up to roughly 0.6 pixel, growing with distance from image centre, attributed in the paper to chromatic aberration; a horizontal shift tied to line jitter from PLL level sensitivity (§6, Fig. 4; values read off Fig. 4c axes).
- Euler angle extraction (Eq. 4) singular at $r_{31}=\pm1$; paper allows choosing $\kappa=0$ and $\omega=\mathrm{atan2}(r_{12},r_{22})$, or vice versa, citing Melen (§2).
- Inverse model is an approximation: Eq. 33 "does not hold exactly" so $\boldsymbol\delta'$ is refit (§4 Step 3).
- Wide-angle optics: components not compensated by the model (§6).
- Ellipse detector not completely unbiased; remaining error judged of no practical significance (§5.1).

# Numerical sensitivity

- Linear initialisation: "Even small inaccuracy in F can cause significant errors especially in the intrinsic parameters. As a consequence, optimization may fail." (§4 Step 1)
- Parameters $s$ and $f$ are linearly coupled to $D_u,D_v$, so exact conversion factors are unnecessary (§2).
- Distortion parameters are strongly coupled and cannot be reliably estimated without the other camera parameters (§2).
- Iterations: methods A and B 11 on average; method C (weighted) about 20 (§5.1).
- Inverse model error below 0.005 pixels for almost all $k_1$ in the tested range (Fig. 3a; §5.2); decentering error "insignificantly small" for all three methods (§5.2).
- For $k_2$ (Fig. 3b) the three-iteration recursion (method 3) outperforms method 1, though both errors remain small; method 2 is the least accurate (§5.2).
- $\mathbf C_e$ estimated from 200 images underestimated, making the theoretical covariance (Eq. 35) smaller than the true one (§5.1).

# Applicability

- Use when: precise metrology with circular or point landmarks; need both forward and backward models.
- Don't use when: error sources of §6 are uncontrolled (the paper says suppression of them is a prerequisite, Abstract); the weighted variant (method C) needs many repeated images to estimate $\mathbf C_e$ (§4); without them $\mathbf C_e^{-1}$ can be omitted (method B), which keeps the bias correction (§4 Step 2, §5.1).
- Compared against: method A (no circle geometry), method B (circle geometry, equal weights), method C (circle geometry, $\mathbf C_e^{-1}$ weights) (§5.1); inverse distortion methods 1 (proposed), 2 (Eq. 7 with separate parameters), 3 (recursion Eq. 8, three iterations) (§5.2).

# Stated relations

| target | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| tsai1987-versatile / slug tsai-versatile-calibration | "only radial distortion" and "the solution is not optimal" (§2, on Tsai and Lenz–Tsai decomposition); "are fast but quite inaccurate" (§1, said of the 'other techniques also based on the linear transformation', refs [3]-[6]; Tsai [2] is only placed in the same speed-oriented 'simplifying or linearizing' category) | none (Rule B / note) | low | Criticism of linear/decoupled approach; no stated supersession of Tsai on a shared problem class; do not mark Tsai historical on this evidence. |
| weng1992-camera | "suggested an iterative scheme where the parameters of the" (§2; fixes distortion and projection parameters in turn) | none | low | Positioning only descriptive. |
| bundle adjustment (Brown 1974, ref [1], not in index) | "are computationally greedy full-scale" (§1); full-scale optimisation named as the photogrammetric approach (§2) | none | low | Paper's calibration is itself an iterative full optimisation (Step 2). |
| heikkila1997-four-step | The paper does not cite a 1997 Heikkilä work (reference list [1]-[18] checked). Its own positioning: "The main improvements in the new calibration" procedure are "camera model, which allows accurate mapping in both" directions and "the elimination of the bias in the coordinates" of circular control points (§1) | none (no stated relation) | n/a | Sibling note should be compared by the orchestrator; this paper makes no explicit statement about it. |
| zhang2000-flexible | not mentioned | none | n/a | Not cited. |

# Connections

- Builds on: [tsai1987-versatile, weng1992-camera] (cited as prior calibration work, §2). Also Melen 1994, Brown 1974, Faugeras–Toscani 1987, Kanatani 1993/1994 (not registered; named in prose only).
- Enables: ? (no claims in the paper about downstream work)
- Refutes / supersedes: none stated.

# Atlas update plan

No NEW page: circular-control-point bias correction rests on this single source in the cache and the page criteria (concept ≥3 sources; algorithm with distinct substantive method) would need a fuller read of sibling notes. Reconsider with heikkila1997-four-step in hand ("heikkila-circular-calibration" as an algorithm page is possible if the orchestrator judges the circle-centre bias correction plus two-way model distinct; type algorithm, primary source this paper).

## UPDATE: camera-distortion-models
Section: Mathematical description / inverse model
- Add the nonrecursive inverse: Eq. 11-13 (first-order Taylor, factor $1/(d_{11}+d_{22}+1)$), with the explicit denominator $4k_1r^2+6k_2r^4+8p_1\bar v+8p_2\bar u+1$ for two radial and two decentering terms; refit for the backward direction via Eq. 33-34.
- Paper's own comparison: error below 0.005 pixel for almost all $k_1$ vs recursion (3 iterations) and Eq. 7 model (Fig. 3).

## UPDATE: pinhole-camera-model
Section: references / parameterisation (optional)
- Eight-intrinsic parameterisation $[s,f,u_0,v_0,k_1,k_2,p_1,p_2]$ with $s$ aspect ratio (Eq. 2).

# Provenance

- Abstract, §1 (p. 1066): goals, 1/50 pixel, claims, critique of linear methods.
- §2 (pp. 1066–1069): Eq. 1-4 (p. 1067), Eq. 5-12 (p. 1068), Eq. 13-14 (p. 1069).
- §3 (p. 1069): Eq. 15-21; $\mathbf Q$ with $-1/r^2$ read on the PDF image (the .txt omits the minus).
- §4 (pp. 1069–1071): Eq. 22-34, grid size and 5-10 percent margin (p. 1071).
- §5 (pp. 1071–1074): Tables 1 and 2 (below), Eq. 35, Fig. 3.
- §6 (pp. 1074–1076): Fig. 4, error sources. §7 (p. 1076): conclusions.

Experimental setup (§5.1, p. 1072): 200 synthetic images (ray traced, Gaussian noise $\sigma=2$, 3x3 Gaussian blur $\sigma=1$ pixel) and one real image (Sony SSC-M370CE, 6.3 mm x 4.7 mm sensor, 8.5 mm Cosmicar lens, 768 x 576 pixels, 256 gray levels; two perpendicular planes with 256 circular points each). Synthetic images are made from parameters calibrated from the real image.

Table 1 (p. 1072), estimated bias of the intrinsics. Each cell prints three rows; the first is the estimate and the next two are the confidence limits (as the header states, 'estimated bias / conf. min. (99%) / conf. max. (99%)'; e.g. $s_u$ method A prints -0.00030584 / -0.00030696 / -0.00030473, the first lying between the other two). The header says 99% confidence, while the text on p. 1073 says "95 percent confidence level" (inconsistency in the paper). True values and estimated bias (methods A / B / C):

| param | true | A | B | C |
|---|---|---|---|---|
| $s_u$ | 1.00377723 | -0.00030584 | 0.00003237 | 0.00003740 |
| $f$ [mm] | 8.345900 | 0.005178 | -0.000064 | -0.000168 |
| $u_0$ [px] | 367.3353 | -0.0096 | 0.0090 | 0.0221 |
| $v_0$ [px] | 305.9960 | 0.4879 | -0.0175 | -0.0343 |
| $k_1$ (·10^-3) [mm^-2] | 3.29545 | -0.06682 | -0.00953 | -0.01034 |
| $k_2$ (·10^-5) [mm^-4] | -2.6287 | 0.4829 | 0.0902 | 0.1009 |
| $p_1$ (·10^-5) [mm^-1] | -0.13 | -1.996 | -1.386 | -1.370 |
| $p_2$ (·10^-5) [mm^-1] | 4.065 | -1.228 | -1.201 | -1.237 |

Table 2 (p. 1073), theoretical std and estimated std (same three-row cell layout; first row = estimate; 95% limits in the other rows), methods A / B / C:

| param | theoretical | A | B | C |
|---|---|---|---|---|
| $s_u$ | 0.00000417 | 0.00000802 | 0.00000797 | 0.00000659 |
| $f$ [mm] | 0.000210 | 0.000398 | 0.000410 | 0.000321 |
| $u_0$ [px] | 0.0261 | 0.0530 | 0.0522 | 0.0424 |
| $v_0$ [px] | 0.0366 | 0.0748 | 0.0753 | 0.0622 |
| $k_1$ (·10^-3) | 0.00196 | 0.00347 | 0.00347 | 0.00328 |
| $k_2$ (·10^-5) | 0.0138 | 0.0239 | 0.0233 | 0.0227 |
| $p_1$ (·10^-5) | 0.132 | 0.243 | 0.242 | 0.222 |
| $p_2$ (·10^-5) | 0.087 | 0.154 | 0.148 | 0.144 |

Other constants: average iterations 11 (A, B), about 20 (C); residual about 0.01 pixel (B, C synthetic), over 0.02 (A); real image 0.048 / 0.038 pixel; inverse-model test 10,000 random points, error below 0.005 pixel (§5.2); tabulated k1 range in Fig. 3a about ±5·10^-3 mm^-2 and k2 in Fig. 3b about ±1·10^-4 mm^-4 (axes read from figure).

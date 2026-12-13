---
paper_id: collewet2011-photometric
title: "Photometric Visual Servoing"
authors: ["C. Collewet", "É. Marchand"]
year: 2011
url: https://inria.hal.science/inria-00629834/document
created: 2026-12-13
relevant_atlas_pages: [horn-schunck, optical-flow, pose-estimation, homography]
---

# Setting

Eye-in-hand 2D visual servoing of a 6 d.o.f. camera (Intro, p. 1; §IV, p. 4). Instead of geometric features (points, lines, pose, homography), the visual feature vector is the whole image: the visual feature vector is the image itself and the desired feature vector is the desired image (Intro p. 1: "is nothing but the image"). Inputs: the current grey-level image $\mathbf I_{\mathbf x}(\mathbf p)$ at camera pose $\mathbf p$, a stored desired image $\mathbf I_{\mathbf x}(\mathbf p^*)$, and a coarse depth $Z^*$ (a single constant, used for every pixel). Output: a 6-vector camera velocity $\mathbf v=(\boldsymbol v,\boldsymbol\omega)$ (Eq. 2). Used for positioning (reach $\mathbf p^*$) and tracking (keep a rigid link to a moving target) tasks (§IV-A, §IV-B). No tracking, matching or image-processing step is needed other than the spatial image gradient $\nabla I$ (§II, after Eq. 12).

# Core idea

The feature is the pixel intensity at a fixed pixel location for all pixels: $\mathbf s(\mathbf p)=\mathbf I_{\mathbf x}(\mathbf p)=(\mathbf I_{1\bullet},\dots,\mathbf I_{N\bullet})$ (Eq. 1), a vector of size $k=N\times M$. The interaction matrix is derived analytically from $\dot{\mathbf I}_{\mathbf x}=\mathbf L_{I_{\mathbf x}}\mathbf v$ (Eq. 2) via the total derivative $\dot I=\nabla I^\top\dot{\mathbf x}+\dot I_{\mathbf x}$ (Eq. 4), with $\dot{\mathbf x}=\mathbf L_{\mathbf x}\mathbf v$ and the standard point interaction matrix $\mathbf L_{\mathbf x}$ (Eq. 6).

Under temporal luminance constancy ($\dot I=0$) this gives $\mathbf L_{I_{\mathbf x}}=-\nabla I^\top\mathbf L_{\mathbf x}$ (Eq. 5), valid for Lambertian scenes with a lighting source that does not move relative to the scene. For non-Lambertian or moving-light cases the paper uses the Phong model $I=K_s\cos^\eta\alpha+K_d\cos\theta+K_a$ (Eq. 7), rewritten $I=K_su_1^\eta+K_du_2+K_a$ (Eq. 8) with $u_1=\mathbf r^\top\mathbf d$, $u_2=\mathbf n^\top\mathbf l$, $\mathbf d=-\tilde{\mathbf x}/\|\tilde{\mathbf x}\|$, $\mathbf r=2u_2\mathbf n-\mathbf l$, $\tilde{\mathbf x}=(x,y,1)$. Then $\dot I=\eta K_su_1^{\eta-1}\dot u_1+K_d\dot u_2$ (Eq. 9), a Phong-model version of the optical flow constraint equation (Eq. 10), and in general
$$\mathbf L_{I_{\mathbf x}}=-\nabla I^\top\mathbf L_{\mathbf x}+\eta K_su_1^{\eta-1}\mathbf L_1^\top+K_d\mathbf L_2^\top\quad(11)$$
where $\dot u_1=\mathbf L_1^\top\mathbf v$, $\dot u_2=\mathbf L_2^\top\mathbf v$. For an eye-in-hand robot with the light source on the camera, the matrix evaluated at the desired pose, a planar object parallel to the image plane at constant depth $Z^*$ and a directional source (§II, p. 3):
$$\widehat{\mathbf L}_{I_{\mathbf x}}=\frac{\eta K_su_1^{\eta-1}}{\|\tilde{\mathbf x}\|}\Big[\tfrac{x}{\bar Z}\;\tfrac{y}{\bar Z}\;-\tfrac{x^2+y^2}{\bar Z}\;y\;-x\;0\Big]-\nabla I^\top\mathbf L_{\mathbf x},\quad \bar Z=Z^*\|\tilde{\mathbf x}\|^2\quad(12)$$

The servoing is cast as minimising $\mathcal C(\mathbf p)=\tfrac12\|\mathbf e\|^2$, $\mathbf e=\mathbf I_{\mathbf x}(\mathbf p)-\mathbf I_{\mathbf x}(\mathbf p^*)$ (Eq. 13). The paper analyses the cost near $\mathbf p^*$: a first-order Taylor expansion gives $\widehat{\mathcal C}(\mathbf p)=\tfrac12(\mathbf v\Delta t)^\top\mathbf H^*(\mathbf v\Delta t)$ (Eq. 14) with $\mathbf H^*=\mathbf L_{I^*_{\mathbf x}}^\top\mathbf L_{I^*_{\mathbf x}}$ (Eq. 15). The analysis that follows assumes temporal luminance constancy, i.e. the Eq. 5 interaction matrix (§III-A). With $x=mh$, $y=nh$, $m=u-u_0$, $n=v-v_0$, $h=1/F$, $F=f/\mu$, a row of $\mathbf L_{I^*_x}$ is (Eq. 16)
$$\big(\nabla I_x/Z^*,\ \nabla I_y/Z^*,\ -h(m\nabla I_x+n\nabla I_y)/Z^*,\ -\nabla I_y,\ \nabla I_x,\ -(n\nabla I_x+m\nabla I_y)h\big).$$
(Note's observation: the sixth entry is reproduced as printed; re-deriving it from Eqs. 5–6 gives $-(n\nabla I_x - m\nabla I_y)h$, so the printed sign looks like a typo — re-derive before use.)
For parallel planes $\mathbf H^*_\parallel$ (Eq. 17, entries $h_{ij}$ are functions of the image gradients) has rank 4 "whatever the image content is, 0 is a double eigenvalue", with kernel $\mathrm{Ker}\,\mathbf H^*_\parallel=\{(-Z^*\,0\,0\,0\,1\,0),(0\,Z^*\,0\,1\,0\,0)\}$ — i.e. the cost is nearly flat along compensating x-translation/y-rotation (and y-translation/x-rotation) motions, independent of image content. For non-parallel planes ($1/Z=ax+by+c$) $\mathbf H^*=\mathbf H^*_\parallel+\mathbf H^*_\angle$ (Eq. 19, $b_{ij}=a\alpha_{ij}+b\beta_{ij}$); rank is still 4 and the kernel is $\{(-1/c\ 0\ \mu_1\ 0\ 1\ \mu_2),(\mu_3\ 1/c\ \mu_4\ 1\ \mu_5\ 0)\}$ with $\mu_k$ functions of $h_{ij}$, $b_{ij}$. Since $\nabla\mathcal C$ is orthogonal to the kernel near $\mathbf p^*$ (Eqs. 18, 20), it is taken as the steepest direction.

Control law (§III-B): first step, a constant-norm velocity along the steepest descent at the initial pose, $\mathbf v=-v_c\,\nabla\mathcal C(\mathbf p_{init})/\|\nabla\mathcal C(\mathbf p_{init})\|$ (Eq. 21), open loop; the minimum along $\nabla\mathcal C$ is roughly detected with a 3rd-order polynomial filtering of $\mathcal C(\mathbf p)$; then a Levenberg–Marquardt-form law, named MLM:
$$\mathbf v=-\lambda\big(\mathbf H+\mu\,\mathrm{diag}(\mathbf H)\big)^{-1}\widehat{\mathbf L}_{I_{\mathbf x}}^\top\big(\mathbf I_{\mathbf x}(\mathbf p)-\mathbf I_{\mathbf x}(\mathbf p^*)\big)\quad(22)$$
with $\lambda,\mu>0$, $\mathbf H$ the Hessian at $\mathbf p$; $\mu$ high (typically 1) first (steepest-descent-like), then low (typically $10^{-2}$) to switch continuously to Gauss–Newton (GN) and explore the remaining 2-D subspace.

# Claimed contributions

The paper has no enumerated contribution list; its claims are (Abstract, Intro, §V):

- C1: A new way to do 2D visual servoing using "the luminance of all pixels in" the image (Abstract), called photometric visual servoing (Intro, p. 1); "does not require any tracking or matching" (Abstract; also §V).
- C2: "The key point of our approach relies on the analytic" computation of the interaction matrix (Abstract), based on temporal luminance constancy or a reflection model (Phong) so that complex illumination changes can be handled (Abstract, §II).
- C3: Reformulation of visual servoing as an optimisation problem with an analysis of the cost function (rank-4 Hessian, kernel directions, Eqs. 14–20) and a dedicated control law (MLM, Eqs. 21–22) (Intro p. 1, §III).
- C4: Experiments on positioning and tracking validate robustness to approximated depths, low-textured objects, partial occlusions and specular scenes, and show lower positioning errors than a classical visual servoing based on 2D geometric visual features (Abstract, paraphrased; Table I).
- C5: All 6 d.o.f. controlled, unlike [11], where the translations and the rotation around the optical axis (the 4 most simple d.o.f.) are considered (Intro; "our work, the 6 degrees of freedom are controlled. However,").
- C6: "To the best of our knowledge this" is "the first time that visual servoing has been handled without" any complex image processing task (except the image gradient) nor learning step (§V; priority claim as stated, not verified).
- The paper says it summarises earlier work: "In this paper, we summarize several previous works." (Intro) — ICRA'08, CVPR'08, ICRA'09 and tech report INRIA 6631 are cited as sources of the analytic computations [12]–[15]; new content stated: the cost-function analysis and the comparison with classical 2D geometric features.

# Assumptions

1. Hard (for Eq. 5 form): temporal luminance constancy, i.e. Lambertian scene and a light source motionless with respect to the scene (§II, after Eq. 6). In the experiments, diffuse static lighting was used to make this hold (§IV-A).
2. Soft: a single constant depth $Z^*$ is used for all pixels in $\widehat{\mathbf L}_{I_{\mathbf x}}$; experiments use $Z^*=80$ cm and the paper calls this "a coarse approximation" (§IV-A) and reports convergence on a non-planar scene (§IV-A, Fig. 4–5).
3. Soft: for the full Phong matrix (Eq. 12), a directional light source mounted on the camera, planar object parallel to the camera at the desired pose, a single material (§II p. 2, text after Eq. 8: the scene is assumed to be constituted by one material). $K_s$ and $\eta$ must be supplied; one value pair worked across materials (§IV-B).
4. Hard: the desired image must have been acquired at $\mathbf p^*$; with occlusion the cost cannot vanish (§IV-A occlusion experiment) but positioning error is reported unaffected.
5. Local only: stability is local because features are redundant ($k>6$); the paper says "this domain can be quite large in practice" and that null-space motions need not all be feasible (§III-B, Remarks about the stability).
6. Pixel is square, $F=f/\mu$ large so the first-order expansion (16) holds (§III-A).

# Failure regime

- Paper-stated: cost varies slowly along the kernel directions of $\mathbf H^*$ (two directions), and in the first experiment GN took much longer to converge, with a shakier trajectory, than MLM (the paper does not state the causal link) (§IV-A, Fig. 2).
- Without the complete (Phong) interaction matrix, the tracking experiments with a moving object under a light ring fail: "without using this new model, experiments fail [15]" (§IV-B; the evidence is in the cited tech report, not in this paper).
- The cost only vanishes up to acquisition noise: mean intensity error 2.2 (std 0.4) at the end of the MLM motion (§IV-A, footnote 6).
- Tracking error peaks when the target accelerates or stops; during constant velocity $|I_{\mathbf x}-I^*_{\mathbf x}|<5$ for every pixel (§IV-B, Fig. 7a).
- Convergence far from the optimum is shown only empirically (§III-A "will be proved by the experimental results"); no global convergence statement is made.

# Numerical sensitivity

- Feature vector size 76800 for $320\times240$ images; $\widehat{\mathbf L}_{I_{\mathbf x}}$ computable at each iteration if needed on a Core 2 Duo 3 GHz (§IV, p. 4). Footnote 4: higher resolutions raise the cost, there is no real advantage in high-resolution images for control (paraphrase).
- The error $\mathbf e$ is very sensitive to the pose $\mathbf p$ (paraphrase), which the paper gives (paraphrase) as the reason for the very low positioning errors (§IV-A).
- MLM scaling: each gradient component is scaled by the Hessian diagonal, giving larger steps where the gradient is low (§III-B, footnote 3).
- Only the spatial gradient $\nabla I$ is computed from images; gradient quality directly affects $\widehat{\mathbf L}$ (§II; the paper does not discuss the gradient filter).
- Dependence on $K_s$, $\eta$: a large domain of values for these parameters has led to good results (paraphrase); $K_s=\eta=200$ throughout (§IV-B).

# Applicability

- Use when (paper's evidence): positioning to a stored desired image with static, diffuse lighting; targets with partial occlusion, low texture or non-planar structure (Figs. 3, 5, 6); tracking a moving object with a camera-mounted light under the Phong model (§IV-B). The tracking result covers one object d.o.f. on a motorized rail at a constant 1 cm/s, with an integrator [23] that assumes constant target velocity (§IV-B).
- Don't use when (note's inference, not in paper): the desired image cannot be acquired at the target pose, or large illumination changes unrelated to camera motion violate both the constancy and the Phong-with-camera-light assumptions.
- Compared against (paper): classical 2D VS on SURF points, plain and with a statistically robust control law [22] that rejects wrong matches at the control level (Table I; 200 SURF points in the desired image, 50–100 matched per iteration); GN vs MLM (Fig. 2). Related direct approaches discussed in the Intro: eigenspace image-intensity servoing [9], [10], kernel-based servoing [11], 2D motion-model parameters [5]–[8], homography-based tracking/servoing [3], [4], and entropy-based servoing [16].

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| horn-schunck (slug; paper id horn1981-horn-schunck, ref. [17]) | "temporal luminance constancy hypothesis [17], as it is the" (§II p. 2); "that leads to a general formulation of the optical flow" (§II p. 2, Eq. 10) | none (Rule B / not a peer: different problem, flow estimation vs servoing) | high | The paper uses the brightness-constancy / optical-flow-constraint equation as a building block for the interaction matrix; no "A improves B" claim. A prose pointer from the future servoing page to the horn-schunck page is enough. |
| chaumette2006-visual-servo-control-1 (ref. [1]) | "the interaction matrix Ls is usually required [1]" (§I); "It is a very classical way to proceed [1]" (§II p. 3) | none (data-flow / background citation) | high | [1] is cited for the servoing framework, GN law and local-stability proof; not a lineage claim. |
| Nayar et al. 1996 [9], Deguchi 2000 [10] (not registered) | "not directly use the image intensity since an eigenspace" and "interaction matrix related to the eigenspace is not computed" (§I p. 1) | none (not registered) | high | Paper positions itself against eigenspace-compressed intensity features with a learned interaction matrix; the paper says the learning "has to be done for each new" object (§I). |
| Kallem et al. 2007 [11] (not registered) | "intensity, has been recently proposed in [11]. However, only" (§I p. 1) | none (not registered) | high | Paper says [11] controls only 4 d.o.f. and still needs an image-processing step. |
| Malis & Benhimane 2005 [3], Benhimane & Malis 2007 [4] (not registered) | "is to use non geometric visual measurements as in [3], [4]" (§I p. 1) | none (not registered) | medium | Listed as ways to avoid tracking; the paper does not discuss their method further. |
| Dame & Marchand 2009 [16] (not registered) | "Note that in [16], although this is also a direct visual" (§I p. 1) | none (not registered) | high | Paper says the features used in the control law there "are very different". |
| Collewet, Marchand, Chaumette ICRA'08 [12]; CVPR'08 [13]; ICRA'09 [14]; INRIA TR 6631 [15] (not registered) | "In this paper, we summarize several previous works." (§I p. 1) | none (own prior work) | high | [12] Lambertian positioning; [13] Blinn-Phong, tracking; [14] Phong, positioning; [15] holds the detailed derivations (§I). |

# Connections

- Builds on: [horn1981-horn-schunck, chaumette2006-visual-servo-control-1] (the optical-flow constraint equation (§II) and the basic interaction-matrix / control framework [1]); Phong 1975 and Verri–Poggio 1989 (not registered) are cited for the illumination model and for constancy violations.
- Enables: ? (the paper makes no downstream claims).
- Refutes / supersedes: none stated; positions against eigenspace [9], [10] and kernel-based [11] intensity servoing, and against feature-matching 2D VS (Table I).
- Sibling wave-2 notes: chaumette2006-visual-servo-control-1 (the paper's [1]); malis1999-2-5d-visual-servoing, espiau1992-visual-servoing, hutchinson1996-tutorial, chaumette1998-potential-problems, flandin2000-eye-in-hand-eye-to-hand, corke2001-partitioned, chaumette2007-visual-servo-control-2 are not cited by this paper (only [1], from the 2006 Part I, among them; the 2007 Part II is not in the reference list).

# Atlas update plan

## NEW: photometric-visual-servoing
Type: algorithm
Category: ? (a visual-servoing / direct-methods category; check the schema's category list at drafting time)
Primary source: this paper
Page criterion (algorithm page): a novel method with a substantive technical contribution (analytic interaction matrix of the whole image, rank-4 cost analysis, MLM law) not described on any existing page — met. Caution: no visual-servoing concept page exists yet; the page's prerequisites would need a servoing/interaction-matrix concept, which is a separate decision for the sibling notes (do not link an unresolved slug).
- Goal: servo a 6 d.o.f. camera by driving $\mathbf I_{\mathbf x}(\mathbf p)\to\mathbf I_{\mathbf x}(\mathbf p^*)$ with no tracking or matching (Eq. 1, 13).
- Algorithm: Eqs. 1–6, 11–13, 21–22; Phong model Eqs. 7–10; cost analysis Eqs. 14–20 (rank 4, two-dimensional kernel).
- Implementation snippet: the interaction matrix row of Eq. 5 / 12 and the MLM update of Eq. 22.
- Remarks: results of Table I, robustness experiments, tracking with $K_s=\eta=200$; limits as in Failure regime.
- References: sources.primary = collewet2011-photometric; references = horn1981-horn-schunck, chaumette2006-visual-servo-control-1.
- Relations: none confirmed (all Stated relations rows are "none").

## UPDATE: horn-schunck
Section: Remarks / Where it appears (optional)
- The optical-flow constraint equation under temporal luminance constancy is the starting point of this paper's interaction matrix; the paper cites [17] for it and extends it with the Phong model (Eq. 10, §II). Cross-link only; no relation edge.

## UPDATE: optical-flow
Section: Where it appears (optional)
- Same: a servoing use of the brightness-constancy / optical-flow constraint (Eq. 4–5, 10). Cross-link only.

pose-estimation and homography: the paper names pose or a homography only as classical geometric visual features it replaces (Abstract); no update proposed.

# Provenance

Source and cache. `docs/papers/.cache/collewet2011-photometric.pdf` is the HAL author copy (HAL Id inria-00629834, "Submitted on 6 Oct 2011"; PDF page 1 is the HAL cover sheet carrying the citation "IEEE Transactions on Robotics, 2011, 27 (4), pp.828-834"). PDF pages 2–9 are the manuscript itself, whose running header reads "SUBMITTED TO IEEE TRANS. ON ROBOTICS", i.e. the submitted-manuscript layout, not the journal typesetting. Page references below use the printed page number (printed p. 1 = PDF page 2); equation numbers (1)–(22) are the paper's own. Equations and Table I were read from rendered PDF pages (the `.txt` garbles the matrices and two-column layout); quotes were grepped against the `.txt`.

- Setting, feature definition, $\mathbf s=\mathbf I_{\mathbf x}$: Intro p. 1, Eq. 1 (p. 2).
- Eqs. 2–6: §II p. 2. Eq. 5 and footnote 2: §II p. 2–3. Eqs. 7–10, Fig. 1, footnote 1: §II p. 2. Eq. 11 and Eq. 12 and $\bar Z=Z^*\|\tilde{\mathbf x}\|^2$: §II p. 3 (the case with light on camera, depth $Z^*$, directional source).
- Eq. 13, 14, 15, 16, 17 (incl. kernel and rank statement): §III, §III-A p. 3. Eqs. 18–20 and $\mathbf H^*_\angle$, $1/Z=ax+by+c$, $b_{ij}=a\alpha_{ij}+b\beta_{ij}$: §III-A p. 4. Eqs. 21–22, $\mu=1$, $\mu=10^{-2}$, 3rd-order polynomial filtering, footnote 3, stability remarks: §III-B p. 4.
- Experiments: platform (6 d.o.f. gantry robot, Core 2 Duo 3 GHz, 66 Hz, IEEE 1394 camera, $320\times240$, vector size 76800, footnote 4): §IV p. 4. Initial error $\Delta\mathbf p_{init}=(5$ cm, $-23$ cm, $5$ cm, $-12.5^\circ$, $-8.4^\circ$, $-15.5^\circ)$, $Z^*=80$ cm, final $\Delta\mathbf p=(0.26$ mm, $0.30$ mm, $0.03$ mm, $0.02^\circ$, $-0.02^\circ$, $0.03^\circ)$ (MLM), footnote 6 (mean error 2.2, std 0.4): §IV-A p. 4–5, Fig. 2. SURF comparison (200 points extracted, 50–100 matched; 0.07 mm vs 0.87 mm and 1.28 mm translation error): §IV-A p. 5; Table I (p. 6): Initial error $\mathbf t=(143.042,-177.517,12.496)$ mm, $\mathbf u\theta=(-16.083,-10.139,-1.517)^\circ$; Photometric VS $(-0.027,0.042,-0.049)$ mm, $(0.001,-0.001,-0.006)^\circ$; SURF (2D VS) $(0.486,0.558,-0.467)$, $(0.041,-0.046,-0.018)$; SURF (2D robust VS) $(1.072,-0.560,-0.418)$, $(-0.056,-0.027,-0.074)$. (Note's check: the norms of the three translation rows are 0.07, 0.87 and 1.28 mm, matching the prose.) Occlusion experiment $\Delta\mathbf p=(-0.1$ mm, $2$ mm, $0.3$ mm, $0.13^\circ$, $0.04^\circ$, $0.07^\circ)$: §IV-A p. 5–6, Fig. 3. Non-planar scene (tower about 30 cm high, $Z^*=80$ cm) $\Delta\mathbf p=(0.2$ mm, $-0.0$ mm, $0.1$ mm, $-0.01^\circ$, $0.00^\circ$, $0.06^\circ)$: §IV-A p. 6, Figs. 4–5. Image-content experiment: §IV-A p. 6, Fig. 6. Tracking (light ring, directional LEDs, object velocity 1 cm/s, integrator as in [23], $K_s=200$, $\eta=200$, $|I_{\mathbf x}-I^*_{\mathbf x}|<5$): §IV-B p. 6–7, Fig. 7.
- Conclusion claims (§V p. 7–8): "To the best of our knowledge this", the positioning error is always very low and much lower than with classical 2D geometric-feature servoing (paraphrase), not sensitive to partial occlusions and coarse depths.

Counts: 22 numbered equations (Eqs. 1–22; Eq. 17 and 19 are matrices); 14 numerical constants and settings extracted ($K_s=\eta=200$, $\mu=1$ and $10^{-2}$, $Z^*=80$ cm, $320\times240$, 66 Hz, 76800, 200 SURF points / 50–100 matched, tower 30 cm, object velocity 1 cm/s, mean error 2.2 (std 0.4), $|I-I^*|<5$, rank 4, robot precision 0.1 mm) plus the Table I rows.

Cache observations: the PDF is the submitted manuscript (not the final TRO typesetting), so page numbers 828–834 do not appear in the body; the `.txt` interleaves the two columns line by line, and Eqs. 12, 17, 19 are unreadable there (read from the PDF render).

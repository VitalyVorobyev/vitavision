---
paper_id: chaumette1998-potential-problems
title: "Potential problems of stability and convergence in image-based and position-based visual servoing"
authors: ["F. Chaumette"]
year: 1998
url: https://inria.hal.science/inria-00352553/document
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, epnp, homography]
---

Reading note: equations were taken from the rendered PDF pages (the OCR text's math is unreliable). Page locators are paper page numbers as printed (p. 1 = PDF page 2; LNCIS pp. 66-78). Quotes are verbatim fragments of single lines of the `.txt`.

# Setting

**Problem class.** Eye-in-hand visual servoing: a camera on a robot must reach a desired pose relative to a static target, with the task constraining all six camera degrees of freedom (Abstract; §1, p. 1). Two classical families are compared: image-based control (the controlled error is a set of image features $s$ driven to $s^*$) and position-based control (the controlled error is an estimate $\hat r$ of the camera pose driven to $r^*$) (§1, p. 1; §2, p. 1; §3, p. 9).

**Inputs.** Image features $s$ (mainly image-point coordinates $X, Y$ in a unit-focal-length perspective model; 2D straight lines parameterised by $(\rho,\theta)$ are also used), depth $z$ of each point (known, estimated, or approximated), and for position-based control an estimated pose $\hat r$ (§2, p. 2; §2.1, p. 5; §3, p. 9).

**Outputs.** A camera velocity screw $T=(V^T,\Omega^T)^T$ sent to the robot controller (§2, p. 2, text after Eq. 1).

**Scope statement.** The paper says most results generalise to other systems, e.g. monocular or binocular vision observing a target and a robot end-effector together (§1, p. 1). Contribution is analytic and illustrative (simple concrete examples and simulations); it proves no new control law.

# Core idea

The paper is a catalogue of failure cases, not a new method. Starting from the interaction (image Jacobian) matrix $J_s$ defined by $\dot s = J_s T$ (Eq. 1, §2, p. 2) and the control law $T=\widehat{J_s^+}\,\dot s$ or $T=f(\widehat{J_s^+}(s-s^*))$ (Eq. 3), it shows two mechanisms by which image-based servoing can fail even though it is usually satisfactory:

1. **Reaching or nearing a task singularity** of $J_s$ (§2.1, pp. 4-5). With four or more image points the image Jacobian can still become singular during servoing. The worked example is a pure 180 degree rotation about the optical axis: with $\widehat{J_s^+}=J_s^+(s(t),\hat z(t))$ every image point travels in a straight line to the principal point, which corresponds to a pure backward translation along the optical axis moving the camera to infinity, where every point's Jacobian equals Eq. 5, so the stacked $J_s$ and $\widehat{J_s^+}$ have rank 2 instead of 6. With $\widehat{J_s^+}=J_s^+(s^*,\hat z^*)$ the camera instead moves straight forward toward the target, toward the singularity $z=0$ (Eq. 6; Fig. 2b). Switching from points to 2D straight lines in $s$ gives a pure rotation about the optical axis for the same example (Fig. 2c, Fig. 3).
2. **Reaching local minima** owing to unrealisable image motions (§2.2, pp. 6-9). A local minimum is $T=0$ with $s\ne s^*$, equivalent to $s-s^*\in\operatorname{Ker}\widehat{J_s^+}$ (Eq. 7). Unrealisable image motions $\dot s^\perp$ lie in $\operatorname{Ker}J_s^T$ and not in $\operatorname{Im}J_s$ (Eq. 8). Since $\operatorname{Ker}J_s^T=\operatorname{Ker}J_s^{+}$ always, and $\widehat{J_s^+}=J_s^+$ under perfect measurement and estimation with $J_s(s(t),\hat z(t))$, a camera whose image error sits in that kernel is stuck (p. 9). With $\widehat{J_s^+}=J_s^+(s^*,\hat z^*)$ the kernels generally differ, which can avoid the trap (Fig. 5 vs Fig. 4).

For position-based servoing (§3, pp. 9-10) the ideal task Jacobian is block upper triangular and full rank (Eq. 9), but the true Jacobian factorises as $\partial\hat r/\partial s$ times $\partial s/\partial r$ (Eq. 10), the first factor depending on the pose-estimation algorithm and being analytically unknown. A sufficient stability condition analogous to Eq. 4 is therefore out of reach theoretically (Eq. 11); in addition there is no control in the image, so the target can leave the field of view, and the pose-estimation (perspective-from-N-points) problem can be ill-conditioned for planar targets.

# Claimed contributions

The paper has no numbered contribution list. The only stated aim is below (Abstract and §1, p. 1).

- C1: To emphasise convergence and stability problems of image-based and position-based visual servoing using an eye-in-hand system and a six-degree-of-freedom positioning task with respect to a static target (Abstract; §1, p. 1). Quote: "to emphasize these problems with simple and concrete examples. We consider".
- C2: To demonstrate, by a concrete example, that the image Jacobian may become singular during servoing whatever the number and configuration of points when image points are the visual features (§2.1, p. 4; set in bold in the paper). Quote: "by a concrete example that, whatever the number of points and their".
- C3: To show by example that using straight lines is "sometimes" more interesting than points, "but nothing more" (§2.1, p. 5, paraphrased from the paper's own caveat). Quote: "is sometimes more interesting than using points, but nothing more. Indeed,".
- C4: To show that using $J_s(s(t),\hat z(t))$ vs $J_s(s^*,\hat z^*)$ in the control law is sometimes better one way and sometimes the other, "but nothing more" (§2.2, p. 9, paraphrased). Quote: "more interesting to use J,(s*,z*) instead of J,(s(t),2(t)), but nothing more." (OCR math).
- C5: To list supplementary sufficient conditions for a correct image-based model (§4, p. 11). The conditions are $\operatorname{Ker}\widehat{J_s^+}=\operatorname{Ker}J_s^T=0$ in all the possible workspace, which also excludes task singularities.

# Assumptions

1. Unit focal length classical perspective projection; $z$ is the depth of each point in the camera frame (§2, p. 2, Eq. 2). Hard for the formulae; soft for the qualitative conclusions.
2. Eye-in-hand with a static target and a positioning task constraining all six camera degrees of freedom (§1, p. 1). Hard for the analysis as presented.
3. Perfect measurements and perfect estimation of depth are assumed in the singularity example (§2.1, p. 4); noise and calibration error are said to introduce only small perturbations in the straight-line experiment (§2.1, p. 5), and noise to leave the local-minimum result unchanged (§2.2, p. 6, "noise in the image measurement leads to the same results").
4. Stability sufficient condition $\widehat{J_s^+}J_s>0$ for all $t$ is taken from the task-function literature (Eq. 4, §2, p. 2, cited to Samson et al. [24] in the reference list as "Robot Control: the Task Function Approach"; the paper cites [24] right after "is [24]:").
5. Position-based analysis assumes the form of Eq. 9 holds only with perfect calibration, image measurements, object model and pose algorithm (§3, p. 10).

# Failure regime

- **Pure 180 degree rotation about the optical axis, $\widehat{J_s^+}=J_s^+(s(t),\hat z(t))$.** Although $\widehat{J_s^+}J_s=I$ initially (so the expected behaviour is correct), the image trajectory of every point is a straight line through the principal point; this equals a pure backward translation, zero rotation, and the camera goes to infinity where every $J_{s_i}$ equals Eq. 5, so $J_s$ and $\widehat{J_s^+}$ have rank 2 instead of 6 (Eq. 5, §2.1, p. 4; Fig. 2a).
- **Same task, $\widehat{J_s^+}=J_s^+(s^*,\hat z^*)$.** Pure forward translation, toward the target and toward $z=0$ where entries of $J_{s_i}$ diverge (Eq. 6; Fig. 2b). The paper notes the used pseudo-inverse is not itself singular; the problem is the singularity of $J_s$ that enters condition (4) (§2.1, p. 4). Collision is avoided in practice only because the target leaves the image.
- **Smaller rotations about the optical axis.** The singularity is no longer reached, but the coupling between translation and rotation still gives a really unsatisfactory trajectory that nears and then moves away from the singularity (§2.1, p. 5).
- **Rank counts.** With three image points $J_s$ has full rank 6 so $\operatorname{Ker}\widehat{J_s^+}=0$ and there are no local minima; but the same image of three points can be seen from four camera poses (§2.2, p. 6, citing Horaud [12]). With four points $J_s$ is $8\times6$, $\dim\operatorname{Ker}\widehat{J_s^+}=2$, and $\dim\operatorname{Ker}J_s^T=2$ (§2.2, p. 6). This does not prove local minima exist because configurations in the kernel must be physically coherent.
- **Observed local minimum (Fig. 4).** Planar target of four points, $\widehat{J_s}=J_s(s(t),\hat z(t))$: visual features all decrease, camera velocity goes to zero while the camera is far from the desired pose; residual error approximately one pixel on each of $X$ and $Y$ (§2.2, p. 6). Same start with $J_s(s^*,\hat z^*)$ reaches the global minimum (Fig. 5), with a surprising image trajectory and control law (p. 6).
- **Coarse or numerically estimated Jacobian ($\widehat{J_s^+}=\widehat{J_s^+}(t)$).** Stability cannot be demonstrated; coarse initial estimates may give unstable results and features may leave the field of view (§2, pp. 2-3; Fig. 1a).
- **Constant Jacobian $J_s^+(s^*,\hat z^*)$ in the general case.** Condition (4) holds only in a neighbourhood of the desired pose; the image trajectory is hard to foresee and features may leave the field of view when the initial pose is far (§2, p. 3; Fig. 1c).
- **Position-based.** The true task Jacobian (Eq. 10) is unknown, so stability cannot be proved; no image-space control means no guarantee the object stays in view under large calibration errors; the perspective-from-N-points problem is ill-posed and sensitive to perturbations, with the control law "completely unstable" in some cases, especially for planar targets (§3, p. 10, referring to Fig. 4).

# Numerical sensitivity

- Conditioning of $\partial\hat r/\partial s$ (Eq. 10) depends on the pose algorithm, features, object shape and calibration; small image errors may give very different pose results, especially for a planar target (§3, p. 10).
- Satisfactory results in practice are reported with a non-coplanar object (§3, p. 10, citing Wilson et al. [29] and Martinet et al. [18]).
- The condition number of $J_s$, and of $\widehat{J_s^+}$, is said to need to be minimal for adequate feature selection (§4, p. 11, citing Feddema et al. [7]; see also [20,25]).
- Depth $z$ of each point enters $J_s$ via Eq. 2; since camera calibration errors, noise and unknown depth make the true $J_s$ unknown, the controller uses a model of $J_s^+$ (§2, p. 2).
- No floating-point precision discussion appears in the paper.

# Applicability

- Use when: reading for the structure of the stability argument for visual servoing (condition on $\widehat{J_s^+}J_s$, kernels of $\widehat{J_s^+}$ and $J_s^T$) and for the standard failure examples (rotation by 180 degrees about the optical axis; four coplanar points in a square).
- Don't use when: a convergence proof or a quantitative bound is needed. The paper provides simulation illustrations and qualitative conditions only (e.g. the §4 sufficient conditions $\operatorname{Ker}\widehat{J_s^+}=\operatorname{Ker}J_s^T=0$ over the workspace are stated without proof or a means to check them).
- Compared against: image-based vs position-based control (§§2-3); points vs straight lines as features (§2.1); $J_s(s(t),\hat z(t))$ vs $J_s(s^*,\hat z^*)$ (§2.2); the 2 1/2 D scheme is mentioned as a candidate remedy (§4).

# Stated relations

| target (paper-id or slug) | paper's claim (location; quote or paraphrase) | proposed type | confidence | notes |
|---|---|---|---|---|
| malis1999-2-5d-visual-servoing | The 2 1/2 D visual servoing scheme "recently proposed [16]" seems an interesting approach to avoid convergence and stability problems (§4, p. 11). Quote: "2D1/2 visual servoing scheme that has been recently proposed [16], seems also". Reference [16] is the authors' ICRA 1998 paper "Positioning a coarse-calibrated camera with respect to an unknown object by 2d 1/2 visual servoing" (Malis, Chaumette and Boudet; p. 12, reference list; not registered), of which `malis1999-2-5d-visual-servoing` is the later journal treatment (note's inference). | none (data-flow / forward pointer; this paper is a problem statement, not a method that the other builds on as a component) | low | The paper only points to it as a candidate remedy. No lineage claim. |
| espiau1992-visual-servoing | Cited as [6] for the proportional-gain control law, straight-line parameters $(\rho,\theta)$, and the singular case of a centred circle (§2, p. 2; §2.1, p. 5; §4, p. 11). The mapping to the registered paper is the note's inference: [6] is "A new approach to visual servoing in robotics" by Espiau, Chaumette and Rives, IEEE T-RA 8(3), 1992. | none (cited background) | low | No positioning statement toward [6] beyond use of its features and control law. |
| hutchinson1996-tutorial | Cited as [14] in §1 (p. 1) in the group [28,10,14] describing the two classical approaches whose inputs differ in nature. Note's inference for the paper-id mapping: reference [14] is Hutchinson, Hager and Corke, "A tutorial on visual servo control". | none (cited background) | low | |
| wilson1996-relative-control | Position-based schemes designed so that $\hat r$ reaches $r^*$ are cited as [29,18] (§3, p. 9), and satisfactory results with non-coplanar objects are attributed in the paper's citations to [29,18] (§3, p. 10). [29] is Wilson, Hulls and Bell, registered as wilson1996-relative-control. | none (cited background) | low | |
| pose-estimation (slug) | The paper states that in position-based servoing most control problems are reported on the pose estimation algorithm (§3, p. 10, last paragraph). Quote: "To conclude, in position-based visual servoing, most of the control problems". | none (a concept link, not a relations[] type; use as prerequisite or Remarks bullet in a future servoing page) | medium | See Atlas update plan. |

# Connections

- Builds on: [espiau1992-visual-servoing, hutchinson1996-tutorial, wilson1996-relative-control] (by citation only; see Stated relations for the mapping caveat)
- Enables: [malis1999-2-5d-visual-servoing] (the paper names the 2 1/2 D scheme as a promising remedy; whether it was the motivation of that scheme is not stated here)
- Refutes / supersedes: none
- Sibling wave-2 notes by paper id: espiau1992-visual-servoing, hutchinson1996-tutorial, malis1999-2-5d-visual-servoing, flandin2000-eye-in-hand-eye-to-hand, corke2001-partitioned, chaumette2006-visual-servo-control-1, chaumette2007-visual-servo-control-2, collewet2011-photometric.
- Existing Atlas pages that touch this material: `pose-estimation` (the position-based branch relies on camera pose estimation), `epnp` (a perspective-from-N-points solver; the paper itself cites Dementhon-Davis [4], not EPnP, and predates it), `homography` (not mentioned in the paper; no connection claimed).

# Atlas update plan

## NEW: visual-servoing (suggested slug; defer until sibling notes are all verified)
Type: concept
Category: robotics / control (choose from the schema at drafting time)
Primary source: espiau1992-visual-servoing or hutchinson1996-tutorial (this paper is a supporting source, not the primary one).
Page-criterion check: a survey-style concept page on visual servoing can support at least 500 words and draw on at least 3 distinct sources (the wave-2 siblings). This paper alone does not meet the criterion for its own page and should not get one.
Bullets this paper supplies for the proposed concept page (Mathematical Description and Numerical Concerns sections):
- Interaction matrix definition $\dot s=J_sT$ (Eq. 1) and the point-feature matrix (Eq. 2), with $z$ the depth of the point in the camera frame.
- Control law forms $T=\widehat{J_s^+}\dot s$ or $T=f(\widehat{J_s^+}(s-s^*))$ (Eq. 3) and the sufficient global asymptotic stability condition $\widehat{J_s^+}J_s>0$ (Eq. 4); three choices for $\widehat{J_s^+}$ (estimated online; $J_s^+(s(t),\hat z(t))$; constant $J_s^+(s^*,\hat z^*)$) and their behaviours (Fig. 1).
- Failure modes: task singularity (the 180 degree rotation example, Eqs. 5-6) and local minima from $\operatorname{Ker}\widehat{J_s^+}$ and $\operatorname{Ker}J_s^T$ (Eqs. 7-8).
- Position-based branch: Eq. 9-11 and the statement that stability is out of reach because $\partial\hat r/\partial s$ is unknown.
- Link to `pose-estimation` in Where it appears (position-based servoing depends on it).
No algorithm page is proposed from this paper: it introduces no method.

## UPDATE: pose-estimation
Section: Where it appears / Remarks (only if a visual-servoing concept page is created).
Bullets: position-based visual servoing consumes an estimated camera pose, and the paper identifies the pose-estimation algorithm as the main source of control problems, with planar targets being especially ill-conditioned (§3, p. 10). Do not add before the target concept page exists.

## UPDATE: epnp
No update. The paper cites a different pose algorithm (Dementhon-Davis [4]) and predates EPnP; do not infer a relation.

# Provenance

Equation locators (all in the printed paper; page = printed page):

- Eq. 1: $\dot s=(\partial s/\partial r)(dr/dt)=J_sT$, $T=dr/dt=(V^T,\Omega^T)^T$ (§2, p. 2).
- Eq. 2: point interaction matrix, rows $(-1/z,\,0,\,X/z,\,XY,\,-(1+X^2),\,Y)$ and $(0,\,-1/z,\,Y/z,\,1+Y^2,\,-XY,\,-X)$ (§2, p. 2).
- Eq. 3: $T=\widehat{J_s^+}\dot s$ or $T=f(\widehat{J_s^+}(s-s^*))$ (§2, p. 2).
- Eq. 4: $\widehat{J_s^+}J_s(s(t),z(t))>0,\ \forall t$ (§2, p. 2).
- Eq. 5: $J_{s_i}$ at the unexpected position with rows $(0\,0\,0\,0\,{-1}\,0)$ and $(0\,0\,0\,1\,0\,0)$ (§2.1, p. 4).
- Eq. 6: $J_{s_i}\to$ rows $(\infty\,0\,\infty\,\infty\,\infty\,\infty)$ and $(0\,\infty\,\infty\,\infty\,\infty\,\infty)$ as $z=0$ (§2.1, p. 4).
- Eq. 7: $s-s^*\in\operatorname{Ker}\widehat{J_s^+}$ (or $\dot s\in\operatorname{Ker}\widehat{J_s^+}$) (§2.2, p. 6).
- Eq. 8: $\dot s^\perp\notin\operatorname{Im}J_s\Rightarrow\dot s^\perp\in(\operatorname{Im}J_s)^\perp=\operatorname{Ker}J_s^T$ (§2.2, p. 6).
- Eq. 9: $J_{\hat r}=\partial\hat r/\partial r$ with block rows $(-I_3,\ As(U))$ and $(0,\ -I_3)$; $As(U)$ the antisymmetric matrix of $U$, defined by the origins of target and camera frames (§3, p. 9).
- Eq. 10: $J_{\hat r}=(\partial\hat r/\partial s)(\partial s/\partial r)$ (§3, p. 10).
- Eq. 11: $\widehat{J_{\hat r}^+}J_{\hat r}>0,\ \forall t$ (§3, p. 10).

Constants and counts:

- 180 degrees rotation about the optical axis: §2.1, p. 4.
- Rank 2 instead of 6 at the singular position: §2.1, p. 4 (after Eq. 5).
- Image Jacobian singular for three collinear points or three points on a cylinder containing the optical centre: §2.1, p. 4 (cites [3,19,22]).
- Four lines out of the six definable from four points; errors $\rho_i-\rho_i^*$ stay at zero, $\theta_i-\theta_i^*$ converge from -180 to 0 degrees: §2.1, p. 5; Fig. 3.
- Four camera poses give the same image of three points: §2.2, p. 6 (cites Horaud [12]).
- $J_s$ of size $8\times6$ for four points, $\dim\operatorname{Ker}\widehat{J_s^+}=2$ and $\dim\operatorname{Ker}J_s^T=2$: §2.2, p. 6.
- Residual error approximately one pixel on each of $X$ and $Y$ at the local minimum: §2.2, p. 6; Fig. 4.
- Six first inertial moments as candidate features; a centred circle with such a representation is a singular case (cites [6]): §4, p. 11.
- Task Jacobian $J_{\hat r}$ of Eq. 9 is always of full rank 6 under ideal conditions: §3, p. 9-10.

Supporting quotes (verbatim, single `.txt` lines):

- "the same image of three points can be seen from four different camera poses [12]." (§2.2, p. 6)
- "position, the error s — s* in the image do not completely vanish (residual error" (§2.2, p. 6)
- "visual servoing seems therefore to be out of reach since a sufficient condition is" (§3, p. 10)
- "problems, is sometimes ill-posed and sensitive to perturbations (which implies" (§3, p. 10)
- "Figure 4. In such cases, the control law can be completely unstable. In practice," (§3, p. 10)
- "satisfactory results are obtained if a non coplanar object is considered [29,18]." (§3, p. 10)
- "most of the given results can be generalized to other kind of systems, such as" (§1, p. 1)
- "to a pure backward translational camera motion along the optical axis (and" (§2.1, p. 4)
- "now a pure forward translational motion along the optical axis (and, once again," (§2.1, p. 4)

Counts: 11 numbered equations; 9 distinct numeric constants (180 deg, rank 2 vs 6, 3 collinear points, 4 of 6 lines, 4 poses, $8\times6$, $\dim\operatorname{Ker}=2$ twice, 1 pixel). Figures read: Fig. 1 (trajectory sketches for three choices of $\widehat{J_s^+}$), Figs. 2-3 (singularity example, straight lines), Figs. 4-5 (local minimum vs global minimum), Fig. 6 (kernel vectors of $J_s^T$ for four coplanar points forming a square, p. 9).

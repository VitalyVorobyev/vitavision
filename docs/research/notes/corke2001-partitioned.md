---
paper_id: corke2001-partitioned
title: "A new partitioned approach to image-based visual servo control"
authors: [P. Corke, S. Hutchinson]
year: 2001
url: https://faculty.cc.gatech.edu/~seth/ResPages/pdfs/CorHut01.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, epipolar-geometry, homography]
---

# Setting

Image-based visual servoing (IBVS) of a camera on a robot end-effector, with point features. The
error signal is measured in the image and mapped directly to actuator commands (§I). The paper's
problem: classical IBVS gives no direct control over Cartesian velocities, so "trajectories that
the robot executes, while producing image trajectories that are visually appealing, can appear quite
contorted in the Cartesian space" (§I, p. 507-508).

Inputs (§I, simulation set-up, p. 508): image-plane coordinates of point features. All simulations use
the four vertices of a unit square (1 m side) in the XY plane, intersecting the Z axis at z = 8 m;
central projection camera, focal length lambda = 8 mm, square pixels of side 10 um, principal point
(256, 256). Outputs: camera velocity u = r_dot (translational v and angular omega), §II.
All results are simulations; there is no experiment on a real robot in this paper.

# Core idea

Classical IBVS (eq. 3, §II) is a gradient descent on the feature error and drives feature points in
straight image lines. The paper gives a geometric model of "camera retreat" (§III, eqs. 5-7) and
a pathological case it calls the "Chaumette Conundrum" (pure rotation by pi about the optic axis)
that it terms "IBVS failure". It then partitions the image Jacobian relation (eq. 1) into the
Z-axis translation/rotation columns and the remaining four degrees of freedom (eq. 9):
r_xy_dot = J_xy^+ { f_dot - J_z r_z_dot } (eq. 10), with the Z-axis motion r_z_dot = [T_z, omega_z] computed
directly from two new scalar image features instead of from the Jacobian. Z rotation rate is
omega_z = gamma_omegaz (theta*_ij - theta_ij), where theta_ij is the angle between the image u axis
and the line segment joining feature points i and j. Z translation rate is
T_z = gamma_Tz (sigma* - sigma), where sigma = sqrt(area) of the polygon whose vertices are the image
feature points (eq. 11). A second ingredient (§VI) keeps points in the image: a repulsive potential
U_rep at the image boundary (eq. 12) whose gradient is mapped to T_z (eqs. 13-16).

# Claimed contributions

No numbered contribution list; the abstract and §I and §VII state them.

- C1: "we introduce a new partitioned approach to visual servo control that overcomes this problem" - decouple Z-axis rotation and translation from the other degrees of freedom (Abstract; §I; §V).
- C2: a potential function that repels feature points from the image boundary, to "guarantee that all features remain in the image throughout the entire trajectory" (Abstract; §VI).
- C3: a simple geometric model that predicts camera retreat magnitude (§III, eqs. 5-7; Fig. 4 compares model with simulation "close agreement") and the name/characterisation of "IBVS failure" (§III; §VII "simple geometric insight into the root cause").
- C4: the controller "inexpensively overcomes these limitations" (§VII), using "two easily computed image features" (§VII) and with no "explicit 3-D information" (§IV end).

# Assumptions

1. (hard) Point features are available and tracked; the area feature sigma needs "the regular polygon whose vertices are the image feature points" (§V, Fig. 5 text); the paper's examples use four points.
2. (soft) The z-axis features work best "when the target normal is within +-40 deg of the camera's optical axis"; otherwise perspective changes the apparent area and line-segment angle and can cause "small, but unnecessary, z-axis rotational motion" (§V, p. 512).
3. (hard) Desired feature set sigma*, theta*_ij is known (goal image); eq. 11 and the omega_z law use them (§V).
4. (soft) Goal feature locations must not lie within the potential field's zone of influence: "this assumes that no goal feature point locations lie within the influence of the potential field" (§VI).
5. Camera model for the Jacobian (eq. 2) is central projection with known lambda (§I, §II). Depth z appears in J (eq. 2) and in J_v (eq. 8); how z is supplied in the simulations is not stated in the text (?).

# Failure regime

- Classical IBVS, Chaumette Conundrum (desired pose = pure rotation by pi about optic axis): feature points are driven in straight lines toward the image origin, "which corresponds to a singularity in the image Jacobian"; the camera retreats to infinity and the system "will servo forever without reaching the goal" (§III, Fig. 2). The paper notes the problem "cannot be detected by simply examining the image Jacobian, since the image Jacobian is well conditioned (at least initially)" (§III).
- Classical IBVS, omega_z = (J^+)_6 f_dot is zero in that case because "the various contributions to rotational velocity cancel one another" (§III, eq. 4).
- Proposed partitioned scheme: feature points can leave the field of view (Fig. 8 text, "the possibility of the points leaving the field of view"); the f_dot error "does not decrease monotonically and the points follow complex curves on the image plane" (§V, p. 512) - with pure rotation the point error "must increase before it can decrease" (Fig. 6 text).
- Potential field: discrete-time chatter ("feature points oscillate in and out of the potential field", §VI); "For high rotational rates, the chatter phenomenon will occur and at very high rates the points may pass through the potential field and become trapped outside the image plane"; rotational rate "should properly be controlled by another loop" (§VI, p. 514-515).
- The potential field itself is said not to suffer local minima in this case ("these issues do not arise", §VI), with the stated reason that it is only used to force retreat.

# Numerical sensitivity

- The paper chooses the longest line segment for theta_ij "for numerical conditioning" and says this may change during motion (§V, p. 511).
- sigma = sqrt(area) has units of length (pixels) so that "a similar magnitude control gain as for the features f" can be used (§V, p. 512).
- Simulation parameters of the potential field: eta = 5 x 10^6, mu = 0.8 (§VI, p. 514, for Fig. 9). The zone parameter rho_0 value is not given in the text (?).
- Asymmetric clipping of T_z, |T_z,max| < |T_z,min|, "the camera can retreat faster than it can approach the target", reduces bounces at the boundary (§VI, p. 514). The numeric clip limits are not stated.
- No precision/conditioning analysis beyond the above; no 32-bit vs 64-bit discussion.

# Applicability

- Use when (paper's framing): IBVS tasks with large Z-axis rotation or large motion, where classical IBVS shows camera retreat or IBVS failure; and "tasks that require large Z-axis rotation (including the example of Chaumette [4])" (§I).
- Don't use when: the target is strongly tilted relative to the optical axis (beyond +-40 deg the area/angle features degrade, §V); when goal features lie near the image boundary (§VI).
- Compared against: classical IBVS (Fig. 1, 2, 7, 8) and, in prose, the hybrid methods [5]-[7] (§IV, §V). No quantitative comparison against hybrid methods is reported; the only comparison with a hybrid model is Fig. 4 (camera-retreat ratio simulation vs. the model "from [7]").

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| chaumette1998-potential-problems | "In [4], Chaumette introduced an extreme version of this problem" (§III) | none (no edge: this paper cites it as the source of the failure case; sibling note not yet confirmed) | low | Reference [4] = F. Chaumette, "Potential problems of stability and convergence in image-based and position-based visual servoing" (ref list, p. 515). Mapping [4] to that sibling id is the note's inference. |
| malis1999-2-5d-visual-servoing | "The hybrid methods [5]-[7] all use the epipolar geometry to determine certain components of the camera motion" (§IV) and "unlike the hybrid approaches mentioned above" (§V) | none (Rule C: not build-on; this is a contrast in decomposition) or compared_with | low | [5] = Malis, Chaumette, Boudet "2-1/2-D visual servoing" (ref list). Paper contrasts: hybrids "treat all three rotational degrees of freedom specially", this paper singles out only Z axis. Relation type for the Atlas needs the user's decision; no priority claim made here. |
| hutchinson1996-tutorial | cited for image Jacobian derivations: "Derivations of this can be found in [8]" (§II) | none (citation only) | high | [8] = Hutchinson, Hager, Corke tutorial. |
| espiau1992-visual-servoing | "the task function approach is used" [9] (§II) | none (citation only) | high | [9] = Espiau, Chaumette, Rives. |
| (Deguchi [7], Morel [6], Oh and Allen [12]) | hybrid approaches [5]-[7]; "partion the axes according to dynamic performance [12]" (§IV) | none | low | No registered ids checked for these references. |

All positioning in this paper is by short citation; there is no Related Work section.

# Connections

- Builds on: [hutchinson1996-tutorial, espiau1992-visual-servoing, chaumette1998-potential-problems] (cited in §I-§III; classical IBVS and the Chaumette example).
- Contrasts with: [malis1999-2-5d-visual-servoing] (hybrid approach [5], §IV-§V).
- Enables: none stated in the paper.
- Refutes / supersedes: none stated (the paper does not claim to supersede classical IBVS or the hybrids).

# Atlas update plan

No visual-servoing page exists in the Atlas yet. Candidate existing pages for cross-references only (slugs verified on disk): `pose-estimation`, `epipolar-geometry`, `homography`.

## NEW: visual-servoing (concept, shared across the wave-2 notes)
Type: concept
Category: robotics / control (? check schema)
Primary source: not this paper alone; this note contributes one source among espiau1992-visual-servoing, hutchinson1996-tutorial, chaumette1998-potential-problems, malis1999-2-5d-visual-servoing, flandin2000-eye-in-hand-eye-to-hand, chaumette2006-visual-servo-control-1, chaumette2007-visual-servo-control-2 (sibling notes, referred to by id only).
Bullets this note can feed:
- Mathematical description: image Jacobian for a point feature (eq. 2), IBVS law (eq. 3), partition into translation and rotation parts (eq. 8) and into Z-axis versus XY parts (eqs. 9-10).
- Failure modes: camera retreat model (eqs. 5-7, Fig. 3-4) and IBVS failure / Chaumette Conundrum (§III, eq. 4).
- Variants: Z-axis partitioned control (eq. 11 and the omega_z law), potential-field boundary repulsion (eqs. 12-16).
- Where it appears: the paper's own simulation parameters (§I) as an illustrative example only.
The paper alone does not meet the standalone page criterion for an algorithm page: it is one incremental scheme, simulation-only, and the Atlas would need a `visual-servoing` concept page to anchor it (decision for the orchestrator). A dedicated algorithm page `partitioned-ibvs` is not proposed (note's inference: a single simulation-only scheme, better as a section of the concept page).

## UPDATE: epipolar-geometry
Section: Where it appears
Bullet: hybrid visual servoing methods [5]-[7] use the epipolar geometry/homography between initial and desired images; this paper notes the homography "must then be decomposed to extract the rotational component and the problem of nonunique solutions must be dealt with" and that the method "requires coplanar feature points" (§IV, p. 510-511). Include only as a one-line cross-reference once a visual-servoing page exists.

## UPDATE: homography
Section: Where it appears
Bullet: same §IV statement as above ("amounts to computing a homography between two images"). Low priority.

# Provenance

Page numbers are the journal pages (IEEE TRA, vol. 17, no. 4, Aug 2001, pp. 507-515). The cache PDF's first page begins with the tail of another paper (Table III and references) and its last page begins another paper ("Computation of 3-D Form-Closure Grasps"); the Corke-Hutchinson paper is the middle part, pp. 507-515. Equation inventory:

- Eq. 1 (p. 509): f_dot = J(f, r) r_dot, f = (u, v)^T, r_dot = (T_x, T_y, T_z, omega_x, omega_y, omega_z)^T.
- Eq. 2 (p. 509): the 2x6 image Jacobian of a point, rows [lambda/z, 0, -u/z, -uv/lambda, (lambda^2+u^2)/lambda, -v] and [0, lambda/z, -v/z, -(lambda^2+v^2)/lambda, uv/lambda, u] (read from the PDF image).
- Eq. 3 (p. 509): u = Gamma J^{-1}(f, r) f_dot, with J^+ for non-square J.
- Eq. 4 (p. 510): omega_z = (J^+)_6 f_dot.
- Eq. 5 (p. 510): (OC/OB)_max = cos(alpha/2), attained at theta = alpha/2.
- Eq. 6 (p. 510): OC/OB = d_targ / d.
- Eq. 7 (p. 510): d_max = d_targ / cos(alpha/2).
- Eq. 8 (p. 510): f_dot = J_v(u, v, z) v + J_omega(u, v) omega.
- Eq. 9 (p. 511): f_dot = J_xy r_xy_dot + J_z r_z_dot; r_xy_dot = [Tx Ty omega_x omega_y], r_z_dot = [Tz omega_z]; J_xy = columns {1,2,4,5}, J_z = columns {3,6} (§V text).
- Eq. 10 (p. 511): r_xy_dot = J_xy^+ { f_dot - J_z r_z_dot }.
- Unnumbered (p. 511): omega_z = gamma_omegaz (theta*_ij - theta_ij); sigma = sqrt(area).
- Eq. 11 (p. 512): T_z = gamma_Tz (sigma* - sigma).
- Eq. 12 (p. 513): U_rep(u, v) = (1/2) eta (1/rho(u,v) - 1/rho_0)^2 for rho <= rho_0, else 0. The squared exponent is read from the PDF image (the txt drops it).
- Eq. 13 (p. 513): rho(u, v) = min{u, v, N_r - u, N_c - v}.
- Eq. 14 (p. 513): grad U_rep = F n, F = eta (1/rho - 1/rho_0)(1/rho^2) for rho <= rho_0, else 0.
- Eq. 15 (p. 514): T_z'(k) = mu T_z'(k-1) + (1 - mu)(sigma* - sigma - F).
- Eq. 16 (p. 514): T_z = min{ max{ T_z'(k), T_z,min }, T_z,max }.
- Equation count: 16 numbered plus 2 unnumbered (omega_z law, sigma).

Constants (all from text, not tables; the paper has no results tables - Table III on p. 507 belongs to the preceding paper): lambda = 8 mm, pixel side 10 um, principal point (256, 256), unit square 1 m side at z = 8 m (§I, p. 508); validity range +-40 deg (§V, p. 512); eta = 5 x 10^6, mu = 0.8 (§VI, p. 514); Fig. 1 caption: pure target rotation 0.3 rad; Fig. 6 and 9 captions: pure target rotation pi rad. Constant count: 9 numeric parameters plus 2 rotation magnitudes (and eta, mu are the only controller gains with values given). Gains Gamma, gamma_omegaz, gamma_Tz, rho_0, T_z,min, T_z,max values: not stated (?).

Quantitative figure readings (approximate, from the figure axes, not stated in text): Fig. 1(c) classical IBVS pure rotation of 0.3 rad gives a Z translation reaching about -1 m before returning; Fig. 2(c) Chaumette example translation axis reaches about -110 m (still diverging at sample ~65); Fig. 4 retreat ratio from 1.0 to about 1.14 for theta from 0.1 to 1 rad. The paper does not give these as text numbers.

Key quotes (single line in the cache .txt):
- "A commonly mentioned criticism of IBVS is that the Cartesian paths" (§III, p. 510)
- "we decouple the" (Abstract; the rest of the sentence continues past the OCR symbol)
- "which we refer to as the Chaumette Conundrum, illustrated in Fig. 2." (§III)
- "the term IBVS failure to refer to cases for which the system fails to" (§III)
- "Our approach [14] is based on the observation that, while IBVS" (§V)
- "partitioned scheme singles out just Z -axis translation and rotation for" (§V)
- "phenomenon and IBVS failure is a Z -axis rotation phenomenon." (§V)
- "does not use any explicit 3-D information." (§IV end)
- "The hybrid methods [5]–[7] all use the epipolar geometry to deter-" (§IV)
- "that are simple and computationally inexpensive to compute. The first" (§V)
- "lish a repulsive potential at the boundary of the viewable portion of the" (§VI)

Cache issues: two-column layout interleaves columns in the .txt, Greek letters and superscripts are dropped (lambda, omega, theta, sigma, rho, eta, mu, squares); the PDF was used for all equations. Reference [14] is the conference version of this paper (ref list, p. 515).

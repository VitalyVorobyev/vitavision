---
paper_id: chen1987-structured-light
title: "Modeling and calibration of a structured light scanner for 3-D robot vision"
authors: ["C. H. Chen", "A. C. Kak"]
year: 1987
url: https://engineering.purdue.edu/RVL/Publications/Chen87MOdeling.pdf
created: 2026-12-26
relevant_atlas_pages: [pinhole-camera-model, homography, camera-distortion-models, hand-eye-calibration]
---

# Setting

Range mapping of a scene with a portable light-stripe unit (a camera plus a
projector that throws a plane of light) held and moved by a six-degree-of-freedom
robot (§1, Fig. 1). The intersection of the light plane with an object is a
stripe on the surface, recorded in the camera image (§1).

- **Inputs, scanning:** the image coordinates $U = (u, v, 1)^\top$ of illuminated
  points, the calibrated $4 \times 3$ matrix, and the robot's tool-centre frame
  at each projection (§2, §4).
- **Image coordinates:** $u$ = row index and $v$ = column index of the digitized
  image, origin at the image centre (§2, p. 810).
- **Inputs, calibration:** image coordinates of stripe end points lying on object
  edges whose line equations are known in the robot base frame, collected from
  several robot positions (§3).
- **Outputs:** 3-D coordinates of the illuminated points in the robot base frame
  $F_b$, collected into a range map (§4).
- **Precondition:** the camera can be described by a pin-hole model (§2, p. 810).

# Core idea

With the camera focus as centre of projection, the light plane and the image
plane are related by a 2-D projectivity (§2, Fig. 6). Composing that projectivity
with the embedding of the light plane in 3-D gives one $4 \times 3$ homogeneous
matrix $T_{cb}$ that maps an image point directly to a 3-D point on the light
plane (§2, eq. 8). Calibration estimates the eleven free coefficients of
$T_{cb}$ by linear least squares, without measuring the positions or orientations
of camera and projector (§3). The calibration data need not be known 3-D points:
points that are only known to lie on known 3-D lines are enough (§3, eq. 11).
Scanning re-expresses the matrix in the robot tool-centre frame and chains it with
the known per-step motion (§4, eqs. 12–14).

## Projective background (§2, eqs. 1–5)

Cross ratio of four points on a line:

$$(A,B;C,D) = \frac{AC}{BC} \cdot \frac{BD}{AD}$$

Invariance under a 1-D projectivity (eqs. 1-a, 1-b), and its use to map a point
$X$ to $X'$ (eq. 2):

$$(A,B;C,D) = (A',B';C',D'), \qquad
\frac{AC}{BC}\frac{BD}{AD} = \frac{A'C'}{B'C'}\frac{B'D'}{A'D'}, \qquad
(A,B;C,X) = (A',B';C',X')$$

In line coordinates (eq. 3):

$$\frac{(a-c)(b-x)}{(b-c)(a-x)} = \frac{(a'-c')(b'-x')}{(b'-c')(a'-x')}$$

With $\alpha = (a-c)/(b-c)$ and $\beta = (a'-c')/(b'-c')$:

$$x' = \frac{a_{11}x + a_{12}}{a_{21}x + a_{22}}, \quad
a_{11} = \alpha a' - \beta b',\; a_{12} = ab'\beta - a'b\alpha,\;
a_{21} = \alpha - \beta,\; a_{22} = a\beta - b\alpha$$

In homogeneous coordinates (eq. 4):

$$\rho \begin{bmatrix} x'_1 \\ x'_2 \end{bmatrix} =
\begin{bmatrix} a_{11} & a_{12} \\ a_{21} & a_{22} \end{bmatrix}
\begin{bmatrix} x_1 \\ x_2 \end{bmatrix}, \quad \rho \neq 0$$

The paper states the fundamental theorems of 1-D projectivity (three point pairs
fix it) and 2-D projectivity (four non-collinear point pairs fix it), and writes
the plane-to-plane map as a $3 \times 3$ matrix, in the inverse direction as
(eq. 5):

$$\rho \begin{bmatrix} x_1 \\ x_2 \\ x_3 \end{bmatrix} =
\begin{bmatrix} e_{11} & e_{12} & e_{13} \\ e_{21} & e_{22} & e_{23} \\ e_{31} & e_{32} & e_{33} \end{bmatrix}
\begin{bmatrix} x'_1 \\ x'_2 \\ x'_3 \end{bmatrix}$$

(The third row is typeset as $e_{21}\; e_{22}\; e_{33}$ in the source, and
likewise $a_{21}\; a_{22}\; a_{33}$ in the unnumbered forward form; written here
with the evidently intended indices.)

## Camera / light-plane model (§2, eqs. 6–8)

- Plane $s$ = light stripe plane, plane $r$ = camera image plane, centre of
  projection $P$ = camera focus (p. 810, Fig. 6).
- Frame $F_s$ is obtained from the base frame $F_b$ by a translation and rotation,
  with its origin on the light plane and its $xy$ plane aligned with it; the
  planar frame $F_{2s}$ is the $xy$ plane of $F_s$ (p. 811).

Embedding of a light-plane point into 3-D homogeneous coordinates (eq. 6):

$$\begin{bmatrix} x_1 \\ x_2 \\ 0 \\ x_3 \end{bmatrix} =
\begin{bmatrix} 1 & 0 & 0 \\ 0 & 1 & 0 \\ 0 & 0 & 0 \\ 0 & 0 & 1 \end{bmatrix}
\begin{bmatrix} x_1 \\ x_2 \\ x_3 \end{bmatrix}$$

Change to the base frame, $F_s$ being $4 \times 4$ (eq. 7):

$$X_b = F_s \cdot X_s$$

Substituting $(u, v, 1)$ for $(x'_1, x'_2, x'_3)$ in eq. 5 and combining with
eqs. 6 and 7 gives $X_b = T_{cb} \cdot U$ (eq. 8):

$$\rho \begin{bmatrix} x \\ y \\ z \\ 1 \end{bmatrix} =
\begin{bmatrix} t_{11} & t_{12} & t_{13} \\ t_{21} & t_{22} & t_{23} \\ t_{31} & t_{32} & t_{33} \\ t_{41} & t_{42} & t_{43} \end{bmatrix}
\begin{bmatrix} u \\ v \\ 1 \end{bmatrix}$$

$T_{cb}$ depends on the positions and orientations of both camera and light-plane
projector. Because of the free factor $\rho$, $t_{43}$ can be set to 1, leaving
eleven unknowns (p. 811).

The introduction contrasts this with ordinary camera imaging: a $3 \times 4$
matrix takes an object point to its image point, but in the reverse direction
only the direction to the object point can be computed; for light-plane points
the $4 \times 3$ map is "reversible" (§1).

## Point-based calibration (§3, eqs. 9–10)

With $T_1 \ldots T_4$ the rows of $T_{cb}$ (eq. 9):

$$x = \frac{T_1 \cdot U}{T_4 \cdot U}, \quad
y = \frac{T_2 \cdot U}{T_4 \cdot U}, \quad
z = \frac{T_3 \cdot U}{T_4 \cdot U}$$

or (eq. 10):

$$T_1 \cdot U - x\, T_4 \cdot U = 0, \quad
T_2 \cdot U - y\, T_4 \cdot U = 0, \quad
T_3 \cdot U - z\, T_4 \cdot U = 0$$

- Each known 3-D point gives three linear equations. Four coplanar,
  non-collinear points give twelve for eleven unknowns.
- The four points must be coplanar, $\det[X_b^1\, X_b^2\, X_b^3\, X_b^4] = 0$,
  so one of the twelve coordinates is determined by the other eleven, one
  equation is redundant, and any eleven give the same solution (p. 811).

Derived here, not in source: the count of eleven equals eight degrees of freedom
of a plane homography plus three of a plane in space.

## Line-based calibration (§3, eq. 11)

A calibration line is the intersection of two planes (eq. 11):

$$a_1 x + b_1 y + c_1 z = d_1, \qquad a_2 x + b_2 y + c_2 z = d_2$$

Substituting eq. 9, the image point $U$ where the stripe crosses the line gives
two linear equations; the world coordinates of that point are never needed:

$$a_i\, T_1 \cdot U + b_i\, T_2 \cdot U + c_i\, T_3 \cdot U = d_i\, T_4 \cdot U,
\quad i = 1, 2$$

At least six calibration lines give an over-determined system. They need not be
six different physical lines (p. 812). §1 adds that the exact locations of the
beginnings and ends of the lines need not be known "as long as their relative
separations are known" (p. 808); §3 describes the end coordinates of the top
edges as known to the robot.

**Implemented setup (p. 812–813).** A permanently mounted flat object; the text
calls it trapezoidal, shaped so that no two edges of the top surface are parallel,
with the end coordinates of the top edges known to the robot. Its top surface is
not parallel to the scanner's light plane. Only two distinct, non-parallel edges
are used. More equations come from moving the unit to different heights above
the table (p. 812); the experiment combines four heights with a horizontal scan.

1. The robot moves the scanner to an initial position; the tool-centre frame is
   recorded.
2. A light plane is projected on the block; the two end points of the stripe
   segment on the block must lie on the two calibration lines.
3. The image coordinates of the two end points are recorded; four linear
   equations.
4. The robot translates the scanner by $(d_x, d_y, d_z)$, and the line equations
   become, for $i = 1, 2$:
   $$a_i\, T_1 \cdot U + b_i\, T_2 \cdot U + c_i\, T_3 \cdot U =
   (d_i - a_i d_x - b_i d_y - c_i d_z)\, T_4 \cdot U$$
   Return to step 2.
5. Solve with the IMSL subroutine `llbqf` (printed name) for the best estimate
   of $T_{cb}$.

The estimate refers to the scanner at its initial position only (p. 813).

Derived here, not in source: the step-4 form follows from a pure translation
(unchanged orientation) with $(d_x, d_y, d_z)$ expressed in the frame of the line
equations, $F_b$. In eq. 13 the translation matrix $H_d$ right-multiplies the
tool-centre frame, so there the displacement is expressed in the tool-centre
frame; the paper uses the same symbols in both places. In step 4,
$(d_x, d_y, d_z)$ is the displacement from the initial position, not from the
previous one.

## Scanning (§4, eqs. 12–14)

Two strategies, both used in the authors' lab (p. 813, Fig. 8):

- **Linear:** orientation fixed, position changed by equal amounts between
  successive stripe projections.
- **Rotational:** position fixed, scanner rotated in equal angular increments
  $\delta$ about the axis of the wrist joint. The tool-centre frame $F_t$ is
  defined with its $z$ axis aligned with that axis.

$$H_d = \begin{bmatrix} 1 & 0 & 0 & d_x \\ 0 & 1 & 0 & d_y \\ 0 & 0 & 1 & d_z \\ 0 & 0 & 0 & 1 \end{bmatrix},
\qquad
R_\delta = \begin{bmatrix} \cos\delta & -\sin\delta & 0 & 0 \\ \sin\delta & \cos\delta & 0 & 0 \\ 0 & 0 & 1 & 0 \\ 0 & 0 & 0 & 1 \end{bmatrix}$$

The calibration matrix is re-expressed in the tool-centre frame, using the frame
$F_{t_c}$ recorded at calibration (eq. 12):

$$T_{ct} = (F_{t_c})^{-1} \cdot T_{cb}$$

With $F_{t_0}$ the tool-centre frame at the start of a scan and $j$ the
projection index, $F_{t_j} = F_{t_0} \cdot (H_d)^j$, so for linear scanning
(eq. 13):

$$X_b = F_{t_j} \cdot T_{ct} \cdot U = F_{t_0} \cdot (H_d)^j \cdot T_{ct} \cdot U$$

and for rotational scanning (eq. 14):

$$X_b = F_{t_0} \cdot (R_\delta)^j \cdot T_{ct} \cdot U$$

## Range map (§4, p. 814)

- For each stripe projection, the column index $v$ of the sampled illuminated
  point is recorded in each image row $u$; eq. 13 or 14 gives
  $[x(u,j), y(u,j), z(u,j)]$.
- Example given: a $480 \times 512$ image and 80 projections give a $480 \times 80$
  range map.
- The range map is read as a quantized parametrization of the visible surface.
  The authors want the scanner's movement direction "to be perpendicular to the
  column direction of the camera image plane so that $(u,j)$ will form an
  orthogonal parametrization of the surface"; this matters for later processing,
  e.g. 3-D edge operators that assume orthogonal parametrization.

# Claimed contributions

The paper has no enumerated contribution list.

# Assumptions

1. **Pin-hole camera** with a single centre of projection (hard, §2 p. 810). The
   authors state that it is unrealistic to assume this holds perfectly,
   especially with zoom lenses (§3, p. 812).
2. **No nonlinear lens distortion** in the calibration procedure (soft per §5,
   p. 815).
3. **Planar light sheet**, so that stripe points and image points are related by
   a 2-D projectivity (hard, §2).
4. **Fixed camera–projector geometry** between calibration and scanning
   (implicit: one $T_{ct}$ is reused in eqs. 13–14).
5. **Accurate robot**: line equations, displacements and tool-centre frames come
   from the robot; accuracy is stated to be no better than the robot's absolute
   accuracy (§1, p. 807). The same section says precise joint calibration is "no
   longer critical" for range-mapping accuracy, because camera and projector
   locations and aim need not be computed (p. 808).
6. **Calibration block** top surface not parallel to the light plane; two
   non-parallel edges with known end coordinates (§3).
7. **Calibration-time motion** is a translation (implicit in the step-4
   equations).
8. **Stripe end points are locatable in the image** and correspond to the two
   edges (§3, step 2).

# Failure regime

Error sources named by the authors (§3, p. 811–812), which are why $T_{cb}$
"can not be found exactly" and is estimated by least squares:

1. Errors in measuring the calibration point locations in the robot base frame,
   so that coplanarity cannot be guaranteed.
2. The pin-hole model is of "questionable validity, especially when zoom lenses
   are used"; when it breaks down there may be no unique centre of projection.
3. The non-zero thickness of the illumination stripe and "other digitization
   aspects of camera imaging" leave a non-zero error in the image location of an
   object point.

Other limits stated in the paper:

- Lens distortions "become important for object points that are far away from the
  camera lens, usually farther than two feet" (§5, p. 815); Tsai's techniques are
  cited as a way to take them into account.
- Measurement accuracy depends on the distance of the object from the unit and on
  the object's orientation with respect to the scan direction (§5, p. 815).
- Calibrating from extended objects shaped so that at least four non-collinear
  points are illuminated, with those points then
  touched with the end effector works only if the robot's mechanical calibration
  is accurate, and is hard to automate (§3, p. 812).
- Discrete robot positions may mean that no allowed light plane hits a given
  calibration point (§3, p. 812).

Not addressed in the source: how the stripe position is extracted from the image
(no detector, threshold or sub-pixel method is described), surface reflectance,
speckle, occlusion, ambient light, and the effect of triangulation angle or
baseline.

# Numerical sensitivity

- The estimate is a linear least-squares solution of eq. 10 or of the line
  equations; the minimized quantity is the residual of those linear equations
  ("some error criterion in an over-determined system of linear equations", §3).
- Scale is fixed by $t_{43} = 1$.
- The paper reports no conditioning analysis, coordinate normalisation or
  precision requirements.
- Derived here, not in source: $t_{43} = 1$ requires $t_{43} \neq 0$, i.e. the
  image origin (chosen at the image centre) must not map to a point at infinity.

## Experiment (§5, p. 814–815)

- Hardware: Sony DC-37 CCD camera and an infrared projector.
- Calibration: block on the table, scanner initially about 20 inches above the
  table; scan along a horizontal line with three stripes on the block, repeated
  at heights of 20, 14, 8 and 2 inches: 12 stripes, 48 linear equations.
- About one minute to collect the data and about 3 seconds of computation.
- Evaluation is of **relative** accuracy only (dimensional measurement of an
  object feature); absolute accuracy (locating a point with respect to the base
  origin) is not evaluated, because it mixes vision and robot-arm calibration.
- Test object: block with $W = 5.66$ inch and $H = 6$ inch (Fig. 10), long axis
  approximately parallel to the scan direction.

Table 1. $W_\delta$, $H_\delta$ = difference between computed and real width /
height; $d$ = distance from the scanner to the block.

| $d$ | 8 inch | 14 inch | 20 inch |
|---|---|---|---|
| $W_\delta$ | -- (not given) | < 0.04 inch | < 0.05 inch |
| $H_\delta$ | < 0.03 inch | < 0.14 inch | < 0.30 inch |

Limits of these figures: one block, one orientation; the paper gives upper bounds
without the number of trials or the statistic, and does not state the camera
resolution used, the focal length, the baseline or the triangulation angle.

The end of §1 announces that §5 will compare the technique with the two-plane
calibration method; §5 as printed contains no such comparison (Martin, Birk and
Kelley's two-plane paper appears as reference [6]).

# Applicability

- Use when: a camera plus single light plane must be calibrated without measuring
  camera and projector pose, focal parameters or aim, and accurate known lines
  (object edges) are available, here with a robot that moves the unit.
- Don't use when: the pin-hole model does not hold, lens distortion is
  significant and uncorrected, or absolute accuracy beyond that of the positioning
  robot is required.
- Compared against: Agin's collineation-matrix formulation with explicit
  camera/projector parameters (discussed in §1); the two-plane calibration method
  (announced in §1, see above).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| (not in index) | "Agin used a 4x3 collineation matrix ... The coefficients of this matrix are explicit functions of the camera and projector parameters." (§1) | none (no Atlas target) | — | Prior work of G. J. Agin, "Calibration and use of a light stripe range sensor mounted on the hand of a robot", CMU-RI-TR-85-20, 1985, and Agin and Highnam, SPIE 1982. The authors' position is that the image-to-world relationship can be obtained without such low-level parameters. |
| (not in index) | "we will show some calibration results and compare our technique with the two-plane calibration method." (§1) | none (no Atlas target) | — | Martin, Birk and Kelley, "Camera models based on data from two calibration planes", CGIP 17 (reference [6]). No comparison text found in §5. |
| tsai-versatile-calibration | "Lens nonlinearities may be taken into account by a variety of techniques presented by Tsai" (§5) | none (data-flow) | — | The paper cites the CVPR 1986 version of Tsai's technique; the index holds `tsai1987-versatile`. |

# Connections

- Builds on: projective geometry (F. Ayres, *Projective Geometry*, Schaum, 1967);
  Agin's light-stripe sensor work [1, 2]. None of these is in the paper index.
- Enables: nothing stated by the source.
- Refutes / supersedes: none.
- Related in index: `tsai1987-versatile` (cited, 1986 conference version, for
  lens distortion).

# Atlas update plan

## NEW: laser-triangulation
Type: concept
Category: calibration / geometry (to be matched to the concept schema)
Primary source: none assigned by this note; this paper is one source for the
geometry, direct calibration and scanning sections.

- **Definition:** camera plus projector throwing a plane of light; the stripe on
  the object is imaged, and each image point of the stripe determines one 3-D
  point on the light plane (§1, §2).
- **Mathematical Description:**
  - Light plane ↔ image plane is a 2-D projectivity through the camera centre,
    under the pin-hole model (§2, Figs. 5–6). Link `homography` and
    `pinhole-camera-model`.
  - Direct $4 \times 3$ image-to-world matrix, eq. 8; eleven free coefficients
    with $t_{43} = 1$. Contrast with the $3 \times 4$ projection matrix, which in
    reverse gives only a ray (§1).
  - Direct calibration from points (eqs. 9–10; four coplanar non-collinear points,
    one redundant equation) or from known 3-D lines (eq. 11; two equations per
    line, at least six line observations). No camera/projector pose needed.
  - Moving sensor: eq. 12 to the tool frame, eqs. 13–14 for linear and rotational
    scanning.
- **Numerical Concerns:**
  - Linear least squares on an over-determined system; no normalisation or
    conditioning analysis in the source.
  - Error sources named: calibration-point measurement errors, imperfect pin-hole
    model (zoom lenses), stripe thickness and digitization (§3); uncorrected lens
    distortion at long range (§5).
  - Accuracy bounded by the positioning device's absolute accuracy (§1).
  - If quoting Table 1, state: Sony DC-37 CCD, infrared projector, one block of
    5.66 × 6 inch with long axis roughly along the scan direction, relative
    (dimensional) accuracy only, upper bounds with no stated statistic.
  - This source says nothing about sub-pixel stripe detection, speckle,
    reflectance or occlusion; those need other sources.
- **Where it appears:** robot-mounted range scanning with linear or rotational
  motion producing a row-by-projection range map (§4). Link
  `hand-eye-calibration` only with care: the source obtains a tool-frame matrix
  from eq. 12 and does not use the term or solve a hand-eye equation.
- **References:** C. H. Chen and A. C. Kak, "Modeling and calibration of a
  structured light scanner for 3-D robot vision", ICRA 1987, pp. 807–815.

# Provenance

Page numbers are the printed proceedings pages 807–815 (PDF pages 1–9). The text
layer is OCR of a scan; equations, constants and Table 1 were read from rendered
page images.

- Setup, unit, reversibility claim, Agin discussion, robot-accuracy bound: §1,
  p. 807–808, Fig. 1.
- "Only four object points" in theory, at least six lines, relative separations:
  §1, p. 808.
- Cross ratio and eqs. 1–2: §2, p. 808, Fig. 2. Eqs. 3–4 and coefficients
  $a_{11}$–$a_{22}$: p. 809.
- 2-D projectivity, eq. 5, pin-hole condition, image coordinates: p. 810,
  Figs. 5–6. Third-row indices corrected here (typeset "21 22 33").
- Eqs. 6–10, $t_{43} = 1$, coplanarity redundancy: §2–§3, p. 811. The text before
  eq. 8 has a typographic slip in $(x'_1, x'_2, x'_3)$.
- "Section 2.2" is referred to in §3 although subsections are unnumbered.
- Error sources, least squares, eq. 11, line equations, five-step procedure: §3,
  p. 812–813, Fig. 7. Parts of the right column of p. 812 are printed twice (the
  line equations and following paragraphs recur, and continue on p. 813); the
  repeated passages agree.
- Fig. 7 labels the second end point of the first stripe $U'_2$ (presumably $U_2$)?
- Scanning strategies, $H_d$: §4, p. 813, Fig. 8. $R_\delta$, eqs. 12–14: p. 814,
  Fig. 9. Fig. 9 labels two frames $F_{t_c}$; one is presumably $F_{t_0}$ (?).
- Range map: §4, p. 814.
- Experiment and accuracy definitions: §5, p. 814. Table 1, Fig. 10, distortion
  remark, references: §5, p. 815.
- Consistency check, derived here: 12 stripes × 2 end points × 2 equations = 48,
  matching the stated count.

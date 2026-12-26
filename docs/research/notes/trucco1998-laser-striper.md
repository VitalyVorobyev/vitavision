---
paper_id: trucco1998-laser-striper
title: "Calibration, data consistency and model acquisition with laser stripers"
authors: ["E. Trucco", "R. B. Fisher", "A. W. Fitzgibbon", "D. K. Naidu"]
year: 1998
url: https://homepages.inf.ed.ac.uk/rbf/MY_DAI_OLD_FTP/rp719.pdf
created: 2026-12-26
relevant_atlas_pages: [pinhole-camera-model, camera-distortion-models]
---

# Setting

**Version read.** The cached file is the 1994 University of Edinburgh report version (DAI Research Paper 719, per `docs/papers/index.yaml`), not the 1998 journal typeset (International Journal of Computer Integrated Manufacturing). Its title page reads "Calibration, Data Consistency and Model Acquisition with a 3-D Laser Striper". All locations in this note are sections and printed page numbers of the report version (printed page p = PDF page p+2 for p >= 1). The journal text was not consulted and may differ. The report has no equation numbers and its four tables carry no captions or numbers in this copy; the (E..) labels below are labels of this note. The figures (1 to 17) are not included in the cached file, so everything said about them comes from the running text.

**Problem class.** Low-cost, triangulation-based range sensing with structured laser light: calibration, sub-pixel stripe location and measurement consistency (Abstract, p0).

**Sensor (Section II, p5-6).**

- Object on a platform moved along a linear rail by microstepper motors under computer (Sun3) control, through a Compumotor CX interface with RS-232C. One microstep is 6.6 µm; nominal positioning accuracy and repeatability is printed as "2 µsteps" (unit presumably microsteps ?).
- Workspace: a parallelepiped about 15 cm on each side.
- Light: HeNe source, 2 mW at 632.8 nm, mirrors and a cylindrical lens. The beam is circular with Gaussian intensity profile before the lens; the lens spreads it into a thin plane whose profile in the workspace is "practically constant along the stripe and still Gaussian across the stripe".
- The light plane is static; the object moves through it. This yields full range images rather than single profiles (Section I, p1).
- Two opposing cameras (off-the-shelf Panasonic BL200/B, 577x581), about 1 m from the platform. Frames stored as 512x512 in a Datacube. One millimetre in the vertical direction corresponds to less than one pixel.
- User-controllable: image scaling factors, depth quantization, image resolution, depth interval to be scanned.

**Input:** for each camera, images of the stripe at successive stage positions. **Output:** 3-D points (X, Y, Z), with Z the range axis and Y along the stripe (Section III.A, p7), assembled into range images.

The source gives **no camera/light-plane triangulation equations**, no camera-to-plane angle and no baseline value in the text.

# Core idea

Direct (model-free) calibration replaces the parametric camera and light-plane model by per-camera look-up tables from image pixel to 3-D point, built by observing a stepped block of known geometry moved through the light plane and then inverting and interpolating the measured grid (Section III, p6-8). Because every stripe point lies in the light plane, each sub-pixel image point corresponds to one 3-D point per camera (Section III.C, p8). Stripe position is found per image line by fitting a 1-D estimator to a few pixels around the intensity maximum (Section IV). Two opposing cameras give two independent measurements, which are tested for geometric consistency to reject specular reflections and are averaged when compatible (Sections III.C and V).

## Model-based vs direct calibration (Section I, p2-3)

Model-based calibration estimates the parameters of the transformation that back-projects any image point of each camera onto the laser plane. It needs a closed-form model including at least camera position, orientation and intrinsic parameters and the position of the light plane. The authors state that higher accuracy demands more modelled phenomena (lens distortion, image center, scale factor), that "some phenomena may always remain elusive", and that model-based calibration "may become unstable and tedious in practice".

Direct calibration: "there is no need to model *any* phenomena, since all phenomena are *implicitly* accounted for"; accuracy is stated to be limited "only by the repeatability of the equipment and of the stripe detection algorithm, not by shortcomings of the model" (p3). The authors describe it as reminiscent of "black-box" inverse calibration of robotic manipulators (ref [29]).

## Direct calibration procedure (Section III, p6-8)

**Stage 1: calibration grid, one per camera (III.A, p6-7).**

1. Calibration block: 145 steps, each 2 mm long and 1 mm high, formed by 20 parallel slices spaced regularly (the slices give calibration points in the Y direction).
2. The only operator action is to place the block on the platform so that the stripe falls entirely on the top surface of the lowest step.
3. The block is advanced automatically 2 mm at a time, so both cameras observe the stripe on each of the 145 steps.
4. At each position the stripe appears as a linear sequence of segments (the top surfaces of the slices). For each segment, the y image coordinate of the centre is found first, "by an adaptive algorithm as the weighted centre of the segment's points"; then the x coordinate (the stripe peak) is found by three-pixel Gaussian interpolation (E1).
5. Grid density by design: every observable point in the stripe plane lies no farther than 1 mm in range (Z) and 4 mm along the stripe (Y) from the nearest calibrated point.
6. The slope of the block allows both cameras to be calibrated simultaneously.

**Stage 2: image-to-world maps (III.B, p7-8).**

- The grids are inverted and interpolated into a complete look-up table per camera: by "least-square linear interpolation with 5 or more calibrated points, *each* integer image pixel is associated with a 3-D point within the calibrated workspace".
- Stated reasons: calibration does not produce a point for every possible stripe position; interpolating neighbouring calibrated points at run time is too slow; storing (X, Y, Z) floating-point values for more than integer pixel coordinates needs too much storage.
- Cost: about 15 minutes for 140 height levels (software not optimised for speed). (Note: 140 here, 145 steps elsewhere; both as printed.)

**Run-time use (III.C, p8-9).** The sub-pixel stripe point (x, y) indexes the 2-D table of its camera; (X, Y, Z) is obtained by linear interpolation between integer entries.

- Point seen by both cameras: (X1, Y1, Z1) and (X2, Y2, Z2) are checked for consistency (Section V); if compatible, their average is the final measure (the authors call it the best a-priori estimate in the absence of further statistical information about the measures).
- Point seen by one camera only: that measurement is used.
- Areas invisible to both cameras are limited by the two-camera arrangement.

**Speed (III.C, p9).** A few stripes per second. The authors say a synch generator and analogue stripe-detection hardware could improve this greatly, "with a limit of 25x512 points per stripe per second at full video rate".

## Stripe location (Section IV, p9-12)

The image is scanned along x, perpendicular to the width of the stripe; "peak position" means the x coordinate. The background intensity (usually about 10) is subtracted from all values first. The fit uses only a few pixels around the maximum. The authors note that the observed cross-section is not Gaussian, because of CCD behaviour and imperfections in the stripe generation equipment (p9).

Let a, b, c be the intensities at pixels i−1, i, i+1, with b the highest.

**(E1) Gaussian approximation** (three points; assumes a Gaussian cross-section):

$$\hat X = i - \frac{1}{2}\left(\frac{\ln c - \ln a}{\ln a + \ln c - 2\ln b}\right)$$

Since a, b, c are integers in 0-255, the logarithm can be a table lookup. The authors state they found no previous reference to this form of peak detector (p10).

**(E2) Centre of mass** (weighted average):

$$\hat X = \frac{a(i-1) + bi + c(i+1)}{a+b+c} = i + \frac{c-a}{a+b+c}$$

Used with 3, 5 and 7 points (CoM3, CoM5, CoM7). Variants using all points along the stripe exist (ref [38]).

**(E3) Linear interpolation** (assumes a linear relationship defines the spread of intensity across the stripe; the source writes x for the pixel coordinate):

$$\hat X = \begin{cases} x - \dfrac{(a-c)}{2(b-a)} & c > a \\[2mm] x - \dfrac{(a-c)}{2(b-c)} & \text{otherwise} \end{cases}$$

**(E4)-(E5) Parabolic estimator** (Taylor expansion of the first derivative at the peak i+δ; equivalent to fitting a parabola to the three samples):

$$f'(i+\delta) = 0 = f'(i) + \delta f''(i) + O(\delta^2), \qquad \delta \approx -\frac{f'(i)}{f''(i)}$$

$$\delta = -\frac{f(i+1) - f(i-1)}{2\,(f(i+1) - 2f(i) + f(i-1))}$$

**(E6) Blais and Rioux filters** (ref [5]; "a form of numerical derivative operator"):

$$g_4(i) = f(i-2) + f(i-1) - f(i+1) - f(i+2)$$
$$g_8(i) = f(i-4)+f(i-3)+f(i-2)+f(i-1) - f(i+1)-f(i+2)-f(i+3)-f(i+4)$$

and, added by the present authors, the second-order filter

$$g_2(i) = f(i-1) - f(i+1)$$

**(E7)** Peak offset, for f(i+1) > f(i−1):

$$\delta = \frac{g(i)}{g(i) - g(i+1)}$$

and, if f(i+1) < f(i−1):

$$\delta = \frac{g(i-1)}{g(i-1) - g(i)} - 1$$

Only the fourth-order (BR4) and second-order (BR2) filters are analysed. Per the source, Blais and Rioux found the fourth-order operator better than the eighth-order one over the stripe widths of interest here, and the eighth-order one better for Gaussian width parameter larger than 2 pixels (p12).

## Theoretical error and bias (IV.A-B, p12-13; tables p29; Appendix 1, p28)

**(E8)** Ideal model, up to a multiplicative constant, with true offset −1/2 ≤ δ ≤ 1/2, sampled at n = −2..2:

$$f(n) = e^{-\frac{(n-\delta)^2}{2\sigma^2}}$$

Pixel integration over the sensor area and any camera or digitizer shaping functions are explicitly ignored.

**(E9)** A weight per estimator, $\hat\delta' = \alpha_{estimator}\,\hat\delta$, chosen for a given σ, "could ... reduce the maximum error by one order of magnitude by spreading the error across the full range".

**Table "maximum error" (Table 1 in the text), maximum |δ − δ̂| in pixels, noise-free; one α per estimator:**

| σ | Gaussian | CoM3 | CoM5 | CoM7 | Linear | Parabolic | BR2 | BR4 |
|---|---|---|---|---|---|---|---|---|
| 0.5 | 0.0 | 0.380 | 0.041 | 0.021 | 0.103 | 0.156 | 0.026 | 0.023 |
| 1.0 | 0.0 | 0.005 | 0.002 | 0.000 | 0.030 | 0.029 | 0.024 | 0.013 |
| 1.5 | 0.0 | 0.239 | 0.150 | 0.057 | 0.049 | 0.034 | 0.022 | 0.011 |
| α | 1.0 | 1.85 | 1.093 | 1.006 | 0.93 | 1.08 | 0.95 | 0.975 |

The text concludes that only Gaussian, CoM7, BR2 and BR4 are "reasonably insensitive to changes of α" (as printed; the table itself varies σ at a fixed α per estimator, so sensitivity to σ is presumably meant ?).

**(E10)** First-order model used for the bias (|δ| small):

$$f(n) = e^{-\frac{(n-\delta)^2}{2\sigma^2}} \cong \left(1 + \frac{n\delta}{\sigma^2}\right) e^{-\frac{n^2}{2\sigma^2}}$$

**(E11)** First-order "local estimates" (Table 2 in the text), transcribed **as printed**, with $q_k = e^{-k/(2\sigma^2)}$:

| Estimator | δ̂ as printed |
|---|---|
| Gaussian | α δ |
| Linear | α (δ/σ²) q1 / (1 − q1) |
| Parabolic | α (δ/(2σ²)) q1 / (1 − q1) |
| BR2 | α (2δ/σ²) q1 / (1 − q4) |
| CoM3 | α (2δ/σ²) q1 / (1 + 2 q4) |
| CoM5 | α (2δ/σ²) (q1 + 4 q4) / (1 + 2 q4 + 2 q4) |
| CoM7 | α (2δ/σ²) (q1 + 4 q4 + 9 q9) / (1 + 2 q1 + 2 q4 + 2 q9) |
| BR4 | α (2δ/σ²) (q1 + 2 q4) / (1 + q1 − q4 − q9) |

**Caution (derived here, not in source):** the CoM3 and CoM5 denominators appear to contain typographical errors. The model (E10) gives 1 + 2 q1 for CoM3 and 1 + 2 q1 + 2 q4 for CoM5, and only these corrected forms reproduce the slopes 1.01δ and ≈1.00δ quoted in the text. Do not copy the printed CoM3/CoM5 rows onto a page.

**Slopes at σ = 1.0 (the approximate value for the authors' sensor) with the α above (p13):**

| Gauss | CoM3 | CoM5 | CoM7 | Linear | Parabolic | BR2 | BR4 |
|---|---|---|---|---|---|---|---|
| 1.00δ | 1.01δ | 1.00δ | 1.00δ | 1.40δ | 0.83δ | 1.33δ | 1.17δ |

The source concludes that in the ideal, noise-free case "all but the linear and BR2 estimators are reasonably unbiased". (Derived here: evaluating the corrected (E11) forms gives 1.43 for Linear and 1.01 for CoM5, slightly different from the printed 1.40 and 1.00; the other six agree.)

Appendix 1 derives the Gaussian result (δ̂ ≅ αδ, using log(1±a) ≅ ±a) and the Linear result only.

(Derived here, not in source: a direct numerical evaluation of the estimators on point samples of (E8) reproduces the order of magnitude of the maximum-error table and its ranking, except that linear and parabolic swap at σ = 1.0; several entries differ, e.g. parabolic at σ = 1.0 gives 0.040 against the printed 0.029. The source does not state how the maximum was sampled.)

## Errors in the presence of noise (IV.C, p13-14; table p29)

**(E12)** Synthetic stripes with additive uniform noise, following Blais and Rioux:

$$s(m, x, \sigma, \beta) = e^{-\frac{(m-x)^2}{2\sigma^2}} + \beta n$$

m ∈ {−3,...,3} is the pixel-resolution peak position, x ∈ [−0.5, +0.5] the peak offset, σ ∈ [0.8, 1.8] the stripe width, n ∈ [0, 1] uniform random, β ∈ {0.0, 0.1, 0.25} the maximum noise magnitude. β was chosen after observing the sensor, "where the noise is about 1-5% of the peak intensity". (As printed; the tested β values extend to 0.25 of the unit peak.)

**(E13)** Measures: RMS error $\sqrt{\frac{1}{N}\sum (x_i - \hat x_i)^2}$ and maximum deviation $\max|x_i - \hat x_i|$, as functions of σ, with N = 10,000 samples. Curves are in Figures 5 and 6 (not available).

**Summed RMS error over σ = 0.8 to 1.8 in steps of 0.05 (Table 3 in the text).** These are sums over the σ values, not per-measurement errors in pixels.

| β | Gaussian | CoM3 | CoM5 | CoM7 | Linear | Parabolic | BR2 | BR4 |
|---|---|---|---|---|---|---|---|---|
| 0.00 | 0.00 | 3.71 | 1.36 | 0.31 | 0.87 | 0.49 | 0.39 | 0.24 |
| 0.10 | 1.07 | 3.90 | 1.86 | 1.32 | 1.36 | 1.23 | 0.93 | 0.77 |
| 0.25 | 2.49 | 4.25 | 2.67 | 2.63 | 2.62 | 2.61 | 2.12 | 1.86 |

Source's reading: CoM3 and CoM5 perform significantly worse than the others; CoM7's error at low stripe widths comes from intensities falling quickly away from the peak so that noise dominates; BR2 and BR4 perform well over a range of σ and β; "the Gaussian estimator has obvious benefits as the noise level or stripe width decreases". The source does not state whether the α weights were applied in the noise simulation.

## Experimental comparison on the sensor (VI.C, p18-19)

- Range images of accurately known planar surfaces; 100 stripes per image; stage step 0.2 mm; depth resolution kept much smaller than the expected error (0.1 mm); a least-squares plane fitted per data set and deviations recorded.
- Result (no numerical table): only CoM3 and CoM5 performed significantly worse. "Any difference between the other algorithms was dominated, in our equipment, by the magnitude of the periodic oscillation" (Figure 14).
- Cause given: variations in CCD sensor geometry and the different sampling frequencies of the CCD sensor and the frame buffer. The spatial frequency of the oscillation depended on the slope of the observed plane relative to the camera viewing direction.
- The oscillation makes the calibration grids slightly irregular (visible in Figure 3); the direct-calibration interpolation "seems to compensate satisfactorily". Section III.A attributes the irregularity to changes in the shape of the stripe profile as the stripe sweeps the CCD.
- Mitigation adopted: Gaussian detector with samples spaced by 2 pixels (g at i−2, i, i+2 instead of i−1, i, i+1; i the pixel-precision maximum). It reduced the spatial frequency of the oscillation by more than 50% and "was the algorithm finally adopted in our sensor".
- The source does not print the formula for the 2-pixel variant. (Derived here, not in source: for samples at spacing 2 the log-parabola vertex is i − (ln c − ln a)/(ln a + ln c − 2 ln b), i.e. the factor 1/2 of (E1) becomes 1.)

## Data consistency (Section V, p14-17)

**Failure mechanism (p14-15).** On specular surfaces a reflection of the stripe can be taken for the true stripe: a false point F is observed instead of the true point T, either because it is brighter or because the true point is hidden. Since all observed points are assumed to lie in the laser plane, a wrong height is recorded. In range images of a polished-aluminium block with holes this produces peaks and tilted false surfaces in place of holes; the tilt arises because as the stripe moves away from the wall the triangulated false position moves further from the true surface. More complex holes or combinations of specular surfaces produce more complex artifacts. Key observation (p4): specular reflections produce range values that depend on camera position.

Points that fail a constraint are eliminated.

1. **Illumination direction constraint.** Assumes the stripe illumination projects from fixed directions (orthographically or perspectively), so one beam cannot intersect the surface twice. Each beam projects to a curve (usually a line) in the sensor's image plane, which the stripe should meet in at most one point. If more than one point is observed, all are eliminated, since brightness does not identify the correct one on specular surfaces.
2. **Observable surface constraint.** Visible surface must face the observing sensor. **(E14)** A surface point $\vec P_\alpha(t)$ with local normal $\vec n_\alpha(t)$ is rejected if
   $$\vec n_\alpha(t) \circ (\vec P_\alpha(t) - \vec O_\alpha) > 0$$
   where $\vec O_\alpha$ is the origin of the camera reference frame. Independent of the number of cameras.
3. **Consistent surface constraint** (both cameras). **(E15)** Reject if
   $$|Z_L(t) - Z_R(t)| > \tau_d$$
   **(E16)** and reject if the normals from the two cameras disagree,
   $$\vec n_L(t) \circ \vec n_R(t) < \tau_n$$
   τ_d and τ_n are chosen from the noise statistics of true range images (no values given). τ_n may need careful setting, since normals depend on first derivatives of the data and are more affected by noise.
4. **Unobscured-once-viewed constraint** (two cameras). A point seen by only one camera must be explained by a valid point that obscures it from the other camera. Points visible to one camera, not obscured relative to the other, yet not observed by it, are likely spurious and are removed.

## Scanning and model acquisition (Sections II and VII, p5, p19-23)

Range images are built by translating the object through the static light plane (the calibration block is advanced on the same platform). The source gives no procedure for calibrating the direction of the motion axis.

Section VII sketches automatic CAD-like model acquisition from several viewpoints:

- Two representations: symbolic surface patches and a B-spline model.
- Single view (VII.A): depth and orientation discontinuities used as weights for diffusion smoothing; segmentation by sign of mean and Gaussian curvature; viewpoint-invariant biquadratic patches, expanded to pixels within 3σ (σ = 0.15 mm) of the surface; boundaries fitted with polylines and conics. A third-order B-spline on a regular control grid, background and noise points removed first; a 50x50 sampling approximates the example casting to a maximum error of 0.8 mm.
- View registration (VII.B): interpretation-tree matching of surface patches, least-squares pose, then iterated extended Kalman filter for the pose uncertainty. Accuracy within about 1σ of the range-data noise if three or more linearly independent planar surfaces are extracted reliably; otherwise, using biquadratic surfaces about patch centroids, translation accuracy falls to about 5 mm. Rotational accuracy generally within 1 degree.
- Refinement (VII.C): ICP on the spline model. 2-D tests suggest a convergence region of about 25% of pose space; a less complete test indicates convergence with up to 90 degrees of initial rotation error. Non-convergence does occur.
- Merging (VII.D): single-view descriptions merged into one reference frame (Figure 17).

## Accuracy figures and their conditions

**Direct calibration, known planes, both cameras (VI.A, p17-18; table p29, Table 4 in the text).** All in mm; δz is the quantization step using 256 levels; e mean error, σ_e its standard deviation, e_a mean absolute error, σ_ea its standard deviation. The number after the material is the height in mm.

| surface type | δz | e | σ_e | e_a | σ_ea |
|---|---|---|---|---|---|
| matt black, 50 | 0.0013 | −0.160 | 0.095 | 0.167 | 0.095 |
| red paint, 50 | 0.0043 | 0.126 | 0.106 | 0.154 | 0.061 |
| anodized black, 100 | 0.0236 | −0.096 | 0.079 | 0.100 | 0.074 |
| polished alum., 100 | 0.0029 | 0.066 | 0.147 | 0.132 | 0.093 |

- Comparable accuracies with each camera individually.
- Error magnitude stayed constant across the field of view, whereas with the authors' previous model-based calibration it increased towards the periphery (no numbers for the previous calibration).
- Sample counts per plane are not stated.
- Headline figure (p5): accuracy and repeatability "currently in the order of 0.15mm". No separate repeatability experiment is reported.

**Consistency tests (VI.B, p18).** Polished aluminium block; hole diameters 18 mm (larger) and 14 mm (smaller), depths 9 to 13 mm. Qualitative result (Figure 13): "dramatic rejection" of spurious values; some true points also removed, giving a more ragged surface; remaining heights correct; enough data to estimate the depth of all holes. No rejection rates are given.

**Figures quoted from other work:** Saint-Marc et al. [27] 0.25 mm depth accuracy, small objects at about 0.5 m (p1); Blais and Rioux [5] about 0.3 pixel, "standard deviation of RMS error" (p3); Harding [22] aiming at 1/3,000 over 1-30 cm depth fields of view (p3).

# Claimed contributions

From Section VIII (p23-24), with the Section I statement that the main contributions "focus on calibration, stripe detection and measurement consistency" (p2).

- C1: a direct calibration method for small-workspace sensors that "is not limited by model inadequacies, and proves simple, practical, and capable of producing very good accuracy" (p24).
- C2: consistency tests that "can improve dramatically range measurements in the presence of highly reflective surfaces and holes" and eliminate most wrong measurements from spurious reflections (p24).
- C3: a comparative analysis of sub-pixel stripe detectors (p24).
- C4: illustration of the sensor in automatic acquisition of shape models from multiple range images (p24).

# Assumptions

1. Every observed stripe point lies in one static light plane (hard; reflections that violate it give wrong heights, Section V).
2. Camera, light plane and stage geometry are unchanged between calibration and acquisition (implied by the look-up-table method; not discussed in the source).
3. The calibration block's geometry is accurately known and the grid covers the workspace densely enough for linear interpolation (hard outside the calibrated workspace: tables are defined "within the calibrated workspace").
4. The stripe cross-section is approximately Gaussian (soft; the source says it is not exactly so in practice).
5. Stripe roughly along the image y axis, so that the scan along x crosses its width.
6. Background intensity is subtracted before stripe location.
7. The illumination projects from fixed directions (for consistency test 1).
8. Consistency thresholds reflect the noise of true range images.
9. For view registration, views overlap (Section VII.B).

# Failure regime

- **Specular surfaces and holes:** secondary reflections brighter than, or replacing, the true stripe give false peaks and whole false surfaces (Section V).
- **Occlusion:** surface areas invisible to both cameras give no data; two opposing cameras limit but do not remove this (p6, p9).
- **Periodic sub-pixel oscillation:** from CCD geometry and the CCD / frame-buffer sampling mismatch; frequency depends on surface slope; it dominated the differences between the better peak detectors (p18-19).
- **Non-ideal stripe imaging:** pixel area integration, gaps between sensor pads, internal pad structure and non-uniform pad sensitivity distort the Gaussian profile (p5-6).
- **Small-support centroid:** CoM3 and CoM5 are significantly worse in simulation and on the sensor.
- **Consistency filtering side effect:** some true points are removed (p18).
- **Not discussed in the source:** laser speckle, reflectance (albedo) edges across the stripe, saturation, and ambient light beyond the constant background level.

# Numerical sensitivity

- Sub-pixel accuracy drives 3-D accuracy (p3); 1 mm vertically is less than one pixel (p6), so the reported 0.1-0.17 mm mean absolute errors correspond to a fraction of a pixel (the source gives no pixel-unit figure for them).
- Estimator error depends on stripe width σ and noise magnitude β (tables above). Weights α tuned for one σ are not necessarily optimal for another (p13).
- Depth quantization was set well below the expected error in the detector experiment to avoid masking it (p18).
- Surface normals used in consistency test 3 are first derivatives of noisy data, so τ_n is sensitive (p16-17).
- Look-up entries are (X, Y, Z) floating-point values at integer pixels; storage motivates not going finer (p8).

# Applicability

- Use when: a small workspace (about 15 cm cube here) can be calibrated with a known target moved by the scanning stage, and one does not want to model cameras, lenses and light plane. The authors frame the method as one for "small-workspace sensors" (p24).
- Don't use when: (not stated by the source). Derived here, not in source: the tables are tied to the calibrated workspace and rig geometry, so a change of either needs recalibration.
- Compared against: model-based calibration (qualitatively, plus the remark that the previous model-based calibration had error increasing towards the periphery); among peak detectors: Gaussian, CoM3/5/7, linear, parabolic, BR2, BR4.

# Stated relations

The report's positioning is toward works that are not in the Atlas or in `docs/papers/index.yaml`, apart from the general use of camera models.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| pinhole-camera-model | Model-based calibration requires "a valid closed-form model of the sensor components and basic phenomena" (§I) | none (Rule B) | high | Context only: direct calibration avoids the camera model; no method page to relate. |
| camera-distortion-models | "The higher the measurement accuracy required, however, the more phenomena the model must include (e.g. lens distortion, image center, scale factor)" (§I) | none (Rule B) | high | Context only. |

Other positioning, named in prose: Saint-Marc et al. [27] (similar static-plane scanner, turntable motion, reported 0.25 mm; this work reports about 0.15 mm, under different conditions); Shamma and Whitney [29] (direct calibration "reminiscent of" black-box inverse calibration of robot manipulators); Blais and Rioux [5] (source of the BR filters and of the noise model); Naidu and Fisher [25], BMVC 1991 (further details of the peak-detector comparison).

# Connections

- Builds on: Naidu and Fisher, BMVC 1991 (ref [25]); Blais and Rioux 1986 (ref [5]). Neither is in the index.
- Related in index (not cited by this report; link inferred here from authors and topic): `fisher1996-subpixel-peak`, a comparison of sub-pixel peak detectors by Fisher and Naidu.
- Enables: (not stated).

# Atlas update plan

## NEW: laser-triangulation
Type: concept
Category: geometry (suggested `domain`)
Primary source: to be chosen by the page author; this note supports the direct-calibration, stripe-location, consistency and scanning material, not the triangulation equations.

Definition
- Static laser light plane plus camera(s); stripe = intersection of the plane with the surface; a full range image is obtained by moving the object linearly through the plane (§I, §II).
- Knowing that a point lies in the light plane gives a one-to-one map from a sub-pixel image point to a 3-D point (§III.C).

Mathematical Description
- Two calibration routes: model-based (camera pose and intrinsics plus light-plane position, back-projection onto the plane) versus direct (look-up tables from a measured grid) (§I, §III). Explicit ray-plane equations must come from another source.
- Direct calibration: stepped block (145 steps, 2 mm x 1 mm, 20 slices), stripe centres to sub-pixel, inversion and least-squares linear interpolation (>= 5 points) to a per-pixel table, linear interpolation at run time.
- Peak detectors (E1)-(E7) with what each assumes.
- Bias table at σ = 1.0 with the stated α weights; do not copy the printed CoM3/CoM5 first-order formulas.

Numerical Concerns
- Noise simulation (E12) and summed-RMS table; label it as a sum over σ.
- CoM3/CoM5 weak; Gaussian exact in the noise-free point-sampled Gaussian model; BR2/BR4 lower summed RMS than Gaussian at β = 0.1 and 0.25.
- Periodic oscillation from CCD geometry and frame-buffer resampling; spatial frequency depends on surface slope; samples spaced 2 pixels reduced that frequency by more than 50%. State as observed on 1994-era analogue-video hardware.
- Specular reflections and the four consistency tests (E14)-(E16); occlusion and the two-camera arrangement.
- Speckle and reflectance edges are not covered by this source.

Where it appears
- Surface range scanning; input to surface segmentation and multi-view model acquisition (§VII); inspection (§VIII).
- Accuracy example: about 0.15 mm on a 15 cm workspace, cameras about 1 m away, known planes of four materials.

References
- Cite as the 1998 journal article, and say that locations refer to the 1994 report version.

# Provenance

All page numbers are the printed pages of the report version (see Setting). PDF pages were rendered and read for every equation, table and constant listed.

| Item | Location |
|---|---|
| Version, title | Title page p0; `docs/papers/index.yaml` for report number DAI RP 719 (not printed in the cached PDF) and journal metadata |
| Related sensors, 0.25 mm figure | §I, p1-2 |
| Model-based vs direct calibration | §I, p2-3 |
| Saint-Marc stripe, Harding 1/3,000, Blais-Rioux 0.3 pixel | §I, p3 |
| Specular problem, matte coating, 100 µm remark | §I, p4 |
| 0.15 mm headline | §I, p5 |
| Hardware, stage, laser, cameras | §II, p5-6 |
| Calibration block and Stage 1 | §III.A, p6-7 |
| Stage 2 tables, 15 minutes / 140 levels | §III.B, p7-8 |
| Run-time lookup, fusion, speed | §III.C, p8-9 |
| Background level, E1, E2 | §IV, p10 |
| E3, E4, E5, E6 (g4, g8) | §IV, p11 |
| g2, E7, E8 | §IV and §IV.A, p12 |
| E9, discussion of the maximum-error table | §IV.A, p13 |
| Bias slopes | §IV.B, p13 |
| E12, E13, noise discussion | §IV.C, p13-14 |
| Specular geometry and test 1 | §V, p14-16 |
| E14-E16, tests 2-4 | §V, p16-17 |
| Accuracy text; consistency results | §VI.A, p17-18; §VI.B, p18 |
| Detector experiment, oscillation, 2-pixel Gaussian | §VI.C, p18-19 |
| Model acquisition | §VII, p19-23 |
| Conclusions and contributions | §VIII, p23-24 |
| E10, Gaussian and Linear bias derivations | Appendix 1, p28 |
| Maximum-error table, summed-RMS table, accuracy table, E11 | p29 (uncaptioned; numbering 1, 3, 4, 2 inferred from the text references) |

Uncertain items: unit of the stage repeatability ("2 µsteps"); intended variable in the "insensitive to changes of α" sentence; whether α was applied in the noise simulation (not stated); 140 versus 145 height levels (both printed).

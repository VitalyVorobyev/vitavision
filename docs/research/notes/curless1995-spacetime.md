---
paper_id: curless1995-spacetime
title: "Better optical triangulation through spacetime analysis"
authors: ["B. Curless", "M. Levoy"]
year: 1995
url: https://doi.org/10.1109/iccv.1995.466772
created: 2026-12-26
relevant_atlas_pages: []
---

# Setting

Active optical triangulation range scanning. A structured illuminant (point, stripe, multi-point or multi-stripe; the paper analyses and tests a Gaussian-profile laser, the experiments a laser stripe) is imaged by a linear or 2D sensor. The location of the centre of the imaged pulse corresponds to a line of sight that intersects the illuminant in exactly one point, which gives a depth. Shape is acquired by translating or rotating the object through the beam, or by scanning the beam across the object (§1).

Geometry (Fig. 1): $\theta$ is the triangulation angle (between illumination and viewing directions); $\alpha$ is the tilt of the sensor plane needed to keep the laser plane in focus.

- Input of the proposed method: the time sequence of sensor images recorded during a scan, not one image per range sample (§3, §4.2).
- Output: range points $(x_o, z_o)$, with a width and a peak amplitude per fitted Gaussian; the peak amplitude also gives an intensity image registered to the range image (§3.2, §4.2).

The source gives no camera model beyond an (idealised) orthographic sensor, no light-plane equation, and no calibration procedure. "Calibration errors" appear only in the list of remaining error sources (§5.5). §4.2 says the local triangulation angle and the sample spacings in depth and lateral position were determined for the region of the field of view used, without saying how.

# Core idea

A range value taken from a single imaged pulse (mean, median or peak on one scanline) is correct for a perfectly planar surface but is generally wrong whenever the surface perturbs the shape of the imaged illuminant (§2). As the object moves through the illuminant, a fixed surface point traces the illuminant's profile *over time* along a constant line of sight (§3.1). Stack the successive sensor scanlines as the columns of a "spacetime image" (row direction: time, equivalently lateral position; column direction: sensor position, equivalently depth): the response of one surface point is a Gaussian running along a tilted line, whose angle and width depend only on the scanner parameters and whose mean is at the true range point (§3.2). Computing the pulse statistics along these tilted lines, instead of along scanlines, therefore decouples range from surface orientation, BRDF and neighbouring surface elements, in theory completely (§3.2).

## Derivation (§3.2, Fig. 6)

A differential surface element translates:

$$\vec p(t) = \vec p_o + t\,\vec v \qquad (1)$$

with $\vec p_o = (x_o, z_o)$ and, for simplicity, $\vec v = (-v, 0)$.

Radiance reflected to the sensor under a unidirectional Gaussian laser of width $w$ and power $I_L$:

$$L(\vec p(t), \hat\omega_S) = f_r(\hat\omega_L, \hat\omega_S)\,|\hat n\cdot\hat\omega_L|\,I_L\, e^{\frac{-2(x_o - vt)^2}{w^2}} \qquad (2)$$

$f_r$ is the BRDF of the point, $\hat n$ the element normal, $\hat\omega_L$ the illumination direction, $\hat\omega_S$ the view direction.

Projection onto the sensor, as printed:

$$s = (x_o - vt)\cos\theta - z_o\sin\theta \qquad (3)$$

Irradiance on the sensor as a function of time and sensor position, as printed:

$$E_S(t, s) = f_r(\hat\omega_L, \hat\omega_S)\,|\hat n\cdot\hat\omega_L|\,I_L\, e^{\frac{-2(x_o - vt)^2}{w^2}}\;\delta\big(s - (x_o - vt)\cos\theta - z_o\sin\theta\big) \qquad (4)$$

(?) Derived here, not in source: the sign of the $z_o\sin\theta$ term differs between Eq. 3 and Eq. 4. Eq. 4 and Eq. 6 agree with each other; substituting Eq. 3 literally into a delta function would give $+\,z_o\sin\theta$ inside it.

Reflectance coefficient:

$$\beta \equiv f_r(\hat\omega_L, \hat\omega_S)\,|\hat n\cdot\hat\omega_L| \qquad (5)$$

With $x = vt$ (relative $x$-displacement during the scan) and $z = s/\sin\theta$ (relation between sensor coordinate and depth along the centre of the illuminant):

$$E_S(x, z) = \beta I_L\, e^{\frac{-2(x - x_o)^2}{w^2}}\;\delta\big((x - x_o)\cos\theta + (z - z_o)\sin\theta\big) \qquad (6)$$

This is a Gaussian along a tilted line in the spacetime image. The paper states that the tilt angle is $-\theta$ with respect to the $z$-axis and that the width of the Gaussian along the line is

$$w' = w/\cos\theta \qquad (7)$$

(also labelled in Fig. 7). The peak value is $\beta I_L$ (Fig. 7 labels it $\rho I_L$) and the mean along the line is at $(x_o, z_o)$.

(?) Derived here, not in source: parametrising the support of the delta in Eq. 6 by arc length $\ell$ gives $|x - x_o| = \ell\sin\theta$, hence a width of $w/\sin\theta$ along the line in $(x, z)$ coordinates, not the $w/\cos\theta$ of Eq. 7. A concept page should not quote Eq. 7 without resolving this.

## Algorithm (§4.2)

1. Perform the range scan and capture the spacetime images (one per sensor scanline; stacked over scanlines they form a spacetime volume).
2. Rotate the spacetime images by $-\theta$ so that the Gaussians are vertically aligned.
3. Find the statistics of the Gaussians in the rotated coordinates.
4. Rotate the means back to the original (global) coordinates.

With different sampling spacings $\tau_x$ (lateral) and $\tau_z$ (depth), the rotation angle $\theta$ is obtained from the triangulation angle $\theta_T$ by

$$\tan\theta = \frac{\tau_z}{\tau_x}\tan\theta_T \qquad (8)$$

(here $\theta$ is the image rotation angle, not the triangulation angle of Eqs. 3–7).

- Step 3 estimator of choice: least-squares fit of a parabola to the logarithm of the data. Direct Gaussian fitting by Levenberg-Marquardt gave "substantially the same" results. The source does not state the fit window, weighting or background handling.
- Reliability: each fit gives mean (the range point), width and peak amplitude. Widths far from the expected value and peak amplitudes near the sensor noise floor mark unreliable data, which may be down-weighted or discarded in later processing; in this paper they are discarded.
- Paths of surface points may in general cross scanlines and the analysis must follow them. For the system used, the illuminant is narrow and the perspective weak enough that paths essentially stay within scanlines, so each spacetime image is processed separately.
- Resampling: the sampled spacetime volume can be reconstructed into a continuous function and resampled (magnified) before the range imaging steps, giving a denser range grid based directly on the imaged reflections.

## Peak detectors discussed: assumptions and reported behaviour

| detector | where | what it assumes / reported behaviour |
|---|---|---|
| Mean, median or peak of one imaged pulse (conventional) | §2 | The statistic maps to the centre of the illuminant. Correct when the surface is perfectly planar; generally inaccurate whenever the surface perturbs the illuminant's shape (§2); the abstract also requires uniform reflectance and an incoherent source. |
| Scanline mean (baseline of §2.2 and §5) | §2, §5 | Systematic errors at reflectance steps, corners and other shape variation. Averages out speckle better than peak detection (§5.4). |
| Peak detection, or a method similar to it (Cyberware hardware) | §5.4 | "Especially susceptible to speckle noise, because it extracts a range point based on a single value or small neighborhood of values on a noisy curve." |
| Spacetime log-parabola / Gaussian fit | §3, §4.2 | Gaussian illuminant profile in the derivation; constant $\beta$ per point during its pass through the illuminant (see Assumptions). |

# Claimed contributions

The paper has no enumerated contribution list; the claims below are taken from the abstract, the end of §1 and §6.

- C1: Standard range extraction from optical triangulation is accurate only for planar objects of uniform reflectance under incoherent illumination; curved, discontinuous and variably reflective surfaces cause systematic distortions, and coherent light adds speckle (Abstract, §2).
- C2: A ranging method based on the time evolution of the structured-light reflections, "spacetime analysis", that corrects for these artifacts with existing technology (Abstract, §3). §6 qualifies: it does not completely eliminate range artifacts in practice but reduced them in all experiments conducted.
- C3: The peak-in-time principle generalises to other scanning geometries (§1, §3.3).
- C4: Experimental evidence that speckle behaves in a way that allows its distorting effect to be reduced (§1, §3.4, §5.3).
- C5: Implementation with a commercial laser stripe scanner and a video digitiser, with a significant improvement in range accuracy (§1, §4, §5).

# Assumptions

Base derivation (§3.2):

1. Laser with a unidirectional Gaussian radiance profile.
2. Surface element translating with velocity $(-v, 0)$.
3. Orthographic sensor.

Generalisation to other geometries (§3.3), conditions that keep $\beta$ constant:

4. The illuminant direction is constant over the path of each range point.
5. The sensor is orthographic.
6. The motion is purely translational. Speed need not be constant, only direction; known speed variations can be corrected by warping the spacetime image.
7. The illumination need only be directional; coherent or incoherent light of any pattern is acceptable.

Soft relaxations (§3.3), valid if $\beta$ does not vary appreciably for each point as it passes through the illuminant:

8. A perspective sensor is suitable if viewing directions change little for neighbouring points inside the illuminant ("local orthography"; reported to work very well in practice).
9. A rotational motion component is tolerated if the radius of curvature of the point path is large relative to the beam width.

Practical:

10. All camera frames of the scan can be recorded; most commercial triangulation systems discard each CCD image after use (§4.2).

# Failure regime

## Error sources of single-pulse triangulation (§2.1, Fig. 2)

The imaged illuminant is perturbed when:

- the surface reflectance varies: a reflectance step yields range points off the surface (Fig. 2a);
- the surface geometry deviates from planarity: at a corner (Fig. 2b), or at a shape discontinuity with respect to the illumination (Fig. 2c), where the illuminant centre does not strike any surface and the correct answer would be no range value;
- the light path to the sensor is partially occluded (Fig. 2d), an error very similar to 2c;
- the surface is rough enough relative to the wavelength to produce laser speckle: random path-length variations give a random interference pattern, so the imaged pulse carries noise that causes range errors even on a planar target.

The first three occur even for an ideal system with infinite sensor resolution and perfect calibration (§2.1).

## Computed error magnitudes for mean analysis (§2.2, Figs. 3–4)

Conditions: ideal triangulation system, single Gaussian illuminant, beam width $w$ = distance from beam centre to the $e^{-2}$ point of the irradiance profile, all distances divided by $w$. These are computed, not measured.

- Reflectance step (Fig. 3, maximum deviation from planarity over $w$, reflectance ratio 1 to 10): error grows with the step ratio and with decreasing $\theta$. At ratio 10, read from the plot, approximately 2.6 ($\theta = 10^\circ$), 1.3 ($20^\circ$), 0.9 ($30^\circ$), 0.7 ($40^\circ$). Zero at ratio 1.
- Smaller triangulation angles reduce missing data from sensor occlusion but give larger range errors, because sensor mean positions are converted to depth through a division by $\sin\theta$.
- Corner (Fig. 4, shortest distance between the computed data and the exact corner point over $w$; illumination bisects the corner angle): approximately 1.33 at $60^\circ$, 0.79 at $90^\circ$, 0.46 at $120^\circ$, 0 at $180^\circ$ (read from the plot). Sharper corners compress one side of the imaged Gaussian more, shifting the mean and placing the triangulated point behind the corner. $\theta$ has little effect here: the $1/\sin\theta$ factor is offset almost exactly by the smaller left/right pulse compression imbalance.

## Beam narrowing as a remedy (§2.2)

Narrowing the beam and raising sensor resolution would reduce these errors, but diffraction limits how narrow a Gaussian beam can be focused. Axicons give tighter focus, but the refracted beam has a zeroth-order Bessel cross-section with side-lobes of non-negligible irradiance whose influence on triangulation is not well documented.

## Speckle under spacetime analysis (§3.4)

- Empirically, on the authors' scanner, the image of the speckle moves as the surface moves. Streaks in the spacetime image of a uniform-reflectance object (Fig. 8b) are tilted along the direction of the spacetime analysis: speckle appears to adhere to the surface and behaves as a noisy reflectance variation.
- The paper presents this as empirical; a proper analysis (scalar diffraction theory for a rough translating surface under coherent Gaussian illumination) is left open.
- Speckle is noted as a fundamental limit to laser range triangulation accuracy in prior work, reducible with known speckle reduction techniques (§1).

## Limits of the spacetime method

- Optics and sensor filtering/sampling limit the separation of neighbouring points: in Fig. 8d extracted edges extend slightly beyond their true bounds, attributed to blur of the edge cut-offs into neighbouring spacetime pixels, which produces additional range values (§3.2).
- Remaining error sources listed in §5.5: CCD noise, finite sensor resolution, optical blurring and electronic filtering, quantization errors, calibration errors, surface-surface inter-reflections; plus some electronic artifacts of the Cyberware scanner.
- §5.5 states that with traditional extraction, raising sensor resolution and reducing filtering alone will not significantly increase tolerance to reflectance and shape changes.

# Numerical sensitivity

- Depth is recovered from sensor position by $z = s/\sin\theta$, so a given error in the located pulse centre produces a larger depth error at smaller $\theta$ (§2.2, §3.2).
- The spacetime rotation angle depends on the local triangulation angle and on both sample spacings (Eq. 8); the authors determine it for the given scanning rate and region of the field of view (§4.2).
- Derived here, not in source: the Gaussian of Eq. 2, $e^{-2x^2/w^2}$, has standard deviation $\sigma = w/2$.

# Applicability

- Use when: the whole frame sequence of a scan can be stored and processed; the motion is (locally) a translation in a constant direction and the viewing directions vary little across the illuminant; surfaces have reflectance steps, corners, depth discontinuities or speckle-producing roughness.
- Don't use when: only single images are available, or $\beta$ changes appreciably while a point crosses the illuminant (§3.3).
- Compared against: per-scanline mean analysis of the captured frames; the Cyberware scanner's own hardware output (tractor example only).

## Experimental setup (§4.1)

- Cyberware MS platform scanner: laser stripe, CCD camera at $30^\circ$ to the laser plane; the platform translates or rotates the object.
- Laser width varies from 0.8 mm to 1.0 mm over a field of view of approximately 30 cm in depth and 30 cm in height; each CCD pixel images roughly 0.5 mm by 0.5 mm of the laser plane.
- Video frames captured with an Abekas A20 digitizer and A60 digital video disk, 486 by 720 frames at 30 Hz; approximately the resolution of the range camera, but a resampling of the reconstructed CCD output.

## Measured results (§5)

All on the setup above. The source reports no repeat counts or uncertainties. Values "from plot" are approximate readings.

| experiment | conditions | scanline mean | spacetime | location |
|---|---|---|---|---|
| Reflectance step | planar cards, steps about 1:1 to 10:1 (text; the last plotted point is at about 12), scanned at $30^\circ$, roughly facing the sensor; maximum deviation from planarity | from plot: about 0.14 mm (ratio 1) rising to about 0.70 mm (ratio about 12) | from plot: about 0.06 mm rising to about 0.12 mm | §5.1, Fig. 9 |
| Reflectance, summary | as above | — | "up to 85% reductions in range errors" | §5.1 |
| Printed word on planar sheet | qualitative | characters appear embossed in the geometry | much more planar surface | §5.1, Fig. 10 |
| Corners | sharp edges of machined, white-painted aluminium wedges abutted; distance to corner | from plot: about 0.50, 0.36, 0.25, 0.18 mm at about $107^\circ$, $115^\circ$, $131^\circ$, $152^\circ$ | from plot: about 0.33, 0.20, 0.14, 0.09 mm | §5.2, Fig. 11 |
| Depth discontinuity ("edge curl") | two 4 mm paper strips at $30^\circ$ (roughly facing the sensor) | average curl length 1.1 mm | approximately 0.35 mm | §5.2, Fig. 12 |
| Raised lettering | plastic label ribbon, letters approx. 0.3 mm high | barely visible | legible | §5.2, Fig. 13 |
| Speckle | planar surfaces; planes fitted to range points | — | 30–60% reduction in average deviation from planarity | §5.3 |
| Model tractor | qualitative; hardware output, mean analysis, spacetime, spacetime with 3X interpolation | hardware output particularly noisy; mean analysis smoother | sharper features, less jagged depth discontinuities with 3X interpolation | §5.4, Fig. 14 |

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| (not registered) | "This method of peak detection is very similar to the one presented in this paper" (§1) | none (target not registered) | — | Kanade, Gruss and Carley, VLSI rangefinder (ICRA 1991): peaks in time for a stationary sensor whose pixels view fixed points. The paper adds that those authors do not indicate the design addresses these problems, and that the principle generalises to other scanning geometries. |
| (not registered) | two imaged pulses differing in position or wavelength are "sufficient to overcome the reflectance errors, though some restrictive assumptions are necessary for the case of differing wavelengths" (§1) | none (target not registered) | — | Mundy and Porter (1987), reflectance correction. |
| (not registered) | "The standard methods for extracting range data from optical triangulation scanners are accurate only for planar objects of uniform reflectance illuminated by an incoherent source." (Abstract) | none (target not registered) | — | Refers to single-pulse mean, median or peak statistics as a class, not to one registered work. |

# Connections

- Builds on: none of the cited works is registered in `docs/papers/index.yaml`.
- Enables: —
- Refutes / supersedes: —

# Atlas update plan

## NEW: laser-triangulation

Type: concept
Primary source: one of several sources for this page.

- Definition: illuminant plus sensor at a triangulation angle $\theta$; the centre of the imaged pulse defines a line of sight that meets the illuminant in one point; shape by translating/rotating the object or sweeping the beam (§1, Fig. 1). Sensor tilt $\alpha$ keeps the laser plane in focus (Fig. 1).
- Mathematical Description: orthographic idealisation $z = s/\sin\theta$ along the illuminant centre (§3.2); Gaussian illuminant $e^{-2x^2/w^2}$ with $w$ the $e^{-2}$ half-width (§2.2, Eq. 2); spacetime image model (Eq. 6): each surface point is a Gaussian along a tilted line, mean at $(x_o, z_o)$, peak $\beta I_L$; rotation angle for anisotropic sampling (Eq. 8). Do not carry over Eq. 7 or the sign in Eq. 3 without resolving the (?) items above. The source gives no perspective light-plane geometry and no plane or direct calibration method; these need other sources.
- Numerical Concerns: single-frame mean/median/peak are exact for planar, uniform surfaces only; computed bias magnitudes in units of $w$ for reflectance steps and corners (Figs. 3–4); $1/\sin\theta$ amplification versus occlusion trade-off (§2.2); log-parabola least squares versus Levenberg-Marquardt Gaussian fit substantially the same in the spacetime setting (§4.2); peak detection more speckle-sensitive than the mean (§5.4); reject fits by width and amplitude (§4.2).
- Numerical Concerns (error sources): reflectance edges, corners, shape discontinuities, sensor occlusion, speckle (§2.1, Fig. 2); diffraction limit on beam narrowing (§2.2); CCD noise, sensor resolution, blur/filtering, quantization, calibration, inter-reflections (§5.5).
- Where it appears: scanning motion section: spacetime analysis as the multi-frame alternative to per-frame stripe extraction, with its conditions (constant illuminant direction, translation in constant direction, orthographic or locally orthographic sensor) (§3.3); speckle moving with the surface is an empirical observation (§3.4).
- References: B. Curless and M. Levoy, "Better optical triangulation through spacetime analysis", ICCV 1995.

# Provenance

- Geometry, $\theta$, $\alpha$: §1, Fig. 1 (p. 1).
- Related work statements: §1 (p. 1).
- Conventional statistics and their planarity condition: §2 (pp. 1–2).
- Error list and speckle mechanism: §2.1, Fig. 2 (p. 2).
- Beam width definition, computed errors, beam-narrowing limits: §2.2, Figs. 3–4 (pp. 2–3).
- Spacetime intuition: §3.1, Fig. 5 (pp. 2–3).
- Eqs. 1–4: §3.2, Fig. 6 (p. 3). Eqs. 5–7, Fig. 7: §3.2 (p. 4). Equations checked against renderings of the PDF pages.
- Generalisation conditions: §3.3 (p. 4). Speckle: §3.4, Fig. 8b (pp. 4–5).
- Hardware: §4.1 (pp. 4–5). Algorithm, Eq. 8, estimator, reliability, resampling: §4.2 (p. 5).
- Results: §5.1–5.4, Figs. 8–14 (pp. 5–8); plot values are approximate readings of Figs. 3, 4, 9, 11.
- Remaining errors: §5.5 (p. 7). Conclusion and future work: §6 (p. 7).
- Page numbers are PDF page numbers of the cached file.

---
paper_id: fisher1996-subpixel-peak
title: "A comparison of algorithms for subpixel peak detection"
authors: ["R. B. Fisher", "D. K. Naidu"]
year: 1996
url: https://homepages.inf.ed.ac.uk/rbf/PAPERS/peaktest.pdf
created: 2026-12-26
relevant_atlas_pages: [pinhole-camera-model]
---

# Setting

Locating the peak of an imaged line or light stripe to subpixel accuracy, with a laser-stripe triangulation range sensor as the motivating application (§1, §2). Page numbers below are PDF pages of the cached 24-page copy, not the Springer pagination.

**Sensor used (§2, Fig. 2).** The object sits on a platform on a linear micro-stepper under software control. The platform moves in small increments under a stationary laser stripe; at each step a pair of images is taken by two cameras on either side of the object. Each step yields one slice of range values, and the slices are accumulated into a range image. The working volume is 20 cm on a side and each pixel images about 1 mm² of the scene (§1).

**Image geometry (§2).** The stripe appears as a nearly vertical curve, so each scan line is processed left to right across the stripe width. The peak's subpixel position is the x-coordinate; the y-coordinate is the scan-line index.

**3D reconstruction (§2).** The image coordinates of the peak are converted to 3D using "the known projective transform between the camera model and the real world in conjunction with the known 3D equation of the stripe plane". The source gives no camera-model equation, no calibration procedure and no triangulation formula.

**Input to the detectors (§3).** 1D intensity samples f along a scan line, with the background intensity subtracted. x is the pixel of the observed peak reading; the true peak is at x + δ and the estimate is δ̂. Values are usually integers in 0–255 (§3.1). Output: δ̂ in pixels.

# Core idea

The stripe image must cover more than one pixel, and the spread of intensities across it follows some distribution that an interpolator can exploit (§1). Eight estimator variants from five families are compared: Gaussian, centre of mass (CoM3, CoM5, CoM7), linear interpolation, parabolic, and Blais–Rioux linear filters (BR2, BR4). The paper compares them by noise-free synthetic maximum error, first-order bias analysis, additive-noise simulation, a saturation simulation, and measurements on three test objects.

## Detector formulas and assumed profiles (§3)

**Gaussian (§3.1, p. 3).** Three highest contiguous values; assumes the observed peak shape is a Gaussian profile. The paper justifies this by the incident light being nearly Gaussian, and states that the real distribution will differ because of pixel integration over its field of view, gaps between sensor pads, internal pad structure and unequal pad sensitivity.

    δ̂ = (1/2) · [ln f(x−1) − ln f(x+1)] / [ln f(x−1) − 2 ln f(x) + ln f(x+1)]

The logarithm can be done by table lookup for 0–255 integers. The authors state they found no previous reference to this form.

**Centre of mass (§3.2, p. 4).** The source states that it "also assumes" a Gaussian spread of intensity across the stripe.

    CoM3: δ̂ = [f(x+1) − f(x−1)] / [f(x−1) + f(x) + f(x+1)]

    CoM5: δ̂ = [2f(x+2) + f(x+1) − f(x−1) − 2f(x−2)]
              / [f(x−2) + f(x−1) + f(x) + f(x+1) + f(x+2)]

    CoM7: δ̂ = [3f(x+3) + 2f(x+2) + f(x+1) − f(x−1) − 2f(x−2) − 3f(x−3)]
              / [f(x−3) + f(x−2) + f(x−1) + f(x) + f(x+1) + f(x+2) + f(x+3)]

Variants that use all points along the raster line also exist (§3.2, citing [6]).

**Linear interpolation (§3.3, p. 4).** Assumes a linear relationship for the intensity spread before and after the peak; uses the three highest values.

    if f(x+1) > f(x−1):  δ̂ = (1/2) · [f(x+1) − f(x−1)] / [f(x) − f(x−1)]
    else:                δ̂ = (1/2) · [f(x+1) − f(x−1)] / [f(x) − f(x+1)]

**Parabolic (§3.4, pp. 4–5).** From a Taylor expansion of the intensity about the peak:

    f′(x+δ) = 0 = f′(x) + δ f″(x) + O(δ²)
    δ ≐ −f′(x) / f″(x)

With discrete derivatives:

    δ̂ = (1/2) · [f(x−1) − f(x+1)] / [f(x+1) − 2f(x) + f(x−1)]

The source notes this is also the result of fitting a second-order function to the three points.

**Blais–Rioux (§3.5, p. 5).** Linear filters acting as numerical derivative operators; the source states no explicit profile model for them.

    g2(x) = f(x−1) − f(x+1)                      (second order; added by Fisher and Naidu)
    g4(x) = f(x−2) + f(x−1) − f(x+1) − f(x+2)    (Blais & Rioux)
    g8(x) = f(x−4) + f(x−3) + f(x−2) + f(x−1) − f(x+1) − f(x+2) − f(x+3) − f(x+4)   (Blais & Rioux)

    for f(x+1) > f(x−1):  δ̂ = g(x) / [g(x) − g(x+1)]
    for f(x+1) < f(x−1):  δ  = g(x−1) / [g(x−1) − g(x)] − 1    (printed without the hat)

The case f(x+1) = f(x−1) is not assigned to either branch. Only BR2 and BR4 are analysed. Per the source, Blais and Rioux found the 4th-order operator better than the 8th-order one over the stripe widths of interest, and the 8th-order operator better for Gaussian width parameter larger than 2 pixels.

# Claimed contributions

The paper has no enumerated contribution list; its novelty statements in running text are:

- C1: The Gaussian (log three-point) detector is "a new one" among the algorithms analysed (§3, p. 2; §3.1: no previous references found).
- C2: A bias analysis of the estimators (§5), not seen published before (§9).
- C3: A multiplicative bias factor α on the estimator (§4), not seen published before (§9).
- C4: An aliasing effect with subpixel range sensors (§8) that "does not seem to have been reported before" (§9).

# Assumptions

1. The stripe image spans more than one pixel; with a one-pixel-wide stripe the position inside the pixel cannot be determined (§1). Hard.
2. The intensity spread across the stripe conforms to some distribution rather than being random (§1). Hard.
3. Background intensity has been subtracted (§3). The source does not quantify the effect of omitting this.
4. Intensities are below sensor saturation for all results except §7 (§9: "in all cases we assumed that the intensity levels were below the saturation level").
5. §4 and §5 model the stripe as a point-sampled Gaussian of unit amplitude, ignoring pixel spatial integration and camera or digitizer shaping functions (§4). The true peak is within ±1/2 pixel of an observed pixel.
6. §5 additionally assumes small δ (first-order approximations).
7. §6 assumes additive uniform noise with one-sided support, ε ∈ U[0,1].
8. The results apply to sampled and digitized signals (§9).

# Failure regime

**Saturation (§7, p. 16).** Saturated pixels sit at a limiting value (e.g. 255), and adjacent pixels whose true signal is below the limit may also be affected. The Gaussian, linear and parabolic algorithms of §3 then divide by zero. The proposed modification uses the midpoint of the saturated run:

    if overflow_occurred:
        peak_position = last_overflowed_pixel − overflow_length/2 + 0.5
    else:
        use_normal_algorithm

The other algorithms "do not actually perform too badly" if the saturated region is only 1–3 pixels.

Experiment: values from the §4 formula clipped at 0.5 (at most three consecutive saturated pixels), all offsets from −0.5 to 0.5.

| Algorithm | Gaussian | CoM3 | CoM5 | CoM7 | Linear | Parabolic | BR2 | BR4 |
|---|---|---|---|---|---|---|---|---|
| Max deviation (px) | 0.320 | 0.255 | 0.059 | 0.049 | 0.320 | 0.320 | 0.175 | 0.071 |

The value of σ and the rule for choosing x among saturated pixels are not stated. (Derived here, not in source: σ = 1.0 is consistent with the three-pixel limit and with the jumps near offset ±0.18 in Fig. 10.) Fig. 10 shows a sawtooth deviation for Gaussian, with jumps, and a much smaller deviation for BR4. The source notes that utility under saturation depends on how the sensor responds when saturated.

**Sensed-object structure (§9, p. 23).** CoM7 and BR4 use many points around the peak; "specular reflections and transparency may cause problems since the outlying pixels have a substantial effect". Holes in the object cause internal reflections and mutual illumination, and the CoM weighted average then gives a skewed estimate. With low random noise, estimators using few points are advantageous in avoiding effects from the object's structure.

**Pixel aliasing on sloped surfaces (§8, pp. 19–23).** Systematic periodic error appears as the image of the peak moves from one pixel to the next across the inter-pixel gap, which the authors estimate is "almost as wide as a pixel". Non-uniform response across a pixel is also a source. It is visible on the 10° surface (particularly for all CoM variants) and dominates on the 60° prism, where every algorithm deteriorates. The source's explanation: the prism angle is very close to the angle of the camera axis to the horizontal, so the stripe moves across sensor pixels more quickly. The authors suggest part of the error could probably be reduced by modelling it as a function of local surface slope and uncorrected subpixel estimate (not done). Fitting observed profiles to an empirical real stripe profile was tried; profiles varied from pixel to pixel with little systematic character, and per-pixel modelling was judged unprofitable for their application.

**Noise at narrow widths (§6).** CoM7 is sensitive to noise at low σ because intensities fall quickly away from the centre and noise dominates the outer pixels.

**Not addressed by the source:** speckle, occlusion, reflectance edges across the stripe.

# Numerical sensitivity

## Noise-free maximum error (§4, pp. 6–7)

Model, sampled at integer n, with −1/2 ≤ δ ≤ 1/2:

    f(n) = exp( −(n − δ)² / (2σ²) )

Maximum |δ − δ̂| over the δ range, in pixels:

| σ | Gaussian | CoM3 | CoM5 | CoM7 | Linear | Parabolic | BR2 | BR4 |
|---|---|---|---|---|---|---|---|---|
| 0.5 | 0.0 | 0.026 | 0.023 | 0.023 | 0.087 | 0.169 | 0.009 | 0.015 |
| 1.0 | 0.0 | 0.223 | 0.042 | 0.003 | 0.043 | 0.047 | 0.034 | 0.018 |
| 1.5 | 0.0 | 0.350 | 0.178 | 0.060 | 0.067 | 0.021 | 0.019 | 0.014 |

Weighted estimator δ̂′ = α_estimator · δ̂, with α chosen to minimise maximum error at σ = 1.0 pixel:

| σ | Gaussian | CoM3 | CoM5 | CoM7 | Linear | Parabolic | BR2 | BR4 |
|---|---|---|---|---|---|---|---|---|
| 0.5 | 0.0 | 0.380 | 0.041 | 0.021 | 0.103 | 0.156 | 0.026 | 0.023 |
| 1.0 | 0.0 | 0.005 | 0.002 | 0.000 | 0.030 | 0.029 | 0.024 | 0.013 |
| 1.5 | 0.0 | 0.239 | 0.150 | 0.057 | 0.049 | 0.034 | 0.022 | 0.011 |
| **α** | 1.0 | 1.85 | 1.093 | 1.006 | 0.93 | 1.08 | 0.95 | 0.975 |

Fig. 3: for CoM7 at σ = 1.0, the error is about ±3×10⁻³ px unweighted and about ±360×10⁻⁶ px with α = 1.006 ("almost a factor of 10"; values read from the plot). α tuned at one σ may perform worse at another (§4).

(Derived here, not in source: evaluating the §3 formulas over $|\delta| \le 0.5$ reproduces both tables to within about 0.02 px; the δ sampling used by the authors is not stated.)

## First-order bias (§5, pp. 7–8)

Approximations: eˣ ≐ 1 + x and log(1 + x) ≐ x, giving

    f(n) ≐ (1 + nδ/σ²) · exp( −n²/(2σ²) )

Write e_k = exp( −k/(2σ²) ) (shorthand introduced here). Local estimates as printed in the §5 table:

| Estimator | Local estimate (as printed) |
|---|---|
| Gaussian | δ |
| Linear | (δ/σ²) · e_1 / (1 − e_1) |
| Parabolic | (δ/(2σ²)) · e_1 / (1 − e_1) |
| BR2 | (2δ/σ²) · e_1 / (1 − e_4) |
| CoM3 | (2δ/σ²) · e_1 / (1 + 2e_4) |
| CoM5 | (2δ/σ²) · (e_1 + 4e_4) / (1 + 2e_4 + 2e_4) |
| CoM7 | (2δ/σ²) · (e_1 + 4e_4 + 9e_9) / (1 + 2e_1 + 2e_4 + 2e_9) |
| BR4 | (2δ/σ²) · (e_1 + 2e_4) / (1 + e_1 − e_4 − e_9) |

Caution on two rows (derived here, not in source): applying the §3.2 CoM formulas to the first-order f(n) gives denominators (1 + 2e_1) for CoM3 and (1 + 2e_1 + 2e_4) for CoM5. The printed table has e_4 where these have e_1. The numbers the paper quotes for σ = 1.0 (0.55δ, 0.92δ) match the e_1 forms (0.548, 0.924), not the printed ones. This looks like a typesetting slip; the e_1 forms should be used.

Values at σ = 1.0 ("approximately our case"):

| Estimator | Gauss | CoM3 | CoM5 | CoM7 | Linear | Parabolic | BR2 | BR4 |
|---|---|---|---|---|---|---|---|---|
| Local estimate | 1.00δ | 0.55δ | 0.92δ | 0.99δ | 1.54δ | 0.77δ | 1.40δ | 1.20δ |
| After α (§4) | 1.00δ | 1.01δ | 1.00δ | 1.00δ | 1.40δ | 0.83δ | 1.33δ | 1.17δ |

(Derived here: 1.54 × 0.93 ≈ 1.43, against the printed 1.40 for Linear.)

The source concludes that all but Linear and BR2 are reasonably unbiased, and that the noise-free analysis suggests Linear and BR2 are not particularly good. It adds that given sensor substructure, pixel spatial integration and cross-talk, non-Gaussian stripe formation and a non-linear sensor transfer function, "errors of less than 5% seem unlikely in any case"; Gauss, CoM5, CoM7, Parabolic and BR4 remain candidates. It also remarks that the Parabolic operator gives half the estimate of the Linear operator.

## Additive noise (§6, pp. 9–16)

    f(n, δ, σ, β) = exp( −(n − δ)² / (2σ²) ) + β ε

- δ ∈ U[−0.5, +0.5]; n ∈ {−3, …, 3}; ε ∈ U[0, 1].
- σ from 0.8 to 1.8; β = 0.0, 0.1, 0.25 (stated to bound the observed noise level, β < 0.1).
- N = 10,000 samples; RMS error sqrt( (1/N) Σ (δ_i − δ̂_i)² ) and maximum max |δ_i − δ̂_i|.

RMS error **summed** over σ = 0.8–1.8 in steps of 0.05 (a sum over widths, not a per-pixel error):

| β | Gaussian | CoM3 | CoM5 | CoM7 | Linear | Parabolic | BR2 | BR4 |
|---|---|---|---|---|---|---|---|---|
| 0.00 | 0.00 | 3.71 | 1.36 | 0.31 | 0.87 | 0.49 | 0.39 | 0.24 |
| 0.10 | 1.07 | 3.90 | 1.86 | 1.32 | 1.36 | 1.23 | 0.93 | 0.77 |
| 0.25 | 2.49 | 4.25 | 2.67 | 2.63 | 2.62 | 2.61 | 2.12 | 1.86 |

Figs. 4–9 plot RMS and maximum error against σ (plotted to about σ = 1.75). Approximate readings (from plots, ±0.005 px or coarser):

- β = 0 (Figs. 4, 7): Gaussian is zero. CoM3 is the worst, RMS rising from about 0.08 to 0.23 px. CoM5 and CoM7 errors grow with σ; Linear grows slowly; Parabolic, BR2 and BR4 decrease with σ.
- β = 0.1 (Fig. 5): BR4 RMS stays about 0.035–0.045 px and BR2 about 0.04–0.063 px over the range; CoM3 rises from about 0.10 to 0.23 px.
- β = 0.25 (Figs. 6, 9): BR4 RMS is about 0.08–0.11 px. Maximum error of Linear, Gaussian and Parabolic grows with σ to about 0.84 px at the widest stripes; BR4 maximum stays about 0.27–0.38 px.

Source's reading (§6): CoM3 and CoM5 are problematic; BR2 and BR4 perform well over σ and β; Gaussian has "obvious benefits" as noise level or stripe width decreases; the best choice is tied to the specific stripe width and noise level.

## Measured stripe parameters of the authors' striper (§6, p. 16)

| Target colour | Mean stripe peak intensity | Stripe σ (px) | Background range |
|---|---|---|---|
| white | 201 | 1.69 | 13–15 |
| grey | 165 | 1.31 | 11–12 |
| black | 60 | 1.22 | 10–12 |

Noise is about 2–3 quanta, or about 1–5 % of peak intensity. The authors think σ grows with intensity because camera gamma compression flattens the stripe peak. (§5 takes σ = 1.0 as approximately their case, while this table lists 1.22–1.69; the source does not discuss the difference.)

## Range measurements on test objects (§8, pp. 18–20)

Conditions: cube (flat top), trapezoid with top at 10° to horizontal, equilateral prism (60°), all of 50 mm nominal dimensions (Fig. 11). Object oriented so range is constant along the stripe, surface normals in the X–Z plane. Range images of 100 stripes; one point per stripe along a line parallel to the x-axis. Stepper movement 0.2 mm (prism), 0.3 mm (trapezoid, cube). Depth quantization 0.03 mm. Depth is computed from each camera and averaged. A least-squares line z = â + b̂x is fitted; min/max/variance are of the errors about that line. So the figures measure scatter about a fitted line and the fitted slope, not absolute depth accuracy (reading derived here).

True b̂ (from physical measurement of the objects, with its own measurement error): 0 (cube), ±0.0538 (trapezoid), ±0.3464 (prism). The units of x and b̂ are not stated. (Derived here, not in source: 0.3464 = 0.2 · tan 60°, so b̂ appears to be in mm per stripe index (?).)

Min / Max in mm, variance as printed under the "Error(mm)" heading.

**Flat surface**

| Algorithm | â | b̂ | Min | Max | Variance |
|---|---|---|---|---|---|
| Gaussian | 49.7680 | 0.000112 | −0.12762 | 0.09815 | 0.00249 |
| CoM-3 | 49.6466 | 0.000006 | −0.06152 | 0.08812 | 0.00122 |
| CoM-5 | 49.7025 | 0.000130 | −0.10121 | 0.09972 | 0.00156 |
| CoM-7 | 49.6239 | 0.000036 | −0.09555 | 0.09658 | 0.00156 |
| Linear | 49.7878 | 0.000090 | −0.07676 | 0.08499 | 0.00120 |
| Parabolic | 49.7397 | 0.000297 | −0.14026 | 0.14496 | 0.00271 |
| BR-2nd | 49.6804 | −0.000171 | −0.21498 | 0.11769 | 0.00323 |
| BR-4th | 49.6808 | −0.000411 | −0.13912 | 0.16080 | 0.00343 |

**10° slope, left to right**

| Algorithm | â | b̂ | Min | Max | Variance |
|---|---|---|---|---|---|
| Gaussian | 57.2598 | −0.05306 | −0.24558 | 0.38329 | 0.02463 |
| CoM-3 | 57.7386 | −0.05443 | −0.45631 | 0.56070 | 0.05423 |
| CoM-5 | 57.6771 | −0.05466 | −0.37467 | 0.31389 | 0.03110 |
| CoM-7 | 57.6287 | −0.05478 | −0.29864 | 0.34434 | 0.02416 |
| Linear | 57.6665 | −0.05391 | −0.30376 | 0.31999 | 0.01737 |
| Parabolic | 57.7211 | −0.05436 | −0.23738 | 0.37868 | 0.01899 |
| BR-2nd | 57.8916 | −0.05389 | −0.27106 | 0.28737 | 0.01836 |
| BR-4th | 57.8261 | −0.05382 | −0.28686 | 0.33492 | 0.02110 |

**10° slope, right to left**

| Algorithm | â | b̂ | Min | Max | Variance |
|---|---|---|---|---|---|
| Gaussian | 51.3929 | 0.05424 | −0.31441 | 0.51424 | 0.03381 |
| CoM-3 | 51.8246 | 0.05257 | −0.43193 | 0.47276 | 0.04573 |
| CoM-5 | 51.7356 | 0.05321 | −0.34414 | 0.41777 | 0.03457 |
| CoM-7 | 51.6648 | 0.05277 | −0.32581 | 0.42064 | 0.03128 |
| Linear | 51.7305 | 0.05263 | −0.35943 | 0.40299 | 0.03645 |
| Parabolic | 51.7699 | 0.05281 | −0.35278 | 0.41456 | 0.03496 |
| BR-2nd | 50.9346 | 0.05460 | −0.33865 | 0.48187 | 0.03299 |
| BR-4th | 50.9251 | 0.05439 | −0.30189 | 0.47461 | 0.03184 |

**60° slope, left to right**

| Algorithm | â | b̂ | Min | Max | Variance |
|---|---|---|---|---|---|
| Gaussian | 70.2352 | −0.34806 | −0.43505 | 0.45969 | 0.04737 |
| CoM-3 | 70.3217 | −0.34726 | −0.42918 | 0.51835 | 0.05024 |
| CoM-5 | 70.3418 | −0.34816 | −0.37187 | 0.55610 | 0.04146 |
| CoM-7 | 70.1715 | −0.34771 | −0.39819 | 0.51866 | 0.04106 |
| Linear | 70.2851 | −0.34810 | −0.43443 | 0.42978 | 0.04897 |
| Parabolic | 70.3154 | −0.34841 | −0.39460 | 0.50010 | 0.04764 |
| BR-2nd | 70.1493 | −0.34781 | −0.46431 | 0.51234 | 0.05624 |
| BR-4th | 70.1202 | −0.34813 | −0.47256 | 0.47195 | 0.04401 |

**60° slope, right to left**

| Algorithm | â | b̂ | Min | Max | Variance |
|---|---|---|---|---|---|
| Gaussian | 23.5725 | 0.34834 | −0.34344 | 0.44277 | 0.03918 |
| CoM-3 | 23.5071 | 0.34925 | −0.33353 | 0.41938 | 0.03397 |
| CoM-5 | 23.5518 | 0.34852 | −0.31148 | 0.35788 | 0.03213 |
| CoM-7 | 23.3997 | 0.34865 | −0.40910 | 0.48459 | 0.03624 |
| Linear | 23.5029 | 0.34894 | −0.38680 | 0.47643 | 0.03994 |
| Parabolic | 23.5249 | 0.34873 | −0.39773 | 0.44770 | 0.03675 |
| BR-2nd | 23.5494 | 0.34841 | −0.31710 | 0.46174 | 0.03628 |
| BR-4th | 23.5244 | 0.34870 | −0.34116 | 0.52795 | 0.02985 |

Residual plots (Figs. 12–14): maximum absolute variation about the fitted line is about 0.5 mm. On the flat surface the source sees the least perturbation for CoM3 and BR2, closely followed by Linear and BR4. (Derived here: the flat-surface table does not support this for BR2 and BR4, which have the two largest variances, 0.00323 and 0.00343; the smallest are Linear 0.00120 and CoM3 0.00122.)

## Speed (§9)

Gaussian is slowest, by about a factor of 2 relative to Linear (fastest in the authors' implementation). Peak detection is a small share of total acquisition plus detection time, so speed was not a factor. The source notes that centre of mass can be applied directly to the video signal, that digitized peak finding can be done on the fly, and that both have been implemented elsewhere in hardware.

# Applicability

- Use when: choosing a 1D, per-scan-line subpixel estimator for a stripe a few pixels wide, unsaturated, with background subtracted.
- Don't use when: the stripe is about one pixel wide (no interpolation possible), or heavily saturated without a saturation fallback. Error figures from §4–§7 are synthetic and do not include pixel integration, inter-pixel gaps or cross-talk.
- Compared against: Gaussian, CoM3/5/7, linear interpolation, parabolic, BR2, BR4.

**Source's overall conclusions (§9).** CoM3 performs poorly on real data; the other methods perform within the same range, probably because of sensor structure, inter-pixel gaps, cross-talk and pixel integration. Linear and BR2 have high bias. Summed RMS errors are highest for CoM3 and CoM5, joined by Parabolic on maximum errors, leaving Gaussian, CoM7 and BR4 as suitable candidates.

**Limits of the evidence.** One sensor and camera type; three objects with planar surfaces aligned for constant range along the stripe; no independent ground truth for individual depth points; synthetic tests use the same Gaussian model that the Gaussian detector assumes, so its zero noise-free error is by construction (last clause: observation derived here).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| (unregistered) | "Blais and Rioux[2] introduced fourth and eighth order linear filters ... to which we also add a second order filter" (§3.5) | none (not a registered target) | — | F. Blais and M. Rioux, "Real-Time Numerical Peak Detector", Signal Processing 11, 1986. §6 noise experiment follows their noise model. |
| (unregistered) | "All subpixel algorithms that we could locate in the literature plus a new one (Gaussian) are analyzed below." (§3) | none (not a registered target) | — | No single prior method is named as superseded. |
| (unregistered) | "Algorithms to use all points along the raster scan also exist (e.g. as used in [6])." (§3.2) | none (not a registered target) | — | S. J. White, U.S. Patent 4,628,469, 1986. |

No existing Atlas slug is positioned against by the source.

# Connections

- Builds on: none registered in `docs/papers/index.yaml`. Cited in the text: Blais & Rioux 1986; Naidu & Fisher, BMVC 1991.
- Enables: none stated by the source.
- Refutes / supersedes: none.

# Atlas update plan

## NEW: laser-triangulation
Type: concept
Category: geometry (domain)
Primary source: none designated; this paper supports the stripe-extraction and error parts.

**Definition**
- A range sensor that projects a laser stripe (light plane), images it with a camera, finds the stripe peak to subpixel precision, and recovers 3D from the camera's projective model and the 3D equation of the stripe plane (§2).
- Example configuration: stationary stripe, object translated by a linear micro-stepper, one range slice per step; two cameras on opposite sides, depths averaged (§2, §8).
- Stripe nearly vertical in the image, so one 1D peak search per scan line (§2).

**Mathematical Description**
- Only qualitative geometry here: camera transform plus known plane equation (§2). Take the ray–plane equations from another source.
- Peak estimators with exact indices: Gaussian, CoM3/5/7, linear, parabolic, BR2/BR4 (§3), with the assumed profile of each.
- Gaussian stripe model f(n) = exp(−(n−δ)²/(2σ²)) as the analysis model (§4).
- First-order bias: Gaussian ≐ δ; others scale δ by a σ-dependent gain (§5); at σ = 1 gains 0.55 (CoM3) to 1.54 (Linear). Use the e_1 denominators for CoM3/CoM5, and record that the printed table differs.

**Numerical Concerns**
- Greater 2D peak accuracy carries directly into 3D accuracy (§2).
- Synthetic max error and noise-RMS tables with their conditions (§4, §6); state that summed-RMS values are sums over σ.
- Saturation: the Gaussian, linear and parabolic estimators divide by zero; midpoint-of-run fallback (§7).
- Pixel aliasing / inter-pixel gap gives periodic systematic error that grows with surface slope relative to the camera and dominates the theoretical differences on this sensor (§8).
- Specular reflections, transparency, holes (mutual illumination) penalise wide-window estimators (§9).
- Stripe peak intensity, width σ and background depend on target colour; gamma compression thought to widen σ (§6). Noise about 2–3 quanta.
- Speckle and occlusion: take from other sources.

**Where it appears**
- Range-image acquisition with a laser striper (§2).

**References**
- Fisher and Naidu, "A comparison of algorithms for subpixel peak detection" (this source).

# Provenance

- Working volume, pixel footprint: §1, p. 1. Stripe spread assumption, one-pixel case: §1, p. 1; Fig. 1, p. 2.
- Sensor set-up, scan direction, 3D reconstruction: §2, p. 2; Fig. 2, p. 3.
- Notation, background subtraction, Gaussian detector: §3 and §3.1, pp. 3–4.
- CoM3/5/7: §3.2, p. 4. Linear: §3.3, p. 4. Parabolic: §3.4, pp. 4–5. Blais–Rioux: §3.5, p. 5.
- Gaussian model, max-error table, Fig. 3: §4, pp. 6–7. α table: p. 7.
- First-order approximations and derivations: §5, pp. 7–8; estimator table and σ = 1 tables: p. 8 (table checked at 400 dpi); conclusion on 5 % errors: pp. 8–9.
- Noise model, parameters, summed-RMS table: §6, p. 9. Figs. 4–9: pp. 10–15. Stripe parameter table: p. 16.
- Saturation: §7, p. 16; Fig. 10, p. 17.
- Test objects and procedure: §8 and Fig. 11, p. 18. Measurement tables: p. 18 (flat) and p. 19 (slopes). Slope truth values and aliasing discussion: pp. 19–20 and 22–23; Figs. 12–14: pp. 20–22.
- Conclusions, object-structure effects, speed, hardware: §9, pp. 23–24.

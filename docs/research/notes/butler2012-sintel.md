---
paper_id: butler2012-sintel
title: "A Naturalistic Open Source Movie for Optical Flow Evaluation"
authors: ["D. J. Butler", "J. Wulff", "G. B. Stanley", "M. J. Black"]
year: 2012
url: http://files.is.tue.mpg.de/black/papers/ButlerECCV2012.pdf
created: 2027-01-01
relevant_atlas_pages: [optical-flow, raft, horn-schunck]
---

Cache edition note: the cached PDF is the 15-page ECCV 2012 paper (LNCS 7577, pp. 611-625). Page numbers below are the printed ones. It has no appendix; the supplementary report [4] (MPI-IS-TR-006), which holds the rendering changes and further statistics, is not in the cache and was not read. Bracketed numbers are the paper's reference numbers.

# Setting

A benchmark for dense two-frame (and multi-frame) optical flow, MPI-Sintel, derived from the open-source animated short film *Sintel* (Blender Foundation, Durian Open Movie Project, 2010), made in Blender. Motivation: no sensor measures scene motion directly and manual labelling is impractical and inaccurate, so earlier data sets are limited in size, complexity and diversity (§1). The paper is a data set, evaluation measures, a statistical analysis and a baseline comparison; it proposes no flow method.

# Core idea

Because all graphics data of the film are public, the authors compute the motion vector of every pixel from the scene geometry, motion and camera, by modifying Blender's internal motion-blur pipeline [4] (§4). The same scenes are rendered in three passes of growing complexity (Albedo, Clean, Final) so that failures can be attributed to image-formation effects (§1, §4). Errors are reported not only over all pixels but by occlusion status, distance to motion boundaries and speed (§3, §6).

# Claimed contributions

The paper's own list (§1, p. 614):

- C1: "the introduction of MPI-Sintel, a new data set based on an open source animated film".
- C2: "an analysis of the statistical properties of the data suggesting it is sufficiently representative of natural movies to be useful".
- C3: "new evaluation measures".
- C4: "an initial comparison of public-domain flow algorithms".
- C5: "an evaluation website that maintains the current ranking and analysis of methods" [8] (http://sintel.is.tue.mpg.de).

# The data set (§4)

## How it was made

- Ground truth: motion vectors from the modified motion-blur pipeline of Blender [3, 4].
- Clip selection: clips where the optical flow is well defined and the render passes are "intuitively correct"; animators can obtain a visual effect in ways that give physically meaningless flow.
- Modified renders: for example the main character's particle-system hair, which looks transparent, is replaced by opaque strands. All changes are described in [4].
- Transparency is excluded, because it needs several ground-truth vectors per pixel (§3).
- Public release: image sequences for the Albedo, Clean and Final passes; for the training set also forward flow fields (floating point and colour visualisations), occlusion boundary masks, unmatched pixel masks and invalid pixel maps; software to compute the error statistics on training data (§4).

## Render passes (§4, Fig. 2)

| Pass | Content |
|---|---|
| Albedo | Roughly piecewise constant colours, no illumination effects. Brightness constancy holds everywhere except in occlusion regions. |
| Clean | Adds illumination: smooth shading, self-shadowing, darkening in cavities and near surfaces, specular reflections, inter-reflections, mirroring. |
| Final | Similar to the released film: adds atmospheric effects, depth-of-field blur, motion blur, colour correction and possibly other artistic changes to lighting and appearance. |

## Sizes and format

| Item | Value | Source |
|---|---|---|
| Clips | 35 | §4 |
| Training / test clips | 23 / 12 | §4 |
| Clip length | 50 frames (49 flow fields), except six shorter action sequences | §4 |
| Training / test frames | 1064 / 564 | §3, §4 |
| Total | "1628 frames of ground truth flow", about 100 times Middlebury | §3 |
| Resolution | 1024×436 | §3 |
| Images | 8-bit PNG, 24 frames per second | §4 |
| Perturbed test clips | 2 | §4 |

**Count caveat (derived).** The paper does not say whether 1064 and 564 count images or flow fields, and its clip lengths allow both. Read as image frames, one flow field per consecutive pair gives $1064 - 23 = 1041$ training and $564 - 12 = 552$ test pairs, 1593 in total, not 1628. The training figure agrees with the "1,041 training image pairs" of dosovitskiy2015-flownet, which settles the reading for the training set; the 552 test pairs remain derived. This paper itself calls 1628 "frames of ground truth flow".

The test set was chosen to be sufficiently challenging while keeping image and flow statistics similar to the training set (§4). Test ground truth is withheld.

## Perturbed sequences (fraud detection, §1, §4)

The film data are open, so test ground truth could be reconstructed with effort. In two test sequences, random offsets in $[-0.1, +0.1]$ metre equivalents are added along all dimensions to the location of the camera and of stationary (non-animate) objects every 10 frames, linearly interpolated between these keyframes. The result has more motion, some objects interpenetrate, and it is somewhat harder. With Classic+NL-Fast on the Final pass: 1.48 px average EPE on the unperturbed versions, 1.63 px on the perturbed ones; submitting the ground truth of the unperturbed sequences would give 2.78 px. A method that does much worse on perturbed sequences suggests possible fraud.

## Physics violations

Objects sometimes interpenetrate, and lighting, especially of characters, is often physically implausible (Sintel's head is lit separately). The authors argue that real films and "in the wild" video also contain non-physical effects, and advise caution when training or evaluating methods that rely strongly on real-world physics (§4).

# Evaluation measures

## Error

Average end-point error (EPE) in pixels over all test sequences; each "challenge" problem is ranked separately by EPE (§3). The paper prints no formula and does not say whether the average is over pixels, frames or sequences. The angular error appears only as the measure introduced by Barron et al. [9] (§2). Motion is measured in pixels per frame (ppf).

## Measures (§3, §4, §6, Table 1 caption)

| Column | Meaning |
|---|---|
| EPE (all) | all pixels; the column is headed "EPE" in Table 1, "All" in §4 |
| match | matched pixels |
| unmatch | unmatched pixels: seen in one image of the pair but not in the other (§4); in §6, pixels appearing only in the first of two adjacent frames |
| d10 | distance $\le 10$ px from an occlusion (motion) boundary |
| d10-60 | 10 to 60 px |
| d60 | $\ge 60$ px, no upper limit (140 px is only the end of the axis of Fig. 6) |
| s10 | speed $\le 10$ ppf |
| s10-40 | 10 to 40 ppf |
| s40 | $\ge 40$ ppf |

Derived from the numbers of Table 1: the s columns and the d columns are taken over all pixels, unmatched ones included (see "Suspected misprints", item 4). Later Sintel tables have a column "d60-140" and distance columns that fit matched pixels only (sun2018-pwc-net, Table 2), so d values of the two kinds are not comparable.

## Motion boundaries (§4, Fig. 3)

Thresholding the flow gradient alone would mark smooth regions with a strong gradient (a ground plane) as occlusions when motion is large. The authors assume that occlusion boundaries coincide with object, material or depth boundaries:

1. object boundaries and material boundaries from the graphics elements;
2. depth boundaries where $|\nabla z|/z \ge \text{thresh}$ (division by depth keeps distant regions well behaved);
3. union of 1 and 2, an overestimate;
4. intersection with $|\nabla \text{flow}| \ge$ a threshold of 2 ppf.

A distance transform from these boundaries gives error as a function of distance. Middlebury instead uses a fixed region around motion boundaries. Unmatched pixels are not used to compute the boundaries (Fig. 3) and are excluded when computing error near motion boundaries (§6; this fits Fig. 6 but not Table 1). The depth threshold is not stated.

## Unmatched pixels

"nearly 8.5% of the pixels in Sintel are unmatched" (§4).

## Submission

Clean and Final flow for all 564 test frames. Because that is much data, binaries for Windows, Mac OS X and Linux make a sparse, consistent subsampling that reduces it by a factor of 10. With the submitter's permission results are published on the website (§4).

## Ranking

Middlebury ranks by the average rank over sequences, so an "easy" sequence where all methods are alike can change the overall ranking drastically (arguably Yosemite). MPI-Sintel ranks by average EPE, separately per challenge: each pass, distance bands, unmatched regions, and small, medium and fast motion (§3).

# Comparison with Middlebury (§3)

The authors call the Middlebury data and evaluation "enormously valuable" and note that many limitations were pointed out by its designers. Values as stated by this paper, 2012:

| Aspect | Middlebury | MPI-Sintel |
|---|---|---|
| Methods listed | 73, benchmark released 2007 | — |
| Difficulty | top methods tightly grouped | "room at the top" |
| Sequence length | mostly 8 frames, several 2; ground truth for one pair | mostly 50 frames, 49 flow fields |
| Data for learning | not designed for training | 1628 frames, separate training set |
| Resolution | 548×388 to 640×480 (Yosemite 316×252) | 1024×436, "45% − 100% more pixels" |
| Large motion | up to 12 ppf real, 35 ppf synthetic, mostly small | maximum well over 100 ppf, including small fast objects |
| Blur | none (stop-action "real" scenes, unblurred graphics) | with and without, by pass |
| Boundaries and occlusion | precise only in the synthetic sequences | boundary definition and unmatched mask |
| Effects | — | non-rigid motion, shadows, lighting variation, specular materials, fog |

§1 also states: longer sequences, ground truth for all frames, and more than two orders of magnitude more flow data. Other new data sets with natural images [13 (KITTI), 14] focus on automotive driving (§2).

# Statistics: is the synthetic data representative? (§5, Figs. 4, 5)

The authors say this cannot be verified directly without real flow ground truth. They offer two pieces of evidence, and they "do not claim that Sintel is representative of all 'natural' movies".

## Lookalikes

Real clips from feature films, TV productions and amateur video with semantically (not necessarily visually) similar content, in six clusters (bamboo, cave, indoor, outdoor, mountain, snowfight). Random frames were drawn per cluster to match the relative frame counts of Sintel: 1473 frames, scaled to height 436.

## Image statistics (grey values in $[0,255]$)

| Statistic | Sintel | Lookalikes | Middlebury |
|---|---|---|---|
| KL divergence of luminance histogram to Lookalikes | 0.058 | — | 0.176 |
| Power spectrum slope, $x$ direction (log-log least squares) | −2.27 | −2.36 | −2.17 |
| Kurtosis of horizontal image derivative (first differences) | 58.61 | 49.94 | 23.93 |

Power spectra: 2-D FFT of the central 436×436 patch after mean removal, averaged over frames; natural movies have a slope around −2 [6, 7]. The authors call both luminance divergences fairly small: Middlebury and Sintel both match the Lookalikes in luminance distribution. The derivative log-histograms are peaked at zero with heavy tails. Which Sintel pass the image statistics use is not stated.

## Flow statistics

No flow ground truth exists for the real clips, so **estimated** flow is compared: Classic+NL-Fast on Sintel (Final pass), on the Lookalikes and on all available Middlebury frames. Speed $r = \sqrt{u^2+v^2}$, angle $\theta = \tan^{-1}(v/u)$ (plotted over −180 to 180 degrees), and derivatives of $u$ and $v$; $u$ horizontal, $v$ vertical, in pixels per frame. The comparison is visual, by log-histograms; no divergence is given for flow. The authors' argument: similar statistics of computed flow make similar underlying scenes and motions likely. Their conclusions:

1. there are "natural" movies with flow statistics similar to Sintel;
2. Sintel is much more complex than Middlebury, whose flow magnitudes are smaller.

The Sintel ground-truth statistics look similar to those of Roth and Black [5] but with much larger motion derivatives.

Read from Fig. 5 (plot): the estimated speeds of Sintel and the Lookalikes end near 100 to 135 ppf, while the Sintel ground truth (dashed) extends to 300 ppf with far heavier tails in $u$ and $du/dx$. Derived: in the tails the estimator's statistics differ strongly from the true Sintel statistics, so the agreement between the two estimated distributions does not test the largest motions.

# Baseline results (§6)

Methods run "as provided by their authors"; the authors note some might be tuned to do better on large motions. Middlebury ranks as printed (date of the ranking not given):

| Method | Description in the paper | Middlebury rank | Middlebury EPE |
|---|---|---|---|
| Classic+NL [17] | good modern method | 13/65 | 0.32 |
| Classic++ [17] | standard robust method | 32 | 0.41 |
| LDOF [16] (Brox, Bregler, Malik) | large displacement | 50 | 0.5 |
| HS [18], as reimplemented in [17] | classic | 67 | — |
| H-L1 [19] (Werlberger et al.) | anisotropic Huber-L1, GPU | 33 | 0.4 |
| Classic+NL-Fast [17] | not described | — | — |

## Table 1: average EPE in pixels on the test set

| Method, pass | all | match | unmatch | d10 | d10-60 | d60 | s10 | s10-40 | s40 |
|---|---|---|---|---|---|---|---|---|---|
| LDOF Final | 9.15 | 5.11 | 42.45 | 11.13 | 8.64 | 8.59 | 1.49 | 4.84 | 57.33 |
| LDOF Clean | 7.59 | 3.49 | 41.21 | 9.77 | 6.98 | 7.05 | 0.94 | 2.91 | 51.74 |
| LDOF Albedo | 7.43 | 3.18 | 42.27 | 9.53 | 6.64 | 7.15 | 1.02 | 2.57 | 50.83 |
| Classic+NL Final | 9.18 | 4.87 | 44.60 | 11.64 | 8.88 | 8.09 | 1.11 | 4.50 | 60.31 |
| Classic+NL Clean | 7.99 | 3.83 | 42.23 | 10.40 | 7.76 | 6.84 | 0.57 | 2.70 | 57.41 |
| Classic+NL Albedo | 8.28 | 4.08 | 42.89 | 10.04 | 8.07 | 7.49 | 0.65 | 2.67 | 59.54 |
| HS Final | 9.64 | 5.49 | 43.83 | 12.27 | 9.58 | 8.13 | 1.88 | 5.34 | 58.29 |
| HS Clean | 8.77 | 4.59 | 43.12 | 11.86 | 8.91 | 6.74 | 1.14 | 3.86 | 58.27 |
| HS Albedo | 9.72 | 5.33 | 45.83 | 12.04 | 9.73 | 8.26 | 1.50 | 4.51 | 62.85 |
| Classic++ Final | 9.99 | 5.49 | 47.08 | 12.76 | 9.78 | 8.58 | 1.40 | 5.10 | 64.16 |
| Classic++ Clean | 8.75 | 4.33 | 45.18 | 11.61 | 8.61 | 7.21 | 0.90 | 3.30 | 60.69 |
| Classic++ Albedo | 9.22 | 4.64 | 46.94 | 11.61 | 9.02 | 8.04 | 1.08 | 3.33 | 63.63 |
| Classic+NL-Fast Final | 10.12 | 5.74 | 46.24 | 12.37 | 9.82 | 9.13 | 1.09 | 4.67 | 67.82 |
| Classic+NL-Fast Clean | 9.16 | 4.81 | 45.12 | 11.44 | 9.02 | 7.97 | 0.56 | 2.82 | 66.96 |
| Classic+NL-Fast Albedo | 9.30 | 4.89 | 45.70 | 11.06 | 9.15 | 8.43 | 0.55 | 2.82 | 68.15 |
| H-L1 Final | 11.95 | 7.41 | 49.52 | 13.89 | 11.90 | 10.85 | 1.16 | 7.97 | 74.80 |
| H-L1 Clean | 12.67 | 8.07 | 50.62 | 14.84 | 12.91 | 11.05 | 0.75 | 9.98 | 77.84 |
| H-L1 Albedo | 12.63 | 7.98 | 51.03 | 14.72 | 12.90 | 11.04 | 0.66 | 9.67 | 78.79 |

## The authors' reading

- Sintel EPEs are an order of magnitude above Middlebury EPEs (§6); methods below 0.5 px there are at about 10 px here, "a 20-fold increase"; unmatched regions exceed 40 px (§1).
- Albedo is "generally" worse than Clean despite brightness constancy, possibly because of large homogeneous regions, while stable shading in Clean adds structure. In Table 1, LDOF and H-L1 are exceptions (overall EPE lower on Albedo).
- Final is generally much harder than Clean; H-L1 is the exception, which suggests it benefits from motion blur at large motions.
- H-L1 is competitive on s10 and does badly above 10 ppf.
- Errors in unmatched regions are an order of magnitude above matched ones. All methods "fail fairly catastrophically" above 40 ppf.
- LDOF does slightly better on the largest motions, not consistently better on s10-40, and performs best overall on the Final pass (9.15 against 9.18 for Classic+NL; derived: it is also lowest on all pixels in Clean and Albedo in this table).
- Classic+NL-Fast is best on small motions, particularly on Clean.
- HS "performed respectably well, even beating the robust methods on the largest motions". Table 1: on s40 this holds for Final against Classic++, Classic+NL, Classic+NL-Fast and H-L1, but not against LDOF in any pass, nor against Classic+NL on Clean (58.27 against 57.41) or Albedo.
- EPE increases consistently with speed (Fig. 6 left, log-log plot).
- Near motion boundaries all methods are worse than their average in the same frame, and error falls with distance (Fig. 6 right). The axis stops at 140 px, beyond which bins are too small.
- The authors advise looking at both boundary errors and unmatched-region errors to judge occlusion handling.

Fig. 7 shows LDOF results with EPE 1.57, 2.30, 6.00 and 38.41 px.

# Assumptions

1. Rendered motion vectors are correct optical flow for the selected clips (§4). Opaque surfaces only.
2. Occlusion boundaries coincide with object, material or depth boundaries (§4).
3. Similar first-order image and estimated-flow statistics indicate that the data are a useful proxy for a range of real video (§5); the authors present this as a hypothesis with supporting evidence.

# Failure regime

Limits of the benchmark, as stated or following from the text:

- Physically implausible lighting and interpenetration (§4).
- No transparency (§3).
- Ground truth of the test set can be reconstructed with effort from the open film files; perturbed sequences only discourage this (§4).
- Rolling shutter, higher spatial and temporal resolution, other blur levels, stereo, depth and camera parameters are listed as possible extensions, so they are not in this release (§7).

# Numerical sensitivity

- All-pixel EPE mixes populations that differ by an order of magnitude (matched and unmatched, slow and fast), so it is sensitive to the share of unmatched and fast pixels (Table 1).
- Results depend strongly on the pass; a Sintel number needs the pass, the split and the measure.
- Images are 8-bit (§4).

Optimisation details (pyramid factor, levels, warps, inner iterations, handling of displacements that leave the image) are those of the evaluated programs and are not stated.

# Applicability

- Use when: evaluating or training flow methods on long sequences with large non-rigid motion, blur and atmosphere, with dense ground truth.
- Don't use when: the method depends on physically correct lighting or on transparency; sub-pixel accuracy on real sensor data is the question (not what this benchmark tests, derived from its scope).
- Compared against: Middlebury [1]; Barron et al. [9]; McCane et al. [10]; Otte and Nagel [11]; Liu et al. human-assisted annotation [12]; Roth and Black [5]; KITTI [13]; Meister et al. [14] (§2).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| sun2010-secrets | Classic+NL, "representative of a good modern method"; Classic++, "a standard robust method" (§6) | none | high | Evaluated baselines. |
| horn1981-horn-schunck | "a classic method reimplemented in [17]" (§6) | none | high | Evaluated baseline; also "performed respectably well". |
| Baker et al. [1] (Middlebury, not registered) | "The new data set has several advantages over the widely used Middlebury flow benchmark" (§1) | none (no id) | high | Benchmark comparison, not a method relation. |
| Brox, Bregler, Malik [16] (LDOF, not registered; distinct from brox2004-warping) | "specifically designed to deal with large displacement optical flow" (§6) | none (no id) | high | Evaluated baseline. |
| Werlberger et al. [19] (H-L1, not registered) | "a GPU-based optical flow method" (§6) | none (no id) | high | Evaluated baseline. |

# Connections

- Builds on: the Sintel film and Blender [2, 3]; Middlebury [1] (evaluation design); Roth and Black [5] (flow statistics).
- Enables: not stated in the paper. Later sources in the registry report results on it (for example teed2020-raft).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. §3: "548 × 388" as the smallest Middlebury size. Derived: $1024\cdot436$ is 110% more than $548\cdot388$ and 97% more than $584\cdot388$, so the stated "45% − 100%" fits 584×388 (digits probably swapped); the 45% end matches 640×480.
2. §3/§4: "1628 frames of ground truth flow" against one flow field per frame pair (see "Count caveat").
3. §4: "nearly 8.5% of the pixels in Sintel are unmatched". Derived: Table 1 gives an unmatched share $(\text{all} - \text{match})/(\text{unmatch} - \text{match})$ of 10.8 to 10.9% in all 18 rows; the test rows of sun2018-pwc-net (Table 2 with the overall EPE of Table 1) give 10.9% too. The 8.5% may refer to the whole data set and Table 1 to the test set; the paper does not say.
4. Table 1 distance columns against §6 ("In computing error near motion boundaries we exclude unmatched pixels"). Derived: in all 18 rows every one of d10, d10-60, d60 is larger than the matched EPE, which is impossible if the three bins partition the matched pixels. One fixed set of shares reproduces the all-pixel EPE in all 18 rows: 0.21, 0.44, 0.35 for the d columns (largest residual 0.011 px) and 0.588, 0.292, 0.120 for the s columns (0.005 px); no shares reproduce the matched EPE. Table 1 therefore includes unmatched pixels in both groups. Fig. 6 (right) lies below Table 1, as it would without them: H-L1 is about 9.5 at distance 0 (read from the plot), against d10 of 13.89 to 14.84. Do not quote the d columns as matched-pixel errors.
5. §6: Classic+NL has Middlebury rank "13/65", HS "rank=67", while §3 says 73 methods are listed. A rank of 67 does not fit a total of 65; the numbers may come from different dates.
6. Fig. 4 caption: "5 out of the 49 clips are shown". The data set has 35 clips; 49 is the number of flow fields per clip. It may be the number of Lookalike clips, which is not stated elsewhere.
7. §6 lists five methods in its introduction; Table 1 has six, adding Classic+NL-Fast (used also in §4 and §5), which is not described. sun2010-secrets calls its own fast version "Classic+NL"; the two names should not be equated.
8. §1 says perturbed sequences have modified "camera and object motion"; §4 says the offsets apply to the camera and stationary objects.

# Not stated

- EPE formula and averaging order (derived: the fixed shares of item 4 fit an average over all test pixels together); file format of the flow fields; direction of the $y$ axis of the stored flow.
- Whether pixels leaving the image are counted as unmatched.
- What the invalid pixel maps mark and whether those pixels are excluded from the measures.
- Depth-gradient threshold of the motion boundaries.
- Lengths of the six shorter sequences; names of the clips.
- Settings, run times and hardware of the evaluated methods.
- Which pass Fig. 6 and the image statistics use.

# Atlas update plan

A data set and benchmark: no algorithm, model or concept page of its own is proposed (the wave plan gives it a note only). It feeds the optical-flow survey and the numbers on flow model pages. No relation is confirmed or proposed.

## UPDATE: optical-flow
Section: evaluation / survey
- Error measure: EPE; Sintel's measures (all, matched, unmatched, distance and speed bands) and three passes; add this paper to `sources.references`.
- Sizes: 35 clips, 23 training and 12 test, 1024×436, 24 fps; quote 1041 training pairs only as derived or from a source that states it.
- Dated baselines (2012): Final-pass EPE 9.15 (LDOF) to 11.95 (H-L1) against 0.32 to 0.5 on Middlebury.
- Limits: physics violations, no transparency, synthetic.

## UPDATE: raft
Section: none required
- The page reports Sintel-final EPE; if the pass or the withheld test set needs a citation, this is the source.

## UPDATE: horn-schunck
Section: none required
- No edit proposed; HS on Sintel (9.64 Final) is a result of the [17] reimplementation.

# Provenance

- Abstract, motivation: p. 611. Fig. 1, p. 612. Passes (Fig. 2), advantages, fraud detection, headline numbers: pp. 612-613. Contributions: p. 614.
- Previous data sets: §2, pp. 614-615.
- Design decisions, sizes, resolution, motion, ranking: §3, pp. 615-616.
- Ground truth: §4, p. 616. Clips, perturbation: p. 617. Passes, Fig. 3, motion boundaries: p. 618. Distance bins, unmatched pixels, physics, submission, release: p. 619.
- Statistics: §5, pp. 619-621; Fig. 4, p. 620; Fig. 5, p. 621.
- Baselines: §6, pp. 621-623; Table 1, p. 622; Figs. 6-7, p. 623.
- Conclusions and extensions: §7, pp. 623-624. References, pp. 624-625.

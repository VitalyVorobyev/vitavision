---
paper_id: lewis1995-fast-ncc
title: "Fast normalized cross-correlation"
authors: ["J. P. Lewis"]
year: 1995
url: http://scribblethink.org/Work/nvisionInterface/nip.pdf
created: 2026-12-13
relevant_atlas_pages: [integral-image, convolution, lucas-kanade, klt-tracker, feature-matching]
---

# Setting

Template (feature) matching by normalized cross-correlation (NCC) for feature tracking: an image `f`, a feature (template) `t` of size N x N, and a search window of size M x M; the output is the correlation-coefficient surface `gamma(u, v)` over template positions (u, v) whose maximum locates the match (§2, Eq. 2; §4). The application context is special-effects feature tracking in film and video (§6). The paper's contribution is computational: obtaining the NCC of Eq. (2) using a transform-domain (FFT) numerator plus running-sum tables for the denominator (§5). It is explicitly not a claim that NCC is the best tracker (§3).

# Core idea

The squared Euclidean distance between image and template, `d2_{f,t}(u,v) = sum_{x,y} [f(x,y) - t(x-u, y-v)]^2`, expands into `f^2 - 2 f t + t^2`; the `t^2` sum is constant, and if the `f^2` sum is approximately constant the cross-correlation `c(u,v) = sum f(x,y) t(x-u,y-v)` (Eq. 1) measures similarity (§2). Eq. (1) is not robust to varying image energy, depends on feature size and is not invariant to amplitude change; the correlation coefficient (Eq. 2) fixes this by normalizing both image and feature vectors to unit length (§2). Writing `f'` and `t'` for the mean-removed images, the numerator is `gamma_num(u,v) = sum f'(x,y) t'(x-u,y-v)` (Eq. 3), a convolution with the reversed template, computed as `F^-1{ F(f') F*(t') }` (Eq. 4) (§4). Because the template is zero-mean, the local-image-mean term of the numerator vanishes, so the same FFT evaluates the numerator without computing the local mean per position (§5). The template norm is precomputed (the feature can be pre-normalized to length one, §5). The expensive part is the per-position image-mean and energy term `sum [f - f_bar_{u,v}]^2`; it is obtained from two running-sum tables, `s(u,v)` (image) and `s2(u,v)` (image squared), via four lookups in each table per position (§5). In effect the paper combines a transform-domain numerator with a summed-area-table denominator (note's inference: the paper itself says only that the running-sum technique "has been independently used in" a number of fields, citing Crow [5] for a graphics use, §5).

Equations as stated, with locators:

- Distance (unnumbered, §2): `d2_{f,t}(u,v) = sum_{x,y} [f(x,y) - t(x-u,y-v)]^2`.
- Expansion (unnumbered, §2): `d2 = sum [f^2(x,y) - 2 f(x,y) t(x-u,y-v) + t^2(x-u,y-v)]`.
- Eq. (1), §2: `c(u,v) = sum_{x,y} f(x,y) t(x-u,y-v)`.
- Eq. (2), §2: `gamma(u,v) = sum [f(x,y) - f_bar_{u,v}][t(x-u,y-v) - t_bar] / { sum [f - f_bar_{u,v}]^2 * sum [t - t_bar]^2 }^0.5`, where `t_bar` is the feature mean and `f_bar_{u,v}` the mean of `f` in the region under the feature. The paper names (2) "normalized cross-correlation".
- Eq. (3), §4: `gamma_num(u,v) = sum f'(x,y) t'(x-u,y-v)` with `f' = f - f_bar_{u,v}`, `t' = t - t_bar`.
- Eq. (4), §4: `F^-1{ F(f') F*(t') }`; the complex conjugate reverses the feature via `F f*(-x) = F*(omega)`.
- Numerator rewritten (unnumbered, §5): `gamma_num(u,v) = sum f(x,y) t'(x-u,y-v) - f_bar_{u,v} sum t'(x-u,y-v)`; the second term is zero because `t'` has zero sum, so (4) can be used.
- Running sums (unnumbered, §5): `s(u,v) = f(u,v) + s(u-1,v) + s(u,v-1) - s(u-1,v-1)`; `s2(u,v) = f^2(u,v) + s2(u-1,v) + s2(u,v-1) - s2(u-1,v-1)`; with `s(u,v) = s2(u,v) = 0` when either `u, v < 0`.
- Energy under the feature at (u,v) (unnumbered, §5): `e_f(u,v) = s2(u+N-1, v+N-1) - s2(u-1, v+N-1) - s2(u+N-1, v-1) + s2(u-1, v-1)`; "similarly for the image sum under the feature" (the paper writes only the `s2` case; the `s` case is not written out).
- Marginal stability (§5): z-transform `H(z) = 1/(1 - z^-1)` (one-dimensional version) has a pole at `z = 1`.

# Claimed contributions

The paper has no enumerated contribution list; the claims below are its own statements, anchored by location.

- C1: unnormalized cross-correlation can be efficiently normalized using precomputed integrals of the image and image^2 over the search window (Abstract: "short paper shows that unnormalized cross correlation").
- C2: NCC can be obtained from transform-domain correlation (§1, §5), where previously it "been computed in the spatial domain for this reason." because the normalized form lacks a simple frequency-domain expression (Abstract; §1).
- C3: the new algorithm in some cases provides an order of magnitude speedup over spatial domain computation of normalized cross correlation (§1; fragment "algorithm in some cases provides an order of magnitude"). Supported by Table 1 and Fig. 1 (§6); Table 2 compares against the commercial Flint system, not spatial NCC.
- C4 (scope disclaimer, not a contribution): "This paper does not advocate the choice" of NCC over alternate approaches; it concludes NCC is a reasonable choice for some applications (§3).
- Priority: §1 describes it as a recently introduced algorithm [10] and says the paper presents a version of a familiar and widely used algorithm. Reference [10] is the 1995 Vision Interface paper (see Provenance).

# Assumptions

1. Hard: the template is rigid, axis-aligned and unscaled; NCC is not invariant with respect to imaging scale, rotation and perspective distortions (§3; the paper writes "It is clear that normalized cross-correlation (NCC) is not").
2. Hard: the numerator trick needs the zero-mean template `t'` so that the `f_bar` term cancels (§5).
3. Hard (as a speed claim): FFT size is a common power of two, `f'` and `t'` zero-extended (§4). The speedup depends on the ratio N/M and on M (§4, Fig. 1).
4. Soft: tables `s`, `s2` are built over the whole search window, about `3M^2` operations (§5).
5. Soft: translation-only motion between frames is assumed by the NCC search; motion beyond that needs the more sophisticated (possibly multi-resolution) matching scheme the paper mentions (§3).

# Failure regime

- Direct spatial computation of Eq. (3) is faster than the FFT method when M is much larger than N: the direct method is "faster than the" transform method (§4). The transform method becomes relatively more efficient as N approaches M and for larger M, N (§4).
- Non-transform fast convolution algorithms are faster than direct convolution but slower than transform convolution at moderate sizes, and do not address the denominator of (2) (§4.1).
- Running-sum tables are marginally stable; the paper says the computation should "use large integer rather than" floating-point arithmetic (§5).
- Small features in blurred or noisy imagery do not give usable matches; the paper's Fig. 2 caption says a 10^2 or smaller area of the shown region would not provide a usable feature and the chosen feature is more than 40^2 pixels (§6, Fig. 2). Reported practical sizes are features of 20^2 and larger and search windows of 50^2 and larger (§6).
- NCC fails to track objects under scale, rotation or perspective change (§3, as above).
- Textured/repeated patterns mislead SSDA and gradient descent through narrow extrema (§3); NCC is not claimed to be immune, but the paper does not discuss NCC failing on repeated texture (note's inference: nothing is stated either way).
- Frequency-domain alternatives discussed in §4.2: high-pass pre-filtering has a problematic cutoff choice (low cutoff leaves energy variation, high cutoff removes information); phase correlation weights all transform components equally.

# Numerical sensitivity

- Operation counts as stated (§4, §5), with M^2 the search window and N^2 the feature:
  - direct numerator, Eq. (3): about `N^2 (M-N+1)^2` additions and `N^2 (M-N+1)^2` multiplications (§4);
  - FFT version of Eq. (3): `12 M^2 log2 M` real multiplications and `18 M^2 log2 M` real additions/subtractions (§4);
  - direct method when M >> N: about `N^2 M^2` multiplications/additions (§4);
  - per-position mean and energy computed directly: almost `3 N^2 (M-N+1)^2` operations, counting add, subtract, multiply as one each (§5);
  - §5 notes this direct mean/energy computation is more than the direct computation of (3) and may considerably outweigh the transform numerator (4), which is why the tables are needed.
  - template length precomputation: about `3 N^2` operations (§5);
  - building the tables `s`, `s2`: about `3 M^2` operations, which §5 says is less than the numerator via Eq. (4) and considerably less than `3 N^2 (M-N+1)^2`.
- Table construction may be fused with a row-scan search so the table need not be stored (§5); §5 says table size is not a major concern on a general-purpose computer.
- Marginal stability of `s`, `s2` (pole at z = 1) argues for integer accumulation (§5).
- Phase correlation: spectra normalized to unit magnitude (§4.2). With typical image correlation `rho ~ 0.95` the best pre-filtering is "approximately Laplacian rather than a pure whitening" (§4.2).

# Applicability

- Use when: translation-only template tracking or matching with a rigid feature, large template and search window, where the NCC surface is wanted as-is (§3, §6).
- Don't use when: scale, rotation or perspective change dominates (§3); when M is much larger than N (direct is faster, §4).
- Compared against (the paper's own statements, §3): SSDA ("does not guarantee finding" the maximum of the correlation surface); gradient descent (Lucas-Kanade [12], Shi-Tomasi [19]); snakes; wavelet/multi-resolution coarse-to-fine; §6 compares timing with a commercial compositor (Flint). Default-choice argument (paraphrase of §3): NCC makes few requirements on the image sequence and has no parameters to be searched.

Performance data (copied from the PDF page 5, §6):

- Table 1 (100 MHz R4000, identical features and search windows, includes a 16^2 sub-pixel search [17] computed with direct Eq. (2) in all cases): search window 168 x 86, 896 frames: direct NCC 15 hours, fast NCC 1.7 hours; search windows 115 x 200 and 150 x 150, 490 frames: direct NCC 14.3 hours, fast NCC 57 minutes.
- Table 2 (wall-clock times on a short sequence, unloaded 200 MHz R4400, 380 MB memory, no swapping; Flint settings MATCH LUM (ONLY), FIXED REF, OVERSAMPLE OFF): feature 40^2, search window 110^2: Flint 1 min. 40 seconds; fast NCC 16 seconds (subpixel=1); fast NCC 21 seconds (subpixel=8); Flint n/a for the subpixel=8 row. The caption adds "subpixel search is only available in the more expensive" Flame system (fragment; caption wraps)
- Fig. 1: a 3-D surface of measured relative performance (transform versus spatial NCC) against search-window size (depth axis, ticks 20, 50, 80, 110) and feature-to-window size ratio (axis ticks 0.4 to 0.9); the vertical axis is marked at 0 and 10 and the surface rises above 10 at large windows. No numeric values are printed beyond the tick marks. The text says relative performance "increases along the window size axis" and that a higher-resolution plot would show a ripple tied to the bounding power of two (§6).
- Fig. 2: a tracked out-of-focus, film-grain feature from Forest Gump; only illustrative (§6).
- The cache text renders superscripts as plain digits (16^2 as "162", 40^2 as "402", 10^2 as "102", 110^2 as "1102"); the values above are read from the PDF.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| lucas-kanade (also lucas1981-lucas-kanade) | Gradient Descent Search: translation between adjacent frames is small then the translation can be obtained by gradient descent [12]; among its drawbacks, the search is inherently serial, "whereas NCC permits parallel implementation." (§3) | compared_with (from a future NCC page toward lucas-kanade) | low | A practitioner-choice framing by a paper that is promotional toward NCC; the §3 text says it "does not advocate the choice" of NCC over alternate approaches. Lucas-Kanade is a refinement method requiring small motion; confirm against its note before committing. |
| klt-tracker / shi-tomasi1994-features | "Reference [19]" derives an optimal feature tracking scheme within the gradient search framework, but the limitations of this framework are not addressed (§3; [19] is Shi and Tomasi, "Good Features to Track") | none (data-flow/positioning only) | low | Same peer framing as above, at most compared_with; the paper states no build-on relation. |
| crow1984-summed-area / integral-image | the technique of computing a definite sum from a precomputed running sum "has been independently used in" a number of fields, and "a computer graphics application is" developed in [5] (§5; [5] is Crow, Summed-Area Tables) | none (prerequisite: integral-image on the new page) | high | The paper uses the running-sum table as a named component of its method, chronology 1984 to 1995 is respected. The paper says "independently", so it claims no derivation from Crow; if that matters, drop the edge. |
| convolution | Eq. (3) is a convolution of the image with the reversed feature t'(-x,-y), computed by Eq. (4) via the convolution theorem (§4) | none (prerequisite, not a relation) | high | Express as a `prerequisites` entry on the new page. |
| feature-matching | NCC is acknowledged as a default choice in many applications where feature tracking is not itself a subject of study (§3) | none (Rule B) | low | feature-matching covers descriptor matching; not the same problem class as template NCC. |
| Kuglin and Hines phase correlation [9]; Barnea and Silverman SSDA [2]; Burt, Yen and Xu [4] | NCC "provides the best performance" in all image categories of an empirical study of five template-matching algorithms [4] (§3); phase correlation is a more robust approach than high-pass filtering (§4.2) | none | high | Not registered in docs/papers/index.yaml (only crow1984-summed-area, lucas1981-lucas-kanade, shi-tomasi1994-features among the cited works are registered, checked). Name them in prose, not as targets. |

# Connections

- Builds on: none stated. Cites [crow1984-summed-area] as a graphics application of the running-sum technique (§5); discusses [lucas1981-lucas-kanade] and [shi-tomasi1994-features] as the gradient-descent alternative (§3). The paper cites [19] Shi-Tomasi and [12] Lucas-Kanade only as alternatives, so these are not upstream dependencies of the method itself.
- Enables: none stated.
- Refutes / supersedes: none; the paper says it does not advocate NCC over alternatives (§3).

# Atlas update plan

New-page assessment: the page criterion for an algorithm page is a clear method with a substantive technical contribution not on an existing page. Checked: `content/algorithms` has no template-matching/NCC page (grep of `ls content/algorithms content/concepts` found none; `lucas-kanade.md` line 111 only mentions NCC as a limiting case). A single-source concept page "template matching" would not meet the 3-source rule on this note alone, so propose the algorithm page.

## NEW: fast-normalized-cross-correlation
Type: algorithm
Category: features (note's inference: same domain as klt-tracker, integral-image)
Primary source: this paper (lewis1995-fast-ncc)
- Goal: locate a rigid template in a search window by maximizing the correlation coefficient of Eq. (2); state the three failings of raw correlation Eq. (1) (§2: energy-dependent, feature-size-dependent range, not amplitude-invariant).
- Algorithm: Eq. (2) definition; mean-removed numerator via FFT, Eqs. (3)-(4); precomputed unit-norm template (§5); `s`, `s2` recursions and the four-term `e_f` lookup for the local energy (§5).
- Implementation notes: operation counts from §4/§5 listed under Numerical sensitivity; integer accumulation for the marginally stable tables (§5); zero-pad to a common power of two (§4); direct computation wins when M >> N (§4). Per the repo's page policy, no personal benchmarks; Tables 1 and 2 can be cited as the paper's own measurements with their hardware.
- Remarks: not invariant to scale, rotation, perspective (§3); alternatives SSDA, gradient descent, snakes, multi-resolution (§3); the paper's own non-advocacy (§3); sub-pixel refinement was a 16^2 search computed with direct Eq. (2) (Table 1 caption).
- Prerequisites to propose: convolution, integral-image (verify slugs exist; both do on disk).
- Relations (proposals only, unconfirmed): compared_with lucas-kanade (low, with a caution that Lucas-Kanade is a gradient refinement requiring small motion). See Stated relations.
- References: this paper; crow1984-summed-area; lucas1981-lucas-kanade; shi-tomasi1994-features. Cited-but-unregistered works (Kuglin and Hines, Barnea and Silverman, Burt et al., Tian and Huhns, Lewis 1995 conference version) are named in prose only.

## UPDATE: integral-image
Section: Where it appears / Remarks
- Add (only if the new page is authored): the paper applies the running sum of the image and of the image squared to compute local mean and energy for NCC denominators (§5); Lewis cites Crow [5] and says the technique "has been independently used in" a number of fields.

# Provenance

- Edition: the cached document is not the 1995 conference paper itself. Its first-page header block reads: "This is an expanded version of a" / "paper from Vision Interface, 1995" / "(reference [10])" (page 1, top right; the text wraps over three lines in the cache). Reference [10] is, per the reference list, "J. P. Lewis, “Fast Template Matching”, Vision Inter-" / "face, p. 120-123, 1995." So the conference paper's own title is "Fast Template Matching" (pp. 120-123); this document is its expanded version and is titled "Fast Normalized Cross-Correlation" (author's affiliation on page 1: Industrial Light & Magic; current address Interval Research). The expansion's own Abstract calls itself a "short paper" and §1 refers to the algorithm as recently introduced in [10]. The registry stanza in `docs/papers/index.yaml` is titled "Fast normalized cross-correlation", venue "Vision Interface (expanded version of the 1995 paper)", year 1995.
- Locators used throughout use this document's section and equation numbers: §1 Introduction, §2 Template Matching by Cross-Correlation (Eqs. 1, 2), §3 Feature Tracking Approaches and Issues, §4 Transform Domain Computation (Eqs. 3, 4; §4.1 Fast Convolution; §4.2 Phase Correlation), §5 Normalizing (unnumbered running-sum and `e_f` equations), §6 Performance (Tables 1, 2; Figs. 1, 2). The document is 7 PDF pages; the content is on pages 1 to 6 (§6 ends in the left column of page 6); references are on pages 6 to 7.
- Quotes verified verbatim as single lines in the cached text: "This is an expanded version of a"; "paper from Vision Interface, 1995"; "(reference [10])"; "short paper shows that unnormalized cross correlation" (Abstract); "been computed in the spatial domain for this reason." (Abstract); "algorithm in some cases provides an order of magnitude" (§1); "This paper does not advocate the choice" (§3); "Despite the age of the NCC algorithm and the existence" (§3); "found that NCC provides the best performance" (§3); "whereas NCC permits parallel implementation." (§3); "does not guarantee finding" (§3, SSDA); "the direct method is faster than the" (§4); "approximately Laplacian rather than a pure whitening." (§4.2); "has been independently used in" and "a computer graphics application is" (§5); "The computation should thus use large integer rather than" (§5); "The algorithm described in this paper was developed for" (§6; the movie Forest Gump, 1994).
- Equations read on PDF pages 1 to 4 (page 1: distance and Eq. 1; page 2: Eq. 2; page 3: Eqs. 3-4; page 4: running sums, `e_f`). Tables 1, 2 and Figs. 1, 2 read on PDF page 5.
- OCR/layout caveats: the cache text is two-column pdftotext output with fractions and summation limits scrambled; the superscripts in "16^2", "40^2", "110^2", "10^2", "20^2", "50^2" and "image^2" appear as plain digits. In Fig. 1 axis labels were read from the rendered page.

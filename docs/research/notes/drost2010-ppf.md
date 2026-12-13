---
paper_id: drost2010-ppf
title: "Model globally, match locally: Efficient and robust 3D object recognition"
authors: ["B. Drost", "M. Ulrich", "N. Navab", "S. Ilić"]
year: 2010
url: https://cvg.cit.tum.de/_media/teaching/ss2019/seminar_3dcv/material/drost2010cvpr.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, hough-transform, ransac, feature-descriptors, feature-matching]
---

# Setting

Recognition and 6-DoF pose recovery of free-form 3D objects in 3D point clouds, without a coarse pose as input. Paper (§2, p.2): "we are only interested in methods for object registration that do not need a coarse pose as input" (verbatim; the sentence is split across lines in the cache).

- Input: a model `M` and a scene `S`, each "represented as a finite set of oriented points, where a normal is associated with each point" (§3, p.2). The paper says such sets "can be easily computed from meshes or point clouds". Sensors named in §1: laser scans, TOF cameras, stereo.
- Output: rigid pose(s) of the model in the scene (rotation + translation); several clusters (instances) may be returned (§3.4, p.4). Poses are not refined (no ICP) in any reported timing or result (§4, p.5).
- No camera intrinsics, no images: this is a 3D-3D registration/recognition method, not a PnP-style 2D-3D one (note's inference from the problem statement).

# Core idea

"Model globally, match locally": the offline model description stores, in a hash table, the point pair feature of *all* pairs of model points; the online stage picks a sparse set of scene reference points, pairs each with all other scene points, looks up each scene pair's feature in the table, and lets every retrieved model pair vote for a "local coordinate" (m_r, α) (§3, p.2–4).

**Point pair feature (Eq. 1, §3.1, p.3).** For two oriented points m1, m2 with normals n1, n2, set d = m2 − m1 and

F(m1, m2) = ( ‖d‖₂ , ∠(n1, d) , ∠(n2, d) , ∠(n1, n2) ),

where ∠(a, b) ∈ [0; π] is the angle between two vectors. Components per Fig. 2(a) caption: F1 = distance of the points, F2 and F3 = angles between the normals and the vector defined by the two points, F4 = angle between the two normals. "Contrary to [23], our feature F is asymmetric" (§3.1): F(m1, m2) ≠ F(m2, m1) in general because F(m2, m1) = (F1, π − F3, π − F2, F4) (note's inference from the definition). The feature is described as "similar to the surflet-pair feature from [17, 23]" (§3.1) — [17] = Rusu FPFH (id rusu2009-fpfh), [23] = Wahl et al. 2003 (no registered id).

**Quantisation and global model description (§3.2, p.3).** Distances are sampled in steps d_dist and angles in steps d_angle = 2π / n_angle. "Feature vectors whose discrete versions are equal are then grouped together." The description is a mapping L : Z⁴ → A ⊂ M², sending each sampled 4-D feature to the set A of all model pairs (m_i, m_j) with that feature; "in practice" it is a hash table indexed by the sampled feature F, so "all model features F_m(m_i, m_j) that are similar to a given scene feature F_s(s_i, s_j) can then be searched in constant time by using F_s as a key" (§3.2). Fig. 2(b): pairs with similar F are stored in the same table slot.

**Local coordinates (§3.3, p.3–4).** Take a reference point s_r ∈ S assumed to lie on the object. If so, some m_r ∈ M corresponds to it. After aligning the two points and their normals, one degree of freedom remains: rotation about the normal of s_r. The pose is therefore the pair (m_r, α), "the local coordinates of the model with respect to reference point s_r". Local coordinates have three degrees of freedom (one angle, two for a point on the model surface) versus six for a general rigid motion (p.4).

A scene pair (s_r, s_i) is aligned to a model pair (m_r, m_i) of similar feature by (Eq. 2)

s_i = T_{s→g}⁻¹ R_x(α) T_{m→g} m_i,

where (Fig. 3 caption, p.4) T_{m→g} translates m_r to the origin and rotates its normal n_r^m onto the x-axis, T_{s→g} does the same for the scene pair (so T_{m→g} n_r^m = T_{s→g} n_r^s = e1), and R_x(α) is the rotation about the x-axis by α that fixes the residual misalignment of the images of s_i and m_i.

**Voting (§3.3, p.4).** For a fixed s_r a two-dimensional accumulator array is created: N_m rows = |M| (number of model sample points), N_angle columns = n_angle sampling steps of α; it "represents the discrete space of local coordinates for a fixed reference point". s_r is paired with every other s_i ∈ S; F_s(s_r, s_i) is the hash key; each returned model pair (m_r, m_i) gives an α via Eq. 2 and a vote is cast for (m_r, α). After all s_i are processed, the accumulator peak is the optimal local coordinate, from which the global rigid motion follows; "all peaks that received a certain amount of votes relative to the maximum peak are used" (the fraction is not given). The scheme is "similar to the Generalized Hough Transform and very efficient since the local coordinates only have three degrees of freedom".

**Efficient voting loop (Eq. 3, §3.3, p.4).** To avoid solving Eq. 2 per pair, split α = α_m − α_s with α_m, α_s depending only on the model pair and the scene pair respectively. Writing R_x(α) = R_x(−α_s) R_x(α_m) and using R_x⁻¹(−α_s) = R_x(α_s):

t = R_x(α_s) T_{s→g} s_i = R_x(α_m) T_{m→g} m_i ∈ ℝx + ℝ₀⁺y,

i.e. t lies in the half-plane bounded by the x-axis and the non-negative y-axis; "for each point pair in the model or in the scene, t is unique". α_m is precomputed per model pair offline and stored in the model descriptor; α_s is computed once per scene pair (s_r, s_i); "the final angle α is a simple difference of the two values."

**Pose clustering (§3.4, p.4).** Because a reference point must lie on the object, several reference points are used; each yields poses (accumulator peaks). Poses are clustered so that all poses in one cluster "do not differ in translation and rotation for more than a predefined threshold" (value not given). A pose's score = number of votes it received; a cluster's score = sum of its poses' scores. The best cluster's poses are averaged to give the result; several clusters can be returned for multiple instances. Stated purpose: removing isolated low-score poses (stability) and the averaging step "increases the accuracy of the final pose".

# Claimed contributions

- C1: A new method that "creates a global model description based on oriented point pair features and matches that model locally using a fast voting scheme" (Abstract, p.1).
- C2: The global description "consists of all model point pair features and represents a mapping from the point pair feature space to the model, where similar features on the model are grouped together", allowing "much sparser object and scene point clouds, resulting in very fast performance" (Abstract; §1).
- C3: Recognition is "done locally using an efficient voting scheme on a reduced two-dimensional search space" (Abstract) — local coordinates (m_r, α) (§3.3).
- C4: Better recognition rates than Spin Images and Tensors under noise, clutter and occlusion: "we obtain better results than Spin Images [7] and Tensors [10] in terms of recognition rates and efficiency" (§1, p.2); "with a slight or even no sacrifice of the recognition performance our method is much faster then the current state of the art approaches" (Abstract).
- C5: Closing summary: "We introduced an efficient, stable and accurate method to find free-form 3D objects in point clouds" (§5, p.7).
- C6: Independence from local surface information and from a RANSAC post-processing step (independence from local surface information: §5, p.7; no RANSAC post-processing: §2, p.2, quoted in Stated relations).

# Assumptions

1. Both model and scene are sets of oriented points (normals available or computable). Hard: the feature uses normals directly; the experiments recompute normals by plane fitting after resampling (§4, p.5).
2. At least one chosen scene reference point lies on the object of interest (§3.3, §3.4). Soft: handled by using many reference points; success probability rises with the reference-point count (Fig. 7b trade-off).
3. Object is rigid; pose is a rigid motion (§3.3).
4. The model has enough sampled points that corresponding model pairs exist at the quantisation step (note's inference; the paper subsamples model and scene identically, §4).
5. A global (not local) surface description is meaningful: the model is a full object model whose all point pairs are tabulated (§3.2, §4: "all point pairs in the subsampled model cloud were used").
6. Model and scene are sampled in the same way with the same parameters (§4, p.5: "The scene and the model are sampled in the same way and the same parameters were used for all experiments except where noted otherwise").

# Failure regime

- Highly occluded objects are missed first: "The missed objects are mostly the highly occluded ones" (§4.1, p.6). Numbers: with |S|/5 reference points, 98% of objects with more than 15% visible surface (<85% occlusion) were found; 89.3% of all objects (§4.1).
- Fewer reference points trade recall for speed: with |S|/40, 77.2% of all objects and 89.1% of those >15% visible (§4.1).
- Detection rate under additive Gaussian noise stays near 1 for small σ and falls at large σ; read from Fig. 6(b) (p.6, plot only, text gives no numbers): ≈1 up to roughly σ = 2–3 and ≈0.6 at the right end of the axis (σ ≈ 5.5). Unit of σ in the plot axis is not labelled; the text says noise std is "relative to the object's diameter" and Fig. 6(a) uses σ = 5% of the model diameter. Values are approximate plot readings (?).
- Coarser sampling (τ_d = 0.04 vs 0.025) lowers recall on the Mian set: 89.2% vs 97.0% for objects with <84% occlusion (§4.2, p.7). The τ_d = 0.04 run also used |S|/10 instead of |S|/5 reference points (Fig. 8 caption), so the drop and the >40x speed-up combine both changes.
- The paper makes no claim about symmetric/ambiguous objects, repeated structure beyond self-similar parts ("We will show that our approach has no problem with such self-similar objects", §2, p.2), or large scene extents.

# Numerical sensitivity

- Feature space quantisation: d_dist = τ_d · diam(M) (relative to model diameter, "independent from the model size"), default τ_d = 0.05; n_angle = 30, giving d_angle = 2π/30 = 12°, "a variation of the normal orientation in respect to the correct normal orientation of up to 12°" (§4, p.5). (Note's inference: since ∠ ∈ [0, π] and the step is 12°, only 15 angle bins are populated per angle component.)
- Poses from the accumulator "will only approximate the ground truth due to different sampling rates of the scene and the model and the sampling of the rotation in the local coordinates" (§3.4); clustering + averaging mitigates this; no refinement is used in the experiments.
- Normals are recomputed after resampling "by fitting a plane into the neighbourhood of each point" so that they match the sampling level and avoid fine details such as wrinkles (§4, p.5). Neighbourhood size is not given.
- Detection success criterion (synthetic): translation error < diam(M)/10 and rotation error < 12° (§4.1, p.6) — a coarse criterion.
- No precision/floating-point discussion in the paper.

# Applicability

- Use when: rigid, free-form 3D objects with known 3D model in a 3D point cloud (laser scan, range scan, TOF, stereo), no pose prior, want fast detection of multiple instances in clutter and partial occlusion (§1, §4).
- Don't use when: only 2D images are available (input is a 3D point set); the paper provides no object-class generalisation or textured/photometric cues (the method uses geometry only).
- Compared against (in the paper): Spin Images (Johnson & Hebert [7]) and Tensor Matching (Mian et al. [10]) on the Mian et al. dataset (§4.2).
- Sampling / complexity (§4, p.5): model and scene both subsampled so that points are at least d_dist apart; "1/5th of the points in the subsampled scene were used as reference points" by default; reference-point fractions 1/5, 1/10 and 1/40 are varied in §4.1; offline model construction "took several minutes for each model" (all pairs of the subsampled model). The paper gives **no asymptotic complexity statement**; it states only that hash lookup is constant time (§3.2) and that the search is reduced to a 2-D accumulator per reference point (§3.3). Matching time is reported to depend on the number of reference points (§4.1: "Both the recognition rate and the execution time depend on the number of used reference points").
- Implementation/hardware (§4): Java, 2.00 GHz Intel Core Duo T7300, 1 GB RAM, single thread; timings include scene subsampling, normal calculation, voting and pose clustering; a C++/parallel implementation is expected "would significantly speed up" matching (an assumption of the authors).

## Experiments

All conditions below from §4 (p.5–7).

**Common settings (p.5).** d_dist = τ_d diam(M), τ_d = 0.05 default; n_angle = 30; subsampling to min distance d_dist; 1/5 of subsampled scene points as reference points; normals recomputed by plane fitting; no ICP; same parameters for all experiments except where noted.

**Models (Fig. 5, p.5).** Top row: the five objects of the Mian et al. scenes [11, 10] (the rhino is excluded from comparisons, as in the original paper). Bottom row: Clamp and Cross Shaft (the authors'), Stanford Bunny [22]. Synthetic experiments use T-Rex, Chef, Bunny, Clamp (§4.1).

**E1: single-object synthetic scenes with noise (§4.1, Fig. 6, p.6).** 4 models × 50 viewing directions = 200 point clouds; additive Gaussian noise with std relative to object diameter, applied before subsampling. Metric: detection rate (object counted as detected if pose error < diam(M)/10 translation and 12° rotation). Fig. 6(a): Bunny with σ = 5% of model diameter, pose recovered in 0.96 s. Fig. 6(b): curve of detection rate vs σ (plot only; see Failure regime).

**E2: multi-object synthetic scenes (§4.1, Fig. 7, p.6).** 50 scenes, 4 to 9 randomly placed objects from the four models (instances may repeat), 347 objects total; mean |S| ≈ 1690 points. Occlusion and clutter defined per object instance (Eqs. 4–5; occlusion definition credited to [7], clutter to [10]):

occlusion = 1 − (model surface area in the scene) / (total model surface area)   (Eq. 4)
clutter = 1 − (model surface area in the scene) / (total surface area of scene)   (Eq. 5)

Three runs with 1/5, 1/10 and 1/40 of scene points as reference points. Results: |S|/5: 89.3% of all objects, 98% of objects with >15% visible (<85% occlusion); |S|/40: 77.2% of all objects, 89.1% of objects >15% visible, "roughly 4 times faster". Fig. 7(b) legend timings: 1.32 s/object (|S|/5), 0.76 s/object (|S|/10), 0.35 s/object (|S|/40); plot x-axis is occlusion from about 0.67 to 0.92.

**E3: Mian et al. real range-scan dataset (§4.2, Fig. 8, p.7).** 50 scenes captured with a Minolta range scanner, 4 or 5 of the Fig. 5 objects each, known ground truth; rhino excluded (spin images failed to detect it in any scene). Each object searched in every scene; the best-scoring pose from pose clustering is compared with ground truth. Two runs with different τ_d. Comparison data for Spin Images and Tensor Matching taken from [10]; "the parameters of spin images were set to yield maximum performance, resulting in a very large runtime". Numbers:

| method | recognition rate, objects with <84% occlusion | time per object |
|---|---|---|
| Ours, τ_d = 0.025 | 97.0% | 85 s (Fig. 8 legend); text: "approximatly as fast as the Tensor Matching" |
| Tensor matching (Mian et al.) | 96.6% | 90 s (Fig. 8 legend) |
| Spin images (Johnson & Hebert) | 87.8% | 2 h (Fig. 8 legend) |
| Ours, τ_d = 0.04 | 89.2% | 1.97 s (legend); text: "more than 40 times faster … less than 2 seconds per object instance" |

"The values relative to the 84%-boundary was taken from [10]". Fig. 8 caption: τ_d = 0.025 with |S|/5 reference points (green curve) and τ_d = 0.04 with |S|/10 (light blue). Clutter: "The recognition rate in respect to clutter is similar"; for each target object "all the other objects are considered as clutter"; Fig. 8(d) plots our two runs vs % clutter only (no competitor curves). Occlusion axis 62–90%.

**E4: qualitative laser-scanner scenes (§4.2, Figs. 1 and 9).** Self-built laser scanning setup, no post-processing ("such as outlier removal and smoothing"); objects (e.g. clamps) found despite clutter, occlusion and noise; poses "seem accurate enough for object manipulation, such as pick and place applications". No numbers.

Note: the §4 default is 1/5 reference points 'except where noted otherwise'; the Fig. 8 caption records the exception (|S|/10 for the τ_d = 0.04 run), while the §4.2 text mentions only the τ_d change.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| `hough-transform` (slug) | "This is done using a voting scheme, which is similar to the" … "Generalized Hough Transform" (§3.3, p.4) | none (Rule B) | low | The paper cites the *Generalized* Hough Transform for primitive objects ([8,14,25]); the Atlas page `hough-transform` is the Duda–Hart line detector (different problem class: 2-D lines in a binary picture). Analogy in the mechanism only; no relation edge. |
| `ransac` / `fischler-bolles-ransac` (slugs) | "processing step such as RANSAC for grouping the" correspondences (§2, p.2; full sentence: "we do not require a post-processing step such as RANSAC for grouping the correspondences") | none | low | Positioning against descriptor-correspondence pipelines that group matches by RANSAC, not a statement about replacing RANSAC itself; both are hypothesis-grouping strategies in different problem settings. No edge. |
| Wahl et al. 2003 surflet-pair histograms ([23], no registered id) | "our method is based on the idea of surflet pairs" (§2, p.2); "Contrary to [23], our feature F is asymmetric." (§3.1) | none (no registered id) | — | Feature lineage; target has no id in `docs/papers/index.yaml` and no page. |
| `rusu2009-fpfh` (paper id; sibling note, no page) | "which is similar to the surflet-pair feature from [17, 23] and" (§3.1); "build a Point Feature Histogram of two-point descriptors for" all neighbouring points (§2) | none (no page) | low | The paper calls its feature similar to the surflet-pair feature of FPFH/Wahl; also lists [17] as a local-descriptor method. Revisit if an FPFH page is authored (candidate Rule C `feeds_into` only if the chronology and "built on" claim are confirmed from the FPFH note; not supported by this paper's text, which says "similar"). |
| `besl1992-icp` (paper id; sibling note, no page) | "Methods for refining a coarse registration, such as ICP [26]," (§2, p.2; [26] is Zhang 1994 iterative point matching, not Besl–McKay); "the pose was not refined by way of, for example, ICP [26], which would further increase the detection rate and accuracy" (§4, p.5) | none | low | The paper positions ICP as a refinement step needing a coarse pose, which this method supplies. Cited reference is Zhang 1994, not besl1992-icp. Data-flow only (the output of one can seed the other): no `feeds_into` edge. |
| Spin Images (Johnson & Hebert) and Tensors (Mian et al.), no ids/pages | "we obtain better results than Spin Images [7] and" "Tensors [10] in terms of recognition rates and efficiency." (§1, p.1) | none (no pages) | — | Empirical comparison on the Mian dataset (§4.2); targets have no pages. |
| `feature-descriptors` (slug) | "The problem with point descriptors is that they are of-" "ten sensitive to occlusion, noise and local clutter." (§2, p.2) | none (Rule B) | low | The Atlas concept is about 2-D image descriptors (note's inference: not read here for scope); the paper's critique is of 3-D point/surface descriptors. |

# Connections

- Builds on: Wahl et al. 2003 surflet pairs ("based on the idea of surflet pairs", §2). Described only as similar to (not built on): [rusu2009-fpfh] ("similar to the surflet-pair feature from [17, 23]", §3.1) and the Generalized Hough Transform (§1, §3.3). Compared against Johnson–Hebert spin images and Mian et al. tensors (§4.2).
- Enables: [hodan2018-bop] (authors include B. Drost; the paper under study does not mention BOP — note's inference from the registered author list only; no claim about content).
- Refutes / supersedes: none stated.

# Atlas update plan

## NEW: point-pair-feature-matching
Type: algorithm
Category: geometry (3-D object recognition / pose from point clouds) — check against schema `domain` list before drafting
Primary source: this paper (`drost2010-ppf`)
Criterion: a distinct method with several substantive technical contributions (the asymmetric 4-component feature Eq. 1, the hash-table global model with quantisation d_dist/d_angle, the (m_r, α) local-coordinate voting with the α = α_m − α_s decomposition Eq. 3, and pose clustering). No existing page covers it. Page criterion for an algorithm page is met.
- Goal: find rigid pose(s) of a known free-form 3-D model in a point cloud, no prior pose.
- Algorithm: Eq. 1 feature; quantisation (d_dist = τ_d·diam(M), n_angle = 30, d_angle = 2π/n_angle); offline hash table with stored α_m; online per reference point: pair with all scene points, look up, α = α_m − α_s, 2-D accumulator (|M| × n_angle), take peaks; pose clustering and averaging (§3.1–3.4).
- Implementation: parameters from §4 (τ_d 0.05 default, 1/5 scene points as reference points, subsample at min distance d_dist, recompute normals by plane fit); note that the paper reports no ICP refinement.
- Remarks: results table (E2/E3), speed–recall trade-off via τ_d and the reference-point fraction; failure on high occlusion; sparse-input claim. No asymptotic complexity in the paper.
- References: Drost 2010; Wahl 2003 surflet pairs; Mian 2006; Johnson–Hebert 1999; sibling `rusu2009-fpfh`, `besl1992-icp`, `hodan2018-bop`.
- Relations: none confirmed; see Stated relations (all "none"). Do not add `relations[]` entries without confirmation.

## UPDATE: pose-estimation
Section: scope / related pointer (optional, low priority)
- The page covers camera-pose problems (PnP, relative pose from two views). This paper's problem (3-D model to 3-D scene registration, no camera) is outside that scope; if the page gains a "see also" or scope note, point to the new page. No other change.

# Provenance

All locators refer to the 8-page PDF in `docs/papers/.cache/drost2010-ppf.pdf` (read from rendered pages; the `.txt` is two-column interleaved but the math is partly intact).

- Abstract: p.1; §1: p.1–2. §2 Related Work: p.2 (surflet pairs, GHT-based, RANSAC-based, Park et al., descriptors survey; the paper's text "The problem with point descriptors…" is at the end of §2).
- §3 intro (representation as oriented point sets, off-line/on-line phases): p.2–3.
- Eq. 1 and Fig. 2: §3.1, p.3. Hash-table mapping L : Z⁴ → A ⊂ M², d_dist and d_angle = 2π/n_angle: §3.2, p.3.
- Local coordinates, Eq. 2: §3.3, p.3 (Eq. 2 printed at the bottom of p.3); Fig. 3 and the transformation description: p.4.
- Voting scheme, accumulator dimensions N_m, N_angle, peak selection, efficient voting loop, Eq. 3, α = α_m − α_s: §3.3, p.4. Fig. 4 (voting visualisation): p.5. Note (note's reading; the paper does not flag it) a typo-level inconsistency in the Fig. 4 caption: it writes "s_i = T_{s→g}⁻¹ R_x(α) T_{s→g} m_i" (last transform labelled s→g) and "a vote is cast for the local coordinate (m_i, α)", while Eq. 2 and §3.3 use T_{m→g} and cast the vote for (m_r, α).
- Pose clustering: §3.4, p.4.
- §4 common parameters, hardware, timing conventions, model construction time: p.5. Fig. 5: p.5.
- §4.1 synthetic experiments, Eqs. 4–5, Fig. 6, Fig. 7, numbers 89.3%, 98%, 77.2%, 89.1%, 347 objects, |S| ≈ 1690: p.6.
- §4.2 Mian dataset comparison, 97.0 / 96.6 / 87.8 / 89.2 percent, timings 85 s / 90 s / 2 h / 1.97 s, Fig. 8: p.7. Fig. 7(b) legend timings 1.32 / 0.76 / 0.35 s per object: p.6.
- §5 Conclusion: p.7. References: p.7–8.
- Plot-read values in Fig. 6(b) are approximate readings of the figure (?).
- Complexity: confirmed by search of the cache that no complexity (big-O) statement appears.

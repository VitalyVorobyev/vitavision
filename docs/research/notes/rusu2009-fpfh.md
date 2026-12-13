---
paper_id: rusu2009-fpfh
title: "Fast Point Feature Histograms (FPFH) for 3D registration"
authors: ["R. B. Rusu", "N. Blodow", "M. Beetz"]
year: 2009
url: https://www.cvl.iis.u-tokyo.ac.jp/class2016/2016w/papers/6.3DdataProcessing/Rusu_FPFH_ICRA2009.pdf
created: 2026-12-13
relevant_atlas_pages: [fischler-bolles-ransac, ransac, feature-descriptors, feature-matching, pose-estimation]
---

# Setting

Rigid registration of overlapping 3D point-cloud views into one model: "by solving for the best rotation" "and translation (6 DOF) between the datasets such that the" "distance between the overlapping areas of the datasets is" "minimal" (§I; fragments of one sentence). The paper's scope is feature estimation and selection for point-correspondence search used in "used in geometrical-based alignment methods which bring" "the datasets into the convergence basin of non-linear opti-" "mization algorithms" (§I; fragments of one sentence). Inputs: point clouds with 3D coordinates and estimated surface normals (§II-A); no initial pose or known overlap assumed in the problem statement (§I). Output: a rough rigid transform (SAC-IA, §IV) that a local non-linear optimizer (Levenberg-Marquardt, §IV) then refines. The method is demonstrated on the Stanford bunny (partial views bunny00 and bunny90) and on an outdoor urban scan pair (Ljubljana dataset, ~45% overlap) (§II, §IV, §V). The paper states it is "incremental work from [1], [2], [15], [16]" (§I): PFH and the greedy initial alignment (GIA) are the authors' own prior work.

# Core idea

Starting point, the Point Feature Histogram (PFH): for a query point p, take all neighbours within a sphere of radius r; for each pair (p_i, p_j) in that neighbourhood define a Darboux frame and three angles (Eq. 1); histogram the angle triples into a 5x5x5 = 125-bin joint histogram. The cost is O(n k^2) for n points and k neighbours (§III).

FPFH makes two changes. (a) Decouple the work: compute for every point only the pairs between itself and its own k neighbours, the Simplified Point Feature Histogram (SPFH); then, for each point, re-gather its k neighbours and add their SPFHs, weighted by inverse distance (Eq. 4). Complexity drops to O(n k) (§III). (b) Decorrelate the feature histogram: instead of one joint histogram with q^d cells, build d separate histograms (one per angular feature) and concatenate them (§III-A). The reduced histograms retain "most of the discriminative power" but lose some fine detail (§III-B, §III-C).

The paper also proposes SAC-IA, a sample-consensus initial alignment that samples correspondence candidates by FPFH similarity, scores each candidate transform with a Huber penalty (Eq. 5), keeps the best, and hands it to Levenberg-Marquardt (§IV).

Equations (as typeset on PDF pages 2 and 4; the `.txt` is garbled in two-column layout):

PFH Darboux frame and angles, for a pair (p_i, p_j) with normals n_i, n_j, "(pi being the point" (the angle condition continues on the next lines of the paper; see PDF p. 2) (§II-A): The source p_i is the point of the pair "with a smaller angle between its associated normal and the line connecting the points"; u = n_i is its normal, and alpha, theta use the other normal n_j.

$$u = n_i,\quad v = (p_j - p_i) \times u,\quad w = u \times v$$

$$\alpha = v \cdot n_j,\qquad \phi = \frac{u \cdot (p_j - p_i)}{\lVert p_j - p_i \rVert},\qquad \theta = \arctan(w \cdot n_j,\; u \cdot n_j) \tag{1}$$

The earlier PFH ([2], [15]) also used "we used a fourth one characterizing the" "Euclidean distance from pi to pj"; this paper drops it (§II-A).

PFH binning: number of histogram bins is $q^d$, with $q$ the number of "quantums (i.e. subdivision intervals" and $d$ the number of features; here $5^3 = 125$ bins, "subdivided 5 × 5 × 5 cube in 3 dimensions" (§III-A).

PFH complexity: $O(n \cdot k^2)$ (§III). Neighbourhood: "all of p’s neighbors enclosed in the sphere with a" "given radius r are selected (k-neighborhood)" (§II-A), all pairs in it fully interconnected (Fig. 1).

SPFH and FPFH (§III-A): SPFH of a point p uses "compute only the relationships (see Equation 1) between". Then

$$\mathrm{FPFH}(p) = \mathrm{SPF}(p) + \frac{1}{k}\sum_{i=1}^{k} \frac{1}{\omega_k}\cdot \mathrm{SPF}(p_k) \tag{4}$$

where "where the weight ωk represents the distance between query" "point p and a neighbor point pk in a given metric space." (The paper writes "SPF" in Eq. 4 where the text says SPFH; the summation index is i but the summand uses p_k and omega_k; both are as printed.) Complexity $O(n \cdot k)$ (§III, §III-A). Neighbourhood reach: FPFH "the FPFH includes additional point pairs outside the r radius" "sphere (though at most 2r away)" (§III-A); some pairs are counted twice (Fig. 5). The paper lists three PFH-vs-FPFH differences (§III-A): (i) not fully interconnected, so some value pairs are missing; (ii) PFH models a precisely determined surface around p_q while FPFH reaches up to 2r; (iii) re-weighting "re-captures some of the point neighboring value pairs".

Decorrelation (§III-A): the joint histogram "contain a lot of zero values (see Figure 3)"; the fix is "to simply create d" "separate feature histograms, one for each feature dimension," "and concatenate them together". With d = 3 and 5 bins each the FPFH axis in Fig. 7 runs 1..15 (read from the figure axis; the paper does not state the 15 in prose).

Persistence analysis (§II-B, reused for FPFH in §III-B): to avoid the "sliding" problem (points on certain surfaces with ambiguous correspondences, citing [17]), neglect points whose features are dominant in the dataset. Procedure: compute distances in a metric space from the mean PFH of the dataset to all features; the distribution "can be approximated with a Gaussian distribution" (as shown in [2]); features outside $\mu \pm \beta\cdot\sigma$ are selected as unique, $\mu$ the mean PFH, $\sigma$ the standard deviation of the distance distribution; $\beta$ "acts as a band-stop filter cut-off parameter". Repeat over a discrete set of radii $r_i$; a point is persistent if its feature is unique at $r_i$ and also at $r_{i+1}$:

$$P_f = \bigcup_{i=1}^{n-1}\left[P_{f_i} \cap P_{f_{i+1}}\right] \tag{2}$$

with $P_{f_i}$ the set of points unique for radius $r_i$. The prose says points unique "over the entire interval" are persistent, but Eq. (2) is a union of consecutive-pair intersections (weaker); a page should follow Eq. (2) and note the discrepancy. The text then says "fixing the value of α between 1..2 will give satisfactory"; the paper has no parameter alpha in this procedure, so this is most plausibly the band width beta (note's inference; the paper writes alpha).

Histogram intersection kernel used for the confusion matrices (Fig. 3, Fig. 7):

$$d(PFH_{\mu 1}, PFH_{\mu 2}) = \sum_{i=1}^{nr_{bins}} \min(PFH^i_{\mu 1}, PFH^i_{\mu 2}) \tag{3}$$

SAC-IA (§IV), three steps repeated:
1. "Select s sample points from P while making sure that" "their pairwise distances are greater than a user-defined" "minimum distance dmin"
2. For each sample point, find the list of points in Q whose histograms are similar to the sample's histogram; pick one at random from this list as the correspondence.
3. Compute the rigid transformation defined by the samples and their correspondences, and compute an error metric over the point cloud that scores the transform.

The error metric is a Huber penalty on residuals $e_i$ with threshold $t_e$:

$$L_h(e_i) = \begin{cases} \tfrac{1}{2} e_i^2 & \lVert e_i\rVert \le t_e\\[2pt] \tfrac{1}{2} t_e\,(2\lVert e_i\rVert - t_e) & \lVert e_i\rVert > t_e\end{cases} \tag{5}$$

"These three steps are repeated, and the transformation that" "yielded the best error metric is stored and used to roughly" Then Levenberg-Marquardt refinement per [8] (Fitzgibbon). The paper does not define what $e_i$ is (residual per point after applying the candidate transform is the evident reading; the paper does not say), does not state how the sum over points is formed, does not state $s$ explicitly (it speaks of "correspondence triplets" (§IV), implying $s = 3$), nor $d_{min}$, $t_e$, the similarity-list size, or the transformation-solver (note's observation: all unspecified).

Online FPFH (§III-D, Algorithm 1): for single-sweep scans (e.g. 2D laser on a pan-tilt unit), FPFH "allows online, incremental implementations"; a queue holds points with unfinished neighbourhoods and their k-neighbour lists; once a new scanline no longer changes a point's neighbour list the point is processed. This "introduces a small delay". No timings are reported for it.

Caching and point ordering (§II-D): cache of PFH pair-feature values, growing, FIFO replacement past a limit; "can hold the feature values of more than 1.3·108 point pairs," (the superscript is lost in the .txt; the PDF reads 1.3 x 10^8); FIFO "the FIFO replacement policy behaves". Theoretical runtime unchanged, "need to be considered. However, the lookups are considerably". Point reordering by "The reordering is being performed using a growing al-" "gorithm in Euclidean distance space using an octree to". Ordered dataset gets "for the ordered dataset with a reduced runtime of about" vs standard; speedup lower for the randomly ordered dataset (Fig. 4).

# Claimed contributions

- C1: "optimizations of the PFH computations that reduce run" "time drastically by reordering the dataset and caching" "previously computed values;" (§I, first bullet).
- C2: "a revised set of features to form Fast Point Feature" "Histograms (FPFH) that can be computed online and" "which have a computational complexity of O(k) (as" "opposed to O(k 2 ) for PFH) while still retaining most" "of the descriptive power of the PFH." (§I, second bullet; per-point complexity, with O(n k) vs O(n k^2) for the whole cloud in §III).
- C3: "a Sample Consensus based method for the initial align-" "ment of two datasets to fall into the convergence basin" "of a local non-linear optimizer (SAC-IA)." (§I, third bullet).

# Assumptions

1. Points carry estimated surface normals (hard; the Darboux frame needs n_i and n_j) (§II-A).
2. A neighbourhood is defined by a radius r (or k neighbours) chosen "are selected based on the size" "of the features that need to be detected" and sensor resolution (soft; scale-dependent) (§II-B).
3. Views overlap; the Ljubljana pair has an estimated overlap of about 45% (§V). The paper gives no lower bound.
4. The 4th PFH feature (point distance) is dropped on the claim that it hurts or does not help for 2.5D data where "in 2.5D datasets where the distance between neighboring" "points increases as we move away from the viewpoint" (§II-A); stated as an experimental finding without a reported experiment.
5. Distance-to-mean-histogram distribution is approximately Gaussian (§II-B, citing [2]) (soft; only used for the persistence threshold).
6. Single-sweep scans for the online variant (§III-D).

# Failure regime

- Stated: FPFH histograms are "the resulted histograms are no longer as" "informative" as PFH (§III-C); fine detail is lost in the persistence maps, "especially in the areas" "of the bunny face and the front leg" (§III-B).
- Stated: the PFH "sliding" problem, where large dominant surfaces give ambiguous correspondences and do not contribute positively to the distance metric (§II-B).
- Stated: GIA is combinatorial and can get "trapped in a local minimum"; downsampling to make it tractable "averaged" FPFH features and loses fine detail (§IV, §V).
- Stated as future work, not tested: noisier data from stereo or Time-of-Flight cameras (§VI).
- Not tested in the paper: no accuracy numbers (rotation/translation error) for any registration; no failure-rate statistics over repeated SAC-IA runs; no experiment on low overlap.

# Numerical sensitivity

- The weighting 1/omega_k (Eq. 4) divides by a distance; the paper does not discuss coincident points or give a normalisation of the final histogram (note's observation).
- Histogram quantisation is 5 bins per feature (§III-A) (q = 5 is stated for the PFH cube; for FPFH it is inferred from Fig. 7); the ranges used for alpha, phi, theta are not stated in the paper.
- Radii in the bunny persistence example are r1 = 0.003, r2 = 0.004, r3 = 0.005 (Fig. 2 caption), in the bunny's units (units not stated); Fig. 4 sweeps radius 0.0010 to 0.0050.
- Huber threshold t_e is a free parameter, no value given (Eq. 5).
- Computation time is dominated by neighbourhood pair features; theoretical O(n k^2) -> O(n k) (§III).

# Applicability

- Use when (paper's framing): coarse alignment of overlapping partial 3D scans where no initial pose is available, followed by local non-linear refinement (§I, §IV).
- Don't use when (paper's own caveats): very noisy data was not evaluated (§VI); fine geometric detail may be lost relative to PFH (§III-B).
- Compared against: PFH (feature level, §II-§III), the authors' GIA (initial alignment, §IV, Table I). ICP (besl1992-icp) is cited in §I as the most popular local registration method; the paper's own refinement after SAC-IA is Levenberg-Marquardt per [8], not ICP (§IV).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + section) | proposed type | confidence | notes |
|---|---|---|---|---|
| besl1992-icp | "the most popular" "registration method to date is indubitably the Iterative Closest" "Point (ICP) algorithm [5], [6]" (fragments) (§I) | none (data-flow only; no build-on) | high | ICP is a local refiner; the paper positions FPFH + SAC-IA as bringing data "into the convergence basin" (§I). No claim that FPFH replaces or extends ICP; the final refinement actually uses Levenberg-Marquardt per [8], not ICP. |
| fischler-bolles-ransac | SAC-IA is described as "a SAmple Consensus method" (§IV); RANSAC itself is not cited in the reference list. | none | low | The paper does not cite RANSAC and does not state SAC-IA is derived from it; "sample consensus" is used generically. Do not author a feeds_into edge from this paper's text. |
| (PFH, rusu2008 papers [1], [2], [15], [16]) | "stitutes incremental work from [1], [2], [15], [16]." (§I) | none | high | Prior works by the same authors; not registered under an id in docs/papers/index.yaml as far as checked. FPFH is the paper's own simplification of PFH. |
| (GIA, [2]) | "does not suffer from these shortcomings." (§V) | none | high | GIA is a prior method of the same authors with no Atlas page; SAC-IA is claimed faster (Table I). |
| drost2010-ppf | none in this paper | none | - | Paper predates and does not mention PPF. |

# Connections

- Builds on: (context only: [besl1992-icp] cited in §I as background, not used) plus unregistered authors' prior papers [1], [2], [15], [16] (PFH, GIA).
- Enables: not asserted by this paper (note's inference: sibling note drost2010-ppf concerns another point-pair feature and should be consulted separately; no claim made here).
- Refutes / supersedes: none; FPFH is stated as a simplification of PFH, not as superseding it.

# Atlas update plan

## NEW: fpfh-sac-ia (proposal; orchestrator to decide)
Type: algorithm
Domain: geometry (or features); tags: local-descriptors, robust-estimation, classical; prerequisites: feature-descriptors, ransac
Primary source: this paper
- Goal: coarse rigid alignment of two overlapping point clouds from local geometric descriptors; FPFH as the descriptor, SAC-IA as the alignment search.
- Algorithm: normals -> SPFH per point (Eq. 1 features alpha, phi, theta, 3 separate 5-bin histograms) -> FPFH re-weighting (Eq. 4) -> SAC-IA loop (sample s points with minimum separation, pick random FPFH-similar match, solve rigid transform, score with Huber Eq. 5) -> LM refinement.
- Page criterion: the paper introduces two substantive technical contributions (a descriptor and an alignment scheme) not covered on any existing page; algorithm-page criterion is met. A separate page for PFH is not warranted from this paper alone (PFH is cited from earlier work).
- Remarks: report only paper-stated results (Table I below). Do not add benchmarks or crate pointers (project rule for register pages).

## UPDATE: feature-descriptors
Section: Where it appears / Mathematical Description (optional).
- Possible mention that FPFH is a 3D-geometry histogram descriptor (normal-angle histograms) as opposed to image-gradient descriptors; the concept page is currently image-only (SIFT, HOG, BRIEF, ORB). No sub-claim beyond this paper.

## UPDATE: ransac / fischler-bolles-ransac
- No update: the paper does not cite RANSAC. Do not add a relation.

## UPDATE: pose-estimation
- No update proposed; the concept page is camera-centric (PnP, essential matrix), whereas this paper is 3D-3D registration.

# Provenance

All locators refer to PDF pages of the 6-page ICRA 2009 paper (pages 1-6).
- Contributions list: §I, p. 1 (right column).
- PFH definition, Darboux frame, Eq. (1), dropped 4th feature, Fig. 1: §II-A, p. 2.
- Persistence analysis, Eq. (2), mu +/- beta*sigma, "α between 1..2", Fig. 2 radii r1=0.003, r2=0.004, r3=0.005: §II-B, p. 2.
- Histogram intersection kernel Eq. (3), 5 cm sphere/cylinder signatures, Fig. 3: §II-C, p. 3.
- Caching: 2 GB cache, > 1.3 x 10^8 point pairs, FIFO, octree reordering, about 75% runtime reduction, Fig. 4 (radius axis 0.0010-0.0050; time axis 0-500 s): §II-D, p. 3.
- PFH complexity O(n k^2), FPFH O(n k): §III, p. 3-4.
- SPFH/FPFH, Eq. (4), Fig. 5, three differences, 2r reach, q^d bins, 5^3 = 125, decorrelation: §III-A, p. 4.
- FPFH persistence and Fig. 6: §III-B, p. 4; FPFH signatures Fig. 7 (axis 1..15): §III-C, p. 4-5.
- Online algorithm, Algorithm 1: §III-D, p. 4-5.
- SAC-IA steps 1-3, Eq. (5), LM refinement [8], Fig. 8 (bunny00 and bunny90): §IV, p. 5.

Experiments (§V, p. 5-6; Table I, initial alignment results for the Ljubljana outdoor dataset; outdoor datasets from [2]; estimated overlap about 45%):

| | GIA run 1 | GIA run 2 | SAC-IA |
|---|---|---|---|
| run time | > 17 min | > 43 min | 34 sec |
| # points considered | 200 | 250 | 10462 |
| # of combinations | 37186 | 58300 | 1000 |

Text: for GIA the number of combinations depends on points considered p_c, "since we generate all 2-" "point correspondences and hierarchically merge them to form" "16-point correspondences (totaling ≈ pc (pc − 1)(1 − 1/16)"; SAC-IA "SAC-IA ran for 1000 iter-" "ations, and found the best transformation in iteration 476." and "over 10000 points in its search". Hardware, implementation language and radius/k for the FPFH in this experiment are not stated. Fig. 9 (before/after urban datasets, persistent FPFH points in blue) and Fig. 10 (fine registration after LM) are qualitative only; no registration error numbers anywhere in the paper.

Other experiments: bunny persistence maps PFH (Fig. 2) vs FPFH (Fig. 6) at three radii; confusion matrices via Eq. (3) for plane, sphere (r=5 cm), cylinder (r=5 cm), edge, corner, PFH (Fig. 3) vs FPFH (Fig. 7), qualitative ("still discriminative", §III-C); caching timing on bunny00 over radii 0.001-0.005 (Fig. 4), only "about 75%" stated.

Counts: numbered equations 5 (Eq. 1 contains three formulas; the Darboux frame definition is a 4th inline expression); numeric constants recorded: 5 bins/feature, 125 bins, 3 features, 2r reach, 2 GB, 1.3e8 pairs, ~75%, radii 0.003/0.004/0.005, 5 cm, beta/"alpha" range 1..2, 45% overlap, 16-point merging, 1000 iterations, iteration 476, 10462 points, 34 s, 200/250 points, 37186/58300 combinations, >17/>43 min.

Cache notes: `.txt` is two-column interleaved (equations and Table I garbled; the figure axis text is noise); `.pdf` is the 6-page ICRA edition and matches the metadata.

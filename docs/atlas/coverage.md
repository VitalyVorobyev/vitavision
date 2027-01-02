# Atlas coverage map

Working document: what the Atlas covers per field, what is missing, and the order in which to ingest.
Feeds the coverage waves in `docs/atlas/roadmap.md`.

**Inventory date: 2027-01-02.** Produced from the repo, not from memory:

- Pages: frontmatter of every `content/{algorithms,models,concepts}/*.md` parsed with gray-matter
  (kind, `draft`, `quality`, `domain`, `tags`, `sources.primary`, `sources.references`).
  `content/algorithms/02-demo-blocks.md` is a `dev: true` fixture and is not counted.
- Sources: every entry of `docs/papers/index.yaml` (id, `kind`, year, title).
- Notes: file names in `docs/research/notes/*.md`.
- Cross-checked with `bun run atlas:verify-status`, `bun run notes:status`, `bun run narratives:debt`.

Re-run the same inventory before planning a wave; the counts below go stale with every ingest.

## Inventory

| Item | Count |
|---|---|
| Published pages | 278 — 123 algorithms · 106 models · 49 concepts (0 drafts) |
| Narratives | 26 published (+ `example-draft`) |
| Registered sources | 318 — 316 papers · 2 repos · 0 docs |
| Research notes | 302; every note has an index entry |
| Registered, no note | 16 |
| Note, but not `sources.primary` of any page ("note-only") | 57 |
| Cited ids missing from the index | 0 |
| Concept pages without a `sources:` block | 0 |

Pages by `domain`:

| Domain | Pages |
|---|---|
| geometry | 66 |
| features | 65 |
| calibration | 23 |
| representation-learning | 21 |
| segmentation | 19 |
| anomaly-detection | 16 |
| stitching | 14 |
| depth | 13 |
| image-formation | 13 |
| detection | 12 |
| targets | 8 |
| robot-guidance | 8 |

Registered, no note (16): `ainslie2023-gqa`, `ballard1981-generalized-hough`, `chou1991-finding`,
`cordella2004-vf2`, `dao2022-flashattention`, `devernay1995-subpixel-nms`, `halir1998-ellipse`,
`hinterstoisser2012-linemod`, `kasa1976-circle-fit`, `lucchese2003-saddle`,
`shiu1989-calibration`, `sinzinger2007-model-based`, `steger1998-curvilinear`, `tabatabai1984-subpixel-edge`,
`wilson1996-relative-control`, `zhuang1994-axyb`.

Note-only (57), grouped by what they are:

| Group | Ids | Cited as reference by |
|---|---|---|
| Page candidates and reference notes | `chen2005-xcorner`, `weng1992-camera`, `darcet2023-registers`, `he2019-moco`, `grill2020-byol` | 2–6 pages each |
| Visual-servoing support | `hutchinson1996-tutorial`, `chaumette1998-potential-problems`, `chaumette2007-visual-servo-control-2`, `corke2001-partitioned`, `flandin2000-eye-in-hand-eye-to-hand` | the servoing pages |
| Version / sibling of an existing page (stay references) | `ravi2024-sam2`, `carion2025-sam3` (sam), `zhang2023-mobilesamv2` (mobilesam), `sun2019-hrnetv2`, `wang2020-hrnet-journal` (hrnet), `yu2020-bisenet` (bisenet), `chen2017-deeplabv3`, `chen2018-deeplabv3plus` (deeplab), `cicek2016-3d-unet` (unet), `heikkila2000-circular` (heikkila) | family page; DeepLabV3/V3+ and 3D U-Net are in no `sources` block |
| Supporting references (no page) | `bigun1987-linear-symmetry`, `buades2011-nlm-ipol`, `farid2004-differentiation`, `koenderink1984-structure-of-images`, `witkin1983-scale-space`, `baker2011-middlebury-flow`, `butler2012-sintel`, `mikolajczyk2005-descriptors`, `niblack1992-skeleton`, `schaefer2006-mls`, `igarashi2005-arap`, `rasmussen2006-gpml`, `bahdanau2014-align`, `katharopoulos2020-linear-attention`, `su2021-roformer`, `ba2016-layernorm`, `wu2018-groupnorm` | 1–3 pages each |
| Datasets / benchmarks (no page kind for datasets) | `bergmann2019-mvtec-ad`, `bergmann2021-mvtec-ad-journal`, `bergmann2022-mvtec-loco`, `zou2022-visa`, `bertoldo2024-aupimo` | VAD pages and the survey |
| Anomaly-detection 2024–26 batch (#180) | `baitieva2024-segad`, `li2024-mulsen-ad`, `mokhtar2025-velm`, `zhang2025-superad`, `gao2026-uniadet`, `fucka2026-anomalyvfm`, `sugawara2024-puad`, `zhang2026-logico` | `visual-anomaly-detection` |
| Repos (implementation evidence) | `repo-princeton-vl-raft`, `repo-colmap-colmap` | — |

## Target map by field

Status per row: `page` (slug) · `note-only` (paper id) · `registered` (id, no note) · `missing` (no id;
never invent one). Years of registered papers follow `docs/papers/index.yaml` (often the arXiv year). Rows are canonical or current-standard work only. Where authorship or venue is not
certain the row names the method only.

### Camera calibration & targets

Calibration methods and models:

| Work | Status | Ref |
|---|---|---|
| Tsai 1987, radial alignment constraint | page | `tsai-versatile-calibration` (historical) |
| Weng, Cohen, Herniou 1992, distortion models and accuracy evaluation | note-only | `weng1992-camera` |
| Heikkilä & Silvén 1997, four-step calibration with implicit image correction (CVPR) | page | `heikkila-four-step-calibration` |
| Sturm & Maybank 1999, plane-based calibration | page | `sturm-plane-based-calibration` |
| Zhang 2000, flexible planar calibration | page | `zhang-planar-calibration` |
| Heikkilä 2000, calibration using circular control points (TPAMI) | page | `heikkila-four-step-calibration` (reference source) |
| Kannala & Brandt 2006, generic fisheye model | page | `kannala-brandt-model` |
| Scaramuzza et al. 2006, omnidirectional toolbox | page | `scaramuzza-omni-calibration` |
| Mei & Rives 2007, unified omnidirectional model from planar grids (ICRA) | page | `mei-rives-omni-calibration` |
| Kumar & Ahuja 2014, generalized RAC (tilted sensor) | page | `kumar-generalized-rac` |
| Steger 2017, camera model for tilt (Scheimpflug) lenses (IJCV) | page | `steger-tilt-lens-camera-model` |
| Learning-based distortion correction + feature detection (Zhang et al. 2022) | page | `ccs-camera-calibration` |

Targets and target detectors:

| Work | Status | Ref |
|---|---|---|
| Chen & Zhang 2005, sub-pixel X-corner detector | note-only | `chen2005-xcorner` |
| Lucchese & Mitra 2003, saddle points for sub-pixel target features | registered | `lucchese2003-saddle` |
| Rufli et al. 2008, checkerboards on blurred and distorted images | page | `rufli-blurred-checkerboard-detection` |
| Geiger et al. 2012, single-shot camera/range calibration | page | `geiger-chessboard-detector` |
| Bennett & Lasenby 2013, ChESS | page | `chess-corners` |
| Placht et al. 2014, ROCHADE | page | `rochade` |
| Duda & Frese 2018, Radon checkerboard corners | page | `duda-radon-corners` |
| Stelldinger et al. 2024, PuzzleBoard | page | `puzzleboard` |
| Olson 2011, AprilTag (ICRA) | page | `apriltag` |
| Garrido-Jurado et al. 2014, ArUco markers (Pattern Recognition) | page | `aruco-fiducial-markers` |
| Deep checkerboard corners (MATE 2016, CCDN 2023) | page | `mate-checkerboard-detector`, `ccdn-checkerboard-detector` |
| Wu & Wan 2021, deep checkerboard corner detector | page | `wu-deep-checkerboard-detector` |

Further pages in the field: `ocpad`, `laureano-topological-chessboard`, `shu-topological-grid`,
`pyramidal-blur-aware-xcorner`, `gp-checkerboard-enhancement`, `yang-sub-pixel-corner-fit`, concepts
`chessboard-x-corner-detection`, `topological-grid-recovery`, `camera-distortion-models`.

Coverage: 21 page / 2 note-only / 1 registered / 0 missing. Gaps: a fiducial-marker survey concept
(two marker pages exist; a third surveyed method with a note is needed), ChArUco and marker boards
(the editor ships detectors with no Atlas anchor), ring targets (ringgrid has no Atlas anchor).
`lucchese2003-saddle` still has no open copy.

### Multi-view geometry & pose

| Work | Status | Ref |
|---|---|---|
| Longuet-Higgins 1981, eight-point | page | `longuet-higgins-eight-point` (historical) |
| Fischler & Bolles 1981, RANSAC | page | `fischler-bolles-ransac` |
| Hartley 1997, normalised eight-point | page | `fundamental-matrix-eight-point` |
| Hartley & Sturm 1997, triangulation (CVIU) | page | `hartley-sturm-triangulation` |
| Lu, Hager, Mjolsness 2000, orthogonal-iteration pose (TPAMI) | page | `lu-orthogonal-iteration` |
| Triggs et al. 2000, bundle adjustment — a modern synthesis | page | `bundle-adjustment` (primary source `triggs2000-bundle-adjustment`) |
| Hartley & Zisserman 2003, Multiple View Geometry (2nd ed.) | missing | |
| Gao et al. 2003, P3P solution classification (TPAMI) | missing, no open copy | |
| Chum, Matas, Kittler 2003, LO-RANSAC | page | `lo-ransac` |
| Nistér 2004, five-point relative pose (TPAMI) | page | `nister-five-point` |
| Stewénius, Engels, Nistér 2006, direct relative orientation (ISPRS) | note-only | `stewenius2006-relative-orientation` (`minimal-solvers`, `nister-five-point`) |
| Schweighofer & Pinz 2006, robust pose from a planar target (TPAMI) | page | `schweighofer-pinz-planar-pose` |
| Kukelova, Bujnak, Pajdla 2008, generator of minimal solvers (ECCV) | page | `minimal-solvers` (primary source `kukelova2008-minimal-solvers`) |
| Lepetit, Moreno-Noguer, Fua 2009, EPnP | page | `epnp` |
| Kneip, Scaramuzza, Siegwart 2011, P3P parametrisation (CVPR) | page | `kneip-p3p` |
| Raguram et al. 2013, USAC | page | `raguram-usac` |
| Schönberger & Frahm 2016, COLMAP SfM | page | `colmap` |
| Persson & Nordberg 2018, Lambda Twist P3P (ECCV) | page | `lambda-twist-p3p` |
| Barath, Matas, Noskova 2019, MAGSAC | page | `barath-magsac` |
| Abbas & Zisserman 2019, bird's-eye view from a single image | page | `geometric-bev` |

Concepts: `epipolar-geometry`, `homography`, `dlt-normalisation`, `svd-null-space`, `ransac`,
`pose-estimation`, `bundle-adjustment`, `minimal-solvers`.

Coverage: 17 page / 1 note-only / 0 registered / 2 missing. Gaps: Gao's P3P classification (no open copy); the MVG
textbook. A `triangulation` concept waits for a third source.

### Hand-eye and robot-camera calibration

| Work | Status | Ref |
|---|---|---|
| Shiu & Ahmad 1989, AX = XB | registered | `shiu1989-calibration` |
| Tsai & Lenz 1989 | page | `tsai-lenz-handeye` |
| Chou & Kamel 1991, quaternion hand-eye (IJRR) | registered, no open copy | `chou1991-finding` |
| Park & Martin 1994, AX = XB on the Euclidean group (IEEE T-RA) | page | `park-martin-handeye` |
| Zhuang, Roth, Sudhakar 1994, robot-world AX = YB (IEEE T-RA) | registered, no open copy | `zhuang1994-axyb` |
| Horaud & Dornaika 1995, hand-eye calibration (IJRR) | page | `horaud-dornaika-handeye` |
| Dornaika & Horaud 1998, simultaneous robot-world and hand-eye (IEEE T-RA) | page | `dornaika-robot-world-handeye` |
| Daniilidis 1999, dual quaternions | page | `daniilidis-dual-quaternion-handeye` |
| Andreff, Horaud, Espiau 2001, hand-eye from structure-from-motion (IJRR) | page | `andreff-sfm-handeye` |
| Strobl & Hirzinger 2006, optimal hand-eye calibration (IROS) | page | `strobl-hirzinger-handeye` |

Coverage: 7 page / 0 note-only / 3 registered / 0 missing, plus the survey concept `hand-eye-calibration`.
Gaps: Shiu–Ahmad, Chou–Kamel and Zhuang have no note and no open copy.

### Visual servoing & robot guidance

| Work | Status | Ref |
|---|---|---|
| Espiau, Chaumette, Rives 1992, new approach to visual servoing (IEEE T-RA) | page | `image-based-visual-servoing` |
| Hutchinson, Hager, Corke 1996, tutorial on visual servo control (IEEE T-RA) | note-only | `hutchinson1996-tutorial` (source of `visual-servoing`) |
| Wilson, Hulls, Bell 1996, Cartesian position-based visual servoing (IEEE T-RA) | registered, no open copy | `wilson1996-relative-control` |
| Chaumette 1998, stability and convergence problems in IBVS/PBVS | note-only | `chaumette1998-potential-problems` |
| Malis, Chaumette, Boudet 1999, 2-1/2-D visual servoing (IEEE T-RA) | page | `hybrid-2-5d-visual-servoing` |
| Flandin, Chaumette, Marchand 2000, eye-in-hand / eye-to-hand cooperation (ICRA) | note-only | `flandin2000-eye-in-hand-eye-to-hand` |
| Corke & Hutchinson 2001, partitioned IBVS (IEEE T-RA) | note-only | `corke2001-partitioned` |
| Marchand, Spindler, Chaumette 2005, ViSP (IEEE RAM) | missing | |
| Chaumette & Hutchinson 2006 / 2007, visual servo control I and II (IEEE RAM) | page | `visual-servoing` (concept) |
| Collewet & Marchand 2011, photometric visual servoing (IEEE T-RO) | page | `photometric-visual-servoing` |
| Levine et al. 2016, end-to-end deep visuomotor policies (JMLR) | missing | |
| Bateux et al. 2018, deep networks for visual servoing (ICRA) | missing | |
| Mahler et al. 2017, Dex-Net 2.0 grasp planning (RSS) | missing | |
| ten Pas et al. 2017, grasp pose detection in point clouds (IJRR) | missing | |

Coverage: 4 page / 4 note-only / 1 registered (Wilson 1996, no open copy) / 5 missing. Gap: a
position-based servoing page, an interaction-matrix concept, ViSP, and the learning-based and
grasping rows. Linked anchors: `pose-estimation`, `homography`, `pinhole-camera-model`,
`optical-flow`.

### Features, matching & tracking

| Work | Status | Ref |
|---|---|---|
| Harris & Stephens 1988 | page | `harris-corner-detector` |
| Tomasi & Kanade 1991, detection and tracking of point features | page | `klt-tracker` |
| Shi & Tomasi 1994 | page | `shi-tomasi-corner-detector` |
| Matas et al. 2002, MSER (BMVC) | page | `mser` |
| Lowe 2004, SIFT | page | `sift` |
| Mikolajczyk & Schmid 2005, performance evaluation of local descriptors (TPAMI) | note-only | `mikolajczyk2005-descriptors` (`feature-descriptors`, `feature-matching`) |
| Mikolajczyk et al. 2005, comparison of affine region detectors (IJCV) | page | `local-feature-detection` |
| Rosten & Drummond 2006, FAST | page | `fast-corner-detector` |
| Bay et al. 2006, SURF | page | `surf` |
| Calonder et al. 2010, BRIEF / Rublee et al. 2011, ORB | page | `brief`, `orb` |
| Leutenegger, Chli, Siegwart 2011, BRISK (ICCV) | page | `brisk` |
| Alcantarilla, Bartoli, Davison 2012, KAZE (ECCV) | page | `kaze` |
| DeTone et al. 2018, SuperPoint | page | `superpoint` |
| Sarlin et al. 2020, SuperGlue / Lindenberger et al. 2023, LightGlue | page | `superglue`, `lightglue` |
| Sun et al. 2021, LoFTR / Potje et al. 2024, XFeat | page | `loftr`, `xfeat` |
| Doersch et al. 2022, TAP-Vid benchmark (NeurIPS) | page | `point-tracking` |
| Doersch et al. 2023, TAPIR (ICCV) | page | `tapir` |
| Edstedt et al. 2024, RoMa dense matching (CVPR) | page | `roma` |
| Karaev et al. 2024, CoTracker (ECCV) | page | `cotracker` |

Survey concepts: `local-feature-detection`, `point-tracking`; also `feature-descriptors`, `feature-matching`,
`non-maximum-suppression`, `hessian-saddle-response`.

Coverage: 18 page rows (21 pages) / 1 note-only / 0 missing. Not listed yet: AKAZE (BMVC 2013), the affine
adaptation of Harris and Hessian points, and the point trackers that the pages compare against (PIPs).

### Optical flow

| Work | Status | Ref |
|---|---|---|
| Horn & Schunck 1981 | page | `horn-schunck` |
| Lucas & Kanade 1981 | page | `lucas-kanade` |
| Black & Anandan 1996, robust flow | page | `black-anandan-robust-flow` |
| Farnebäck 2003, polynomial-expansion flow (SCIA) | page | `farneback-optical-flow` |
| Baker & Matthews 2004, Lucas–Kanade 20 years on (IJCV) | page | `inverse-compositional-alignment` |
| Brox et al. 2004, warping-based high-accuracy flow (ECCV) | page | `brox-warping-flow` |
| Zach, Pock, Bischof 2007, TV-L1 flow (DAGM) | page | `tv-l1-optical-flow` |
| Sun, Roth, Black 2010, secrets of optical flow (CVPR) | page | `classic-nl-flow` |
| Baker et al. 2011, Middlebury flow benchmark (IJCV) | note-only | `baker2011-middlebury-flow` (`optical-flow`) |
| Butler et al. 2012, MPI-Sintel benchmark (ECCV) | note-only | `butler2012-sintel` (`optical-flow`) |
| Dosovitskiy et al. 2015, FlowNet (ICCV) | page | `flownet` |
| Sun et al. 2018, PWC-Net (CVPR) | page | `pwc-net` |
| Teed & Deng 2020, RAFT | page | `raft` |
| Xu et al. 2022, GMFlow (CVPR) | page | `gmflow` |

Survey concept: `optical-flow`. Coverage: 12 page / 2 note-only / 0 missing. Not listed yet: Brox & Malik 2011 (large
displacement flow), EpicFlow, SpyNet, FlowNet2, the KITTI flow benchmark, and the journal version of the Sun et al.
study (IJCV 2014), which states the occlusion term and the solver that the CVPR paper leaves out.

### SLAM / visual odometry

| Work | Status | Ref |
|---|---|---|
| Nistér, Naroditsky, Bergen 2004, visual odometry (CVPR) | page | `nister-visual-odometry` |
| Davison et al. 2007, MonoSLAM (TPAMI) | page | `monoslam` |
| Klein & Murray 2007, PTAM (ISMAR) | page | `ptam` |
| Mourikis & Roumeliotis 2007, MSCKF (ICRA) | page | `msckf` |
| Newcombe et al. 2011, KinectFusion (ISMAR) | page | `kinectfusion` |
| Engel, Schöps, Cremers 2014, LSD-SLAM (ECCV) | page | `lsd-slam` |
| Forster, Pizzoli, Scaramuzza 2014, SVO (ICRA) | page | `svo` |
| Mur-Artal, Montiel, Tardós 2015, ORB-SLAM (IEEE T-RO) | page | `orb-slam` |
| Mur-Artal & Tardós 2017, ORB-SLAM2 (IEEE T-RO) | page | `orb-slam2` |
| Engel, Koltun, Cremers 2018, DSO (TPAMI) | page | `dso` |
| Qin, Li, Shen 2018, VINS-Mono (IEEE T-RO) | page | `vins-mono` |
| Campos et al. 2021, ORB-SLAM3 (IEEE T-RO) | page | `orb-slam3` |
| Teed & Deng 2021, DROID-SLAM (NeurIPS) | page | `droid-slam` |

Coverage: 13 page / 0 note-only / 0 registered / 0 missing, plus the survey
concept `visual-slam`. Gaps: dense and
neural-field SLAM, loop-closure place recognition (DBoW2), stereo/event-camera VO. Anchors gaining links:
`orb`, `bundle-adjustment`, `lucas-kanade`, `fast-corner-detector`, `icp-registration`, `raft`.

### Stereo, MVS, NeRF and 3D Gaussian splatting

| Work | Status | Ref |
|---|---|---|
| Rectification: Loop & Zhang 1999, Hartley 1999, Pollefeys 1999, Fusiello 2000 | page | `loop-zhang-rectification`, `hartley-projective-rectification`, `pollefeys-polar-rectification`, `fusiello-compact-rectification` |
| Boykov, Veksler, Zabih 2001, graph-cut energy minimisation (TPAMI) | page | `alpha-expansion-graph-cuts` |
| Scharstein & Szeliski 2002, dense two-frame stereo taxonomy (IJCV) | page | `dense-stereo-matching` |
| Snavely, Seitz, Szeliski 2006, Photo Tourism (SIGGRAPH) | missing | |
| Hirschmüller 2008, semi-global matching (TPAMI) | page | `semi-global-matching` |
| Furukawa & Ponce 2010, PMVS (TPAMI) | missing, no open copy | |
| Schönberger et al. 2016, pixelwise view selection MVS (ECCV) | page | `pixelwise-view-selection-mvs` |
| Kendall et al. 2017, GC-Net (ICCV) | page | `gc-net` |
| Yao et al. 2018, MVSNet (ECCV) | page | `mvsnet` |
| Mildenhall et al. 2020, NeRF (ECCV) | page | `nerf` |
| Lipson, Teed, Deng 2021, RAFT-Stereo (3DV) | page | `raft-stereo` |
| Müller et al. 2022, Instant-NGP (SIGGRAPH) | page | `instant-ngp` |
| Kerbl et al. 2023, 3D Gaussian splatting (SIGGRAPH) | page | `gaussian-splatting` |

Survey concepts: `dense-stereo-matching`, `radiance-fields`; also `stereo-rectification`, `epipolar-geometry`.
Coverage: 11 page rows (14 pages) / 0 note-only / 2 missing. Gaps: patch-based MVS and the
radiance-field works that the pages compare against (mip-NeRF 360).

### Feed-forward 3D reconstruction

| Work | Status | Ref |
|---|---|---|
| Wang et al. 2023, DUSt3R | page | `dust3r` |
| Leroy et al. 2024, MASt3R | page | `mast3r` |
| Wang et al. 2025, VGGT | page | `vggt` |
| Lin et al. 2025, Depth Anything 3 | page | `depth-anything-3` |
| MonST3R (dynamic scenes) | missing | |
| CUT3R (continuous / recurrent state) | missing | |
| Fast3R (many-view single pass) | missing | |
| Charatan et al. 2024, pixelSplat (CVPR) | missing | |
| Chen et al. 2024, MVSplat (ECCV) | missing | |

Concept: `feed-forward-3d-reconstruction`. Coverage: 4 page / 0 note-only / 5 missing. Gaps: dynamic
and streaming variants, feed-forward Gaussian splatting. Field is well anchored; low priority.

### Object pose estimation (6-DoF)

| Work | Status | Ref |
|---|---|---|
| Besl & McKay 1992, ICP (TPAMI) | page | `icp-registration` |
| Rusu, Blodow, Beetz 2009, FPFH (ICRA) | page | `fpfh-sac-ia` |
| Drost et al. 2010, point-pair features (CVPR) | page | `point-pair-feature-matching` |
| Hinterstoisser et al. 2012, LINEMOD (ACCV) | registered, copy cached | `hinterstoisser2012-linemod` |
| Hodaň et al. 2018, BOP benchmark (ECCV) | page | `object-pose-estimation` (concept; primary source `hodan2018-bop`) |
| Xiang et al. 2018, PoseCNN (RSS) | page | `posecnn` |
| Tremblay et al. 2018, DOPE (CoRL) | page | `dope` |
| Peng et al. 2019, PVNet (CVPR) | page | `pvnet` |
| Wang et al. 2019, DenseFusion (CVPR) | page | `densefusion` |
| Wang et al. 2019, NOCS category-level pose (CVPR) | page | `nocs` |
| Labbé et al. 2020, CosyPose (ECCV) | page | `cosypose` |
| Labbé et al. 2022, MegaPose (CoRL) | page | `megapose` |
| Wen et al. 2024, FoundationPose (CVPR) | page | `foundationpose` |

Coverage: 12 page / 0 note-only / 1 registered / 0 missing, plus the survey concept
`object-pose-estimation` (BOP is its primary source). Gaps: LINEMOD (cached, not ingested), DeepIM (the
render-and-compare refiner CosyPose and MegaPose build on), and Horn's absolute orientation (the
registration step inside ICP).

### Detection

| Work | Status | Ref |
|---|---|---|
| Viola & Jones 2001 | page | `viola-jones-detector` |
| Dalal & Triggs 2005, HOG | page | `hog-descriptor` |
| Felzenszwalb et al. 2010, DPM | page | `felzenszwalb-deformable-parts` |
| Girshick et al. 2014, R-CNN (CVPR) | missing | |
| Lin et al. 2014, MS COCO (ECCV) | missing | |
| Girshick 2015, Fast R-CNN (ICCV) | missing | |
| Ren et al. 2015, Faster R-CNN | page | `faster-rcnn` |
| Redmon et al. 2016, YOLO | page | `yolo-v1` |
| Liu et al. 2016, SSD (ECCV) | missing | |
| Lin et al. 2017, FPN | page | `fpn` |
| Lin et al. 2017, RetinaNet / focal loss | page | `retinanet` |
| Tian et al. 2019, FCOS (ICCV) | missing | |
| Carion et al. 2020, DETR | page | `detr` |
| Zhu et al. 2021, Deformable DETR (ICLR) | missing | |
| Zhao et al. 2024, RT-DETR (CVPR) | missing | |
| Robinson et al. 2025, RF-DETR | page | `rf-detr` |

Concept: `non-maximum-suppression`. Coverage: 9 page / 0 note-only / 7 missing. Gaps: the R-CNN →
Fast R-CNN lineage before Faster R-CNN, one-stage dense detectors (SSD, FCOS), Deformable
DETR. Open-vocabulary detection is under VLM.

### Segmentation

| Work | Status | Ref |
|---|---|---|
| Graph cuts 2001 / GrabCut 2004 / Felzenszwalb–Huttenlocher 2004 | page | `graph-cut-segmentation`, `grabcut-iterative-segmentation`, `felzenszwalb-graph-segmentation` |
| Shi & Malik 2000, normalized cuts (TPAMI) | missing | |
| Achanta et al. 2012, SLIC superpixels (TPAMI) | missing | |
| Long et al. 2015, FCN / Ronneberger et al. 2015, U-Net | page | `fcn-semantic-segmentation`, `unet-segmentation` |
| Çiçek et al. 2016, 3D U-Net (MICCAI; arXiv 1606.06650) | note-only | `cicek2016-3d-unet` |
| Zhao et al. 2017, PSPNet (CVPR) | missing | |
| Badrinarayanan et al. 2017, SegNet (TPAMI) | missing | |
| Chen et al. 2017, DeepLabV3 (arXiv 1706.05587) / 2018 DeepLabV3+ (arXiv 1802.02611) | note-only | (page `deeplab-semantic-segmentation` covers v1/v2) |
| He et al. 2017, Mask R-CNN / Kirillov et al. 2020, PointRend | page | `mask-rcnn`, `pointrend` |
| Kirillov et al. 2019, panoptic segmentation (CVPR) | missing | |
| Isensee et al. 2021, nnU-Net (Nature Methods) | missing | |
| Cheng et al. 2021, MaskFormer | page | `maskformer` |
| Cheng et al. 2022, Mask2Former / Xie et al. 2021, SegFormer | page | `mask2former`, `segformer` |
| Kirillov et al. 2023, SAM (+ SAM 2, SAM 3 notes) | page | `sam` |
| Real-time / interactive: BiSeNet, Fast-SCNN, MobileSAM, RITM, FocalClick | page | `bisenet`, `fast-scnn`, `mobilesam`, `ritm-interactive-segmentation`, `focalclick` |

Concept: `energy-minimization`. Coverage: 7 page rows (16 pages, plus `deeplab-semantic-segmentation` for v1/v2) / 2 note-only / 6 missing. Best-covered
deep field. Gaps: DeepLabV3/V3+ and 3D U-Net pages (notes exist), nnU-Net, PSPNet,
panoptic. A `multi-scale-feature-fusion` survey concept is planned (roadmap).

### Depth

| Work | Status | Ref |
|---|---|---|
| Eigen, Puhrsch, Fergus 2014, multi-scale depth from a single image (NeurIPS) | missing | |
| Godard, Mac Aodha, Brostow 2017, left-right consistency (CVPR) | missing | |
| Zhou et al. 2017, SfMLearner (CVPR) | missing | |
| Godard et al. 2019, Monodepth2 (ICCV) | missing | |
| Ranftl et al. 2019, MiDaS | page | `midas` |
| Ranftl et al. 2021, DPT | page | `dpt` |
| Bhat et al. 2021, AdaBins (CVPR) | missing | |
| Yin et al. 2023, Metric3D (ICCV) | missing | |
| Yang et al. 2024, Depth Anything / V2 | page | `depth-anything`, `depth-anything-v2` |
| Ke et al. 2024, Marigold (CVPR) | missing | |
| Piccinelli et al. 2024, UniDepth (CVPR) | missing | |
| Bochkovskii et al. 2025, Depth Pro (ICLR) | missing | |

Concept: `monocular-depth-estimation`. Coverage: 3 page rows (4 pages) / 0 note-only / 9 missing. Gaps:
supervised/self-supervised pre-MiDaS line, metric depth (Metric3D, UniDepth, Depth Pro), diffusion
depth (Marigold).

### Anomaly detection / industrial inspection

| Work | Status | Ref |
|---|---|---|
| Bergmann et al. 2019, MVTec AD | note-only | `bergmann2019-mvtec-ad` |
| Bergmann et al. 2021, MVTec AD, journal version (IJCV) | note-only | `bergmann2021-mvtec-ad-journal` |
| Bergmann et al. 2020, Uninformed Students | page | `uninformed-students` |
| Cohen & Hoshen 2020, SPADE | page | `spade` |
| Defard et al. 2021, PaDiM | page | `padim` |
| Zavrtanik, Kristan, Skočaj 2021, DRAEM (ICCV) | page | `draem` |
| Li et al. 2021, CutPaste (CVPR) | page | `cutpaste` |
| Yu et al. 2021, FastFlow (arXiv) | page | `fastflow` |
| Roth et al. 2022, PatchCore | page | `patchcore` |
| Deng & Li 2022, reverse distillation (CVPR) | page | `reverse-distillation` |
| You et al. 2022, UniAD (NeurIPS) | page | `uniad` |
| Bergmann et al. 2022, MVTec LOCO | note-only | `bergmann2022-mvtec-loco` |
| Zou et al. 2022, VisA | note-only | `zou2022-visa` |
| Jeong et al. 2023, WinCLIP | page | `winclip` |
| Liu et al. 2023, SimpleNet | page | `simplenet` |
| Rudolph et al. 2023, AST | page | `asymmetric-student-teacher` |
| Batzner et al. 2023, EfficientAD | page | `efficientad` |
| Zhou et al. 2023, AnomalyCLIP | page | `anomalyclip` |
| Guo et al. 2025, Dinomaly (CVPR) | page | `dinomaly` |

Plus 8 notes of 2024–26 (see Inventory), cited by the survey `visual-anomaly-detection`. Coverage: 15 page /
4 note-only / 0 missing. Named by the sources and not registered: DifferNet and CFLOW-AD (flows), MKD, DSR,
ReContrast and ViTAD (reconstruction), AnomalyDINO (few images, the line SuperAD belongs to), MVTec AD 2.

### Metrology (subpixel edges, calipers, shape/template matching, circle/ellipse fitting)

| Work | Status | Ref |
|---|---|---|
| Duda & Hart 1972, Hough transform for lines and curves (CACM) | page | `hough-transform` |
| Kåsa 1976, circle fitting procedure (IEEE TIM) | registered, no usable copy | `kasa1976-circle-fit` |
| Ballard 1981, generalized Hough transform (Pattern Recognition) | registered, no usable copy (only the 1979 Rochester TR 55 is open) | `ballard1981-generalized-hough` |
| Tabatabai & Mitchell 1984, moment-based subpixel edge location (TPAMI) | registered, no usable copy | `tabatabai1984-subpixel-edge` |
| Canny 1986 | page | `canny-edge-detector` |
| Devernay 1995, sub-pixel non-maximum suppression (INRIA RR-2724) | registered, no usable copy (HAL's file is truncated to 8 of 20 pages) | `devernay1995-subpixel-nms` |
| Lewis 1995, fast normalized cross-correlation (Vision Interface) | page | `fast-normalized-cross-correlation` |
| Steger 1998, unbiased detector of curvilinear structures (TPAMI) | registered, no usable copy | `steger1998-curvilinear` |
| Halíř & Flusser 1998, numerically stable direct ellipse fit (WSCG) | registered, no usable copy (PostScript only) | `halir1998-ellipse` |
| Fitzgibbon, Pilu, Fisher 1999, direct least-squares ellipse fitting (TPAMI) | page | `fitzgibbon-direct-ellipse-fit` |
| Steger 2001, similarity measures for occlusion/clutter-invariant matching (DAGM) | registered, copy cached | `steger2001-similarity` |
| Loy & Zelinsky 2003, FRST / Ni et al. 2012, GFRS | page | `loy-fast-radial-symmetry`, `ni-generalized-fast-radial-symmetry` |
| Trujillo-Pino et al. 2013, partial-area-effect subpixel edges (IVC) | page | `trujillo-partial-area-edge` |
| Steger, Ulrich, Wiedemann, Machine Vision Algorithms and Applications (2nd ed. 2018) | missing | |

Coverage: 6 page rows (7 pages) / 0 note-only / 7 registered without a note (only Steger 2001 has a usable cached copy) / 1 missing (the
Steger–Ulrich–Wiedemann book). Gaps: caliper/1D edge measurement, shape-based matching, circle
fitting, curvilinear structures. Anchors: `canny-edge-detector` (BL-027 waits on a peer edge
detector), `image-gradient`, `non-maximum-suppression`, `integral-image`.

### Image formation & low-level processing

| Work | Status | Ref |
|---|---|---|
| Prewitt 1970, object enhancement and extraction | missing | |
| Brown 1971, close-range camera calibration (distortion model) | missing | |
| Marr & Hildreth 1980, theory of edge detection | page | `marr-hildreth-edge-detector` |
| Witkin 1983, scale-space filtering (IJCAI) | note-only | `witkin1983-scale-space` (`scale-space`) |
| Burt & Adelson 1983, Laplacian pyramid (IEEE T-Comm) | page | `image-pyramid` (primary source) |
| Koenderink 1984, the structure of images | note-only | `koenderink1984-structure-of-images` (`scale-space`) |
| Crow 1984, summed-area tables | page | `integral-image` |
| Förstner & Gülch 1987, fast interest operator | page | `forstner-interest-operator` |
| Bigün & Granlund 1987, linear-symmetry orientation | note-only | `bigun1987-linear-symmetry` (`structure-tensor`) |
| Knutsson 1989, local structure tensors (SCIA) | missing | no open copy |
| Perona & Malik 1990, anisotropic diffusion (TPAMI) | page | `perona-malik-diffusion` |
| Rudin, Osher & Fatemi 1992, total variation (Physica D) | page | `rof-total-variation-denoising` |
| Lindeberg 1994, scale-space theory (book; J. Applied Statistics paper) | page | `scale-space` (primary source `lindeberg1994-scale-space`, the paper) |
| Tomasi & Manduchi 1998, bilateral filter (ICCV) | page | `bilateral-filter` |
| Scharr 2000, optimal derivative filters (thesis) | missing | the Heidelberg archive refuses automated downloads |
| Farid & Simoncelli 2004, derivative filters (T-IP) | note-only | `farid2004-differentiation` (`image-gradient`) |
| Buades, Coll, Morel 2005, non-local means (CVPR) | page | `non-local-means` (with `buades2011-nlm-ipol`) |
| Dabov et al. 2007, BM3D (T-IP) | page | `bm3d` |
| He, Sun, Tang 2013, guided filter (TPAMI) | page | `guided-filter` |
| Zhang et al. 2017, DnCNN (T-IP) | page | `dncnn` |

Concepts: `pinhole-camera-model`, `camera-distortion-models`, `convolution`, `image-gradient`,
`scale-space`, `image-pyramid`, `structure-tensor`, `integral-image`; survey `image-denoising`. Coverage: 12 page /
4 note-only / 0 registered / 4 missing. Gaps: a sensor noise model (signal-dependent noise), colour and demosaicing,
deblurring and super-resolution, denoisers after 2017.

### Representation learning & foundation models

| Work | Status | Ref |
|---|---|---|
| Deng et al. 2009, ImageNet (CVPR) | missing | |
| AlexNet 2012 / VGG 2014 / GoogLeNet 2015 / ResNet 2016 | page | `alexnet`, `vgg`, `googlenet`, `resnet` |
| Huang et al. 2017, DenseNet (CVPR) | missing | |
| MobileNetV2 / MnasNet / MobileNetV3 | page | `mobilenetv2`, `mnasnet`, `mobilenetv3` |
| Tan & Le 2019, EfficientNet (ICML) | missing | |
| Vaswani et al. 2017, Transformer | page | `transformer`, `attention-mechanism` |
| Dosovitskiy et al. 2020, ViT / DeiT / Swin | page | `vit`, `deit`, `swin` |
| Liu et al. 2022, ConvNeXt (CVPR) | missing | |
| He et al. 2019, MoCo / Grill et al. 2020, BYOL | note-only | `he2019-moco`, `grill2020-byol` |
| Chen et al. 2020, SimCLR | page | `self-supervised-learning` (primary) |
| Caron et al. 2021, DINO / DINOv2 / DINOv3 | page | `dino`, `dinov2`, `dinov3` |
| Bao et al. 2022, BEiT (ICLR) / Zhou et al. 2022, iBOT (ICLR) | missing | |
| He et al. 2021, MAE | page | `mae` |
| Assran et al. 2023, I-JEPA (CVPR) | missing | |
| Darcet et al. 2023, ViT registers | note-only | `darcet2023-registers` |
| Radford et al. 2021, CLIP | page | `clip` |

Concepts: `convolutional-neural-network`, `normalization`, `positional-encoding`,
`knowledge-distillation`. Coverage: 8 page rows (17 pages) / 2 note-only / 6 missing. Well covered;
gaps are ConvNeXt, EfficientNet, masked-image-modelling siblings (BEiT, iBOT), JEPA.

### Generative models (diffusion)

| Work | Status | Ref |
|---|---|---|
| Kingma & Welling 2014, VAE (ICLR) | missing | |
| Goodfellow et al. 2014, GAN (NeurIPS) | missing | |
| Karras, Laine, Aila 2019, StyleGAN (CVPR) | missing | |
| Ho, Jain, Abbeel 2020, DDPM (NeurIPS) | missing | |
| Song, Meng, Ermon 2021, DDIM (ICLR) | missing | |
| Song et al. 2021, score-based SDEs (ICLR) | missing | |
| Dhariwal & Nichol 2021, diffusion beats GANs (NeurIPS) | missing | |
| Esser, Rombach, Ommer 2021, VQGAN (CVPR) | missing | |
| Rombach et al. 2022, latent diffusion (CVPR) | missing | |
| Peebles & Xie 2023, DiT (ICCV) | missing | |
| Lipman et al. 2023, flow matching (ICLR) | missing | |
| Zhang, Rao, Agrawala 2023, ControlNet (ICCV) | missing | |

Coverage: 0 page / 0 note-only / 12 missing. Gap: whole field. Few existing pages would gain links
(transformer, vit; Marigold in depth; Diffusion Policy in VLA).

### Vision-language and vision-language-action models

| Work | Status | Ref |
|---|---|---|
| Radford et al. 2021, CLIP | page | `clip` |
| Li et al. 2022, BLIP (ICML) | page | `blip` |
| Li et al. 2023, BLIP-2 (ICML) | page | `blip-2` |
| Alayrac et al. 2022, Flamingo (NeurIPS) | page | `flamingo` |
| Minderer et al. 2022, OWL-ViT (ECCV) | page | `owl-vit` |
| Zhai et al. 2023, SigLIP (ICCV) | page | `siglip` |
| Liu et al. 2023, LLaVA (NeurIPS) | page | `llava` |
| Liu et al. 2024, Grounding DINO (ECCV) | page | `grounding-dino` |
| Tschannen et al. 2025, SigLIP 2 | page | `siglip-2` |
| Brohan et al. 2023, RT-1 (RSS) | page | `rt-1` |
| Driess et al. 2023, PaLM-E (ICML) | page | `palm-e` |
| Brohan et al. 2023, RT-2 (CoRL) | page | `rt-2` |
| Chi et al. 2023, Diffusion Policy (RSS) | page | `diffusion-policy` |
| Octo Model Team 2024, Octo (RSS) | page | `octo` |
| Kim et al. 2024, OpenVLA (CoRL) | page | `openvla` |
| Black et al. 2024, π0 | page | `pi0` |

Coverage: 16 page / 0 note-only / 0 registered / 0 missing, plus the survey concepts
`vision-language-models` and `vision-language-action-models`. Methods the pages lean on that have no
page or registered paper: ALBEF, LiT, GLIP, the DETR-family DINO detector, Perceiver; PaliGemma,
Prismatic, PaLI-X, ACT, Open X-Embodiment (RT-X), EfficientNet, DDPM/DDIM and flow matching. The
seven VLA pages are filed under the `robot-guidance` domain.

### Stitching

| Work | Status | Ref |
|---|---|---|
| Burt & Adelson 1983, multiresolution spline for mosaics (ACM ToG) | page | `multiband-blending` |
| Shum & Szeliski 1997, panoramic image mosaics (MSR-TR-97-23; journal version IJCV 2000, not read) | page | `shum-szeliski-panoramic-mosaics` |
| Pérez, Gangnet, Blake 2003, Poisson image editing (SIGGRAPH) | page | `poisson-image-editing` |
| Kwatra et al. 2003, graphcut textures (seams) (SIGGRAPH) | page | `graphcut-textures` |
| Szeliski 2006, image alignment and stitching tutorial (MSR-TR-2004-92) | page | survey `image-stitching` |
| Brown & Lowe 2007, automatic panoramic stitching (IJCV) | page | `brown-lowe-panorama-stitching` |
| Gao, Kim, Brown 2011, dual-homography warping | page | `gao-dual-homography-stitching` (historical) |
| Lin et al. 2011, smoothly varying affine | page | `lin-sva-stitching` |
| Zaragoza et al. 2013, APAP | page | `apap-image-stitching` |
| Chang, Sato, Chuang 2014, shape-preserving half-projective warps (CVPR) | page | `half-projective-warps` |
| Zhang & Liu 2014, parallax-tolerant stitching (CVPR) | page | `parallax-tolerant-stitching` |
| Lin et al. 2015, adaptive as-natural-as-possible stitching (CVPR) | page | `aanap-image-stitching` |
| Nie et al. 2023, UDIS++, unsupervised deep stitching (ICCV) | page | `udis-plus-plus` |

Concepts: `image-stitching` (survey), `spatially-varying-image-stitching`, `homography`; supporting notes
`schaefer2006-mls`, `igarashi2005-arap`. Coverage: 13 page / 0 note-only / 0 missing. Named by the sources and not
registered: Agarwala et al. 2004 (photomontage), Levin et al. 2004 (gradient-domain stitching), Gao et al. 2013
(seam-driven stitching), Nie et al. 2021 (UDIS). Gap: registration by phase correlation.

### Summary

| Field | page | note-only | registered | missing |
|---|---|---|---|---|
| Camera calibration & targets | 21 | 2 | 1 | 0 |
| Multi-view geometry & pose | 17 | 1 | 0 | 2 |
| Hand-eye & robot-camera | 7 | 0 | 3 | 0 |
| Visual servoing & robot guidance | 4 | 4 | 1 | 5 |
| Features, matching & tracking | 18 | 1 | 0 | 0 |
| Optical flow | 12 | 2 | 0 | 0 |
| SLAM / VO | 13 | 0 | 0 | 0 |
| Stereo, MVS, NeRF, 3DGS | 11 | 0 | 0 | 2 |
| Feed-forward 3D | 4 | 0 | 0 | 5 |
| Object pose (6-DoF) | 12 | 0 | 1 | 0 |
| Detection | 9 | 0 | 0 | 7 |
| Segmentation | 7 | 2 | 0 | 6 |
| Depth | 3 | 0 | 0 | 9 |
| Anomaly detection | 15 | 4 | 0 | 0 |
| Metrology | 6 | 0 | 7 | 1 |
| Image formation & low-level | 12 | 4 | 0 | 4 |
| Representation learning | 8 | 2 | 0 | 6 |
| Generative (diffusion) | 0 | 0 | 0 | 12 |
| VLM / VLA | 16 | 0 | 0 | 0 |
| Stitching | 13 | 0 | 0 | 0 |

Counts are table rows (a row may bundle several pages). Empty fields: generative.

## Reference debt from verification

The findings of the 2026-12-12 ledgers are resolved: all 213 pages are `verified` (2026-12-26). The references
below are still the sources to register when a page needs the statement back. Rule for every row: register →
note → re-run `atlas-verify` on the pages that cite it; if no legal full text exists, re-source the statement to
a registered open paper or reword it.

### Unregistered references

| Reference | Pages relying on it (typical) | Action |
|---|---|---|
| Hartley & Zisserman, Multiple View Geometry (2nd ed. 2003) | epipolar-geometry, homography, dlt-normalisation, svd-null-space, pose-estimation, bundle-adjustment | register as book (precedent: `rasmussen2006-gpml`); no open PDF — cite open papers for each statement where possible |
| Szeliski, Computer Vision: Algorithms and Applications (2nd ed. 2022) | low-level concepts, stitching, stereo | register; author-hosted PDF exists → `paper-ingest` |
| Gonzalez & Woods, Digital Image Processing | convolution, image-gradient | register as book; no open PDF — re-source or reword |
| Lindeberg, Scale-Space Theory in Computer Vision (1994 book) | scale-space, image-pyramid, hessian-saddle-response | reference only; the 1994 J. Applied Statistics paper has a note |
| Knutsson 1989 | structure-tensor | needs a PDF: no open copy found 2027-01-02 |
| Scharr (2000 thesis, in German; derivative filters) | image-gradient | needs a PDF: open at Heidelberg (eprint 962), but only for a person in a browser |
| Prewitt 1970 | image-gradient | register; book chapter — locate PDF |

### Source-less concept pages

None. `scale-space`, `image-gradient` and `structure-tensor` have `sources:` blocks. They still lack the classics
listed above (Prewitt and Scharr for `image-gradient`; Knutsson for `structure-tensor`).

### Cached-version mismatches

| Id | Cached | Action |
|---|---|---|
| `hartley1997-eight-point` | ICCV 1995 version | fetch the TPAMI 1997 paper; re-verify `fundamental-matrix-eight-point` and citers |
| `zhang2000-flexible` | MSR-TR-98-71 | fetch the TPAMI 2000 paper; re-verify `zhang-planar-calibration`, `pinhole-camera-model`, `bundle-adjustment` |
| `loy2003-frst` | ECCV 2002 version | fetch the TPAMI 2003 paper; re-verify `loy-fast-radial-symmetry` |
| `zhang2022-learning-based` | arXiv v3, different title | fetch the cited published edition; reconcile title in `index.yaml` |

### PDFs needed from the owner

No open copy of the published edition was found (searched 2026-12-22). Save each file as
`docs/papers/.cache/<id>.pdf` (the cache is gitignored); a coverage wave then runs `paper-ingest`
on it. The last one is not registered yet: any file name will do. Other editions exist for
`shiu1989-calibration` (Purdue TR-EE 88-7), `steger1998-curvilinear` (TU München FGBV-96-03) and
`ballard1981-generalized-hough` (the cached Rochester TR 55).

| Id | Paper | Unblocks |
|---|---|---|
| `wilson1996-relative-control` | Wilson et al. 1996, position-based visual servo control (T-RA); the cached file is empty | position-based servoing page |
| `shiu1989-calibration` | Shiu & Ahmad 1989, AX = XB (T-RA) | hand-eye survey |
| `chou1991-finding` | Chou & Kamel 1991, quaternion hand-eye (IJRR) | hand-eye survey |
| `zhuang1994-axyb` | Zhuang et al. 1994, AX = YB (T-RA) | page; `dornaika-robot-world-handeye` |
| `kasa1976-circle-fit` | Kåsa 1976, circle fitting (T-IM) | page |
| `tabatabai1984-subpixel-edge` | Tabatabai & Mitchell 1984, subpixel edge location (TPAMI) | page |
| `steger1998-curvilinear` | Steger 1998, unbiased detector of curvilinear structures (TPAMI) | page |
| `halir1998-ellipse` | Halíř & Flusser 1998, numerically stable ellipse fitting (open as PostScript at library.utia.cas.cz/prace/980026.ps; convert with ps2pdf) | `fitzgibbon-direct-ellipse-fit` |
| `devernay1995-subpixel-nms` | Devernay 1995, INRIA RR-2724 (the cached copy has 8 of 20 pages) | page |
| `ballard1981-generalized-hough` | Ballard 1981, Pattern Recognition article (the cached copy is the 1979 technical report) | page; `hough-transform` |
| `lucchese2003-saddle` | Lucchese & Mitra 2002, saddle points for subpixel feature detection (APCCAS) | X-corner pages |
| — | Scharr 2000, Optimale Operatoren in der Digitalen Bildverarbeitung (thesis, Heidelberg eprint 962; a browser opens it) | `image-gradient` |
| — | Knutsson 1989, Representing local structure using tensors (SCIA) | `structure-tensor` |
| — | Gao et al. 2003, Complete solution classification for P3P (TPAMI) | page; `kneip-p3p` lineage |

**Open copies found 2026-12-22, cached and not yet ingested** (all present in `docs/papers/.cache/` on
2026-12-26; author or repository copies, some through the Internet Archive because the author page is gone):

| Id | Copy | Edition |
|---|---|---|
| `hinterstoisser2012-linemod` | web.archive.org/web/20230802000529id_/https://campar.in.tum.de/pub/hinterstoisser2012accv/hinterstoisser2012accv.pdf | author version |

## Ingestion order

Each wave is one field, 8–10 papers, one PR:
`paper-ingest` (+ `papers:backfill-authors`) → `atlas-verify` on the new notes → page skills →
`atlas-verify` on new and edited pages → one PR.

Order after wave 2: (a) fit with the owner's ecosystem (calibration, hand-eye, metrology, radial
symmetry, visual servoing, GenICam cameras), then (b) how many existing pages gain links.

### Wave 0 — reference debt

Split in two PRs if it exceeds 10 sources.

| # | Source | Status | Outcome |
|---|---|---|---|
| 0a | Lindeberg 1994, J. Applied Statistics scale-space paper | done | `scale-space` sources |
| 0a | Burt & Adelson 1983, Laplacian pyramid | done | `image-pyramid`, stitching |
| 0a | Förstner & Gülch 1987 | done | `structure-tensor`; page |
| 0a | Bigün & Granlund 1987 | done | `structure-tensor` |
| 0a | Knutsson 1989 | missing | `structure-tensor` |
| 0a | Scharr 2000 | missing | `image-gradient` |
| 0a | Prewitt 1970 | missing | `image-gradient` |
| 0a | Szeliski 2022 (2nd ed.) | missing | low-level + stitching references |
| 0a | Hartley & Zisserman 2003; Gonzalez & Woods | missing | book registration; re-source per statement |
| 0b | Nistér 2004, five-point | done | `epipolar-geometry`, `pose-estimation`; page |
| 0b | Schweighofer & Pinz 2006 | done | `pose-estimation` |
| 0b | Chen et al. 2017, DeepLabV3 (arXiv 1706.05587) | note-only | note ingested |
| 0b | Chen et al. 2018, DeepLabV3+ (arXiv 1802.02611) | note-only | note ingested |
| 0b | Çiçek et al. 2016, 3D U-Net (arXiv 1606.06650) | note-only | `unet-segmentation` reference |
| 0b | Isensee et al. 2021, nnU-Net (doi 10.1038/s41592-020-01008-z) | missing | `unet-segmentation` reference |
| 0b | HRNet TPAMI 2020 | note-only (`wang2020-hrnet-journal`) | already registered — only re-verify `hrnet` against it |

Plus: re-fetch the four editions listed under Cached-version mismatches.

### Wave 1 — notes without pages (done)

| Id | Proposed page |
|---|---|
| `lin2017-retinanet` | model `retinanet` (FPN backbone; detection) — **done** |
| `cheng2021-maskformer` | model `maskformer` (between DETR and Mask2Former) — **done** |
| `chen2005-xcorner` | reference-only for now (note verified; covered by `hessian-saddle-response`) |
| `rufli2008-blurred` | algorithm `rufli-blurred-checkerboard-detection` — **done** |
| `wu2021-highly` | model `wu-deep-checkerboard-detector` — **done** |
| `tomasi1991-detection-tracking` | algorithm `klt-tracker` — **done** |
| `weng1992-camera` | reference-only for now (note verified; covered by `camera-distortion-models`) |
| `rudolph2023-ast` | model (student–teacher VAD) — **done** |
| `zhou2023-anomalyclip` | model (narrative debt) — **done** |
| `darcet2023-registers` | concept later, once ≥3 sources (note verified; narrative debt) |

Stay references (no page): sam2/sam3, mobilesamv2, hrnetv2/hrnet-journal, bisenet v2, niblack1992,
schaefer2006, igarashi2005, rasmussen2006, bahdanau2014, katharopoulos2020, su2021, ba2016, wu2018,
datasets (mvtec-ad, mvtec-loco, visa, aupimo), repos. `he2019-moco`, `grill2020-byol` go to the
representation-learning wave; the 8 VAD 2024–26 notes are references of the anomaly survey.

### Wave 2 — visual servoing & robot guidance (first pass done)

| Source | Outcome |
|---|---|
| Espiau, Chaumette, Rives 1992 | IBVS page; interaction-matrix concept |
| Hutchinson, Hager, Corke 1996 | `visual-servoing` survey concept |
| Wilson, Hulls, Bell 1996 | PBVS page |
| Chaumette 1998 | IBVS/PBVS failure behaviour (camera retreat, local minima) |
| Malis, Chaumette, Boudet 1999 | 2.5D (hybrid) page |
| Flandin, Chaumette, Marchand 2000 | eye-in-hand vs eye-to-hand |
| Corke & Hutchinson 2001 | partitioned IBVS |
| Chaumette & Hutchinson 2006, 2007 (parts I, II) | survey concept sources |
| Collewet & Marchand 2011 | photometric (direct) servoing |

Links gained: `pose-estimation`, `epnp`, `homography`, `tsai-lenz-handeye`,
`daniilidis-dual-quaternion-handeye`. ViSP (Marchand et al. 2005) as `repo:` if a page needs it.

### Wave 3 — hand-eye & robot-camera calibration (first pass done)

| Source | Outcome |
|---|---|
| Shiu & Ahmad 1989 (`shiu1989-calibration`, registered) | note; AX = XB concept |
| Chou & Kamel 1991 | quaternion formulation |
| Park & Martin 1994 | Lie-group closed form page |
| Zhuang, Roth, Sudhakar 1994 | robot-world AX = YB |
| Horaud & Dornaika 1995 | nonlinear hand-eye page |
| Dornaika & Horaud 1998 | simultaneous robot-world/hand-eye |
| Andreff, Horaud, Espiau 2001 | SfM-based hand-eye |
| Strobl & Hirzinger 2006 | optimal hand-eye page |

Links gained: the two hand-eye pages, wave-2 servoing pages, `pose-estimation`, `bundle-adjustment`.

### Later waves (field order; the roadmap says which ones may run)

4. Metrology (subpixel edges, calipers, shape/template matching, circle/ellipse fitting) — first pass done
5. Camera calibration & targets extension (fiducial markers, circular/ring targets, Scheimpflug, Mei) — done
6. Object pose estimation (6-DoF) — done
7. Vision-language and vision-language-action models — done
8. Multi-view geometry & pose (P3P, BA, remaining solvers) — done for the open-access sources
9. SLAM / visual odometry — done (2026-12-13)
10. Stereo, MVS, NeRF and 3D Gaussian splatting — done (2027-01-01)
11. Features, matching & tracking — done (2027-01-01)
12. Optical flow — done (2027-01-01)
13. Image formation & low-level processing (beyond wave 0) — done (2027-01-02)
14. Anomaly detection (the 2024–26 notes through the survey) — done (2027-01-02)
15. Detection
16. Depth
17. Segmentation (+ `multi-scale-feature-fusion` survey concept)
18. Representation learning & foundation models (MoCo, BYOL, ConvNeXt, SigLIP 2)
19. Feed-forward 3D reconstruction
20. Stitching — done (2027-01-02)
21. Generative models (diffusion)

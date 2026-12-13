---
paper_id: hodan2018-bop
title: "BOP: Benchmark for 6D Object Pose Estimation"
authors: ["T. Hodaň", "F. Michel", "E. Brachmann", "W. Kehl", "A. G. Buch", "D. Kraft", "B. Drost", "J. Vidal", "S. Ihrke", "X. Zabulis", "C. Şahin", "F. Manhardt", "F. Tombari", "T. Kim", "J. Matas", "C. Rother"]
year: 2018
url: https://arxiv.org/pdf/1808.08319
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, ransac]
---

# Setting

A benchmark (not a method) for 6D pose estimation of a rigid object from a single RGB-D image. Abstract: "The training data consists of" ... "a texture-mapped 3D object model or images of the object in known 6D" ... "poses." Four parts: eight datasets in a unified format, an evaluation methodology with a pose-error function, an evaluation of 15 methods, and an online evaluation system (Abstract, §1 contributions 1-4).

Task (the paper calls it the simplest variant of the 6D localization task of [17]: one instance of one object per test target, §2.1; the abbreviation SiSo does not appear in the paper text):

- Training: a set T = {T_o}, o = 1..n, o an object identifier. T_o may be a 3D mesh model or a set of RGB-D images of the object in known 6D poses (§2.1).
- Test: a test target is a pair (I, o), where I is an image showing at least one instance of object o. Goal: estimate the 6D pose of one of the instances of o visible in I (§2.1).
- If several instances of the same model are present, the pose of an arbitrary instance may be reported. If several models are shown and annotated, each model defines a separate test target (three models in two instances each give three test targets) (§2.1).
- Pose representation: 4x4 matrix P = [R, t; 0, 1], R a 3x3 rotation, t a 3x1 translation; P maps a homogeneous model point x_m to camera frame x_c = P x_m. A 3D object model is a set of vertices in R^3 plus polygons describing the surface (§2.2).
- Motivation: "the industry-relevant bin-picking scenario where a robot" ... "needs to grasp a single arbitrary instance of the required object" (§2.1). The paper calls it the simplest variant of the 6D localization task of Hodan et al. 2016 (ref [17], paper not registered here) and the core of 6D detection (§2.1).
- Inputs at test time: one RGB-D image from a structured-light sensor (Kinect v1 or Primesense Carmine 1.09), approximately VGA resolution, plus the object identifier (§3.1, Fig. 1 caption). The benchmark is focused primarily on the scenario where only the object models are available at training time (paraphrase); all datasets contain synthesized training images; methods may synthesize more but none did in this evaluation (§3.1).

# Core idea

**Pose-error function: Visible Surface Discrepancy (e_VSD), §2.2, Eq. 1.** The model M is rendered at the estimated pose P^ and the ground-truth pose P-bar, giving two distance maps S^ and S-bar. A distance map stores at pixel p the distance from the camera centre to the 3D point projecting to p (footnote 1, §2.2); it follows from the depth map (which stores the Z coordinate). These are compared with the distance map S_I of the test image I to get visibility masks V^ and V-bar: the pixel sets where M is visible in I (§2.2, Fig. 2). Given a misalignment tolerance tau:

    e_VSD(S^, S-bar, S_I, V^, V-bar, tau) = avg over p in V^ ∪ V-bar of
        0   if p in V^ ∩ V-bar  and  |S^(p) - S-bar(p)| < tau
        1   otherwise.                                                  (Eq. 1, §2.2)

So the error is the fraction of pixels in the union of the two visibility masks that are either visible in only one mask, or visible in both but with distance difference at least tau.

- Visibility masks are calculated as in [17], with the occlusion tolerance delta set to 15 mm (paraphrase of §5.1) (§5.1). The paper does not restate the mask rule (how delta is applied); it is in [17], which must be registered before a page writes it out. Only ground-truth poses in which the object is visible from at least 10% were evaluated (§5.1).
- Change from the original definition in [17]: there the pixel-wise cost linearly increases to 1 as the distance difference increases to tau (paraphrase); the new binary definition "is easier to interpret and does not penalize small distance differences that may" ... "be caused by imprecisions of the depth sensor or of the ground-truth pose" (§2.2).
- e_VSD "does not consider color information", like the commonly used functions (§2.2).

**Why it handles symmetries / ambiguity (§2.2, Properties of e_VSD).** Pose ambiguity arises from "multiple fits of the visible part of the object surface to the entire object surface"; the visible part is determined by self-occlusion and occlusion by other objects, and the multiple fits are induced by global or partial symmetries. e_VSD is calculated only over the visible part of the model surface, so indistinguishable poses are treated as equivalent (paraphrase). The paper states this is not provided by commonly used functions including e_ADD and e_ADI. No symmetry annotation of the models is needed in the definition (note's inference; the paper does not say whether symmetry metadata is supplied).

**Correctness criterion (§2.2).** An estimated pose is correct if e_VSD < theta. With multiple visible instances, the estimate is compared with the ground-truth instance that minimises the error. tau and theta "depend" ... "on the target application": for robotic manipulation both need to be low, e.g. tau = 20 mm, theta = 0.3, "the default setting in the" ... "evaluation presented in Sec. 5". For augmented reality, alignment along Z (optical axis) matters less than X and Y, so tau can be relaxed but theta needs to stay low (paraphrase) (§2.2).

**Comparison with Hinterstoisser et al. [14] (§2.2).** There the error is the average distance from vertices of M at the ground-truth pose to vertices of M at the estimated pose; distance goes to the same vertex if the object has no indistinguishable views (e_ADD), else to the closest vertex (e_ADI). Correct if e <= theta_AD = 0.1 d, e being e_ADD or e_ADI and d the object diameter ("the largest distance between any pair of model vertices"). The paper states e_ADI "can be un-intuitively low because of many-to-one vertex" ... "matching" ... "established by the search for the closest vertex". Fig. 3 (16 example estimates, a-p, sorted by e_VSD at tau = 20 mm, each annotated e_ADI / theta_AD in mm): estimates (f)-(n) yield low e_ADI and satisfy the Hinterstoisser criterion but are not correct by the e_VSD criterion; (a)-(e) are correct and (o)-(p) wrong by both (§2.2).

**Performance score (§5.1).** Recall: the fraction of test targets for which a correct pose was estimated. Reported per dataset and per object. Overall score is the average of per-dataset recalls, so each dataset is treated as a separate challenge (paraphrase) and larger datasets do not dominate (§5.1).

**Evaluation protocol (§5.1).** Methods were evaluated by their original authors. Parameters fixed per method for all objects and datasets. "The distribution of object poses in the test scenes was the only" ... "dataset-specific information used by the methods", which fixed the viewpoint range of the rendered synthetic training images. Of 62K test images, 7K were sub-sampled, reducing test targets from 110K to 17K (Tab. 1). TYO-L was not used for the evaluation in this paper but is part of the online evaluation (§5.1).

## Datasets (§3, Fig. 1, Table 1)

Training images are synthetic renderings from viewpoints sampled on a sphere (as in [14]) with the radius set to the distance of the closest object instance in the test scenes; fixed lighting, black background. Only T-LESS and TUD-L include real training images of isolated objects (§3.1). Test images are real structured-light RGB-D images from indoor scenes; ground-truth poses annotated manually. LM, IC-MI and RU-APC annotate instances of only one object per image; the others annotate all modelled objects (§3.1). 3D models were created with KinectFusion-like systems (§3.1). Contribution 1: 89 objects, 277K training RGB-D images, 62K test RGB-D images (§1).

Table 1 (§3.1; "Real/Synt." = training images per object, "Used"/"All" = test images and test targets):

| Dataset | Objects | Train real | Train synt. | Test imgs used | Test imgs all | Test targets used | Test targets all |
|---|---|---|---|---|---|---|---|
| LM [14] | 15 | - | 1313 | 3000 | 18273 | 3000 | 18273 |
| LM-O [1] | 8 | - | 1313 | 200 | 1214 | 1445 | 8916 |
| IC-MI [34] | 6 | - | 1313 | 300 | 2067 | 300 | 2067 |
| IC-BIN [7] | 2 | - | 2377 | 150 | 177 | 200 | 238 |
| T-LESS [16] | 30 | 1296 | 2562 | 2000 | 10080 | 9819 | 49805 |
| RU-APC [28] | 14 | - | 2562 | 1380 | 5964 | 1380 | 5911 |
| TUD-L (new) | 3 | >11000 | 1827 | 600 | 23914 | 600 | 23914 |
| TYO-L (new) | 21 | - | 2562 | - | 1680 | - | 1669 |
| Total | 89 | | | 7450 | 62155 | 16951 | 110793 |

Dataset descriptions (§3.2):
- LM/LM-O: LM (Linemod) has been "the most commonly used" ... "dataset for 6D object pose estimation"; 15 texture-less household objects with discriminative colour, shape and size; one annotated instance per test set, significant clutter, mild occlusion. LM-O (Linemod-Occluded) annotates all other instances of the modelled objects in one test set, giving various levels of occlusion.
- IC-MI/IC-BIN: IC-MI (Tejani et al.) has two texture-less and four textured household objects; multiple instances, clutter, slight occlusion. IC-BIN (Doumanoglou et al., scenario 2) has test images of two objects from IC-MI in multiple locations with heavy occlusion in a bin-picking scenario. Test images with low-quality ground truth were removed from both; annotations refined for the rest of IC-BIN.
- T-LESS: 30 industry-relevant objects, no significant texture or discriminative colour, symmetries and mutual similarities in shape/size, some objects compositions of others. Only Primesense RGB-D images and the automatically reconstructed 3D models were used.
- RU-APC (Rutgers APC): 14 textured products from the Amazon Picking Challenge 2015, cluttered warehouse shelf, LED strips for constant lighting. Ten non-rigid or poorly captured objects omitted; only one of four same-viewpoint images kept.
- TUD-L (TU Dresden Light, new): three moving objects under eight lighting conditions; poses by manually aligning the model with the first frame and propagating through the sequence with ICP.
- TYO-L (Toyota Light, new): 21 objects in multiple poses on a table-top, four table cloths, five lighting conditions; ground truth from manually chosen correspondences giving rough poses, refined by ICP. Images of both new datasets labelled by categorised lighting conditions.
- Motivation for the new sets: varying lighting "is an aspect not covered by the existing datasets" (§1.1); the Hinterstoisser LM set has "constant" lighting and easy-to-distinguish, unoccluded objects around the image centre (§1).

## Evaluated methods (§4)

15 result rows (methods and variants) grouped in four families (§4 text, Tab. 2). Parameters as stated:

**Learning-based (§4.1).**
- Brachmann-14 [1]: regression forest predicts per-pixel object identity and "object coordinate"; each prediction is a 3D-3D correspondence; RANSAC over sets of three correspondences builds a hypothesis pool; the final hypothesis is refined to maximise alignment of correspondences and of observed depth with the model. Parameters: max feature offset 20 px, 1000 features per tree node, 1.5M training patches per object, 3 trees, pool of 210 hypotheses, 25 refined hypotheses. Real training images for TUD-L and T-LESS.
- Brachmann-16 [2]: extends [1] with auto-context forest (RGB-only support) and object-identity hypotheses (both disabled here since RGB-D input and known visible objects), and a per-pixel full 3D distribution over object coordinates estimated by mean-shift in each leaf (multi-modal); final hypothesis maximises likelihood under the predicted distributions; the 3D model is not used for fitting. Parameters: max feature offset 10 px, 100 features per node, 3 trees, 256 sampled hypotheses, 10K pixels per RANSAC iteration, inlier threshold 1 cm.
- Tejani-14 [34]: Linemod adapted into a scale-invariant patch descriptor inside a regression forest with a template-based split function; trained on positive (rendered) samples only; pose by accumulating regression votes from foreground patches. Evaluated baseline omits the iterative segmentation/refinement and ICP. Parameters as in [34]: 10 trees, max depth 25, 20 features in each of the colour-gradient and surface-normal channels, patch size 1/2 the image, 360 rendered images per forest.
- Kehl-16 [22]: scale-invariant RGB-D patches on a regular grid described by a convolutional auto-encoder; codebook of training patch descriptors each holding a 6D pose; k-nearest neighbours vote (neighbours within threshold t); spurious votes filtered; modes by mean-shift, refined by ICP; final hypothesis verified in colour, depth and normals. Parameters: patch 32x32 px, step 6 px, k = 3, t = 2, 8 modes. Real training images for T-LESS.

**Template matching (§4.2).**
- Hodan-15 [18]: cascade-style sliding-window evaluation; objectness filter, hashing-based voting for candidate templates (cost largely independent of the number of templates), Linemod-style verification in surface normals, image gradients, depth and colour, then pose refinement by particle swarm optimisation (PSO). Templates: full circle of in-plane rotations with 10 degree step applied to a portion of synthetic training images, 11-23K templates per object. Hodan-15-nr (Tab. 2 label "Hodan-15-nopso" in the table, "Hodan-15-nr" in the text and Tab. 3) omits the refinement.

**Point-pair features (§4.3).**
- Drost-10 [9]: oriented point pairs between scene and model; model pairs sampled into a hash table; scene reference points fixed, low-dimensional voting space restricted to poses aligning the reference point with the model; peaks give candidates, refined by coarse-to-fine ICP and re-scored by relative visible model surface. No colour. Evaluated with HALCON 13.0.2 `find surface model`. Sampling distances for model and scene 3% of object diameter, 10% of points as reference points, normals by the `mls` method, points further than 2 m discarded.
- Drost-10-edge: adds 3D edge detection in the scene, favours poses aligning model contours with edges; multi-modal refinement minimising surface distances and reprojected-contour-to-edge distances. Same software/parameters with `train 3d edges` activated.
- Vidal-18 [35]: point cloud sub-sampled by clustering on normal orientation; "Inspired by improvements of [15]", matching of [9] improved by mitigating the effect of feature discretisation; improved non-maximum suppression of candidates from different reference points; the 500 most-voted candidates sorted by surface fitting score, the best 200 refined by projective ICP; final 10 candidates checked for surface and silhouette consistency. Sampling distance for model, scene and features 5% of object diameter, 20% of scene points as reference points.

**3D local features (§4.4).**
- Buch-16 [3]: RANSAC sampling three feature correspondences from matched 3D local descriptors, pose candidate scored by consensus set size, ICP refinement; "suffers from a cubic" ... "complexity in the number of correspondences"; 10000 RANSAC iterations "allowing only for a limited search in cluttered scenes". Descriptors: 153d SI [19], 352d SHOT [30], 30d ECSAD [20], 1536d PPFH [5]; none uses colour.
- Buch-17 [4]: a correspondence between two oriented points constrains votes to a 1-DoF rotational subgroup of SE(3), giving time complexity linear in the number of correspondences; kernel density estimation combines votes; same descriptor families, ICP refinement. 60 angle tessellations, translation/rotation bandwidths 10 mm / 22.5 degrees.

## Results (§5.2)

Table 2: recall (%) at tau = 20 mm, theta = 0.3; sorted by average of per-dataset recalls; last column average running time per test target in seconds (running times from different computers, not directly comparable; methods optimised for recall, not speed).

| # | Method | LM | LM-O | IC-MI | IC-BIN | T-LESS | RU-APC | TUD-L | Average | Time (s) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Vidal-18 | 87.83 | 59.31 | 95.33 | 96.50 | 66.51 | 36.52 | 80.17 | 74.60 | 4.7 |
| 2 | Drost-10-edge | 79.13 | 54.95 | 94.00 | 92.00 | 67.50 | 27.17 | 87.33 | 71.73 | 21.5 |
| 3 | Drost-10 | 82.00 | 55.36 | 94.33 | 87.00 | 56.81 | 22.25 | 78.67 | 68.06 | 2.3 |
| 4 | Hodan-15 | 87.10 | 51.42 | 95.33 | 90.50 | 63.18 | 37.61 | 45.50 | 67.23 | 13.5 |
| 5 | Brachmann-16 | 75.33 | 52.04 | 73.33 | 56.50 | 17.84 | 24.35 | 88.67 | 55.44 | 4.4 |
| 6 | Hodan-15-nopso | 69.83 | 34.39 | 84.67 | 76.00 | 62.70 | 32.39 | 27.83 | 55.40 | 12.3 |
| 7 | Buch-17-ppfh | 56.60 | 36.96 | 95.00 | 75.00 | 25.10 | 20.80 | 68.67 | 54.02 | 14.2 |
| 8 | Kehl-16 | 58.20 | 33.91 | 65.00 | 44.00 | 24.60 | 25.58 | 7.50 | 36.97 | 1.8 |
| 9 | Buch-17-si | 33.33 | 20.35 | 67.33 | 59.00 | 13.34 | 23.12 | 41.17 | 36.81 | 15.9 |
| 10 | Brachmann-14 | 67.60 | 41.52 | 78.67 | 24.00 | 0.25 | 30.22 | 0.00 | 34.61 | 1.4 |
| 11 | Buch-17-ecsad | 13.27 | 9.62 | 40.67 | 59.00 | 7.16 | 6.59 | 24.00 | 22.90 | 5.9 |
| 12 | Buch-17-shot | 5.97 | 1.45 | 43.00 | 38.50 | 3.83 | 0.07 | 16.67 | 15.64 | 6.7 |
| 13 | Tejani-14 | 12.10 | 4.50 | 36.33 | 10.00 | 0.13 | 1.52 | 0.00 | 9.23 | 1.4 |
| 14 | Buch-16-ppfh | 8.13 | 2.28 | 20.00 | 2.50 | 7.81 | 8.99 | 0.67 | 7.20 | 47.1 |
| 15 | Buch-16-ecsad | 3.70 | 0.97 | 3.67 | 4.00 | 1.24 | 2.90 | 0.17 | 2.38 | 39.1 |

(The text states Buch-16-si and Buch-16-shot "are inferior to the other variants of this method and not presented", §5.2.) The Average column equals the mean of the seven per-dataset recalls (checked for Vidal-18: 522.17/7 = 74.60; note's inference). TYO-L is not in the table.

Table 3: per-object recall (%) at tau = 20 mm, theta = 0.3, transcribed from the PDF text layer. Column headers are object ids per dataset: LM 1-15; LM-O 1, 5, 6, 8, 9, 10, 11, 12; TUD-L 1-3; IC-MI 1-6; IC-BIN 2, 4; T-LESS 1-30; RU-APC 1-14. Rows keep the Table 2 order (rows 1-15). Each block below is one band of the original table with its own header line; each row lists its 26 values in header order; the whitespace is pdftotext's and does not align with the headers in bands 2-3. All 1170 values were verified against the PDF word positions and a 600-dpi page image.

```
 # Method                                               LM                                                         LM-O                     TUD-L

                     1   2     3   4     5     6    7    8    9 10 11 12 13 14 15                 1      5     6    8   9 10 11 12          1    2    3

 1. Vidal-18        89   96   91   94   92   96    89   89   87   97   59   69   93   92   90     66    81   46    65   73   43   26   64   79   88   74
 2. Drost-10-edge   77   97   94   40   98   94    83   96   45   94   68   66   72   88   79     47    82   46    75   42   44   36   57   85   88   90
 3. Drost-10        86   83   89   84   93   87    86   92   66   96   53   67   79   91   80     62    75   39    70   57   46   26   57   73   90   74
 4. Hodan-15        91   97   79   97   91   97    73   69   90   97   81   79   99   74   95     54    66   40    26   73   37   44   68   27   63   48
 5. Brachmann-16    92   93   76   84   86   90    44   72   85   79   46   67   94   60   66     64    65   44    68   71    3   32   61   81   95   91
 6. Hodan-15-nr     91   57   40   89   66   87    59   49   92   90   65   63   71   54   79     47    35   24    12   63    9   32   53   12   52   20
 7. Buch-17-ppfh    77   65    0   94   84   60    24   59   75   67   24   39   75   47   62     59    63   18    35   60   17    5   30   55   89   63
 8. Kehl-16         60   52   81   25   79   68    17   68   42   91   45   42   78   83   46     39    47   24    30   48   14   13   49    0   23    0
 9. Buch-17-si      40   43    1   63   81   47    12    8   36   43   18    3   46   19   43     54    63   11     2   16    9    1    3    2   74   48
10. Brachmann-14    74   70   77   75   88   66    11   81   69   66   50   75   92   75   49     50    48   27    44   60    6   30   62    0    0    0
11. Buch-17-ecsad   31    2    2   19   66    3     3    0    9   49    1    0    3    7    6     29    29    0     0    7    8    1    0    1   62   10
12. Buch-17-shot     3    4   11    9    9    4     1    3    2   10    1    0   10   12   14      2     7    0     0    1    1    1    0    1   33   17
13. Tejani-14       36    0   36    0    1    0     1   11    1   70   27    0    0    0    0     26     2    0     1    0    0   10    0    0    0    0
14. Buch-16-ppfh    11    0    1   22    3    7     2    7   18   12    4    3    9   12   14      4     0    0     2   11    1    1    1    2    0    0
15. Buch-16-ecsad    2    0    0    9    5    0     0    4    5    8    0    0   17    3    5      1     3    0     2    2    0    0    0    0    1    0
                              IC-MI                -BIN                                                T-LESS

                     1   2     3   4     5     6    2    4    1    2    3   4     5    6      7    8     9 10 11 12 13 14 15 16 17 18

 1. Vidal-18      80 100 100 98 100 94 100 93                43   46   68   65   69   71   76     76    92   69    68   84   55   47   54   85   82   79
 2. Drost-10-edge 78 100 100 100 90 96 100 84                53   44   61   67   71   73   75     89    92   72    64   81   53   46   55   85   88   78
 3. Drost-10      76 100 98 100 96 96 100 74                 34   46   63   63   68   64   54     48    59   54    51   69   43   45   53   80   79   68
 4. Hodan-15      100 100 100 74 98 100 100 81               66   67   72   72   61   60   52     61    86   72    56   55   54   21   59   81   81   79
 5. Brachmann-16 42 98 70 88 64 78 84 29                      8   10   21    4   46   19   52     22    12    7     3    3    0    0    0    5    3   54
 6. Hodan-15-nr   100 100 92 62 60 94 93 59                  64   67   71   73   62   57   49     56    85   70    57   55   60   23   60   82   81   77
 7. Buch-17-ppfh 88 100 94 100 100 88 100 50                  1    7    0    5   25   16    4     35    37   48     4   10    4    0    0   12   34   49
 8. Kehl-16       22 100 70 72 96 30 71 17                    7   10   18   24   23   10    0      2    11   17     5    1    0    9   12   56   52   22
 9. Buch-17-si    62 100 94 62 52 34 97 21                    0    1   17   17    9    3    1      4     0    8     2    0    0    0    0   20   26   12
10. Brachmann-14 96 100 66 72 46 92 28 20                     0    0    1    0    0    0    0      0     1    0     0    0    0    0    0    0    1    2
11. Buch-17-ecsad 66 88    0 56 34   0 95 23                  0    0    0    0    0    1    1      0     0    0     0    0    0    0    0    1    0    8
12. Buch-17-shot  52 88 38 36 40     4 66 11                  0    0    1    0    1    5    0      2     1    0     0    1    0    1    1    2    1    3
13. Tejani-14     42 36    0 40 26 74    4 16                 0    1    1    0    0    0    0      0     0    0     0    0    0    0    0    0    0    0
14. Buch-16-ppfh 28 34 20      6 24  8   4   1                1    6    3    1   24    4   10     13    10   13     3    8    1    0    0    5   32   13
15. Buch-16-ecsad  4   4   8   4  2  0   5   3                0    1    0    0    0    0    0      1     0    0     0    0    0    0    0    0    0    2
                                             T-LESS                                                            RU-APC

                    19 20 21 22 23 24 25 26 27 28 29 30                           1    2      3   4      5     6    7   8    9 10 11 12 13 14

 1. Vidal-18        57   43   62   69   85   66    43   58   62   69   69   85   39   38   42     54    53   43     4   82   32  0 48 47 20            8
 2. Drost-10-edge   55   47   55   56   84   59    47   69   61   80   84   89    0   20   35     47    35   39     0   89   28  0 48 21 15            3
 3. Drost-10        53   35   60   61   81   57    28   51   32   60   81   71    0   11   29     45    33   29    26   71   10  0 47  9  0            0
 4. Hodan-15        59   27   57   50   74   59    47   72   45   73   74   85    4   36   59     24    47   46    52   97   28 28 34 52 17            0
 5. Brachmann-16    38    1   39   19   61    1    16   27   17   13    6    5    6   64   25     21    32   41    47   37    1  0 18 40  0            5
 6. Hodan-15-nr     58   27   55   50   73   60    49   72   40   72   76   85    4   39   50     24    41   15    43   91   25 33 31 39 16            1
 7. Buch-17-ppfh    31   25   36   35   71   46    64   51    4   44   49   58   16    5   17     51    27    6    57   24    8 10 55  5 11            0
 8. Kehl-16         35    5   26   27   71   36    28   51   34   54   86   69   19   14   46     38    54   40     4   80    3  5  3 37  7            5
 9. Buch-17-si      11   21   18   11   37    4    52   53    3   35   32   53   24   49   16     39     3    4    32   54   14  9 43 15 17            5
10. Brachmann-14     0    0    0    0    1    0     1    1    0    0    0    0    6   80   42     19    31   33    52   89   19  1  0 40  7            0
11. Buch-17-ecsad   16   11   16    8   27   20    51   31    0   32   22    3    1    2    0      1     3    8    23   34    5  8  2  0  3            1
12. Buch-17-shot     6    6    8    2   28    3    17   13    0   11    7    6    0    0    0      0     0    0     0    1    0  0  0  0  0            0
13. Tejani-14        0    0    0    0    0    0     0    0    0    0    0    2    1    0    0      3     9    0     0    5    0  0  0  3  0            0
14. Buch-16-ppfh     3    3    8    8   16    2    24    4    5   11    6    1    0    0    6     19     2   12    34    8    0  0 38  2  5            0
15. Buch-16-ecsad    2    1    3    0   10    0    12    1    2    4    1    1    0    3    5      0     1    1    11   13    0  0  3  2  0            1

```

Stated findings from results (§5.2):
- "Ranking of the methods according to the" ... "recall score is mostly stable across the datasets. Methods based on point-pair" ... "features perform best." Vidal-18 is the top method with average recall 74.6%, followed by Drost-10-edge, Drost-10 and the template matching method Hodan-15, all with average recall above 67% (paraphrase). Brachmann-16 is the best learning-based method (55.4%); Buch-17-ppfh the best 3D-local-feature method (54.0%).
- Fig. 4 (left/middle): average per-dataset recall for varying theta at tau = 20 mm and 80 mm. Raising tau from 20 to 80 mm raises scores "only slightly for most methods"; scores also rise only slowly for theta > 0.3 (paraphrase). The paper concludes poses "are" ... "either of a high quality or totally off, i.e. it is a hit or miss". (The curves do not change much for tau > 80 mm (paraphrase), Fig. 4 caption.) Fig. 4 right: recall vs. visible fraction of the target object (numeric values are only in the plot, not transcribed here).
- Speed: times from different computers (specifications on the project website), methods optimised for recall. Drost-10 with other parameters can drop its time by a factor of about 5, to 0.5 s, with only a relatively small drop of average recall from 68.1% to 65.8% (paraphrase); Brachmann-14 could be sped up by sub-sampling models, Hodan-15 by using fewer templates; the study "is left for future work".
- Occlusion: "scores dropping swiftly already at low levels of occlusion (Fig. 4, right)". "All methods perform" ... "on LM by at least 30% better than on LM-O" (relative: LM/LM-O >= 1.38 in every Tab. 2 row; in points the gap is smaller for most methods, e.g. Vidal-18 87.83 vs 59.31 = 28.52; note's check) (LM-O has the same objects partially occluded). Inspection on T-LESS confirms weak performance on occluded objects.
- Lighting: TUD-L poses a serious challenge for methods relying on synthetic training RGB images generated with fixed lighting (paraphrase). Depth-only methods (e.g. Vidal-18, Drost-10) "are noticeably" ... "more robust". Brachmann-16 scores high on TUD-L because it used real training images captured under the same lighting range as the test images.
- Symmetry/similarity: methods based on 3D local features and learning-based methods have very low T-LESS scores, "likely caused by the object" ... "symmetries and similarities".
- RU-APC: all methods perform poorly, "likely" ... "because of a higher level of noise in the depth images".

# Claimed contributions

- C1: Eight datasets in a unified format, two new (TUD-L, TYO-L) focusing on varying lighting; 89 object models, 277K training and 62K test RGB-D images with high-quality ground-truth poses ("This work makes the following contributions:" ... "1.", §1).
- C2: An evaluation methodology based on [17] with a task formulation and a pose-error function that "deals well with" ... "pose ambiguity of symmetric or partially occluded objects, in contrast to the" ... "commonly used function by Hinterstoisser et al. [14]" (§1, contribution 2).
- C3: Evaluation of 15 methods on the benchmark, analysis, state of the art and open problems (§1, contribution 3).
- C4: An online evaluation system at bop.felk.cvut.cz with continuous submission and leaderboards (§1, contribution 4).
- Headline claim: "methods based on point-pair features" ... "currently perform best, outperforming template" ... "matching methods, learning-based methods and methods based on 3D" ... "local features" (Abstract, §6).

# Assumptions

1. Hard: single RGB-D input with a calibrated depth channel; e_VSD needs the test image distance map S_I to compute visibility (§2.2). RGB-only methods are not evaluated as such (Brachmann-16's RGB-only mode disabled, §4.1).
2. Hard: the object identity is given at test time (test target (I, o)); object-detection/identification is not evaluated (§2.1, §4.1).
3. Hard: a 3D model of each object is available; at least one pose is reported per target, and a single instance suffices (§2.1).
4. Soft: tau and theta are application-dependent; defaults 20 mm and 0.3 chosen for robotic manipulation (§2.2).
5. Soft: the occlusion tolerance delta = 15 mm and minimum 10% visibility are evaluation parameters (§5.1).
6. Ground-truth quality: poses were annotated manually, and for TUD-L and TYO-L refined with ICP (§3.2); e_VSD's binary tolerance tau is justified partly by "imprecisions of the depth sensor or of the ground-truth pose" (§2.2).

# Failure regime

Stated by the paper (§5.2): occlusion (recall falls quickly with small occlusion; all methods at least 30% better on LM than on LM-O (relative gap)); varying lighting for methods trained on fixed-lighting synthetic RGB; object symmetries and similarities (T-LESS) for 3D-local-feature and learning-based methods; depth noise (RU-APC). The conclusion lists "occlusion, varying lighting conditions, and object symmetries and similarities" as open problems (§6). Per-method limits stated in §4: Buch-16 has cubic complexity in the number of correspondences and 10000 RANSAC iterations only allow a limited search in clutter (§4.4).

# Numerical sensitivity

- e_VSD thresholds: tau = 20 mm vs 80 mm changes average recall only slightly for most methods; theta > 0.3 likewise (§5.2, Fig. 4).
- Rendering visibility uses delta = 15 mm (§5.1).
- Timing: not comparable across methods (different computers) (§5.2).

# Applicability

- Use when: comparing RGB-D 6D pose methods on a common protocol; choosing a pose-error function that is robust to symmetric objects and partial visibility.
- Don't use when: the task is multi-instance or detection of unknown object presence (the paper evaluates only one instance of a known object per target, §2.1); RGB-only pose estimation (depth is part of the input, Abstract).
- Compared against: e_ADD/e_ADI (Hinterstoisser et al.) (§2.2).
- Paper's own conclusions on method families (§5.2, §6): point-pair features best on average; template matching (Hodan-15) comparable to Drost-10 on average (67.23 vs 68.06); learning-based and 3D-local-feature methods behind; depth-only methods more robust to lighting changes.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| hinterstoisser2012-linemod | "in contrast to the commonly used function by Hinterstoisser et al. [14]" (§1); the paper's e_ADD/e_ADI description is of [14] and its LM dataset is [14] | none (benchmark paper; no Atlas page, so no relations[] edge) | low | The paper supplies datasets and a different error function; no method-to-method relation fits `relations[]`. |
| drost2010-ppf | Drost-10 [9] is evaluated and "Methods based on point-pair features perform best" (§5.2) | none | low | Evaluation relationship, not lineage; the benchmark does not build on or extend it. |
| pose-estimation | Task definition of 6D object pose estimation (§2.1) | none (reference, not an edge) | n/a | The concept page could cite the benchmark; that is a source, not a `relations[]` edge. |

No paper-to-paper positioning in the Related Work section beyond other benchmarks (Middlebury, PASCAL VOC, ImageNet, KITTI, §1.1); none of those has an Atlas page, so there is no edge to propose.

# Connections

- Builds on: [hinterstoisser2012-linemod, drost2010-ppf] (datasets and methods that it evaluates; evaluation methodology "based on [17]", Hodan et al. ECCVW 2016, not registered here).
- Enables: [xiang2018-posecnn, peng2019-pvnet, wang2019-densefusion] (note's inference: later methods in this wave report on benchmarks of this family; the paper itself does not say so).
- Refutes / supersedes: none stated; it argues e_VSD is preferable to e_ADD/e_ADI for ambiguous poses (§2.2).

# Atlas update plan

Atlas role: benchmark/reference. Not an algorithm or model page candidate.

No `## NEW:` page is proposed. This paper defines a task, a metric and a dataset collection; it contains no method that meets the algorithm-page criterion. A future concept page on object pose estimation (6D object pose: task, metrics ADD/ADD-S/VSD, symmetry handling, benchmark datasets) is the natural home for this material, subject to the concept-page criteria (>=500 words, >=3 distinct sources) once sibling notes (besl1992-icp, drost2010-ppf, hinterstoisser2012-linemod, xiang2018-posecnn, peng2019-pvnet, wang2019-densefusion) exist. Slug to be decided by the orchestrator when that page is planned; none is proposed here.

## UPDATE: pose-estimation
Section: Where it appears / Definition (optional)
- Possible one-line pointer to the 6D object-pose task and e_VSD as a metric for symmetric/occluded objects, citing this paper (Eq. 1, §2.2). The existing page covers camera pose (PnP, essential matrix), not object pose from RGB-D; a pointer is only worthwhile if the future object-pose concept page is created. No `Relations:` lines confirmed.

## UPDATE: ransac
Section: Where it appears (optional)
- Brachmann-14/16 and Buch-16 are RANSAC-based pose pipelines (§4.1, §4.4). Low value; skip unless the object-pose concept page exists. No `Relations:` lines confirmed.

# Provenance

- Task definition: §2.1; pose representation and Eq. 1 (e_VSD), footnote 1, properties, criterion of correctness: §2.2; Fig. 2, Fig. 3: §2.2; e_ADD/e_ADI and theta_AD = 0.1 d: §2.2 "Comparison to Hinterstoisser et al.".
- Training/test data, sensors, resolution, synthetic training generation: §3.1; Table 1: §3.1 (p. 7); dataset descriptions: §3.2.
- Methods and parameters: §4.1 (Brachmann-14, Brachmann-16, Tejani-14, Kehl-16), §4.2 (Hodan-15), §4.3 (Drost-10, Drost-10-edge, Vidal-18), §4.4 (Buch-16, Buch-17).
- Setup (delta = 15 mm, 10% visibility, recall, per-dataset averaging, 7K/17K subset): §5.1. Table 2, Table 3, Fig. 4 and the findings: §5.2 (pp. 12-14). Conclusions: §6.
- Number of equations: 1 (Eq. 1) plus the defining relation x_c = P x_m and e_ADD/e_ADI/theta_AD = 0.1d definitions. Table 3 was read from the pdftotext layer; the 15 x (15 + 8 + 3 + 6 + 2 + 30 + 14) layout was checked for column counts per band and all values were later verified against the PDF word positions and page image (no differences).

---
paper_id: cicek2016-3d-unet
title: "3D U-Net: Learning Dense Volumetric Segmentation from Sparse Annotation"
authors: ["Ö. Çiçek", "A. Abdulkadir", "S. S. Lienkamp", "T. Brox", "O. Ronneberger"]
year: 2016
url: https://arxiv.org/pdf/1606.06650
created: 2026-12-12
relevant_atlas_pages: [unet-segmentation, fcn-semantic-segmentation]
---

# Setting

Volumetric (3D) biomedical image segmentation when only a few 2D slices of each training volume carry labels. Two use cases (Abstract, Fig. 1): (a) semi-automated, where the user annotates some slices of a volume and the network densifies the segmentation of that same volume; (b) fully-automated, where the network is trained on a sparsely annotated set and applied to unseen volumes.

Input: a 132 x 132 x 116 voxel tile with 3 channels (§2). Output: 44 x 44 x 28 voxels (x, y, z) with 3 label channels (§2). Evaluated on confocal microscopy of Xenopus kidney, three samples, with channels for lectin, DAPI nuclei and beta-catenin membranes (§3.1).

# Core idea

The 2D u-net of Ronneberger et al. is extended by replacing every 2D operation with its 3D counterpart: 3D convolutions, 3D max pooling and 3D up-convolutions (§1, Abstract). Like the 2D u-net it has an analysis and a synthesis path with four resolution steps each and shortcut connections between equal-resolution layers (§2). Bottlenecks are avoided by doubling the channel count before max pooling, following Szegedy et al. (§2). Batch normalization is added before each ReLU (§2).

Sparse annotation is handled by a weighted softmax cross-entropy: unlabeled voxels (label 3) get weight 0 and so do not contribute to the loss, while class weights balance background against tubule (§2, §3.2). Training uses on-the-fly smooth dense elastic deformation of data and labels plus rotation, scaling and gray-value augmentation (§3.2).

Architecture details (§2): analysis layer = two 3x3x3 convolutions each followed by ReLU, then 2x2x2 max pooling with stride 2; synthesis layer = 2x2x2 up-convolution with stride 2, then two 3x3x3 convolutions each followed by ReLU; last layer is a 1x1x1 convolution reducing channels to the number of labels (3). Total parameters: 19069955 (§2). The paper gives no equations.

# Claimed contributions

The paper has no numbered contribution list; the following are its explicit claims.

- C1: A network that "learns to generate dense volumetric segmentations, but only requires some annotated 2D slices for training" (§1).
- C2: Extension of the u-net "by replacing all 2D operations with their 3D counterparts" (Abstract).
- C3: Training from scratch, end-to-end: "no pre-trained network is required" (Abstract).
- C4: Sparse-annotation learning via a weighted loss that gives unlabeled voxels weight zero (§2: "Setting the weights of unlabeled pixels to zero makes it possible to learn from only the labelled ones").
- C5: Bottleneck avoidance and batch normalization "for faster convergence" (§1).
- C6: "The highlight of the present paper is that it can be trained from scratch on sparsely annotated volumes and can work on arbitrarily large volumes due to its seamless tiling strategy" (§1.1). The tiling strategy is not described elsewhere; the only related detail is that the network maps a 132 x 132 x 116 voxel input tile to a 44 x 44 x 28 voxel output (§2).
- C7: Open-source Caffe implementation (§1, Conclusion).
- C8: Average IoU 0.863 in 3-fold cross validation, semi-automated setup (Conclusion; Table 1).

# Assumptions

1. Hard: the labelled slices are representative of the volume; annotation positions were chosen "as uniformly as possible in all 3 dimensions" (§3.1).
2. Hard: for the fully-automated use case "a representative training data set can be assembled" (§4.2). The authors attribute the failure on test volume 3 to "large differences in the data sets" (§4.2).
3. Soft: biomedical structures stay plausible under rigid transforms and slight elastic deformation (§1.1, quoted of the 2D u-net).
4. Soft: batch size of one with few samples, so batch statistics are also used at test time (§2).
5. Experiments use data down-sampled by a factor of two in each dimension (§3.1).

# Failure regime

- Fully-automated test volume 3: IoU with BN is 0.554 versus 0.779 without BN; BN was "counterproductive" there, attributed by the authors to large differences between data sets (§4.2, Table 3). The authors state this as their belief ("We think"), not a tested cause.
- Few annotated slices: IoU for one slice per orthogonal direction (1,1,1; 2.5% labelled voxels) is 0.331 / 0.483 / 0.475 for S1/S2/S3 (Table 2).
- Averaged over the three fully-automated test volumes, batch normalization lowers IoU: 0.704 with BN versus 0.723 without (Table 3).
- Every IoU value is measured only on held-out annotated 2D slices, never on dense 3D ground truth.
- No failure analysis beyond these tables is given.

# Numerical sensitivity

- Memory: training of "big 3D networks" relied on the memory-efficient cuDNN3 convolution implementation (§3.2). Batch size is one (§2).
- Training cost: 70000 iterations on one NVIDIA TitanX, approximately 3 days (§3.2). Table 2 networks were trained for 10 hours (§4.1).
- Batch normalization at test time uses current-batch statistics rather than global ones (§2).
- Precision, dtype and conditioning: not discussed; the only solver detail is Caffe SGD with cuDNN3 convolutions, and no learning rate, momentum or class-weight values are given (§3.2).

# Applicability

- Use when: volumetric biomedical data with sparse slice annotation; semi-automated densification of one volume or generalisation across volumes recorded under comparable settings (§4).
- Don't use when: training volumes are few and heterogeneous (fully-automated Table 3, volume 3); the paper evaluates only one dataset (three Xenopus kidney volumes), so generality beyond it is unverified ("We expect that it will be applicable to many other biomedical volumetric segmentation tasks", Conclusion).
- Compared against: a pure 2D implementation treating labelled slices as independent images (3D with BN 0.863 versus 2D with BN 0.796 average IoU, Table 1; 0.704 versus 0.547 in Table 3); with versus without BN (0.842 without, Table 1).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| unet-segmentation (ronneberger2015-unet) | "The proposed network extends the previous u-net architecture from Ronneberger et al. by replacing all 2D operations with their 3D counterparts." (Abstract) | extended_by, authored on unet-segmentation's side (the target extends this page's subject); alternative reading: 3D U-Net is a dimensional extension of the same method | medium | Same-problem-family extension, not a replacement; the 2D u-net remains the standard for 2D. Both Atlas pages do not exist yet as a pair (only unet-segmentation exists). Confirm against the ronneberger2015-unet note. |
| fcn-semantic-segmentation (long2015-fcn) | "Up-convolutional architectures like the fully convolutional networks for semantic segmentation [8] and the u-net are still not wide spread and we know of only one attempt to generalize such an architecture to 3D [14]." (§1.1) | none (context only) | low | Background statement, not a positioning claim by the authors against FCN. |
| tran2015-voxel2voxel (Tran et al. [14], not registered) | "In this work by Tran et al., the architecture is applied to videos and full annotation is available for training." (§1.1) | none (Rule B: different problem class, video with full annotation) | low | Not present in docs/papers/index.yaml. |
| milletari2016-hough-cnn (Milletari et al. [9], not registered) | "their method is not end-to-end and only works for compact blob-like structures." (§1.1) | none | low | Paper's own claim about prior work; not a lineage relation; promotional framing. |
| kleesiek2016-brain-extraction (Kleesiek et al. [6], not registered) | "their network is not deep and has only one max-pooling after the first convolutions; therefore, it is unable to analyze structures at multiple scales." (§1.1) | none | low | Same remark as above. |
| ioffe2015-batchnorm | "we avoid bottlenecks in the network architecture [13] and use batch normalization [4] for faster convergence." (§1) | none (component use) | low | Batch normalization used as a component; not a method lineage for the page. |

# Connections

- Builds on: [ronneberger2015-unet, ioffe2015-batchnorm]; long2015-fcn is cited only as background (§1.1). Szegedy et al. [13] ("Rethinking the inception architecture for computer vision") is cited for bottleneck avoidance (§2); it is not registered in docs/papers/index.yaml (the registered szegedy2015-inception is a different paper, "Going deeper with convolutions").
- Enables: ?
- Refutes / supersedes: none stated.

# Atlas update plan

## UPDATE: unet-segmentation
Section: Remarks / variants (to be chosen at drafting time).
- Add a brief mention that the 3D U-Net (Çiçek et al. 2016) replaces all 2D operations with 3D ones, trains from sparse slice annotation using zero-weight for unlabeled voxels, and adds batch normalization and channel doubling before pooling (§2).
- Report 19,069,955 parameters, tile 132x132x116 to 44x44x28, and Xenopus kidney IoU 0.863 (semi-automated) as in-paper numbers only (§2, Table 1).
- Optionally cite as a reference if the page gains a "variants" section; requires the paper to be listed in `sources.references`.

## NEW candidate (not recommended yet)
- A dedicated model page for the 3D U-Net is hard to justify on current evidence: a short paper, one dataset, no equations. Revisit if further volumetric segmentation papers are ingested; otherwise treat as supplementary to unet-segmentation.

# Provenance

- Setting, use cases, input/output sizes, voxel size, receptive field: Abstract; §1; Fig. 1; §2; §3.1.
- Architecture, parameter count 19069955, channel doubling, BN: §2, Fig. 2.
- Loss weighting, augmentation (normal distribution std 4, grid spacing 32 voxels, B-spline), iterations 70000, about 3 days TitanX: §3.2.
- Data, 77 annotated slices, slice counts per sample (7,5,21), (6,7,12), (4,5,10), downsampled sizes: §3.1, §4.1.
- IoU definition: §4.1 (true positives / (true positives + false negatives + false positives)).
- Table 1 (averages 0.842, 0.863, 0.796), Table 2, Table 3 (averages 0.723, 0.704, 0.547): §4.
- Related work and quotes: §1.1.
- Receptive field 155 x 155 x 180 micrometres per voxel, voxel size 1.76x1.76x2.04 micrometres: §2.

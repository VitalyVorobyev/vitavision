---
title: "Image Denoising"
date: 2027-01-02
summary: "Removing additive noise from an image: Gaussian smoothing and seven edge-preserving, variational, patch-based and learned methods in one decision table, the error measures, which published numbers can be compared, and what smoothing does to edge positions."
tags: ["survey"]
author: "Vitaly Vorobyev"
domain: image-formation
difficulty: intermediate
prerequisites:
  - convolution
  - scale-space
failureModes: []
sources:
  primary: buades2005-non-local-means
  references:
    - buades2011-nlm-ipol
    - perona1990-anisotropic-diffusion
    - rudin1992-total-variation
    - tomasi1998-bilateral-filter
    - dabov2007-bm3d
    - he2013-guided-filter
    - zhang2017-dncnn
    - koenderink1984-structure-of-images
    - marr1980-edge-detection
  notes: |
    Survey of single-image denoising. Method facts from the cited papers.
    Method noise: Buades et al. 2005, Definition 1 and Theorems 1 to 3.
    MSE values: Buades et al. Table 1. PSNR tables: Zhang et al. Tables II
    and III; one value of Dabov et al. Table III in the text.
    The extension of the averaging view to all methods, the noise gain of
    fixed weights and the edge-position statements are derived for this page.
---

# Definition

Image denoising estimates a clean image from one noisy observation of it. The usual observation model adds noise to the clean image at every pixel.

:::definition[Additive noise model]
Input: an observed image $v$ on a pixel domain $\Omega$. Output: an estimate $\hat u$ of the clean image $u$, of the same size. The noise $n$ has zero mean and standard deviation $\sigma$.

$$
v(i) = u(i) + n(i), \qquad i \in \Omega
$$
:::

One observation does not fix both $u$ and $n$. Every method adds an assumption about the clean image: that it varies slowly between edges, that its total variation is small, that its patches recur, or that it resembles the images a network was trained on.

Where the papers on this page state a noise model, it is additive noise of constant variance, and their experiments use white Gaussian noise. None of them measures an error on signal-dependent sensor noise.

| Method | Noise model stated by its paper |
|---|---|
| [Perona–Malik diffusion](/atlas/perona-malik-diffusion) | none |
| [ROF total variation](/atlas/rof-total-variation-denoising) | additive, white, zero mean, $\sigma$ known in advance |
| [Bilateral filter](/atlas/bilateral-filter) | none; an intensity-dependent similarity is mentioned, because noise grows with intensity |
| [Non-local means](/atlas/non-local-means) | additive white Gaussian, variance $\sigma^2$ |
| [BM3D](/atlas/bm3d) | additive white Gaussian, $\sigma$ known |
| [Guided filter](/atlas/guided-filter) | none; the input is split into output plus unwanted components |
| [DnCNN](/atlas/dncnn) | additive white Gaussian; one level, or levels from 0 to 55 |

## Decision table

"Needs $\sigma$" states whether the method takes the noise level as input or is trained for it. Costs are those the papers state, on the hardware and image sizes of each paper. They are not comparable with each other. Zhang et al. time two of the methods on one CPU: 2.85 s for BM3D and 4.11 s for the blind DnCNN model, for a $512 \times 512$ image.

| Method | What it combines | Needs $\sigma$ | Parameters | What it keeps | Known artefact or limit | Cost as stated |
|---|---|---|---|---|---|---|
| Gaussian smoothing | neighbours, weighted by distance | no | kernel width $s$ | the mean; the place of an isolated straight step | blurs edges and texture; moves curved edges | two 1-D passes, linear in $s$ (derived) |
| [Perona–Malik](/atlas/perona-malik-diffusion) (1990) | four neighbours, repeatedly, less across large differences | no | conductance function, contrast $K$, step, step count | the mean; boundaries with large gradient | insufficient when noise gradients exceed edge gradients and the noise level varies | 4 to 8 differences and sums per pixel and step, with function evaluations or table look-ups |
| [ROF](/atlas/rof-total-variation-denoising) (1992) | evolves a PDE that smooths along level lines under a residual constraint | yes | $\sigma$; regulariser and step in an implementation | the mean; sharp jumps | blurred curved edges move; small regions lose contrast (derived); detail is lost when the data weight is small | no run time reported |
| [Bilateral](/atlas/bilateral-filter) (1998) | window neighbours, weighted by distance and value difference | no rule | $\sigma_d$, $\sigma_r$, window | steps that are large against $\sigma_r$ | artificial shocks; gradient reversal at soft edges; impulse noise stays | twice a nonseparable filter of the same size |
| [Non-local means](/atlas/non-local-means) (2005) | pixels of a search window whose patches are similar | yes | $h$, patch size, search window | structure that recurs in the window | with the 2005 weights, a pixel whose patch distances are all far above $h$ is hardly changed (derived) | about $49 \times 441$ operations per pixel, for $7 \times 7$ patches and a $21 \times 21$ window |
| [BM3D](/atlas/bm3d) (2007) | groups of similar blocks, shrunk in a 3-D transform domain | yes | $\sigma$ and a table of block sizes, thresholds and search settings | detail shared by similar blocks; by the authors' account also features unique to one block | with the low-noise settings, PSNR drops sharply near $\sigma = 40$ | 4.1 s for $256 \times 256$ grey, $\sigma \le 40$, 1.5 GHz Celeron M, Matlab |
| [Guided filter](/atlas/guided-filter) (2013) | a linear fit to a guide in each window, averaged over windows | no | radius $r$, regulariser $\epsilon$, guide | edges of the guide | halos; noise next to strong edges stays when self-guided (derived) | 40 ms per megapixel, self-guided grey, C++, one core of a 3.0 GHz Core i7 |
| [DnCNN](/atlas/dncnn) (2017) | a learned function of a $35 \times 35$ or $41 \times 41$ neighbourhood | at training | trained weights, depth 17 or 20 | what training rewards; no analytic statement | behind BM3D on the repetitive texture of Barbara | $512 \times 512$, blind model: 0.060 s on a Titan X, 4.11 s on an i7-5820K |

The following starting points are a reading of the table and of the measurements below, not a ranking.

- **Gaussian smoothing** when the effect on a later measurement has to be predictable. It is linear, and its bias on a curved edge has a simple leading term.
- **BM3D** when the noise is close to white Gaussian of known level and squared error counts. No training is needed.
- **DnCNN** when a GPU is available and the noise matches the training noise. Its blind model takes no noise level.
- **Non-local means** when the image is strongly repetitive and a short single-pass algorithm is wanted.
- **ROF** when the image is close to piecewise smooth, $\sigma$ is known and jumps must stay sharp.
- **Perona–Malik** when a sequence of increasingly simplified images with sharp boundaries is the goal.
- **Bilateral filter** when large steps are to be kept in one pass and no noise model is available.
- **Guided filter** when the cost must not grow with the radius, or when the edges come from a separate guide image.

Some pairs have their own comparison:

- [bilateral filter or guided filter](/atlas/bilateral-filter#when-to-choose-the-bilateral-filter-over-the-guided-filter),
- [bilateral filter or non-local means](/atlas/bilateral-filter#when-to-choose-the-bilateral-filter-over-non-local-means),
- [Perona–Malik diffusion or bilateral filter](/atlas/perona-malik-diffusion#when-to-choose-peronamalik-diffusion-over-the-bilateral-filter),
- [non-local means or BM3D](/atlas/non-local-means#when-to-choose-non-local-means-over-bm3d).

# Mathematical Description

## Weighted averaging as a common view

The methods differ in which samples they combine and how they weigh them. Buades et al. (2005) note that a wide class of methods denoises by averaging. He et al. write the bilateral and guided filters in the matrix form below, and class total variation filters as non-average filters. Extending the form to the other methods is the view of this page.

$$
\hat u(i) = \sum_{j} W_{ij}\, v(j), \qquad \sum_j W_{ij} = 1
$$

Gaussian smoothing, the bilateral filter, non-local means, the guided filter and a single Perona–Malik step have this form. For Gaussian smoothing, $W_{ij}$ depends on the offset $i - j$ only. For the others it depends on the noisy image, or on the guide. ROF and BM3D are not weighted averages of input samples; they become linear in the input only once quantities computed from the data are held fixed. DnCNN does not have it.

**Position.** Gaussian smoothing of $v$ is the linear [scale space](/atlas/scale-space), with $W_{ij} \propto \exp(-\lVert i-j\rVert^2 / 2s^2)$ and diffusion time $t = s^2/2$. Koenderink (1984) derives the diffusion equation from two hypotheses: no detail without a cause at a finer scale, and smoothing that is the same everywhere and in all directions. They concern structure across scales, not noise.

**Position and value.** The bilateral filter multiplies the spatial weight, of width $\sigma_d$, by $\exp(-(v(i)-v(j))^2 / 2\sigma_r^2)$. Both values are taken from the noisy image. A neighbour across a large step gets little weight.

**Window fits.** The guided filter fits $q = aI + b$ to the input in each square window of radius $r$, where $I$ is the guide. It then averages $a$ and $b$ over the windows that cover a pixel. For a fixed guide the output is linear in the input. The weights sum to 1 and can be negative.

**Along an evolution.** One Perona–Malik step replaces a pixel by a mean of itself and its four neighbours. Here $I^t_d$ is the neighbour in direction $d$, $\delta_d$ its difference from the centre, and $g$ a decreasing function. With step $\lambda \le 1/4$ the weights are nonnegative.

$$
I^{t+1}_{i,j} = \Big(1 - \lambda \sum_{d} g(|\delta_d|)\Big) I^t_{i,j} + \lambda \sum_{d} g(|\delta_d|)\, I^t_{d}
$$

ROF is posed as a constrained minimisation, not as an average. At a steady state of its regularised discrete form with a data weight $\mu > 0$, each output value is a weighted mean of its own input value and of neighbouring output values (derived). The input has weight $\mu$, and each neighbour the reciprocal of a local gradient norm of the result.

**Similar patches.** Non-local means compares the neighbourhoods of two pixels, not their single values and not their positions inside the search window $S_i$.

$$
w(i,j) = \frac{1}{Z(i)} \exp\!\left(-\frac{d^2(i,j)}{h^2}\right), \qquad \hat u(i) = \sum_{j \in S_i} w(i,j)\, v(j)
$$

Here $d^2(i,j)$ is a weighted mean squared difference of the two patches, and $Z(i)$ makes the weights sum to 1.

**Groups in a transform domain.** BM3D stacks similar blocks, applies a 3-D transform and shrinks the coefficients, first by hard thresholding and then by a Wiener filter. Once the retained set or the Wiener factors are fixed, each block estimate is a linear combination of the pixels of the group, whose coefficients can be negative and need not sum to 1 (derived). Plain averaging across a group is the special case that BM3D improves on: its authors note that it is biased unless the clean blocks are identical.

**Learned mapping.** DnCNN predicts the noise with a convolutional network $\mathcal R$ and subtracts it, $\hat u = v - \mathcal R(v)$. The samples and their use are fixed by training on pairs of clean and noisy patches.

For weights that do not depend on the image and white noise of variance $\sigma^2$, the noise left in an output value has a simple form.

$$
\operatorname{Var}\big[\hat u(i)\big] = \sigma^2 \sum_j W_{ij}^2
$$

For a Gaussian with $s \ge 1$ px the sum is about $1/(4\pi s^2)$ (derived). The formula does not hold when the weights are computed from the noisy values.

## Method noise

Buades et al. judge a denoiser $D_h$ with filtering parameter $h$ by what it removes from an image.

:::definition[Method noise]
The difference between an image and its filtered version. No noise is added first.

$$
u - D_h u
$$
:::

A good denoiser applied to a clean image removes little, and what it removes carries little structure. The authors derive a formula for three filters.

| Filter | Method noise | Where it is large |
|---|---|---|
| Gaussian, kernel $\propto \exp(-\lvert x\rvert^2/4h^2)$ | $-h^2 \Delta u + o(h^2)$ | edges and texture |
| directional Gaussian mean along the level line | $-\tfrac12 h^2 \lvert Du\rvert\,\mathrm{curv}(u) + o(h^2)$ | curved edges and texture |
| total variation, $\min_w \mathrm{TV}(w) + \lambda\int\lvert u-w\rvert^2$ | $-\dfrac{1}{2\lambda}\,\mathrm{curv}(D_h u)$ | high curvature, detail and texture |

Here $Du$ is the gradient and $\mathrm{curv}$ the curvature of the level line. In the second row, $h$ is the standard deviation of a 1-D Gaussian. The directional filter is not the Perona–Malik equation. The paper gives no formula for the neighbourhood filter or for non-local means. For non-local means it states, from one image judged by eye, that the method noise shows no noticeable geometrical structures.

## Error measures

When the clean image is known, as with synthetic noise, the error is measured against it.

:::definition[MSE and PSNR]
$P$ is the peak value of the intensity scale, $255$ for 8-bit images. $|\Omega|$ is the number of pixels.

$$
\mathrm{MSE} = \frac{1}{|\Omega|}\sum_{i \in \Omega}\big(\hat u(i) - u(i)\big)^2, \qquad \mathrm{PSNR} = 10 \log_{10} \frac{P^2}{\mathrm{MSE}}
$$
:::

For colour images, BM3D takes the mean over all three channels. Unclipped noise of standard deviation $\sigma$ gives a noisy input of $20\log_{10}(255/\sigma)$ dB: 24.61 dB at $\sigma = 15$, 20.17 dB at 25 and 14.15 dB at 50 (derived). The ROF paper uses neither measure. Its signal-to-noise ratio is a ratio of variances, not in decibels, and its results are judged by eye.

Buades et al. note that MSE relies on no visual judgement, but that it cannot be computed on a real problem and that a small MSE does not assure visual quality. They therefore use method noise, visual quality and MSE together.

## Which published numbers may stand side by side

A PSNR value depends on the images, the peak value, the noise realisation, clipping and rounding of the noisy image, and the evaluated region. The image set alone moves the number far, as four BM3D values from one paper show.

| BM3D at $\sigma = 25$, grey, from Zhang et al. | PSNR (dB) | Table |
|---|---|---|
| mean over 68 images of BSD68 | 28.57 | II |
| Cameraman | 29.45 | III |
| mean over 12 test images | 29.97 | III |
| Lena | 32.07 | III |

These values span 3.5 dB. The gap between the BM3D and DnCNN means on either set is below 0.7 dB at this noise level. Even the same method and image can differ between papers: for BM3D on Cameraman at $\sigma = 50$, Dabov et al. report 25.84 dB and Zhang et al. 26.13 dB.

Values from different papers therefore do not belong in one column. Neither paper states how noisy images are clipped or rounded. The noisy-input values of Dabov et al., such as 8.14 dB at $\sigma = 100$, agree with unclipped noise (derived).

**BM3D against DnCNN, one table.** Average PSNR in dB on BSD68 with synthetic Gaussian noise, from Table II of the DnCNN paper. DnCNN-S has one network per noise level. DnCNN-B is one network for all levels up to 55 and is not told the level.

| Method | $\sigma = 15$ | $\sigma = 25$ | $\sigma = 50$ |
|---|---|---|---|
| BM3D | 31.07 | 28.57 | 25.62 |
| DnCNN-S | 31.73 | 29.23 | 26.23 |
| DnCNN-B | 31.61 | 29.16 | 26.23 |

**Gaussian, total variation, neighbourhood and non-local means, one table.** Mean squared error from Table 1 of Buades et al. The table states neither the noise levels nor the parameters of the compared filters.

| Image | Gaussian | Directional | Total variation | Yaroslavsky | Non-local means |
|---|---|---|---|---|---|
| Lena | 120 | 114 | 110 | 129 | 68 |
| Baboon | 507 | 418 | 365 | 381 | 292 |

The total variation filter is defined in the weighted form above, not in ROF's constrained form. The Yaroslavsky filter averages similar values in a fixed spatial neighbourhood. The authors state that in practice it does not differ from the bilateral filter.

**What else has been compared.** He et al. compare the guided and bilateral filters by visual examples and run time. Perona and Malik (against Gaussian smoothing and Canny edges) and Rudin et al. (against a Wiener filter) compare by eye. Dabov et al. discuss non-local means in words and measure nothing against it. None of these gives an error that places the guided filter or Perona–Malik diffusion in the tables above.

## Smoothing before edge or corner location

Smoothing lowers noise and can move the feature that is to be measured. None of the papers of the seven methods reports an error of edge or corner position. The statements below are derived or qualitative.

**Straight edges under linear filters.** Take an isolated straight edge whose profile is antisymmetric about its midpoint, such as a step or a blurred step. A linear filter with a symmetric kernel keeps the zero-crossing of the second derivative at the midpoint. For a step or a Gaussian-blurred step, Gaussian smoothing also keeps the gradient maximum there. The result needs the kernel to see no second edge, and it does not hold for a lopsided profile.

**Curved edges under linear filters.** Let $\nu$ denote the unit vector along the gradient and $\kappa = \operatorname{div} \nu$ the level-line curvature. The Laplacian is

$$
\nabla^2 f = f_{\nu\nu} + \kappa f_\nu .
$$

For a disc of radius $R \gg s$ blurred by a Gaussian of width $s$, the gradient maximum lies about $s^2/(2R)$ inside the boundary. The zero-crossing of the Laplacian, used by the [Marr–Hildreth detector](/atlas/marr-hildreth-edge-detector), lies about $s^2/(2R)$ outside it. Here $s$ is the total blur. Gaussian blurs add in variance, so pre-smoothing with width $s_1$ moves the gradient maximum a further $s_1^2/(2R)$ inwards. For $R = 20$ px and $s_1 = 2$ px this is 0.1 px.

**Corners.** Blur also moves the apparent position of a single corner. The [Förstner operator](/atlas/forstner-interest-operator) locates a single blurred corner inside the true vertex, by more the stronger the blur. An X-junction is free of this bias by symmetry. Added smoothing is added blur.

**Nonlinear filters change the edge profile.** The effect then depends on the contrast, the noise and the parameters, not on one kernel width.

- Perona–Malik steepens an edge whose slope exceeds the flux peak and flattens a weaker one. The authors state that boundaries keep their positions across scales, and show this on images without measuring an error.
- Total variation maintains straight edges, according to Buades et al. On an ideal disc of radius $R$ in a large empty image, the weighted form of the method noise table lowers the contrast by $1/(\lambda R)$ and leaves the boundary in place, if the contrast is larger than that (derived). This does not extend to a blurred or noisy edge.
- Buades et al. report that neighbourhood filters create artificial shocks. He et al. show that the bilateral filter can reverse the gradient of a detail layer at a soft edge. A range width that is not small against the step height also moves the values on the two sides towards each other: with $\sigma_d = 5$ px and $\sigma_r$ half the step height, by about 10 % of the step each (calculated for a noise-free step).
- The self-guided filter leaves noise next to a strong edge. It avoids gradient reversal per window, and approximately after averaging.

**Recommendation.** Test the position error on an edge or corner model of the application: its contrast, optical blur, curvature or corner angle, and noise. Generate the feature at many subpixel positions and orientations. Run the locator with and without the filter, and report bias and scatter separately. A run without noise isolates the bias. A design that smooths only to find candidates, and measures on the unfiltered image, avoids the bias of the filter.

**What remains unknown.** The sources do not say how far any of the seven methods moves an edge or corner at a given contrast, blur and noise. The papers on non-local means, BM3D and DnCNN make no statement on edge position at all. It is also open whether denoising lowers the scatter of a locator that already averages over many pixels. A PSNR value answers neither question.

# Numerical Concerns

- **Units.** $\sigma$, $h$, $\sigma_r$ and $K$ are in intensity units, and $\epsilon$ in squared units. BM3D's matching thresholds are squared grey-level differences per pixel on the 0 to 255 scale. An image in $[0,1]$ needs all of them rescaled.
- **Gaussian conventions.** This page and the bilateral filter page write $\exp(-t^2/2\sigma^2)$. He et al. and Buades et al. write the bilateral weights as $\exp(-t^2/\sigma^2)$, so their widths are $\sqrt2$ times larger. The Gaussian filter of Buades et al. with parameter $h$ has standard deviation $\sqrt2\,h$ per axis (derived).
- **The $h$ of non-local means.** The 2005 paper sets $h = 10\sigma$ and does not state how the patch kernel is normalised. If the squared differences of the 49 pixels are summed, this equals $h \approx 1.43\sigma$ for a mean squared difference. With a kernel that sums to 1, every patch within a root mean square difference of $3\sigma$ gets a factor above 0.9 (derived), so the weights hardly separate such patches.
- **The later non-local means rule.** The authors' 2011 article uses the mean squared difference, subtracts $2\sigma^2$ from it (clipped at zero) and gives the centre pixel the largest weight of the others. Its patchwise grey version takes $h$ from $0.40\sigma$ to $0.30\sigma$, with patches from $3 \times 3$ to $11 \times 11$ and a search window of $21 \times 21$ or $35 \times 35$ as $\sigma$ grows. The parameters of one definition do not transfer to the other.
- **Estimating $\sigma$.** ROF, non-local means and BM3D take $\sigma$ as given and supply no estimator. The histogram rule of Perona and Malik sets the contrast $K$, not $\sigma$.
- **Clipping.** Noise on an 8-bit image that is clipped to the intensity range no longer has zero mean near 0 and 255 (derived).
- **Borders.** Perona–Malik sets the flux across the border to zero. The guided filter needs a window rule, such as dividing by the pixels inside the image. Several papers state no border rule, and results near the border then depend on the implementation.
- **Stability.** The four-neighbour diffusion step needs $\lambda \le 1/4$. The explicit total variation evolution needs a small time step, and the ROF paper gives no value for its bound. An unregularised $\nabla u/\lvert\nabla u\rvert$ is undefined in flat areas.

# Where it appears

The seven methods have their own pages, linked in the decision table. Other pages use denoising as a part.

- [TV-L1 optical flow](/atlas/tv-l1-optical-flow) solves a total variation denoising problem of ROF type, with a fixed weight, for each flow component.
- [Classic+NL](/atlas/classic-nl-flow) splits the frames into structure and texture with ROF denoising. Its non-local term on the flow follows the idea of non-local means, with weights from position, colour and occlusion.
- [KAZE](/atlas/kaze) builds its scale space with nonlinear diffusion of the Perona–Malik type, controlled by a smoothed gradient.
- [KinectFusion](/atlas/kinectfusion) smooths the raw depth map with a bilateral filter for tracking, and fuses the unfiltered depth into the volume.
- [Marr–Hildreth](/atlas/marr-hildreth-edge-detector) and [Canny](/atlas/canny-edge-detector) edge detection begin with Gaussian smoothing.

# References

1. A. Buades, B. Coll, J.-M. Morel. *A Non-Local Algorithm for Image Denoising.* IEEE CVPR, 2005. [DOI](https://doi.org/10.1109/cvpr.2005.38)
2. A. Buades, B. Coll, J.-M. Morel. *Non-Local Means Denoising.* Image Processing On Line, 2011. [DOI](https://doi.org/10.5201/ipol.2011.bcm_nlm)
3. P. Perona, J. Malik. *Scale-Space and Edge Detection Using Anisotropic Diffusion.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 1990. [DOI](https://doi.org/10.1109/34.56205)
4. L. I. Rudin, S. Osher, E. Fatemi. *Nonlinear Total Variation Based Noise Removal Algorithms.* Physica D: Nonlinear Phenomena, 1992. DOI: [10.1016/0167-2789(92)90242-F](https://hdl.handle.net/10.1016/0167-2789%2892%2990242-F)
5. C. Tomasi, R. Manduchi. *Bilateral Filtering for Gray and Color Images.* IEEE ICCV, 1998. [DOI](https://doi.org/10.1109/iccv.1998.710815)
6. K. Dabov, A. Foi, V. Katkovnik, K. Egiazarian. *Image Denoising by Sparse 3-D Transform-Domain Collaborative Filtering.* IEEE Transactions on Image Processing, 2007. [DOI](https://doi.org/10.1109/tip.2007.901238)
7. K. He, J. Sun, X. Tang. *Guided Image Filtering.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 2013. [DOI](https://doi.org/10.1109/tpami.2012.213)
8. K. Zhang, W. Zuo, Y. Chen, D. Meng, L. Zhang. *Beyond a Gaussian Denoiser: Residual Learning of Deep CNN for Image Denoising.* IEEE Transactions on Image Processing, 2017. [arXiv 1608.03981](https://arxiv.org/abs/1608.03981)
9. J. J. Koenderink. *The Structure of Images.* Biological Cybernetics, 1984. [DOI](https://doi.org/10.1007/BF00336961)
10. D. Marr, E. Hildreth. *Theory of Edge Detection.* Proceedings of the Royal Society of London B, 1980. [DOI](https://doi.org/10.1098/rspb.1980.0020)

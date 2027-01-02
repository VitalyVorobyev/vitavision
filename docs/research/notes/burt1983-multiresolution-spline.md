---
paper_id: burt1983-multiresolution-spline
title: "A Multiresolution Spline With Application to Image Mosaics"
authors: ["P. J. Burt", "E. H. Adelson"]
year: 1983
url: https://persci.mit.edu/pub_pdfs/spline83.pdf
created: 2027-01-02
relevant_atlas_pages: [image-pyramid]
---

Cache edition note: the cached PDF (20 pages) is a re-typeset copy with scanned figures (PDF metadata: Acrobat Distiller, 1997). It carries the running heads of ACM Transactions on Graphics 2(4), October 1983, pp. 217-236, but it was not compared with a scan of the printed journal, so several of the errors listed under "Suspected misprints" may be its own. The letter $l$ (pyramid level) and the digit 1 are hard to tell apart in it. Page numbers below are the journal's; PDF page = journal page minus 216. Page 236 gives "Received June 1983; revised January 1984; accepted January 1984". A shorter version appeared in Proc. SPIE vol. 432 (p. 217). The paper has no appendix.

# Setting

Join two or more images into one mosaic so that the boundary between them is not visible, while keeping as much of the original image information as possible (§1, p. 218). The images are taken to be already placed in a common frame: the weighted-average technique assumes that "the images to be joined overlap so that it is possible to compute the gray level value of points within a transition zone as a weighted average of the corresponding points in each image" (§1, p. 219). Images that abut without overlap are handled by extrapolating each across the boundary (§3.3, p. 230).

- Inputs: component images (two, $A$ and $B$, in the formulas), and for irregular regions a binary mask $R$.
- Output: the mosaic image $S$.
- Registration, warping and the choice of reference image are outside the method. No motion or warp model appears.

# Core idea

Decompose each image into octave-wide band-pass images (a Laplacian pyramid), join the images separately in each band with a transition zone proportional to the wavelengths of that band, and sum the bands (Abstract, p. 217; §1, p. 220). The pyramid provides the band decomposition and, through its expand-and-sum reconstruction, the transition functions: these "need never be specified explicitly" (§4, p. 233). For irregular regions a Gaussian pyramid of the mask supplies per-level weights (§3.2, p. 230).

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "a multiresolution spline technique for combining two or more images into a larger image mosaic" (Abstract; §4, p. 232).
- C2: the transition zone is "proportional in size to the wave lengths represented in the band", so coarse features near borders are blended over a large distance "without blurring or otherwise degrading finer image details" (Abstract).
- C3: a pyramid algorithm that performs both the filtering and the splining; a full set of low-pass images needs seven adds and multiplies per image pixel, citing Burt's fast-algorithm paper (§4, p. 233).
- C4: splining of regions of arbitrary shape (§3.2) and of images that do not overlap (§3.3).
- C5: "In all cases, it has eliminated visible seams between component images" on the examples shown (§4, p. 233). This is the authors' visual judgment; there is no numerical measure.

# The single-resolution spline and the transition width (§1)

For images $F_l$ (left) and $F_r$ (right) joined at $\hat\imath$, written in one dimension, with $H_l$ decreasing monotonically from left to right and $H_r = 1 - H_l$ (p. 219, unnumbered; no equation in the paper is numbered):

$$
F(i) = H_l(i - \hat\imath)\,F_l(i) + H_r(i - \hat\imath)\,F_r(i).
$$

$T$ is the width of the zone over which $H_l$ changes from 1 to 0 (p. 219, Fig. 2).

- $T$ small compared with the image features: the boundary "may still appear as a step in image gray level, albeit a somewhat blurred step" (p. 219).
- $T$ large compared with the features: features of both images appear superimposed, "as in a photographic double exposure" (p. 219).
- Spatial form of the rule: to remove a visible edge, $T$ should be at least comparable to the largest prominent features; to avoid double exposure it should not be much larger than the smallest prominent features (p. 220).
- Frequency form, given as "a rough requirement" (p. 220): $T$ comparable to the wavelength of the lowest prominent frequency, and not much larger than two wavelengths of the highest prominent frequency component. The authors expect that the limits can be exceeded somewhat, and conclude that the bandwidth of images to be splined should be roughly one octave.
- Derived: $\lambda_{max} \lesssim T \lesssim 2\lambda_{min}$ implies $\lambda_{max} \le 2\lambda_{min}$, which is the one-octave statement.

For images wider than one octave: decompose into band-pass components, spline each band with its own $T$, and recombine. The bands must cover the frequency range uniformly and may overlap. Low-pass images with the band limit reduced in octave steps, subtracted pairwise, give both properties, and the mosaic is the plain sum of the band mosaics (p. 220).

Synthetic test (Fig. 3, pp. 220-221): two $257 \times 257$ star images, identical except a slight vertical shift and a slight shift in mean gray level; left half of one joined to right half of the other. $T = 0$ shows a sharp edge, $T = 8$ a blurred but visible edge, $T = 64$ no edge but doubled stars; the multiresolution spline shows neither. The paper attributes the first artifact to a gray-level mismatch at low frequencies and the second to a position mismatch at high frequencies (Fig. 3 caption).

# Pyramid operations (§2)

## REDUCE

$G_0$ is the original image, $G_l = \mathrm{REDUCE}[G_{l-1}]$. Printed form (§2, p. 222):

$$
G_l(i,j) = \sum\sum_{m,n=1}^{5} w(m,n)\,G_{l-1}(2i+m,\,2j+n).
$$

The limits $1 \ldots 5$ contradict the kernel, which is indexed $-2 \ldots 2$ (p. 223). Reading consistent with the kernel and with Fig. 4 (derived): $m, n = -2, \ldots, 2$.

Sample distance doubles per level, so each array is half as large in each dimension. An image of $2^N+1$ by $2^N+1$ gives $N+1$ levels; more generally $M_R 2^N + 1$ rows by $M_C 2^N + 1$ columns with integer $M_R$, $M_C$ (p. 222 and footnote 1).

## Generating kernel (p. 223)

Four constraints: separable, $w(m,n) = \hat w(m)\hat w(n)$; symmetric, $\hat w(0) = a$, $\hat w(\pm1) = b$, $\hat w(\pm2) = c$; normalised, $a + 2b + 2c = 1$; equal contribution of each level-$l$ node to level $l+1$, $a + 2c = 2b$. Hence $a$ is free and

$$
b = 1/4, \qquad c = 1/4 - a/2.
$$

The paper does not say which $a$ its experiments use.

## Equivalent weighting functions (§2.1, pp. 223-224)

$W_l$ is the function that, convolved directly with $G_0$, gives the values at level $l$.

- Its scale doubles from level to level "while their shape does not change" [Burt 1981]; the shape depends on $a$: triangular for $a = 0.5$, Gaussian-like for $a = 0.4$. Pyramid construction is equivalent to filtering with "a set of Gaussian-like functions", hence "Gaussian pyramid".
- With unit sample distance in $G_0$, level-$l$ samples are $2^l$ apart; the width of $W_l$ is $2^{l+2} - 4$, covering $2^{l+2} - 3$ image samples (Fig. 5). Each image pixel contributes to at most 16 level-$l$ samples, 4 per dimension.
- Printed summation property: $\sum_{m,n=-2}^{2} W_l(i - m2^l,\, j - n2^l) = 1$ for each $i$, $j$, $l$, said to follow from equal contribution. See "Suspected misprints", item 6.
- If $W_l$ is placed on every node of the left half of $G_l$ and zero on the right half, the sum decreases monotonically from 1 to 0 with transition width $T$ "equal to 3 times the level l sample interval" (p. 224, Fig. 5). $H$ and $W$ are never computed explicitly.

## EXPAND and the Laplacian pyramid (§2.2, pp. 224-225)

$G_{l,0} = G_l$, $G_{l,k} = \mathrm{EXPAND}[G_{l,k-1}]$. Printed form (p. 224):

$$
G_{l,k}(i,j) = 4 \sum\sum_{n,n=-2}^{2} G_{l,k-1}\!\left(\frac{2i+m}{2},\, \frac{2j+n}{2}\right),
$$

"only terms for which $(2i+m)/2$ and $(2j+n)/2$ are integers contribute". The kernel is missing and the argument is wrong (see "Suspected misprints", item 3). The intended operation (derived; the companion paper [burt1983-laplacian-pyramid] prints it in Eq. 2 with $(i-m)/2$, which is the same sum because $w$ is symmetric) is

$$
G_{l,k}(i,j) = 4\sum_{m=-2}^{2}\sum_{n=-2}^{2} w(m,n)\,G_{l,k-1}\!\left(\frac{i+m}{2},\,\frac{j+n}{2}\right),
$$

integer arguments only. $G_{l,1}$ has the size of $G_{l-1}$, and $G_{l,l}$ the size of the original.

Laplacian pyramid (p. 225):

$$
L_l = G_l - \mathrm{EXPAND}[G_{l+1}] = G_l - G_{l+1,1}, \qquad L_N = G_N,
$$

printed for $0 < l < N$ (see item 4). The paper says each node of $L_l$ can be obtained by convolving $W_l - W_{l+1}$ with the image; footnote 2 adds that the true equivalent functions differ slightly because of the EXPAND at level $l+1$.

**Summation property (§2.3).** Exact recovery, either recursively from the top or as

$$
G_0 = \sum_{l=0}^{N} L_{l,l}.
$$

## Boundary condition (§2.4, p. 225)

Before REDUCE or EXPAND, $G_l$ is augmented by two rows of nodes on each side, by "reflection and inversion across the edge node". For the left edge:

$$
G_l(-1,j) = 2G_l(0,j) - G_l(1,j), \qquad G_l(-2,j) = 2G_l(0,j) - G_l(2,j).
$$

Effect stated by the paper: the image is extrapolated with constant first derivative at the edge node (second derivative zero). Derived: REDUCE reads both extra rows, EXPAND only the nearer one.

# The multiresolution spline (§3)

## 3.1 Two overlapped images, straight seam (pp. 225-227)

$A$ and $B$ are square, $2^N+1$ pixels on a side, and overlap completely. Left half of $A$ with right half of $B$.

1. Build Laplacian pyramids $LA$ and $LB$.
2. Build $LS$: nodes of the left half from $LA$, of the right half from $LB$, and the average on the centre line. Printed (p. 226):

$$
LS_l(i,j) = \begin{cases} LA_l(i,j) & i < 2^{N-1} \\ (LA_l(i,j) + LB_l(i,j))/2 & i = 2^{N-1} \\ LB_l(i,j) & i > 2^{N-1} \end{cases}
$$

   The centre of level $l$, which has $2^{N-l}+1$ samples per side, is $i = 2^{N-l-1}$ (derived; see item 8).

3. Obtain $S$ by expanding and summing the levels of $LS$.

Observations of the paper (pp. 226-227):

- The $W_l$ have two roles: interpolation functions inside each image, splining functions along the boundary.
- If $A$ and $B$ are identical, the mosaic is that image again, so "the splining procedure by itself does not introduce image distortion".
- $W_l$ extends twice the sample distance $2^l$ on each side of its sample point, which the authors call an appropriate transition distance for the frequencies in level $l$.

**Softer variant (apple and orange, p. 226).** In addition to the centre average, the nodes on either side of the centre nodes are averaged with a 3/4 to 1/4 ratio of weights. The splining is repeated separately for the red, green and blue components.

## 3.2 Regions of arbitrary shape (pp. 227, 230)

$A$ and $B$ overlap completely. $R$ is a binary image of the same size, 1 inside the region of $A$ to be splined into $B$, 0 outside.

1. Build $LA$ and $LB$ (step 1a) and a Gaussian pyramid $GR$ of $R$ (step 1b).
2. For each $l$, $i$, $j$ (p. 230):

$$
LS_l(i,j) = GR_l(i,j)\,LA_l(i,j) + \big(1 - GR_l(i,j)\big)\,LB_l(i,j).
$$

3. Expand and sum $LS$.

The paper gives two purposes of $GR$: it determines which nodes of each level lie within the mask, and it "softens" the mask edges through an effective low-pass filter, without which the spline would be "overly sensitive to the position of the mask relative to the pyramid sample points". It states that nodes exactly on the mask edge receive 50 percent weight, and that nodes up to two sample positions on either side are also combined by weighted average. Example: an eye placed in the palm of a hand with an elliptical mask (Fig. 8, p. 231).

## 3.3 Images that abut without overlap (pp. 230-232)

"Images must overlap if they are to be joined using any weighted average technique." Abutting images are first extrapolated across the boundary. Because this can be done per band, only two samples need to be extrapolated beyond the edge of each level, and this is the boundary condition of §2.4 already used in building the pyramids: "No further steps need to be taken in the spline."

**Block boundaries of a transform code (Fig. 9).** An image coded at 0.5 bit/pixel by block transform, a $16 \times 16$ array of blocks of $16 \times 16$ pixels (the figure shows the central $8 \times 8$ blocks). Each block gets one extrapolated row and column on its right and bottom sides, giving $17 \times 17$ blocks that overlap by one pixel. A separate Laplacian pyramid is built for each of the 256 blocks; the pyramids are joined into one, with the nodes on shared edges averaged. With $L_{lmn}$ level $l$ of the block in row $m$, column $n$:

- nodes off block boundaries: $LS_l(i,j) = L_{lmn}(\hat\imath, \hat\jmath)$, $m = \lfloor i/2^{4-l}\rfloor$, $n = \lfloor j/2^{4-l}\rfloor$;
- boundary nodes above level 0: the mean of the two blocks' nodes, printed as $\big(L_{l,m-1,n}(16,\hat\jmath) + L_{l,m,n}(0,\hat\jmath)\big)/2$;
- boundary nodes at level 0: $LS_0(i,j) = L_{0,m,n}(0,\hat\jmath)$, because the other block's node is an extrapolated value.

The text says "If i or j is on a block boundary", but both boundary formulas are printed only for a boundary between block rows ($m-1$ and $m$). The case between columns ($n-1$ and $n$) is the analogue and is not written out.

The authors report that the block boundaries are "almost completely removed"; the image stays of low quality because of the bit rate.

## More than two images, and the reference image

The abstract says "two or more images". The formulas are given for two images and for the block mosaic (many abutting tiles, shared nodes averaged). No rule for three or more overlapping images or for several masks is given. No image is a geometric or photometric reference; in §3.2 $A$ and $B$ differ only in where the mask is 1.

Derived (not in the paper): with masks $R^{(k)}$ that sum to 1 at every pixel, $LS_l = \sum_k GR^{(k)}_l L^{(k)}_l$ is the direct extension. The $GR^{(k)}_l$ then sum to 1 at every node, since REDUCE is linear and maps a constant 1 to 1.

# Difference from the companion paper [burt1983-laplacian-pyramid]

Both papers define the same pyramid (5-tap kernel with parameter $a$, REDUCE, EXPAND, $L_l$, reconstruction). Only this paper has:

- the mosaic problem, the width rule for $T$, and the three splining procedures of §3;
- the boundary rule (reflection and inversion, §2.4), which the companion paper does not give;
- the width $2^{l+2}-4$ of $W_l$, the summation property, and the reading of sums of $W_l$ as transition functions;
- the mask pyramid as a weighting.

Only the companion paper has quantization, entropy figures and the choice $a = 0.6$ for coding. The value $a = 0.6$ is not a recommendation for blending; this paper recommends no value. Notation differs: $G$, $L$, $W$ here, $g$, $L$, $h$ there.

# Conventions

- Nodes are indexed from 0; node $(0,j)$ is on the left edge (§2.4), and in §3.1 $i$ runs horizontally. In the block formulas of §3.3, $i$ selects the block row (see item 9).
- Level 0 is the finest, level $N$ the coarsest.
- $R = 1$ selects $A$, $R = 0$ selects $B$.
- Grid correspondence: node $(i,j)$ of level $l$ sits at pixel $(2^l i, 2^l j)$ (follows from REDUCE).

# Constants and settings

| Item | Value | Locator |
|---|---|---|
| Kernel | 5 × 5, separable, $b = 1/4$, $c = 1/4 - a/2$, $a$ free | p. 223 |
| EXPAND gain | 4 | p. 224 |
| Extrapolated rows per side | 2 | §2.4 |
| Image side | $2^N+1$, or $M 2^N + 1$ | p. 222 |
| Centre-line weight | 1/2 | §3.1 |
| Softer apple-orange seam | 3/4 : 1/4 on the neighbouring nodes | p. 226 |
| Star test | $257 \times 257$; $T$ = 0, 8, 64 | p. 220 |
| Block example | $16 \times 16$ blocks, extended to $17 \times 17$; 0.5 bit/pixel | p. 230 |
| Arithmetic for all low-pass levels | 7 operations per image pixel | §4 |

No energy function, optimisation or iteration count appears. No error measure (RMSE, PSNR, SSIM) is reported; all results are pictures. No running time and no hardware are given.

# Assumptions

1. The images are registered and overlap (§1), or abut and can be extrapolated (§3.3). Hard. The star test tolerates a slight vertical shift by construction of the per-band transition (Fig. 3).
2. Completely overlapping, equally sized images in §3.1 and §3.2.
3. Sizes of the form $M 2^N + 1$ (p. 222).
4. Gray-level differences are to be removed by changing values near the boundary; the goal is a smooth seam with little distortion of each image (§1, p. 218).

# Failure regime

- Single-resolution weighted average (the baseline): blurred step for small $T$, double exposure for large $T$; no $T$ satisfies both when the image has both diffuse background and small detail (p. 220).
- The paper reports no failure of the multiresolution spline.
- Derived limits: there is no seam selection and no mechanism against ghosting of objects that differ between the images in the coarse bands; a constant exposure difference is spread over a distance set by the number of levels (below), which changes gray levels far from the seam.

# Numerical sensitivity and derived checks

All items here are derived; they come from this note's own small implementation (intended EXPAND, reflect-and-invert borders, $a = 0.4$ unless said otherwise), not from the paper.

- **Transition width per level, §3.1 rule, 257 pixels ($N = 8$).** Level 0: one pixel at weight 1/2. Levels 1 to 6: $2^{l+2}-3$ pixels have a weight strictly between 0 and 1 (5, 13, 29, 61, 125, 253), of which 3, 7, 15, 29, 57, 115 lie between 0.1 and 0.9. Levels 7 and 8 span the whole image.
- **§2.1 construction** (no centre-line average): from the last pixel of weight 1 to the first of weight 0 the distance is $3\cdot2^l - 2$ pixels for levels 1 to 6, in line with "3 times the level $l$ sample interval".
- **Width of $W_l$:** $2^{l+2}-4$ holds for $a = 0.4$ and $0.6$. For $a = 0.5$ ($c = 0$) it is $2^{l+1}-2$.
- **Mask pyramid with a binary $R$:** $GR_0 = R$, so the finest band switches hard; no softening at level 0. At level 1 the node on the last pixel with $R = 1$ has weight $1/2 + a/2$ (0.7 at $a = 0.4$), not 1/2. "50 percent" holds when the mask samples are symmetric about the node, for example with the value 1/2 on the edge pixel.
- **§3.2 is not identical to §3.1:** with the mask 1, 1/2, 0 of a straight seam, the fractional zone at levels 1 to 5 is 9, 21, 45, 93, 189 pixels, wider than in §3.1. The part between 0.1 and 0.9 is almost the same (3, 7, 15, 31, 63 pixels), so the extra width is in the tails. The paper notes the additional mixing of nodes near the edge.
- **Constant and ramp images:** with the reflect-and-invert border a constant and a linear ramp both give $L_l = 0$ for $l < N$, up to the image edge. Mirroring without inversion does this only for the constant; for a ramp it leaves non-zero $L_l$ at the borders.
- **Effect of the boundary rule:** REDUCE needs extrapolated values only at edge nodes, and there returns the edge sample unchanged (because $a + 2b + 2c = 1$). So edge rows and columns are reduced only along the edge, $L_l$ vanishes at the four corners for $l < N$, and with a pyramid built down to $2 \times 2$, $G_N$ is exactly the four corner pixels of the image. For $0 \le a \le 0.5$, $GR_l$ stays in $[0,1]$; for $a > 0.5$ it can leave it.
- **Constant exposure difference:** for two constant images all $L_l$ with $l < N$ are zero, and with a $2 \times 2$ top level the mosaic is a linear ramp over the whole width. On 65 pixels, the zone strictly between the two values is 13 pixels for $N = 2$ and 61 for $N = 4$. With a disc mask of radius 12 in a $65 \times 65$ image, $A = 1$, $B = 0$, the value at the disc centre is 1.0 for $N = 2$, 0.39 for $N = 4$ and 0.0 for $N = 6$. The number of levels therefore decides how much of the low-frequency content of an inserted region survives. The paper does not discuss choosing $N$.
- **Operation count:** a symmetric 5-tap pass costs 4 adds and 3 multiplies per output; the row and column passes of one REDUCE produce $1/2 + 1/4$ outputs per input sample; summed over levels (factor 4/3) this gives 7 operations per pixel, as stated.

# Applicability

- Use when: registered images that overlap or abut must be joined and differ in gray level or slightly in position; the joining region has an arbitrary shape.
- Don't use when: the paper states no exclusion.
- Compared against: a single-resolution weighted average (Fig. 3); no spline at all (Figs. 6c, 7c). Boundary placement, linear-ramp correction [Milgram 1975; Moik 1980] and Peleg's smooth correction function [1981] are discussed in text only.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| burt1983-laplacian-pyramid (concept page image-pyramid) | low-pass images "can be obtained by repeatedly convolving a small weighting function with an image [1, 3]" (§2) | none (prerequisite) | high | The spline is built on this pyramid; `prerequisites: [image-pyramid]`. |
| marr1980-edge-detection (page marr-hildreth-edge-detector) | the difference of Gaussian-like functions "resembles the Laplacian operators commonly used in the image processing [5]" (§2.2) | none (Rule B) | high | Naming of the Laplacian pyramid only. |

Other positioning statements, for works without a registered id (§1, p. 219):

- Mosaics without any seam removal, as in the Mariner 10 report [4]; choice of boundary location reduces the difference "to some extent".
- Linear ramp added on both sides to equalise values at the boundary [Milgram 1975; Moik 1980].
- Peleg [9]: a "smoothest possible" correction function per image; "may not be practical for large images" because it needs iterative relaxation.
- Weighted average splining, which this paper refines.

The paper says "no fully satisfactory splining technique has yet been found" before its own (§1, p. 218).

# Connections

- Builds on: [burt1983-laplacian-pyramid]; Burt 1981 (fast filter transforms) and Burt 1983 (fast algorithms for local image properties), neither registered.
- Enables: [perez2003-poisson-image-editing] discusses it as related work.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. REDUCE (p. 222) sums $m, n = 1 \ldots 5$ with $G_{l-1}(2i+m, 2j+n)$; the kernel is defined and symmetric on $-2 \ldots 2$ (p. 223, Fig. 4), and the EXPAND formula uses $-2 \ldots 2$.
2. REDUCE is stated for $0 < l < N$ (p. 222); level $N$ is used ($L_N = G_N$), so $0 < l \le N$ is meant.
3. EXPAND (p. 224): $w(m,n)$ is missing, the summation index reads "n,n", and the argument $(2i+m)/2$ should be $(i+m)/2$. As printed it samples the coarse array around $i$, not around $i/2$, and cannot produce an array of twice the size.
4. $L_l$ is defined "for $0 < l < N$" (p. 225), although $L_0$ is in the sequence and in the summation from $l = 0$.
5. Footnote 2 (p. 225) has $W_l - W_{l-1}$; the text above it has $W_l - W_{l+1}$.
6. Summation property (p. 223): for the normalised kernel the sum of $W_l(i - m2^l, j - n2^l)$ over all level-$l$ nodes is $4^{-l}$ ($2^{-l}$ per dimension), not 1 (checked numerically for $l = 1 \ldots 4$, $a$ = 0.4, 0.5, 0.6). A factor $4^l$ is missing, or $W_l$ is meant with another normalisation. The limits $-2 \ldots 2$ also cover only points near the origin.
7. §2.4: "an edge node at level $G_{l=1}$" should read $G_{l+1}$.
8. §3.1: the centre line is given as $i = 2^{N-1}$ (or $2^{N-l}$, given the glyph ambiguity); it is $2^{N-l-1}$. The first case reads "if 1 < ..." where "if $i <$ ..." is meant. At $l = N$ the level is $2 \times 2$ and has no centre column.
9. §3.3: $\hat\jmath = j - 2^{4-l}$ should be $j - n\,2^{4-l}$; the node index 16 in the average is the block width only at level 0 and should be $2^{4-l}$; the level range "$0 < l < 3$" leaves out levels 3 and 4 of a 17-sample pyramid, and level 0 for interior nodes. Here $m$, the block row, is computed from $i$, while $i$ is the horizontal index in §2.4 and §3.1.
10. Fig. 10 caption says 10a-c are components "of the orange"; §4 says the first column (10a-d) is the half apple, which the images show. §4 also gives "(10i-10j)" for the composite band images that the caption calls 10i-10k.

# Not stated

- The value of $a$ used for any figure, and the number of pyramid levels, except for the apple and orange: there the Fig. 10 caption counts three shown components (levels 0, 2, 4) and "the 5 other band-pass components", eight in all.
- How image sizes that are not of the form $M 2^N + 1$ are handled.
- The order of the boundary extrapolation in two dimensions at corners.
- The extrapolation rule used to add the extra row and column in the block example; the treatment of nodes where four blocks meet and of blocks at the image border.
- Explicit formulas for the abutting two-image case.
- A rule for three or more overlapping images; how a mask or seam position is chosen.
- Registration, exposure compensation, arithmetic precision, rounding and clipping of the result.
- Running time, hardware, any quantitative quality measure.

# Atlas update plan

No relation is confirmed, so no `Relations:` line is recorded.

## NEW: multiband-blending
Type: algorithm
Category: image stitching (blending stage)
Primary source: this paper
- Goal: join registered overlapping (or abutting) images without a visible seam; per-octave transition width.
- Algorithm: the width rule (§1) as motivation; $LA$, $LB$, mask Gaussian pyramid $GR$; $LS_l = GR_l LA_l + (1-GR_l) LB_l$; collapse. Give the straight-seam rule of §3.1 as a variant.
- Algorithm: write EXPAND in the corrected form and say it follows the companion paper.
- Implementation: reflect-and-invert borders (§2.4); sizes $M 2^N + 1$, with any other size convention attributed to the implementer; per colour channel (§3.1).
- Remarks: number of levels sets the reach of low-frequency mixing (derived); finest band switches hard with a binary mask (derived); no seam finding, no registration, no numeric evaluation; 7 operations per pixel for the low-pass pyramid (§4, cited).
- Proposed relation for confirmation: `compared_with` poisson-image-editing once that page exists, hosted here (older paper). Positioning evidence: [perez2003-poisson-image-editing] §1 (same task of seamless cloning) and [szeliski2006-stitching-tutorial] §6.3 (gradient domain blending as "An alternative approach to multi-band image blending"). Neither reports a measured comparison of the two.
- Prerequisite candidate: image-pyramid.
- References: this paper; `burt1983-laplacian-pyramid`.

## NEW: image-stitching
Type: concept
Primary source: szeliski2006-stitching-tutorial (not this paper)
- Blending row: feathering (one transition width) against multi-band blending (one width per octave), with the §1 width rule.

## UPDATE: image-pyramid
Section: Numerical Concerns, "Borders"
- The authors' spline paper states a border rule: reflection and inversion about the edge sample, two samples per side (§2.4). The page's statement that the paper gives none is about the coding paper and stays true for it.
- Add this paper to `sources.references`.
Section: Where it appears
- One sentence: multi-band blending joins images level by level (once multiband-blending exists).

# Provenance

- Problem, prior techniques, weighted average, Fig. 2: §1, pp. 217-219. Width rule, octave decomposition, Fig. 3: pp. 220-221.
- REDUCE, Fig. 4, sizes: §2, p. 222. Kernel, $W_l$, summation property: p. 223 (§2.1). $H$ from $W_l$, Fig. 5, EXPAND: p. 224.
- Laplacian pyramid, footnote 2, reconstruction (§2.3), boundary condition (§2.4): p. 225.
- Straight-seam spline, Landsat and apple-orange: §3.1, pp. 226-227; Figs. 6, 7 (pp. 227-229).
- Mask pyramid: §3.2, pp. 227, 230; Fig. 8, p. 231.
- Abutting images and block example: §3.3, pp. 230-232; Fig. 9.
- Summary, Fig. 10, operation count: §4, pp. 232-235. References: pp. 233, 236.

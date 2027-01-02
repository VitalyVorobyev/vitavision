---
paper_id: zhang2017-dncnn
title: "Beyond a Gaussian Denoiser: Residual Learning of Deep CNN for Image Denoising"
authors: ["K. Zhang", "W. Zuo", "Y. Chen", "D. Meng", "L. Zhang"]
year: 2017
url: https://arxiv.org/pdf/1608.03981
created: 2027-01-02
relevant_atlas_pages: [vgg, resnet, normalization, convolutional-neural-network]
---

Cache edition note: the cached PDF is arXiv:1608.03981v1, dated 13 Aug 2016, 13 pages. The registered venue is IEEE Transactions on Image Processing, 2017. The journal version of record was not read. An author copy of a later manuscript (14 pages, PDF dated 25 Jan 2017, not cached) was compared word by word: architecture, training settings and every value of Tables I to V are the same. It adds a figure with two real noisy images (visual only, no PSNR), so Figs. 8-12 below are Figs. 9-13 there, announces "training and testing codes", and renumbers the references. Page, section, table, figure and equation numbers below are those of the cached file. The paper has no appendix. Tables and equations were read from rendered pages. Bracketed numbers such as [16] are the paper's reference numbers. Items labelled "derived" are this note's own calculations.

# Setting

Recover a clean image $x$ from $y=x+v$ (§I). For Gaussian denoising $v$ is additive white Gaussian noise (AWGN) with standard deviation $\sigma$. The paper also uses the same model with $v$ = difference between a high-resolution image and the bicubic upsampling of its low-resolution version (single image super-resolution, SISR), and $v$ = difference between an image and its JPEG-compressed version (deblocking) (§I, p. 2). Input: a grey ($c=1$) or colour ($c=3$) image. Output: the predicted residual $\hat v$ of the same size; the restored image is $y-\hat v$.

The paper does not state the numeric range of grey values. Derived: the noise levels 15-55 and the printed PSNR values are on the 0-255 scale (for example 17.25 dB for the noisy colour image at $\sigma=35$ in Fig. 6 equals $20\log_{10}(255/35)$). Whether the network itself sees values in 0-255 or 0-1 is not stated.

# Core idea

A plain feed-forward CNN of $3\times3$ convolutions without pooling predicts the noise (the residual) and not the clean image; batch normalisation is placed in every middle layer. The authors argue that the clean image is removed in the hidden layers, and that residual learning and batch normalisation help each other (§III-C). Because the noise level is not an input, one network trained on a range of $\sigma$ performs blind denoising, and one network trained on AWGN, bicubic-upsampled and JPEG inputs serves all three tasks (§III-E).

# Claimed contributions

- C1: "We propose an end-to-end trainable deep CNN for Gaussian denoising"; in contrast to existing network methods that estimate the clean image directly, it adopts residual learning "to remove the latent clean image from noisy observation" (§I, item 1).
- C2: "residual learning and batch normalization can greatly benefit the CNN learning", speeding up training and boosting denoising; with a known noise level, DnCNN "outperforms state-of-the-art methods in terms of both quantitative metrics and visual quality" (§I, item 2).
- C3: a single model for blind Gaussian denoising that does better than competing methods trained for a specific level, and it is "promising" to solve blind denoising, SISR and JPEG deblocking with one model (§I, item 3).

Also claimed: "to the best of our knowledge, there is no work which directly predicts the residual image for denoising", while noting that residual prediction was already used in SISR [31] and colour demosaicking [32] before residual networks (§II-B.1); and no prior study of batch normalisation for CNN denoising (§II-B.2).

# Architecture (§III-B, Fig. 1)

Depth $D$, three kinds of layer:

| layers | operations | filters |
|---|---|---|
| 1 | Conv + ReLU | 64 of size $3\times3\times c$ |
| 2 to $D-1$ | Conv + BN + ReLU | 64 of size $3\times3\times64$ |
| $D$ | Conv | $c$ of size $3\times3\times64$ |

$c=1$ for grey and $c=3$ for colour. There is one residual unit over the whole network, in contrast to the many identity shortcuts of residual networks (§II-B.1). No pooling (§III-A).

**Border.** Zeros are padded before every convolution, so every feature map has the input size. The authors report that this "does not result in any boundary artifacts" (§III-B.2); no measurement is given. For comparison they note that MLP pads the input symmetrically and CSF and TNRD pad before every stage.

## Depth and receptive field (§III-A)

A network of depth $d$ with $3\times3$ filters has a receptive field of $(2d+1)\times(2d+1)$.

- DnCNN-S (known level): $D=17$, receptive field $35\times35$.
- DnCNN-B and DnCNN-3: $D=20$ (§III-A, §IV-A.2). Derived: receptive field $41\times41$.
- CDnCNN-B (colour, blind): depth not stated.

The choice of 35 is argued from the effective patch sizes of other methods at $\sigma=25$ (Table I): BM3D $49\times49$, WNNM $361\times361$, EPLL $36\times36$, MLP $47\times47$, CSF $61\times61$, TNRD $61\times61$. EPLL's is the smallest, and the authors set DnCNN close to it to test whether it can compete.

Parameter count: not stated. Derived, convolution weights only: 554,112 ($D=17$, $c=1$), 664,704 ($D=20$, $c=1$), 667,008 ($D=20$, $c=3$); batch-normalisation scale and shift add $128(D-2)$. Whether convolutions have bias terms is not stated.

# Residual formulation and loss (§III-B)

Models such as MLP and CSF learn $\mathcal F(y)=x$. DnCNN learns $\mathcal R(y)\approx v$, and $x=y-\mathcal R(y)$. The loss is

$$
\ell(\Theta)=\frac{1}{2N}\sum_{i=1}^{N}\big\|\mathcal R(y_i;\Theta)-(y_i-x_i)\big\|_F^2\tag{1}
$$

over $N$ noisy-clean patch pairs. The authors' reason (§III-C), following [22]: when the target mapping is close to identity the residual mapping is easier to optimise, and $y$ is much closer to $x$ than to $v$, especially at low noise.

## Connection with TNRD (§III-D)

TNRD solves, approximately, $\min_x\Psi(y-x)+\lambda\sum_{k=1}^{K}\sum_{p=1}^{N}\rho_k((f_k*x)_p)$ (2), with $\Psi(z)=\tfrac12\|z\|^2$ for Gaussian denoising and $N$ here the image size. One diffusion stage started at $y$ is

$$
x_1=y-\alpha\lambda\sum_{k=1}^{K}\big(\bar f_k*\phi_k(f_k*y)\big)-\alpha\left.\frac{\partial\Psi(z)}{\partial z}\right|_{z=0}\tag{3}
$$

with $\bar f_k$ the filter rotated by 180 degrees, $\alpha$ the step size, $\phi_k=\rho_k'$. Since the last term vanishes,

$$
v_1=y-x_1=\alpha\lambda\sum_{k=1}^{K}\big(\bar f_k*\phi_k(f_k*y)\big)\tag{4}
$$

which is a two-layer CNN. The authors call DnCNN a generalisation of one-stage TNRD: ReLU replaces the influence function, the network is deeper, and batch normalisation is added. They extend the argument to other noise: (3) yields $v_1$ whenever $\partial\Psi/\partial z|_{z=0}=0$ (5), which holds for many noise distributions, and they "assume" it also for SISR and JPEG noise. This is a motivation, not a proof for the trained network.

# Training

## Common settings (§IV-A.2)

| setting | value |
|---|---|
| initialisation | method of He et al. [27] |
| optimiser | SGD, momentum 0.9, weight decay 0.0001 |
| mini-batch | 128 |
| epochs | 50 |
| learning rate | decayed exponentially from $10^{-1}$ to $10^{-4}$ over the 50 epochs |
| framework | MatConvNet; Matlab R2015b |
| machine | Intel Core i7-5820K 3.30 GHz, Nvidia Titan X |
| training time on GPU | about 6 hours (DnCNN-S), one day (DnCNN-B, CDnCNN-B), three days (DnCNN-3) |

## Data, patches and noise levels (§IV-A.1)

| model | task | depth | training images | patches | patch | noise / degradation |
|---|---|---|---|---|---|---|
| DnCNN-S | grey, one model per level | 17 | 400 images of $180\times180$, following [16] | $128\times1600$ | $40\times40$ | $\sigma=15$, 25, 50 |
| DnCNN-B | grey, blind | 20 | 400 images of $180\times180$ | $128\times3000$ | $50\times50$ | $\sigma\in[0,55]$ |
| CDnCNN-B | colour, blind | not stated | 432 Berkeley segmentation images (those left after BSD68) | $128\times3000$ | $50\times50$ | $\sigma\in[0,55]$ |
| DnCNN-3 | AWGN, SISR, JPEG | 20 | 91 images of [36] and 200 Berkeley training images, as in [35] | $128\times8000$ | $50\times50$ | see below |

The authors found that a larger training set than the 400 images "can only bring negligible improvements" for Gaussian denoising ("little improvement" in the later manuscript).

DnCNN-3 inputs: AWGN with a level from $[0,55]$; SISR inputs made by bicubic downsampling and bicubic upsampling with factors 2, 3, 4; JPEG inputs with quality factors 5 to 99 from the MATLAB JPEG encoder. Rotation and flip augmentation of the patch pairs is used in mini-batch learning (stated in the DnCNN-3 paragraph). Parameters are initialised with DnCNN-B.

# Noise level and the three models

- The network has no noise-level input. DnCNN-S is one set of weights per $\sigma$.
- DnCNN-B is trained over $\sigma\in[0,55]$ and denoises without estimating the level, provided the level lies in the training range (§III-E).
- DnCNN-3 is one set of weights for blind AWGN, SISR at several factors and deblocking at several quality factors. Fig. 12 shows one image whose six regions carry $\sigma=15$ and 25, upscaling factors 2 and 3, and JPEG quality 10 and 30, restored in one pass; the residual is normalised to $[0,1]$ for display only. This is a single visual example.

# Ablation of residual learning and batch normalisation (§III-C, Fig. 2)

Four models, $\sigma=25$, average PSNR on the 68 Berkeley images over 50 epochs, each under SGD with momentum and under Adam [30]. **Final values read from the plots**, dB:

| residual learning | batch normalisation | SGD | Adam |
|---|---|---|---|
| yes | yes | about 29.2 | about 29.2 |
| no | yes | about 29.0 | about 29.1 |
| no | no | about 28.6 | about 29.1 |
| yes | no | about 28.5 | about 29.1 |

The authors' reading: residual learning with batch normalisation converges fastest and reaches the best result with either optimiser; without batch normalisation, residual learning with SGD does not reach TNRD (28.92 dB); without residual learning, batch normalisation has some adverse effect on convergence. Derived from the plot: under Adam the three other variants end close together. The result is for this task, level and architecture.

# Results

PSNR in dB. The peak value used is not stated (derived: 255, see Setting). Whether noisy test images are clipped or quantised is not stated. Derived: the noisy grey images of Figs. 4 and 5 are labelled 14.76 and 15.00 dB at $\sigma=50$, above the 14.15 dB of unclipped noise at peak 255, while the colour ones of Figs. 6 and 7 are labelled exactly at the unclipped values (17.25 and 15.07 dB at $\sigma=35$ and 45).

## BSD68, grey (Table II)

| $\sigma$ | BM3D | WNNM | EPLL | MLP | CSF | TNRD | DnCNN-S | DnCNN-B |
|---|---|---|---|---|---|---|---|---|
| 15 | 31.07 | 31.37 | 31.21 | - | 31.24 | 31.42 | 31.73 | 31.61 |
| 25 | 28.57 | 28.83 | 28.68 | 28.96 | 28.74 | 28.92 | 29.23 | 29.16 |
| 50 | 25.62 | 25.87 | 25.67 | 26.03 | - | 25.97 | 26.23 | 26.23 |

BSD68 is 68 natural images from the Berkeley segmentation dataset [12], not used in training. Compared implementations were downloaded from their authors' sites and run with default settings (§IV-B).

## Twelve test images (Table III)

The images of Fig. 3, not used in training. The paper does not give this set a name or the image sizes.

$\sigma=15$:

| method | C.man | House | Peppers | Starfish | Monar. | Airpl. | Parrot | Lena | Barbara | Boat | Man | Couple | Average |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BM3D | 31.91 | 34.93 | 32.69 | 31.14 | 31.85 | 31.07 | 31.37 | 34.26 | 33.10 | 32.13 | 31.92 | 32.10 | 32.372 |
| WNNM | 32.17 | 35.13 | 32.99 | 31.82 | 32.71 | 31.39 | 31.62 | 34.27 | 33.60 | 32.27 | 32.11 | 32.17 | 32.696 |
| EPLL | 31.85 | 34.17 | 32.64 | 31.13 | 32.10 | 31.19 | 31.42 | 33.92 | 31.38 | 31.93 | 32.00 | 31.93 | 32.138 |
| CSF | 31.95 | 34.39 | 32.85 | 31.55 | 32.33 | 31.33 | 31.37 | 34.06 | 31.92 | 32.01 | 32.08 | 31.98 | 32.318 |
| TNRD | 32.19 | 34.53 | 33.04 | 31.75 | 32.56 | 31.46 | 31.63 | 34.24 | 32.13 | 32.14 | 32.23 | 32.11 | 32.502 |
| DnCNN-S | 32.61 | 34.97 | 33.30 | 32.20 | 33.09 | 31.70 | 31.83 | 34.62 | 32.64 | 32.42 | 32.46 | 32.47 | 32.859 |
| DnCNN-B | 32.10 | 34.93 | 33.15 | 32.02 | 32.94 | 31.56 | 31.63 | 34.56 | 32.09 | 32.35 | 32.41 | 32.41 | 32.680 |

$\sigma=25$:

| method | C.man | House | Peppers | Starfish | Monar. | Airpl. | Parrot | Lena | Barbara | Boat | Man | Couple | Average |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BM3D | 29.45 | 32.85 | 30.16 | 28.56 | 29.25 | 28.42 | 28.93 | 32.07 | 30.71 | 29.90 | 29.61 | 29.71 | 29.969 |
| WNNM | 29.64 | 33.22 | 30.42 | 29.03 | 29.84 | 28.69 | 29.15 | 32.24 | 31.24 | 30.03 | 29.76 | 29.82 | 30.257 |
| EPLL | 29.26 | 32.17 | 30.17 | 28.51 | 29.39 | 28.61 | 28.95 | 31.73 | 28.61 | 29.74 | 29.66 | 29.53 | 29.692 |
| MLP | 29.61 | 32.56 | 30.30 | 28.82 | 29.61 | 28.82 | 29.25 | 32.25 | 29.54 | 29.97 | 29.88 | 29.73 | 30.027 |
| CSF | 29.48 | 32.39 | 30.32 | 28.80 | 29.62 | 28.72 | 28.90 | 31.79 | 29.03 | 29.76 | 29.71 | 29.53 | 29.837 |
| TNRD | 29.72 | 32.53 | 30.57 | 29.02 | 29.85 | 28.88 | 29.18 | 32.00 | 29.41 | 29.91 | 29.87 | 29.71 | 30.055 |
| DnCNN-S | 30.18 | 33.06 | 30.87 | 29.41 | 30.28 | 29.13 | 29.43 | 32.44 | 30.00 | 30.21 | 30.10 | 30.12 | 30.436 |
| DnCNN-B | 29.94 | 33.05 | 30.84 | 29.34 | 30.25 | 29.09 | 29.35 | 32.42 | 29.69 | 30.20 | 30.09 | 30.10 | 30.362 |

$\sigma=50$:

| method | C.man | House | Peppers | Starfish | Monar. | Airpl. | Parrot | Lena | Barbara | Boat | Man | Couple | Average |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BM3D | 26.13 | 29.69 | 26.68 | 25.04 | 25.82 | 25.10 | 25.90 | 29.05 | 27.22 | 26.78 | 26.81 | 26.46 | 26.722 |
| WNNM | 26.45 | 30.33 | 26.95 | 25.44 | 26.32 | 25.42 | 26.14 | 29.25 | 27.79 | 26.97 | 26.94 | 26.64 | 27.052 |
| EPLL | 26.10 | 29.12 | 26.80 | 25.12 | 25.94 | 25.31 | 25.95 | 28.68 | 24.83 | 26.74 | 26.79 | 26.30 | 26.471 |
| MLP | 26.37 | 29.64 | 26.68 | 25.43 | 26.26 | 25.56 | 26.12 | 29.32 | 25.24 | 27.03 | 27.06 | 26.67 | 26.783 |
| TNRD | 26.62 | 29.48 | 27.10 | 25.42 | 26.31 | 25.59 | 26.16 | 28.93 | 25.70 | 26.94 | 26.98 | 26.50 | 26.812 |
| DnCNN-S | 27.03 | 30.00 | 27.32 | 25.70 | 26.78 | 25.87 | 26.48 | 29.39 | 26.22 | 27.20 | 27.24 | 26.90 | 27.178 |
| DnCNN-B | 27.03 | 30.02 | 27.39 | 25.72 | 26.83 | 25.89 | 26.48 | 29.38 | 26.38 | 27.23 | 27.23 | 26.91 | 27.206 |

The authors note that DnCNN-S is not best on "House" and "Barbara", which have repetitive structure where non-local methods usually do better (§IV-C).

## Blind model over noise levels (Fig. 8, BSD68)

Average PSNR gain of DnCNN-B over BM3D (grey) and of CDnCNN-B over CBM3D (colour), $\sigma$ from 10 to 50. **Read from the plot**, dB:

| $\sigma$ | 10 | 25 | 40 | 41 | 50 |
|---|---|---|---|---|---|
| grey | 0.43 | 0.60 | 0.66 | 0.66 | 0.61 |
| colour | 0.22 | 0.52 | 0.86 | 0.58 | 0.55 |

The step of the colour curve between 40 and 41 is not discussed. No table of colour PSNR is given; colour results are Fig. 8 and two images (Figs. 6, 7).

## Authors' comparisons (§IV-C)

DnCNN-S is about 0.6 dB above BM3D on BSD68 at all three levels; MLP and TNRD about 0.35 dB. DnCNN-B, without the level, is above the competing methods that were trained or set for the specific level. The gain of about 0.6 dB at $\sigma=50$ is said to be close to the estimated bound over BM3D of 0.7 dB in [38]. Visually, the authors describe BM3D, WNNM, EPLL and MLP as tending to over-smooth and TNRD as likely to produce artefacts in smooth regions (Figs. 4, 5).

## Three tasks with one model (Table V), PSNR dB / SSIM

Gaussian denoising, BSD68 (BM3D and TNRD are given the level):

| $\sigma$ | BM3D | TNRD | DnCNN-3 |
|---|---|---|---|
| 15 | 31.08 / 0.8722 | 31.42 / 0.8826 | 31.46 / 0.8826 |
| 25 | 28.57 / 0.8017 | 28.92 / 0.8157 | 29.02 / 0.8190 |
| 50 | 25.62 / 0.6869 | 25.97 / 0.7029 | 26.10 / 0.7076 |

SISR (TNRD has one model per factor, VDSR [35] one model for the three factors):

| set | factor | TNRD | VDSR | DnCNN-3 |
|---|---|---|---|---|
| Set5 | 2 | 36.86 / 0.9556 | 37.56 / 0.9591 | 37.58 / 0.9590 |
| Set5 | 3 | 33.18 / 0.9152 | 33.67 / 0.9220 | 33.75 / 0.9222 |
| Set5 | 4 | 30.85 / 0.8732 | 31.35 / 0.8845 | 31.40 / 0.8845 |
| Set14 | 2 | 32.51 / 0.9069 | 33.02 / 0.9128 | 33.03 / 0.9128 |
| Set14 | 3 | 29.43 / 0.8232 | 29.77 / 0.8318 | 29.81 / 0.8321 |
| Set14 | 4 | 27.66 / 0.7563 | 27.99 / 0.7659 | 28.04 / 0.7672 |
| BSD100 | 2 | 31.40 / 0.8878 | 31.89 / 0.8961 | 31.90 / 0.8961 |
| BSD100 | 3 | 28.50 / 0.7881 | 28.82 / 0.7980 | 28.85 / 0.7981 |
| BSD100 | 4 | 27.00 / 0.7140 | 27.28 / 0.7256 | 27.29 / 0.7253 |
| Urban100 | 2 | 29.70 / 0.8994 | 30.76 / 0.9143 | 30.74 / 0.9139 |
| Urban100 | 3 | 26.42 / 0.8076 | 27.13 / 0.8283 | 27.15 / 0.8276 |
| Urban100 | 4 | 24.61 / 0.7291 | 25.17 / 0.7528 | 25.20 / 0.7521 |

JPEG deblocking (AR-CNN [41] has one model per quality 10, 20, 30, 40; TNRD for 10, 20, 30):

| set | quality | AR-CNN | TNRD | DnCNN-3 |
|---|---|---|---|---|
| Classic5 | 10 | 29.03 / 0.7929 | 29.28 / 0.7992 | 29.40 / 0.8026 |
| Classic5 | 20 | 31.15 / 0.8517 | 31.47 / 0.8576 | 31.63 / 0.8610 |
| Classic5 | 30 | 32.51 / 0.8806 | 32.78 / 0.8837 | 32.91 / 0.8861 |
| Classic5 | 40 | 33.34 / 0.8953 | - | 33.77 / 0.9003 |
| LIVE1 | 10 | 28.96 / 0.8076 | 29.15 / 0.8111 | 29.19 / 0.8123 |
| LIVE1 | 20 | 31.29 / 0.8733 | 31.46 / 0.8769 | 31.59 / 0.8802 |
| LIVE1 | 30 | 32.67 / 0.9043 | 32.84 / 0.9059 | 32.98 / 0.9090 |
| LIVE1 | 40 | 33.63 / 0.9198 | - | 33.96 / 0.9247 |

The authors: DnCNN-3 is above the non-blind TNRD and BM3D for denoising, far above TNRD and on par with VDSR for SISR, and about 0.3 dB above AR-CNN and 0.1 dB above TNRD for deblocking (§IV-E). Derived from the table: the gain over AR-CNN is 0.23 to 0.48 dB and over TNRD 0.04 to 0.16 dB.

## Run time (Table IV, §IV-D)

Seconds, $\sigma=25$, CPU / GPU where two values are given. CPU and GPU are the machine above, with cuDNN-v5 for DnCNN; CPU-GPU memory transfer is not counted. The GPU times of CSF and TNRD are copied from their papers, and the authors state that a fair GPU comparison is hard.

| size | BM3D | WNNM | EPLL | MLP | CSF | TNRD | DnCNN-S | DnCNN-B |
|---|---|---|---|---|---|---|---|---|
| $256\times256$ | 0.65 | 203.1 | 25.4 | 1.42 | 2.11 / - | 0.45 / 0.010 | 0.74 / 0.014 | 0.90 / 0.016 |
| $512\times512$ | 2.85 | 773.2 | 45.5 | 5.51 | 5.67 / 0.92 | 1.33 / 0.032 | 3.41 / 0.051 | 4.11 / 0.060 |
| $1024\times1024$ | 11.89 | 2536.4 | 422.1 | 19.4 | 40.8 / 1.72 | 4.61 / 0.116 | 12.1 / 0.200 | 14.1 / 0.235 |

On CPU DnCNN is slower than BM3D and TNRD and faster than MLP and CSF.

# Code

"The testing code of our DnCNN models can be downloaded at https://github.com/cszn/DnCNN" (§IV-B). The cached version announces testing code only. Repository state on 2027-01-02 (GitHub API, not from the paper): `cszn/DnCNN` exists, is not a fork and not archived, head `e93b27812d3ff523a3a79d19e5e50d233d7a8d0a` (2021-10-09); it has no licence file; it now holds MatConvNet training code, Keras and PyTorch variants, and trained models. Its README recommends the author's `cszn/KAIR` (MIT, head `fc1732f4a4514e42ce15e5b3a1e18c828af47a1e`, 2024-10-02) for training and testing.

# Assumptions

1. Degradation is additive, $y=x+v$ (§I). Soft.
2. For blind denoising, the test noise level lies inside the training range $[0,55]$ (§III-E).
3. The noise is white and Gaussian for DnCNN-S and DnCNN-B. Performance on noise from real sensors is not measured (the later manuscript shows two real images without a reference).
4. SISR and deblocking inputs resemble the training degradations (bicubic resampling, MATLAB JPEG) (§IV-A.1).

# Failure regime

- Images with regular, repetitive structure ("House", "Barbara"): lower than WNNM, and for "Barbara" also than BM3D at all three levels (Table III).
- A specific-level model is limited to its level; levels above 55 are outside the range of the blind models.
- Real-camera noise, spatially correlated noise and signal-dependent noise are not measured.

# Numerical sensitivity

- Convergence depends on batch normalisation and residual learning under SGD (Fig. 2).
- The initial learning rate of 0.1 is used with batch normalisation. Gradient clipping is not mentioned.
- Border: zero padding at every layer.
- No discretisation step or stability limit applies to the network. Error measures: PSNR in dB and SSIM (Table V only); the loss is a squared error (1).

# Applicability

- Use when: removal of synthetic AWGN with known or unknown level up to 55; one model is wanted for several noise levels; a GPU is available.
- Don't use when: the noise is unlike the training degradations (not evaluated); CPU time matters more than PSNR, where BM3D and TNRD are faster (Table IV).
- Compared against: BM3D, CBM3D, WNNM, EPLL, MLP, CSF, TNRD, VDSR, AR-CNN.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| vgg | "we modify the VGG network [19] to make it suitable for image denoising" (§III) | feeds_into, authored on `vgg` with target the new model | medium | Takes the $3\times3$ no-shortcut design; pooling is removed |
| resnet | "The proposed DnCNN model also adopts the residual learning formulation. Unlike the residual network [22] that uses many residual units ... our DnCNN employs a single residual unit" (§II-B.1) | feeds_into, authored on `resnet` | medium | One shortcut over the whole network, no residual blocks. The paper also notes that residual prediction preceded ResNet in SISR and demosaicking |
| TNRD [16] (no page) | "Our DnCNN can also be explained as the generalization of one-stage TNRD" (§III-D) | none (no page) | high | |
| BM3D, dabov2007-bm3d (planned slug `bm3d`, not on disk) | "DnCNN-S model outperforms BM3D by 0.6dB on all the three noise levels" (§IV-C) | learned_alternative_of, on the model side | medium | A comparison on BSD68 with AWGN; the paper does not claim to build on BM3D |
| WNNM, EPLL, MLP, CSF (no pages) | compared in Tables II-IV (§IV-B) | none (no page) | high | |
| normalization (concept) | Batch normalisation [21] is used in layers 2 to $D-1$ (§III-B) | none (concept usage) | high | Prerequisite or reference, not a typed relation |

# Connections

- Builds on: simonyan2014-vgg, he2016-resnet, ioffe2015-batchnorm; TNRD (Chen and Pock, [15], [16]); He initialisation [27].
- Enables: not stated in the paper.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. BM3D on BSD68 at $\sigma=15$ is 31.07 in Table II and 31.08 in Table V.
2. Table III, WNNM at $\sigma=15$: printed average 32.696; the mean of the twelve printed values is 32.688 (derived). Rounding of the entries cannot explain the difference.
3. Table IV, EPLL: 25.4, 45.5, 422.1 s for images whose pixel counts grow by 4 each time. The paper gives no reason; possibly a misprint.
4. (3), derived: a gradient step on (2) from $x=y$ gives $+\alpha\,\partial\Psi/\partial z|_{z=0}$, not minus. The term is zero, so (4) is unaffected.
5. Captions of Figs. 6 and 7 write "DSD68".
6. §IV-C says DnCNN-S fails to give the best result only on "House" and "Barbara". In Table III DnCNN-B is above DnCNN-S on several images at $\sigma=50$ (and on "House" by 0.02 dB), so the sentence holds only against the other methods.

# Not stated

Range of pixel values at the network input; PSNR peak value; clipping or quantisation of noisy images; how $\sigma$ is drawn from $[0,55]$ (distribution, per patch or per image, integer or not); the depth of CDnCNN-B; bias terms and batch-normalisation details (momentum, epsilon); per-epoch decay factor; patch stride or sampling scheme; augmentation for DnCNN-S and DnCNN-B; the mix of the three degradations in DnCNN-3; how colour or luminance is handled for SISR and deblocking, and whether borders are cropped for evaluation; SSIM settings; variance over training runs or noise realisations; memory use; parameter count; code licence.

# Atlas update plan

## NEW: dncnn
Type: model
Category: image denoising
Primary source: this paper
- Motivation: discriminative denoisers before it (CSF, TNRD, MLP) train one model per noise level (§I, §II-A).
- Architecture: the layer table, zero padding, depth 17 and 20 with receptive fields $35\times35$ and $41\times41$ (41 derived); no noise-level input.
- Training: residual target, loss (1), the three training set-ups with patches, levels, optimiser and schedule.
- Results: Tables II, III, IV with data set, level and hardware; Fig. 8 only as a plot reading.
- Implementations: the paper names https://github.com/cszn/DnCNN for testing code; see "Code" for the repository state and licence.
- Assessment: AWGN only for the denoising claims; no real-sensor noise; repetitive structure favours non-local methods.
- Relations (to confirm): learned_alternative_of `bm3d` once that page exists; incoming feeds_into from `vgg` and `resnet`.

## NEW: image-denoising
Type: concept
Category: image formation
Primary source: to be chosen over the denoising papers
- The additive model $y=x+v$ and blind versus level-specific denoising.
- DnCNN row in a decision table: residual CNN; learned; PSNR on BSD68 at $\sigma=15, 25, 50$; GPU run time 14 to 60 ms on $256^2$ to $512^2$ images (Table IV).
- Residual learning: predicting the noise and subtracting it.

# Provenance

- Problem, contributions: Abstract, §I (pp. 1-2). Related work, residual learning, batch normalisation: §II (pp. 2-3).
- Depth, receptive field, effective patch sizes: §III-A, Table I (pp. 3-4).
- Architecture, padding, loss (1): §III-B, Fig. 1 (pp. 3-4).
- Ablation: §III-C, Fig. 2 (pp. 4-5). TNRD connection, (2)-(5): §III-D (pp. 5-6). Extension to three tasks: §III-E (p. 6).
- Training data, settings, software, hardware, training time: §IV-A (pp. 6-7).
- Compared methods and code address: §IV-B (p. 7).
- Results: §IV-C, Tables II, III, Figs. 3-8 (pp. 7-10). Run time: §IV-D, Table IV (pp. 8, 10). Three tasks: §IV-E, Table V, Figs. 9-12 (pp. 8-12). Conclusion: §V (p. 11).

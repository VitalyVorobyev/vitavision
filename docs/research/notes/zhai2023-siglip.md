---
paper_id: zhai2023-siglip
title: "Sigmoid Loss for Language Image Pre-Training"
authors: ["X. Zhai", "B. Mustafa", "A. Kolesnikov", "L. Beyer"]
year: 2023
url: https://arxiv.org/pdf/2303.15343
created: 2026-12-13
relevant_atlas_pages: [clip, vit, transformer, self-supervised-learning, attention-mechanism]
---

# Setting

Contrastive pre-training of an image tower $f(\cdot)$ and a text tower $g(\cdot)$ on web image-text pairs, so that matching pairs align in a shared embedding space (§1, §3). The paper keeps the CLIP-style recipe and changes only the loss: the softmax-based InfoNCE objective is replaced by an independent per-pair sigmoid (binary-classification) loss (§3.2). Image tower: vision transformer; text tower: transformer (§3.1).

Inputs: a mini-batch $\mathcal{B}=\{(I_1,T_1),(I_2,T_2),\dots\}$ of image-text pairs. The paper's working assumption (§3) is that for all images i, the text associated with a different image j "is not related to i, and vice-versa"; the paper adds that this assumption is noisy and imperfect. Outputs: image and text embeddings used for zero-shot ImageNet transfer and retrieval (ImageNet, XM3600, COCO; §4, Table 3).

Two instantiations are studied (§1): SigLIP (both towers trained, CLIP-style) and SigLiT (sigmoid loss applied to LiT, i.e. locked image tower with precomputed embeddings, text tower trained from scratch; §4.1). A multilingual variant, mSigLIP, uses WebLI's 100 languages (§4.3).

# Core idea

The softmax contrastive loss normalizes pairwise similarities across the whole batch, twice: across images and across texts (§3.1). Its two-sided form (Provenance P1):

$$-\frac{1}{2|\mathcal{B}|}\sum_{i=1}^{|\mathcal{B}|}\left(\log\frac{e^{t\,\mathbf{x}_i\cdot\mathbf{y}_i}}{\sum_{j=1}^{|\mathcal{B}|}e^{t\,\mathbf{x}_i\cdot\mathbf{y}_j}}+\log\frac{e^{t\,\mathbf{x}_i\cdot\mathbf{y}_i}}{\sum_{j=1}^{|\mathcal{B}|}e^{t\,\mathbf{x}_j\cdot\mathbf{y}_i}}\right)$$

with $\mathbf{x}_i=f(I_i)/\|f(I_i)\|_2$, $\mathbf{y}_i=g(T_i)/\|g(T_i)\|_2$, and $t=\exp(t')$ where $t'$ is a global freely learnable parameter (§3.1).

The sigmoid loss instead treats every image-text pair in the batch as an independent binary classification, with positive labels for the matching pairs $(I_i,T_i)$ and negative labels for all other pairs (§3.2). It needs no global normalization factor (P2):

$$-\frac{1}{|\mathcal{B}|}\sum_{i=1}^{|\mathcal{B}|}\sum_{j=1}^{|\mathcal{B}|}\log\frac{1}{1+e^{z_{ij}\,(-t\,\mathbf{x}_i\cdot\mathbf{y}_j+b)}}$$

where $z_{ij}=1$ if image $i$ and text $j$ are paired and $-1$ otherwise (§3.2). A learnable bias $b$ is added next to the learnable temperature $t$; $t'$ and $b$ are initialized to $\log 10$ and $-10$ (§3.2, Table 4 discussion §4.9). The stated reason for the bias (§3.2): at initialization the heavy imbalance coming from the many negatives dominates the loss, leading to large initial optimization steps; the bias lets training start roughly close to the prior. Algorithm 1 gives the pseudocode: `logits = dot(zimg, ztxt.T) * t + b`, `labels = 2 * eye(n) - ones(n)`, `l = -sum(log_sigmoid(labels * logits)) / n` (Algorithm 1, p. 2; note it divides by the mini-batch size $n$, as does the equation by $|\mathcal{B}|$). (Note's check: as printed, the equation's term is the log-sigmoid of $z_{ij}(t\,\mathbf{x}_i\cdot\mathbf{y}_j-b)$, so $b$ enters with a minus sign, whereas Algorithm 1 uses `logits = dot(zimg, ztxt.T) * t + b`; with $b=-10$ only Algorithm 1's sign starts all pairs near the negative prior described in §3.2, so a page should follow Algorithm 1 and flag the printed sign.)

Because each pair is an independent term, the loss admits a chunked multi-device implementation (§3.3, P3):

$$-\frac{1}{|\mathcal{B}|}\sum_{d_i=1}^{D}\ \underbrace{\sum_{d_j=1}^{D}}_{\text{swap negs across devices}}\ \underbrace{\sum_{i=bd_i}^{b(d_i+1)}\ \sum_{j=bd_j}^{b(d_j+1)}\mathcal{L}_{ij}}_{\text{per-device loss}}$$

with per-device batch size $b=|\mathcal{B}|/D$. Each device computes the loss for its local positives plus $b-1$ local negatives, then permutes the text (or image) representations to a neighbouring device and accumulates the next chunk (Figure 1, §3.3). The paper states this avoids all-gathers and reduces the memory of the pairwise-similarity matrix "from $|\mathcal{B}|^2$ to $b^2$" (§3.3).

(Note's inference: the loss is a pointwise logistic loss over all $|\mathcal{B}|^2$ pairs, so no pair's term depends on any other pair's logit; this is what the paper means by each pair being an independent term and is the property that makes the chunking and the negative-ratio experiments of §4.8 possible.)

# Claimed contributions

No enumerated contribution list; the Introduction states the contributions in prose. Anchored paraphrases follow.

- C1: A sigmoid loss for language-image pre-training. "We propose a simple pairwise Sigmoid loss" for Language-Image Pre-training (SigLIP) (Abstract); also "In this paper, we propose a simpler alternative: the sig" moid loss (§1).
- C2: The loss needs no batch-wide normalization and so simplifies the distributed implementation. §1 (p. 1, right column) states the sigmoid loss "does not require any operation across the full" batch and hence simplifies the distributed implementation (sentence wraps across text-layer lines); see also the chunked implementation of §3.3.
- C3: Better than softmax at small batch sizes, converging at large ones: sigmoid performs significantly better than softmax "when the batch size is smaller than" 16 k, and "As the train batch size grows, the gap closes" (§1, p. 2; Figure 2).
- C4: Batch size saturates around 32 k for both losses, even when pushed to one million (SigLiT) (§1, §4.1, Figure 2).
- C5: Efficient training with few accelerators: SigLiT 79.7% (text) ImageNet zero-shot on four TPUv4 chips in one day, 84.5% (g/14) in two days; SigLIP B/16 71.0% on 16 chips in three days (SigLiT rows use frozen public ViT-AugReg B/8 [12-layer L text tower] and g/14 [L text tower] image towers with precomputed embeddings; the 71.0 row starts from the public unlocked ViT-AugReg-B/16 checkpoint with weight decay disabled on its weights; only the 72.1/73.4 rows are randomly initialized) (Table 1, §4.4, §4.5). The Table 1 caption, §1 and §4.4 text say 79.7% while Table 1 lists 79.8 for the same row (the abstract gives only the 84.5% figure) (internal inconsistency in the paper; not resolved by the paper).
- C6: Disentangling batch size from the loss allows studying examples vs. pairs and the negative-to-positive ratio (Abstract; §4.8).
- C7: Robustness to data noise (§4.10, Figure 7) and a multilingual study with 100+ languages (§4.3, Table 2).
- C8: Released models via big_vision: "We release our models at https://github." (Abstract) and Table 3 caption.

# Assumptions

1. Hard: every non-matching pair in the batch is a true negative (for all images i, the text associated with a different image j "is not related to i, and vice-versa"); the paper admits this is noisy and imperfect (§3).
2. Hard: the bias $b$ and temperature $t'$ are initialized to $-10$ and $\log 10$; Table 4 shows $b=0$ with $t'=\log 1$ drops ImageNet-0 to 53.7 versus 63.0 (Table 4, §4.9). Whether other settings work is not tested beyond the five rows of Table 4.
3. Soft: large-batch training needs the lowered Adam/AdaFactor $\beta_2=0.95$ for stability (§4.7, Figure 5).
4. Soft: when initializing the image tower from a pre-trained checkpoint, weight decay is disabled on the pre-trained weights (§4.5, Figure 4); the paper reports that without it fine-tuning is "barely better than the from-scratch baseline" on ImageNet 10-shot (§4.5).
5. Soft: sufficiently long schedules when using very large batch size; short schedules with large batches yield few update steps (Figure 3 caption, §4.1).

# Failure regime

- Very large batch sizes hurt both losses on ImageNet / retrieval: "a larger batch size like 307 k hurts" SigLIP (§4.2, p. 5); for mSigLIP on XM3600, going beyond 32 k batch size leads to worse results on average while ImageNet zero-shot stays flat (§4.3, p. 6; Table 2: XM avg 34.8, 34.9, 34.4, 33.6, 32.7 at 16k, 32k, 64k, 128k, 240k).
- Training instability grows with batch size (Figure 5 caption); spikes in gradient norm with $\beta_2=0.999$; $\beta_2=0.95$ stabilizes, though "Occasional gradient spikes still happen" (Figure 5 caption, §4.7).
- Short schedules with very large batch size: the 262 k batch is below the 8 k batch at the shortest duration in Figure 3 (Figure 3 caption: very large batch size results in a small number of gradient update steps).
- Rebalancing negatives by random removal deteriorates performance; keeping only the easiest negatives "Keeping the easiest examples does not" work, per the §4.8 text (Figure 6).
- Fine-tuning a pre-trained image tower with default weight decay degrades its visual representation (ImageNet 10-shot; §4.5, Figure 4).
- Per-language dependence in multilingual retrieval: Table 2 shows e.g. XM hi (Hindi) at 9.1/8.5/7.9/8.1/7.3 and zh falling from 32.5 (32 k) to 23.7 (240 k) across batch sizes (Table 2).
- Limitations of the study (note's inference): the paper only evaluates classification, retrieval and noise robustness; it reports no dense/localization or captioning results.

# Numerical sensitivity

- Initialization: $t'=\log 10$ ($t=10$) and $b=-10$ are the defaults for all experiments (§4.9). Table 4 (Base, 8 k batch, 900M examples): no bias with $t'=\log 10$: INet-0 62.0, Pet-0 81.8, C100-0 59.9; $b=-10,t'=\log10$: 63.0, 82.4, 61.0; $b=-10,t'=\log 1$: 61.0, 80.0, 60.4; $b=0,t'=\log10$: 61.7, 79.9, 59.0; $b=0,t'=\log 1$: 53.7, 73.2, 53.8 (Table 4). The paper notes the effect is particularly noticeable with a small temperature $t'$ initialization (§4.9).
- Optimizer stabilization: $\beta_2$ reduced from 0.999 to 0.95 for Adam and AdaFactor, used in all experiments (§4.7). Default optimizer is ScalingViT-Adafactor (§4 intro); SigLiT with a frozen B/8 image tower uses LION with decoupled weight decay $1\times10^{-7}$, peak LR $1\times10^{-4}$, 6.5k warm-up steps, cosine decay, 65 000 steps at batch 32 k (§4.4).
- Numerical stability of the loss: softmax needs max-subtraction, "which requires another pass over the full batch" (§1); the sigmoid loss is described as amenable to a a numerically stable implementation (§3.3). Precision settings (bf16/fp32) are not stated anywhere in the paper, including the appendix.
- Memory: with four TPU-v4 chips, a Base SigLIP fits batch 4096 versus 2048 for the corresponding CLIP model (§4.2).
- Fine-tuning from a pre-trained tower: 0.1 learning-rate multiplier on the image tower, weight decay disabled on pre-trained weights (§4.5); 100x smaller LR and no weight decay for the extra 5B examples at target resolution (§4.6).
- Multilingual vocabulary: 250 k vocabulary gives "slightly more than 1% improvement" over 32 k; a bottlenecked token embedding ($N\times K$ plus a $K\times W$ projection, $K=96$, $W=768$) costs about a half percent of ImageNet zero-shot (§4.3).

# Applicability

- Use when: training CLIP-style dual-encoder image-text models at small or moderate batch sizes (< 16 k) or with few accelerators; when batch-wide normalization/all-gather is a bottleneck; when fine-tuning from a pre-trained or locked image tower (SigLiT) (§1, §4.2, §4.4, §4.5).
- The paper also recommends the sigmoid loss at large batch sizes, "due to the simplicity, compute savings, and straightforward memory efficient implementation" (§4.1).
- Don't use when (paper-supported): pushing the batch size to extremes expecting gains; the paper finds 32 k "sufficient" (§1, §4.1, §4.3).
- Compared against: softmax CLIP (WebLI) baselines trained on the same data (§4.2, Figure 2); published CLIP, OpenCLIP, EVA-CLIP, CLIPA-v2 checkpoints (Table 3).

Table 3 selection (ImageNet-1k val / v2 / ReaL / ObjectNet; COCO R@1 I→T / T→I):

| Method | ViT, #patches | Val | v2 | ReaL | ObjectNet | I→T | T→I |
|---|---|---|---|---|---|---|---|
| CLIP | B, 196 | 68.3 | 61.9 | - | 55.3 | 52.4 | 33.1 |
| OpenCLIP | B, 196 | 70.2 | 62.3 | - | 56.0 | 59.4 | 42.3 |
| EVA-CLIP | B, 196 | 74.7 | 67.0 | - | 62.3 | 58.7 | 42.2 |
| SigLIP | B, 196 | 76.2 | 69.6 | 82.8 | 70.7 | 64.4 | 47.2 |
| SigLIP | B, 1024 | 79.2 | 73.0 | 84.9 | 74.7 | 67.6 | 50.4 |
| SigLIP | L, 256 | 80.5 | 74.2 | 85.9 | 77.9 | 69.5 | 51.1 |
| SigLIP | L, 576 | 82.1 | 75.9 | 87.0 | 81.0 | 70.6 | 52.7 |
| SigLIP | SO (400M), 729 | 83.2 | 77.2 | 87.5 | 82.9 | 70.2 | 52.0 |

(Table 3, p. 8.) The paper's text introduces the shape-optimized "So-400m" model of [1] (Alabdulmohsin et al.) as vision encoder (§4.6) and trains for 40 billion examples at batch 32 k (§4.6). Table 3's caption says SigLIP outperforms all prior public models "by a significant margin".

Batch-size results (Figure 2, read from plots): SigLIP peak at batch 32 k, softmax peak at 98 k without exceeding the sigmoid peak (§4.2). Best SigLiT with a B-sized text model: 84.7% ImageNet zero-shot, versus LiT's reported 85.2% with a 10 times larger g-sized text model (§4.1). Table 1 compute: SigLIP B/16, 32 k, 32 TPUv4 chips: 72.1 (2 days) and 73.4 (5 days) (Table 1); the text states FLIP and CLIP "which require approximately 5 and 10 days" respectively on 256 TPUv3 cores (§1) and compares with "approx. 2500 TPUv3-days for 72.6%" (§4.5).

mSigLIP: best XM3600 text-to-image retrieval 34.9% with a Base model versus 28.5% previously reported with a four billion ViT-e LiT model (§4.3); scaled mSigLIP ViT-B reaches 42.6% image-retrieval recall@1 and 54.1% text-retrieval recall@1 (§4.6).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| clip | "Seminal works CLIP [36] and ALIGN [23] es-" (§1, continues "tablished the viability of this approach at a large scale"); "the vast majority of works rely" on the softmax-based InfoNCE loss (§2); the sigmoid loss is evaluated against "CLIP (WebLI)" softmax baselines (§4.2) | alternative_formulation_of (symmetric; author on the siglip page) | high | SigLIP keeps the CLIP dual-tower recipe and swaps only the loss; the paper calls the sigmoid loss "a simpler alternative" (§1) and softmax catches up at large batch (Fig. 2, App. Table 5), so not generalized_by (Rule A); Rule C alternative_formulation_of. |
| vit | "adopt the vision transformer architecture" for images (§3.1) | feeds_into (vit -> SigLIP page; authored on vit) | high | Image tower of every SigLIP model (§3.1; App. F model card): a named internal component, as in the existing vit -> clip edge. |
| transformer | "and the transformer architecture [47] for texts" (§3.1) | none (component) | low | Text tower is a transformer; no positioning. |
| LiT (paper not registered in docs/papers/index.yaml as an id found by this note) | "the former requires a pre-trained and locked backbone" (§2, Efficient language-image pre-training); LiT is the source of the SigLiT setup (§1, §4.1: "SigLiT") | none (not registered / no page) | n/a | Named in prose only. SigLiT = the sigmoid loss applied to LiT. |
| FLIP (no id) | "the latter sacrifices quality by randomly dropping visual to" (§2; "tokens" continues on the next line) | none (no page) | n/a | Promotional framing of efficiency baselines. |
| li2022-blip | "BLIP [28] further proposes CapFilt which uses the" generative decoder to create better captions (§2, Generative language-image pre-training) | none (Rule B: generative/discriminative hybrid vs contrastive loss) | low | Cited only as background; sibling wave-7 note. |
| ALIGN, CoCa, GIT, SimVLM (no ids) | "while CoCa [56] adds such a decoder to the dis-" (§2) | none | n/a | Background. |
| Hadsell et al. (no id) | "One prior" work proposes a similar sigmoid loss for unsupervised dimensionality reduction (§2) | none | n/a | Prior art of the loss form, not in image-text learning. |
| tschannen2025-siglip2 | none in this paper (SigLIP 2 is later) | none | n/a | Reverse direction is for the sibling note to state. |

# Connections

- Builds on: [radford2021-clip, dosovitskiy2020-vit]   # CLIP recipe and ViT image tower; LiT (Zhai 2022) and ALIGN are cited but not registered ids
- Enables: [tschannen2025-siglip2]   # (note's inference: the sibling paper's title indicates it is the successor; this paper does not say so)
- Refutes / supersedes: []   # the paper claims the sigmoid loss outperforms softmax at small batch (§1, §4.2), but not a supersession of CLIP

# Atlas update plan

Role: supplementary update (no page lists this paper as `sources.primary`; the paper is a loss-function change to the recipe of an existing page).

## UPDATE: clip
Section: Assessment / Remarks (comparison to later contrastive recipes)
- Add one bullet: the softmax loss normalizes similarities twice, across images and across texts (§3.1, P1); the sigmoid alternative treats each pair as independent binary classification with a learned temperature $t=\exp(t')$ and bias $b$ ($t'=\log 10$, $b=-10$), no global normalization (§3.2, P2).
- State the measured claim as the paper states it: sigmoid beats softmax below 16 k batch and the gap closes above that; SigLIP peaks at 32 k, softmax at 98 k, without exceeding sigmoid's peak (§4.2, Figure 2).
- Table 3 numbers for CLIP B/16 (ImageNet val 68.3, COCO I→T 52.4) versus SigLIP B/16 (76.2, 64.4) are comparisons of public checkpoints trained on different data, not controlled loss ablations; the controlled comparison is "CLIP (WebLI)" in §4.2 / Figure 2.
- Relations: none authored on clip; the symmetric alternative_formulation_of edge is authored on the siglip page and mirrored.

## UPDATE: vit
Section: Where it appears
- One bullet: SigLIP's image tower is a ViT (§3.1); its So-400m shape-optimized ViT (Table 3) is cited from [1].

## UPDATE: self-supervised-learning
Section: contrastive objectives
- Optional bullet that image-text contrastive pre-training can use pairwise sigmoid rather than InfoNCE (§3.2); only if the survey scope covers image-text methods (?).

## NEW: siglip
Type: model
Category: representation-learning (vision-language contrastive pre-training)
Primary source: this paper (zhai2023-siglip); `tschannen2025-siglip2` as reference once its note is verified.
- Criterion check (deep-model-page): a distinct released model family (SigLIP / SigLiT / mSigLIP checkpoints in big_vision, §Abstract) with a distinct training objective and public weights; not already described on an existing page. Page criterion appears met; the user should confirm.
- Motivation: softmax loss needs two batch-wide normalizations and a $|\mathcal{B}|\times|\mathcal{B}|$ similarity matrix (§1, §3.3).
- Architecture / objective: P1, P2, P3 equations; Algorithm 1; chunked implementation; bias/temperature init (§3).
- Assessment: Figure 2 batch-size curves, Table 1 compute, Table 3 comparison, Table 4 bias ablation, Figure 5 $\beta_2$, Figure 6 negative ratio, Figure 7 noise robustness.
- Limitations as listed under Failure regime.
- Do not state the repository/commit/license here; implementations frontmatter must be verified at drafting time (paper links https://github.com/google-research/big_vision per Abstract).
- Relations (proposals only, unconfirmed): `{ type: alternative_formulation_of, target: clip, confidence: high }` authored here (symmetric; the build mirrors it onto clip); `vit -> siglip` feeds_into at high confidence, authored on the vit page (ViT is the named image-tower component of every SigLIP model, §3.1, App. F; same pattern as vit -> clip).

# Provenance

- P1: §3.1, softmax loss equation, p. 3 (left column) with definitions of $\mathbf{x}_i,\mathbf{y}_i$ and $t=\exp(t')$.
- P2: §3.2, sigmoid loss equation with $\mathcal{L}_{ij}$ and $z_{ij}$, p. 3; initialization of $t'$ and $b$ in §3.2 (right column, p. 3) and §4.9 (p. 9).
- P3: §3.3, chunked reformulation equation, p. 3 right column; discussion on p. 4 ("sum A", "sum B", "sum C"; memory from $|\mathcal{B}|^2$ to $b^2$).
- Algorithm 1: p. 2 (pseudocode).
- Figure 1: p. 3 (chunked implementation, 3 devices, global batch 12). Figure 2: p. 4. Figure 3 and Table 2: p. 5. Figure 4 and Figure 5: p. 6. Figure 6: p. 7. Table 3: p. 8. Figure 7 and Table 4: p. 9.
- Table 1: p. 1 (right column), rows SigLiT B/8 (L*, 32 k, 4 chips, 1 day, 79.8), SigLiT g/14 (L, 20 k, 4, 2 days, 84.5), SigLIP B/16 (B, 16 k, 16, 3 days, 71.0), SigLIP B/16 (B, 32 k, 32, 2 days, 72.1), SigLIP B/16 (B, 32 k, 32, 5 days, 73.4). The Table 1 caption, §1 and §4.4 say 79.7 for the first row; the abstract does not give this figure.
- Quotes grep-verified as single text-layer lines: "We propose a simple pairwise Sigmoid loss"; "In this paper, we propose a simpler alternative: the sig"; "when the batch size is smaller than"; "As the train batch size grows, the gap closes"; "does not require any operation across the full"; "Seminal works CLIP [36] and ALIGN [23] es-"; "the vast majority of works rely"; "the former requires a pre-trained and locked backbone"; "the latter sacrifices quality by randomly dropping visual to"; "One prior"; "adopt the vision transformer architecture"; "is not related to i, and vice-versa"; "BLIP [28] further proposes CapFilt which uses the"; "Keeping the easiest examples does not"; "Occasional gradient spikes still happen"; "barely better than the from-scratch baseline"; "a larger batch size like 307 k hurts"; "slightly more than 1% improvement".
- Cache note: `docs/papers/.cache/zhai2023-siglip.html` is an ar5iv "No content available" stub (title "No content available"); this note was written from the PDF (page images for equations and tables) and the two-column `.txt`, whose column interleaving garbles equations and breaks many sentences across lines.

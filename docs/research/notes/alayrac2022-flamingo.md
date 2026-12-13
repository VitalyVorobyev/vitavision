---
paper_id: alayrac2022-flamingo
title: "Flamingo: A Visual Language Model for Few-Shot Learning"
authors: ["J. Alayrac", "J. Donahue", "P. Luc", "A. Miech", "I. Barr", "Y. Hasson", "K. Lenc", "A. Mensch", "K. Millican", "M. Reynolds", "R. Ring", "E. Rutherford", "S. Cabi", "T. Han", "Z. Gong", "S. Samangooei", "M. Monteiro", "J. Menick", "S. Borgeaud", "A. Brock", "A. Nematzadeh", "S. Sharifzadeh", "M. Bińkowski", "R. Barreira", "O. Vinyals", "A. Zisserman", "K. Simonyan"]
year: 2022
url: https://arxiv.org/pdf/2204.14198
created: 2026-12-13
relevant_atlas_pages: [clip, transformer, attention-mechanism, self-supervised-learning, detr]
---

# Setting

Problem class: adapt a single pretrained vision-language model to many image and video
understanding tasks (captioning, visual question answering, visual dialogue, classification) from a
handful of annotated examples, with no gradient update, by prompting (abstract; §1; §2.5).

- Input: a sequence of text tokens interleaved with images and/or videos (§1, §2). Images are
  resized to 320 x 320 preserving aspect ratio, padding with the mean value (App. B.1.2). Video
  frames are sampled at 1 FPS and encoded independently (§2.1). Training uses 8 frames per clip;
  inference uses 30 frames at 3 FPS by linearly interpolating the learned temporal embeddings
  (App. B.1.2).
- Output: free-form text, generated autoregressively (§1, Eq. 1). Open-ended tasks decode with beam
  search, beam size 3; close-ended tasks rank candidate answers by model log-likelihood
  (§2.5; App. A.2).
- Preconditions: a pretrained text-only language model (Chinchilla, 1.4B / 7B / 70B) and a
  pretrained contrastive vision encoder, both kept frozen (§2.1, §2.2). Training data are web
  scraped (§2.4).

# Core idea

Flamingo bridges a frozen vision encoder and a frozen language model with two new trainable
components (Fig. 3; §2):

1. The vision encoder is a Normalizer-Free ResNet (NFNet-F6) pretrained contrastively on image-text
   pairs with the two-term loss of CLIP, and then frozen (§2.1; App. B.1.3). Its final-stage 2D
   feature grid is flattened to a 1D sequence; for video, learned temporal embeddings are added
   per frame first (§2.1; App. A.1.1).
2. A **Perceiver Resampler** maps a variable number of visual features to a fixed 64 visual tokens
   using a small Transformer with learned latent queries that cross-attend to the features
   (§2.1; Fig. 5; App. A.1.1). Keys and values are the concatenation of the visual features with
   the latents themselves (Fig. 5 pseudo-code; App. A.1.1).
3. **GATED XATTN-DENSE** blocks are inserted between the frozen LM blocks. Each block is
   a gated cross-attention (queries from the text stream, keys and values from the visual tokens)
   followed by a gated feed-forward layer; the gate is `tanh(alpha)` with `alpha` a learned scalar per
   layer initialised to 0, so the model equals the original LM at initialisation (§2.2; Fig. 4
   pseudo-code):
   `y = y + tanh(alpha_xattn) * attention(q=y, kv=x)`, then `y = y + tanh(alpha_dense) * ffw(y)`,
   then the frozen self-attention and frozen FFW. The paper credits the tanh-gating mechanism to [41] (LSTM) and the zero initialisation to [4] (ReZero).
4. **Image-causal masking**: at each text token, cross-attention is masked so that the token only
   sees the visual tokens of the single image that most recently preceded it. Dependence on earlier
   images persists only through the LM's self-attention (§2.3; App. A.1.3; Fig. 7).

The model factorises the text likelihood given interleaved visual inputs as (Eq. 1, §2):

`p(y | x) = prod_{l=1..L} p(y_l | y_{<l}, x_{<=l})`

where `x_{<=l}` is the set of images/videos preceding token `y_l`. In App. A.1.3 this is made
precise with `phi : [1, L] -> [0, N]`, which assigns to each text position the index of the last
image/video before it (0 if none), and `x_{<=l} = {x_i | i <= phi(l)}`.

Training minimises a weighted sum of per-dataset expected negative log-likelihoods (Eq. 2, §2.4):

`sum_{m=1..M} lambda_m * E_{(x,y) ~ D_m} [ - sum_{l=1..L} log p(y_l | y_{<l}, x_{<=l}) ]`

with gradients accumulated over all datasets in one update (the paper reports this beats
round-robin, §2.4; Table 3 row (ii)).

Few-shot use: a prompt is built by interleaving `(image, text)` or `(video, text)` support pairs
followed by the query visual input (§2.5; Fig. 8; App. A.2). The prompt templates are
"Output: {output}" for non-QA tasks and "Question: {question} Answer: {answer}" for QA and
dialogue tasks (App. B.1.5; Fig. 8). Exceptions: HatefulMemes (prompt includes the provided OCR meme text, the only such case) and RareAct ("Caption: a person {verb + object}"); TextVQA uses no provided OCR (App. B.1.5). Zero-shot is obtained by prompting with two text-only
examples with their images removed (App. A.2).

# Claimed contributions

The paper's list is §1, "Contributions" (three items, quoted/paraphrased):

- C1: "(i) We introduce the Flamingo" family of VLMs that "can perform various multimodal tasks
  (such as captioning, visual dialogue," or VQA) from a few input/output examples; architectural
  innovations let them accept arbitrarily interleaved visual data and text and generate text
  open-endedly (§1, Contributions (i)).
- C2: A quantitative few-shot evaluation, with a large set of held-out benchmarks "not been used for
  validation of any design decisions or hyperparameters", for unbiased estimates (§1,
  Contributions (ii); §3: 5 DEV benchmarks, 11 held out).
- C3: A new few-shot state of the art on 16 multimodal tasks; on 6 of these Flamingo outperforms
  the fine-tuned state of the art "despite using only 32 task-specific examples, around 1000 times
  less task-specific training data" (§1, Contributions (iii)). With more annotation budget,
  fine-tuning sets a new state of the art on five additional benchmarks: VQAv2, VATEX, VizWiz,
  MSRVTTQA, HatefulMemes (§1; §3.2; Table 2).
- Architectural claims in the abstract: (i) bridge pretrained vision-only and language-only models,
  (ii) handle arbitrarily interleaved visual and textual sequences, (iii) ingest images or videos
  (abstract).
- Training-recipe claim: the data mixture (interleaved web pages M3W + paired image-text +
  paired video-text), all web-derived and "without using any" ML-annotated data, is "crucial for
  their final performance" (§1; §2.4; Table 3 row (i)).

# Assumptions

1. (hard) A strong frozen LM is available; ablations show a smaller, less filtered LM pretraining
   corpus (C4 vs MassiveText) costs -7.9% overall score (App. B.3.1, Table 10 row (iv)).
2. (hard) Training data contain interleaved images and text; removing M3W drops the overall score
   from 70.7 to 53.4 (Table 3 row (i)).
3. (hard, by design) The visual stream is represented by a fixed small number of tokens (64) per
   image/video, from the Perceiver Resampler (§2.1).
4. (hard) The LM is causal, so the conditioning inputs are modelled causally; the paper notes this
   is "strictly less expressive than bidirectional modeling" (App. D.1, "Legacies of language
   models").
5. (soft) Image-text association in M3W is unknown; a simplifying assumption is used: the relevant
   image is either the last one before the text token or the one immediately after, chosen per
   webpage with probability `p_next = 1/2` (App. A.3.2; ablation Table 10 row (iii)).
6. (soft) Support-example order matters; random order is the default, RICES orders by increasing
   similarity so the most similar is nearest the query (App. A.2).
8. (soft) Deduplication: LTIP/ALIGN were deduplicated against ImageNet, COCO, OK-VQA, VQAv2, Flickr30k, VisDial; VizWiz, HatefulMemes and TextVQA were not; M3W was not (1314 near-duplicate candidates, 125 exact, among 185M images); VTP was not (App. A.3.4).
7. (soft) Evaluation hyperparameters (prompts, beam size 3) are shared across all benchmarks; no
   per-benchmark cross-validation except a few listed exceptions (App. B.1.5).

# Failure regime

Stated by the paper (App. D.1 and §5 unless noted):

- Classification: Flamingo "lags behind that of state-of-the-art" contrastive models; the paper's
  conjecture is that contrastive training directly optimises text-image retrieval, which the
  language-modelling objective does not (§5 Limitations; App. D.1). On ImageNet, Flamingo-80B with
  RICES + ensembling reaches 77.3 top-1 versus 77.9 for the paper's own contrastive NFNet-F6 and
  85.7 for the zero-shot SotA (Table 7).
- Inherited LM weaknesses: hallucination and ungrounded guesses; poor generalisation to
  sequences longer than the training ones (2048 tokens for the LMs); poor sample efficiency (§5;
  App. D.1). VisDial results are capped at 16 shots because 32 shots would give 4096 to 8192
  tokens (App. D.1).
- In-context learning is sensitive to demonstrations, and inference compute plus absolute
  performance "scale poorly with the number of shots" beyond the low-data regime (§5).
- Training instability: without the 0-initialised tanh gating training was unstable (§3.3); a
  larger Resampler scaled together with the frozen LM gave unstable training (App. B.3.1).
- Attending to all previous images (instead of the last one) scores 7.2% worse in the overall
  score and did not generalise across differing image counts at train/test time (App. B.3.1;
  Table 10 row (ii)).
- Fine-tuning results likely trail SotA on some tasks due in part to optimising only log-likelihood (no CIDEr
  optimisation, no dense-annotation VisDial tuning) (App. B.2.2).

# Numerical sensitivity

- Precision: trained parameters and optimizer accumulators in float32; activations and gradients
  in bfloat16; frozen parameters stored and applied in bfloat16 (App. B.1.2).
- Gating initialisation: `alpha = 0` so `tanh(alpha) = 0`; the paper plots `|tanh|` gating values
  growing from 0 during training in all 24 layers of Flamingo-3B and growing with depth, but says
  strong conclusions cannot be drawn since pre-gating activation scale may also vary (App. A.1.2,
  Fig. 6).
- The weights `lambda_m` "is key to performance" (§2.4); values 1.0 / 0.2 / 0.2 / 0.03 were set
  empirically at small scale and kept fixed (App. B.1.2).
- Resolution: training at 320 x 320 versus 288 x 288 for contrastive pretraining; fine-tuning at
  480 x 480 with the vision backbone unfrozen and the LM layers still frozen (App. B.1.2; App. B.2.2).
- Video frame-rate/length mismatch between training (8 frames, 1 FPS) and inference (30 frames,
  3 FPS) handled by linear interpolation of temporal embeddings (App. B.1.2).
- The Resampler uses only temporal embeddings and no explicit spatial grid position encoding; the
  paper reports no improvement from the latter and notes that CNNs such as NFNet implicitly
  include spatial information channel-wise (App. A.1.1).

# Applicability

- Use when: a few image/video-text examples define a new open-ended task (captioning, VQA,
  dialogue) and no fine-tuning is wanted (§1, §3.1); inputs may contain several interleaved images
  (§2.3).
- Don't use when: the task is plain closed-set image classification where a contrastive model is
  stronger (§5; Table 7); long prompts with many long-answer shots are needed (App. D.1); non-English inputs: training data are English only (App. A.3.1; model card, App. E).
- Compared against (Table 1): zero/few-shot SotA and fine-tuned SotA on 16 benchmarks; contrastive
  dual encoders for the vision encoder itself (CLIP, ALIGN, Florence) in Table 9.

## Architecture constants

| Quantity | Value | Provenance |
|---|---|---|
| Vision encoder | NFNet-F6, frozen, 435M params | §2.1; Table 5 |
| Contrastive pretraining resolution | 288 x 288 | App. B.1.3 |
| Flamingo training resolution | 320 x 320 | App. B.1.2 |
| Fine-tuning resolution | 480 x 480 | App. B.2.2 |
| Perceiver Resampler output tokens | 64 | §2.1 |
| Resampler layers / width / heads / act. | 6 / 1536 / 16 / Squared ReLU | Table 4 |
| Resampler head dim (D/H) | 96 | App. A.1.4 |
| Resampler params | ~200M (194M in Table 5) | App. B.1.1; Table 5 |
| Flamingo-3B: gated xattn layers / D / H | 24 / 2048 / 16 (every LM block) | Table 4; App. B.1.1 |
| Flamingo-9B: gated xattn layers / D / H | 10 / 4096 / 32 (every 4th) | Table 4; Table 5 |
| Flamingo-80B: gated xattn layers / D / H | 12 / 8192 / 64 (every 7th) | Table 4; Table 5 |
| Frozen LM layers: 3B / 9B / 80B | 24 / 40 / 80 (D = 2048 / 4096 / 8192, GeLU) | Table 4 |
| Gated xattn and frozen LM head dim (D/H) | 128 | App. A.1.4 |
| FFW hidden size | 4D | Table 4 caption |
| Frozen LM size: 3B / 9B / 80B | 1.4B / 7.1B / 70B | Table 5 |
| Trainable gated xattn-dense: 3B / 9B / 80B | 1.2B / 1.6B / 10B (Table 5) | Table 5 |
| Total params | 3.2B / 9.3B / 80B | Table 5 |
| Model sharding needed | no / no / yes (16-way Megatron) | Table 5; App. B.1.2 |
| Trainable-layer activation | Squared ReLU (frozen LM uses GeLU) | App. A.1.4 |

Paper inconsistency to carry into page drafting: the text of App. B.1.1 says the added layers
account for 1.4B (3B) and 1.8B (9B) learned parameters, while Table 5 lists 1.2B and 1.6B. The
80B figure (10B) agrees. Use Table 5 and flag it, or avoid the figure. Table 5 is internally consistent (1.4B + 435M + 1.2B + 194M ≈ 3.2B; 7.1B + 435M + 1.6B + 194M ≈ 9.3B), so the B.1.1 prose is the slip.

## Training constants

| Quantity | Value | Provenance |
|---|---|---|
| Optimizer | AdamW, global-norm clip 1 | App. B.1.2 |
| Weight decay | 0 for Resampler; 0.1 for other trainable params | App. B.1.2 |
| LR schedule | linear warmup 0 -> 1e-4 over 5000 steps, then constant | App. B.1.2 |
| Steps | 500k (default) | App. B.1.2 |
| Dataset weights lambda (M3W / ALIGN / LTIP / VTP) | 1.0 / 0.2 / 0.2 / 0.03 | App. B.1.2 |
| M3W sequence length L and images N | 256 tokens, up to 5 images | §2.4 |
| M3W size | ~43M webpages; 185M images | §2.4; App. A.3.4 |
| ALIGN | 1.8B image-alt-text pairs | §2.4 |
| LTIP | 312M image-text pairs; mean 20.5 tokens per caption | §2.4; App. A.3.3 |
| ALIGN mean caption length | 12.4 tokens | App. A.3.3 |
| VTP | 27M videos, ~22 s average | §2.4; App. A.3.3 |
| Space-prepending augmentation | prob. 0.5 on paired texts | App. B.1.2 |
| `p_next` | 1/2 | App. A.3.2; Table 10 |
| M3W image filter | drop width or height < 64 px, aspect ratio > 3 | App. A.3.1 |
| Hardware | 80B: 1536 TPUv4 chips, 15 days, 16-way sharding | App. B.1.2 |
| Fine-tuning LR range | 3e-8 to 1e-5; batch 8 or 16 | App. B.2.2 |
| Beam size | 3 (benchmarks); greedy for qualitative | App. A.2; App. C |
| RICES ensembling | average log-likelihood over 6 permutations | App. A.2 |
| Batch size (final models) | not stated (B.1.2 defers to later sections, which give only ablation batches 256 / 512 / 512 / 64) | App. B.1.2; App. B.3.1 |
| Max in-context shots | 32 at test; N = 5 at training | §2.3; App. B.3.1 |

## Contrastive encoder (App. B.1.3)

Embeddings `V_i` (vision) and `L_i` (language) are L2 normalised; with trainable inverse
temperature `beta` and batch size `N`:

- Eq. 3: `L_{txt2im} = -(1/N) sum_i log( exp(L_i^T V_i beta) / sum_j exp(L_i^T V_j beta) )`
- Eq. 4: `L_{im2txt} = -(1/N) sum_i log( exp(V_i^T L_i beta) / sum_j exp(V_i^T L_j beta) )`

The sum of the two is minimised. Settings: BERT language encoder; mean pooling before projection
to a shared embedding space of size 1376; batch size 16,384; 1.2M update steps, each of two
gradient-calculation steps, on 512 TPUv4 chips; LR decayed linearly from 1e-3 to 0; Adam; label
smoothing 0.1; adaptive gradient clipping 1e-2 on NFNet and global-norm clip 10 on BERT; trained on
ALIGN + LTIP (App. B.1.3). Dataset combination by gradient accumulation beats merged batches and
round-robin in a small-model study (Table 11). Zero-shot retrieval of this encoder (Table 9): the paper
states that it outperforms CLIP, ALIGN and Florence; by the table, Florence still has the higher
Flickr30K image-to-text R@1 and R@5 (90.9 vs 89.3; 99.1 vs 98.8) (note's inference from Table 9). Its ImageNet zero-shot
top-1 is 77.9 (Table 7).

## Results

Table 1 (columns: OKVQA, VQAv2, COCO, MSVDQA, VATEX, VizWiz, Flickr30K, MSRVTTQA, iVQA, YouCook2,
STAR, VisDial, TextVQA, NextQA, HatefulMemes, RareAct), Flamingo-80B:

| Shots | OKVQA | VQAv2 | COCO | MSVDQA | VATEX | VizWiz | Flickr30K | MSRVTTQA | iVQA | YouCook2 | STAR | VisDial | TextVQA | NextQA | HatefulMemes | RareAct |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | 50.6 | 56.3 | 84.3 | 35.6 | 46.7 | 31.6 | 67.2 | 17.4 | 40.7 | 60.1 | 39.7 | 52.0 | 35.0 | 26.7 | 46.4 | 60.8 |
| 4 | 57.4 | 63.1 | 103.2 | 41.7 | 56.0 | 39.6 | 75.1 | 23.9 | 44.1 | 74.5 | 42.4 | 55.6 | 36.5 | 30.8 | 68.6 | - |
| 32 | 57.8 | 67.6 | 113.8 | 52.3 | 65.1 | 49.8 | 75.4 | 31.0 | 45.3 | 86.8 | 42.2 | 55.6 | 37.9 | 33.5 | 70.0 | - |
| Pretrained FT SotA | 54.4 | 80.2 | 143.3 | 47.9 | 76.3 | 57.2 | 67.4 | 46.8 | 35.4 | 138.7 | 36.7 | 75.2 | 54.7 | 25.2 | 79.1 | - |

(Table 1, p. 7. FT-SotA training-set sizes are listed in the table; e.g. 444K for VQAv2, 500K
for COCO.) VisDial values in the 32-shot row are 16-shot results (capped because of sequence length, App. D.1). Smaller models at 32 shots, Table 1: Flamingo-3B COCO 99.0, VQAv2 57.1, OKVQA 45.9;
Flamingo-9B COCO 106.3, VQAv2 60.4, OKVQA 51.0.

Count caveat: Fig. 2 and §1 say Flamingo beats the fine-tuned SotA on 6 of 16 tasks with 32
shots; the Table 1 caption says "seven tasks". By the Table 1 numbers above, the 32-shot rows
exceed the FT-SotA row on OKVQA, MSVDQA, Flickr30K, iVQA, STAR and NextQA (6 tasks) (note's
inference from the table). Fig. 2 also reports 9 tasks with published few-shot results. The table underlines seven best-overall entries, the seventh being RareAct 60.8 (zero-shot only, no fine-tuned SotA), which likely explains "seven"; §3.1, the Table 2 caption (nine remaining tasks) and the model card all give six. Pages should say six.

Fine-tuned Flamingo-80B (Table 2 / Table 8): VQAv2 test-dev 82.0 vs prior SotA 81.3 (Table 2, an ensemble) and restricted SotA 80.2 (Table 8 only); VATEX
84.2; VizWiz 65.7; MSRVTTQA 47.4; HatefulMemes 86.6. Another small inconsistency: App. B.2.2 prose
quotes the 32-shot VQAv2 result as 67.3%, while Tables 1, 2 and 8 give 67.6. Tables 2 and 8 also give 32-shot VisDial 56.8 and TextVQA 36.0 (valid), while Table 1 gives 55.6 and 37.9. Paper slips: keep here, keep off pages (cite Table 1 values or omit).

Ablations (Flamingo-3B, DEV validation subsets, 4 shots, Table 3; shorter schedule of 1M gradient steps = 250k updates with batches 256 M3W / 512 ALIGN / 512 LTIP / 64 VTP (App. B.3.1); Overall score = mean over the 5 DEV benchmarks of score divided by its Table 1 SotA (§3.3); overall score of baseline 70.7, baseline 3.2B params,
step time 1.74 s):

| Change | Overall score | Provenance |
|---|---|---|
| w/o video-text pairs | 67.3 | Table 3 (i) |
| w/o image-text pairs | 60.9 | Table 3 (i) |
| image-text pairs -> LAION | 66.4 | Table 3 (i) |
| w/o M3W | 53.4 | Table 3 (i) |
| round-robin instead of accumulation | 62.9 | Table 3 (ii) |
| no tanh gating | 66.5 | Table 3 (iii) |
| vanilla cross-attention (2.4B) | 66.9 | Table 3 (iv) |
| grafting | 63.1 | Table 3 (iv) |
| single gated block in the middle (2.0B) | 59.8 | Table 3 (v) |
| every 4th / every 2nd block | 68.8 / 68.2 | Table 3 (v) |
| MLP resampler / vanilla Transformer | 66.6 / 66.7 | Table 3 (vi) |
| CLIP ViT-L/14 vision encoder | 64.9 | Table 3 (vii) |
| NFNet-F0 vision encoder | 62.7 | Table 3 (vii) |
| LM trained from scratch / pretrained-and-finetuned | 57.8 / 62.7 | Table 3 (viii) |

Table 10 (appendix): all-previous-images cross-attention 63.5; `p_next` 0.0 / 1.0 give 69.6 / 70.4
versus 70.7 at 0.5; LM pretrained on C4 62.8; unfrozen vision encoder, random init / pretrained
61.4 / 68.1 (row (v)); co-training with MassiveText, random init / pretrained 55.9 / 68.6
(row (vi)). The paper's prose gives -9.3% and -2.6% for row (v) (App. B.3.1).

ImageNet / Kinetics700 few-shot classification (Table 7): Flamingo-80B with RICES, 16-prompt, 5
shots/class gives 76.0 / 63.5; RICES + ensembling 77.3 / 64.2; random selection 66.4 / 51.2.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| clip (radford2021-clip) | "They crucially lack the ability to generate language," (§1, on contrastive models [50, 85]); "contrastive models as it can generate text, although we build and rely upon them for our vision encoder." (§4) | feeds_into (clip -> flamingo) | medium | Flamingo trains its own NFNet-F6 with the CLIP two-term loss (§2.1, "using the two-term contrastive loss from Radford") and uses only the vision tower; its main models do not use CLIP weights (CLIP ViT-L/14 appears only in ablations). Edge captures loss-recipe lineage, not the CLIP model as a component; caution recommended. Chronology 2021 <= 2022 OK. |
| detr (carion2020-detr) | "to Perceiver [48] and DETR [13], we learn a predefined number of latent input queries which are fed" (§2.1) | none | low | Learned-latent-query similarity only; the paper does not say Flamingo builds on DETR (and "Unlike in DETR and Perceiver, the keys and values computed from" the learnt latents are concatenated in App. A.1.1). Not a build-on. |
| Perceiver (Jaegle et al., not a registered paper id) | "similar in spirit to the Perceiver models proposed by Jaegle et al. [48]." (App. A.1.1) | none (no page) | - | Name the paper in prose; no registered id. |
| Chinchilla (Hoffmann et al., not registered) | "we build on the 70B Chinchilla language model [42] as the" base LM (§4) | none (no page) | - | Frozen LM; no registered id. |
| CM3 (Aghajanyan et al., not registered) | "CM3 [1] proposes to generate HTML markup from pages, while we simplify the text prediction" (§4) | none | - | Concurrent work, different target. |
| frozen-LM VLMs [26, 68, 78, 114, 136, 144] | "We follow this idea by freezing the" Chinchilla LM layers, "adding learnable layers within the frozen LM" (§4) | none (no page) | - | Prior work not registered; GRAFTING [68] is a compared conditioning design (Table 3 (iv)). |
| SimVLM [124], OFA [119], Florence [140] | listed as comparison rows in Table 8 / §4 "Concurrent works [17, 58, 119, 124, 154] also propose to formulate numerous vision tasks as text" | none | - | No registered ids and no atlas pages. |
| vit (dosovitskiy2020-vit) | not discussed: the paper's vision encoder is a CNN (NFNet-F6). The only ViT mentions are the CLIP ViT-L/14 ablations (Table 3 (vii); Table 10 (vii)). | none (Rule B / not stated) | - | No stated relation. |

# Connections

- Builds on: [radford2021-clip, vaswani2017-attention, carion2020-detr (similarity only)]. Also
  builds on works with no registered id: Chinchilla, Perceiver, NFNet, ALIGN, GPT-3 (in-context
  learning, §1, §2.5).
- Enables: not stated by this paper (no claims about later work are made here).
- Refutes / supersedes: none stated.
- Atlas context: sibling wave-7 notes li2022-blip (cited as [58]: among "Concurrent works [17, 58, 119, 124, 154]" in §4, and as the prior zero-shot SotA for MSVDQA 35.2 and MSRVTTQA 19.2 in Table 1), li2023-blip2, liu2023-llava (the latter two postdate this paper and are not cited in the
  main text that was read; any link must come from those notes' own text).

# Atlas update plan

## NEW: flamingo
Type: model
Category: vision-language / multimodal (domain `representation-learning` or the schema's
multimodal category; check the schema before drafting). `arch_family`: transformer decoder with
cross-attention.
Primary source: this paper (alayrac2022-flamingo)
Page criterion: a clear novel model with several substantive technical contributions (Perceiver
Resampler, GATED XATTN-DENSE with tanh gating, image-causal masking, M3W mixture), no existing
page covers it (`grep -ri flamingo content` finds nothing). Criterion met.
Prerequisites: transformer, attention-mechanism, self-supervised-learning (contrastive encoder).
Implementations: the paper states none; open-source status must be verified against the sibling
notes or repo registry before drafting (do not assert).
Bullets by section:
- Motivation: contrastive VLMs give only a similarity score and "crucially lack the ability to
  generate language" (§1); few-shot in-context adaptation analogous to GPT-3 (§1, §2.5).
- Architecture: frozen NFNet-F6 (435M) + Perceiver Resampler (64 tokens, 6 layers, 1536 wide)
  + GATED XATTN-DENSE inside a frozen Chinchilla LM; sizes 3B / 9B / 80B (Tables 4, 5);
  Eq. 1 and Eq. 2; masking with `phi` (App. A.1.3). Include the Fig. 4 gating formulas.
- Training: M3W + ALIGN + LTIP + VTP with weights 1.0 / 0.2 / 0.2 / 0.03; AdamW, 1e-4, 500k
  steps; the 80B run used 1536 TPUv4 chips for 15 days (App. B.1.2).
- Results: Table 1 / Table 2; scaling with parameters and shots (Fig. 2).
- Ablation: Table 3 conclusions (data mixture, gating, frozen LM, frozen vision encoder, xattn
  frequency, Resampler).
- Assessment/limitations: §5 and App. D.1 (classification lags contrastive; hallucination;
  long-sequence; in-context cost).
- Relations proposal (unconfirmed; needs user confirmation per Step 4b): forward edge authored on
  the CLIP page, `{ type: feeds_into, target: flamingo, confidence: medium, caution: "Flamingo
  trains its own NFNet-F6 with CLIP's contrastive loss; it does not use CLIP weights." }`. No
  other edge proposed.
- Verification flags: the 1.4B/1.8B vs 1.2B/1.6B parameter discrepancy (App. B.1.1 vs Table 5);
  "six" vs "seven" tasks (Fig. 2 and §1 vs Table 1 caption); 67.3 vs 67.6 VQAv2.

## UPDATE: clip
Section: Remarks / "What CLIP introduced" (optional)
- Only if the relation is confirmed: add a Remarks bullet that Flamingo reuses CLIP's two-term
  contrastive loss to pretrain its own vision encoder and treats the contrastive classifier as
  stronger on classification (Table 7, §5). Authored on the CLIP side as a forward
  `feeds_into` edge to `flamingo` once that page exists.

## No concept page
"In-context few-shot learning" and "frozen-backbone bridging" are candidate concepts, but they
need >= 3 distinct sources with research notes. This paper alone does not meet the survey gate;
revisit after the BLIP/BLIP-2/LLaVA notes are ingested.

# Provenance

- Abstract: p. 1; §1 Introduction: p. 3; Contributions: p. 4 (Fig. 3 on p. 4).
- §2 Approach: Eq. 1 (§2, p. 4); Fig. 4 and gating pseudo-code (p. 5); §2.1 Perceiver
  Resampler (p. 5); §2.2 (p. 5-6); §2.3 (p. 6); §2.4 Eq. 2 (p. 6); §2.5 (p. 6).
- Table 1 (p. 7); Table 2 and Table 3 (p. 8); §3.3 ablation prose (p. 8-9); §4 Related work
  (p. 9-10); §5 Limitations (p. 10).
- App. A.1.1 and Fig. 5 (p. 23); A.1.2 and Fig. 6 (p. 23-24); A.1.3 `phi` (p. 24);
  A.1.4 and Table 4 (p. 24-25); A.2 (p. 25-26); A.3.1-A.3.4 (p. 27-28); Table 5 (p. 28).
- App. B.1.1 (p. 28-29); B.1.2 training details (p. 29); B.1.3 contrastive Eq. 3, 4 (p. 30);
  B.1.4 Table 6 (p. 30-32); B.1.5 prompts (p. 32); B.2.1 Table 7 (p. 33); B.2.2 (p. 33-34);
  B.2.3 Table 9 (p. 34-35); B.3.1 Table 10 (p. 35-36); B.3.2 Table 11 (p. 36-37);
  D.1 limitations (p. 38).
- Table values were checked against the rendered PDF pages 7 and 8 (Tables 1, 2, 3); appendix
  tables were read from the pdftotext layer (clean tabular layout).
- Cache caveats: in the `.txt`, `p_next = 1/2` is rendered as "12" or "21" (garbled fraction);
  the value 1/2 is taken from the Table 10 row (iii) default 0.5.

---
title: Learning Only What Is Normal
summary: 'An inspection system is shown good parts and must report what it has never seen. Each method is one way of writing down what normal is, and each way has its own kind of defect that fits the description.'
tagline: 'How to describe a good part so that a defect does not fit.'
tags:
  - anomaly-detection
  - industrial-inspection
  - deep-learning
date: '2027-01-02'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: task
    label: The task
  - id: stored
    label: Stored features
  - id: density
    label: Distributions
  - id: imitation
    label: Imitation
  - id: invented
    label: Invented defects
  - id: all-products
    label: One model for all
  - id: words
    label: Words
nodes:
  - id: vad
    page: visual-anomaly-detection
    area: task
    role: survey
    takeaway: 'In the basic setting, training sees defect-free images only. At test time a method scores the image, and usually every pixel.'
  - id: q-normal
    question: 'How is normal written down so that a defect does not fit it?'
    area: task
    role: question
  - id: spade
    page: spade
    area: stored
    role: origin
    takeaway: 'Keeps features of the normal images and compares a test image with those of its nearest normal neighbours. Nothing is trained.'
    remark: 'The pixel search is slow, and the gallery carries no position.'
  - id: patchcore
    page: patchcore
    area: stored
    role: milestone
    takeaway: 'One bank of patch features from all normal images, reduced to a subset that still covers it. A patch far from the bank is anomalous.'
    remark: 'No gradient training, but the bank grows with the number of normal images.'
  - id: padim
    page: padim
    area: density
    role: milestone
    takeaway: 'One Gaussian at every patch position, fitted to frozen ImageNet features. The score is the Mahalanobis distance.'
    remark: 'A position has to show comparable content in every image.'
  - id: fastflow
    page: fastflow
    area: density
    role: alternative
    takeaway: 'A normalizing flow maps frozen features to a standard normal distribution. Low likelihood marks an anomaly.'
    remark: 'The paper states no training loss and no image score.'
  - id: uninformed-students
    page: uninformed-students
    area: imitation
    role: origin
    takeaway: 'Students learn to reproduce a fixed teacher on normal images. Their error and their disagreement form the score.'
  - id: reverse-distillation
    page: reverse-distillation
    area: imitation
    role: cure
    takeaway: 'The student is a decoder that never reads the image, only a compact code of the teacher features.'
  - id: ast
    page: asymmetric-student-teacher
    area: imitation
    label: Asymmetric Student-Teacher
    role: cure
    takeaway: 'The teacher is an invertible normalizing flow and the student an ordinary CNN, so that the student cannot follow it everywhere.'
  - id: efficientad
    page: efficientad
    area: imitation
    role: milestone
    takeaway: 'Teacher and student share one architecture and the training loss keeps them apart. An autoencoder branch looks at the whole image.'
  - id: cutpaste
    page: cutpaste
    area: invented
    role: origin
    takeaway: 'Cuts a patch out of a normal image, pastes it elsewhere and trains a CNN to notice. A Gaussian on its features scores test images.'
  - id: draem
    page: draem
    area: invented
    role: milestone
    takeaway: 'Blends foreign texture into normal images and trains one network to restore them and another to mark the blend.'
    remark: 'Missing parts are hard, because the exposed background looks ordinary.'
  - id: simplenet
    page: simplenet
    area: invented
    role: alternative
    takeaway: 'Makes the defect in feature space: Gaussian noise on adapted features, and a small discriminator that tells the two apart.'
    remark: 'The official code picks the round with the best test score.'
  - id: uniad
    page: uniad
    area: all-products
    role: origin
    takeaway: 'One transformer rebuilds the frozen features of all training categories and is hindered from copying its input.'
  - id: dinov2
    page: dinov2
    area: all-products
    role: root
    takeaway: 'Self-supervised ViT features, usable frozen. Dinomaly rebuilds them.'
  - id: dinomaly
    page: dinomaly
    area: all-products
    role: frontier
    takeaway: 'A dropout bottleneck and a small decoder with linear attention rebuild frozen DINOv2 features of all product classes.'
    remark: 'Its baseline without its four additions is already close in image AUROC, with the same encoder and input size.'
  - id: clip
    page: clip
    area: words
    role: root
    takeaway: 'One embedding space for images and text, so that a sentence can stand for a class.'
  - id: winclip
    page: winclip
    area: words
    label: WinCLIP
    role: milestone
    takeaway: 'Compares the image and its windows with prompts for a normal and a damaged object. Nothing is trained and no image of the product is needed.'
    remark: 'The prompts are written by hand, and in the experiments they name the object.'
  - id: anomalyclip
    page: anomalyclip
    area: words
    label: AnomalyCLIP
    role: alternative
    takeaway: 'Learns one prompt for normality and one for abnormality, with no object name.'
    remark: 'It needs labelled auxiliary images of other objects, with pixel masks.'
  - id: q-test
    question: 'If test images choose the epoch or the threshold, what does the reported score measure?'
    area: task
    role: question
edges:
  - from: vad
    to: q-normal
    type: bridge
    label: leaves open
  - from: q-normal
    to: spade
    type: bridge
    label: keep examples
  - from: q-normal
    to: uninformed-students
    type: bridge
    label: train to fail
  - from: q-normal
    to: cutpaste
    type: bridge
    label: invent defects
  - from: spade
    to: patchcore
    type: evolution
    label: one shared bank
  - from: spade
    to: padim
    type: evolution
    label: fit, not search
  - from: padim
    to: patchcore
    type: contrast
    label: Gaussians or bank
  - from: fastflow
    to: patchcore
    type: contrast
    label: flow or bank
  - from: uninformed-students
    to: reverse-distillation
    type: evolution
    label: student decodes
  - from: uninformed-students
    to: ast
    type: evolution
    label: flow teacher
  - from: uninformed-students
    to: efficientad
    type: evolution
    label: one student
  - from: patchcore
    to: efficientad
    type: contrast
    label: stored or trained
  - from: patchcore
    to: simplenet
    type: evolution
    label: same features
  - from: cutpaste
    to: simplenet
    type: contrast
    label: patch or noise
  - from: draem
    to: simplenet
    type: contrast
    label: image or feature
  - from: uniad
    to: dinomaly
    type: contrast
    label: small or large
  - from: reverse-distillation
    to: dinomaly
    type: contrast
    label: per class or all
  - from: dinov2
    to: dinomaly
    type: evolution
    label: frozen encoder
  - from: clip
    to: winclip
    type: evolution
    label: windows, prompts
  - from: clip
    to: anomalyclip
    type: evolution
    label: learned prompts
  - from: winclip
    to: anomalyclip
    type: contrast
    label: written or learned
  - from: simplenet
    to: q-test
    type: bridge
    label: epoch from test
  - from: anomalyclip
    to: q-test
    type: bridge
    label: other test data
lenses:
  - id: overview
    title: Overview
    coords:
      ast:
        - 6.5
        - 0
      uniad:
        - 7.5
        - 0
      dinomaly:
        - 14
        - 0
      reverse-distillation:
        - 5
        - 1
      dinov2:
        - 5.5
        - 1
      uninformed-students:
        - 0
        - 2
      efficientad:
        - 9
        - 2
      q-normal:
        - 0
        - 4
      spade:
        - 0
        - 4
      padim:
        - 3.5
        - 4
      fastflow:
        - 4.5
        - 4
      vad:
        - 0
        - 5
      cutpaste:
        - 4
        - 5
      patchcore:
        - 4.5
        - 5
      simplenet:
        - 5.5
        - 5
      q-test:
        - 12.5
        - 5
      draem:
        - 4
        - 6
      anomalyclip:
        - 9.5
        - 6
      clip:
        - 0
        - 7
      winclip:
        - 10.5
        - 7
  - id: kept
    title: Keep or fit
    coords:
      spade: [0, 1]
      padim: [1, 2]
      fastflow: [2, 2]
      patchcore: [3, 1]
      efficientad: [4, 0]
      simplenet: [4, 1]
  - id: too-good
    title: Too good a copy
    coords:
      uninformed-students: [0, 1]
      reverse-distillation: [2, 0]
      uniad: [2, 2]
      ast: [3, 1]
      efficientad: [4, 1]
      dinov2: [4, 2]
      dinomaly: [6, 2]
  - id: defects
    title: Defects from elsewhere
    coords:
      cutpaste: [0, 0]
      draem: [1, 0]
      clip: [1, 1]
      simplenet: [3, 0]
      winclip: [3, 1]
      anomalyclip: [4, 1]
steps:
  - title: A Defect Nobody Has Seen
    anchor: a-defect-nobody-has-seen
    claim: 'The training set holds good parts only. A method has to write down what they have in common, and report whatever falls outside that description.'
    focus:
      - vad
      - q-normal
  - title: Keep the Normal Images
    anchor: keep-the-normal-images
    claim: 'The most direct description of normal is the examples themselves. It needs no gradient training, and its price is the memory to hold them and the time to search them.'
    focus:
      - spade
      - patchcore
  - title: Write Down a Distribution
    anchor: write-down-a-distribution
    claim: 'A fitted distribution replaces the examples. PaDiM assumes a Gaussian at each position; FastFlow trains a network to bend the features into one.'
    focus:
      - padim
      - fastflow
  - title: Let a Network Fail
    anchor: let-a-network-fail
    claim: 'A student trained on normal images should fail to imitate its teacher on a defect. A student that generalises well does not fail, and each later method hinders it differently.'
    focus:
      - uninformed-students
      - reverse-distillation
      - ast
      - efficientad
  - title: Invent the Defect
    anchor: invent-the-defect
    claim: 'Without real defects, a method can make its own and learn to tell them from normal. What it learns to find is shaped by what it invented.'
    focus:
      - cutpaste
      - draem
      - simplenet
  - title: One Model for All Products
    anchor: one-model-for-all-products
    claim: 'When one network must reconstruct many products, it can learn to copy anything, defects included. UniAD and Dinomaly are built against that shortcut.'
    focus:
      - uniad
      - dinov2
      - dinomaly
  - title: Only Words
    anchor: only-words
    claim: 'With no image of the product, a text can stand for normal. WinCLIP uses written prompts that name the object; AnomalyCLIP learns its prompts from labelled images of other products.'
    focus:
      - clip
      - winclip
      - anomalyclip
  - title: What the Numbers Say
    anchor: what-the-numbers-say
    claim: 'Some defects change no local patch, some metrics flatter, and some code chooses its epoch with the test images in view.'
    focus:
      - efficientad
      - dinomaly
      - simplenet
      - uniad
      - anomalyclip
      - vad
      - q-test
---

A camera looks at one part after another. Most are good. The defects are rare, varied, and often of a kind that no one has recorded yet. This narrative follows the methods that learn from good parts alone, and asks of each the same two things: how does it write down normal, and which defects fit that description anyway?

## A Defect Nobody Has Seen

A classifier needs examples of every class. Here one class, the defect, has none. Training sees only images without defects, and the system must say of a new image whether it belongs with them, and where it does not. The [survey](/atlas/visual-anomaly-detection) sets out this setting and its neighbours. MVTec AD, the benchmark behind most numbers here, is built this way: 15 categories, with 3629 training images free of defects and 1725 test images.

The difficulty is that normal is not one image. Screws lie at different angles, wood grain never repeats, and the light drifts. A description that is too tight rejects good parts. One that is too loose lets a scratch through.

So every method is an answer to one question: how is normal written down so that a defect does not fit it? The answers below keep the examples, fit a distribution, train a network that should fail, invent defects, or borrow a description from language.

## Keep the Normal Images

The plainest answer is not to summarise at all. Keep features of the normal images, and call a test patch anomalous when nothing kept is close to it.

[SPADE](/atlas/spade) does this with the features of a frozen ImageNet network. It first retrieves the normal images nearest to the test image, then compares each pixel with the features of those images. Nothing is trained. On MVTec AD its authors report 85.5% image AUROC and 96.0% pixel AUROC.

[PatchCore](/atlas/patchcore) drops the retrieval. It pools each patch with its neighbours, puts the patches of all normal images into one bank, and keeps a subset that still covers it. With one backbone and a quarter of the patches kept, its authors report 99.1% image AUROC on MVTec AD with a 224-pixel centre crop.

The price is the keeping. At a fixed share, the bank grows with the number of normal images, and every test patch is searched in it. The authors of [EfficientAD](/atlas/efficientad) measured 32 ms per image for PatchCore in its fastest configuration on an RTX A6000, against 2.2 ms for their own small model. A bank without positions has a second gap. A normal part in the wrong place finds a near neighbour and can pass.

## Write Down a Distribution

Instead of the examples, one can keep their statistics. [PaDiM](/atlas/padim) fits one Gaussian at every patch position, with a mean and a full covariance of ImageNet features. The score of a test patch is its Mahalanobis distance to the Gaussian of its position. The model does not grow with the number of normal images. It grows with the square of the feature dimension instead, to 3.8 GB for its Wide ResNet-50 variant on MVTec AD.

Two assumptions carry it. A position must show similar content in every image, and the features there must follow one Gaussian. When the MVTec AD images are slightly rotated and cropped at random, the per-region overlap score of PaDiM falls from 92.1% to 73.1%. [SPADE](/atlas/spade), which does not fit by position, falls too, from 91.7% to 69.0%.

[FastFlow](/atlas/fastflow) gives up the Gaussian in feature space. A normalizing flow, trained for each category, maps the features to a standard normal distribution, and low likelihood marks an anomaly. Its authors report 99.3% image AUROC on MVTec AD with a Wide ResNet-50. The distribution now has to be trained and then read, and the paper states neither the loss nor the image score. A third-party implementation with the same backbone and a much shorter training reached 96.9% on that data set in the tests of the [EfficientAD](/atlas/efficientad) authors.

## Let a Network Fail

[Uninformed Students](/atlas/uninformed-students) turns the description into a skill. Student networks learn, on normal images only, to reproduce the descriptors of a fixed teacher. Where they miss the teacher or disagree with each other, something is unfamiliar. The final map averages three patch sizes.

The weakness is success. A student that generalises well can imitate the teacher on a defect too, and then the difference vanishes.

[Reverse distillation](/atlas/reverse-distillation) changes the path: the student is a decoder that never reads the image, only a compact code of the teacher features. [Asymmetric Student-Teacher](/atlas/asymmetric-student-teacher) changes the architecture: the teacher is an invertible flow, the student an ordinary CNN.

[EfficientAD](/atlas/efficientad) gets the asymmetry without a second architecture. Only the largest errors against the teacher train the student, and a further term pushes its output towards zero on unrelated ImageNet images.

## Invent the Defect

A network that has seen no defect can be given invented ones. [CutPaste](/atlas/cutpaste) cuts a patch out of a normal image and pastes it elsewhere, trains a CNN to tell the two apart, and fits a Gaussian to its features. The CNN can be trained from scratch, without ImageNet weights.

[DRAEM](/atlas/draem) blends texture from an unrelated image set into a normal image. One network restores the image, and a second marks the blended region from the input and the restoration.

[SimpleNet](/atlas/simplenet) invents in feature space. It adds Gaussian noise to adapted features of the [PatchCore](/atlas/patchcore) kind and trains a small discriminator. Its paper reports 99.6% image AUROC on MVTec AD, a figure that returns in the last chapter.

Real defects need not resemble the invented ones. CutPaste reports failures on missing or displaced components and on a flipped metal nut. DRAEM finds missing parts hard, because the exposed background looks ordinary. Resemblance is not everything: with plain rectangular masks DRAEM still reaches 96.9% image AUROC on MVTec AD, against 98.0% with irregular ones. But nothing in any of the three recipes says which real defect will be missed.

## One Model for All Products

The methods so far are fitted to one product at a time. A factory with many products would rather train once, and then normal has many different forms.

A network that reconstructs features can answer this by learning to copy its input, whatever it is. [UniAD](/atlas/uniad) calls this the identical shortcut. It gives every decoder layer a learned query, hides from each token itself and its neighbours in the attention, and adds noise to the input features. On MVTec AD with one model for all categories it reports 96.5% image AUROC, against 87.6% for a plain transformer with one query.

[Dinomaly](/atlas/dinomaly) rebuilds frozen [DINOv2](/atlas/dinov2) features and restrains its decoder with dropout, linear attention, summed layer groups and a loss that down-weights easy positions. It reports 99.6% in the same setting, with a larger encoder and input. Without these four its baseline already reaches 98.4%, so they account for only part of the step from UniAD.

UniAD computes AUROC within each category, so its figure does not say that one threshold would serve all products.

## Only Words

A new product may have no images at all. What remains is language. [CLIP](/atlas/clip) puts images and text into one embedding space, so that a sentence can stand for a class.

[WinCLIP](/atlas/winclip) compares the image, and windows cut from it, with averaged prompts for a normal and a damaged object. It trains nothing. The state words are written by hand, and in the experiments the prompts name the object. Where no name is available, the paper allows the word "object". Without any image of the product it reports 91.8% image AUROC and 85.1% pixel AUROC on MVTec AD. One normal image, added as a reference, raises the image value to 93.1% on average.

[AnomalyCLIP](/atlas/anomalyclip) learns the two prompts and drops the object name. In exchange it needs auxiliary images of other products with labels and pixel masks. For MVTec AD, the prompts are tuned on the test images of another data set, VisA.

Without a reference image, neither knows what this product should look like. A missing component is a defect only by comparison with a normal sample. In the tables of the AnomalyCLIP authors, [PatchCore](/atlas/patchcore), which has seen the normal images, reaches 99.0% image AUROC on MVTec AD, and AnomalyCLIP 91.5%.

## What the Numbers Say

A second screw, or a missing one, can leave every patch looking normal. These logical anomalies ask for the image as a whole. [EfficientAD](/atlas/efficientad) adds an autoencoder branch for them, and on the logical anomalies of MVTec LOCO its two sizes report 85.8% and 86.8% image AUROC, against 98.8% and 99.1% on MVTec AD.

The metric changes the picture. Only 2.7% of the test pixels of MVTec AD are anomalous, and there [Dinomaly](/atlas/dinomaly) has 98.4% pixel AUROC beside 69.3% pixel average precision. In the 2021 MVTec AD benchmark the normalized area under the per-region overlap curve of the student-teacher method is 0.924 up to a false-positive rate of 30%, and 0.432 up to 1%.

Then there is choice. [SimpleNet](/atlas/simplenet)'s official code keeps the training round with the best test score. The EfficientAD authors switched this off and measured 98.2% on MVTec AD for the final model. The SimpleNet paper reports 99.6% and does not say how its epoch was chosen. [UniAD](/atlas/uniad)'s code also keeps its best test checkpoint, beside the last one, and the paper does not say which one it reports. [AnomalyCLIP](/atlas/anomalyclip) states that it tunes on test data, though of another data set than the one it reports.

An inspection line has no test labels when it starts. If test images choose the epoch or the threshold, what does the reported score measure?

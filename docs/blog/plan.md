# Blog plan, January to June 2027

## What this file is

This file schedules twelve posts for vitavision.dev, two per month from January to June 2027, and says how they connect. The outlines are files of their own in `content/blog/` (table at the end), shown on the site under `/private` (`docs/private-area.md`). It is a menu. The author picks the posts he wants to write, in the order he wants, and only then does a full draft get produced, in the same file.

How to use it:

1. Read the schedule table and the series arcs to see how the posts connect.
2. Read the outline of any post that looks interesting. Each ends with "Only you can supply" and "Risks", which say what blocks the post and what could make it wrong.
3. Pick posts. A post whose "Readiness" is high can go to a full draft with little new work from the author. A post whose readiness is low needs the author's measurements or decisions first.

Conventions used in this file and in the outlines:

- Paths that start with `content/`, `docs/`, `src/` or `scripts/` are in the site repository. Every other path is relative to `/Users/vitalyvorobyev/vision/`, where the library repositories sit side by side. Every path was checked to exist when the file was written.
- Numbers are copied from the cited source with the conditions the source states. Where a source does not state the conditions, the entry says "conditions not recorded, needs author". No number in this file is rounded, extrapolated or re-derived.
- "Atlas slugs" are existing pages under `content/algorithms`, `content/models` and `content/concepts`. Blog tags are free-form in `blogFrontmatterSchema`, so the tags proposed here follow the style of the existing posts and are not validated against a closed list.
- Frontmatter dates are placeholders. The target length of every post is 1500 to 1800 words unless an entry says otherwise, which is the range of posts 01 and 02 (1765 and 1412 words including frontmatter).
- Interactive elements: `scripts/remark-vv-embeds.ts` supports only two `:::illustration[...]` demos, `chess-response` and `delaunay-voronoi`. Any other interactive element is either a link to a library's deployed demo (frontmatter `demoLinks`) or a proposed new illustration that needs a React component and an entry in that script.

### Standing issues that affect several posts

- **Post 01 promised a CNN refiner post.** The ML refiner was removed in chess-corners 2.0 (`chess-rs/book/src/part-12-migrating-to-2.0.md`, section 12.5). Post 01 (`content/blog/01-chesscorners.md`, line 134) still says "I will return to it in another post". Post 1 below (the chess-corners refiner post) pays that promise by explaining the removal. The author should also decide whether to add a one-line correction to post 01 itself.
- **Performance numbers differ by configuration.** Post 01 quotes about 1.2 ms for a 1024 by 576 image with rayon and SIMD on an M4. The chess-corners README quotes 4.3 ms for `DetectorConfig::chess()` and 0.8 ms for `DetectorConfig::chess_multiscale()` on the same image, single-thread. These are different configurations, not a contradiction, but a new post must state which configuration it means.
- **Private datasets appear in the calibration-rs notes by registry id and as aggregates only.** The notes say so explicitly. Posts 3, 4, 8 and 9 must keep that rule: aggregates only, no per-image numbers, no identifying detail about the six-camera tilted rig or the six-sensor GigE device.
- **Public datasets with unclear licences.** The calibration-rs README says the `kuka_1` data and the stereo pair "state no licence". Do not reproduce those images in a post without the author's decision.
- **The PuzzleBoard post** is a draft on another branch and is not planned here. Posts 4 and 8 mention PuzzleBoard only as a row in a comparison and link to "the PuzzleBoard post" once it exists.

## Schedule

Order of publication. Readiness is how much of the post is already written down in repo documents: high means the argument, the numbers and the figures exist; medium means the numbers exist but the narrative or figures do not; low means the repo material is a reference or a log rather than an argument.

| Month | Working title | Repo | Difficulty | Readiness | Depends on |
|---|---|---|---|---|---|
| Jan 2027 (1) | Where a ChESS corner really lands: subpixel refiners and per-corner uncertainty | chess-corners-rs | intermediate | high | existing posts 01 and 02 |
| Jan 2027 (2) | Ring centres under blur: why edge fits fail and a photometric fit does not | ringgrid | advanced | high | post 1 (shares the bias and precision vocabulary) |
| Feb 2027 (1) | When the ChESS ring has nothing to sample: the Radon detector | chess-corners-rs | intermediate | high | post 1 |
| Feb 2027 (2) | Subpixel calipers, and how to benchmark them without fooling yourself | vision-metrology, CaliperBench | advanced | high for the calipers, medium for the benchmark | none |
| Mar 2027 (1) | A pre-registered negative result: weighting a calibration by detector covariance | calibration-rs | intermediate | high | post 1 |
| Mar 2027 (2) | Locating a part by gradient orientation | vision-metrology | intermediate | medium | post 4 |
| Apr 2027 (1) | What a calibration library should return besides the numbers | calibration-rs | intermediate | medium | posts 1 and 5 |
| Apr 2027 (2) | Choosing a visual servoing law when the calibration is wrong | vision-guidance | advanced | high | posts 4 and 6 (softly) |
| May 2027 (1) | Finding rings by voting: FRST, RSD and making them fast | radsym | intermediate | medium | posts 2 and 8 (softly) |
| May 2027 (2) | Which target to print, and what to show on a screen instead | calib-targets-rs, ringgrid | beginner | medium | posts 1, 2, 3 and the PuzzleBoard post |
| Jun 2027 (1) | What a tilted sensor does to a calibration | calibration-rs | advanced | medium to low | posts 2 and 7 |
| Jun 2027 (2) | From UDP packets to frames: GigE Vision in pure Rust | viva-genicam | intermediate | low | none |

Posts are numbered 1 to 12 in publication order (the table rows from top to bottom). Post numbers in the outlines and in "Depends on" use that order. The short titles are:

| No. | Short title |
|---|---|
| 1 | chess-corners refiners and uncertainty |
| 2 | ringgrid photometric centres |
| 3 | Radon detector |
| 4 | calipers and CaliperBench |
| 5 | pre-registered negative result on covariance weighting |
| 6 | shape matching |
| 7 | calibration-rs 1.0 |
| 8 | visual servoing laws |
| 9 | radsym voting |
| 10 | choosing a target, screen targets |
| 11 | Scheimpflug tilt |
| 12 | viva-genicam |

## Series arcs

Three arcs, plus one standalone post.

### Arc A: subpixel accuracy, from target to solver (posts 1, 2, 3, 5, 7, 10, 11)

Publication order: 1 (Jan 1), 2 (Jan 2), 3 (Feb 1), 5 (Mar 1), 7 (Apr 1), 10 (May 2), 11 (Jun 1). The thread is one question asked at successive levels: how well is a feature located, how does the pipeline know, and what does that knowledge buy a calibration.

- Post 1 continues the existing ChESS and topological grid posts (01 and 02). It ends by pointing at post 2: "the same question for ring markers".
- Post 2 opens with "post 1 refined the corner with a model of the corner; ringgrid refines the ring centre with a model of the blurred print". It ends by pointing at post 3: "when a corner detector has nothing clean to sample, which detector then".
- Post 3 opens from post 1's blur results and ends by pointing at post 5: "what does a calibration do with the covariance the detector reports".
- Post 5 opens from posts 1 and 2's covariance sections. It ends by pointing at post 7: "the library this study was run in".
- Post 7 opens from post 5's result and ends by pointing at post 10: "choosing the target is the other half of the accuracy budget".
- Post 10 opens from post 7's quality verdicts and from blur results in posts 1 to 3. It ends by pointing at post 11: "a tilted sensor adds a distortion-centre problem that no target choice removes".
- Post 11 opens from post 7's `rank_deficient` result and from post 2's blur measurements.

### Arc B: locate, measure, guide (posts 4, 6, 8, 9)

Publication order: 4 (Feb 2), 6 (Mar 2), 8 (Apr 2), 9 (May 1). Arc B reads in the reverse of the processing order on purpose: first what a measurement is (4), then where to put it (6), then what closes the loop around it (8), then how to find candidates when no model exists (9). If the author prefers the processing order, swap posts 6 and 9; both are medium readiness and nothing else changes.

- Post 4 ends by pointing at post 6: "a caliper needs a fixture; the fixture is the pose of the part".
- Post 6 opens from post 4's closing line and ends by pointing at post 8: "a located part is what the guidance loop servos on".
- Post 8 uses posts 4 and 6 as the perception layer and post 7's hand-eye idea in its calibration-mismatch result. It ends by pointing at post 9: "all of this assumed the part could be found; radsym finds candidates without a model".
- Post 9 opens from post 8 and from ringgrid (post 2), which uses radsym's voting for its proposal stage.

### Arc C (standalone): post 12, viva-genicam

Post 12 is not connected to the calibration thread by any dependency. It links to post 8 once, as "the frames the guidance loop assumes", and to nothing else. It sits last because its repository material is the thinnest. If the author wants the sensor-to-robot story, move post 12 to Apr 2 and post 8 to Jun 2, and rewrite the two linking sentences.

## Outlines

Each outline is a draft page in `content/blog/`, shown on the site under `/private`. `stage: outline` marks an outline and
`stage: draft` a written post. To publish, remove `draft` and `stage` and set the date.

| No. | File |
|---|---|
| 1 | `content/blog/chess-corner-refiners.md` |
| 2 | `content/blog/ring-centres-under-blur.md` |
| 3 | `content/blog/radon-corner-detector.md` |
| 4 | `content/blog/subpixel-calipers.md` |
| 5 | `content/blog/covariance-weighting-negative-result.md` |
| 6 | `content/blog/shape-matching-by-gradient.md` |
| 7 | `content/blog/calibration-library-output.md` |
| 8 | `content/blog/visual-servoing-laws.md` |
| 9 | `content/blog/finding-rings-by-voting.md` |
| 10 | `content/blog/choosing-a-calibration-target.md` |
| 11 | `content/blog/tilted-sensor-calibration.md` |
| 12 | `content/blog/gige-vision-in-rust.md` |

Without a slot in the schedule: `planning-a-calibration-capture.md` and `camera-precision-map.md`.

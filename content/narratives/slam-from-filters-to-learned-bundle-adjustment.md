---
title: SLAM from Filters to Learned Bundle Adjustment
summary: 'Visual SLAM moved work out of the per-frame loop, from one filter to threaded keyframe bundle adjustment, photometric windows and inertial fusion, and the learned system at the end keeps bundle adjustment at its core.'
tagline: From one EKF to a learned system that still solves bundle adjustment
tags:
  - slam
  - optimization
  - real-time
  - deep-learning
date: '2026-12-21'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: foundations
    label: Foundations
  - id: filters
    label: Filtering
  - id: indirect
    label: Indirect keyframe SLAM
  - id: direct
    label: Direct and semi-direct
  - id: inertial
    label: Inertial fusion
  - id: dense
    label: Dense and learned
nodes:
  - id: lucas-kanade
    page: lucas-kanade
    area: foundations
    role: origin
    takeaway: 'Linearises the residual between two images and solves a normal equation per iteration; convergence holds only inside the basin of the linearisation, which is why coarse-to-fine extends the range.'
    remark: Brightness consistency between the two images is assumed.
  - id: icp-registration
    page: icp-registration
    area: foundations
    role: origin
    takeaway: Alternates closest-point matching with a least-squares rigid motion. It converges only to a local minimum and is not useful when the data contain many points absent from the model.
  - id: bundle-adjustment
    page: bundle-adjustment
    area: foundations
    role: milestone
    takeaway: 'Joint refinement of cameras and 3-D points under a reprojection cost, maximum-likelihood under i.i.d. Gaussian image noise. The slot that every later system fills with its own variant.'
  - id: fast-corner-detector
    page: fast-corner-detector
    area: indirect
    role: origin
    takeaway: 'Segment test on a 16-pixel ring: a corner when N contiguous ring pixels are all brighter or all darker than the centre by a margin t. Its output depends on the threshold t.'
  - id: monoslam
    page: monoslam
    area: filters
    role: milestone
    takeaway: One full-covariance EKF over camera and map. The O(N^2) covariance bounds the map to about 100 features at 30 Hz; the covariance correlations are what let a loop closure pull many features into place.
  - id: msckf
    page: msckf
    area: inertial
    role: milestone
    takeaway: 'Keeps a sliding window of camera poses and no feature positions: each lost track becomes a constraint on poses by nullspace projection. No map and no loop closure, so error accumulates.'
    remark: 'Its 3.2 km experiment ended about 10 m (0.31%) from the true position, without GPS or loop closure.'
  - id: ptam
    page: ptam
    area: indirect
    role: milestone
    takeaway: Tracker and mapper in two threads; the mapper refines keyframes by Tukey-robust bundle adjustment. Practical limit about 6000 points and 150 keyframes; not designed to close large loops.
  - id: kinectfusion
    page: kinectfusion
    area: dense
    role: milestone
    takeaway: 'Tracks each depth frame by point-to-plane ICP against a surface raycast from a fused volume, with no global optimisation. A planar scene leaves three of six degrees of freedom unconstrained.'
  - id: orb
    page: orb
    area: indirect
    role: milestone
    takeaway: 'Oriented FAST-9 on a 5-level sqrt(2) pyramid with a 256-bit rBRIEF descriptor; invariant to in-plane rotation only. Gives later SLAM systems one feature for tracking, mapping and recognition.'
  - id: lsd-slam
    page: lsd-slam
    area: direct
    role: milestone
    takeaway: Tracks image intensities against semi-dense inverse depth maps; keyframes joined by sim(3) edges that represent scale drift. Starts from a random depth map and needs translation to lock on.
  - id: svo
    page: svo
    area: direct
    role: milestone
    takeaway: 'Sparse photometric alignment of small patches, then feature alignment and reprojection-error refinement, with a depth filter per candidate point. Reports above 300 fps on a laptop in its fast setting.'
  - id: orb-slam
    page: orb-slam
    area: indirect
    role: milestone
    takeaway: Three threads with ORB as the single feature; a covisibility graph keeps work local and a Sim(3) pose graph closes loops. On KITTI 09 an Essential Graph cut error from 48.77 m to 8.36 m.
  - id: orb-slam2
    page: orb-slam2
    area: indirect
    role: milestone
    takeaway: 'The same system for rectified stereo and RGB-D input via close, far and monocular keypoints, plus a fourth thread for full bundle adjustment after a loop closure.'
  - id: dso
    page: dso
    area: direct
    role: milestone
    takeaway: 'Joint photometric optimisation of poses, intrinsics, brightness and inverse depths in a sliding window of keyframes. Pure odometry with no loop closure; likely fails when geometric noise exceeds 1.5.'
  - id: vins-mono
    page: vins-mono
    area: inertial
    role: milestone
    takeaway: 'Tightly coupled sliding window of visual and IMU pre-integration residuals with a 4-DOF pose graph, since roll and pitch are observable with an IMU. Estimates camera-IMU extrinsics online.'
  - id: raft
    page: raft
    area: dense
    role: milestone
    takeaway: Refines one fixed-resolution flow field with a weight-tied convolutional GRU over an all-pairs correlation volume. A learned update replaces the hand-derived descent step of variational flow.
  - id: orb-slam3
    page: orb-slam3
    area: indirect
    role: milestone
    takeaway: 'Adds MAP-based IMU initialisation and the Atlas of disconnected maps merged by welding bundle adjustment. Reports 0.043 m against VINS-Mono''s 0.110 m on EuRoC monocular-inertial, in its own table.'
  - id: droid-slam
    page: droid-slam
    area: dense
    role: milestone
    takeaway: RAFT-style recurrent update whose state is poses and per-pixel inverse depth; a differentiable dense bundle adjustment layer solves each step by Gauss-Newton with a Schur complement. Needs 24 GB for the global backend.
  - id: q-ba-core
    question: 'Is the differentiable bundle adjustment layer what makes learned SLAM work, or only a convenient place to attach the learned update?'
    area: dense
    role: question
edges:
  - from: lucas-kanade
    to: svo
    type: evolution
    label: patch alignment
  - from: lucas-kanade
    to: vins-mono
    type: evolution
    label: KLT front end
  - from: icp-registration
    to: kinectfusion
    type: evolution
    label: ICP tracking
  - from: fast-corner-detector
    to: ptam
    type: evolution
    label: FAST on pyramid
  - from: fast-corner-detector
    to: orb
    type: evolution
    label: FAST-9 detector
  - from: orb
    to: orb-slam
    type: evolution
    label: one feature
  - from: orb-slam
    to: orb-slam2
    type: evolution
    label: 'stereo, RGB-D'
  - from: orb-slam2
    to: orb-slam3
    type: evolution
    label: 'IMU, multi-map'
  - from: ptam
    to: svo
    type: evolution
    label: two threads
  - from: ptam
    to: orb-slam
    type: evolution
    label: loop closing
  - from: lsd-slam
    to: dso
    type: evolution
    label: candidate tracking
  - from: raft
    to: droid-slam
    type: evolution
    label: recurrent update
  - from: bundle-adjustment
    to: ptam
    type: prerequisite
    label: keyframe BA
  - from: bundle-adjustment
    to: dso
    type: prerequisite
    label: windowed BA
  - from: bundle-adjustment
    to: vins-mono
    type: prerequisite
    label: windowed BA
  - from: bundle-adjustment
    to: droid-slam
    type: prerequisite
    label: dense BA layer
  - from: monoslam
    to: ptam
    type: contrast
    label: EKF vs keyframes
  - from: lsd-slam
    to: orb-slam
    type: contrast
    label: direct vs indirect
  - from: orb-slam
    to: dso
    type: contrast
    label: indirect vs direct
  - from: msckf
    to: vins-mono
    type: contrast
    label: filter vs window
  - from: vins-mono
    to: orb-slam3
    type: contrast
    label: KLT vs ORB
  - from: droid-slam
    to: q-ba-core
    type: bridge
    label: open question
lenses:
  - id: overview
    title: Overview
    coords:
      lucas-kanade:
        - 0
        - 0
      icp-registration:
        - 1.08
        - 0
      bundle-adjustment:
        - 2.16
        - 0
      fast-corner-detector:
        - 2.88
        - 2
      monoslam:
        - 3.96
        - 1
      msckf:
        - 5.04
        - 4
      ptam:
        - 3.96
        - 2
      kinectfusion:
        - 5.4
        - 5
      orb:
        - 5.4
        - 2
      lsd-slam:
        - 6.34
        - 3
      svo:
        - 7.49
        - 3
      orb-slam:
        - 7.2
        - 2
      orb-slam2:
        - 8.28
        - 2
      dso:
        - 9
        - 3
      vins-mono:
        - 9
        - 4
      raft:
        - 9.65
        - 5
      orb-slam3:
        - 10.8
        - 2
      droid-slam:
        - 10.8
        - 5
      q-ba-core:
        - 12.1
        - 5
  - id: indirect-vs-direct
    title: Indirect vs direct
    coords:
      fast-corner-detector:
        - 2.88
        - 2
      ptam:
        - 3.96
        - 2
      orb:
        - 5.4
        - 2
      orb-slam:
        - 7.2
        - 2
      orb-slam2:
        - 8.28
        - 2
      orb-slam3:
        - 10.8
        - 2
      lsd-slam:
        - 6.34
        - 3
      svo:
        - 7.49
        - 3
      dso:
        - 9
        - 3
      lucas-kanade:
        - 0
        - 0
      droid-slam:
        - 10.8
        - 5
  - id: sensors
    title: Sensors
    coords:
      monoslam:
        - 3.96
        - 1
      msckf:
        - 5.04
        - 4
      vins-mono:
        - 9
        - 4
      kinectfusion:
        - 5.4
        - 5
      orb-slam2:
        - 8.28
        - 2
      orb-slam3:
        - 10.8
        - 2
      dso:
        - 9
        - 3
      droid-slam:
        - 10.8
        - 5
      ptam:
        - 3.96
        - 2
steps:
  - title: One filter carries pose and map
    anchor: one-filter-carries-pose-and-map
    claim: 'MonoSLAM''s single Gaussian caps the map near 100 features at 30 Hz, yet its covariance correlations carry loop closure. MSCKF drops feature positions from the state altogether and accepts accumulating drift.'
    focus:
      - monoslam
      - msckf
  - title: Mapping leaves the frame loop
    anchor: mapping-leaves-the-frame-loop
    claim: 'PTAM tracks in about 20 ms per frame while a separate mapper runs keyframe bundle adjustment, but global adjustment cannot keep up beyond about 100 keyframes and large loops are out of scope.'
    focus:
      - ptam
      - bundle-adjustment
      - fast-corner-detector
  - title: 'One feature, one pose graph'
    anchor: one-feature-one-pose-graph
    claim: 'ORB-SLAM shares one feature across tracking, mapping and loop closing; before a loop closes, bundle adjustment converges badly, which is why a pose graph does the correction (KITTI 09: 18.82 m with 100 BA iterations, 8.36 m with Essential Graph).'
    focus:
      - orb
      - orb-slam
      - orb-slam2
      - fast-corner-detector
  - title: Depth and photometry replace features
    anchor: depth-and-photometry-replace-features
    claim: 'KinectFusion, LSD-SLAM and DSO swap the feature error for a geometric or photometric one; SVO adds photometric alignment before a reprojection-error refinement. DSO''s own benchmarks name exposure variation as a major reason LSD-SLAM and SVO failed on most sequences, and its direct model breaks under rolling shutter.'
    focus:
      - kinectfusion
      - icp-registration
      - lsd-slam
      - svo
      - dso
      - lucas-kanade
  - title: Inertial data enters the window
    anchor: inertial-data-enters-the-window
    claim: 'VINS-Mono and ORB-SLAM3 both put IMU residuals into a window optimisation, where MSCKF used a filter. The VINS-Mono paper reports no comparison against MSCKF, and the ORB-SLAM3 paper tabulates the accuracy gap against VINS-Mono itself.'
    focus:
      - msckf
      - vins-mono
      - orb-slam3
  - title: A learned update inside bundle adjustment
    anchor: a-learned-update-inside-bundle-adjustment
    claim: 'DROID-SLAM keeps Gauss-Newton bundle adjustment as a differentiable layer; the paper reports that training without it makes the system unstable. The cost is memory: 24 GB for the global backend on long videos.'
    focus:
      - raft
      - droid-slam
      - bundle-adjustment
      - q-ba-core
---

## One filter carries pose and map

[MonoSLAM](/atlas/monoslam) is the single-filter starting point of the [visual SLAM survey](/atlas/visual-slam). One Gaussian covers the camera state and every landmark, so one joint covariance holds the whole estimate. The covariance costs $O(N^2)$ in the number of features, and real-time operation at 30 Hz is bounded to around 100 features. The cost buys a property: the off-diagonal blocks store the correlations between camera and features, which is what lets a loop closure pull many features into place at once. Recovery from loss is a separate matter, since a different process would be needed to relocalize under very high uncertainty.

[MSCKF](/atlas/msckf) attacks the same cost from the other side. It keeps a sliding window of camera poses and never the 3D feature positions, and each lost feature track becomes a constraint on those poses by projecting its residual onto the left nullspace of the feature Jacobian. The price is that the filter holds no map and performs no loop closure, so error accumulates. In its one real experiment, a car trajectory of 3.2 km, the final position ended about 10 m, or 0.31% of the distance, from the true one, with no GPS and no loop closure.

Both designs run estimation inside the per-frame loop, so cost follows the size of the state or the length of the window. The next chapter moves the map out of that loop.

## Mapping leaves the frame loop

[PTAM](/atlas/ptam) splits the work: a frame-rate tracker and a separately scheduled mapper run in two threads. The tracker computes FAST-10 corners on four pyramid levels; [FAST](/atlas/fast-corner-detector) is a segment test on a 16-pixel ring, and a point is a corner when N contiguous ring pixels are all brighter or all darker than the centre by a margin t. Typical tracking time is about 20 ms per frame. The mapper refines keyframes by Tukey-robust [bundle adjustment](/atlas/bundle-adjustment), the joint refinement of cameras and points whose output is the maximum-likelihood parameter set under i.i.d. Gaussian image noise.

The PTAM paper reports one synthetic comparison against a filter: on a 600-frame sequence with an 18.2 m camera path, its standard deviation from ground truth is 6 mm against 135 mm for the EKF-SLAM implementation of Williams, Klein and Reid. That filter is built on Davison's SceneLib library, so the comparison is against that implementation and not against MonoSLAM itself.

Keyframe adjustment has its own ceiling. The practical limit is about 6000 points and 150 keyframes, and global adjustment cannot keep up beyond about 100 keyframes. PTAM is not designed to close large loops. A relocalisation method runs when tracking is lost, but large loops are not closed, and the next chapter adds that.

## One feature, one pose graph

[ORB](/atlas/orb) supplies the single feature. It runs FAST-9 on a pyramid of five levels at scale factor √2, ranks candidates by Harris response and describes each with a 256-bit rBRIEF string. It is invariant to in-plane rotation only. [ORB-SLAM](/atlas/orb-slam) uses that one feature, extracted on an 8-level pyramid with scale factor 1.2, for tracking, mapping, relocalization and loop closing, in three parallel threads. A covisibility graph joins keyframes that observe at least 15 common map points, and tracking and local mapping use only the local covisible area, so their cost does not depend on the global map size.

Loop correction uses a sparser structure. Before a loop is closed the solution is so far from the optimum that bundle adjustment has convergence problems, so the system optimises a Sim(3) pose graph over an Essential Graph instead. On KITTI 09 the ORB-SLAM paper reports 48.77 m with no loop strategy, 18.82 m with bundle adjustment at 100 iterations and 8.36 m with the Essential Graph.

[ORB-SLAM2](/atlas/orb-slam2) extends the same pipeline to rectified stereo and RGB-D input by reducing stereo and depth data to close, far and monocular ORB keypoints. After the pose graph it runs full bundle adjustment in a separate thread. The ORB-SLAM paper itself concedes that direct methods are more robust to blur, low texture and high-frequency texture. A feature discards everything in the image except its descriptor, and the next chapter keeps the pixels.

## Depth and photometry replace features

[KinectFusion](/atlas/kinectfusion) replaces the feature error with a geometric one. Each frame is aligned by a coarse-to-fine point-to-plane ICP against a surface raycast from a fused truncated signed distance volume, which the paper presents, on its turntable experiment, as drift-free operation without explicit global optimisation. Point-to-point [ICP](/atlas/icp-registration) converges monotonically, but only to a local minimum (KinectFusion's approximate, linearised variant carries no convergence claim), and it is not useful when the data include a significant number of points that do not correspond to the model. The tracker also needs geometry that constrains all six degrees of freedom: a planar scene leaves three of them unconstrained.

[Lucas-Kanade](/atlas/lucas-kanade) is the photometric counterpart. It linearises the residual and solves a weighted normal equation per iteration, and convergence is guaranteed only when the initial estimate lies within the basin of attraction of the linearisation. [LSD-SLAM](/atlas/lsd-slam) tracks each frame against a keyframe's semi-dense inverse depth map with a depth-variance-normalised photometric error and joins keyframes by scale-aware sim(3) edges. It starts from a random depth map and needs translational motion to lock to a configuration. [SVO](/atlas/svo) aligns small patches photometrically, refines each feature by patch alignment with the inverse compositional Lucas-Kanade algorithm, and reports a frame rate above 300 fps on its laptop in the fast setting.

[DSO](/atlas/dso) minimises one photometric error jointly over poses, intrinsics, affine brightness parameters and per-point inverse depths in a sliding window of keyframes. Its direct model is also the one that breaks: for geometric noise above 1.5 there likely exists no state for which all residuals lie within the linearisation radius, and a standard rolling-shutter camera easily surpasses a noise level of 3. DSO's benchmarks name heavy exposure variation as a major reason LSD-SLAM and SVO failed on most sequences. The paper also states that ORB-SLAM is a full SLAM system with loop closure and relocalisation, whereas DSO is a pure odometry. None of these methods uses an inertial sensor, which the DSO paper remarks can significantly robustify initialisation.

## Inertial data enters the window

MSCKF already shows the filter form of that second sensor. [VINS-Mono](/atlas/vins-mono) is the optimisation form: it tracks corners with a KLT sparse optical-flow tracker, which is Lucas-Kanade again, and puts the visual and IMU pre-integration residuals into a tightly coupled sliding-window optimisation with marginalisation. Roll and pitch are observable from gravity, so drift accumulates only in position and yaw, and its pose graph has four degrees of freedom per vertex.

The VINS-Mono paper sorts tightly coupled visual-inertial odometry into EKF-based and graph-optimisation approaches, and places itself in the latter. It makes no performance claim against MSCKF and does not compare against it experimentally.

[ORB-SLAM3](/atlas/orb-slam3) brings the inertial sensor into the ORB pipeline with a MAP-based IMU initialisation and the Atlas of disconnected maps merged by welding bundle adjustment. On EuRoC monocular-inertial, its own Table II lists 0.043 m for ORB-SLAM3 and 0.110 m for VINS-Mono, where the VINS-Mono values were obtained by the paper's authors with the default configuration. The authors name low-texture environments as the main failure case, and they report that descriptor matching seems less robust for tracking than Lucas-Kanade. Initialisation may also fail to converge to accurate solutions in 15 s with slow motion or no roll and pitch rotation. Every one of these systems still rests on a hand-designed front end and a hand-derived update rule.

## A learned update inside bundle adjustment

[RAFT](/atlas/raft) shows the alternative in optical flow. An all-pairs 4D correlation volume is queried by a weight-tied convolutional-GRU update operator that refines a single fixed-resolution flow field. The learned operator replaces the hand-derived Taylor-approximation data term and analytic gradient-descent step of variational optical flow.

[DROID-SLAM](/atlas/droid-slam) carries that design into SLAM. It is a RAFT-style recurrent update operator whose state is camera poses and per-pixel inverse depth. A differentiable dense bundle adjustment layer solves Eq. 4 by Gauss-Newton with a Schur complement and a learned per-pixel damping. The DROID-SLAM paper reports that training without this layer makes the system unstable and prone to failure. Its EuRoC stereo average is 0.024 against 0.084 for ORB-SLAM3 in its own Table 5. The costs are stated as well: the global backend needs 24 GB on long videos, intrinsics are assumed known and no IMU is used.

The learned system therefore keeps the classical problem at its centre. Is the differentiable bundle adjustment layer what makes learned SLAM work, or only a convenient place to attach the learned update?

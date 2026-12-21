---
title: Closing the Loop with a Camera
summary: 'Guiding a robot with a camera rests on hand-eye calibration and on visual servoing, and the methods of each differ in what they must know or estimate: a calibration object or structure from motion for the first; depths, a 3-D model, a homography or one coarse depth for the second.'
tagline: Where the camera sits on the robot, and how an image error becomes a motion.
tags:
  - robotics
  - calibration
  - visual-servoing
date: '2026-12-21'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: handeye
    label: Hand-eye calibration
  - id: servoing
    label: Visual servoing
nodes:
  - id: hand-eye-calibration
    page: hand-eye-calibration
    area: handeye
    role: concept
    takeaway: 'Estimates the fixed rigid transform between a hand-mounted camera and the hand from pairs of motions, conjugated by the unknown transform as A X = X B. Variants add a second unknown (A X = Z B) or an unknown scale.'
    remark: Hand-eye calibration supplies the constant camera-to-effector transform used in the eye-in-hand Jacobian of visual servoing.
  - id: tsai-lenz-handeye
    page: tsai-lenz-handeye
    area: handeye
    role: milestone
    takeaway: 'Solves A X = X B in two stages, a modified-Rodrigues rotation and then a linear translation. The translation residual inherits any bias in the rotation. Needs three stations and non-collinear inter-station rotation axes.'
    remark: 'When the hand-eye rotation angle is pi, the rotation constraint cannot be used and an explicit branch replaces it.'
  - id: horaud-dornaika-handeye
    page: horaud-dornaika-handeye
    area: handeye
    role: milestone
    takeaway: 'Offers a closed-form unit-quaternion rotation step or a simultaneous non-linear fit of rotation and translation, plus a form M Y = M'' Y B that uses perspective matrices directly. In the paper''s simulations the joint fit is more accurate.'
    remark: On real data set 3 (classical formulation) the decoupled methods have the smaller rotation measure (0.014 and 0.036 against 0.258) while the non-linear fit has the smaller translation measure; the paper still prefers the non-linear technique.
  - id: dornaika-robot-world-handeye
    page: dornaika-robot-world-handeye
    area: handeye
    role: milestone
    takeaway: 'Solves A X = Z B for the hand-eye transform X and the robot-world transform Z together: two rotations from one 4x4 eigenproblem and then linear translations, or a 24-parameter non-linear fit.'
    remark: 'Kinematic parameters must be known, and the paper reports that kinematic errors degrade real-data results.'
  - id: daniilidis-dual-quaternion-handeye
    page: daniilidis-dual-quaternion-handeye
    area: handeye
    role: milestone
    takeaway: 'Solves rotation and translation jointly in one stage: an SVD null space of a 6M x 8 system plus a quadratic for the dual-quaternion constraints. Needs M >= 2 motion pairs with non-parallel screw axes.'
    remark: 'The method degenerates when all motions share a common screw axis (planar or pure-rotation trajectories), where the null space grows beyond two dimensions.'
  - id: andreff-sfm-handeye
    page: andreff-sfm-handeye
    area: handeye
    role: milestone
    takeaway: 'Needs no calibration target: camera motions come from structure-from-motion and carry one unknown global scale, estimated with the transform by a linear Kronecker-product system. Requires calibrated intrinsics and known end-effector motions.'
    remark: In Experiment 1 the SfM variant has a translation error of 0.322 against 0.018 to 0.149 for the four pose-based methods; the paper evaluates it in only two real experiments.
  - id: visual-servoing
    page: visual-servoing
    area: servoing
    role: concept
    takeaway: 'Regulates an error between current and desired visual features, with the controller outputting a camera velocity through the interaction matrix. Schemes differ in what they need: depth, a 3-D model, a partial pose, or only a desired image and one coarse depth.'
    remark: 'Chaumette and Hutchinson summarise IBVS with a monocular camera as robust to calibration error and image noise but unreliable for large displacements, and PBVS as sensitive to pose error.'
  - id: image-based-visual-servoing
    page: image-based-visual-servoing
    area: servoing
    role: milestone
    takeaway: 'Regulates image-feature error with the pseudoinverse of the interaction matrix. The matrix depends on point depth, which is unknown during servoing, so a model (here the constant matrix at the goal) replaces it. Convergence is local.'
    remark: 'With more than six feature rows, configurations whose error lies in the kernel of the model pseudoinverse are local minima.'
  - id: hybrid-2-5d-visual-servoing
    page: hybrid-2-5d-visual-servoing
    area: servoing
    role: milestone
    takeaway: 'Takes the rotation from a plane homography and regulates it with the extended image coordinates of one reference point, giving a block-triangular interaction matrix and no 3-D model. Needs a homography estimate each iteration, with at least 8 points if the target is not planar.'
    remark: Local asymptotic stability under intrinsic-calibration error holds exactly when the ratios of estimated to true pixel lengths and of estimated to true d* are positive.
  - id: photometric-visual-servoing
    page: photometric-visual-servoing
    area: servoing
    role: milestone
    takeaway: 'Uses the luminance of every pixel as the feature vector, with an analytic interaction matrix that needs only one coarse depth Z* for all pixels. Only local convergence is established; its luminance-constancy form assumes Lambertian scenes and a light fixed to the scene.'
    remark: 'In the paper''s experiments Z* = 80 cm, and convergence was also obtained on a non-planar scene with a tower about 30 cm high.'
  - id: q-tolerance
    question: Which calibration and depth errors can a servo loop absorb before it stops converging?
    area: servoing
    role: question
edges:
  - from: hand-eye-calibration
    to: tsai-lenz-handeye
    type: prerequisite
    label: the AX = XB problem
  - from: hand-eye-calibration
    to: andreff-sfm-handeye
    type: prerequisite
    label: unknown-scale variant
  - from: tsai-lenz-handeye
    to: daniilidis-dual-quaternion-handeye
    type: contrast
    label: two stages vs one
  - from: tsai-lenz-handeye
    to: horaud-dornaika-handeye
    type: contrast
    label: decoupled vs joint fit
  - from: horaud-dornaika-handeye
    to: dornaika-robot-world-handeye
    type: bridge
    label: adds robot-world Z
  - from: andreff-sfm-handeye
    to: tsai-lenz-handeye
    type: contrast
    label: target-free variant
  - from: hand-eye-calibration
    to: visual-servoing
    type: bridge
    label: camera-to-effector
  - from: visual-servoing
    to: image-based-visual-servoing
    type: prerequisite
  - from: visual-servoing
    to: hybrid-2-5d-visual-servoing
    type: prerequisite
  - from: visual-servoing
    to: photometric-visual-servoing
    type: prerequisite
  - from: image-based-visual-servoing
    to: hybrid-2-5d-visual-servoing
    type: contrast
    label: less 3-D vs wider basin
  - from: photometric-visual-servoing
    to: q-tolerance
    type: bridge
    label: open question
lenses:
  - id: overview
    title: Overview
    coords:
      tsai-lenz-handeye:
        - 0.72
        - 0
      hand-eye-calibration:
        - 1.87
        - 0
      horaud-dornaika-handeye:
        - 3.02
        - 0
      dornaika-robot-world-handeye:
        - 4.25
        - 0
      daniilidis-dual-quaternion-handeye:
        - 5.26
        - 0
      andreff-sfm-handeye:
        - 6.26
        - 0
      image-based-visual-servoing:
        - 1.44
        - 1
      hybrid-2-5d-visual-servoing:
        - 5.04
        - 1
      visual-servoing:
        - 7.85
        - 1
      photometric-visual-servoing:
        - 9.94
        - 1
      q-tolerance:
        - 11.09
        - 1
  - id: needs-3d
    title: 3-D knowledge required
    coords:
      hand-eye-calibration:
        - 1.87
        - 0
      tsai-lenz-handeye:
        - 0.72
        - 1
      daniilidis-dual-quaternion-handeye:
        - 5.26
        - 1
      horaud-dornaika-handeye:
        - 3.02
        - 1
      dornaika-robot-world-handeye:
        - 4.25
        - 1
      andreff-sfm-handeye:
        - 6.26
        - 1
      visual-servoing:
        - 7.85
        - 3
      photometric-visual-servoing:
        - 9.94
        - 4
      image-based-visual-servoing:
        - 1.44
        - 4
      hybrid-2-5d-visual-servoing:
        - 5.04
        - 4
      q-tolerance:
        - 11.09
        - 4
steps:
  - title: The camera and the hand
    anchor: the-camera-and-the-hand
    claim: 'Two problems share the loop: hand-eye calibration fixes where the camera sits on the effector, and visual servoing regulates a feature error; the first supplies the constant camera-to-effector transform that the eye-in-hand Jacobian of the second uses.'
    focus:
      - hand-eye-calibration
      - visual-servoing
  - title: Two stages or one
    anchor: two-stages-or-one
    claim: 'Tsai-Lenz solves rotation first and translation second, so the translation residual inherits any bias in the rotation; Daniilidis solves both jointly from one SVD null space plus a quadratic. Each needs two motion pairs, with non-collinear rotation axes for Tsai-Lenz and non-parallel screw axes for Daniilidis.'
    focus:
      - tsai-lenz-handeye
      - daniilidis-dual-quaternion-handeye
  - title: Joint fits and a second unknown
    anchor: joint-fits-and-a-second-unknown
    claim: 'Horaud and Dornaika attribute a bias to decoupling and fit rotation and translation together, yet their real data are mixed; the robot-world extension adds a second unknown, needs known kinematic parameters, and reports that kinematic errors degrade its real-data results.'
    focus:
      - horaud-dornaika-handeye
      - dornaika-robot-world-handeye
  - title: Dropping the target
    anchor: dropping-the-target
    claim: 'Andreff''s variant removes the calibration target by taking camera motions from structure-from-motion, after which translations carry one unknown global scale, estimated with the transform; in Experiment 1 its translation error is the largest of five methods, in Experiment 2 it lies between those of two pose-based methods.'
    focus:
      - andreff-sfm-handeye
      - hand-eye-calibration
  - title: Servoing on image features
    anchor: servoing-on-image-features
    claim: Image-based servoing needs no 3-D model of the object, but its interaction matrix depends on point depths; the constant goal matrix needs only the desired depths and is computed once, and convergence is local, with the sufficient positivity condition often holding only near the goal.
    focus:
      - visual-servoing
      - image-based-visual-servoing
  - title: 'Less 3-D knowledge, more estimation'
    anchor: less-3-d-knowledge-more-estimation
    claim: 'The 2 1/2 D scheme needs a homography estimate each iteration, which Malis et al. report makes it more sensitive to image noise, and they report a larger convergence domain from experiments; photometric servoing drops feature extraction and needs one coarse depth. How much error such loops tolerate remains open.'
    focus:
      - hybrid-2-5d-visual-servoing
      - photometric-visual-servoing
      - q-tolerance
---

## The camera and the hand

[Visual Servoing](/atlas/visual-servoing) uses visual measurements in the feedback loop of a robot, so that the pose of a camera relative to a target is driven to a desired value. The task is posed as the regulation of an error between the current visual features and their desired values. The controller outputs a camera velocity, and the interaction matrix relates the feature velocity to that camera velocity.

[Hand-Eye Calibration](/atlas/hand-eye-calibration) estimates where the camera sits on the robot hand. The unknown is the fixed rigid transform between a camera mounted on a robot hand and the hand's own frame. The data are pairs of motions: the hand motion $B$ comes from the robot's kinematics, and the camera motion $A$ comes either from calibrating the camera against a fixed calibration object at each station or, in the structure-from-motion variant, from images of an unknown scene. [Zhang's planar calibration](/atlas/zhang-planar-calibration), for instance, recovers per-view extrinsics from a planar pattern. Because the camera is rigid with the hand, the two motions are conjugated by the unknown transform $X$, which gives $AX = XB$.

The two problems meet in one place: hand-eye calibration supplies the constant camera-to-effector transform used in the eye-in-hand Jacobian of visual servoing. Each side offers several methods, and they differ in what they must know about the 3-D scene. On the calibration side the oldest solver splits the equation into two stages, and that split has a consequence for the estimate.

## Two stages or one

[Tsai-Lenz](/atlas/tsai-lenz-handeye) solves $AX = XB$ in two stages. A modified Rodrigues vector carries the rotation, and a linear least-squares solve then gives the translation. The method needs three stations, which is two motion pairs, with inter-station rotation axes that are not collinear across pairs. The rotation stage is independent of the translation, but the reverse does not hold: the translation equation uses the estimated rotation, so the residual on the translation inherits any bias in the rotation. A second case needs special handling. When the hand-eye rotation angle is $\pi$, the rotation constraint cannot be used, and an explicit branch replaces it.

The [Daniilidis dual-quaternion method](/atlas/daniilidis-dual-quaternion-handeye) removes the sequential structure. It is a one-stage method that solves rotation and translation jointly, from the SVD null space of a $6M \times 8$ system plus a quadratic for the dual-quaternion constraints. It needs $M \ge 2$ motion pairs with non-parallel screw axes, and it degenerates when all motions share a common screw axis, where the null space grows beyond two dimensions.

Tsai-Lenz asks for non-collinear rotation axes and Daniilidis for non-parallel screw axes. Whether solving jointly pays off in accuracy is an empirical matter, and the next two methods bring data to it.

## Joint fits and a second unknown

[Horaud-Dornaika](/atlas/horaud-dornaika-handeye) offers two solvers for the same problem, both with the rotation as a unit quaternion. The closed-form variant takes the eigenvector of a $4 \times 4$ matrix for its smallest eigenvalue and then solves for the translation linearly. The joint variant minimises over the quaternion and the translation together, with a penalty weight of $2 \times 10^6$ on the quaternion norm and Levenberg-Marquardt as the optimiser. The authors could not solve the joint problem in closed form. A second formulation, $MY = M'YB$, uses the $3 \times 4$ perspective matrices directly.

In the paper's simulations, Tsai-Lenz and the closed form behave almost identically, and the non-linear method is more accurate in all situations. The authors attribute this to a bias from decoupling rotation and translation. The real data are less clear-cut. In data set 3, with the classical formulation, the decoupled methods have the smaller rotation measure, 0.014 and 0.036 against 0.258, while the non-linear method has the smaller translation measure, 0.058 against 0.23 and 0.223. The authors attribute this to an imperfectly calibrated kinematic chain, and the paper still prefers the non-linear technique.

[Dornaika-Horaud](/atlas/dornaika-robot-world-handeye) adds a second unknown. The equation $AX = ZB$ asks for the hand-eye transform $X$ and the robot-world transform $Z$ together. Two rotations come from one eigenproblem of a $4 \times 4$ matrix and the translations then follow linearly, and a 24-parameter non-linear fit, initialised from the closed-form or linear solution, can refine all unknowns together. This formulation requires the kinematic parameters to be known, and the paper reports that kinematic errors degrade the real-data results. In every method so far, the camera must observe a calibration object at each station.

## Dropping the target

[Andreff's structure-from-motion method](/atlas/andreff-sfm-handeye) removes that requirement. Camera motions come from multi-frame Euclidean structure from motion on an unknown scene, and no calibration rig is used. The price is that translations are recovered only up to one global scale $\lambda$, shared by the whole sequence, so $\lambda$ joins $R_x$ and $t_x$ as an unknown. A null space of a Kronecker-product system gives $R_x$ after a determinant correction and an orthogonalisation, and a linear least-squares solve then gives $(t_x, \lambda)$. The authors avoid a one-step solution because it may depend on the physical unit of the translation and does not guarantee an orthogonal $R_x$.

The method needs calibrated intrinsics and known end-effector motions, and it needs one consistent reconstruction over the whole sequence. The reconstruction they use requires the same points to be tracked from the first image to the last, which they call a hard constraint. The structure-from-motion variant is evaluated only in two real-data experiments. In Experiment 1 its translation error is 0.322, against 0.018 to 0.149 for the four pose-based methods. In Experiment 2 its translation error of 0.20 lies between 0.17 and 0.22 for two of those methods.

The authors call the lower accuracy of self-calibration acceptable in the context of visual servoing. That is the setting where the transform is used, and there the question of what must be known about the scene reappears inside the control law.

## Servoing on image features

[Image-based visual servoing](/atlas/image-based-visual-servoing) regulates the error between current and desired image features, and it needs no 3-D model of the object. Its interaction matrix still depends on 3-D information. For an image point the translational columns scale with $1/z$, so the matrix depends on a depth that is unknown during servoing. The controller therefore uses a model of the matrix, here the constant matrix at the goal, which needs only the desired depth of each point and is computed once.

Convergence is local. The positivity condition is sufficient and not necessary, and with the constant goal matrix it often holds only near the goal. With more than six feature rows, configurations whose error lies in the kernel of the model pseudoinverse are local minima. Features may also leave the field of view. For a rotation of $180^\circ$ about the optical axis no rotation is commanded at all.

Position-based servoing makes the opposite choice. It takes the camera pose from [pose estimation](/atlas/pose-estimation), so it needs the intrinsics and a 3-D object model, and the noise of the pose estimate enters both the error and the interaction matrix. Chaumette and Hutchinson summarise the trade-off without a definitive answer: image-based servoing with a monocular camera is robust to calibration error and image noise but unreliable for large displacements, and position-based servoing is sensitive to pose error.

## Less 3-D knowledge, more estimation

[2 1/2 D visual servoing](/atlas/hybrid-2-5d-visual-servoing) takes a different route and obtains the rotation from a plane [homography](/atlas/homography). The rotation between the current and desired views is recovered from the homography and regulated directly, together with the extended image coordinates of one reference point. The interaction matrix is block-triangular and the angular velocity is $-\lambda\,\theta\mathbf u$, independent of the translation. No 3-D model is needed, but a homography must be estimated at each iteration, from at least four coplanar points or from eight points if the target is not planar, and a rough value of the distance $d^*$ is needed. Under intrinsic-calibration error the analysis is closed-form because the matrix is triangular. Local asymptotic stability holds exactly when the ratios of estimated to true pixel lengths and of estimated to true $d^*$ are positive. A hand-eye error is handled experimentally. Malis et al. report that 2 1/2 D is more sensitive to image noise than image-based servoing, because it adds an estimation step, and that it has the larger convergence domain.

[Photometric visual servoing](/atlas/photometric-visual-servoing) moves the other way and drops feature extraction altogether. The feature vector is the luminance of every pixel, the interaction matrix of each pixel is $-\nabla I^\top$ times the point matrix, and a single coarse constant depth $Z^*$ serves for all pixels. No tracking or matching is required. In the paper's experiments $Z^* = 80$ cm, and convergence was also obtained on a non-planar scene with a tower about 30 cm high. The luminance-constancy form is valid for Lambertian scenes with a light source that is motionless with respect to the scene, and only local convergence is established.

Each scheme thus substitutes an approximation for 3-D knowledge: a constant matrix, a homography estimate, or one coarse depth. Which calibration and depth errors can a servo loop absorb before it stops converging?

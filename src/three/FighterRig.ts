import * as THREE from 'three';
import {
  BoneName,
  FighterArchetype,
  FighterRuntime,
  RigPose,
} from '../types/fighting';
import {
  BARON_IDLE_POSE,
  CROUCH_POSE,
  getHitReactionPose,
  GUARD_POSE,
  KAI_IDLE_POSE,
  KNOCKDOWN_POSE,
  VICTORY_POSE,
} from '../engine/moves';
import {
  CLAY_PALETTE,
  createClayToonMaterial,
  createOutlinedMesh,
} from './toonMaterials';
import {
  createBaronTorsoGeometry,
  createBaronVestPlacket,
  createBootGeometry,
  createCargoPocketGeometry,
  createFingerSegmentGeometry,
  createForearmGeometry,
  createHairLockGeometry,
  createKaiTorsoGeometry,
  createMustacheGeometry,
  createOpenVestShellGeometry,
  createPalmGeometry,
  createRolledSleeveGeometry,
  createSculptedHead,
  createSculptedLoft,
  createShinGeometry,
  createThighGeometry,
  createUpperArmGeometry,
  createWristWrapGeometry,
} from './sculptedMeshes';

interface HandRig {
  group: THREE.Group;
  fingers: THREE.Group[];
  thumb: THREE.Group;
  openValue: number;
}

export class FighterRig {
  public readonly group: THREE.Group;
  public readonly archetype: FighterArchetype;
  private readonly bones: Record<BoneName, THREE.Group>;
  private readonly handL: HandRig;
  private readonly handR: HandRig;

  // Secondary spring-motion garment pivots
  private readonly vestBackPivot: THREE.Group | null = null;
  private readonly vestLapelL: THREE.Group | null = null;
  private readonly vestLapelR: THREE.Group | null = null;
  private vestSpringAngle = 0;
  private vestSpringVel = 0;
  private prevWorldX = 0;

  // Track smoothed current bone transforms for silky blending
  private readonly curRot: Record<BoneName, THREE.Euler> = {} as Record<BoneName, THREE.Euler>;
  private readonly curPos: Record<BoneName, THREE.Vector3> = {} as Record<BoneName, THREE.Vector3>;
  private readonly restPos: Record<BoneName, THREE.Vector3> = {} as Record<BoneName, THREE.Vector3>;

  private readonly tmpVec = new THREE.Vector3();

  constructor(archetype: FighterArchetype) {
    this.archetype = archetype;
    this.group = new THREE.Group();

    const boneNames: BoneName[] = [
      'root',
      'pelvis',
      'spineLower',
      'spineUpper',
      'chest',
      'neck',
      'head',
      'clavicleL',
      'upperArmL',
      'forearmL',
      'handL',
      'clavicleR',
      'upperArmR',
      'forearmR',
      'handR',
      'thighL',
      'shinL',
      'footL',
      'thighR',
      'shinR',
      'footR',
    ];

    this.bones = {} as Record<BoneName, THREE.Group>;
    for (const name of boneNames) {
      const g = new THREE.Group();
      g.name = name;
      this.bones[name] = g;
      this.curRot[name] = new THREE.Euler(0, 0, 0, 'XYZ');
      this.curPos[name] = new THREE.Vector3();
      this.restPos[name] = new THREE.Vector3();
    }

    const isBaron = archetype === 'baron';
    const bulk = isBaron ? 1.18 : 1.0;
    const armLenUpper = isBaron ? 0.30 : 0.29;
    const armLenFore = isBaron ? 0.27 : 0.265;
    const thighLen = isBaron ? 0.43 : 0.44;
    const shinLen = isBaron ? 0.42 : 0.43;

    // Materials (monochrome matte clay palette)
    const matSkin = createClayToonMaterial(isBaron ? CLAY_PALETTE.skinBaron : CLAY_PALETTE.skin, {
      rimIntensity: 0.16,
    });
    const matVest = createClayToonMaterial(isBaron ? CLAY_PALETTE.vestBaron : CLAY_PALETTE.vestKai, {
      doubleSide: true,
      rimIntensity: 0.14,
    });
    const matShirt = createClayToonMaterial(CLAY_PALETTE.shirtKai, { rimIntensity: 0.12 });
    const matPants = createClayToonMaterial(isBaron ? CLAY_PALETTE.pantsBaron : CLAY_PALETTE.pantsKai, {
      rimIntensity: 0.12,
    });
    const matWraps = createClayToonMaterial(CLAY_PALETTE.wraps, { rimIntensity: 0.18 });
    const matHair = createClayToonMaterial(CLAY_PALETTE.hairKai, { rimIntensity: 0.15 });
    const matDarkDetail = createClayToonMaterial(CLAY_PALETTE.mustache, { rimIntensity: 0.06 });
    const matButtons = createClayToonMaterial(CLAY_PALETTE.buttons, { rimIntensity: 0.04 });
    const matBoots = createClayToonMaterial(CLAY_PALETTE.boots, { rimIntensity: 0.10 });

    // Hierarchy assembly
    this.group.add(this.bones.root);

    // Pelvis height calibrated so boots sit cleanly on floor y=0 in stance
    this.setRestPos('root', 0, 0, 0);
    this.setRestPos('pelvis', 0, 1.005, 0);
    this.bones.root.add(this.bones.pelvis);

    // Pelvis mesh (sculpted hip block bridging trousers)
    const pelvisGeo = createSculptedLoft(
      [
        { y: -0.09, rx: 0.16 * bulk, rz: 0.118 * bulk, power: 2.3 },
        { y: 0.03, rx: 0.168 * bulk, rz: 0.125 * bulk, power: 2.3 },
      ],
      18
    );
    const pelvisMesh = createOutlinedMesh(pelvisGeo, matPants, 0.006);
    this.bones.pelvis.add(pelvisMesh);

    // Spine chain
    this.setRestPos('spineLower', 0, 0.02, 0);
    this.bones.pelvis.add(this.bones.spineLower);

    this.setRestPos('spineUpper', 0, 0.16, 0);
    this.bones.spineLower.add(this.bones.spineUpper);

    this.setRestPos('chest', 0, 0.14, 0);
    this.bones.spineUpper.add(this.bones.chest);

    // Main Torso Mesh mounted on spineLower
    const torsoGeo = isBaron ? createBaronTorsoGeometry() : createKaiTorsoGeometry();
    const torsoMesh = createOutlinedMesh(
      torsoGeo,
      isBaron ? matVest : matShirt,
      0.007
    );
    this.bones.spineLower.add(torsoMesh);

    // Character-specific Torso Clothing Details
    if (isBaron) {
      // Baron's buttoned waistcoat front plackets & 4 charcoal buttons + V-neck collar skin
      const leftPlacket = createOutlinedMesh(createBaronVestPlacket('left'), matVest, 0.005);
      const rightPlacket = createOutlinedMesh(createBaronVestPlacket('right'), matVest, 0.005);
      this.bones.spineLower.add(leftPlacket, rightPlacket);

      // Subtle V-neck chest skin wedge at upper collar
      const vNeckGeo = new THREE.ConeGeometry(0.068, 0.16, 12);
      vNeckGeo.rotateX(Math.PI);
      const vNeck = createOutlinedMesh(vNeckGeo, matSkin, 0.003);
      vNeck.position.set(0, 0.39, 0.145);
      vNeck.scale.set(1.1, 1.0, 0.48);
      this.bones.spineLower.add(vNeck);

      // 4 Waistcoat buttons down center front (matching Screenshot 2!)
      const btnGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10);
      btnGeo.rotateX(Math.PI / 2);
      const buttonYPositions = [0.055, 0.125, 0.195, 0.265];
      for (const by of buttonYPositions) {
        const btn = createOutlinedMesh(btnGeo, matButtons, 0.0025);
        btn.position.set(0, by, 0.196);
        this.bones.spineLower.add(btn);
      }

      // Belt & waist seam
      const beltGeo = createSculptedLoft(
        [
          { y: -0.022, rx: 0.184, rz: 0.138, oz: 0.006, power: 2.35 },
          { y: 0.022, rx: 0.184, rz: 0.138, oz: 0.006, power: 2.35 },
        ],
        20
      );
      const belt = createOutlinedMesh(beltGeo, matDarkDetail, 0.004);
      belt.position.set(0, 0.01, 0);
      this.bones.spineLower.add(belt);
    } else {
      // Kai's iconic open sleeveless street vest with dynamic flared back & lapels!
      const backPivot = new THREE.Group();
      backPivot.position.set(0, 0.44, -0.01);
      const backMesh = createOutlinedMesh(createOpenVestShellGeometry('back'), matVest, 0.006);
      backMesh.position.set(0, -0.44, 0.01);
      backPivot.add(backMesh);
      this.bones.spineLower.add(backPivot);
      this.vestBackPivot = backPivot;

      const lapelL = new THREE.Group();
      const lapelLMesh = createOutlinedMesh(createOpenVestShellGeometry('left'), matVest, 0.005);
      lapelL.add(lapelLMesh);
      this.bones.spineLower.add(lapelL);
      this.vestLapelL = lapelL;

      const lapelR = new THREE.Group();
      const lapelRMesh = createOutlinedMesh(createOpenVestShellGeometry('right'), matVest, 0.005);
      lapelR.add(lapelRMesh);
      this.bones.spineLower.add(lapelR);
      this.vestLapelR = lapelR;

      // Raised collar ring around Kai's neck/shoulders
      const collarGeo = createSculptedLoft(
        [
          { y: 0.43, rx: 0.155, rz: 0.126, oz: -0.004, power: 2.1 },
          { y: 0.495, rx: 0.145, rz: 0.120, oz: -0.010, power: 2.1 },
        ],
        18
      );
      const collar = createOutlinedMesh(collarGeo, matVest, 0.005);
      this.bones.spineLower.add(collar);
    }

    // Neck & Head
    this.setRestPos('neck', 0, 0.19, 0.0);
    this.bones.chest.add(this.bones.neck);

    const neckGeo = createSculptedLoft(
      [
        { y: -0.03, rx: 0.068 * (isBaron ? 1.15 : 0.96), rz: 0.068 * (isBaron ? 1.15 : 0.96) },
        { y: 0.08, rx: 0.058 * (isBaron ? 1.15 : 0.95), rz: 0.060 * (isBaron ? 1.15 : 0.95) },
      ],
      14
    );
    const neckMesh = createOutlinedMesh(neckGeo, matSkin, 0.005);
    this.bones.neck.add(neckMesh);

    this.setRestPos('head', 0, 0.065, 0.008);
    this.bones.neck.add(this.bones.head);

    const headGeo = createSculptedHead(isBaron);
    const headMesh = createOutlinedMesh(headGeo, matSkin, 0.006);
    headMesh.scale.setScalar(isBaron ? 1.05 : 0.98);
    this.bones.head.add(headMesh);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.026, 10, 8);
    earGeo.scale(0.45, 1.15, 0.78);
    const earL = createOutlinedMesh(earGeo, matSkin, 0.004);
    earL.position.set(isBaron ? 0.115 : 0.102, 0.118, -0.008);
    const earR = createOutlinedMesh(earGeo, matSkin, 0.004);
    earR.position.set(isBaron ? -0.115 : -0.102, 0.118, -0.008);
    this.bones.head.add(earL, earR);

    // Subtle stern brow shadow / eyes
    const eyeSocketGeo = new THREE.BoxGeometry(0.022, 0.009, 0.012);
    const eyeL = new THREE.Mesh(eyeSocketGeo, matDarkDetail);
    eyeL.position.set(0.036, 0.132, 0.116);
    eyeL.rotation.z = -0.12;
    const eyeR = new THREE.Mesh(eyeSocketGeo, matDarkDetail);
    eyeR.position.set(-0.036, 0.132, 0.116);
    eyeR.rotation.z = 0.12;
    this.bones.head.add(eyeL, eyeR);

    if (isBaron) {
      // Baron's iconic thick handlebar mustache (Screenshot 2!)
      const stacheGeo = createMustacheGeometry();
      const stacheMesh = createOutlinedMesh(stacheGeo, matDarkDetail, 0.003);
      stacheMesh.position.set(0, 0.078, 0.126);
      this.bones.head.add(stacheMesh);

      // Subtle brow furrow crease
      const browGeo = new THREE.BoxGeometry(0.082, 0.012, 0.016);
      const brow = new THREE.Mesh(browGeo, matSkin);
      brow.position.set(0, 0.148, 0.124);
      this.bones.head.add(brow);
    } else {
      // Kai's swept spiky pompadour-quiff hair locks! (Screenshots 2 & 3!)
      const hairGroup = new THREE.Group();
      hairGroup.position.set(0, 0.18, 0.01);

      // Base hair cap over crown & back
      const capGeo = new THREE.SphereGeometry(0.116, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
      capGeo.scale(0.92, 1.05, 1.08);
      const capMesh = createOutlinedMesh(capGeo, matHair, 0.005);
      capMesh.position.set(0, -0.035, -0.018);
      capMesh.rotation.x = -0.25;
      hairGroup.add(capMesh);

      // Sculpted spiky overlapping locks sweeping up & backward
      const spikes: Array<{
        pos: [number, number, number];
        rot: [number, number, number];
        len: number;
        w: number;
        curve: number;
      }> = [
        // Front pompadour wave spikes
        { pos: [0.0, 0.038, 0.075], rot: [-0.55, 0.05, 0.0], len: 0.125, w: 0.042, curve: 0.055 },
        { pos: [-0.035, 0.035, 0.065], rot: [-0.52, 0.22, -0.18], len: 0.115, w: 0.036, curve: 0.048 },
        { pos: [0.035, 0.035, 0.065], rot: [-0.52, -0.22, 0.18], len: 0.115, w: 0.036, curve: 0.048 },
        // Crown crest spikes
        { pos: [0.0, 0.058, 0.018], rot: [-0.88, 0.0, 0.0], len: 0.13, w: 0.045, curve: 0.05 },
        { pos: [-0.048, 0.046, 0.012], rot: [-0.82, 0.28, -0.28], len: 0.11, w: 0.034, curve: 0.045 },
        { pos: [0.048, 0.046, 0.012], rot: [-0.82, -0.28, 0.28], len: 0.11, w: 0.034, curve: 0.045 },
        // Sideburns / temple sweep
        { pos: [-0.088, 0.005, 0.015], rot: [-1.10, 0.42, -0.52], len: 0.095, w: 0.028, curve: 0.032 },
        { pos: [0.088, 0.005, 0.015], rot: [-1.10, -0.42, 0.52], len: 0.095, w: 0.028, curve: 0.032 },
        // Back neck spikes
        { pos: [0.0, 0.025, -0.065], rot: [-1.35, 0.0, 0.0], len: 0.105, w: 0.042, curve: 0.025 },
        { pos: [-0.045, 0.018, -0.058], rot: [-1.28, 0.30, -0.22], len: 0.095, w: 0.034, curve: 0.025 },
        { pos: [0.045, 0.018, -0.058], rot: [-1.28, -0.30, 0.22], len: 0.095, w: 0.034, curve: 0.025 },
      ];

      for (const sp of spikes) {
        const sGeo = createHairLockGeometry(sp.len, sp.w, sp.curve);
        const sMesh = createOutlinedMesh(sGeo, matHair, 0.0045);
        sMesh.position.set(...sp.pos);
        sMesh.rotation.set(...sp.rot);
        hairGroup.add(sMesh);
      }

      this.bones.head.add(hairGroup);
    }

    // =====================================================
    // ARMS & ARTICULATED HANDS
    // =====================================================
    const shoulderX = isBaron ? 0.228 : 0.202;
    const shoulderY = 0.14;

    const buildArm = (side: 'L' | 'R'): HandRig => {
      const sign = side === 'L' ? 1 : -1;
      const clav = side === 'L' ? this.bones.clavicleL : this.bones.clavicleR;
      const upper = side === 'L' ? this.bones.upperArmL : this.bones.upperArmR;
      const fore = side === 'L' ? this.bones.forearmL : this.bones.forearmR;
      const handBone = side === 'L' ? this.bones.handL : this.bones.handR;

      this.setRestPos(clav.name as BoneName, sign * 0.06, shoulderY, 0);
      this.bones.chest.add(clav);

      this.setRestPos(upper.name as BoneName, sign * (shoulderX - 0.06), -0.01, 0);
      clav.add(upper);

      // Deltoid cap
      const deltGeo = new THREE.SphereGeometry(0.078 * bulk, 16, 12);
      const deltMesh = createOutlinedMesh(
        deltGeo,
        isBaron ? matVest : matSkin,
        0.0055
      );
      deltMesh.position.set(0, -0.02, 0);
      upper.add(deltMesh);

      // Upper arm
      const upperGeo = createUpperArmGeometry(armLenUpper, bulk);
      const upperMesh = createOutlinedMesh(upperGeo, matSkin, 0.0055);
      upper.add(upperMesh);

      // Baron's rolled shirt sleeve cuff
      if (isBaron) {
        const sleeveGeo = createRolledSleeveGeometry(armLenUpper, bulk);
        const sleeveMesh = createOutlinedMesh(sleeveGeo, matVest, 0.0055);
        upper.add(sleeveMesh);
      }

      // Elbow sphere cap
      const elbowGeo = new THREE.SphereGeometry(0.052 * bulk, 12, 10);
      const elbowMesh = createOutlinedMesh(elbowGeo, matSkin, 0.0045);
      elbowMesh.position.set(0, -armLenUpper, 0);
      upper.add(elbowMesh);

      // Forearm
      this.setRestPos(fore.name as BoneName, 0, -armLenUpper, 0);
      upper.add(fore);

      const foreGeo = createForearmGeometry(armLenFore, bulk);
      const foreMesh = createOutlinedMesh(foreGeo, matSkin, 0.0055);
      fore.add(foreMesh);

      // Kai's taped forearm/wrist wraps
      if (!isBaron) {
        const wrapGeo = createWristWrapGeometry(armLenFore, bulk);
        const wrapMesh = createOutlinedMesh(wrapGeo, matWraps, 0.005);
        fore.add(wrapMesh);
      }

      // Hand
      this.setRestPos(handBone.name as BoneName, 0, -armLenFore, 0);
      fore.add(handBone);

      const handScale = isBaron ? 1.12 : 1.04;
      const handMat = isBaron ? matSkin : matWraps;
      const palmMesh = createOutlinedMesh(createPalmGeometry(handScale), handMat, 0.0045);
      handBone.add(palmMesh);

      // Articulated 4 fingers + thumb
      const fingers: THREE.Group[] = [];
      const fingerOffsets = [-0.027, -0.009, 0.009, 0.027];
      const fingerLengths = [0.048, 0.054, 0.050, 0.041];

      for (let f = 0; f < 4; f++) {
        const fPivot = new THREE.Group();
        fPivot.position.set(fingerOffsets[f] * handScale * sign, -0.068 * handScale, 0.003);
        const fGeo = createFingerSegmentGeometry(fingerLengths[f] * handScale, 0.0115 * handScale);
        const fMesh = createOutlinedMesh(fGeo, handMat, 0.003);
        fPivot.add(fMesh);
        handBone.add(fPivot);
        fingers.push(fPivot);
      }

      const thumbPivot = new THREE.Group();
      thumbPivot.position.set(sign * 0.038 * handScale, -0.028 * handScale, 0.014 * handScale);
      const thumbGeo = createFingerSegmentGeometry(0.044 * handScale, 0.0125 * handScale);
      const thumbMesh = createOutlinedMesh(thumbGeo, handMat, 0.003);
      thumbPivot.add(thumbMesh);
      handBone.add(thumbPivot);

      return { group: handBone, fingers, thumb: thumbPivot, openValue: 0 };
    };

    this.handL = buildArm('L');
    this.handR = buildArm('R');

    // =====================================================
    // LEGS & COMBAT BOOTS
    // =====================================================
    const hipX = isBaron ? 0.112 : 0.102;
    const baggy = !isBaron;

    const buildLeg = (side: 'L' | 'R') => {
      const sign = side === 'L' ? 1 : -1;
      const thigh = side === 'L' ? this.bones.thighL : this.bones.thighR;
      const shin = side === 'L' ? this.bones.shinL : this.bones.shinR;
      const foot = side === 'L' ? this.bones.footL : this.bones.footR;

      this.setRestPos(thigh.name as BoneName, sign * hipX, -0.03, 0);
      this.bones.pelvis.add(thigh);

      const thighGeo = createThighGeometry(thighLen, bulk, baggy);
      const thighMesh = createOutlinedMesh(thighGeo, matPants, 0.006);
      thigh.add(thighMesh);

      // Kai's cargo pocket on outer thighs! (Clearly visible in Image 2!)
      if (!isBaron) {
        const pocketGeo = createCargoPocketGeometry();
        const pocketMesh = createOutlinedMesh(pocketGeo, matPants, 0.0045);
        pocketMesh.position.set(sign * 0.092, -thighLen * 0.48, 0.005);
        pocketMesh.rotation.y = sign * Math.PI * 0.5;
        thigh.add(pocketMesh);

        // Pocket top flap
        const flapGeo = new THREE.BoxGeometry(0.104, 0.028, 0.026);
        const flapMesh = createOutlinedMesh(flapGeo, matPants, 0.003);
        flapMesh.position.set(sign * 0.095, -thighLen * 0.48 + 0.048, 0.005);
        flapMesh.rotation.y = sign * Math.PI * 0.5;
        thigh.add(flapMesh);
      }

      // Knee sphere bridge
      const kneeGeo = new THREE.SphereGeometry(0.068 * bulk, 12, 10);
      const kneeMesh = createOutlinedMesh(kneeGeo, matPants, 0.005);
      kneeMesh.position.set(0, -thighLen, 0);
      thigh.add(kneeMesh);

      this.setRestPos(shin.name as BoneName, 0, -thighLen, 0);
      thigh.add(shin);

      const shinGeo = createShinGeometry(shinLen, bulk, baggy);
      const shinMesh = createOutlinedMesh(shinGeo, matPants, 0.006);
      shin.add(shinMesh);

      this.setRestPos(foot.name as BoneName, 0, -shinLen, 0);
      shin.add(foot);

      const bootGeo = createBootGeometry(isBaron ? 1.06 : 1.0);
      const bootMesh = createOutlinedMesh(bootGeo, matBoots, 0.0055);
      foot.add(bootMesh);
    };

    buildLeg('L');
    buildLeg('R');

    // Initialize default stance pose immediately
    this.applyImmediatePose(isBaron ? BARON_IDLE_POSE : KAI_IDLE_POSE);
  }

  private setRestPos(bone: BoneName, x: number, y: number, z: number) {
    this.restPos[bone].set(x, y, z);
    this.bones[bone].position.set(x, y, z);
  }

  private applyImmediatePose(pose: RigPose) {
    for (const key of Object.keys(this.bones) as BoneName[]) {
      const target = pose[key];
      const rot = target?.rot ?? [0, 0, 0];
      const pos = target?.pos ?? [0, 0, 0];
      this.curRot[key].set(rot[0], rot[1], rot[2]);
      this.curPos[key].set(pos[0], pos[1], pos[2]);
      this.bones[key].rotation.copy(this.curRot[key]);
      this.bones[key].position.copy(this.restPos[key]).add(this.curPos[key]);
    }
    this.applyHandOpenness(this.handL, pose.handLOpen ?? 0, 1);
    this.applyHandOpenness(this.handR, pose.handROpen ?? 0, -1);
  }

  private applyHandOpenness(hand: HandRig, open: number, sign: 1 | -1) {
    hand.openValue = THREE.MathUtils.lerp(hand.openValue, open, 0.35);
    const closed = 1 - hand.openValue;

    // Fingers curl inward (+Z/-Z depending on palm orientation: palm faces inward -sign*X)
    // Wait: palm width is along X, palm thickness along Z. Wait: in local forearm space,
    // X = left/right across palm? Let's curl fingers around X (forward/inward) or Z!
    // In `createPalmGeometry`, rx=0.044, rz=0.022 -> palm faces +Z/-Z, so curling fingers around X (+rotX or -rotX) curls fingers into palm!
    // Wait: fingers hang along -Y, so rotX < 0 bends fingers FORWARD (+Z), rotX > 0 bends BACK (-Z).
    // Wait: for a boxer fist facing inward toward body centerline, we rotated handL by rotZ ~ -0.15 or rotY.
    // Curling around X by -1.85 rad curls fingers cleanly into a fist, while 0.05 rad opens them!
    for (let i = 0; i < hand.fingers.length; i++) {
      const spread = (i - 1.5) * 0.14 * hand.openValue * sign;
      hand.fingers[i].rotation.set(-1.75 * closed + 0.08 * hand.openValue, 0, spread);
    }
    hand.thumb.rotation.set(
      -0.95 * closed - 0.12 * hand.openValue,
      0,
      sign * (-0.35 * closed + 0.62 * hand.openValue)
    );
  }

  private computeTargetPose(fighter: FighterRuntime, elapsed: number): RigPose {
    const isBaron = this.archetype === 'baron';
    const baseIdle = isBaron ? BARON_IDLE_POSE : KAI_IDLE_POSE;

    if (fighter.state === 'knockdown') return KNOCKDOWN_POSE;
    if (fighter.state === 'victory') return VICTORY_POSE;

    if (fighter.state === 'hit_stun') {
      const total = Math.max(1, fighter.stunTotalFrames);
      const t = Math.min(1, fighter.stateFrame / total);
      return getHitReactionPose(fighter.hitReaction, fighter.hitDirection, t);
    }

    if (fighter.state === 'block' || fighter.state === 'block_stun' || fighter.state === 'parry') {
      const recoil = fighter.state === 'block_stun' ? 0.08 : 0;
      return {
        ...GUARD_POSE,
        root: {
          pos: [0, -0.12, -0.04 - recoil],
          rot: [-recoil * 0.5, -0.22, 0],
        },
      };
    }

    if (fighter.state === 'crouch') {
      return CROUCH_POSE;
    }

    if (fighter.state === 'attack' && fighter.currentMove) {
      const mv = fighter.currentMove;
      const f = fighter.stateFrame;
      if (f < mv.startupFrames) {
        return this.blendPoseMaps(baseIdle, mv.poses.windup, Math.min(1, f / Math.max(1, mv.startupFrames * 0.8)));
      }
      if (f < mv.startupFrames + mv.activeFrames) {
        const t = (f - mv.startupFrames) / Math.max(1, mv.activeFrames);
        return this.blendPoseMaps(mv.poses.active, mv.poses.followThrough, t * 0.45);
      }
      const recStart = mv.startupFrames + mv.activeFrames;
      const recProg = (f - recStart) / Math.max(1, mv.recoveryFrames);
      if (recProg < 0.35) {
        return mv.poses.followThrough;
      }
      return this.blendPoseMaps(mv.poses.followThrough, mv.poses.recovery, (recProg - 0.35) / 0.65);
    }

    if (fighter.state === 'dash_fwd') {
      return {
        ...baseIdle,
        root: { pos: [0, -0.14, 0.08], rot: [0, -0.28, 0] },
        spineLower: { rot: [0.24, 0.08, 0] },
        spineUpper: { rot: [0.22, 0.08, 0] },
        thighL: { rot: [-0.72, 0.14, 0.16] },
        shinL: { rot: [0.88, 0, 0] },
        thighR: { rot: [0.44, -0.18, -0.16] },
        shinR: { rot: [0.26, 0, 0] },
        footR: { rot: [-0.62, 0, 0] },
      };
    }

    if (fighter.state === 'dash_back') {
      return {
        ...baseIdle,
        root: { pos: [0, -0.12, -0.06], rot: [0, -0.24, 0] },
        spineLower: { rot: [-0.08, 0.08, 0] },
        thighL: { rot: [-0.20, 0.14, 0.16] },
        shinL: { rot: [0.40, 0, 0] },
        thighR: { rot: [0.36, -0.16, -0.18] },
        shinR: { rot: [0.58, 0, 0] },
      };
    }

    if (fighter.state === 'jump') {
      return {
        ...baseIdle,
        root: { pos: [0, 0.04, 0], rot: [0, -0.26, 0] },
        thighL: { rot: [-0.88, 0.15, 0.18] },
        shinL: { rot: [1.35, 0, 0] },
        thighR: { rot: [-0.45, -0.15, -0.18] },
        shinR: { rot: [0.95, 0, 0] },
      };
    }

    if (fighter.state === 'walk_fwd' || fighter.state === 'walk_back') {
      const dir = fighter.state === 'walk_fwd' ? 1 : -1;
      const phase = elapsed * 8.2 * dir;
      const stride = Math.sin(phase);
      const liftL = Math.max(0, Math.cos(phase)) * 0.25;
      const liftR = Math.max(0, -Math.cos(phase)) * 0.25;
      return {
        ...baseIdle,
        root: {
          pos: [0, -0.07 + Math.abs(Math.sin(phase)) * 0.025, 0],
          rot: [0, (isBaron ? -0.26 : -0.34) + stride * 0.06, 0],
        },
        spineUpper: {
          rot: [0.12, 0.10 - stride * 0.08, 0],
        },
        thighL: { rot: [-0.42 + stride * 0.34, 0.14, 0.16] },
        shinL: { rot: [0.48 + liftL, 0, 0] },
        footL: { rot: [-0.08 - stride * 0.18, 0, 0] },
        thighR: { rot: [0.22 - stride * 0.34, -0.18, -0.18] },
        shinR: { rot: [0.38 + liftR, 0, 0] },
        footR: { rot: [-0.36 + stride * 0.18, 0, 0] },
      };
    }

    // Idle subtle breathing & boxing rhythm bob
    const breath = Math.sin(elapsed * 3.1 + fighter.slot * 1.4);
    const sway = Math.sin(elapsed * 1.9 + fighter.slot * 0.8);
    return {
      ...baseIdle,
      root: {
        pos: [0, (baseIdle.root?.pos?.[1] ?? -0.07) + breath * 0.012, 0],
        rot: [0, (baseIdle.root?.rot?.[1] ?? -0.26) + sway * 0.03, 0],
      },
      spineUpper: {
        rot: [
          (baseIdle.spineUpper?.rot?.[0] ?? 0.10) + breath * 0.025,
          baseIdle.spineUpper?.rot?.[1] ?? 0.10,
          baseIdle.spineUpper?.rot?.[2] ?? 0,
        ],
      },
    };
  }

  private blendPoseMaps(a: RigPose, b: RigPose, t: number): RigPose {
    const clamped = Math.max(0, Math.min(1, t));
    const result: RigPose = {};
    const keys = new Set<BoneName>([
      ...(Object.keys(a) as BoneName[]),
      ...(Object.keys(b) as BoneName[]),
    ]);
    for (const k of keys) {
      if (k === ('handLOpen' as unknown) || k === ('handROpen' as unknown)) continue;
      const pa = a[k];
      const pb = b[k];
      const ra = pa?.rot ?? [0, 0, 0];
      const rb = pb?.rot ?? [0, 0, 0];
      const xa = pa?.pos ?? [0, 0, 0];
      const xb = pb?.pos ?? [0, 0, 0];
      result[k] = {
        rot: [
          ra[0] + (rb[0] - ra[0]) * clamped,
          ra[1] + (rb[1] - ra[1]) * clamped,
          ra[2] + (rb[2] - ra[2]) * clamped,
        ],
        pos: [
          xa[0] + (xb[0] - xa[0]) * clamped,
          xa[1] + (xb[1] - xa[1]) * clamped,
          xa[2] + (xb[2] - xa[2]) * clamped,
        ],
      };
    }
    const baseOpenL = a.handLOpen ?? 0;
    const tgtOpenL = b.handLOpen ?? baseOpenL;
    result.handLOpen = baseOpenL + (tgtOpenL - baseOpenL) * clamped;

    const baseOpenR = a.handROpen ?? 0;
    const tgtOpenR = b.handROpen ?? baseOpenR;
    result.handROpen = baseOpenR + (tgtOpenR - baseOpenR) * clamped;
    return result;
  }

  public update(fighter: FighterRuntime, dt: number, elapsed: number, inHitstop: boolean) {
    // World position & facing
    this.group.position.set(fighter.x, fighter.y, 0);
    this.group.scale.setScalar(fighter.profile.scale);

    // Facing +1 (right +X) => rotY = +PI/2; Facing -1 (left -X) => rotY = -PI/2
    const targetFacingYaw = fighter.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
    this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, targetFacingYaw, 0.35);

    if (inHitstop) {
      // Freeze bone motion crisply during impact hitstop (signature fighting game snap!)
      return;
    }

    const targetPose = this.computeTargetPose(fighter, elapsed);

    // Snap faster during attacks/hits, smooth during neutral
    const blendRate =
      fighter.state === 'attack' || fighter.state === 'hit_stun'
        ? Math.min(1, dt * 32)
        : Math.min(1, dt * 15);

    for (const name of Object.keys(this.bones) as BoneName[]) {
      const targetBone = targetPose[name];
      const trot = targetBone?.rot ?? [0, 0, 0];
      const tpos = targetBone?.pos ?? [0, 0, 0];

      const curR = this.curRot[name];
      curR.x = THREE.MathUtils.lerp(curR.x, trot[0], blendRate);
      curR.y = THREE.MathUtils.lerp(curR.y, trot[1], blendRate);
      curR.z = THREE.MathUtils.lerp(curR.z, trot[2], blendRate);
      this.bones[name].rotation.copy(curR);

      const curP = this.curPos[name];
      curP.x = THREE.MathUtils.lerp(curP.x, tpos[0], blendRate);
      curP.y = THREE.MathUtils.lerp(curP.y, tpos[1], blendRate);
      curP.z = THREE.MathUtils.lerp(curP.z, tpos[2], blendRate);
      this.bones[name].position.copy(this.restPos[name]).add(curP);
    }

    this.applyHandOpenness(this.handL, targetPose.handLOpen ?? (this.archetype === 'baron' ? 0.5 : 0), 1);
    this.applyHandOpenness(this.handR, targetPose.handROpen ?? 0, -1);

    // Dynamic boot-sole floor grounding when standing/fighting on mat y=0
    if (fighter.y <= 0.001 && fighter.state !== 'knockdown') {
      this.group.updateMatrixWorld(true);
      const flY = this.bones.footL.getWorldPosition(this.tmpVec).y;
      const frY = this.bones.footR.getWorldPosition(this.tmpVec).y;
      const lowestAnkle = Math.min(flY, frY);
      const soleClearance = 0.105 * (this.archetype === 'baron' ? 1.06 : 1.0) * fighter.profile.scale;
      const soleY = lowestAnkle - soleClearance;
      if (soleY < 0 || soleY > 0.025) {
        this.bones.root.position.y -= soleY;
      }
    }

    // Secondary cloth spring physics on Kai's open sleeveless vest
    const velX = (fighter.x - this.prevWorldX) / Math.max(0.001, dt);
    this.prevWorldX = fighter.x;

    if (this.vestBackPivot) {
      const forwardThrust = velX * fighter.facing;
      const attackKick = fighter.state === 'attack' ? 0.22 : 0;
      const targetFlare = THREE.MathUtils.clamp(0.06 + forwardThrust * 0.06 + attackKick, -0.14, 0.42);
      const springForce = (targetFlare - this.vestSpringAngle) * 120 - this.vestSpringVel * 12;
      this.vestSpringVel += springForce * dt;
      this.vestSpringAngle += this.vestSpringVel * dt;

      this.vestBackPivot.rotation.x = this.vestSpringAngle;
      if (this.vestLapelL && this.vestLapelR) {
        this.vestLapelL.rotation.y = this.vestSpringAngle * 0.35;
        this.vestLapelR.rotation.y = -this.vestSpringAngle * 0.35;
      }
    }
  }

  public getBoneWorldPosition(boneName: BoneName, out = new THREE.Vector3()): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    this.bones[boneName].getWorldPosition(this.tmpVec);
    return out.copy(this.tmpVec);
  }
}

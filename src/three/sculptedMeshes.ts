import * as THREE from 'three';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  ox?: number;
  oz?: number;
  /** Positive pushes front (+Z) slightly sharper or fuller; negative flattens */
  frontBias?: number;
  /** Superellipse exponent: 2 = ellipse, 2.6 = muscular/squared trouser */
  power?: number;
}

/**
 * Generates a smooth closed organic lofted geometry from anatomical cross-section rings.
 * Rings must be ordered bottom-to-top (ascending Y) for clean outward-facing CCW winding.
 */
export function createSculptedLoft(rings: LoftRing[], radialSegments = 20): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  const ringCount = rings.length;
  const cols = radialSegments + 1;

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const ox = ring.ox ?? 0;
    const oz = ring.oz ?? 0;
    const power = ring.power ?? 2.0;
    const exp = 2 / power;
    const frontBias = ring.frontBias ?? 0;

    for (let s = 0; s <= radialSegments; s++) {
      // Angle goes 0..2PI; use -theta or standard trig carefully so outward normals point out!
      // At y ascending: if x = cos(theta), z = -sin(theta), then moving +s increases angle around +Y
      const theta = (s / radialSegments) * Math.PI * 2;
      const ca = Math.cos(theta);
      const sa = Math.sin(theta);

      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), exp);
      const sz = Math.sign(sa) * Math.pow(Math.abs(sa), exp);

      const x = ox + sx * ring.rx;
      let z = oz - sz * ring.rz;
      if (z > oz && frontBias !== 0) {
        z += frontBias * ((z - oz) / Math.max(0.001, ring.rz));
      }
      positions.push(x, ring.y, z);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = r * cols + s;
      const b = r * cols + s + 1;
      const c = (r + 1) * cols + s;
      const d = (r + 1) * cols + s + 1;

      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Bottom cap
  const bottomCenterIdx = positions.length / 3;
  const bot = rings[0];
  positions.push(bot.ox ?? 0, bot.y - 0.004, bot.oz ?? 0);
  for (let s = 0; s < radialSegments; s++) {
    indices.push(bottomCenterIdx, s + 1, s);
  }

  // Top cap
  const topCenterIdx = positions.length / 3;
  const top = rings[ringCount - 1];
  const topStart = (ringCount - 1) * cols;
  positions.push(top.ox ?? 0, top.y + 0.004, top.oz ?? 0);
  for (let s = 0; s < radialSegments; s++) {
    indices.push(topCenterIdx, topStart + s, topStart + s + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts an expressive stylized head mesh (+Z facing forward, origin near neck base).
 */
export function createSculptedHead(heavyJaw = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.118, 28, 22);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Normalize vertical t in [-1, 1]
    const ny = v.y / 0.118;
    const nz = v.z / 0.118;
    const nx = v.x / 0.118;

    // Slightly elongate skull vertically & front-to-back
    v.y *= 1.18;
    v.z *= 1.07;
    v.x *= heavyJaw ? 0.96 : 0.90;

    // Strong jawline & chin in lower front
    if (ny < 0.0) {
      const jawFactor = Math.min(1, -ny);
      if (nz > -0.1) {
        const chinPush = heavyJaw ? 0.022 : 0.026;
        v.z += chinPush * jawFactor * Math.max(0, nz + 0.25);
        // Flatten chin underside slightly and taper toward chin tip for Kai, broader for Baron
        const jawWidth = heavyJaw ? 0.88 : 0.72;
        v.x *= 1 - jawFactor * (1 - jawWidth);
      } else {
        // Taper back of neck/occiput
        v.x *= 1 - jawFactor * 0.22;
        v.z *= 1 - jawFactor * 0.12;
      }
    }

    // Brow ridge & cheekbone sculpting (+Z face)
    if (nz > 0.35) {
      // Brow ridge around ny = 0.25
      const brow = Math.exp(-Math.pow((ny - 0.22) / 0.14, 2));
      v.z += 0.015 * brow * (1 - Math.abs(nx) * 0.55);

      // Eye socket recess slightly below brow
      const eyeY = Math.exp(-Math.pow((ny - 0.07) / 0.11, 2));
      const eyeX = Math.exp(-Math.pow((Math.abs(nx) - 0.34) / 0.16, 2));
      v.z -= 0.011 * eyeY * eyeX;

      // Nose bridge & tip
      const noseX = Math.exp(-Math.pow(nx / 0.13, 2));
      const noseY = Math.exp(-Math.pow((ny + 0.06) / 0.16, 2));
      v.z += 0.024 * noseX * noseY;
      if (ny < -0.02 && ny > -0.22) {
        v.y -= 0.004 * noseX * noseY;
      }

      // Zygomatic cheekbones
      const cheekY = Math.exp(-Math.pow((ny + 0.10) / 0.16, 2));
      const cheekX = Math.exp(-Math.pow((Math.abs(nx) - 0.55) / 0.22, 2));
      v.x += Math.sign(nx) * 0.008 * cheekY * cheekX;
      v.z += 0.007 * cheekY * cheekX;
    }

    // Shift origin down toward jaw/skull center (+0.115 above neck joint)
    v.y += 0.125;
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts Baron's thick handlebar / chevron mustache matching Screenshot 2.
 */
export function createMustacheGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.048, -0.020, -0.018),
    new THREE.Vector3(-0.032, 0.002, 0.006),
    new THREE.Vector3(-0.012, 0.010, 0.014),
    new THREE.Vector3(0.0, 0.011, 0.016),
    new THREE.Vector3(0.012, 0.010, 0.014),
    new THREE.Vector3(0.032, 0.002, 0.006),
    new THREE.Vector3(0.048, -0.020, -0.018),
  ]);
  const geo = new THREE.TubeGeometry(curve, 20, 0.012, 10, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Taper ends slightly
    const taper = Math.max(0.45, 1 - Math.abs(x) * 10);
    pos.setXYZ(i, x, y * (0.75 + 0.25 * taper), z * 0.88);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a dynamic swept hair lock / spike for Kai's tousled pompadour hair.
 */
export function createHairLockGeometry(length: number, width: number, curveBack = 0.045): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0, rx: width * 0.9, rz: width * 0.72, ox: 0, oz: 0 },
    { y: length * 0.35, rx: width, rz: width * 0.76, ox: 0, oz: -curveBack * 0.28 },
    { y: length * 0.72, rx: width * 0.65, rz: width * 0.48, ox: 0, oz: -curveBack * 0.7 },
    { y: length, rx: width * 0.12, rz: width * 0.12, ox: 0, oz: -curveBack },
  ];
  return createSculptedLoft(rings, 10);
}

/**
 * Builds Baron's thick muscular tailored torso + buttoned waistcoat shape.
 */
export function createBaronTorsoGeometry(): THREE.BufferGeometry {
  return createSculptedLoft(
    [
      { y: 0.00, rx: 0.175, rz: 0.132, oz: 0.00, power: 2.35 },
      { y: 0.08, rx: 0.178, rz: 0.135, oz: 0.008, power: 2.35 },
      { y: 0.18, rx: 0.188, rz: 0.140, oz: 0.012, power: 2.30 },
      { y: 0.29, rx: 0.214, rz: 0.152, oz: 0.018, frontBias: 0.012, power: 2.30 },
      { y: 0.39, rx: 0.228, rz: 0.156, oz: 0.014, frontBias: 0.018, power: 2.25 },
      { y: 0.47, rx: 0.195, rz: 0.135, oz: 0.002, power: 2.15 },
      { y: 0.52, rx: 0.115, rz: 0.105, oz: -0.005, power: 2.0 },
    ],
    24
  );
}

/**
 * Builds Kai's athletic V-tapered torso (inner tee/tank).
 */
export function createKaiTorsoGeometry(): THREE.BufferGeometry {
  return createSculptedLoft(
    [
      { y: 0.00, rx: 0.145, rz: 0.108, oz: 0.00, power: 2.25 },
      { y: 0.10, rx: 0.146, rz: 0.110, oz: 0.006, power: 2.25 },
      { y: 0.22, rx: 0.166, rz: 0.122, oz: 0.012, frontBias: 0.010, power: 2.25 },
      { y: 0.34, rx: 0.196, rz: 0.136, oz: 0.016, frontBias: 0.018, power: 2.25 },
      { y: 0.44, rx: 0.204, rz: 0.136, oz: 0.010, power: 2.2 },
      { y: 0.50, rx: 0.105, rz: 0.095, oz: -0.005, power: 2.0 },
    ],
    22
  );
}

/**
 * Builds Kai's open sleeveless vest shell (open front gap, sculpted back panel, and flared hem!).
 */
export function createOpenVestShellGeometry(side: 'left' | 'right' | 'back'): THREE.BufferGeometry {
  if (side === 'back') {
    // Sculpted thick curved back jacket shell wrapping around shoulders & flaring off lower back (Screenshot 2!)
    const shape = new THREE.Shape();
    shape.moveTo(-0.19, 0.0);
    shape.lineTo(0.19, 0.0);
    shape.quadraticCurveTo(0.205, 0.22, 0.19, 0.45);
    shape.lineTo(-0.19, 0.45);
    shape.quadraticCurveTo(-0.205, 0.22, -0.19, 0.0);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 10,
    });
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const bend = (x * x) * 1.45;
      const flareOut = Math.pow(Math.max(0, 1 - y / 0.45), 1.3) * 0.045;
      pos.setXYZ(i, x, y, z - 0.148 + bend - flareOut);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Strictly CCW front open vest lapel panel for both Left and Right sides
  const shape = new THREE.Shape();
  if (side === 'left') {
    shape.moveTo(0.055, 0.0);
    shape.lineTo(0.180, 0.0);
    shape.quadraticCurveTo(0.195, 0.22, 0.185, 0.45);
    shape.lineTo(0.078, 0.45);
    shape.quadraticCurveTo(0.042, 0.26, 0.055, 0.0);
  } else {
    shape.moveTo(-0.180, 0.0);
    shape.lineTo(-0.055, 0.0);
    shape.quadraticCurveTo(-0.042, 0.26, -0.078, 0.45);
    shape.lineTo(-0.185, 0.45);
    shape.quadraticCurveTo(-0.195, 0.22, -0.180, 0.0);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.020,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 8,
  });

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const curveZ = 0.136 - Math.pow(Math.abs(x) - 0.03, 2) * 1.85;
    const chestBoost = Math.sin(Math.max(0, y / 0.45) * Math.PI) * 0.024;
    pos.setXYZ(i, x, y, z + curveZ + chestBoost);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a rounded sculpted waistcoat lapel / front panel for Baron's buttoned vest (CCW winding).
 */
export function createBaronVestPlacket(side: 'left' | 'right'): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (side === 'left') {
    shape.moveTo(0.004, -0.015);
    shape.lineTo(0.178, -0.005);
    shape.quadraticCurveTo(0.205, 0.22, 0.190, 0.44);
    shape.lineTo(0.088, 0.46);
    shape.lineTo(0.004, 0.29);
    shape.closePath();
  } else {
    shape.moveTo(-0.178, -0.005);
    shape.lineTo(-0.004, -0.015);
    shape.lineTo(-0.004, 0.29);
    shape.lineTo(-0.088, 0.46);
    shape.lineTo(-0.190, 0.44);
    shape.quadraticCurveTo(-0.205, 0.22, -0.178, -0.005);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 8,
  });

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const curveZ = 0.168 - Math.pow(Math.abs(x), 2) * 1.75;
    const chestBoost = Math.sin(Math.max(0, y / 0.46) * Math.PI) * 0.022;
    pos.setXYZ(i, x, y, z + curveZ + chestBoost);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates muscular upper arm geometry (hanging down from y=0 to y=-length).
 */
export function createUpperArmGeometry(length: number, bulk: number): THREE.BufferGeometry {
  return createSculptedLoft(
    [
      { y: -length, rx: 0.052 * bulk, rz: 0.052 * bulk },
      { y: -length * 0.72, rx: 0.062 * bulk, rz: 0.065 * bulk, frontBias: 0.006 },
      { y: -length * 0.42, rx: 0.072 * bulk, rz: 0.076 * bulk, frontBias: 0.012 },
      { y: -length * 0.16, rx: 0.082 * bulk, rz: 0.082 * bulk },
      { y: 0.01, rx: 0.074 * bulk, rz: 0.074 * bulk },
    ],
    16
  );
}

/**
 * Creates Baron's rolled-up shirt sleeve cuff around upper arm.
 */
export function createRolledSleeveGeometry(length: number, bulk: number): THREE.BufferGeometry {
  return createSculptedLoft(
    [
      { y: -length * 0.62, rx: 0.082 * bulk, rz: 0.084 * bulk, power: 2.1 },
      { y: -length * 0.56, rx: 0.089 * bulk, rz: 0.090 * bulk, power: 2.1 },
      { y: -length * 0.48, rx: 0.086 * bulk, rz: 0.086 * bulk, power: 2.1 },
      { y: -length * 0.18, rx: 0.090 * bulk, rz: 0.090 * bulk, power: 2.1 },
      { y: 0.02, rx: 0.082 * bulk, rz: 0.082 * bulk, power: 2.1 },
    ],
    18
  );
}

/**
 * Creates forearm geometry (hanging down from y=0 to y=-length).
 */
export function createForearmGeometry(length: number, bulk: number): THREE.BufferGeometry {
  return createSculptedLoft(
    [
      { y: -length, rx: 0.038 * bulk, rz: 0.035 * bulk },
      { y: -length * 0.62, rx: 0.048 * bulk, rz: 0.046 * bulk },
      { y: -length * 0.25, rx: 0.062 * bulk, rz: 0.062 * bulk, frontBias: 0.006 },
      { y: 0.01, rx: 0.054 * bulk, rz: 0.054 * bulk },
    ],
    16
  );
}

/**
 * Creates sculpted taped wrist wrap / boxing cuff around lower forearm.
 */
export function createWristWrapGeometry(length: number, bulk: number): THREE.BufferGeometry {
  return createSculptedLoft(
    [
      { y: -length - 0.005, rx: 0.046 * bulk, rz: 0.044 * bulk, power: 2.3 },
      { y: -length * 0.78, rx: 0.052 * bulk, rz: 0.050 * bulk, power: 2.3 },
      { y: -length * 0.55, rx: 0.054 * bulk, rz: 0.052 * bulk, power: 2.3 },
    ],
    16
  );
}

/**
 * Creates sculpted thigh / trouser leg geometry (hanging from y=0 to y=-length).
 */
export function createThighGeometry(length: number, bulk: number, baggy = false): THREE.BufferGeometry {
  const b = baggy ? 1.12 * bulk : bulk;
  return createSculptedLoft(
    [
      { y: -length, rx: 0.072 * b, rz: 0.074 * b, power: baggy ? 2.4 : 2.15 },
      { y: -length * 0.65, rx: 0.088 * b, rz: 0.092 * b, frontBias: 0.008, power: baggy ? 2.4 : 2.15 },
      { y: -length * 0.30, rx: 0.104 * b, rz: 0.108 * b, frontBias: 0.010, power: baggy ? 2.35 : 2.15 },
      { y: 0.02, rx: 0.105 * b, rz: 0.108 * b, power: 2.2 },
    ],
    18
  );
}

/**
 * Creates sculpted calf / lower pant leg geometry (hanging from y=0 to y=-length).
 */
export function createShinGeometry(length: number, bulk: number, baggy = false): THREE.BufferGeometry {
  const b = baggy ? 1.14 * bulk : bulk;
  return createSculptedLoft(
    [
      { y: -length + 0.04, rx: 0.056 * b, rz: 0.060 * b, power: baggy ? 2.3 : 2.1 },
      { y: -length * 0.62, rx: 0.068 * b, rz: 0.072 * b, power: baggy ? 2.3 : 2.1 },
      { y: -length * 0.25, rx: 0.076 * b, rz: 0.082 * b, oz: -0.008, power: baggy ? 2.3 : 2.1 },
      { y: 0.015, rx: 0.070 * b, rz: 0.072 * b, power: 2.2 },
    ],
    16
  );
}

/**
 * Creates Kai's 3D thigh cargo pocket with top flap.
 */
export function createCargoPocketGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.048, -0.065);
  shape.lineTo(0.048, -0.065);
  shape.lineTo(0.052, 0.058);
  shape.lineTo(-0.052, 0.058);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates sculpted combat boot geometry (+Z = toe forward, origin at ankle joint).
 */
export function createBootGeometry(scale = 1.0): THREE.BufferGeometry {
  const geo = createSculptedLoft(
    [
      { y: -0.105 * scale, rx: 0.055 * scale, rz: 0.118 * scale, oz: 0.045 * scale, power: 2.5 },
      { y: -0.082 * scale, rx: 0.056 * scale, rz: 0.115 * scale, oz: 0.042 * scale, power: 2.4 },
      { y: -0.045 * scale, rx: 0.052 * scale, rz: 0.095 * scale, oz: 0.030 * scale, power: 2.2 },
      { y: -0.010 * scale, rx: 0.048 * scale, rz: 0.062 * scale, oz: 0.004 * scale, power: 2.1 },
      { y: 0.038 * scale, rx: 0.048 * scale, rz: 0.054 * scale, oz: 0.0, power: 2.0 },
    ],
    18
  );
  return geo;
}

/**
 * Creates sculpted knuckle/palm base + rounded finger/thumb pieces.
 */
export function createPalmGeometry(scale = 1.0): THREE.BufferGeometry {
  return createSculptedLoft(
    [
      { y: -0.072 * scale, rx: 0.044 * scale, rz: 0.022 * scale, power: 2.4 },
      { y: -0.036 * scale, rx: 0.046 * scale, rz: 0.024 * scale, power: 2.4 },
      { y: 0.004 * scale, rx: 0.038 * scale, rz: 0.024 * scale, power: 2.2 },
    ],
    14
  );
}

export function createFingerSegmentGeometry(length: number, radius: number): THREE.BufferGeometry {
  return createSculptedLoft(
    [
      { y: -length, rx: radius * 0.85, rz: radius * 0.85 },
      { y: -length * 0.5, rx: radius, rz: radius },
      { y: 0.002, rx: radius * 0.92, rz: radius * 0.92 },
    ],
    10
  );
}

import * as THREE from 'three';
import { ImpactEvent } from '../types/fighting';

interface ActiveBurst {
  group: THREE.Group;
  age: number;
  lifetime: number;
  shards: Array<{
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    spin: number;
    baseScale: number;
  }>;
  coreGroup: THREE.Group;
}

function makeJaggedLightningShape(seed: number, heavy: boolean): THREE.Shape {
  const s = new THREE.Shape();
  const h = heavy ? 0.56 : 0.40;
  const w = heavy ? 0.34 : 0.24;

  if (seed % 3 === 0) {
    // Signature sweeping jagged lightning horn (Screenshot 3!)
    s.moveTo(0, 0);
    s.lineTo(-w * 0.38, h * 0.14);
    s.lineTo(-w * 0.14, h * 0.36);
    s.lineTo(-w * 0.58, h * 0.62);
    s.lineTo(-w * 0.24, h * 0.66);
    s.lineTo(-w * 0.36, h * 1.05);
    s.lineTo(-w * 0.04, h * 0.72);
    s.lineTo(w * 0.46, h * 0.80);
    s.lineTo(w * 0.06, h * 0.50);
    s.lineTo(w * 0.18, h * 0.28);
    s.lineTo(-w * 0.12, h * 0.16);
    s.closePath();
  } else if (seed % 3 === 1) {
    // Torn crown ribbon burst (Screenshot 1!)
    s.moveTo(-w * 0.08, 0);
    s.lineTo(-w * 0.48, h * 0.38);
    s.lineTo(-w * 0.16, h * 0.44);
    s.lineTo(-w * 0.32, h * 0.84);
    s.lineTo(w * 0.02, h * 0.56);
    s.lineTo(w * 0.34, h * 0.96);
    s.lineTo(w * 0.22, h * 0.48);
    s.lineTo(w * 0.54, h * 0.36);
    s.lineTo(w * 0.10, h * 0.18);
    s.closePath();
  } else {
    // Asymmetric razor flare
    s.moveTo(0, 0);
    s.lineTo(-w * 0.55, h * 0.34);
    s.lineTo(-w * 0.22, h * 0.48);
    s.lineTo(-w * 0.42, h * 0.96);
    s.lineTo(w * 0.06, h * 0.60);
    s.lineTo(w * 0.42, h * 0.68);
    s.lineTo(w * 0.14, h * 0.32);
    s.closePath();
  }
  return s;
}

function makeTriShardShape(size: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, size);
  s.lineTo(-size * 0.38, -size * 0.45);
  s.lineTo(size * 0.28, -size * 0.25);
  s.closePath();
  return s;
}

export class ImpactVFXManager {
  public readonly group = new THREE.Group();
  private readonly active: ActiveBurst[] = [];

  private readonly matGold = new THREE.MeshBasicMaterial({
    color: 0xffcf4d,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });

  private readonly matHotCore = new THREE.MeshBasicMaterial({
    color: 0xfff3b8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });

  private readonly matAmberAccent = new THREE.MeshBasicMaterial({
    color: 0xff9b35,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  private readonly matBlockIce = new THREE.MeshBasicMaterial({
    color: 0x7fd8ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  private readonly matParryWhite = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });

  private readonly boltGeosLight = [0, 1, 2].map(
    (i) => new THREE.ShapeGeometry(makeJaggedLightningShape(i, false))
  );
  private readonly boltGeosHeavy = [0, 1, 2].map(
    (i) => new THREE.ShapeGeometry(makeJaggedLightningShape(i, true))
  );
  private readonly shardGeo = new THREE.ShapeGeometry(makeTriShardShape(0.085));

  public spawn(event: ImpactEvent) {
    const burstGroup = new THREE.Group();
    burstGroup.position.set(event.x, event.y, event.z + 0.14);

    const coreGroup = new THREE.Group();
    const isHit = event.type === 'hit_light' || event.type === 'hit_heavy';
    const isHeavy = event.type === 'hit_heavy';
    const seed = event.id % 3;

    if (isHit) {
      const geo = (isHeavy ? this.boltGeosHeavy : this.boltGeosLight)[seed];
      const mainMat = this.matGold.clone();
      const mainBolt = new THREE.Mesh(geo, mainMat);
      mainBolt.rotation.z = event.dir * -0.25 + (Math.random() - 0.5) * 0.25;
      coreGroup.add(mainBolt);

      // Hot pale-cream core layer slightly smaller & offset
      const hotMat = this.matHotCore.clone();
      const hotBolt = new THREE.Mesh(geo, hotMat);
      hotBolt.scale.set(0.62, 0.62, 1);
      hotBolt.position.set(0, 0.02, 0.015);
      hotBolt.rotation.z = mainBolt.rotation.z + 0.06;
      coreGroup.add(hotBolt);

      // Subtle orange-amber secondary tongue
      const amberMat = this.matAmberAccent.clone();
      const amberBolt = new THREE.Mesh(
        (isHeavy ? this.boltGeosHeavy : this.boltGeosLight)[(seed + 1) % 3],
        amberMat
      );
      amberBolt.scale.set(0.54, 0.54, 1);
      amberBolt.position.set(-event.dir * 0.04, -0.02, -0.01);
      amberBolt.rotation.z = mainBolt.rotation.z - event.dir * 0.38;
      coreGroup.add(amberBolt);
    } else {
      // Block or Parry angular geometric flash
      const ringGeo = new THREE.RingGeometry(0.10, isHeavy || event.type === 'parry' ? 0.24 : 0.17, 6);
      const mat = (event.type === 'parry' ? this.matParryWhite : this.matBlockIce).clone();
      const ring = new THREE.Mesh(ringGeo, mat);
      coreGroup.add(ring);

      if (event.type === 'parry') {
        const bolt = new THREE.Mesh(this.boltGeosHeavy[seed], this.matGold.clone());
        bolt.scale.set(0.85, 0.85, 1);
        coreGroup.add(bolt);
      }
    }

    burstGroup.add(coreGroup);

    // Small crisp flying triangular sparks
    const shards: ActiveBurst['shards'] = [];
    const shardCount = isHeavy ? 6 : 3;
    for (let i = 0; i < shardCount; i++) {
      const smat = (isHit ? (i % 2 === 0 ? this.matGold : this.matHotCore) : this.matBlockIce).clone();
      const smesh = new THREE.Mesh(this.shardGeo, smat);
      const angle = (Math.PI * 0.15) + Math.random() * Math.PI * 0.7;
      const speed = (isHeavy ? 2.4 : 1.6) + Math.random() * 1.4;
      const vx = Math.cos(angle) * speed * (Math.random() > 0.4 ? -event.dir : event.dir);
      const vy = Math.sin(angle) * speed;
      smesh.rotation.z = Math.random() * Math.PI * 2;
      burstGroup.add(smesh);
      shards.push({
        mesh: smesh,
        vel: new THREE.Vector3(vx, vy, (Math.random() - 0.5) * 0.4),
        spin: (Math.random() - 0.5) * 14,
        baseScale: (isHeavy ? 1.15 : 0.8) * (0.6 + Math.random() * 0.6),
      });
    }

    this.group.add(burstGroup);
    this.active.push({
      group: burstGroup,
      age: 0,
      lifetime: isHeavy ? 0.26 : 0.19,
      shards,
      coreGroup,
    });
  }

  public update(dt: number, camera: THREE.Camera) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const b = this.active[i];
      b.age += dt;
      const t = b.age / b.lifetime;

      if (t >= 1) {
        this.group.remove(b.group);
        this.active.splice(i, 1);
        continue;
      }

      // Face camera billboard cleanly
      b.group.quaternion.copy(camera.quaternion);

      // Snap pop scale at t=0.15 then crisp shrink/fade
      const pop = t < 0.18 ? 0.65 + (t / 0.18) * 0.55 : 1.2 - ((t - 0.18) / 0.82) * 0.45;
      b.coreGroup.scale.setScalar(pop);

      const alpha = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
      b.coreGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
          obj.material.opacity = alpha;
        }
      });

      for (const s of b.shards) {
        s.mesh.position.addScaledVector(s.vel, dt);
        s.vel.y -= 5.2 * dt;
        s.mesh.rotation.z += s.spin * dt;
        s.mesh.scale.setScalar(s.baseScale * (1 - t * 0.7));
        if (s.mesh.material instanceof THREE.MeshBasicMaterial) {
          s.mesh.material.opacity = alpha;
        }
      }
    }
  }
}

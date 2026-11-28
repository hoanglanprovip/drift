import * as THREE from 'three';
import type { PhysicsEvents } from '../physics/driftPhysics';
import type { CarPhysicsState } from '../types/game';

interface SmokeParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

interface SparkParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

const MAX_SKIDS = 360;
const MAX_SMOKE = 90;
const MAX_SPARKS = 60;
const HIDDEN_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

export class RaceVfxManager {
  private readonly group = new THREE.Group();
  private readonly skidMesh: THREE.InstancedMesh;
  private readonly smokeMesh: THREE.InstancedMesh;
  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();

  private skidCursor = 0;
  private smokeCursor = 0;
  private sparkCursor = 0;
  private skidAccum = 0;
  private smokeAccum = 0;

  private readonly smokePool: SmokeParticle[] = Array.from({ length: MAX_SMOKE }, () => ({
    active: false,
    life: 0,
    maxLife: 0.6,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 1,
  }));

  private readonly sparkPool: SparkParticle[] = Array.from({ length: MAX_SPARKS }, () => ({
    active: false,
    life: 0,
    maxLife: 0.35,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  }));

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(scene: THREE.Scene) {
    const skidGeo = new THREE.PlaneGeometry(0.32, 1.05);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: '#090b0f',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
    this.skidMesh.frustumCulled = false;

    const smokeGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
    this.smokeMesh.frustumCulled = false;

    const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.42);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: '#ffb703',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
    this.sparkMesh.frustumCulled = false;

    this.geometries.push(skidGeo, smokeGeo, sparkGeo);
    this.materials.push(skidMat, smokeMat, sparkMat);

    this.group.add(this.skidMesh, this.smokeMesh, this.sparkMesh);
    scene.add(this.group);
    this.reset();
  }

  reset(): void {
    this.skidCursor = 0;
    this.smokeCursor = 0;
    this.sparkCursor = 0;
    this.skidAccum = 0;
    this.smokeAccum = 0;

    for (let i = 0; i < MAX_SKIDS; i++) {
      this.skidMesh.setMatrixAt(i, HIDDEN_MATRIX);
    }
    for (let i = 0; i < MAX_SMOKE; i++) {
      this.smokePool[i].active = false;
      this.smokeMesh.setMatrixAt(i, HIDDEN_MATRIX);
    }
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparkPool[i].active = false;
      this.sparkMesh.setMatrixAt(i, HIDDEN_MATRIX);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    this.sparkMesh.instanceMatrix.needsUpdate = true;
  }

  private emitSkid(x: number, y: number, z: number, moveAngle: number, bank: number): void {
    this.dummy.position.set(x, y + 0.035, z);
    this.dummy.rotation.set(0, moveAngle, -bank);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidCursor, this.dummy.matrix);
    this.skidCursor = (this.skidCursor + 1) % MAX_SKIDS;
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  private emitSmoke(x: number, y: number, z: number, vx: number, vz: number): void {
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % MAX_SMOKE;
    p.active = true;
    p.life = 0;
    p.maxLife = 0.52 + Math.random() * 0.25;
    p.x = x + (Math.random() - 0.5) * 0.25;
    p.y = y + 0.24;
    p.z = z + (Math.random() - 0.5) * 0.25;
    p.vx = vx * 0.14 + (Math.random() - 0.5) * 2.2;
    p.vy = 1.2 + Math.random() * 1.1;
    p.vz = vz * 0.14 + (Math.random() - 0.5) * 2.2;
    p.scale = 0.55 + Math.random() * 0.35;
  }

  private emitSparks(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.22 + Math.random() * 0.24;
      p.x = x;
      p.y = y + 0.55;
      p.z = z;
      const ang = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 12;
      p.vx = Math.cos(ang) * spd;
      p.vy = 2.5 + Math.random() * 5.5;
      p.vz = Math.sin(ang) * spd;
    }
  }

  update(state: CarPhysicsState, events: PhysicsEvents, dt: number): void {
    const slipAbs = Math.abs(state.slipAngle);
    const isSliding = (state.driftState === 'DRIFTING' || slipAbs > 0.18) && state.speed > 18;

    if (isSliding) {
      const sinH = Math.sin(state.heading);
      const cosH = Math.cos(state.heading);
      const rightX = -cosH;
      const rightZ = sinH;
      // Rear tire positions in world space (rear axle at local z = -1.26, track = ±0.84)
      const rearX = state.x - sinH * 1.26;
      const rearZ = state.z - cosH * 1.26;
      const leftTireX = rearX - rightX * 0.84;
      const leftTireZ = rearZ - rightZ * 0.84;
      const rightTireX = rearX + rightX * 0.84;
      const rightTireZ = rearZ + rightZ * 0.84;

      this.skidAccum += state.speed * dt;
      if (this.skidAccum >= 0.85) {
        this.skidAccum = 0;
        this.emitSkid(leftTireX, state.y, leftTireZ, state.moveAngle, state.trackBank);
        this.emitSkid(rightTireX, state.y, rightTireZ, state.moveAngle, state.trackBank);
      }

      this.smokeAccum += dt;
      if (this.smokeAccum >= 0.032) {
        this.smokeAccum = 0;
        const vx = Math.sin(state.moveAngle) * state.speed;
        const vz = Math.cos(state.moveAngle) * state.speed;
        this.emitSmoke(leftTireX, state.y, leftTireZ, vx, vz);
        this.emitSmoke(rightTireX, state.y, rightTireZ, vx, vz);
      }
    }

    if (events.wallHitSeverity !== 'none' && events.wallHitPoint) {
      const count =
        events.wallHitSeverity === 'hard' ? 18 : events.wallHitSeverity === 'medium' ? 11 : 5;
      this.emitSparks(events.wallHitPoint.x, state.y, events.wallHitPoint.z, count);
    }

    // Update smoke pool
    let smokeDirty = false;
    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = this.smokePool[i];
      if (!p.active) continue;
      smokeDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.smokeMesh.setMatrixAt(i, HIDDEN_MATRIX);
        continue;
      }
      const t = p.life / p.maxLife;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (0.7 + t * 1.9) * (1 - t * 0.55);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(t * 2.2, t * 1.6, 0);
      this.dummy.scale.setScalar(Math.max(0.01, s));
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (smokeDirty) {
      this.smokeMesh.instanceMatrix.needsUpdate = true;
    }

    // Update spark pool
    let sparkDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = this.sparkPool[i];
      if (!p.active) continue;
      sparkDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.sparkMesh.setMatrixAt(i, HIDDEN_MATRIX);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
      this.dummy.scale.set(1 - t * 0.6, 1 - t * 0.6, 1.2 - t * 0.7);
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (sparkDirty) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}

import * as THREE from 'three';
import { getActiveBoostTier, wrapAngle } from '../physics/driftPhysics';
import type { CarPhysicsState } from '../types/game';

export type CameraMode = 'chase' | 'close';

export class ChaseCameraRig {
  private mode: CameraMode = 'chase';
  private camYaw = 0;
  private currentFov = 62;
  private smoothPos = new THREE.Vector3();
  private smoothLook = new THREE.Vector3();
  private initialized = false;
  private shakeTime = 0;

  getMode(): CameraMode {
    return this.mode;
  }

  toggleMode(): CameraMode {
    this.mode = this.mode === 'chase' ? 'close' : 'chase';
    return this.mode;
  }

  reset(state: CarPhysicsState): void {
    this.camYaw = state.moveAngle;
    this.currentFov = 62;
    this.initialized = false;
    this.shakeTime = 0;
  }

  update(camera: THREE.PerspectiveCamera, state: CarPhysicsState, dt: number): void {
    this.shakeTime += dt;

    // Follow travel vector blended slightly with heading so drifting angle reads dramatically & shows apex
    const desiredYaw = wrapAngle(state.moveAngle + state.slipAngle * 0.24);
    const yawDiff = wrapAngle(desiredYaw - this.camYaw);
    const yawRate = 1 - Math.exp(-7.5 * dt);
    this.camYaw = this.initialized ? wrapAngle(this.camYaw + yawDiff * yawRate) : desiredYaw;

    const boost = getActiveBoostTier(state);
    const isClose = this.mode === 'close';
    const baseDist = isClose ? 5.2 : 7.4;
    const baseHeight = isClose ? 2.15 : 2.85;
    const boostPullback =
      boost === 'cww' ? 1.1 : boost === 'cw' ? 0.8 : boost === 'n2o' ? 0.55 : boost === 'none' ? 0 : 0.25;

    const fwdX = Math.sin(this.camYaw);
    const fwdZ = Math.cos(this.camYaw);
    const rightX = -Math.cos(this.camYaw);
    const rightZ = Math.sin(this.camYaw);

    // Subtle lateral shift toward outside of drift so corner apex opens into view
    const driftShift = -state.slipAngle * 1.15;

    const targetPos = new THREE.Vector3(
      state.x - fwdX * (baseDist + boostPullback) + rightX * driftShift,
      state.y + baseHeight,
      state.z - fwdZ * (baseDist + boostPullback) + rightZ * driftShift,
    );

    const lookAhead = isClose ? 9.5 : 8.0;
    const targetLook = new THREE.Vector3(
      state.x + fwdX * lookAhead - rightX * (state.slipAngle * 1.6),
      state.y + 1.05,
      state.z + fwdZ * lookAhead - rightZ * (state.slipAngle * 1.6),
    );

    if (!this.initialized) {
      this.smoothPos.copy(targetPos);
      this.smoothLook.copy(targetLook);
      this.initialized = true;
    } else {
      const posAlpha = 1 - Math.exp(-12.5 * dt);
      const lookAlpha = 1 - Math.exp(-15.0 * dt);
      this.smoothPos.lerp(targetPos, posAlpha);
      this.smoothLook.lerp(targetLook, lookAlpha);
    }

    // Dynamic ZingSpeed FOV surge on high speed / N2O / CW / CWW
    const kmh = Math.abs(state.speed) * 3.6;
    const speedFov = Math.max(0, (kmh - 140) / 170) * 6;
    const boostFov =
      boost === 'cww'
        ? 11
        : boost === 'cw'
          ? 8.5
          : boost === 'n2o'
            ? 6.5
            : boost === 'start' || boost === 'mini'
              ? 3.5
              : 0;
    const targetFov = Math.min(78, 62 + speedFov + boostFov);
    this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-6.5 * dt));

    if (Math.abs(camera.fov - this.currentFov) > 0.02) {
      camera.fov = this.currentFov;
      camera.updateProjectionMatrix();
    }

    // Subtle high-speed vibration above 260 km/h
    let shakeX = 0;
    let shakeY = 0;
    if (kmh > 260) {
      const amp = Math.min(0.06, ((kmh - 260) / 55) * 0.045);
      shakeX = Math.sin(this.shakeTime * 57) * amp;
      shakeY = Math.cos(this.shakeTime * 68) * amp * 0.7;
    }

    camera.position.set(
      this.smoothPos.x + shakeX,
      this.smoothPos.y + shakeY,
      this.smoothPos.z,
    );
    camera.lookAt(this.smoothLook);
  }
}

export class GarageOrbitRig {
  private domElement: HTMLElement | null = null;
  private yaw = 0.62;
  private targetYaw = 0.62;
  private pitch = 0.24;
  private targetPitch = 0.24;
  private distance = 6.2;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private idleDelay = 0;

  private readonly onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.idleDelay = 2.5;
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.targetYaw -= dx * 0.008;
    this.targetPitch = Math.max(0.08, Math.min(0.62, this.targetPitch + dy * 0.005));
    this.idleDelay = 2.5;
  };

  private readonly onPointerUp = () => {
    this.dragging = false;
  };

  attach(domElement: HTMLElement): void {
    this.detach();
    this.domElement = domElement;
    domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  detach(): void {
    if (this.domElement) {
      this.domElement.removeEventListener('pointerdown', this.onPointerDown);
      this.domElement = null;
    }
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.dragging = false;
  }

  update(camera: THREE.PerspectiveCamera, dt: number): void {
    if (!this.dragging) {
      if (this.idleDelay > 0) {
        this.idleDelay = Math.max(0, this.idleDelay - dt);
      } else {
        this.targetYaw += dt * 0.28;
      }
    }

    const alpha = 1 - Math.exp(-9 * dt);
    this.yaw += (this.targetYaw - this.yaw) * alpha;
    this.pitch += (this.targetPitch - this.pitch) * alpha;

    if (Math.abs(camera.fov - 44) > 0.1) {
      camera.fov = 44;
      camera.updateProjectionMatrix();
    }

    const horiz = Math.cos(this.pitch) * this.distance;
    const y = Math.sin(this.pitch) * this.distance + 0.55;
    camera.position.set(Math.sin(this.yaw) * horiz, y, Math.cos(this.yaw) * horiz);
    camera.lookAt(0, 0.68, 0);
  }
}

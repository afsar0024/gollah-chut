// Smooth third-person broadcast camera + dynamic long-jump side-tracking camera + subtle shake

import * as THREE from 'three';
import { RULES, clamp } from './config.js';
import { goalLineOf } from './state.js';

export function createCameraController(aspect) {
  const camera = new THREE.PerspectiveCamera(42, aspect, 0.2, 280);
  const currentPos = new THREE.Vector3(16, 7.2, 22);
  const currentLook = new THREE.Vector3(18, 2.8, -8);
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  let shakeAmp = 0;
  let desiredFov = 42;

  camera.position.copy(currentPos);
  camera.lookAt(currentLook);

  function addShake(amount = 0.25) {
    shakeAmp = Math.min(0.65, Math.max(shakeAmp, amount));
  }

  function update(S, dt, time, smoothness = 6) {
    if (S.phase === 'menu') {
      // Cinematic golden-hour sweep showing cottages, palms, lanterns, pond & wide field
      const sway = Math.sin(time * 0.20) * 6.5;
      desiredPos.set(17 + sway, 7.6 + Math.sin(time * 0.14) * 0.6, 26.5);
      desiredLook.set(18.5 + sway * 0.22, 2.2, -11.5);
      desiredFov = 46;
    } else if (S.phase === 'jump' && S.J) {
      // Dynamic lower side-tracking camera with slight FOV energy on flight
      const f = Math.max(S.J.air, 0);
      const jx = clamp(S.J.x + S.J.d * f, 0, RULES.FIELD_LEN);
      const lift = Math.sin(f * Math.PI) * RULES.JUMP_ARC_HEIGHT;
      desiredPos.set(jx + 1.8, 4.8 + lift * 0.35, 13.5);
      desiredLook.set(jx + 1.1, 1.0 + lift * 0.45, 0);
      desiredFov = S.J.air >= 0 ? 46 : 42;
    } else {
      // Wide broadcast camera framing both sidelines + the 40m gold finish line
      const gx = S.golla[S.att];
      const gl = goalLineOf(S);
      const gorla = S.players.find(p => p.gor);
      const focusX = gorla ? (gx * 0.20 + gorla.x * 0.50 + gl * 0.30) : (gx + gl) * 0.5;
      const clampedX = clamp(focusX, 11.5, RULES.FIELD_LEN - 9.0);
      const distZ = 29.5;
      const heightY = 14.2;
      desiredPos.set(clampedX, heightY, distZ);
      desiredLook.set(clampedX, 0.6, -0.5);
      desiredFov = 44;
    }

    const lerpAmt = 1 - Math.exp(-dt * 27 / Math.max(1, smoothness));
    currentPos.lerp(desiredPos, lerpAmt);
    currentLook.lerp(desiredLook, lerpAmt);

    if (Math.abs(camera.fov - desiredFov) > 0.05) {
      camera.fov += (desiredFov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }

    // Apply decaying micro camera shake
    let sx = 0, sy = 0;
    if (shakeAmp > 0.002) {
      sx = (Math.random() - 0.5) * 2 * shakeAmp;
      sy = (Math.random() - 0.5) * 2 * shakeAmp;
      shakeAmp *= Math.exp(-dt * 9.5);
    } else {
      shakeAmp = 0;
    }

    camera.position.set(currentPos.x + sx, currentPos.y + sy, currentPos.z);
    camera.lookAt(currentLook.x + sx * 0.3, currentLook.y + sy * 0.3, currentLook.z);
  }

  function resize(width, height) {
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }

  return { camera, update, resize, addShake };
}

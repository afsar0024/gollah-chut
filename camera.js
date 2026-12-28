// Smooth third-person broadcast camera + dynamic long-jump side-tracking camera

import * as THREE from 'three';
import { RULES, clamp } from './config.js';
import { goalLineOf } from './state.js';

export function createCameraController(aspect) {
  const camera = new THREE.PerspectiveCamera(42, aspect, 0.2, 260);
  const currentPos = new THREE.Vector3(12, 16, 22);
  const currentLook = new THREE.Vector3(12, 0.8, 0);
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();

  camera.position.copy(currentPos);
  camera.lookAt(currentLook);

  function update(S, dt, time, smoothness = 6) {
    if (S.phase === 'menu') {
      // Gentle cinematic flyover over the sunlit field behind the menu
      const sway = Math.sin(time * 0.22) * 6;
      desiredPos.set(16 + sway, 7, 22);
      desiredLook.set(18, 3, -8);
    } else if (S.phase === 'jump' && S.J) {
      // Dynamic lower side-tracking camera for long jumps
      const f = Math.max(S.J.air, 0);
      const jx = clamp(S.J.x + S.J.d * f, 0, RULES.FIELD_LEN);
      const lift = Math.sin(f * Math.PI) * RULES.JUMP_ARC_HEIGHT;
      desiredPos.set(jx + 1.8, 4.8 + lift * 0.35, 11.5);
      desiredLook.set(jx + 1.0, 1.0 + lift * 0.45, 0);
    } else {
      // Smooth third-person broadcast camera keeping golla, Gorla, and safe line visible
      const gx = S.golla[S.att];
      const gl = goalLineOf(S);
      const gorla = S.players.find(p => p.gor);
      const focusX = gorla ? (gx * 0.22 + gorla.x * 0.46 + gl * 0.32) : (gx + gl) * 0.5;
      const clampedX = clamp(focusX, 9.5, RULES.FIELD_LEN - 9.5);
      const span = Math.max(12, gl - gx);
      const distZ = clamp(18.5 + span * 0.35, 20, 26);
      const heightY = clamp(8.2 + span * 0.15, 10, 12);
      desiredPos.set(clampedX, heightY, distZ);
      desiredLook.set(clampedX, 0.8, -1.2);
    }

    const lerpAmt = 1 - Math.exp(-dt * 27 / smoothness);
    currentPos.lerp(desiredPos, lerpAmt);
    currentLook.lerp(desiredLook, lerpAmt);
    camera.position.copy(currentPos);
    camera.lookAt(currentLook);
  }

  function resize(width, height) {
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }

  return { camera, update, resize };
}

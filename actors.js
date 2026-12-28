// Stage 1: Clean articulated 3D placeholder runners (replaced/upgraded with rigged GLBs in Stage 2)

import * as THREE from 'three';
import { RULES, TEAMS, PLAYER_META, SKINS, toWorldZ } from './config.js';

function makeJerseyTexture(teamColor, accentColor, num) {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = teamColor;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle stripe trim
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(0, 22, 128, 16);
  ctx.globalAlpha = 1;

  // Front & back jersey numbers on cylinder wrap
  ctx.fillStyle = '#fff6df';
  ctx.font = 'bold 46px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 32, 66);
  ctx.fillText(String(num), 96, 66);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRunnerRig(teamIdx, playerIdx) {
  const tm = TEAMS[teamIdx];
  const meta = PLAYER_META[teamIdx][playerIdx % PLAYER_META[teamIdx].length];
  const skinMat = new THREE.MeshStandardMaterial({ color: SKINS[meta.skin], roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#1b130e', roughness: 0.85 });
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: makeJerseyTexture(tm.color, tm.accent, playerIdx + 1),
    roughness: 0.68
  });
  const shortsMat = new THREE.MeshStandardMaterial({ color: tm.shorts, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#3b312c', roughness: 0.78 });

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Build slight height/width variation
  const scaleY = meta.height;
  const scaleXZ = meta.build;
  body.scale.set(scaleXZ, scaleY, scaleXZ);

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28, depthWrite: false })
  );
  shadow.position.y = 0.02;
  root.add(shadow);

  // Gorla glowing ground ring
  const gorlaRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.50, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  gorlaRing.position.y = 0.032;
  gorlaRing.visible = false;
  root.add(gorlaRing);

  // Torso (slightly tapered jersey)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.16, 0.52, 12), jerseyMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  body.add(torso);

  // Shorts / Pelvis
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.26, 12), shortsMat);
  shorts.position.y = 0.78;
  shorts.castShadow = true;
  body.add(shorts);

  // Neck + Head + Hair cap
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 8), skinMat);
  neck.position.y = 1.41;
  body.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), skinMat);
  head.position.y = 1.56;
  head.scale.set(0.95, 1.08, 0.98);
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 1.58, -0.01);
  hair.rotation.x = -0.18;
  hair.castShadow = true;
  body.add(hair);

  // Subtle facing nose/visor cue so orientation is unmistakably clear in 3D
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.055), skinMat);
  nose.position.set(0.15, 1.54, 0);
  body.add(nose);

  // Pivoted arms & legs
  const makeLimb = (x, y, len, rad, topMat, botMat, isLeg) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len * 0.42, 4, 8), topMat);
    upper.position.y = -len * 0.28;
    upper.castShadow = true;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(rad * 0.85, len * 0.42, 4, 8), botMat);
    lower.position.y = -len * 0.68;
    lower.castShadow = true;
    pivot.add(upper, lower);
    if (isLeg) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.11), shoeMat);
      shoe.position.set(0.06, -len + 0.04, 0);
      shoe.castShadow = true;
      pivot.add(shoe);
    }
    body.add(pivot);
    return pivot;
  };

  const legL = makeLimb(0, 0.72, 0.72, 0.072, shortsMat, skinMat, true);
  legL.position.z = -0.095;
  const legR = makeLimb(0, 0.72, 0.72, 0.072, shortsMat, skinMat, true);
  legR.position.z = 0.095;

  const armL = makeLimb(0, 1.32, 0.56, 0.055, jerseyMat, skinMat, false);
  armL.position.z = -0.23;
  const armR = makeLimb(0, 1.32, 0.56, 0.055, jerseyMat, skinMat, false);
  armR.position.z = 0.23;

  return {
    root,
    body,
    shadow,
    gorlaRing,
    legL,
    legR,
    armL,
    armR,
    height: 1.78 * scaleY,
    materials: [skinMat, hairMat, jerseyMat, shortsMat, shoeMat]
  };
}

export function createActors(scene, markersContainer) {
  const rigs = [];
  const tagEls = [];
  const projVec = new THREE.Vector3();

  // Pre-build 2 teams x 6 players (reused cleanly across rounds)
  for (let t = 0; t < 2; t++) {
    const teamRigs = [];
    for (let i = 0; i < 6; i++) {
      const rig = buildRunnerRig(t, i);
      rig.root.visible = false;
      scene.add(rig.root);
      teamRigs.push(rig);
    }
    rigs.push(teamRigs);
  }

  function ensureTag(index) {
    if (!tagEls[index]) {
      const el = document.createElement('div');
      el.className = 'tag';
      el.style.display = 'none';
      markersContainer.appendChild(el);
      tagEls[index] = el;
    }
    return tagEls[index];
  }

  function hideAll() {
    for (let t = 0; t < 2; t++) {
      for (let i = 0; i < 6; i++) rigs[t][i].root.visible = false;
    }
    for (const el of tagEls) el.style.display = 'none';
  }

  function animateRig(rig, { moving, speed, ph, lift, reach, out, turnLean = 0 }) {
    const bob = lift > 0.01 ? 0 : moving ? Math.abs(Math.cos(ph)) * 0.07 * Math.min(1, speed / 3.5) : 0;
    rig.body.position.y = lift + bob;
    rig.body.rotation.z = lift > 0.01 ? -0.22 : moving ? -0.06 - 0.09 * Math.min(1, speed / 4.3) : 0;
    rig.body.rotation.x = lift > 0.01 ? 0 : turnLean;

    if (lift > 0.01) {
      rig.legL.rotation.z = -0.55;
      rig.legR.rotation.z = 0.65;
      rig.armL.rotation.z = 1.65;
      rig.armR.rotation.z = 1.85;
    } else if (moving) {
      const amp = Math.min(1, speed / 3.8);
      const swing = Math.sin(ph) * 0.85 * amp;
      rig.legL.rotation.z = swing;
      rig.legR.rotation.z = -swing;
      rig.armL.rotation.z = -swing * 0.85;
      rig.armR.rotation.z = reach ? 1.35 : swing * 0.85;
    } else {
      rig.legL.rotation.z = 0;
      rig.legR.rotation.z = 0;
      rig.armL.rotation.z = 0.04;
      rig.armR.rotation.z = reach ? 1.35 : -0.04;
    }

    const shScale = Math.max(0.45, 1 - lift / 3.2);
    rig.shadow.scale.set(shScale, shScale, 1);

    const alpha = out ? 0.35 : 1.0;
    rig.materials.forEach(m => {
      m.transparent = out;
      m.opacity = alpha;
    });
  }

  function update(S, camera, width, height, myId) {
    hideAll();
    if (S.phase === 'menu') return;

    let tagIdx = 0;

    if (S.phase === 'jump' && S.J) {
      const a = S.att;
      const gi = S.gor[a] != null ? S.gor[a] : 0;
      const rig = rigs[a][gi];
      const f = Math.max(S.J.air, 0);
      const curX = Math.min(S.J.x + S.J.d * f, RULES.FIELD_LEN + 0.5);
      const lift = Math.sin(f * Math.PI) * RULES.JUMP_ARC_HEIGHT;

      rig.root.visible = true;
      rig.root.position.set(curX, 0, 0);
      rig.root.rotation.y = 0;
      rig.gorlaRing.visible = true;
      animateRig(rig, { moving: false, speed: 0, ph: 1, lift, reach: false, out: false });

      const el = ensureTag(tagIdx++);
      projVec.set(curX, rig.height + lift + 0.25, 0).project(camera);
      if (projVec.z < 1) {
        el.style.display = 'flex';
        el.style.left = `${(projVec.x * 0.5 + 0.5) * width}px`;
        el.style.top = `${(-projVec.y * 0.5 + 0.5) * height}px`;
        el.innerHTML = `<span class="gorla-pill">★ Gorla</span>`;
      }
      return;
    }

    for (const p of S.players) {
      const rig = rigs[p.t][p.i];
      const wz = toWorldZ(p.y);
      const speed = Math.hypot(p.vx, p.vy);

      rig.root.visible = true;
      rig.root.position.set(p.x, 0, wz);
      // Local +X faces forward; negate rule-space faceAngle to match +Z = down-screen
      rig.root.rotation.y = -p.faceAngle;
      rig.gorlaRing.visible = p.gor && !p.out;
      animateRig(rig, { moving: speed > 0.12, speed, ph: p.ph, lift: 0, reach: p.reach, out: p.out, turnLean: p.turnLean || 0 });

      const showSafe = p.at && p.safe && !p.free && !p.out && p.stay > 0 && S.phase === 'run';
      if (p.gor || p.name || showSafe) {
        const el = ensureTag(tagIdx++);
        projVec.set(p.x, rig.height + 0.22, wz).project(camera);
        if (projVec.z < 1) {
          let html = '';
          if (p.name) html += `<span class="you-pill">${p.ctrl.startsWith(myId + ':') ? '▼ ' : ''}${p.name}</span>`;
          if (p.gor) html += `<span class="gorla-pill">★ Gorla</span>`;
          if (showSafe) {
            const pct = Math.max(0, Math.min(100, (1 - p.stay / RULES.REST_SAFE_TIME) * 100));
            html += `<div class="safe-bar"><i style="width:${pct.toFixed(0)}%"></i></div>`;
          }
          el.style.display = 'flex';
          el.style.left = `${(projVec.x * 0.5 + 0.5) * width}px`;
          el.style.top = `${(-projVec.y * 0.5 + 0.5) * height}px`;
          el.innerHTML = html;
        }
      }
    }
  }

  return { update };
}

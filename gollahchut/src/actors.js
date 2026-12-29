// Articulated 3D village runners with woven jersey textures, idle breathing,
// Gorla pulsing halo, sprint dust emission & XSS-safe floating HUD markers

import * as THREE from 'three';
import { RULES, TEAMS, GORLA_DRESSES, PLAYER_META, SKINS, toWorldZ } from './config.js';

const escapeHtml = s => String(s).replace(/[&<>"']/g, ch => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
));

const jerseyTexCache = new Map();

function drawStar(ctx, cx, cy, spikes, outerR, innerR, color) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function makeJerseyTexture(teamColor, accentColor, num) {
  const key = `std:${teamColor}:${num}`;
  if (jerseyTexCache.has(key)) return jerseyTexCache.get(key);

  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = teamColor;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle fabric weave
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let x = 0; x < 128; x += 6) ctx.fillRect(x, 0, 1, 128);

  // Collar + chest stripe trim
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(0, 0, 128, 10);
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, 26, 128, 14);
  ctx.globalAlpha = 1;

  // Front & back jersey numbers
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.font = 'bold 46px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 33, 70);
  ctx.fillText(String(num), 97, 70);
  ctx.fillStyle = '#fff6df';
  ctx.fillText(String(num), 32, 68);
  ctx.fillText(String(num), 96, 68);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  jerseyTexCache.set(key, tex);
  return tex;
}

function makeGorlaJerseyTexture(teamColor, dress, num) {
  const key = `gor:${teamColor}:${dress.id}:${num}`;
  if (jerseyTexCache.has(key)) return jerseyTexCache.get(key);

  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext('2d');

  // Distinct bright captain dress base
  ctx.fillStyle = dress.body;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle diagonal captain sash across front & back
  ctx.fillStyle = dress.sash;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.moveTo(0, 18); ctx.lineTo(18, 18); ctx.lineTo(74, 118); ctx.lineTo(54, 118);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(64, 18); ctx.lineTo(82, 18); ctx.lineTo(138, 118); ctx.lineTo(118, 118);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;

  // Fine woven texture
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1);

  // Team color collar + hem trim so team identity stays crystal clear
  ctx.fillStyle = teamColor;
  ctx.fillRect(0, 0, 128, 16);
  ctx.fillRect(0, 112, 128, 16);

  // Bold crown stripe under collar
  ctx.fillStyle = dress.sash;
  ctx.fillRect(0, 16, 128, 5);

  // Star emblem + high-contrast number on front & back
  drawStar(ctx, 32, 64, 5, 32, 15, 'rgba(0,0,0,0.38)');
  drawStar(ctx, 96, 64, 5, 32, 15, 'rgba(0,0,0,0.38)');
  drawStar(ctx, 32, 62, 5, 29, 13, teamColor);
  drawStar(ctx, 96, 62, 5, 29, 13, teamColor);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 32, 64);
  ctx.fillText(String(num), 96, 64);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  jerseyTexCache.set(key, tex);
  return tex;
}

function buildRunnerRig(teamIdx, playerIdx) {
  const tm = TEAMS[teamIdx];
  const meta = PLAYER_META[teamIdx][playerIdx % PLAYER_META[teamIdx].length];

  const skinMat = new THREE.MeshStandardMaterial({ color: SKINS[meta.skin], roughness: 0.62, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#18110c', roughness: 0.82 });
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: makeJerseyTexture(tm.color, tm.accent, playerIdx + 1),
    roughness: 0.72,
    metalness: 0.02
  });
  const shortsMat = new THREE.MeshStandardMaterial({ color: tm.shorts, roughness: 0.86 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#3a302b', roughness: 0.74 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#e6dec8', roughness: 0.9 });

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const scaleY = meta.height;
  const scaleXZ = meta.build;
  body.scale.set(scaleXZ, scaleY, scaleXZ);

  // Soft contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 22).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.30, depthWrite: false })
  );
  shadow.position.y = 0.022;
  root.add(shadow);

  // Gorla glowing ground ring (emissive for subtle golden bloom in dusk!)
  const gorlaRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.52, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.92, side: THREE.DoubleSide })
  );
  gorlaRing.position.y = 0.036;
  gorlaRing.visible = false;
  root.add(gorlaRing);

  // Torso (slightly tapered athletic jersey)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.165, 0.54, 14), jerseyMat);
  torso.position.y = 1.13;
  torso.castShadow = true;
  body.add(torso);

  // Shoulder capsule for stronger athletic silhouette
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.32, 4, 8).rotateX(Math.PI / 2), jerseyMat);
  shoulders.position.y = 1.32;
  shoulders.castShadow = true;
  body.add(shoulders);

  // Shorts / Pelvis
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.185, 0.27, 12), shortsMat);
  shorts.position.y = 0.78;
  shorts.castShadow = true;
  body.add(shorts);

  // Neck + Head + Hair cap
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.078, 0.12, 8), skinMat);
  neck.position.y = 1.42;
  body.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), skinMat);
  head.position.y = 1.57;
  head.scale.set(0.95, 1.08, 0.98);
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.164, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  hair.position.set(-0.01, 1.59, 0);
  hair.rotation.z = 0.18;
  hair.castShadow = true;
  body.add(hair);

  // Subtle facing nose cue for unmistakable 3D orientation
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.05), skinMat);
  nose.position.set(0.152, 1.55, 0);
  body.add(nose);

  // Glowing captain headband/crown shown only when this player is the Gorla
  const gorlaBandMat = new THREE.MeshStandardMaterial({
    color: '#ffe45c',
    emissive: '#ffcf33',
    emissiveIntensity: 0.75,
    roughness: 0.3
  });
  const gorlaBand = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.022, 8, 20).rotateX(Math.PI / 2), gorlaBandMat);
  gorlaBand.position.y = 1.62;
  gorlaBand.visible = false;
  body.add(gorlaBand);

  const makeLimb = (x, y, len, rad, topMat, botMat, isLeg) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len * 0.42, 4, 8), topMat);
    upper.position.y = -len * 0.28;
    upper.castShadow = true;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(rad * 0.84, len * 0.42, 4, 8), botMat);
    lower.position.y = -len * 0.68;
    lower.castShadow = true;
    pivot.add(upper, lower);
    if (isLeg) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.072, 0.115), shoeMat);
      shoe.position.set(0.06, -len + 0.048, 0);
      shoe.castShadow = true;
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.12), soleMat);
      sole.position.set(0.06, -len + 0.011, 0);
      pivot.add(shoe, sole);
    }
    body.add(pivot);
    return pivot;
  };

  const legL = makeLimb(0, 0.72, 0.72, 0.072, shortsMat, skinMat, true);
  legL.position.z = -0.095;
  const legR = makeLimb(0, 0.72, 0.72, 0.072, shortsMat, skinMat, true);
  legR.position.z = 0.095;

  const armL = makeLimb(0, 1.32, 0.56, 0.055, jerseyMat, skinMat, false);
  armL.position.z = -0.235;
  const armR = makeLimb(0, 1.32, 0.56, 0.055, jerseyMat, skinMat, false);
  armR.position.z = 0.235;

  return {
    root,
    body,
    shadow,
    gorlaRing,
    gorlaBand,
    jerseyMat,
    shortsMat,
    legL,
    legR,
    armL,
    armR,
    height: 1.80 * scaleY,
    materials: [skinMat, hairMat, jerseyMat, shortsMat, shoeMat, soleMat, gorlaBandMat],
    appliedKey: '',
    lastStep: 0
  };
}

function getDistinctDressIdx(S, teamIdx) {
  const d0 = ((S.gorDress?.[0] ?? 0) % GORLA_DRESSES.length + GORLA_DRESSES.length) % GORLA_DRESSES.length;
  let d1 = ((S.gorDress?.[1] ?? 1) % GORLA_DRESSES.length + GORLA_DRESSES.length) % GORLA_DRESSES.length;
  if (d1 === d0) d1 = (d0 + 1) % GORLA_DRESSES.length;
  return teamIdx === 0 ? d0 : d1;
}

function applyRunnerDress(rig, teamIdx, playerIdx, isGorla, dressIdx) {
  const tm = TEAMS[teamIdx];
  const dress = GORLA_DRESSES[(dressIdx ?? 0) % GORLA_DRESSES.length];
  const key = isGorla ? `gor:${dress.id}` : 'std';
  if (rig.appliedKey === key) return dress;
  rig.appliedKey = key;

  if (isGorla) {
    rig.jerseyMat.map = makeGorlaJerseyTexture(tm.color, dress, playerIdx + 1);
    rig.jerseyMat.emissive.set(dress.body);
    rig.jerseyMat.emissiveIntensity = 0.18;
    rig.shortsMat.color.set(dress.shorts);
    rig.gorlaRing.material.color.set(dress.ring);
    rig.gorlaBand.material.color.set(dress.band);
    rig.gorlaBand.material.emissive.set(dress.ring);
    rig.gorlaBand.visible = true;
  } else {
    rig.jerseyMat.map = makeJerseyTexture(tm.color, tm.accent, playerIdx + 1);
    rig.jerseyMat.emissive.set('#000000');
    rig.jerseyMat.emissiveIntensity = 0.0;
    rig.shortsMat.color.set(tm.shorts);
    rig.gorlaBand.visible = false;
  }
  rig.jerseyMat.needsUpdate = true;
  return dress;
}

export function createActors(scene, markersContainer, { onFootstep } = {}) {
  const rigs = [];
  const tagEls = [];
  const projVec = new THREE.Vector3();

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

  function animateRig(rig, { moving, speed, ph, lift, reach, out, turnLean = 0, time = 0, idx = 0 }) {
    const breath = moving ? 0 : Math.sin(time * 2.4 + idx * 1.1) * 0.016;
    const bob = lift > 0.01 ? 0 : moving ? Math.abs(Math.cos(ph)) * 0.075 * Math.min(1, speed / 3.5) : breath;
    rig.body.position.y = lift + bob;
    rig.body.rotation.z = lift > 0.01 ? -0.24 : moving ? -0.06 - 0.10 * Math.min(1, speed / 4.3) : 0;
    rig.body.rotation.x = lift > 0.01 ? 0 : turnLean;

    if (lift > 0.01) {
      rig.legL.rotation.z = -0.62;
      rig.legR.rotation.z = 0.72;
      rig.armL.rotation.z = 1.7;
      rig.armR.rotation.z = 1.9;
    } else if (moving) {
      const amp = Math.min(1, speed / 3.7);
      const swing = Math.sin(ph) * 0.88 * amp;
      rig.legL.rotation.z = swing;
      rig.legR.rotation.z = -swing;
      rig.armL.rotation.z = -swing * 0.9;
      rig.armR.rotation.z = reach ? 1.4 : swing * 0.9;
    } else {
      rig.legL.rotation.z = 0;
      rig.legR.rotation.z = 0;
      rig.armL.rotation.z = 0.04 + breath * 1.2;
      rig.armR.rotation.z = reach ? 1.4 : -0.04 - breath * 1.2;
    }

    const shScale = Math.max(0.45, 1 - lift / 3.2);
    rig.shadow.scale.set(shScale, shScale, 1);

    const alpha = out ? 0.34 : 1.0;
    rig.materials.forEach(m => {
      m.transparent = out;
      m.opacity = alpha;
    });
  }

  function update(S, camera, width, height, myId, time = 0) {
    hideAll();
    if (S.phase === 'menu') return;

    let tagIdx = 0;
    const haloPulse = 1 + Math.sin(time * 5.2) * 0.08;

    if (S.phase === 'jump' && S.J) {
      const a = S.att;
      const gi = S.gor[a] != null ? S.gor[a] : 0;
      const rig = rigs[a][gi];
      const dressIdx = getDistinctDressIdx(S, a);
      const dress = applyRunnerDress(rig, a, gi, true, dressIdx);
      const f = Math.max(S.J.air, 0);
      const curX = Math.min(S.J.x + S.J.d * f, RULES.FIELD_LEN + 0.5);
      const lift = Math.sin(f * Math.PI) * RULES.JUMP_ARC_HEIGHT;

      rig.root.visible = true;
      rig.root.position.set(curX, 0, 0);
      rig.root.rotation.y = 0;
      rig.gorlaRing.visible = true;
      rig.gorlaRing.scale.setScalar(haloPulse);
      animateRig(rig, { moving: false, speed: 0, ph: 1, lift, reach: false, out: false, time, idx: gi });

      const el = ensureTag(tagIdx++);
      projVec.set(curX, rig.height + lift + 0.25, 0).project(camera);
      if (projVec.z < 1) {
        el.style.display = 'flex';
        el.style.left = `${(projVec.x * 0.5 + 0.5) * width}px`;
        el.style.top = `${(-projVec.y * 0.5 + 0.5) * height}px`;
        el.innerHTML = `<span class="gorla-pill"><i class="dress-dot" style="background:${dress.body}"></i>★ Gorla</span>`;
      }
      return;
    }

    for (const p of S.players) {
      const rig = rigs[p.t][p.i];
      const wz = toWorldZ(p.y);
      const speed = Math.hypot(p.vx, p.vy);
      const moving = speed > 0.14;
      const dressIdx = getDistinctDressIdx(S, p.t);
      const dress = applyRunnerDress(rig, p.t, p.i, p.gor, dressIdx);

      rig.root.visible = true;
      rig.root.position.set(p.x, 0, wz);
      rig.root.rotation.y = -p.faceAngle;
      rig.gorlaRing.visible = p.gor && !p.out;
      if (rig.gorlaRing.visible) rig.gorlaRing.scale.setScalar(haloPulse);

      animateRig(rig, {
        moving,
        speed,
        ph: p.ph,
        lift: 0,
        reach: p.reach,
        out: p.out,
        turnLean: p.turnLean || 0,
        time,
        idx: p.t * 6 + p.i
      });

      // Emit footstep dust puffs & soft grass step sound at stride peaks
      if (onFootstep && moving && !p.out && !p.free && speed > 2.2) {
        const stride = Math.floor(p.ph / Math.PI);
        if (stride !== rig.lastStep) {
          rig.lastStep = stride;
          onFootstep(p.x, wz, p.me);
        }
      }

      const showSafe = p.at && p.safe && !p.free && !p.out && p.stay > 0 && S.phase === 'run';
      if (p.gor || p.name || showSafe) {
        const el = ensureTag(tagIdx++);
        projVec.set(p.x, rig.height + 0.24, wz).project(camera);
        if (projVec.z < 1) {
          let html = '';
          if (p.name) {
            const mine = myId && p.ctrl && p.ctrl.startsWith(myId + ':');
            html += `<span class="you-pill">${mine ? '▼ ' : ''}${escapeHtml(p.name)}</span>`;
          }
          if (p.gor) html += `<span class="gorla-pill"><i class="dress-dot" style="background:${dress.body}"></i>★ Gorla</span>`;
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

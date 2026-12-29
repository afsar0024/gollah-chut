// Realistic PBR 40m x 14m Gollachut field: color + roughness + bump textures,
// weathered chalk lines catching dusk shadows, bamboo golla post & animated safe/rest markers

import * as THREE from 'three';
import { RULES, TEAMS, toWorldZ } from './config.js';
import { goalLineOf, restCirclesOf } from './state.js';

function createFieldMaps() {
  const W = 1024;
  const H = 512;

  const colCv = document.createElement('canvas');
  colCv.width = W; colCv.height = H;
  const cCtx = colCv.getContext('2d');

  const rghCv = document.createElement('canvas');
  rghCv.width = W; rghCv.height = H;
  const rCtx = rghCv.getContext('2d');

  const bmpCv = document.createElement('canvas');
  bmpCv.width = W; bmpCv.height = H;
  const bCtx = bmpCv.getContext('2d');

  // Blended meadow grass edges + compacted ochre village soil running lane
  const grad = cCtx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, '#446326');
  grad.addColorStop(0.18, '#55732c');
  grad.addColorStop(0.32, '#7d7a3c');
  grad.addColorStop(0.42, '#9e8150');
  grad.addColorStop(0.50, '#ad8e58');
  grad.addColorStop(0.58, '#9e8150');
  grad.addColorStop(0.68, '#7d7a3c');
  grad.addColorStop(0.82, '#55732c');
  grad.addColorStop(1.0, '#415e24');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, W, H);

  // Base roughness: matte grass (bright) vs smoother packed damp dirt lane (darker)
  const rGrad = rCtx.createLinearGradient(0, 0, 0, H);
  rGrad.addColorStop(0.0, '#e6e6e6');
  rGrad.addColorStop(0.34, '#d8d8d8');
  rGrad.addColorStop(0.50, '#b5b5b5');
  rGrad.addColorStop(0.66, '#d8d8d8');
  rGrad.addColorStop(1.0, '#e6e6e6');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, W, H);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  // Deterministic organic mottling + turf wear + soil pebbles
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 3 + rand() * 19;
    const onLane = Math.abs(y - H / 2) < H * 0.2;

    cCtx.fillStyle = onLane
      ? `rgba(${120 + Math.floor(rand() * 48)},${94 + Math.floor(rand() * 34)},${52 + Math.floor(rand() * 24)},0.11)`
      : `rgba(${56 + Math.floor(rand() * 44)},${88 + Math.floor(rand() * 40)},${28 + Math.floor(rand() * 22)},0.14)`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    // Damp patches on roughness map
    const rv = onLane ? 135 + Math.floor(rand() * 70) : 195 + Math.floor(rand() * 45);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.16)`;
    rCtx.beginPath();
    rCtx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    rCtx.fill();

    // Micro-bump variation
    const bv = Math.floor(96 + rand() * 68);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.18)`;
    bCtx.beginPath();
    bCtx.arc(x, y, 2 + rand() * 6, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Subtle foot-traffic path stripes near the middle
  for (let i = 0; i < 450; i++) {
    const x = rand() * W;
    const y = H * 0.36 + rand() * H * 0.28;
    cCtx.fillStyle = `rgba(92,68,38,0.12)`;
    cCtx.fillRect(x, y, 6 + rand() * 14, 1.5);
  }

  const map = new THREE.CanvasTexture(colCv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rghCv);
  roughnessMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bmpCv);
  bumpMap.anisotropy = 4;

  return { map, roughnessMap, bumpMap };
}

function makeLineStrip(x1, z1, x2, z2, width, color, y = 0.025, emissive = null) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const geo = new THREE.PlaneGeometry(len, width);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
    ...(emissive ? { emissive, emissiveIntensity: 0.35 } : {})
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  mesh.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  mesh.receiveShadow = true;
  return mesh;
}

function makeRingMesh(radius, thickness, color, opacity = 0.9, y = 0.03, emissive = null) {
  const geo = new THREE.RingGeometry(radius - thickness / 2, radius + thickness / 2, 56);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.88,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    ...(emissive ? { emissive, emissiveIntensity: 0.4 } : {})
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

function makeDiscMesh(radius, color, opacity = 0.14, y = 0.016) {
  const geo = new THREE.CircleGeometry(radius, 48);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  return mesh;
}

function makeTextSprite(text, color = '#fff6df') {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 48;
  const ctx = cv.getContext('2d');
  ctx.font = 'bold 26px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillText(text, 66, 26);
  ctx.fillStyle = color;
  ctx.fillText(text, 64, 24);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.35, 0.88, 1);
  return sp;
}

export function createField(scene) {
  const root = new THREE.Group();
  scene.add(root);

  // Outer village meadow ground extending smoothly to horizon
  const outerGeo = new THREE.PlaneGeometry(190, 150);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshStandardMaterial({ color: '#3f5a23', roughness: 0.96, metalness: 0.0 });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.set(20, -0.025, 0);
  outer.receiveShadow = true;
  root.add(outer);

  // Main 40m x 14m PBR field surface
  const maps = createFieldMaps();
  const fieldGeo = new THREE.PlaneGeometry(RULES.FIELD_LEN + 8, RULES.FIELD_WID + 6);
  fieldGeo.rotateX(-Math.PI / 2);
  const fieldMat = new THREE.MeshStandardMaterial({
    map: maps.map,
    roughnessMap: maps.roughnessMap,
    bumpMap: maps.bumpMap,
    bumpScale: 0.055,
    roughness: 0.92,
    metalness: 0.0
  });
  const fieldMesh = new THREE.Mesh(fieldGeo, fieldMat);
  fieldMesh.position.set(RULES.FIELD_LEN / 2, 0, 0);
  fieldMesh.receiveShadow = true;
  root.add(fieldMesh);

  // Weathered chalk boundaries (wider & clearer for the larger side-to-side field)
  const zTop = toWorldZ(-0.2);
  const zBot = toWorldZ(RULES.FIELD_WID + 0.2);
  root.add(makeLineStrip(0, zTop, RULES.FIELD_LEN, zTop, 0.20, '#f2e8ce'));
  root.add(makeLineStrip(0, zBot, RULES.FIELD_LEN, zBot, 0.20, '#f2e8ce'));
  root.add(makeLineStrip(0, zTop, 0, zBot, 0.16, '#ede2c6'));

  // Bold glowing 40m GOLD finish line (the REAL line attackers must cross!)
  const finishLine = makeLineStrip(RULES.FIELD_LEN, zTop, RULES.FIELD_LEN, zBot, 0.44, '#ffd954', 0.032, '#ffae1a');
  root.add(finishLine);
  const finishStrip = makeLineStrip(RULES.FIELD_LEN + 0.9, zTop, RULES.FIELD_LEN + 0.9, zBot, 1.8, '#ffe066', 0.015, '#ffbe2e');
  finishStrip.material.opacity = 0.16;
  root.add(finishStrip);

  // Twin golden finish corner pylons with flags at both ends of the 40m line
  const pylonMat = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ff9d1a', emissiveIntensity: 0.45, roughness: 0.35 });
  const finishFlagMat = new THREE.MeshStandardMaterial({ color: '#ffe14d', emissive: '#ffae24', emissiveIntensity: 0.35, side: THREE.DoubleSide });
  [zTop, zBot].forEach(cz => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.2, 8), pylonMat);
    pole.position.set(RULES.FIELD_LEN, 1.1, cz);
    root.add(pole);
    const fShape = new THREE.Shape();
    fShape.moveTo(0, 0); fShape.lineTo(0.85, 0.2); fShape.lineTo(0, 0.42); fShape.closePath();
    const fl = new THREE.Mesh(new THREE.ShapeGeometry(fShape), finishFlagMat);
    fl.position.set(RULES.FIELD_LEN + 0.04, 1.72, cz);
    root.add(fl);
  });

  // 10m distance ticks + labels
  for (let m = 0; m <= RULES.FIELD_LEN; m += 10) {
    root.add(makeLineStrip(m, zBot - 0.45, m, zBot + 0.45, 0.14, '#f4ead0'));
    const lbl = makeTextSprite(m === RULES.FIELD_LEN ? 'FINISH 40m' : `${m}m`, m === RULES.FIELD_LEN ? '#ffe066' : '#fff4d6');
    lbl.position.set(m, 0.56, zBot + 1.35);
    if (m === RULES.FIELD_LEN) lbl.scale.set(3.4, 1.0, 1);
    root.add(lbl);
  }

  // Keep safeLine reference synced to the 40m gold finish line (no confusing mid-field white line)
  const safeLine = finishLine;

  const attGollaSafe = makeRingMesh(RULES.GOLLA_SAFE_R, 0.13, '#f5ecd4', 0.94);
  const attGollaFill = makeDiscMesh(RULES.GOLLA_SAFE_R, '#fff4d2', 0.12);
  const attGollaExcl = makeRingMesh(RULES.DEF_EXCLUDE_R, 0.075, '#f5c03d', 0.52, 0.022, '#f5c03d');
  const defGollaRing = makeRingMesh(0.68, 0.14, TEAMS[1].color, 0.95);
  root.add(attGollaSafe, attGollaFill, attGollaExcl, defGollaRing);

  // Bamboo golla post + soil mound + animated cloth pennant
  const postGroup = new THREE.Group();
  const mound = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.42, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: '#6b4d2a', roughness: 0.96 })
  );
  mound.position.y = 0.06;
  mound.receiveShadow = true;
  postGroup.add(mound);

  const postMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.088, 1.62, 10),
    new THREE.MeshStandardMaterial({ color: '#8a6234', roughness: 0.82 })
  );
  postMesh.position.y = 0.81;
  postMesh.castShadow = true;
  postGroup.add(postMesh);

  const flagMat = new THREE.MeshStandardMaterial({
    color: TEAMS[0].color,
    side: THREE.DoubleSide,
    roughness: 0.72
  });
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.lineTo(0.82, 0.17);
  flagShape.lineTo(0, 0.44);
  flagShape.closePath();
  const flagMesh = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), flagMat);
  flagMesh.position.set(0.04, 1.18, 0);
  flagMesh.castShadow = true;
  postGroup.add(flagMesh);
  root.add(postGroup);

  // Two small rest circles with subtle animated pulse ring when occupied
  const restGroups = [0, 1].map(() => {
    const grp = new THREE.Group();
    const disc = makeDiscMesh(RULES.REST_R, '#b7f2b0', 0.16);
    const ring = makeRingMesh(RULES.REST_R, 0.11, '#f4ead0', 0.92, 0.03, '#7ef29d');
    grp.add(disc, ring);
    grp.userData.ring = ring;
    grp.userData.disc = disc;
    root.add(grp);
    return grp;
  });

  // Jump progress path & landing markers
  const jumpGroup = new THREE.Group();
  const jumpLine = makeLineStrip(0, 0, 1, 0, 0.16, '#ffe14d', 0.038, '#ffae30');
  const jumpTargetRing = makeRingMesh(0.56, 0.12, '#ffe14d', 0.95, 0.04, '#ffae30');
  jumpGroup.add(jumpLine, jumpTargetRing);
  const jumpMarkMeshes = [0, 1, 2, 3].map(() => {
    const m = makeRingMesh(0.32, 0.08, '#ffe14d', 0.85, 0.036, '#ffae30');
    m.visible = false;
    jumpGroup.add(m);
    return m;
  });
  root.add(jumpGroup);

  function applyMood(mood) {
    // Field gets slightly glossier in monsoon rain
    fieldMat.roughness = 0.94 - mood.wetness * 0.24;
    outerMat.color.set(mood.id === 'monsoon' ? '#334d24' : mood.id === 'afternoon' ? '#4c6e29' : '#3d5622');
  }

  function update(S, time) {
    const a = S.att;
    const playing = S.phase !== 'menu';

    safeLine.visible = playing;
    attGollaSafe.visible = playing;
    attGollaFill.visible = playing;
    attGollaExcl.visible = playing;
    defGollaRing.visible = playing;
    postGroup.visible = playing;

    if (playing) {
      const gx = S.golla[a];
      const dgx = S.golla[1 - a];
      const glX = goalLineOf(S);

      safeLine.position.x = glX;
      safeLine.material.emissiveIntensity = 0.42 + 0.18 * Math.sin(time * 3.0);
      attGollaSafe.position.x = gx;
      attGollaFill.position.x = gx;
      attGollaExcl.position.x = gx;
      defGollaRing.position.x = dgx;
      defGollaRing.material.color.set(TEAMS[1 - a].color);

      postGroup.position.set(gx, 0, 0);
      flagMat.color.set(TEAMS[a].color);
      flagMesh.rotation.y = Math.sin(time * 4.2) * 0.26 + 0.08 * Math.sin(time * 9.5);

      const rests = restCirclesOf(S);
      restGroups.forEach((grp, idx) => {
        if (rests[idx]) {
          grp.visible = true;
          grp.position.set(rests[idx].x, 0, toWorldZ(rests[idx].y));
          const occupied = S.players.some(p => p.at && !p.out && !p.free && Math.hypot(p.x - rests[idx].x, p.y - rests[idx].y) < RULES.REST_R);
          const pulse = occupied ? 0.55 + 0.35 * Math.sin(time * 7.5) : 0.14;
          grp.userData.ring.material.emissiveIntensity = pulse;
          grp.userData.disc.material.opacity = occupied ? 0.26 : 0.14;
        } else {
          grp.visible = false;
        }
      });
    } else {
      restGroups.forEach(grp => (grp.visible = false));
    }

    // Jump trail visualization
    jumpGroup.visible = S.phase === 'jump' && Boolean(S.J);
    if (jumpGroup.visible) {
      const J = S.J;
      const f = Math.max(J.air, 0);
      const curX = Math.min(J.x + J.d * f, RULES.FIELD_LEN);
      const span = Math.max(0.01, curX - J.from);
      jumpLine.position.x = J.from + span / 2;
      jumpLine.scale.x = span;
      jumpTargetRing.position.x = Math.min(J.x, RULES.FIELD_LEN);
      jumpTargetRing.scale.setScalar(1 + Math.sin(time * 5.0) * 0.06);

      jumpMarkMeshes.forEach((m, i) => {
        if (J.marks[i] != null) {
          m.visible = true;
          m.position.x = J.marks[i];
        } else {
          m.visible = false;
        }
      });
    }
  }

  return { root, update, applyMood };
}

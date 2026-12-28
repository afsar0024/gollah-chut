// Stage 1: 3D 40m x 14m Gollachut field, chalk markings, golla post, safe line & rest circles

import * as THREE from 'three';
import { RULES, TEAMS, toWorldZ } from './config.js';
import { goalLineOf, restCirclesOf } from './state.js';

function createGroundTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 512;
  const ctx = cv.getContext('2d');

  // Rich blended grass surround with bare soil running lane
  const grad = ctx.createLinearGradient(0, 0, 0, cv.height);
  grad.addColorStop(0, '#53732c');
  grad.addColorStop(0.24, '#6a8434');
  grad.addColorStop(0.38, '#9e8452');
  grad.addColorStop(0.5, '#b1945c');
  grad.addColorStop(0.62, '#9e8452');
  grad.addColorStop(0.76, '#6a8434');
  grad.addColorStop(1, '#4d6b29');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cv.width, cv.height);

  // Subtle organic mottling
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3200; i++) {
    const x = rand() * cv.width;
    const y = rand() * cv.height;
    const r = 4 + rand() * 18;
    const onLane = Math.abs(y - cv.height / 2) < cv.height * 0.19;
    ctx.fillStyle = onLane
      ? `rgba(${130 + Math.floor(rand() * 45)},${102 + Math.floor(rand() * 35)},${56 + Math.floor(rand() * 25)},0.12)`
      : `rgba(${68 + Math.floor(rand() * 40)},${98 + Math.floor(rand() * 38)},${32 + Math.floor(rand() * 24)},0.13)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeLineStrip(x1, z1, x2, z2, width, color, y = 0.025) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const geo = new THREE.PlaneGeometry(len, width);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.94 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  mesh.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  return mesh;
}

function makeRingMesh(radius, thickness, color, opacity = 0.92, y = 0.03) {
  const geo = new THREE.RingGeometry(radius - thickness / 2, radius + thickness / 2, 48);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  return mesh;
}

function makeDiscMesh(radius, color, opacity = 0.14, y = 0.015) {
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
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(text, 66, 26);
  ctx.fillStyle = color;
  ctx.fillText(text, 64, 24);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.4, 0.9, 1);
  return sp;
}

export function createField(scene) {
  const root = new THREE.Group();
  scene.add(root);

  // Outer meadow ground extending far to horizon (upgraded with village scenery in Stage 3)
  const outerGeo = new THREE.PlaneGeometry(180, 140);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshStandardMaterial({ color: '#4d6a2b', roughness: 0.96, metalness: 0.0 });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.set(20, -0.02, 0);
  outer.receiveShadow = true;
  root.add(outer);

  // Main 40 m x 14 m playable field surface (+ small apron)
  const fieldGeo = new THREE.PlaneGeometry(RULES.FIELD_LEN + 6, RULES.FIELD_WID + 6);
  fieldGeo.rotateX(-Math.PI / 2);
  const fieldMat = new THREE.MeshStandardMaterial({
    map: createGroundTexture(),
    roughness: 0.94,
    metalness: 0.0
  });
  const fieldMesh = new THREE.Mesh(fieldGeo, fieldMat);
  fieldMesh.position.set(RULES.FIELD_LEN / 2, 0, 0);
  fieldMesh.receiveShadow = true;
  root.add(fieldMesh);

  // Static field boundaries
  const zTop = toWorldZ(-0.2);
  const zBot = toWorldZ(RULES.FIELD_WID + 0.2);
  root.add(makeLineStrip(0, zTop, RULES.FIELD_LEN, zTop, 0.14, '#f4ead0'));
  root.add(makeLineStrip(0, zBot, RULES.FIELD_LEN, zBot, 0.14, '#f4ead0'));
  root.add(makeLineStrip(0, zTop, 0, zBot, 0.12, '#f4ead0'));
  // Gold 40 m finish line
  root.add(makeLineStrip(RULES.FIELD_LEN, zTop, RULES.FIELD_LEN, zBot, 0.28, '#ffd23f'));

  // 10 m distance ticks + ground labels
  for (let m = 0; m <= RULES.FIELD_LEN; m += 10) {
    root.add(makeLineStrip(m, zBot - 0.35, m, zBot + 0.35, 0.1, '#fff6df'));
    const lbl = makeTextSprite(`${m}m`, m === RULES.FIELD_LEN ? '#ffe066' : '#fff6df');
    lbl.position.set(m, 0.48, zBot + 1.15);
    root.add(lbl);
  }

  // Dynamic elements (updated per round/phase)
  const safeLine = makeLineStrip(0, zTop, 0, zBot, 0.18, '#ffffff', 0.032);
  root.add(safeLine);

  const attGollaSafe = makeRingMesh(RULES.GOLLA_SAFE_R, 0.12, '#ffffff', 0.95);
  const attGollaFill = makeDiscMesh(RULES.GOLLA_SAFE_R, '#ffffff', 0.14);
  const attGollaExcl = makeRingMesh(RULES.DEF_EXCLUDE_R, 0.07, '#ffd23f', 0.55, 0.022);
  const defGollaRing = makeRingMesh(0.65, 0.14, TEAMS[1].color, 0.95);
  root.add(attGollaSafe, attGollaFill, attGollaExcl, defGollaRing);

  // Bamboo golla post + team flag
  const postGroup = new THREE.Group();
  const postMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.09, 1.55, 10),
    new THREE.MeshStandardMaterial({ color: '#7a5228', roughness: 0.85 })
  );
  postMesh.position.y = 0.775;
  postMesh.castShadow = true;
  postGroup.add(postMesh);

  const flagMat = new THREE.MeshStandardMaterial({ color: TEAMS[0].color, side: THREE.DoubleSide, roughness: 0.7 });
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0);
  flagShape.lineTo(0.75, 0.18);
  flagShape.lineTo(0, 0.42);
  flagShape.closePath();
  const flagMesh = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), flagMat);
  flagMesh.position.set(0.04, 1.12, 0);
  flagMesh.castShadow = true;
  postGroup.add(flagMesh);
  root.add(postGroup);

  // Two small rest circles
  const restGroups = [0, 1].map(() => {
    const grp = new THREE.Group();
    grp.add(makeDiscMesh(RULES.REST_R, '#d9f5d0', 0.18));
    grp.add(makeRingMesh(RULES.REST_R, 0.11, '#f4ead0', 0.92));
    root.add(grp);
    return grp;
  });

  // Jump progress path & landing markers
  const jumpGroup = new THREE.Group();
  const jumpLine = makeLineStrip(0, 0, 1, 0, 0.14, '#ffe14d', 0.036);
  const jumpTargetRing = makeRingMesh(0.55, 0.11, '#ffe14d', 0.95, 0.038);
  jumpGroup.add(jumpLine, jumpTargetRing);
  const jumpMarkMeshes = [0, 1, 2, 3].map(() => {
    const m = makeRingMesh(0.32, 0.08, '#ffe14d', 0.85, 0.035);
    m.visible = false;
    jumpGroup.add(m);
    return m;
  });
  root.add(jumpGroup);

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
      attGollaSafe.position.x = gx;
      attGollaFill.position.x = gx;
      attGollaExcl.position.x = gx;
      defGollaRing.position.x = dgx;
      defGollaRing.material.color.set(TEAMS[1 - a].color);

      postGroup.position.set(gx, 0, 0);
      flagMat.color.set(TEAMS[a].color);
      flagMesh.rotation.y = Math.sin(time * 3.8) * 0.22;

      const rests = restCirclesOf(S);
      restGroups.forEach((grp, idx) => {
        if (rests[idx]) {
          grp.visible = true;
          grp.position.set(rests[idx].x, 0, toWorldZ(rests[idx].y));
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

  return { root, update };
}

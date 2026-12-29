// Lightweight 3D FX: running/landing dust puffs, impact shockwave rings, celebratory sparkles
import * as THREE from 'three';

export function createFX(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // --- Soft dust puffs ---
  const MAX_DUST = 160;
  const dustGeo = new THREE.SphereGeometry(0.14, 7, 5);
  const dustMat = new THREE.MeshBasicMaterial({
    color: '#d4b888',
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, MAX_DUST);
  dustMesh.frustumCulled = false;
  dustMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(dustMesh);

  const dust = Array.from({ length: MAX_DUST }, () => ({
    life: 0, maxLife: 1, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, s: 1
  }));
  let dustCursor = 0;

  // --- Confetti / victory sparkles ---
  const MAX_SPARK = 140;
  const sparkGeo = new THREE.PlaneGeometry(0.14, 0.08);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95
  });
  const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARK);
  sparkMesh.frustumCulled = false;
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(sparkMesh);

  const sparkColor = new THREE.Color();
  const sparks = Array.from({ length: MAX_SPARK }, () => ({
    life: 0, maxLife: 1, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, vr: 0
  }));
  let sparkCursor = 0;

  // --- Ground shockwave rings (tags, safe-line passes, landings) ---
  const rings = [];
  const ringGeo = new THREE.RingGeometry(0.32, 0.48, 36);
  ringGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffe072',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    m.position.y = 0.06;
    m.visible = false;
    group.add(m);
    rings.push({ mesh: m, life: 0, maxLife: 0.5, scaleMax: 3 });
  }
  let ringCursor = 0;

  const dummy = new THREE.Object3D();

  function spawnDust(x, z, count = 1, power = 1, y = 0.08) {
    for (let i = 0; i < count; i++) {
      const p = dust[dustCursor++ % MAX_DUST];
      p.life = 0.45 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.x = x + (Math.random() - 0.5) * 0.25;
      p.y = y + Math.random() * 0.1;
      p.z = z + (Math.random() - 0.5) * 0.25;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.9) * power;
      p.vx = Math.cos(a) * spd;
      p.vy = (0.45 + Math.random() * 0.7) * power;
      p.vz = Math.sin(a) * spd;
      p.s = (0.65 + Math.random() * 0.55) * Math.min(1.6, power);
    }
  }

  function spawnRing(x, z, color = '#ffe072', scaleMax = 3.2, maxLife = 0.52) {
    const r = rings[ringCursor++ % rings.length];
    r.mesh.visible = true;
    r.mesh.position.set(x, 0.055, z);
    r.mesh.material.color.set(color);
    r.life = maxLife;
    r.maxLife = maxLife;
    r.scaleMax = scaleMax;
  }

  function spawnConfetti(x, z, palette = ['#ffe066', '#ff8c52', '#fff6df', '#72f09c'], count = 48) {
    for (let i = 0; i < count; i++) {
      const idx = sparkCursor++ % MAX_SPARK;
      const p = sparks[idx];
      p.life = 1.6 + Math.random() * 1.1;
      p.maxLife = p.life;
      p.x = x + (Math.random() - 0.5) * 1.2;
      p.y = 0.9 + Math.random() * 0.9;
      p.z = z + (Math.random() - 0.5) * 1.2;
      const a = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 3.8;
      p.vx = Math.cos(a) * spd;
      p.vy = 3.2 + Math.random() * 4.2;
      p.vz = Math.sin(a) * spd;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.vr = 4 + Math.random() * 7;
      sparkColor.set(palette[i % palette.length]);
      sparkMesh.setColorAt(idx, sparkColor);
    }
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  }

  function update(dt) {
    // Dust
    for (let i = 0; i < MAX_DUST; i++) {
      const p = dust[i];
      if (p.life > 0) {
        p.life -= dt;
        const t = 1 - Math.max(0, p.life / p.maxLife);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 0.45 * dt;
        p.vx *= 0.95;
        p.vz *= 0.95;
        const sc = p.s * (0.45 + t * 1.45) * (p.life > 0 ? Math.min(1, p.life * 3) : 0);
        dummy.position.set(p.x, Math.max(0.03, p.y), p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(sc);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      dustMesh.setMatrixAt(i, dummy.matrix);
    }
    dustMesh.instanceMatrix.needsUpdate = true;

    // Confetti
    for (let i = 0; i < MAX_SPARK; i++) {
      const p = sparks[i];
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 5.8 * dt;
        p.vx *= 0.985;
        p.vz *= 0.985;
        if (p.y < 0.04) {
          p.y = 0.04;
          p.vy = -p.vy * 0.25;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }
        p.rx += p.vr * dt;
        p.ry += p.vr * 0.7 * dt;
        const sc = p.life < 0.4 ? Math.max(0.01, p.life / 0.4) : 1;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, 0);
        dummy.scale.setScalar(sc);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      sparkMesh.setMatrixAt(i, dummy.matrix);
    }
    sparkMesh.instanceMatrix.needsUpdate = true;

    // Shockwave rings
    for (const r of rings) {
      if (r.life > 0) {
        r.life -= dt;
        const t = 1 - Math.max(0, r.life / r.maxLife);
        const eased = 1 - Math.pow(1 - t, 3);
        r.mesh.scale.setScalar(0.5 + eased * r.scaleMax);
        r.mesh.material.opacity = (1 - t) * 0.85;
        if (r.life <= 0) r.mesh.visible = false;
      }
    }
  }

  function setQuality(high) {
    dustMesh.visible = high;
  }

  return { spawnDust, spawnRing, spawnConfetti, update, setQuality };
}

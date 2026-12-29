// Realistic Bangladesh village scenery: atmospheric sky, clouds, stars, cottages,
// curved palms, lanterns with flicker, bamboo fence, fireflies, smoke, rain, grass, pond & puddles
import * as THREE from 'three';
import { rnd } from './config.js';
import { MOODS } from './moods.js';

function makeMudTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#9c7249';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 9;
    ctx.fillStyle = `rgba(${120 + Math.floor(Math.random() * 55)},${84 + Math.floor(Math.random() * 40)},${48 + Math.floor(Math.random() * 26)},0.12)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Darker damp plaster base gradient
  const grad = ctx.createLinearGradient(0, 175, 0, 256);
  grad.addColorStop(0, 'rgba(40,26,16,0)');
  grad.addColorStop(1, 'rgba(40,26,16,0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTinRoofTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#738084';
  ctx.fillRect(0, 0, 256, 256);
  // Corrugation ribs
  for (let x = 0; x < 256; x += 10) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, 0, 4, 256);
    ctx.fillStyle = 'rgba(20,24,28,0.16)';
    ctx.fillRect(x + 5, 0, 4, 256);
  }
  // Subtle rust weathering streaks
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = `rgba(${110 + Math.floor(Math.random() * 35)},${62 + Math.floor(Math.random() * 25)},${38},0.16)`;
    ctx.fillRect(x, y, 4 + Math.random() * 12, 14 + Math.random() * 38);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function makeWaterBumpTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const rx = 8 + Math.random() * 26;
    const ry = 2 + Math.random() * 6;
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    const v = Math.random() > 0.5 ? 190 : 75;
    g.addColorStop(0, `rgba(${v},${v},${v},0.22)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.86, ...extra });

export function createScenery(scene, renderer, initialMood = MOODS.dusk) {
  const root = new THREE.Group();
  scene.add(root);

  const add = (geo, m, x, y, z, parent = root) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };

  // --- Physically-inspired atmospheric sky dome (sun disk, Mie glow, drifting clouds, stars) ---
  const skyUniforms = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color(...initialMood.skyZenith) },
    uMid: { value: new THREE.Color(...initialMood.skyMid) },
    uHorizon: { value: new THREE.Color(...initialMood.skyHorizon) },
    uSunColor: { value: new THREE.Color(...initialMood.sunDiskColor) },
    uSunDir: { value: new THREE.Vector3(...initialMood.sunDir).normalize() },
    uCloudColor: { value: new THREE.Color(...initialMood.cloudColor) },
    uCloudShadow: { value: new THREE.Color(...initialMood.cloudShadow) },
    uCloudDensity: { value: initialMood.cloudDensity },
    uStarStrength: { value: initialMood.starStrength }
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uCloudColor;
      uniform vec3 uCloudShadow;
      uniform float uCloudDensity;
      uniform float uStarStrength;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.08;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Smooth vertical atmospheric gradient
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        sky = mix(sky, uZenith, smoothstep(0.18, 0.72, h));

        // Mie forward scattering + solar disk glow
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float haze = pow(sunCos, 5.5) * 0.42 * (1.0 - smoothstep(0.0, 0.55, h));
        float halo = pow(sunCos, 42.0) * 0.55;
        float disk = smoothstep(0.9965, 0.9988, sunCos) * 2.2;
        float sunFade = 1.0 - uCloudDensity * 0.72;
        sky += uSunColor * (haze + halo + disk * sunFade);

        // Soft drifting clouds
        if (d.y > 0.02) {
          vec2 cuv = d.xz / (d.y + 0.16) * 1.45 + vec2(uTime * 0.014, uTime * 0.005);
          float cl = fbm(cuv);
          float cl2 = fbm(cuv * 1.8 - vec2(uTime * 0.009, 0.0));
          float threshold = mix(0.62, 0.28, uCloudDensity);
          float mask = smoothstep(threshold, threshold + 0.28, cl * 0.7 + cl2 * 0.35);
          float horizonFade = smoothstep(0.02, 0.18, d.y);
          float sunEdge = smoothstep(0.35, 0.95, sunCos) * 0.6 + 0.25;
          vec3 cloudCol = mix(uCloudShadow, uCloudColor, clamp(sunEdge + (1.0 - cl) * 0.4, 0.0, 1.0));
          sky = mix(sky, cloudCol, mask * horizonFade * 0.85);
        }

        // Subtle early evening stars
        if (uStarStrength > 0.01 && d.y > 0.12) {
          vec2 suv = floor(d.xz / (d.y + 0.05) * 110.0);
          float st = hash(suv);
          if (st > 0.992) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.5 + st * 400.0);
            float vis = smoothstep(0.14, 0.55, d.y) * uStarStrength * (1.0 - uCloudDensity * 0.85);
            sky += vec3(0.95, 0.96, 1.0) * vis * twinkle * 0.95;
          }
        }

        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `
  });

  const skyGeo = new THREE.SphereGeometry(200, 40, 22);
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.position.x = 20;
  root.add(sky);

  // Offscreen PMREM environment map generator
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  let envRT = null;

  function rebuildEnv() {
    const skyScene = new THREE.Scene();
    const envSky = new THREE.Mesh(skyGeo, skyMat);
    skyScene.add(envSky);
    const nextRT = pmrem.fromScene(skyScene, 0, 0.1, 300);
    if (envRT) envRT.dispose();
    envRT = nextRT;
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.55;
    waterMat.envMap = envRT.texture;
    waterMat.needsUpdate = true;
  }

  // --- Shared PBR materials ---
  const mudTex = makeMudTexture();
  const tinTex = makeTinRoofTexture();
  const waterBump = makeWaterBumpTexture();

  const wallMat = new THREE.MeshStandardMaterial({ map: mudTex, roughness: 0.92, metalness: 0.0 });
  const tinMat = new THREE.MeshStandardMaterial({
    map: tinTex,
    metalness: 0.58,
    roughness: 0.42
  });
  const woodMat = mat('#4b311e', { roughness: 0.88 });
  const bambooMat = mat('#7b623b', { roughness: 0.78 });
  const thatchMat = mat('#a6874a', { roughness: 0.96 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#ffe09a',
    emissive: '#ff9d36',
    emissiveIntensity: initialMood.windowEmissive,
    roughness: 0.25
  });
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: '#ffe5a3',
    emissive: '#ff952b',
    emissiveIntensity: 2.2,
    roughness: 0.15
  });

  // --- Distant misty treeline silhouette ring for depth ---
  const hillMat = mat('#4b3a3e', { roughness: 1.0 });
  for (let i = 0; i < 24; i++) {
    const ang = Math.PI + (i / 23) * Math.PI;
    const dist = rnd(48, 66);
    const x = 20 + Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist * 0.65 - 8;
    const h = rnd(6, 13);
    const r = rnd(6, 11);
    const m = add(new THREE.SphereGeometry(r, 14, 10), hillMat, x, h * 0.18, z);
    m.scale.set(1.5, h / (r * 1.45), 0.72);
    m.castShadow = false;
    m.receiveShadow = false;
  }

  // --- Rural Bangladesh tin-roof cottages with verandas, shutters & smoke ---
  const smokeOrigin = [];
  [-3, 6.5, 16, 25.5, 34.5, 44].forEach((x, i) => {
    const z = -19.8 - (i % 2) * 3.8;
    const w = 4.6 + (i % 2) * 0.5;
    const h = 2.25;
    const house = new THREE.Group();
    house.position.set(x, 0, z);
    house.rotation.y = ((i % 3) - 1) * 0.06;
    root.add(house);

    // Raised plinth (vita)
    add(new THREE.BoxGeometry(w + 0.8, 0.34, 3.8), woodMat, 0, 0.17, 0.2, house);
    // Mud plaster walls
    add(new THREE.BoxGeometry(w, h, 3.0), wallMat, 0, 0.34 + h / 2, 0, house);
    // Gabled corrugated tin roof with overhang
    const roof = add(new THREE.ConeGeometry(w * 0.8, 1.55, 4).rotateY(Math.PI / 4), tinMat, 0, 0.34 + h + 0.65, 0.1, house);
    roof.scale.set(1.06, 1, 0.78);
    // Bamboo veranda posts
    for (const px of [-w * 0.44, -w * 0.14, w * 0.14, w * 0.44]) {
      add(new THREE.CylinderGeometry(0.045, 0.055, 2.05, 6), bambooMat, px, 1.36, 1.9, house);
    }
    // Wooden door
    add(new THREE.BoxGeometry(0.86, 1.55, 0.09), woodMat, 0, 0.34 + 0.77, 1.51, house);
    // Glowing shuttered windows
    for (const dx of [-w * 0.31, w * 0.31]) {
      add(new THREE.BoxGeometry(0.76, 0.66, 0.08), woodMat, dx, 1.66, 1.51, house);
      const win = add(new THREE.BoxGeometry(0.62, 0.52, 0.09), glowMat, dx, 1.66, 1.53, house);
      win.castShadow = false;
    }
    // Small chimney / smoke source on alternating cottages
    if (i % 2 === 1) {
      add(new THREE.CylinderGeometry(0.14, 0.18, 0.7, 7), wallMat, w * 0.25, 0.34 + h + 0.9, -0.5, house);
      smokeOrigin.push({ x: x + w * 0.25, y: 0.34 + h + 1.3, z: z - 0.5 });
    }
  });

  // --- Haystacks (khorer gada) ---
  [[-1.5, -16.2], [20.8, -17.0], [39.5, -16.5]].forEach(([x, z]) => {
    const stack = new THREE.Group();
    stack.position.set(x, 0, z);
    add(new THREE.CylinderGeometry(0.85, 1.25, 1.2, 10), thatchMat, 0, 0.6, 0, stack);
    add(new THREE.ConeGeometry(1.12, 1.4, 10), thatchMat, 0, 1.75, 0, stack);
    add(new THREE.CylinderGeometry(0.05, 0.06, 2.8, 6), bambooMat, 0, 1.4, 0, stack);
    root.add(stack);
  });

  // --- Bamboo fence along the rear village boundary ---
  for (let x = -10; x <= 50; x += 2.8) {
    const post = add(new THREE.CylinderGeometry(0.04, 0.05, 1.05, 5), bambooMat, x, 0.52, -14.4);
    post.castShadow = false;
    if (x < 48) {
      const r1 = add(new THREE.CylinderGeometry(0.025, 0.025, 2.85, 5).rotateZ(Math.PI / 2), bambooMat, x + 1.4, 0.42, -14.4);
      const r2 = add(new THREE.CylinderGeometry(0.025, 0.025, 2.85, 5).rotateZ(Math.PI / 2), bambooMat, x + 1.4, 0.78, -14.4);
      r1.castShadow = r2.castShadow = false;
    }
  }

  // --- Curved coconut palms & layered mango/banyan trees ---
  const barkMat = mat('#543a24', { roughness: 0.92 });
  const leafDark = mat('#284c23', { roughness: 0.78 });
  const leafMid = mat('#3f682b', { roughness: 0.8 });
  const crowns = [];

  for (let i = 0; i < 18; i++) {
    const x = -10 + i * 3.6 + rnd(-1.0, 1.0);
    const z = rnd(-31, -23.8);
    const coco = i % 2 === 0;
    const h = coco ? rnd(5.4, 7.2) : rnd(2.4, 3.2);
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    root.add(tree);

    if (coco) {
      // Gently curved palm trunk using 3 stacked segments
      const lean = rnd(-0.18, 0.18);
      let topX = 0;
      let topY = 0;
      for (let s = 0; s < 3; s++) {
        const segH = h / 3;
        const rBot = 0.24 - s * 0.04;
        const rTop = 0.20 - s * 0.04;
        const seg = add(new THREE.CylinderGeometry(rTop, rBot, segH + 0.12, 7), barkMat, topX + Math.sin(lean * (s + 1)) * 0.22, topY + segH / 2, 0, tree);
        seg.rotation.z = -lean * (s + 1) * 0.35;
        topX += Math.sin(lean * (s + 1)) * 0.42;
        topY += segH;
      }
      const crown = new THREE.Group();
      crown.position.set(topX, topY, 0);
      tree.add(crown);
      for (let k = 0; k < 8; k++) {
        const frond = new THREE.Group();
        frond.rotation.set(0, (k / 8) * Math.PI * 2 + rnd(-0.1, 0.1), -0.32 - rnd(0, 0.22));
        const blade = add(new THREE.SphereGeometry(1, 8, 5), leafDark, 1.45, -0.1, 0, frond);
        blade.scale.set(1.65, 0.075, 0.34);
        crown.add(frond);
      }
      crowns.push(crown);
    } else {
      add(new THREE.CylinderGeometry(0.16, 0.3, h, 8), barkMat, 0, h / 2, 0, tree);
      const crown = new THREE.Group();
      crown.position.set(0, h, 0);
      tree.add(crown);
      [[0, 0.9, 1.75], [-1.05, 0.35, 1.2], [1.1, 0.4, 1.25], [0.25, 0.2, 1.1]].forEach(([dx, dy, r], j) => {
        add(new THREE.IcosahedronGeometry(r, 1), j % 2 ? leafDark : leafMid, dx, dy, j === 3 ? 0.65 : 0, crown);
      });
      crowns.push(crown);
    }
  }

  // --- Hanging hurricane lanterns (hariken) with flickering lights ---
  const lights = [];
  const lanternCaps = [];
  const capMat = mat('#2a2a2a', { metalness: 0.7, roughness: 0.4 });
  for (let i = 0; i < 8; i++) {
    const x = 1 + i * 5.5;
    const z = -12.6;
    add(new THREE.CylinderGeometry(0.045, 0.068, 2.15, 7), bambooMat, x, 1.07, z);
    // Horizontal cross-arm
    const arm = add(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6).rotateX(Math.PI / 2), bambooMat, x, 2.02, z + 0.16);
    arm.castShadow = false;
    // Lantern glass & metal cap
    const glass = add(new THREE.CylinderGeometry(0.11, 0.09, 0.26, 10), lanternGlassMat, x, 1.80, z + 0.32);
    glass.castShadow = false;
    const cap = add(new THREE.ConeGeometry(0.15, 0.11, 10), capMat, x, 1.98, z + 0.32);
    const base = add(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 10), capMat, x, 1.64, z + 0.32);
    lanternCaps.push(cap, base);

    if (i % 2 === 0) {
      const l = new THREE.PointLight('#ff9b42', initialMood.lanternIntensity, 14, 1.8);
      l.position.set(x + 2.5, 2.05, z + 0.65);
      root.add(l);
      lights.push({ light: l, phase: i * 1.7 + rnd(0, 2) });
    }
  }

  // --- Wind-animated grass tufts outside playing area (optimized count for cool GPUs) ---
  const wind = { value: 0 };
  const blade = new THREE.ConeGeometry(0.056, 0.50, 3).translate(0, 0.25, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: '#6b8636', roughness: 0.92 });
  grassMat.onBeforeCompile = s => {
    s.uniforms.uTime = wind;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float sway = sin(uTime * 1.9 + instanceMatrix[3].x * 0.55 + instanceMatrix[3].z * 0.85) * 0.34;
       float gust = sin(uTime * 0.65 - instanceMatrix[3].x * 0.15) * 0.16;
       transformed.x += (sway + gust) * position.y;`
    );
  };
  const grass = new THREE.InstancedMesh(blade, grassMat, 1600);
  const dummy = new THREE.Object3D();
  const grassCol = new THREE.Color();
  for (let i = 0; i < grass.count; i++) {
    const back = i % 4 !== 0;
    dummy.position.set(rnd(-9, 49), 0, back ? rnd(-19, -11.0) : rnd(11.0, 15.2));
    dummy.rotation.y = rnd(0, Math.PI * 2);
    dummy.scale.set(rnd(0.85, 1.35), rnd(0.55, 1.35), rnd(0.85, 1.35));
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    grassCol.setHSL(0.22 + rnd(-0.03, 0.03), 0.44 + rnd(-0.08, 0.08), 0.30 + rnd(-0.06, 0.09));
    grass.setColorAt(i, grassCol);
  }
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  root.add(grass);

  // --- Falling leaves (trimmed for lower GPU draw cost) ---
  const leaves = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.16, 0.10),
    mat('#cc832b', { side: THREE.DoubleSide, roughness: 0.78 }),
    45
  );
  leaves.frustumCulled = false;
  const fall = Array.from({ length: leaves.count }, () => ({
    x: rnd(-4, 44), y: rnd(0.1, 7), z: rnd(-17, 9), p: rnd(0, Math.PI * 2)
  }));
  root.add(leaves);

  // --- Evening fireflies (glowing warm particles drifting near lanterns & trees) ---
  const fireflyCount = 26;
  const fireflyGeo = new THREE.SphereGeometry(0.058, 5, 4);
  const fireflyMat = new THREE.MeshBasicMaterial({
    color: '#ffe878',
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });
  const fireflies = new THREE.InstancedMesh(fireflyGeo, fireflyMat, fireflyCount);
  fireflies.frustumCulled = false;
  const flyData = Array.from({ length: fireflyCount }, () => ({
    x: rnd(-6, 46), y: rnd(0.6, 3.8), z: rnd(-18, 9), p: rnd(0, 6.28), s: rnd(0.6, 1.4)
  }));
  root.add(fireflies);

  // --- Cooking smoke wisps rising from cottage chimneys ---
  const smokeGeo = new THREE.SphereGeometry(0.28, 6, 5);
  const smokeMat = new THREE.MeshBasicMaterial({
    color: '#e6d8cc',
    transparent: true,
    opacity: 0.11,
    depthWrite: false
  });
  const smokeCount = smokeOrigin.length * 8;
  const smoke = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);
  smoke.frustumCulled = false;
  const smokeData = Array.from({ length: smokeCount }, (_, i) => ({
    origin: smokeOrigin[i % smokeOrigin.length],
    life: (i / smokeCount) * 6,
    maxLife: 5.5 + rnd(0, 1.5),
    p: rnd(0, 6.28)
  }));
  root.add(smoke);

  // --- Monsoon rain streaks (trimmed for mobile performance) ---
  const rainCount = 260;
  const rainGeo = new THREE.BoxGeometry(0.018, 0.78, 0.018);
  const rainMat = new THREE.MeshBasicMaterial({
    color: '#cfe3ea',
    transparent: true,
    opacity: 0.36,
    depthWrite: false
  });
  const rain = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rain.frustumCulled = false;
  rain.visible = false;
  const rainData = Array.from({ length: rainCount }, () => ({
    x: rnd(-6, 46), y: rnd(0, 18), z: rnd(-19, 16), spd: rnd(14, 21)
  }));
  root.add(rain);

  // --- Pond & wet puddles reflecting the real mood sky with animated ripples ---
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#63788a',
    metalness: 0.90,
    roughness: 0.06,
    bumpMap: waterBump,
    bumpScale: 0.022,
    transparent: true,
    opacity: 0.80
  });

  const puddles = [];
  const makeWater = (x, z, rx, rz, opacityScale = 1) => {
    const m = add(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), waterMat, x, 0.013, z);
    m.scale.set(rx, 1, rz);
    m.castShadow = false;
    m.userData.baseScale = [rx, rz];
    m.userData.opacityScale = opacityScale;
    puddles.push(m);
  };
  makeWater(-7, -14.2, 4.4, 2.7, 1.0);
  [[4, -11.4], [13, 11.4], [22, -11.6], [31, 11.2], [38, -11.2], [18, 7.6], [29, -7.2]].forEach(([x, z]) =>
    makeWater(x, z, rnd(0.75, 1.55), rnd(0.38, 0.75), 0.9)
  );

  // Build initial environment map
  let currentMood = initialMood;
  let highQuality = true;
  rebuildEnv();

  function applyMood(mood) {
    currentMood = mood;
    skyUniforms.uZenith.value.setRGB(...mood.skyZenith);
    skyUniforms.uMid.value.setRGB(...mood.skyMid);
    skyUniforms.uHorizon.value.setRGB(...mood.skyHorizon);
    skyUniforms.uSunColor.value.setRGB(...mood.sunDiskColor);
    skyUniforms.uSunDir.value.set(...mood.sunDir).normalize();
    skyUniforms.uCloudColor.value.setRGB(...mood.cloudColor);
    skyUniforms.uCloudShadow.value.setRGB(...mood.cloudShadow);
    skyUniforms.uCloudDensity.value = mood.cloudDensity;
    skyUniforms.uStarStrength.value = mood.starStrength;

    glowMat.emissiveIntensity = mood.windowEmissive;
    lanternGlassMat.emissiveIntensity = mood.lanternIntensity > 0 ? 2.4 : 0.08;
    waterMat.opacity = Math.min(0.92, 0.35 + mood.wetness * 0.58);
    waterMat.roughness = Math.max(0.04, 0.22 - mood.wetness * 0.16);
    fireflyMat.opacity = mood.fireflyStrength > 0 ? 0.85 : 0;
    fireflies.visible = highQuality && mood.fireflyStrength > 0;
    rain.visible = highQuality && mood.rainStrength > 0;

    lights.forEach(({ light }) => {
      light.intensity = mood.lanternIntensity;
      light.visible = highQuality && mood.lanternIntensity > 0;
    });

    rebuildEnv();
  }

  function update(time, dt) {
    wind.value = time;
    skyUniforms.uTime.value = time;
    waterBump.offset.set(time * 0.02, time * 0.014);

    // Subtle tree sway
    crowns.forEach((c, i) => {
      c.rotation.z = Math.sin(time * 1.25 + i * 0.9) * 0.048;
      c.rotation.x = Math.cos(time * 0.8 + i) * 0.022;
    });

    // Organic hurricane lantern flicker
    if (highQuality && currentMood.lanternIntensity > 0) {
      lights.forEach(({ light, phase }) => {
        const flick = 1 + Math.sin(time * 7.5 + phase) * 0.08 + Math.sin(time * 13.1 + phase * 2) * 0.04;
        light.intensity = currentMood.lanternIntensity * flick;
      });
    }

    // Falling leaves
    if (highQuality) {
      fall.forEach((f, i) => {
        f.y -= dt * 0.58;
        if (f.y < 0.02) f.y = rnd(4.2, 7.2);
        dummy.position.set(f.x + Math.sin(time * 0.95 + f.p) * 0.8, f.y, f.z);
        dummy.rotation.set(time * 1.8 + f.p, f.p, time * 0.9 + f.p);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
      });
      leaves.instanceMatrix.needsUpdate = true;
    }

    // Evening fireflies
    if (highQuality && currentMood.fireflyStrength > 0) {
      flyData.forEach((f, i) => {
        const pulse = 0.5 + 0.5 * Math.sin(time * 2.8 + f.p * 3);
        const sc = f.s * pulse * currentMood.fireflyStrength;
        dummy.position.set(
          f.x + Math.sin(time * 0.7 + f.p) * 0.85,
          f.y + Math.cos(time * 1.1 + f.p) * 0.35,
          f.z + Math.cos(time * 0.6 + f.p) * 0.75
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.001, sc));
        dummy.updateMatrix();
        fireflies.setMatrixAt(i, dummy.matrix);
      });
      fireflies.instanceMatrix.needsUpdate = true;
    }

    // Cottage hearth smoke
    if (highQuality && smokeCount > 0) {
      smokeData.forEach((s, i) => {
        s.life += dt;
        if (s.life > s.maxLife) s.life = 0;
        const t = s.life / s.maxLife;
        dummy.position.set(
          s.origin.x + t * 2.4 + Math.sin(time * 0.9 + s.p) * 0.35 * t,
          s.origin.y + t * 3.8,
          s.origin.z - t * 0.6
        );
        dummy.scale.setScalar((0.45 + t * 2.6) * (1 - t * 0.35));
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        smoke.setMatrixAt(i, dummy.matrix);
      });
      smoke.instanceMatrix.needsUpdate = true;
    }

    // Monsoon rain streaks
    if (highQuality && currentMood.rainStrength > 0) {
      rainData.forEach((r, i) => {
        r.y -= dt * r.spd;
        r.x -= dt * 2.2;
        if (r.y < 0) {
          r.y = rnd(14, 19);
          r.x = rnd(-6, 48);
        }
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0, 0, -0.11);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        rain.setMatrixAt(i, dummy.matrix);
      });
      rain.instanceMatrix.needsUpdate = true;
    }
  }

  function setQuality(mode) {
    const tier = typeof mode === 'string' ? mode : (mode ? 'high' : 'cool');
    highQuality = tier === 'high';
    const showMid = tier === 'high' || tier === 'balanced';
    grass.visible = showMid;
    leaves.visible = showMid;
    smoke.visible = highQuality;
    fireflies.visible = highQuality && currentMood.fireflyStrength > 0;
    rain.visible = showMid && currentMood.rainStrength > 0;
    lights.forEach(({ light }, idx) => {
      // Cool (Phone) turns off dynamic PointLights to prevent overheating; emissive glass stays bright
      light.visible = (tier === 'high' || (tier === 'balanced' && idx % 2 === 0)) && currentMood.lanternIntensity > 0;
    });
  }

  return { update, setQuality, applyMood };
}

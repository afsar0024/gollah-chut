// Dusk village: sky, houses, trees, lanterns, wind grass, falling leaves, pond and puddles
import * as THREE from 'three';
import { rnd } from './config.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

export function createScenery(scene, renderer) {
  const root = new THREE.Group();
  scene.add(root);
  const add = (geo, m, x, y, z, parent = root) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };

  // Dusk sky, also used as the reflection map for water
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){
      float h=clamp(d.y,0.,1.);
      vec3 c=mix(vec3(.98,.52,.27),vec3(.55,.30,.45),smoothstep(0.,.18,h));
      c=mix(c,vec3(.09,.12,.30),smoothstep(.15,.6,h));
      c+=vec3(1.,.55,.2)*pow(max(dot(d,normalize(vec3(-.5,.06,-.85))),0.),60.);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), skyMat);
  sky.position.x = 20;
  root.add(sky);
  const skyScene = new THREE.Scene();
  skyScene.add(new THREE.Mesh(sky.geometry, skyMat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(skyScene, 0, 0.1, 300).texture;
  pmrem.dispose();

  // Tin-roof houses with lit windows
  const wall = mat('#a8784a'), tin = mat('#7d8a8c', { metalness: 0.55, roughness: 0.45 });
  const glow = mat('#ffcf73', { emissive: '#ffad42', emissiveIntensity: 1.8 });
  const door = mat('#3c2718');
  [-2, 7, 16, 25, 34, 43].forEach((x, i) => {
    const z = -16 - (i % 2) * 4;
    add(new THREE.BoxGeometry(4.6, 2.3, 3), wall, x, 1.15, z);
    const roof = add(new THREE.ConeGeometry(3.7, 1.5, 4).rotateY(Math.PI / 4), tin, x, 3.05, z);
    roof.scale.z = 0.72;
    add(new THREE.BoxGeometry(0.8, 1.5, 0.08), door, x, 0.75, z + 1.52);
    for (const dx of [-1.4, 1.4]) add(new THREE.BoxGeometry(0.7, 0.6, 0.08), glow, x + dx, 1.35, z + 1.52);
  });

  // Coconut and mango trees with swaying crowns
  const bark = mat('#5b3d24'), leafA = mat('#2f5a2a'), leafB = mat('#46702f');
  const crowns = [];
  for (let i = 0; i < 18; i++) {
    const x = -8 + i * 3.4 + rnd(-1, 1), z = rnd(-28, -21), coco = i % 2 === 0;
    const h = coco ? rnd(5, 6.5) : rnd(2.2, 3);
    add(new THREE.CylinderGeometry(0.14, 0.26, h, 7), bark, x, h / 2, z);
    const crown = new THREE.Group();
    crown.position.set(x, h, z);
    root.add(crown);
    if (coco) {
      for (let k = 0; k < 7; k++) {
        const frond = new THREE.Group();
        frond.rotation.set(0, (k / 7) * Math.PI * 2, -0.35);
        add(new THREE.SphereGeometry(1, 8, 5), leafA, 1.3, 0, 0, frond).scale.set(1.5, 0.08, 0.32);
        crown.add(frond);
      }
    } else {
      for (const [dx, dy, r] of [[0, 0.8, 1.6], [-1, 0.3, 1.1], [1, 0.4, 1.2]]) {
        add(new THREE.IcosahedronGeometry(r, 1), leafB, dx, dy, 0, crown);
      }
    }
    crowns.push(crown);
  }

  // Lanterns on bamboo posts (only four real lights, to stay fast)
  const lights = [];
  for (let i = 0; i < 8; i++) {
    const x = 1 + i * 5.5, z = -9.6;
    add(new THREE.CylinderGeometry(0.05, 0.07, 1.8, 6), bark, x, 0.9, z);
    add(new THREE.SphereGeometry(0.17, 10, 8), glow, x, 1.9, z);
    if (i % 2 === 0) {
      const l = new THREE.PointLight('#ffa849', 14, 11, 2);
      l.position.set(x + 2.7, 2, z + 0.4);
      root.add(l);
      lights.push(l);
    }
  }

  // Wind grass, kept outside the playing area
  const wind = { value: 0 };
  const blade = new THREE.ConeGeometry(0.035, 0.42, 3).translate(0, 0.21, 0);
  const grassMat = mat('#6d8a38');
  grassMat.onBeforeCompile = s => {
    s.uniforms.uTime = wind;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       transformed.x += sin(uTime*2.0 + instanceMatrix[3].x*.6 + instanceMatrix[3].z) * position.y * .35;`);
  };
  const grass = new THREE.InstancedMesh(blade, grassMat, 4200);
  const d = new THREE.Object3D();
  for (let i = 0; i < grass.count; i++) {
    const back = i % 4 !== 0;
    d.position.set(rnd(-8, 48), 0, back ? rnd(-15, -8) : rnd(8, 11.5));
    d.rotation.y = rnd(0, 6.28);
    d.scale.setScalar(rnd(0.6, 1.3));
    d.updateMatrix();
    grass.setMatrixAt(i, d.matrix);
  }
  root.add(grass);

  // Falling leaves
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), mat('#d08a2e', { side: THREE.DoubleSide }), 90);
  leaves.frustumCulled = false;
  const fall = Array.from({ length: leaves.count }, () => ({ x: rnd(-4, 44), y: rnd(0, 7), z: rnd(-14, 6), p: rnd(0, 6.28) }));
  root.add(leaves);

  // Pond and wet puddles reflecting the dusk sky
  const water = mat('#4a5868', { metalness: 0.85, roughness: 0.06, envMap: env, transparent: true, opacity: 0.85 });
  const puddle = (x, z, rx, rz) => {
    const m = add(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), water, x, 0.012, z);
    m.scale.set(rx, 1, rz);
    m.castShadow = false;
  };
  puddle(-7, -11, 4, 2.5);
  [[4, -8.2], [13, 8.4], [22, -8.5], [31, 8.1], [38, -8], [18, 5.6], [29, -5.4]].forEach(([x, z]) =>
    puddle(x, z, rnd(0.7, 1.5), rnd(0.35, 0.7)));

  function update(time, dt) {
    wind.value = time;
    crowns.forEach((c, i) => (c.rotation.z = Math.sin(time * 1.4 + i) * 0.05));
    fall.forEach((f, i) => {
      f.y -= dt * 0.6;
      if (f.y < 0.02) f.y = rnd(4, 7);
      d.position.set(f.x + Math.sin(time + f.p) * 0.7, f.y, f.z);
      d.rotation.set(time * 2 + f.p, f.p, time + f.p);
      d.scale.setScalar(1);
      d.updateMatrix();
      leaves.setMatrixAt(i, d.matrix);
    });
    leaves.instanceMatrix.needsUpdate = true;
  }

  function setQuality(high) {
    grass.visible = leaves.visible = high;
    lights.forEach(l => (l.visible = high));
  }

  return { update, setQuality };
}

// Stage 1 entry point: Three.js setup, game loop, HUD, menus & Low/High quality toggle

import * as THREE from 'three';
import { RULES, TEAMS, CONTROL_DEFAULTS } from './config.js';
import {
  createInitialState,
  jumperOf,
  setupRound,
  startJumpPhase,
  triggerJump,
  stepSimulation
} from './state.js';
import { createInput } from './input.js';
import { createNet } from './net.js';
import { renderLobby } from './lobby.js';
import { createScenery } from './scenery.js';
import { createField } from './field.js';
import { createActors } from './actors.js';
import { createCameraController } from './camera.js';

const canvas = document.getElementById('game-canvas');
const markersEl = document.getElementById('markers');
const hudEl = document.getElementById('hud');
const hudRedEl = document.getElementById('hud-red');
const hudBlueEl = document.getElementById('hud-blue');
const distEls = [document.getElementById('dist-0'), document.getElementById('dist-1')];
const barEls = [document.getElementById('bar-0'), document.getElementById('bar-1')];
const roundInfoEl = document.getElementById('round-info');
const timerInfoEl = document.getElementById('timer-info');

const jumpHudEl = document.getElementById('jump-hud');
const jumpTitleEl = document.getElementById('jump-title');
const jumpSubEl = document.getElementById('jump-sub');
const jumpHintEl = document.getElementById('jump-hint');
const powerFillEl = document.getElementById('power-fill');
const powerNeedleEl = document.getElementById('power-needle');

const modalEl = document.getElementById('modal');
const modalCardEl = document.getElementById('modal-card');
const pauseOverlayEl = document.getElementById('pause-overlay');

const btnQuality = document.getElementById('btn-quality');
const btnPause = document.getElementById('btn-pause');
const btnRestart = document.getElementById('btn-restart');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');

// --- Renderer & scene ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#8a5570');
scene.fog = new THREE.Fog('#9a6670', 45, 140);

// Clean Stage 1 golden daylight rig (upgraded with full village sky & atmosphere in Stage 3)
const hemiLight = new THREE.HemisphereLight('#a9a0e0', '#4a3a24', 1.0);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#ffb070', 1.9);
sunLight.position.set(6, 17, 16);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 90;
sunLight.shadow.camera.left = -28;
sunLight.shadow.camera.right = 34;
sunLight.shadow.camera.top = 18;
sunLight.shadow.camera.bottom = -18;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);
sunLight.target.position.set(20, 0, 0);

const camCtrl = createCameraController(innerWidth / Math.max(1, innerHeight));
const field = createField(scene);
const actors = createActors(scene, markersEl);
const scenery = createScenery(scene, renderer);

// --- Quality toggle ---
let highQuality = true;
function applyQuality() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, highQuality ? 2 : 1));
  const mapSize = highQuality ? 2048 : 512;
  if (sunLight.shadow.mapSize.x !== mapSize) {
    sunLight.shadow.mapSize.set(mapSize, mapSize);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
  }
  renderer.shadowMap.type = highQuality ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
  scenery.setQuality(highQuality);
  btnQuality.textContent = `Quality: ${highQuality ? 'High' : 'Low'}`;
}

function handleResize() {
  const w = innerWidth;
  const h = Math.max(1, innerHeight);
  renderer.setSize(w, h, false);
  camCtrl.resize(w, h);
}
addEventListener('resize', handleResize);
applyQuality();
handleResize();

// --- Game state & input ---
let S = createInitialState();
let paused = false;
let simTime = 0;
let lastFrame = 0;

const settings = { ...CONTROL_DEFAULTS };

const input = createInput({
  getSettings: () => settings,
  getState: () => S,
  onJump: () => {
    if (!net.isHost) return net.send({ type: 'jump' });
    const j = jumperOf(S);
    if (j?.startsWith(net.id + ':') && triggerJump(S, j, paused)) input.clearAll();
  }
});

// --- Wi-Fi multiplayer ---
let guestView = '';
let lastSent = 0;
let wasHost = false;
const remote = {}; // ctrl -> [x, y]
const net = createNet({
  onClose: () => showModal('<h2>Connection lost</h2><p class="sub">Check that the server is running, then reload the page.</p>'),
  onLobby: L => {
    const host = net.isHost;
    for (const id of ['btn-pause', 'btn-restart', 'btn-pause-restart']) document.getElementById(id).classList.toggle('hidden', !host);
    const promoted = host && !wasHost;
    wasHost = host;
    if (host) {
      // A device that left mid-match hands its runner to the computer
      for (const [key, seat] of Object.entries(S.seats)) {
        if (L.names[seat.ctrl.split(':')[0]]) continue;
        delete S.seats[key];
        delete remote[seat.ctrl];
        const p = S.players.find(q => `${q.t}-${q.i}` === key);
        if (p) Object.assign(p, { me: false, ctrl: null, name: null });
      }
      if (promoted || S.phase === 'menu') openMenu();
    } else if (!L.playing) {
      resetMatch();
      renderLobby(modalCardEl, net, showModal);
    }
  },
  onMessage: m => {
    if (m.type === 'move' && net.isHost) {
      [0, 1].forEach(k => (remote[`${m.from}:${k}`] = [+m.v?.[k]?.[0] || 0, +m.v?.[k]?.[1] || 0]));
    } else if (m.type === 'jump' && net.isHost) {
      const j = jumperOf(S);
      if (j?.startsWith(m.from + ':') && triggerJump(S, j, paused)) input.clearAll();
    } else if (m.type === 'state' && !net.isHost) {
      S = m.S;
      paused = m.paused;
      const view = `${S.phase}|${S.round}|${paused}`;
      if (view === guestView) return;
      guestView = view;
      hudEl.classList.remove('hidden');
      if ((S.phase === 'run' || S.phase === 'jump') && !paused) return hideModal();
      const o = S.outcome;
      const title = paused ? 'Paused'
        : o?.type === 'win' ? `${TEAMS[o.team].label} wins!`
        : o?.type === 'pass' ? `${TEAMS[o.team].label} passes!`
        : o?.type === 'fail' ? `${TEAMS[o.team].label} fails the round`
        : `Round ${S.round}: ${TEAMS[S.att].label} attacks`;
      showModal(`<h2>${title}</h2><p class="sub">Waiting for the host.</p>`);
    }
  }
});
const getMove = ctrl => {
  const [id, k] = ctrl.split(':');
  return id === net.id ? input.getMove(+k) : remote[ctrl] ?? [0, 0];
};
const mySeats = () => Object.values(S.seats).filter(s => s.ctrl.startsWith(net.id + ':'));
const localView = () => ({ ...S, two: mySeats().length > 1 });

// --- Modal helpers ---
function showModal(html) {
  modalCardEl.innerHTML = html;
  modalEl.classList.remove('hidden');
  input.clearAll();
  input.syncTouchUI(localView());
}
function hideModal() {
  modalEl.classList.add('hidden');
  input.syncTouchUI(localView());
}

function resetMatch() {
  paused = false;
  guestView = '';
  pauseOverlayEl.classList.add('hidden');
  btnPause.textContent = 'Pause';
  S = createInitialState();
  hudEl.classList.add('hidden');
  jumpHudEl.classList.add('hidden');
}

function openMenu() {
  if (!net.isHost) return;
  resetMatch();
  if (net.lobby.playing) return net.send({ type: 'playing', on: false });
  renderLobby(modalCardEl, net, showModal);
  document.getElementById('go').onclick = () => {
    const L = net.lobby;
    S.n = L.n;
    S.gor = [...L.gor];
    S.seats = {};
    for (const [key, ctrl] of Object.entries(L.seats)) {
      const [id, k] = ctrl.split(':');
      S.seats[key] = { ctrl, name: L.names[id] + (k === '1' ? ' (2)' : '') };
    }
    net.send({ type: 'playing', on: true });
    beginRound();
  };
}

function beginRound() {
  setupRound(S);
  hudEl.classList.remove('hidden');
  jumpHudEl.classList.add('hidden');
  const a = S.att;
  const gorName = TEAMS[a].players[S.gor[a]];
  const gorla = S.seats[`${a}-${S.gor[a]}`]?.name;

  showModal(`
    <h2>Round ${S.round}: ${TEAMS[a].label} attacks</h2>
    <p class="sub">Gorla: <b>${gorla ?? gorName + ' (computer)'}</b>.<br>Reach the white safe line untouched. Tagging the Gorla ends the round. Rest circles grant up to 3 seconds of safety.</p>
    <div class="btn-row">
      <button id="go" type="button" class="primary">Run!</button>
    </div>
  `);
  document.getElementById('go').onclick = () => {
    hideModal();
    S.phase = 'run';
    input.clearAll();
    input.syncTouchUI(localView());
  };
}

function handleOutcome(ev) {
  if (!ev) return;
  if (ev.type === 'fail') {
    showModal(`
      <h2>${TEAMS[ev.team].label} fails the round</h2>
      <p class="sub">${ev.reason} Teams swap attack and defense.</p>
      <div class="btn-row"><button id="go" type="button" class="primary">Next round</button></div>
    `);
    document.getElementById('go').onclick = () => {
      S.att = 1 - ev.team;
      S.round++;
      beginRound();
    };
  } else if (ev.type === 'pass') {
    showModal(`
      <h2>The Gorla is through! ${TEAMS[ev.team].label} passes!</h2>
      <p class="sub">Three timed long jumps now carry your golla forward. Jump when the marker hits the gold peak.</p>
      <div class="btn-row"><button id="go" type="button" class="primary">Start long jump</button></div>
    `);
    document.getElementById('go').onclick = () => {
      hideModal();
      startJumpPhase(S);
      input.syncTouchUI(localView());
    };
  } else if (ev.type === 'jumpDone') {
    showModal(`
      <h2>Jumped ${ev.total.toFixed(2)} m</h2>
      <p class="sub">New golla marked at <b>${S.golla[ev.team].toFixed(1)} m</b>. ${TEAMS[ev.team].label} continues attacking.</p>
      <div class="btn-row"><button id="go" type="button" class="primary">Next round</button></div>
    `);
    document.getElementById('go').onclick = () => {
      S.round++;
      beginRound();
    };
  } else if (ev.type === 'win') {
    const names = Object.entries(S.seats).filter(([k]) => k.startsWith(`${ev.team}-`)).map(([, s]) => s.name);
    const msg = names.length ? `Victory for ${names.join(', ')}!` : 'The computer team wins. Try again!';
    showModal(`
      <h1>🏆 ${TEAMS[ev.team].label} wins!</h1>
      <p class="sub">Final progress: <b>${S.golla[ev.team].toFixed(1)} m</b> vs ${S.golla[1 - ev.team].toFixed(1)} m after ${S.round} round${S.round === 1 ? '' : 's'}.</p>
      <p class="sub">${msg}</p>
      <div class="btn-row"><button id="go" type="button" class="primary">Play again</button></div>
    `);
    document.getElementById('go').onclick = openMenu;
  }
}

function updateHUD() {
  if (S.phase === 'menu') return;

  for (let t = 0; t < 2; t++) {
    distEls[t].textContent = `${S.golla[t].toFixed(1)} / ${RULES.FIELD_LEN} m`;
    barEls[t].style.width = `${Math.min(100, (S.golla[t] / RULES.FIELD_LEN) * 100)}%`;
  }
  hudRedEl.classList.toggle('active', S.att === 0);
  hudBlueEl.classList.toggle('active', S.att === 1);
  roundInfoEl.textContent = `Round ${S.round} · ${TEAMS[S.att].name}`;

  const sec = Math.ceil(S.t);
  timerInfoEl.textContent = S.phase === 'jump' ? 'JUMP' : `${sec}s`;
  timerInfoEl.classList.toggle('urgent', S.phase === 'run' && sec <= 8);

  const inJump = S.phase === 'jump' && Boolean(S.J);
  jumpHudEl.classList.toggle('hidden', !inJump);
  if (inJump) {
    const J = S.J;
    const jumper = jumperOf(S);
    const isHuman = Boolean(jumper);
    const myJump = jumper?.startsWith(net.id + ':');
    jumpTitleEl.textContent = J.msg ? `${J.msg} · Next ${Math.min(J.n + 1, 3)}/3` : 'Jump 1 of 3';
    jumpSubEl.textContent = `Total: ${J.total.toFixed(2)} m · Golla: ${Math.min(J.x, RULES.FIELD_LEN).toFixed(1)} / 40 m`;
    const pwr = J.air < 0 ? (1 - Math.cos(J.t * 4)) / 2 : 0;
    const pct = (pwr * 100).toFixed(1);
    powerFillEl.style.width = J.air < 0 && isHuman ? `${pct}%` : '0%';
    powerFillEl.classList.toggle('locked', J.t < RULES.JUMP_LOCK_TIME);
    powerNeedleEl.style.left = J.air < 0 && isHuman ? `${pct}%` : '0%';
    jumpHintEl.textContent = !isHuman
      ? 'Computer is timing its jump...'
      : J.air >= 0
      ? 'In flight!'
      : !myJump
      ? 'Your teammate is jumping...'
      : J.t < RULES.JUMP_LOCK_TIME
      ? 'Get ready...'
      : 'Press Space / Enter or tap JUMP near the gold peak!';
  }
}

// --- Toolbar actions ---
btnQuality.onclick = () => {
  highQuality = !highQuality;
  applyQuality();
  btnQuality.blur();
};

function togglePause() {
  if (S.phase === 'menu' || S.phase === 'wait' || S.phase === 'ready') return;
  paused = !paused;
  btnPause.textContent = paused ? 'Resume' : 'Pause';
  pauseOverlayEl.classList.toggle('hidden', !paused);
  btnPause.blur();
  input.clearAll();
}
btnPause.onclick = togglePause;
btnResume.onclick = togglePause;
btnRestart.onclick = () => { btnRestart.blur(); openMenu(); };
btnPauseRestart.onclick = () => { btnPauseRestart.blur(); openMenu(); };

// --- Control settings ---
const $ = id => document.getElementById(id);
const settingsEl = $('settings-overlay');
settingsEl.style.zIndex = 31;
const sliders = [
  ['opt-joy-sens', 'val-joy-sens', 'joySensitivity', v => `${v.toFixed(2)}×`],
  ['opt-turn-speed', 'val-turn-speed', 'turnSpeed', v => `${v} rad/s`],
  ['opt-cam-smooth', 'val-cam-smooth', 'cameraSmoothness', v => `${v} / 10`]
];
function syncSliders() {
  for (const [id, out, key, fmt] of sliders) {
    $(id).value = settings[key];
    $(out).textContent = fmt(settings[key]);
  }
}
for (const [id, out, key, fmt] of sliders) {
  $(id).oninput = () => {
    settings[key] = +$(id).value;
    $(out).textContent = fmt(settings[key]);
  };
}
let pausedBefore = false;
function openSettings() {
  pausedBefore = paused;
  paused = true;
  input.clearAll();
  syncSliders();
  settingsEl.classList.remove('hidden');
}
$('btn-settings').onclick = openSettings;
$('btn-pause-settings').onclick = openSettings;
$('btn-settings-reset').onclick = () => { Object.assign(settings, CONTROL_DEFAULTS); syncSliders(); };
$('btn-settings-close').onclick = () => { settingsEl.classList.add('hidden'); paused = pausedBefore; };

// --- Main loop ---
requestAnimationFrame(function frame(now) {
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, RULES.MAX_DT) : 0;
  lastFrame = now;

  const send = now - lastSent > 33;
  if (send) lastSent = now;
  if (!net.isHost) {
    input.step(dt);
    simTime += dt;
    if (send) net.send({ type: 'move', v: [input.getMove(0), input.getMove(1)] });
  } else {
    if (!paused) {
      simTime += dt;
      input.step(dt);
      stepSimulation(S, dt, getMove, handleOutcome, settings);
    }
    if (send && S.phase !== 'menu') net.send({ type: 'state', S, paused });
  }

  scenery.update(simTime, paused ? 0 : dt);
  field.update(S, simTime);
  camCtrl.update(S, dt || 0.016, simTime, settings.cameraSmoothness);
  actors.update(S, camCtrl.camera, innerWidth, innerHeight, net.id);
  updateHUD();
  renderer.render(scene, camCtrl.camera);

  requestAnimationFrame(frame);
});

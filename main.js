// Gollachut 3D entry point: filmic post-processing color grading, moods,
// sound, FX, Solo/Local 2P + Wi-Fi multiplayer, HUD & persistent settings

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { RULES, TEAMS, GORLA_DRESSES, CONTROL_DEFAULTS, toWorldZ } from './config.js';
import { MOODS, MOOD_ORDER, ColorGradeShader } from './moods.js';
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
import { renderLobby, renderOfflineMenu } from './lobby.js';
import { createScenery } from './scenery.js';
import { createField } from './field.js';
import { createActors } from './actors.js';
import { createCameraController } from './camera.js';
import { createFX } from './fx.js';
import { createAudio } from './audio.js';

const STORAGE_KEY = 'gollachut3d_settings_v2';
const PREF_DEFAULTS = {
  ...CONTROL_DEFAULTS,
  moodId: 'dusk',
  exposureMul: 1.0,
  satMul: 1.0,
  vignetteMul: 1.0,
  bloom: true,
  grain: true,
  soundVolume: 0.7,
  soundOn: true
};

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const merged = { ...PREF_DEFAULTS, ...saved };
    if (!MOODS[merged.moodId]) merged.moodId = 'dusk';
    return merged;
  } catch {
    return { ...PREF_DEFAULTS };
  }
}

const settings = loadSettings();
function saveSettings() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch (_) {}
}

// --- DOM refs ---
const $ = id => document.getElementById(id);
const canvas = $('game-canvas');
const markersEl = $('markers');
const toastEl = $('toast');
const hudEl = $('hud');
const keyHintsEl = $('key-hints');
const hudRedEl = $('hud-red');
const hudBlueEl = $('hud-blue');
const distEls = [$('dist-0'), $('dist-1')];
const barEls = [$('bar-0'), $('bar-1')];
const statsEls = [$('stats-0'), $('stats-1')];
const roundInfoEl = $('round-info');
const timerInfoEl = $('timer-info');

const jumpHudEl = $('jump-hud');
const jumpTitleEl = $('jump-title');
const jumpSubEl = $('jump-sub');
const jumpHintEl = $('jump-hint');
const powerFillEl = $('power-fill');
const powerNeedleEl = $('power-needle');

const modalEl = $('modal');
const modalCardEl = $('modal-card');
const pauseOverlayEl = $('pause-overlay');
const settingsEl = $('settings-overlay');
const moodPillsEl = $('mood-pills');

const btnMood = $('btn-mood');
const btnSound = $('btn-sound');
const btnQuality = $('btn-quality');
const btnFullscreen = $('btn-fullscreen');
const btnPause = $('btn-pause');
const btnRestart = $('btn-restart');
const btnResume = $('btn-resume');
const btnPauseRestart = $('btn-pause-restart');

// --- Toast helper ---
let toastTimer = null;
function showToast(msg, ms = 1800) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms);
}

// --- Audio & Renderer ---
const audio = createAudio();
audio.setVolume(settings.soundVolume);
audio.setEnabled(settings.soundOn);
addEventListener('pointerdown', () => audio.unlock(), { once: true });
addEventListener('keydown', () => audio.unlock(), { once: true });

const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (window.matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 900);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isMobileDevice,
  powerPreference: isMobileDevice ? 'default' : 'high-performance'
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = isMobileDevice ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;

const initialMood = MOODS[settings.moodId];
const scene = new THREE.Scene();
scene.background = new THREE.Color(initialMood.background);
scene.fog = new THREE.Fog(initialMood.fogColor, initialMood.fogNear, initialMood.fogFar);

// Three-point realistic outdoor lighting rig
const hemiLight = new THREE.HemisphereLight(initialMood.hemiSky, initialMood.hemiGround, initialMood.hemiIntensity);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(initialMood.sunColor, initialMood.sunIntensity);
sunLight.position.set(...initialMood.sunPos);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 96;
sunLight.shadow.camera.left = -28;
sunLight.shadow.camera.right = 34;
sunLight.shadow.camera.top = 18;
sunLight.shadow.camera.bottom = -18;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.032;
scene.add(sunLight);
scene.add(sunLight.target);
sunLight.target.position.set(20, 0, 0);

// Cool sky bounce fill light so shaded front faces remain crisp & readable
const fillLight = new THREE.DirectionalLight(initialMood.fillColor, initialMood.fillIntensity);
fillLight.position.set(...initialMood.fillPos);
scene.add(fillLight);

const camCtrl = createCameraController(innerWidth / Math.max(1, innerHeight));
const field = createField(scene);
const fx = createFX(scene);
const actors = createActors(scene, markersEl, {
  onFootstep: (x, z, isHuman) => {
    if (highQuality) fx.spawnDust(x, z, isHuman ? 2 : 1, isHuman ? 0.85 : 0.55);
    if (isHuman && S.phase === 'run') audio.step();
  }
});
const scenery = createScenery(scene, renderer, initialMood);

// --- Post-processing filmic color grading pipeline (lazy & safe fallback for all phones!) ---
let composer = null;
let bloomPass = null;
let gradePass = null;
let postProcessingFailed = false;

function ensureComposer() {
  if (composer || postProcessingFailed) return composer;
  try {
    const renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, innerWidth),
      Math.max(1, innerHeight),
      { type: THREE.HalfFloatType }
    );
    const c = new EffectComposer(renderer, renderTarget);
    const rp = new RenderPass(scene, camCtrl.camera);
    const bp = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(innerWidth / 2)), Math.max(1, Math.floor(innerHeight / 2))),
      initialMood.bloomStrength,
      initialMood.bloomRadius,
      initialMood.bloomThreshold
    );
    const op = new OutputPass();
    const gp = new ShaderPass(ColorGradeShader);
    c.addPass(rp);
    c.addPass(bp);
    c.addPass(op);
    c.addPass(gp);
    composer = c;
    bloomPass = bp;
    gradePass = gp;
    return composer;
  } catch (_) {
    postProcessingFailed = true;
    composer = null;
    bloomPass = null;
    gradePass = null;
    return null;
  }
}

// --- Mood & Color Grading application ---
function moodIcon(id) {
  return id === 'dusk' ? '🌇' : id === 'afternoon' ? '☀️' : id === 'twilight' ? '🏮' : '🌧';
}

function syncColorGrade() {
  const m = MOODS[settings.moodId];
  const g = m.grade;
  renderer.toneMappingExposure = m.exposure * settings.exposureMul;
  if (!bloomPass || !gradePass) return;

  bloomPass.enabled = highQuality && settings.bloom;
  bloomPass.strength = m.bloomStrength;
  bloomPass.threshold = m.bloomThreshold;
  bloomPass.radius = m.bloomRadius;

  const u = gradePass.uniforms;
  u.uLift.value = g.lift;
  u.uGamma.value = g.gamma;
  u.uGain.value = g.gain;
  u.uContrast.value = g.contrast;
  u.uSaturation.value = g.saturation * settings.satMul;
  u.uVibrance.value = g.vibrance;
  u.uTemperature.value = g.temperature;
  u.uTint.value = g.tint;
  u.uVignette.value = g.vignette * settings.vignetteMul;
  u.uGrain.value = settings.grain ? g.grain : 0.0;
  u.uCA.value = g.ca;
}

function applyMood(moodId, announce = false) {
  if (!MOODS[moodId]) return;
  settings.moodId = moodId;
  saveSettings();

  const m = MOODS[moodId];
  scene.background.set(m.background);
  scene.fog.color.set(m.fogColor);
  scene.fog.near = m.fogNear;
  scene.fog.far = m.fogFar;

  hemiLight.color.set(m.hemiSky);
  hemiLight.groundColor.set(m.hemiGround);
  hemiLight.intensity = m.hemiIntensity;

  sunLight.color.set(m.sunColor);
  sunLight.intensity = m.sunIntensity;
  sunLight.position.set(...m.sunPos);

  fillLight.color.set(m.fillColor);
  fillLight.intensity = m.fillIntensity;
  fillLight.position.set(...m.fillPos);

  scenery.applyMood(m);
  field.applyMood(m);
  audio.setMood(moodId);
  syncColorGrade();

  btnMood.textContent = `${moodIcon(moodId)} ${m.name.split(' ')[1] || m.name}`;
  syncMoodPills();
  if (announce) showToast(`${moodIcon(moodId)} ${m.name} (${m.bn})`);

  // Re-render lobby mood chips if currently on lobby/offline menu (only after startup)
  if (announce && S && S.phase === 'menu') {
    if (localMode) openOfflineMenu();
    else if (typeof net !== 'undefined' && net.lobby) openMenu();
  }
}

function cycleMood() {
  const idx = MOOD_ORDER.indexOf(settings.moodId);
  const next = MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
  audio.click();
  applyMood(next, true);
}

// --- 3-tier Quality toggle (auto-picks Cool phone mode on mobile to prevent overheating!) ---
const QUALITY_ORDER = ['cool', 'balanced', 'high'];
const QUALITY_LABELS = { cool: 'Cool (Phone)', balanced: 'Balanced', high: 'High' };
let qualityMode = isMobileDevice ? 'cool' : 'high';
let highQuality = qualityMode === 'high';
let S = createInitialState();
let paused = false;
let pauseReason = '';
let localMode = false;
const awayDevices = new Set();
let simTime = 0;
let lastFrame = 0;
let lastRender = 0;
let lastHud = 0;
let guestView = '';
let lastSent = 0;
let wasHost = false;
const remote = {}; // ctrl -> [x, y]

function applyQuality() {
  highQuality = qualityMode === 'high';
  const maxDpr = qualityMode === 'high' ? 1.5 : qualityMode === 'balanced' ? 1.2 : 1.0;
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  renderer.setPixelRatio(dpr);
  if (highQuality) ensureComposer();
  if (composer) composer.setPixelRatio(dpr);

  const mapSize = qualityMode === 'cool' ? 512 : 1024;
  if (sunLight.shadow.mapSize.x !== mapSize) {
    sunLight.shadow.mapSize.set(mapSize, mapSize);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
  }
  renderer.shadowMap.type = qualityMode === 'cool' ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
  scenery.setQuality(qualityMode);
  fx.setQuality(qualityMode !== 'cool');
  syncColorGrade();
  btnQuality.textContent = `Quality: ${QUALITY_LABELS[qualityMode]}`;
}

function handleResize() {
  const w = innerWidth;
  const h = Math.max(1, innerHeight);
  renderer.setSize(w, h, false);
  if (composer) composer.setSize(w, h);
  if (bloomPass) {
    // Half-res bloom cuts GPU fill rate by 4x with identical soft glow
    bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
  }
  camCtrl.resize(w, h);
}
addEventListener('resize', handleResize);
applyQuality();
applyMood(settings.moodId, false);
handleResize();

function handleFX(ev) {
  if (!ev) return;
  const wz = toWorldZ(ev.y ?? RULES.FIELD_WID / 2);
  if (ev.type === 'tag') {
    fx.spawnRing(ev.x, wz, ev.gor ? '#ff5b4a' : '#ff9f43', ev.gor ? 4.8 : 2.8, 0.55);
    fx.spawnDust(ev.x, wz, ev.gor ? 14 : 8, 1.3);
    audio.tag();
    camCtrl.addShake(ev.gor ? 0.36 : 0.16);
    if (!ev.gor) showToast('Tagged out!', 950);
  } else if (ev.type === 'free') {
    fx.spawnRing(ev.x, wz, '#7ef29d', ev.gor ? 5.2 : 2.8, 0.65);
    if (ev.gor) {
      fx.spawnConfetti(ev.x, wz, ['#ffe066', '#7ef29d', '#fff6df', '#ff9b42'], 44);
      audio.cheer();
    }
  } else if (ev.type === 'jump') {
    fx.spawnDust(ev.x, wz, 8, 1.1);
    audio.jump(ev.power);
  } else if (ev.type === 'land') {
    fx.spawnDust(ev.x, wz, 16, 1.4);
    fx.spawnRing(ev.x, wz, '#ffe066', 3.4, 0.55);
    audio.land();
    camCtrl.addShake(Math.min(0.28, 0.1 + (ev.dist || 2) * 0.03));
  }
}

function activeLocalId() {
  return localMode ? 'local' : (net.id || 'local');
}

function isControllerHost() {
  return localMode || net.isHost;
}

const input = createInput({
  getSettings: () => settings,
  getState: () => localView(),
  onJump: (slotIdx = 0) => {
    audio.unlock();
    if (!isControllerHost()) return net.send({ type: 'jump', slot: slotIdx });
    const myId = activeLocalId();
    const myCtrl = `${myId}:${slotIdx}`;
    const j = jumperOf(S);
    // Allow either exact slot match or single-player fallback when only one local seat exists
    const singleSeat = mySeats().length === 1 && j?.startsWith(myId + ':');
    if ((j === myCtrl || singleSeat) && triggerJump(S, j, paused, handleFX)) {
      input.clearAll();
    }
  },
  onHotkey: key => {
    if (key === 'escape') {
      if (!settingsEl.classList.contains('hidden')) { closeSettings(); return true; }
      if (S.phase === 'run' || S.phase === 'jump') { togglePause(); return true; }
      return false;
    }
    if (key === 'p') {
      if (S.phase === 'run' || S.phase === 'jump') { togglePause(); return true; }
      return false;
    }
    if (key === 'm') { toggleSound(); return true; }
    if (key === 'c') { cycleMood(); return true; }
    if (key === 'f') { toggleFullscreen(); return true; }
    return false;
  }
});

// --- Wi-Fi multiplayer with auto-reconnect & graceful offline fallback ---
function broadcastStateNow() {
  if (!localMode && net.isHost && S.phase !== 'menu') {
    net.send({ type: 'state', S, paused, pauseReason });
  }
}

function setPausedState(nextPaused, reason = '') {
  paused = nextPaused;
  pauseReason = paused ? reason : '';
  btnPause.textContent = paused ? 'Resume' : 'Pause';
  const msgEl = pauseOverlayEl.querySelector('.sub');
  if (msgEl) msgEl.textContent = pauseReason || 'Game timer and players are frozen.';
  pauseOverlayEl.classList.toggle('hidden', !paused || S.phase === 'menu' || S.phase === 'wait' || S.phase === 'ready');
  input.clearAll();
  broadcastStateNow();
}

const net = createNet({
  onStatus: status => {
    if (status === 'reconnecting') showToast('Reconnecting to server...', 2000);
    else if (status === 'connected' && !localMode) showToast('Connected!', 900);
  },
  onClose: () => {
    if (localMode) return;
    localMode = true;
    resetMatch();
    openOfflineMenu('Playing offline (no server connection).');
  },
  onLobby: L => {
    if (localMode) return;
    const host = net.isHost;
    // Both devices can Pause/Resume and Cut/Leave an active match; only Main Host starts from lobby
    for (const id of ['btn-pause', 'btn-restart', 'btn-pause-restart']) $(id).classList.remove('hidden');
    btnRestart.textContent = host ? 'Lobby' : 'Cut Game';
    btnPauseRestart.textContent = host ? 'Menu' : 'Cut Game';
    const promoted = host && !wasHost;
    wasHost = host;
    if (host) {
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
      renderLobby(modalCardEl, net, showModal, {
        moodId: settings.moodId,
        onMood: id => applyMood(id, true),
        onLocalMode: () => { localMode = true; resetMatch(); openOfflineMenu(); },
        onOpenSettings: openSettings
      });
    }
  },
  onMessage: m => {
    if (localMode) return;
    if (m.type === 'move' && net.isHost) {
      if (awayDevices.has(m.from)) return;
      [0, 1].forEach(k => (remote[`${m.from}:${k}`] = [+m.v?.[k]?.[0] || 0, +m.v?.[k]?.[1] || 0]));
    } else if (m.type === 'jump' && net.isHost) {
      if (paused || awayDevices.has(m.from)) return;
      const j = jumperOf(S);
      if (j?.startsWith(m.from + ':') && triggerJump(S, j, paused, handleFX)) input.clearAll();
    } else if (m.type === 'away' && net.isHost) {
      // Stop a player immediately when their phone locks or switches apps
      const name = net.lobby?.names?.[m.from] || 'Player';
      if (m.away) {
        awayDevices.add(m.from);
        [0, 1].forEach(k => { remote[`${m.from}:${k}`] = [0, 0]; });
        if (S.phase === 'run' || S.phase === 'jump') {
          setPausedState(true, `${name}'s phone locked or switched apps. Tap Resume when ready.`);
        }
      } else {
        awayDevices.delete(m.from);
        if (paused && awayDevices.size === 0) {
          showToast(`${name} is back — tap Resume!`, 1800);
        }
      }
    } else if (m.type === 'pause' && net.isHost) {
      if (S.phase === 'run' || S.phase === 'jump') {
        const name = net.lobby?.names?.[m.from] || 'Player';
        const nextP = typeof m.on === 'boolean' ? m.on : !paused;
        setPausedState(nextP, nextP ? `Paused by ${name}.` : '');
      }
    } else if (m.type === 'state' && !net.isHost) {
      S = m.S;
      paused = m.paused;
      pauseReason = m.pauseReason || '';
      btnPause.textContent = paused ? 'Resume' : 'Pause';
      const view = `${S.phase}|${S.round}|${paused}|${pauseReason}|${S.outcome?.type || ''}`;
      if (view === guestView) return;
      guestView = view;
      hudEl.classList.remove('hidden');
      pauseOverlayEl.classList.add('hidden');
      if ((S.phase === 'run' || S.phase === 'jump') && !paused) return hideModal();

      const o = S.outcome;
      const hostName = net.lobby?.names?.[net.lobby?.host] || 'Main Host';
      const title = paused ? 'Paused'
        : o?.type === 'win' ? `🏆 ${TEAMS[o.team].label} wins!`
        : o?.type === 'pass' ? `${TEAMS[o.team].label} passes!`
        : o?.type === 'jumpDone' ? `Jumped ${(o.total || 0).toFixed(2)} m`
        : o?.type === 'fail' ? `${TEAMS[o.team].label} fails the round`
        : `Round ${S.round}: ${TEAMS[S.att].label} attacks`;
      const detail = paused
        ? (pauseReason || 'Game timer and players are frozen.')
        : (o?.reason ? `${o.reason} Waiting for 👑 ${hostName}.` : `Waiting for 👑 ${hostName}.`);
      const showStats = o?.type === 'fail' || o?.type === 'jumpDone' || o?.type === 'win';

      showModal(`
        <h2>${title}</h2>
        <p class="sub">${detail}</p>
        ${showStats ? statsHtml() : ''}
        <div class="btn-row">
          ${paused ? '<button id="btn-guest-resume" type="button" class="primary">Resume</button>' : ''}
          <button id="btn-guest-cut" type="button" class="secondary">Cut / Back to Lobby</button>
          <button id="btn-guest-local" type="button" class="secondary">Solo / Local 2P</button>
        </div>
      `);
      const gResume = $('btn-guest-resume');
      if (gResume) gResume.onclick = () => { audio.click(); net.send({ type: 'pause', on: false }); };
      const gCut = $('btn-guest-cut');
      if (gCut) gCut.onclick = () => { audio.click(); net.send({ type: 'leave' }); };
      const gLocal = $('btn-guest-local');
      if (gLocal) gLocal.onclick = () => { localMode = true; resetMatch(); openOfflineMenu(); };
    }
  }
});

const getMove = ctrl => {
  const [id, k] = ctrl.split(':');
  return id === activeLocalId() ? input.getMove(+k) : remote[ctrl] ?? [0, 0];
};
const mySeats = () => Object.values(S.seats).filter(s => s.ctrl.startsWith(activeLocalId() + ':'));
function localView() {
  const seats = mySeats();
  const j = jumperOf(S);
  const localJumperSlot = j?.startsWith(activeLocalId() + ':') ? +j.split(':')[1] : 0;
  return { ...S, two: seats.length > 1, localJumperSlot };
}

// --- Modal helpers ---
function showModal(html) {
  modalCardEl.innerHTML = html;
  modalEl.classList.remove('hidden');
  keyHintsEl.classList.add('hidden');
  input.clearAll();
  input.syncTouchUI(localView());
}
function hideModal() {
  modalEl.classList.add('hidden');
  keyHintsEl.classList.toggle('hidden', S.phase !== 'run' && S.phase !== 'jump');
  input.syncTouchUI(localView());
}

function resetMatch() {
  paused = false;
  pauseReason = '';
  awayDevices.clear();
  guestView = '';
  pauseOverlayEl.classList.add('hidden');
  btnPause.textContent = 'Pause';
  S = createInitialState();
  hudEl.classList.add('hidden');
  jumpHudEl.classList.add('hidden');
  keyHintsEl.classList.add('hidden');
}

function openOfflineMenu(reason = '') {
  for (const id of ['btn-pause', 'btn-restart', 'btn-pause-restart']) $(id).classList.remove('hidden');
  renderOfflineMenu(modalCardEl, showModal, {
    moodId: settings.moodId,
    onMood: id => applyMood(id, true),
    onOpenSettings: openSettings,
    onDressChange: dress => { audio.click(); showToast(`★ Gorla dress: ${dress.name}`, 1400); },
    offlineReason: reason,
    onStart: ({ mode, n, gorIdx, gorDress }) => {
      audio.click();
      S.n = n;
      const g = Math.min(gorIdx, n - 1);
      S.gor = [g, g];
      S.gorDress = gorDress ? [...gorDress] : [0, 1];
      S.seats = {};
      if (mode === '1p') {
        S.seats[`0-${g}`] = { ctrl: 'local:0', name: 'You' };
      } else if (mode === '2p') {
        S.seats[`0-${g}`] = { ctrl: 'local:0', name: 'P1' };
        S.seats[`1-${g}`] = { ctrl: 'local:1', name: 'P2' };
      }
      beginRound();
    }
  });
}

function openMenu() {
  if (localMode) {
    resetMatch();
    return openOfflineMenu();
  }
  if (!net.isHost) return;
  resetMatch();
  if (net.lobby.playing) return net.send({ type: 'playing', on: false });
  renderLobby(modalCardEl, net, showModal, {
    moodId: settings.moodId,
    onMood: id => applyMood(id, true),
    onLocalMode: () => { localMode = true; resetMatch(); openOfflineMenu(); },
    onOpenSettings: openSettings
  });
  const goBtn = $('go');
  if (goBtn) {
    goBtn.onclick = () => {
      audio.click();
      const L = net.lobby;
      S.n = L.n;
      S.gor = [...L.gor];
      S.gorDress = L.gorDress ? [...L.gorDress] : [0, 1];
      S.seats = {};
      for (const [key, ctrl] of Object.entries(L.seats)) {
        const [id, k] = ctrl.split(':');
        S.seats[key] = { ctrl, name: L.names[id] + (k === '1' ? ' (2)' : '') };
      }
      net.send({ type: 'playing', on: true });
      beginRound();
    };
  }
}

function statsHtml() {
  const st = S.stats || { tags: [0, 0], bestJump: [0, 0], passes: [0, 0] };
  return `<div class="stat-summary">
    <div class="stat-card"><b>Padma</b><br>Tags: ${st.tags[0]} · Passes: ${st.passes[0]}<br>Best jump: ${st.bestJump[0] > 0 ? st.bestJump[0].toFixed(2) + ' m' : '—'}</div>
    <div class="stat-card blue"><b>Meghna</b><br>Tags: ${st.tags[1]} · Passes: ${st.passes[1]}<br>Best jump: ${st.bestJump[1] > 0 ? st.bestJump[1].toFixed(2) + ' m' : '—'}</div>
  </div>`;
}

function beginRound() {
  setupRound(S);
  hudEl.classList.remove('hidden');
  jumpHudEl.classList.add('hidden');
  const a = S.att;
  const gorName = TEAMS[a].players[S.gor[a]];
  const gorla = S.seats[`${a}-${S.gor[a]}`]?.name;
  const dress = GORLA_DRESSES[(S.gorDress?.[a] ?? a) % GORLA_DRESSES.length];

  showModal(`
    <h2>Round ${S.round}: ${TEAMS[a].label} attacks</h2>
    <p class="sub">Gorla: <b>${gorla ?? gorName + ' (AI)'}</b> · Dress: <span class="dress-badge"><i class="dress-dot" style="background:${dress.body};border-color:${dress.sash}"></i>${dress.name}</span><br>Cross the <b>gold 40 m finish line</b> untouched! Tagging the Gorla ends the round. Rest circles grant 3s safety.</p>
    <div class="btn-row">
      <button id="go" type="button" class="primary">Run!</button>
    </div>
  `);
  broadcastStateNow();
  $('go').onclick = () => {
    audio.whistle(false);
    S.phase = 'run';
    hideModal();
    input.clearAll();
    input.syncTouchUI(localView());
    broadcastStateNow();
  };
}

function handleOutcome(ev) {
  if (!ev) return;
  if (ev.type === 'fail') {
    audio.whistle(true);
    showModal(`
      <h2>${TEAMS[ev.team].label} fails the round</h2>
      <p class="sub">${ev.reason} Teams swap attack and defense.</p>
      ${statsHtml()}
      <div class="btn-row">
        <button id="go" type="button" class="primary">Next round</button>
        <button id="btn-out-cut" type="button" class="secondary">Cut / Back to Lobby</button>
      </div>
    `);
    $('go').onclick = () => {
      audio.click();
      S.att = 1 - ev.team;
      S.round++;
      beginRound();
    };
    const cutBtn = $('btn-out-cut');
    if (cutBtn) cutBtn.onclick = () => { audio.click(); openMenu(); };
    broadcastStateNow();
  } else if (ev.type === 'pass') {
    showModal(`
      <h2>The Gorla is through! ${TEAMS[ev.team].label} passes!</h2>
      <p class="sub">Three timed long jumps carry your golla forward. Jump near the gold peak for max distance.</p>
      <div class="btn-row"><button id="go" type="button" class="primary">Start long jump</button></div>
    `);
    $('go').onclick = () => {
      audio.whistle(false);
      startJumpPhase(S);
      hideModal();
      input.syncTouchUI(localView());
      broadcastStateNow();
    };
    broadcastStateNow();
  } else if (ev.type === 'jumpDone') {
    showModal(`
      <h2>Jumped ${ev.total.toFixed(2)} m</h2>
      <p class="sub">New golla marked at <b>${S.golla[ev.team].toFixed(1)} m</b>. ${TEAMS[ev.team].label} continues attacking.</p>
      ${statsHtml()}
      <div class="btn-row">
        <button id="go" type="button" class="primary">Next round</button>
        <button id="btn-out-cut" type="button" class="secondary">Cut / Back to Lobby</button>
      </div>
    `);
    $('go').onclick = () => {
      audio.click();
      S.round++;
      beginRound();
    };
    const cutBtn = $('btn-out-cut');
    if (cutBtn) cutBtn.onclick = () => { audio.click(); openMenu(); };
    broadcastStateNow();
  } else if (ev.type === 'win') {
    fx.spawnConfetti(RULES.FIELD_LEN - 2, 0, ['#ffe066', '#ff8c52', '#fff6df', '#7ef29d', '#5fa8eb'], 90);
    audio.cheer();
    const names = Object.entries(S.seats).filter(([k]) => k.startsWith(`${ev.team}-`)).map(([, s]) => s.name);
    const msg = names.length ? `Victory for ${names.join(', ')}!` : 'The AI team wins — try again!';
    showModal(`
      <h1>🏆 ${TEAMS[ev.team].label} wins!</h1>
      <p class="sub">Final progress: <b>${S.golla[ev.team].toFixed(1)} m</b> vs ${S.golla[1 - ev.team].toFixed(1)} m after ${S.round} round${S.round === 1 ? '' : 's'}.</p>
      <p class="sub">${msg}</p>
      ${statsHtml()}
      <div class="btn-row"><button id="go" type="button" class="primary">Play again</button></div>
    `);
    $('go').onclick = () => { audio.click(); openMenu(); };
    broadcastStateNow();
  }
}

function updateHUD() {
  if (S.phase === 'menu') return;

  const st = S.stats || { tags: [0, 0], bestJump: [0, 0] };
  for (let t = 0; t < 2; t++) {
    distEls[t].textContent = `${S.golla[t].toFixed(1)} / ${RULES.FIELD_LEN} m`;
    barEls[t].style.width = `${Math.min(100, (S.golla[t] / RULES.FIELD_LEN) * 100)}%`;
  }
  statsEls[0].textContent = `Tags: ${st.tags[0]} · Best: ${st.bestJump[0] > 0 ? st.bestJump[0].toFixed(1) + 'm' : '—'}`;
  statsEls[1].textContent = `Best: ${st.bestJump[1] > 0 ? st.bestJump[1].toFixed(1) + 'm' : '—'} · Tags: ${st.tags[1]}`;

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
    const myJump = jumper?.startsWith(activeLocalId() + ':');
    jumpTitleEl.textContent = J.msg ? `${J.msg} · Next ${Math.min(J.n + 1, 3)}/3` : 'Jump 1 of 3';
    jumpSubEl.textContent = `Total: ${J.total.toFixed(2)} m · Golla: ${Math.min(J.x, RULES.FIELD_LEN).toFixed(1)} / 40 m`;
    const pwr = J.air < 0 ? (1 - Math.cos(J.t * 4)) / 2 : 0;
    const pct = (pwr * 100).toFixed(1);
    powerFillEl.style.width = J.air < 0 && isHuman ? `${pct}%` : '0%';
    powerFillEl.classList.toggle('locked', J.t < RULES.JUMP_LOCK_TIME);
    powerNeedleEl.style.left = J.air < 0 && isHuman ? `${pct}%` : '0%';
    jumpHintEl.textContent = !isHuman
      ? 'AI is timing its jump...'
      : J.air >= 0
      ? 'In flight!'
      : !myJump
      ? 'Your opponent/teammate is jumping...'
      : J.t < RULES.JUMP_LOCK_TIME
      ? 'Get ready...'
      : 'Press Space / Enter or tap JUMP near the gold peak!';
  }
}

// --- Toolbar actions ---
btnMood.onclick = () => { cycleMood(); btnMood.blur(); };

function toggleSound() {
  settings.soundOn = !settings.soundOn;
  audio.setEnabled(settings.soundOn);
  btnSound.textContent = settings.soundOn ? '🔊' : '🔇';
  saveSettings();
  showToast(settings.soundOn ? 'Sound ON' : 'Sound muted', 1000);
}
btnSound.textContent = settings.soundOn ? '🔊' : '🔇';
btnSound.onclick = () => { toggleSound(); btnSound.blur(); };

btnQuality.onclick = () => {
  const nextIdx = (QUALITY_ORDER.indexOf(qualityMode) + 1) % QUALITY_ORDER.length;
  qualityMode = QUALITY_ORDER[nextIdx];
  applyQuality();
  audio.click();
  const note = qualityMode === 'cool'
    ? 'Cool (Phone) — lowest heat & battery use'
    : qualityMode === 'balanced'
    ? 'Balanced — smooth single-pass lighting'
    : 'High — Bloom + Color Grade';
  showToast(`Graphics: ${note}`, 1600);
  btnQuality.blur();
};

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
  btnFullscreen.blur();
}
btnFullscreen.onclick = toggleFullscreen;

function togglePause() {
  if (S.phase === 'menu' || S.phase === 'wait' || S.phase === 'ready') return;
  audio.click();
  btnPause.blur();
  if (!isControllerHost()) {
    net.send({ type: 'pause', on: !paused });
    return;
  }
  setPausedState(!paused, !paused ? 'Game timer and players are frozen.' : '');
}
function cutGame() {
  audio.click();
  btnRestart.blur();
  btnPauseRestart.blur();
  if (!isControllerHost()) {
    net.send({ type: 'leave' });
    return;
  }
  openMenu();
}
btnPause.onclick = togglePause;
btnResume.onclick = togglePause;
btnRestart.onclick = cutGame;
btnPauseRestart.onclick = cutGame;

// Auto-pause & clear stuck movement when a player's phone locks or switches apps
function handleVisibilityAway(isAway) {
  if (isAway) input.clearAll();
  if (localMode) {
    if (isAway && (S.phase === 'run' || S.phase === 'jump') && !paused) {
      setPausedState(true, 'Game paused while phone was locked.');
    }
    return;
  }
  if (!net.connected) return;
  if (net.isHost) {
    if (isAway && (S.phase === 'run' || S.phase === 'jump') && !paused) {
      setPausedState(true, `${net.lobby?.names?.[net.id] || 'Host'}'s phone locked. Tap Resume when ready.`);
    }
  } else {
    net.send({ type: 'away', away: isAway });
  }
}
document.addEventListener('visibilitychange', () => handleVisibilityAway(document.hidden));
window.addEventListener('pagehide', () => handleVisibilityAway(true));

// --- Settings overlay (color grading + controls + audio) ---
function syncMoodPills() {
  if (!moodPillsEl) return;
  moodPillsEl.innerHTML = MOOD_ORDER.map(id =>
    `<button type="button" class="chip ${id === settings.moodId ? 'active-pill' : ''}" data-mood="${id}">${moodIcon(id)} ${MOODS[id].name}</button>`
  ).join('');
  moodPillsEl.querySelectorAll('[data-mood]').forEach(b => {
    b.onclick = () => { audio.click(); applyMood(b.dataset.mood, true); };
  });
}

const sliders = [
  ['opt-exposure', 'val-exposure', 'exposureMul', v => `${v.toFixed(2)}×`, () => syncColorGrade()],
  ['opt-saturation', 'val-saturation', 'satMul', v => `${v.toFixed(2)}×`, () => syncColorGrade()],
  ['opt-vignette', 'val-vignette', 'vignetteMul', v => `${Math.round(v * 100)}%`, () => syncColorGrade()],
  ['opt-joy-sens', 'val-joy-sens', 'joySensitivity', v => `${v.toFixed(2)}×`],
  ['opt-turn-speed', 'val-turn-speed', 'turnSpeed', v => `${v} rad/s`],
  ['opt-cam-smooth', 'val-cam-smooth', 'cameraSmoothness', v => `${v} / 10`],
  ['opt-volume', 'val-volume', 'soundVolume', v => `${Math.round(v * 100)}%`, v => audio.setVolume(v)]
];

function syncSliders() {
  syncMoodPills();
  for (const [id, out, key, fmt] of sliders) {
    $(id).value = settings[key];
    $(out).textContent = fmt(settings[key]);
  }
  $('opt-bloom').checked = settings.bloom;
  $('opt-grain').checked = settings.grain;
}

for (const [id, out, key, fmt, onChange] of sliders) {
  $(id).oninput = () => {
    settings[key] = +$(id).value;
    $(out).textContent = fmt(settings[key]);
    if (onChange) onChange(settings[key]);
    saveSettings();
  };
}
$('opt-bloom').onchange = e => { settings.bloom = e.target.checked; syncColorGrade(); saveSettings(); };
$('opt-grain').onchange = e => { settings.grain = e.target.checked; syncColorGrade(); saveSettings(); };

let pausedBefore = false;
function openSettings() {
  pausedBefore = paused;
  paused = true;
  input.clearAll();
  syncSliders();
  settingsEl.classList.remove('hidden');
  audio.click();
}
function closeSettings() {
  settingsEl.classList.add('hidden');
  paused = pausedBefore;
  audio.click();
}
$('btn-settings').onclick = openSettings;
$('btn-pause-settings').onclick = openSettings;
$('btn-settings-reset').onclick = () => {
  Object.assign(settings, PREF_DEFAULTS);
  audio.setVolume(settings.soundVolume);
  audio.setEnabled(settings.soundOn);
  btnSound.textContent = '🔊';
  applyMood(settings.moodId, false);
  syncSliders();
  saveSettings();
  showToast('Defaults restored', 1200);
};
$('btn-settings-close').onclick = closeSettings;
const skipRotateBtn = $('btn-skip-rotate');
if (skipRotateBtn) {
  skipRotateBtn.onclick = () => {
    const rl = $('rotate-lock');
    if (rl) rl.style.setProperty('display', 'none', 'important');
  };
}

// --- Main loop (pauses when tab/app is hidden & caps Cool mobile mode at ~33 FPS to stop overheating!) ---
requestAnimationFrame(function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) { lastFrame = now; return; }

  const minFrameMs = qualityMode === 'cool' ? 29 : 0;
  if (minFrameMs && now - lastRender < minFrameMs) return;
  lastRender = now;

  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, RULES.MAX_DT) : 0.016;
  lastFrame = now;

  // Throttle Wi-Fi broadcasts to ~18 Hz to save radio & CPU heat
  const send = !localMode && now - lastSent > 55;
  if (send) lastSent = now;

  if (!isControllerHost()) {
    input.step(dt);
    simTime += dt;
    if (send) net.send({ type: 'move', v: [input.getMove(0), input.getMove(1)] });
  } else {
    if (!paused) {
      simTime += dt;
      input.step(dt);
      stepSimulation(S, dt, getMove, handleOutcome, settings, handleFX);
    }
    if (send && S.phase !== 'menu') broadcastStateNow();
  }

  const effDt = paused ? 0 : dt;
  scenery.update(simTime, effDt);
  field.update(S, simTime);
  fx.update(effDt);
  camCtrl.update(S, dt, simTime, settings.cameraSmoothness);
  actors.update(S, camCtrl.camera, innerWidth, innerHeight, activeLocalId(), simTime);

  // Throttle HUD DOM updates to ~10 Hz (zero per-frame layout thrash)
  if (now - lastHud > 100) {
    lastHud = now;
    updateHUD();
  }

  // Skip shadow map re-renders when paused
  renderer.shadowMap.autoUpdate = !paused;

  if (qualityMode === 'high' && composer && gradePass) {
    gradePass.uniforms.uTime.value = simTime;
    try {
      composer.render();
    } catch (_) {
      postProcessingFailed = true;
      composer = null;
      renderer.render(scene, camCtrl.camera);
    }
  } else {
    renderer.render(scene, camCtrl.camera);
  }
});

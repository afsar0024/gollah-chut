// Keyboard (WASD+Space / Arrows+Enter) with eased analog input & diagonal clamping,
// plus dynamic floating analog touch joysticks & independent multi-touch jump button.

import { RULES, clamp } from './config.js';

export function createInput({ onJump, getState, getSettings }) {
  const keys = Object.create(null);
  // Eased keyboard vectors per human player (0..1)
  const kbVec = [
    { x: 0, y: 0 },
    { x: 0, y: 0 }
  ];
  // Analog floating joystick vectors per human player (0..1)
  const joyVec = [
    { x: 0, y: 0 },
    { x: 0, y: 0 }
  ];

  const padEls = [
    document.getElementById('touch-pad-p1'),
    document.getElementById('touch-pad-p2')
  ];
  const joyEls = [
    document.getElementById('joy-p1'),
    document.getElementById('joy-p2')
  ];
  const jumpBtn = document.getElementById('btn-touch-jump');

  const isTouchDevice =
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0;

  const stickControllers = [];

  function clearAll() {
    for (const k of Object.keys(keys)) delete keys[k];
    for (let i = 0; i < 2; i++) {
      kbVec[i].x = 0;
      kbVec[i].y = 0;
      joyVec[i].x = 0;
      joyVec[i].y = 0;
      if (stickControllers[i]) stickControllers[i].reset();
    }
  }

  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    const S = getState();
    if (S.phase === 'run' || S.phase === 'jump') {
      if (k.startsWith('arrow') || k === ' ' || k === 'enter') e.preventDefault();
      keys[k] = true;
      if (!e.repeat && k === ' ') onJump(0);
      if (!e.repeat && k === 'enter') onJump(S.two ? 1 : 0);
    }
  });

  addEventListener('keyup', e => {
    delete keys[e.key.toLowerCase()];
  });

  addEventListener('blur', clearAll);

  // Floating analog joysticks: appear at thumb down, follow thumb if dragged past maxR
  padEls.forEach((pad, idx) => {
    if (!pad) return;
    const floatEl = joyEls[idx];
    const stickEl = floatEl?.querySelector('.joy-stick');
    let activeId = null;
    let cx = 0;
    let cy = 0;
    const maxR = 36;

    const placeBase = (x, y) => {
      const m = 48;
      cx = clamp(x, m, innerWidth - m);
      cy = clamp(y, 76, innerHeight - m);
      if (floatEl) {
        floatEl.style.left = `${cx}px`;
        floatEl.style.top = `${cy}px`;
      }
    };

    const applyThumb = (clientX, clientY) => {
      let dx = clientX - cx;
      let dy = clientY - cy;
      let dist = Math.hypot(dx, dy);

      // Follow the thumb smoothly if dragged past the outer ring
      if (dist > maxR) {
        const pull = dist - maxR;
        const nx = dx / dist;
        const ny = dy / dist;
        placeBase(cx + nx * pull, cy + ny * pull);
        dx = clientX - cx;
        dy = clientY - cy;
        dist = Math.hypot(dx, dy);
      }

      const clampedDist = Math.min(dist, maxR);
      const kx = dist > 0.001 ? (dx / dist) * clampedDist : 0;
      const ky = dist > 0.001 ? (dy / dist) * clampedDist : 0;
      if (stickEl) stickEl.style.transform = `translate(${kx}px, ${ky}px)`;

      // Analog magnitude with small dead zone & user sensitivity slider
      const rawMag = clampedDist / maxR;
      const dead = RULES.JOY_DEAD_ZONE;
      if (rawMag <= dead) {
        joyVec[idx].x = 0;
        joyVec[idx].y = 0;
      } else {
        const sens = getSettings ? getSettings().joySensitivity : 1.0;
        const remapped = (rawMag - dead) / (1 - dead);
        // Smooth gentle walk on small drag, full sprint on full drag, clamped <= 1
        const mag = clamp(remapped * sens, 0, 1);
        joyVec[idx].x = (dx / dist) * mag;
        joyVec[idx].y = (dy / dist) * mag;
      }
    };

    const reset = () => {
      activeId = null;
      joyVec[idx].x = 0;
      joyVec[idx].y = 0;
      if (stickEl) stickEl.style.transform = 'translate(0px, 0px)';
      if (floatEl) {
        floatEl.classList.add('idle');
        floatEl.style.left = '';
        floatEl.style.top = '';
      }
    };

    stickControllers[idx] = { reset };

    pad.addEventListener('pointerdown', e => {
      if (activeId !== null) return; // ignore extra finger on same pad
      e.preventDefault();
      activeId = e.pointerId;
      try { pad.setPointerCapture(e.pointerId); } catch (_) {}
      if (floatEl) floatEl.classList.remove('idle');
      placeBase(e.clientX, e.clientY);
      applyThumb(e.clientX, e.clientY);
    }, { passive: false });

    pad.addEventListener('pointermove', e => {
      if (e.pointerId !== activeId) return;
      e.preventDefault();
      applyThumb(e.clientX, e.clientY);
    }, { passive: false });

    const endHandler = e => {
      if (e.pointerId === activeId) reset();
    };
    pad.addEventListener('pointerup', endHandler);
    pad.addEventListener('pointercancel', endHandler);
  });

  // Independent multi-touch JUMP button (does not interfere with joystick pointerId)
  if (jumpBtn) {
    jumpBtn.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      const S = getState();
      const attHuman = S.att === S.p1 ? 0 : S.two ? 1 : -1;
      onJump(attHuman >= 0 ? attHuman : 0);
    }, { passive: false });
  }

  // Ease keyboard input in (~0.15 s) and out (~0.10 s) at any frame rate
  function step(dt) {
    for (let h = 0; h < 2; h++) {
      const k = h ? ['arrowleft', 'arrowright', 'arrowup', 'arrowdown'] : ['a', 'd', 'w', 's'];
      let tx = (keys[k[1]] ? 1 : 0) - (keys[k[0]] ? 1 : 0);
      let ty = (keys[k[3]] ? 1 : 0) - (keys[k[2]] ? 1 : 0);
      const tLen = Math.hypot(tx, ty);
      // Normalize diagonal so diagonal is never faster than straight
      if (tLen > 1) {
        tx /= tLen;
        ty /= tLen;
      }

      const cur = kbVec[h];
      const moving = tLen > 0.001;
      const tau = moving ? RULES.ACCEL_TAU : RULES.STOP_TAU;
      const alpha = 1 - Math.exp(-dt / tau);
      cur.x += (tx - cur.x) * alpha;
      cur.y += (ty - cur.y) * alpha;
      if (!moving && Math.hypot(cur.x, cur.y) < 0.01) {
        cur.x = 0;
        cur.y = 0;
      }
    }
  }

  // Returns analog vector [x, y] with magnitude in [0, 1] (no forced unit normalization!)
  function getMove(h) {
    const jv = joyVec[h];
    const jMag = jv ? Math.hypot(jv.x, jv.y) : 0;
    if (jMag > 0.001) {
      return jMag > 1 ? [jv.x / jMag, jv.y / jMag] : [jv.x, jv.y];
    }
    const kv = kbVec[h];
    const kMag = Math.hypot(kv.x, kv.y);
    if (kMag > 1) return [kv.x / kMag, kv.y / kMag];
    return [kv.x, kv.y];
  }

  function syncTouchUI(S) {
    const ui = document.getElementById('touch-ui');
    if (!ui) return;
    const active = isTouchDevice && (S.phase === 'run' || S.phase === 'jump');
    ui.classList.toggle('hidden', !active);
    if (!active) {
      clearAll();
      return;
    }

    const showRun = S.phase === 'run';
    padEls[0].classList.toggle('hidden', !showRun);
    padEls[0].classList.toggle('split', showRun && S.two);
    padEls[1].classList.toggle('hidden', !(showRun && S.two));
    if (jumpBtn) jumpBtn.classList.toggle('hidden', S.phase !== 'jump');
  }

  return { step, getMove, clearAll, syncTouchUI };
}

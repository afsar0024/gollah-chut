// Pure Gollachut game state, rules, AI, soft player separation, stats & physics

import { RULES, PLAYER_META, SKINS, dist2D, rnd, clamp } from './config.js';

export function createInitialState() {
  return {
    phase: 'menu',          // 'menu' | 'ready' | 'run' | 'jump' | 'wait'
    golla: [RULES.START_GOLLA, RULES.START_GOLLA],
    round: 1,
    att: 0,
    seats: {},              // 'team-index' -> { ctrl: 'device:player', name }
    n: 5,
    gor: [0, 0],
    gorDress: [0, 1],       // rotating special dress index per team's Gorla
    t: RULES.ROUND_TIME,
    players: [],
    J: null,
    outcome: null,          // { type: 'fail'|'pass'|'jumpDone'|'win', team, reason, total }
    stats: {
      tags: [0, 0],         // total tags made by team [0, 1]
      bestJump: [0, 0],     // longest single jump by team [0, 1]
      passes: [0, 0],       // safe-line passes by team [0, 1]
      roundsWon: [0, 0]
    }
  };
}

// The Gorla's controller jumps; if the Gorla is a computer, the first human teammate does
export function jumperOf(S) {
  const gorla = S.seats[`${S.att}-${S.gor[S.att]}`];
  const mate = Object.keys(S.seats).sort().find(k => k.startsWith(`${S.att}-`));
  return gorla?.ctrl ?? S.seats[mate]?.ctrl ?? null;
}

export function goalLineOf() {
  // Always the 40 m gold finish line across the far end of the field
  return RULES.FIELD_LEN;
}

export function restCirclesOf(S) {
  const gx = S.golla[S.att];
  return [
    { x: Math.min(gx + 8, RULES.FIELD_LEN - 6), y: 4.2 },
    { x: Math.min(gx + 16, RULES.FIELD_LEN - 6), y: RULES.FIELD_WID - 4.2 }
  ].filter(r => r.x > gx + 3 && r.x < RULES.FIELD_LEN - 2);
}

export function ensureDistinctGorlaDresses(S) {
  if (!Array.isArray(S.gorDress)) S.gorDress = [0, 1];
  if (S.gorDress[0] === S.gorDress[1]) {
    S.gorDress[1] = (S.gorDress[0] + 1) % 6;
  }
}

export function setupRound(S) {
  ensureDistinctGorlaDresses(S);
  const a = S.att;
  const gx = S.golla[a];
  const midY = RULES.FIELD_WID / 2;
  S.phase = 'ready';
  S.t = RULES.ROUND_TIME;
  S.J = null;
  S.outcome = null;
  S.players = [];

  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < S.n; i++) {
      const at = t === a;
      const angle = (i / S.n) * Math.PI * 2;
      const defX = clamp(gx + rnd(5, 16), gx + 2.8, RULES.FIELD_LEN - 1.2);
      const defY = 1.6 + (i * (RULES.FIELD_WID - 3.2)) / Math.max(1, S.n - 1);
      const seat = S.seats[`${t}-${i}`];
      const meta = PLAYER_META[t][i % PLAYER_META[t].length];

      S.players.push({
        t,
        i,
        at,
        gor: at && i === S.gor[t],
        me: Boolean(seat),
        ctrl: seat?.ctrl ?? null,
        name: seat?.name ?? null,
        x: at ? gx + Math.cos(angle) * RULES.ATK_SPAWN_R : defX,
        y: at ? midY + Math.sin(angle) * RULES.ATK_SPAWN_R : defY,
        vx: 0,
        vy: 0,
        faceAngle: at ? 0 : Math.PI,
        turnLean: 0,
        ph: rnd(0, Math.PI * 2),
        out: false,
        free: false,
        safe: at,
        stay: 0,
        reach: false,
        wait: rnd(0.3, 3.0),
        skinIdx: meta.skin,
        skin: SKINS[meta.skin],
        height: meta.height,
        build: meta.build
      });
    }
  }
}

export function startJumpPhase(S) {
  const a = S.att;
  S.outcome = null;
  S.J = {
    n: 0,
    from: S.golla[a],
    x: S.golla[a],
    total: 0,
    t: 0,
    air: -1,
    d: 0,
    msg: '',
    marks: [S.golla[a]]
  };
  S.phase = 'jump';
}

export function triggerJump(S, ctrl, paused, onFX = null) {
  const J = S.J;
  if (!J || S.phase !== 'jump' || paused || J.air >= 0 || J.t < RULES.JUMP_LOCK_TIME) {
    return false;
  }
  const jumper = jumperOf(S);
  if (ctrl !== jumper) return false;

  const q = jumper ? (1 - Math.cos(J.t * 4)) / 2 : rnd(0.45, 0.95);
  J.d = Math.round((RULES.JUMP_BASE_DIST + RULES.JUMP_BONUS_DIST * q + rnd(0, 0.2)) * 100) / 100;
  J.air = 0;
  if (onFX) onFX({ type: 'jump', x: J.x, y: RULES.FIELD_WID / 2, power: q });
  return true;
}

export function stepSimulation(S, dt, getMoveInput, onEvent, controlOpts = null, onFX = null) {
  const turnRate = controlOpts?.turnSpeed ?? 12;

  if (S.phase === 'jump' && S.J) {
    const J = S.J;
    J.t += dt;
    if (J.air < 0) {
      if (!jumperOf(S) && J.t > RULES.JUMP_AI_TIME) {
        triggerJump(S, null, false, onFX);
      }
    } else {
      J.air += dt / RULES.JUMP_DURATION;
      if (J.air >= 1) {
        J.x += J.d;
        J.total += J.d;
        J.n++;
        const a = S.att;
        if (S.stats && J.d > S.stats.bestJump[a]) S.stats.bestJump[a] = J.d;
        J.marks.push(Math.min(J.x, RULES.FIELD_LEN));
        J.msg = `Jump ${J.n}: ${J.d.toFixed(2)} m`;
        if (onFX) onFX({ type: 'land', x: Math.min(J.x, RULES.FIELD_LEN), y: RULES.FIELD_WID / 2, dist: J.d });
        J.air = -1;
        J.t = 0;
        if (J.n === RULES.JUMP_COUNT || J.x >= RULES.FIELD_LEN) {
          S.golla[a] = Math.min(J.x, RULES.FIELD_LEN);
          S.phase = 'wait';
          if (S.golla[a] >= RULES.FIELD_LEN) {
            if (S.stats) S.stats.roundsWon[a]++;
            S.outcome = { type: 'win', team: a, total: J.total };
          } else {
            S.outcome = { type: 'jumpDone', team: a, total: J.total };
          }
          if (onEvent) onEvent(S.outcome);
        }
      }
    }
    return;
  }

  if (S.phase !== 'run') return;

  S.t -= dt;
  if (S.t <= 0) {
    S.t = 0;
    S.phase = 'wait';
    S.outcome = { type: 'fail', team: S.att, reason: 'Time ran out.' };
    if (onEvent) onEvent(S.outcome);
    return;
  }

  const gl = goalLineOf(S);
  const gx = S.golla[S.att];
  const midY = RULES.FIELD_WID / 2;
  const rests = restCirclesOf(S);
  const atk = S.players.filter(p => p.at && !p.out);
  const def = S.players.filter(p => !p.at);

  for (const p of S.players) {
    let x = 0, y = 0;
    let sp = p.at ? RULES.ATK_SPEED : RULES.DEF_SPEED;
    p.wait -= dt;

    const inRest = p.at && rests.find(r => dist2D(p, r) < RULES.REST_R);
    if (inRest) p.stay = (p.stay || 0) + dt;
    const inGolla = p.at && dist2D(p, { x: gx, y: midY }) < RULES.GOLLA_SAFE_R;
    p.safe = Boolean((inRest && p.stay < RULES.REST_SAFE_TIME) || inGolla);

    if (p.out || p.free) {
      p.vx = 0;
      p.vy = 0;
      p.reach = false;
      continue;
    }

    if (p.me) {
      [x, y] = getMoveInput(p.ctrl);
    } else if (p.at) {
      if (p.wait < 0) {
        x = 1;
        y = (midY - p.y) * 0.04;
        for (const d of def) {
          const r = dist2D(p, d);
          if (r < 3.5) {
            const safeR = Math.max(r, 0.25);
            x += ((p.x - d.x) / (safeR * safeR)) * 3;
            y += ((p.y - d.y) / (safeR * safeR)) * 4;
          }
        }
      }
    } else {
      const eligible = atk.filter(q => !q.safe && !q.free);
      eligible.sort((a, b) => (dist2D(p, a) - (a.gor ? 2 : 0)) - (dist2D(p, b) - (b.gor ? 2 : 0)));
      const tg = eligible[0];
      if (tg && (p.i < 3 || dist2D(p, tg) < 6)) {
        x = tg.x + tg.vx * 0.3 - p.x;
        y = tg.y + tg.vy * 0.3 - p.y;
      } else {
        x = clamp(gx + 6 + p.i * 2.4, gx + 3, RULES.FIELD_LEN - 1.5) - p.x;
        y = 2.5 + p.i * ((RULES.FIELD_WID - 5) / Math.max(1, S.n - 1)) - p.y;
        sp = RULES.PATROL_SPEED;
      }
    }

    const len = Math.hypot(x, y);
    let targetVx = 0;
    let targetVy = 0;
    if (p.me) {
      const mag = Math.min(1, len);
      if (mag > 0.001) {
        targetVx = (x / len) * sp * mag;
        targetVy = (y / len) * sp * mag;
      }
    } else if (len > 0.1) {
      targetVx = (x / len) * sp;
      targetVy = (y / len) * sp;
    }

    const accelerating = Math.hypot(targetVx, targetVy) > Math.hypot(p.vx, p.vy) - 0.05 && Math.hypot(targetVx, targetVy) > 0.05;
    const tau = accelerating ? RULES.ACCEL_TAU : RULES.STOP_TAU;
    const velAlpha = 1 - Math.exp(-dt / tau);
    p.vx += (targetVx - p.vx) * velAlpha;
    p.vy += (targetVy - p.vy) * velAlpha;

    if (!targetVx && !targetVy && Math.hypot(p.vx, p.vy) < 0.04) {
      p.vx = 0;
      p.vy = 0;
    }

    p.x = clamp(p.x + p.vx * dt, 0, RULES.FIELD_LEN + 1);
    p.y = clamp(p.y + p.vy * dt, 0, RULES.FIELD_WID);

    const speed = Math.hypot(p.vx, p.vy);
    p.ph += speed * dt * 2.6;

    const aimMag = Math.hypot(targetVx, targetVy);
    const hasHeading = aimMag > 0.12 || speed > 0.18;
    let targetLean = 0;
    if (hasHeading) {
      const targetAngle = aimMag > 0.12 ? Math.atan2(targetVy, targetVx) : Math.atan2(p.vy, p.vx);
      let diff = targetAngle - p.faceAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turnAlpha = 1 - Math.exp(-turnRate * dt);
      p.faceAngle += diff * turnAlpha;
      targetLean = clamp(diff * (speed / sp) * 0.24, -0.22, 0.22);
    }
    const leanAlpha = 1 - Math.exp(-10 * dt);
    p.turnLean = (p.turnLean || 0) + (targetLean - (p.turnLean || 0)) * leanAlpha;

    // Enforce defender 2 m exclusion ring around attacking golla centre
    if (!p.at) {
      const o = { x: gx, y: midY };
      const r = dist2D(p, o);
      if (r < RULES.DEF_EXCLUDE_R) {
        const inv = 1 / (r || 1);
        p.x = o.x + (p.x - o.x) * inv * RULES.DEF_EXCLUDE_R;
        p.y = o.y + (p.y - o.y) * inv * RULES.DEF_EXCLUDE_R;
      }
    }
  }

  // Soft body separation so teammates/opponents don't stack on top of each other
  const active = S.players.filter(p => !p.out && !p.free);
  const minSep = 0.62;
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i], b = active[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < minSep) {
        const push = (minSep - d) * 0.38;
        const nx = dx / d, ny = dy / d;
        a.x = clamp(a.x - nx * push, 0, RULES.FIELD_LEN + 1);
        a.y = clamp(a.y - ny * push, 0, RULES.FIELD_WID);
        b.x = clamp(b.x + nx * push, 0, RULES.FIELD_LEN + 1);
        b.y = clamp(b.y + ny * push, 0, RULES.FIELD_WID);
      }
    }
  }

  // Update reach poses for nearby defenders
  for (const d of def) {
    d.reach = atk.some(q => !q.safe && !q.free && dist2D(d, q) < 1.8);
  }

  // Win / tag checks
  for (const p of atk) {
    if (!p.free && p.x >= gl) {
      p.free = true;
      if (onFX) onFX({ type: 'free', x: p.x, y: p.y, gor: p.gor });
      if (p.gor) {
        if (S.stats) { S.stats.passes[S.att]++; S.stats.roundsWon[S.att]++; }
        S.phase = 'wait';
        S.outcome = { type: 'pass', team: S.att };
        if (onEvent) onEvent(S.outcome);
        return;
      }
    }
    if (!p.safe && !p.free && def.some(d => dist2D(p, d) < RULES.TAG_R)) {
      p.out = true;
      if (S.stats) S.stats.tags[1 - S.att]++;
      if (onFX) onFX({ type: 'tag', x: p.x, y: p.y, gor: p.gor });
      if (p.gor) {
        S.phase = 'wait';
        S.outcome = { type: 'fail', team: S.att, reason: 'The Gorla was caught.' };
        if (onEvent) onEvent(S.outcome);
        return;
      }
    }
  }
}

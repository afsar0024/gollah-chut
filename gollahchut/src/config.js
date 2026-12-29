// Exact Gollachut rules and team metadata (shared across all stages)

export const RULES = {
  FIELD_LEN: 40,          // x: 0..40 m
  FIELD_WID: 20,          // y: 0..20 m (wider side-to-side, maps to 3D Z: -10..+10 m)
  START_GOLLA: 3,         // both teams start at 3 m
  ROUND_TIME: 45,         // 45-second rounds to cross to the 40 m gold finish line
  SAFE_STEP: 40,          // attackers must cross the 40 m gold finish line
  GOLLA_SAFE_R: 1.8,      // attackers inside 1.8 m ring are safe
  DEF_EXCLUDE_R: 2.0,     // defenders must stay 2 m from golla centre
  ATK_SPAWN_R: 1.3,       // attackers spawn around golla
  REST_R: 1.0,            // two small rest circles
  REST_SAFE_TIME: 3.0,    // up to 3 seconds of safety
  TAG_R: 0.75,            // defender within 0.75 m tags attacker out
  ATK_SPEED: 4.3,         // m/s
  DEF_SPEED: 3.7,         // m/s
  PATROL_SPEED: 2.0,      // m/s
  JUMP_COUNT: 3,          // 3 timed long jumps
  JUMP_LOCK_TIME: 0.4,    // 0.4 s lock-in delay before jump input accepted
  JUMP_DURATION: 0.8,     // flight duration (s)
  JUMP_AI_TIME: 1.2,      // AI auto-jump time (s)
  JUMP_BASE_DIST: 2.0,    // minimum jump distance (m)
  JUMP_BONUS_DIST: 2.8,   // power-scaled extra distance (m)
  JUMP_ARC_HEIGHT: 1.85,  // 3D vertical peak lift (m)
  ACCEL_TAU: 0.05,        // ~95% full speed in 0.15 s (3 * tau)
  STOP_TAU: 0.033,        // ~95% stopped in 0.10 s (3 * tau)
  JOY_DEAD_ZONE: 0.12,    // ignore tiny thumb jitter
  FIXED_DT: 1 / 60,       // fixed physics step for identical feel at any FPS
  MAX_DT: 0.05            // clamped delta time (s)
};

export const CONTROL_DEFAULTS = {
  joySensitivity: 1.0,    // 0.5..2.0
  turnSpeed: 12,          // 4..24 rad/s smooth heading turn rate
  cameraSmoothness: 6     // 1 (snappy) .. 10 (very smooth)
};

export const TEAMS = [
  {
    name: 'Padma',
    label: 'Padma (red)',
    color: '#c8372d',
    accent: '#ffe0a3',
    shorts: '#2b2826',
    players: ['Rafi', 'Sumon', 'Mitu', 'Jamal', 'Rina', 'Babu']
  },
  {
    name: 'Meghna',
    label: 'Meghna (blue)',
    color: '#2368a8',
    accent: '#ffe6ad',
    shorts: '#222b36',
    players: ['Tuhin', 'Shila', 'Kamal', 'Nodi', 'Ripon', 'Akash']
  }
];

// Distinct rotating Gorla captain dresses so anyone can immediately spot the Gorla
export const GORLA_DRESSES = [
  { id: 'royal-gold', name: 'Royal Gold', body: '#f2be26', sash: '#fff7d1', shorts: '#1d1c22', ring: '#ffe45c', band: '#fff08a' },
  { id: 'ivory-crown', name: 'Ivory Crown', body: '#fff6de', sash: '#f09d1f', shorts: '#163d42', ring: '#ffbe4f', band: '#ffd166' },
  { id: 'emerald-star', name: 'Emerald Star', body: '#12b87b', sash: '#ffe866', shorts: '#132436', ring: '#4fffa8', band: '#ffe866' },
  { id: 'sunset-magenta', name: 'Sunset Magenta', body: '#d9387a', sash: '#ffe57a', shorts: '#2a162b', ring: '#ff70ad', band: '#ffe57a' },
  { id: 'electric-cyan', name: 'Electric Cyan', body: '#16b3d4', sash: '#fff3b8', shorts: '#1a2733', ring: '#5ce8ff', band: '#fff3b8' },
  { id: 'saffron-flame', name: 'Saffron Flame', body: '#ff7024', sash: '#fff7d4', shorts: '#2b1d14', ring: '#ffa94d', band: '#fff7d4' }
];

export const SKINS = ['#b97e56', '#9e6642', '#c9936a', '#875538', '#ad764f', '#75472f'];

// Per-player visual variation (ready for Stage 2 rigged GLBs as well)
export const PLAYER_META = [
  [
    { skin: 0, height: 1.03, build: 1.02 },
    { skin: 1, height: 0.99, build: 1.06 },
    { skin: 2, height: 0.95, build: 0.93 },
    { skin: 3, height: 1.06, build: 1.04 },
    { skin: 4, height: 0.96, build: 0.94 },
    { skin: 5, height: 1.01, build: 1.07 }
  ],
  [
    { skin: 1, height: 1.04, build: 1.00 },
    { skin: 2, height: 0.96, build: 0.93 },
    { skin: 5, height: 1.02, build: 1.08 },
    { skin: 0, height: 0.94, build: 0.92 },
    { skin: 3, height: 1.05, build: 1.03 },
    { skin: 4, height: 0.98, build: 0.98 }
  ]
];

// Coordinate helpers: rule space (x: 0..40, y: 0..14) -> 3D world (X: 0..40, Y: up, Z: -7..+7)
export const toWorldZ = y => y - RULES.FIELD_WID / 2;
export const dist2D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

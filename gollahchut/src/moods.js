// Realistic Bangladesh village lighting moods & filmic color grading shader

export const MOOD_ORDER = ['dusk', 'afternoon', 'twilight', 'monsoon'];

export const MOODS = {
  dusk: {
    id: 'dusk',
    name: 'Golden Dusk',
    bn: 'গোধূলি',
    background: '#2b2029',
    fogColor: '#8d5b54',
    fogNear: 42,
    fogFar: 138,
    exposure: 1.06,
    sunColor: '#ffaa62',
    sunIntensity: 2.35,
    sunPos: [-12, 11.5, -22],       // Low sunset behind cottages for warm rim light + long shadows
    fillColor: '#6d82b5',
    fillIntensity: 0.72,
    fillPos: [28, 16, 26],          // Cool twilight front fill so player faces & jerseys stay crisp
    hemiSky: '#8c8ec4',
    hemiGround: '#4a3520',
    hemiIntensity: 0.88,
    skyZenith: [0.075, 0.11, 0.28],
    skyMid: [0.46, 0.28, 0.44],
    skyHorizon: [0.98, 0.50, 0.24],
    sunDiskColor: [1.0, 0.76, 0.42],
    sunDir: [-0.45, 0.11, -0.88],
    cloudColor: [0.98, 0.62, 0.38],
    cloudShadow: [0.24, 0.16, 0.28],
    cloudDensity: 0.48,
    starStrength: 0.55,
    fireflyStrength: 1.0,
    lanternIntensity: 18,
    windowEmissive: 2.1,
    wetness: 0.32,
    rainStrength: 0.0,
    bloomStrength: 0.26,
    bloomThreshold: 0.86,
    bloomRadius: 0.48,
    grade: {
      lift: [-0.014, -0.008, 0.022],     // Cool twilight indigo shadows
      gamma: [1.015, 0.995, 0.975],      // Natural earthy warm midtones
      gain: [1.06, 1.00, 0.92],          // Creamy golden highlights
      contrast: 1.08,
      saturation: 1.08,
      vibrance: 0.18,
      temperature: 0.06,
      tint: 0.015,
      vignette: 0.28,
      grain: 0.018,
      ca: 0.0012
    }
  },
  afternoon: {
    id: 'afternoon',
    name: 'Clear Afternoon',
    bn: 'বিকেল',
    background: '#7ab0da',
    fogColor: '#bfd4de',
    fogNear: 55,
    fogFar: 175,
    exposure: 1.02,
    sunColor: '#fff1d4',
    sunIntensity: 2.7,
    sunPos: [8, 28, 20],
    fillColor: '#9ec5eb',
    fillIntensity: 0.62,
    fillPos: [34, 18, -16],
    hemiSky: '#a8d2f4',
    hemiGround: '#596638',
    hemiIntensity: 1.15,
    skyZenith: [0.16, 0.42, 0.78],
    skyMid: [0.46, 0.68, 0.88],
    skyHorizon: [0.85, 0.87, 0.82],
    sunDiskColor: [1.0, 0.96, 0.84],
    sunDir: [-0.30, 0.42, -0.85],
    cloudColor: [1.0, 0.98, 0.94],
    cloudShadow: [0.62, 0.69, 0.78],
    cloudDensity: 0.36,
    starStrength: 0.0,
    fireflyStrength: 0.0,
    lanternIntensity: 0.0,
    windowEmissive: 0.12,
    wetness: 0.06,
    rainStrength: 0.0,
    bloomStrength: 0.12,
    bloomThreshold: 0.94,
    bloomRadius: 0.35,
    grade: {
      lift: [-0.006, -0.002, 0.008],
      gamma: [1.0, 1.005, 0.99],
      gain: [1.03, 1.01, 0.97],
      contrast: 1.04,
      saturation: 1.04,
      vibrance: 0.12,
      temperature: 0.02,
      tint: 0.0,
      vignette: 0.18,
      grain: 0.010,
      ca: 0.0006
    }
  },
  twilight: {
    id: 'twilight',
    name: 'Twilight Lanterns',
    bn: 'সন্ধ্যা',
    background: '#0d1326',
    fogColor: '#1f2642',
    fogNear: 34,
    fogFar: 118,
    exposure: 1.18,
    sunColor: '#9fb4e8',
    sunIntensity: 0.95,
    sunPos: [-10, 19, -18],
    fillColor: '#4e639e',
    fillIntensity: 0.55,
    fillPos: [26, 15, 22],
    hemiSky: '#3b4e8a',
    hemiGround: '#241c14',
    hemiIntensity: 0.68,
    skyZenith: [0.02, 0.035, 0.11],
    skyMid: [0.07, 0.095, 0.24],
    skyHorizon: [0.28, 0.19, 0.32],
    sunDiskColor: [0.95, 0.58, 0.36],
    sunDir: [-0.52, 0.04, -0.85],
    cloudColor: [0.42, 0.30, 0.44],
    cloudShadow: [0.05, 0.07, 0.16],
    cloudDensity: 0.42,
    starStrength: 1.0,
    fireflyStrength: 1.4,
    lanternIntensity: 34,
    windowEmissive: 2.8,
    wetness: 0.42,
    rainStrength: 0.0,
    bloomStrength: 0.36,
    bloomThreshold: 0.72,
    bloomRadius: 0.58,
    grade: {
      lift: [-0.016, -0.010, 0.028],
      gamma: [0.99, 0.99, 1.02],
      gain: [1.08, 0.99, 0.90],
      contrast: 1.12,
      saturation: 1.10,
      vibrance: 0.22,
      temperature: -0.04,
      tint: 0.01,
      vignette: 0.36,
      grain: 0.024,
      ca: 0.0014
    }
  },
  monsoon: {
    id: 'monsoon',
    name: 'Monsoon Overcast',
    bn: 'বর্ষা',
    background: '#415055',
    fogColor: '#58696c',
    fogNear: 28,
    fogFar: 108,
    exposure: 1.04,
    sunColor: '#c9dde0',
    sunIntensity: 1.25,
    sunPos: [10, 26, 14],
    fillColor: '#7c969b',
    fillIntensity: 0.65,
    fillPos: [26, 14, -20],
    hemiSky: '#7d9298',
    hemiGround: '#323c28',
    hemiIntensity: 1.25,
    skyZenith: [0.18, 0.24, 0.28],
    skyMid: [0.30, 0.37, 0.40],
    skyHorizon: [0.48, 0.54, 0.54],
    sunDiskColor: [0.76, 0.82, 0.82],
    sunDir: [-0.25, 0.35, -0.90],
    cloudColor: [0.54, 0.60, 0.62],
    cloudShadow: [0.17, 0.21, 0.24],
    cloudDensity: 0.88,
    starStrength: 0.0,
    fireflyStrength: 0.25,
    lanternIntensity: 14,
    windowEmissive: 1.65,
    wetness: 0.92,
    rainStrength: 1.0,
    bloomStrength: 0.18,
    bloomThreshold: 0.88,
    bloomRadius: 0.42,
    grade: {
      lift: [-0.012, -0.002, 0.014],
      gamma: [0.97, 1.01, 1.01],
      gain: [0.95, 1.02, 1.02],
      contrast: 1.08,
      saturation: 0.88,
      vibrance: 0.18,
      temperature: -0.08,
      tint: -0.02,
      vignette: 0.30,
      grain: 0.022,
      ca: 0.0010
    }
  }
};

// Display-space filmic color grading ShaderPass (applied after OutputPass ACESFilmic + sRGB)
export const ColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uLift: { value: [-0.014, -0.008, 0.022] },
    uGamma: { value: [1.015, 0.995, 0.975] },
    uGain: { value: [1.06, 1.00, 0.92] },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.08 },
    uVibrance: { value: 0.18 },
    uTemperature: { value: 0.06 },
    uTint: { value: 0.015 },
    uVignette: { value: 0.28 },
    uGrain: { value: 0.018 },
    uCA: { value: 0.0012 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uLift;
    uniform vec3 uGamma;
    uniform vec3 uGain;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVibrance;
    uniform float uTemperature;
    uniform float uTint;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uCA;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    vec3 applyContrast(vec3 c, float contrast) {
      // Soft filmic S-curve around mid-grey to preserve shadow & highlight detail
      vec3 centered = (c - 0.5) * contrast + 0.5;
      vec3 s = smoothstep(0.0, 1.0, clamp(centered, 0.0, 1.0));
      return mix(centered, s, 0.18);
    }

    void main() {
      vec2 toCenter = vUv - 0.5;
      float dist = length(toCenter);

      // Subtle lens chromatic aberration toward screen edges
      vec2 caOffset = toCenter * (dist * dist * uCA * 3.0);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + caOffset).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - caOffset).b;

      // White balance temperature & tint
      col.r += uTemperature * 0.12 + uTint * 0.05;
      col.g -= uTint * 0.06;
      col.b -= uTemperature * 0.12 + uTint * 0.04;

      // Lift / Gamma / Gain color wheels
      col = max(col, 0.0);
      col = col * uGain + uLift * (1.0 - clamp(col, 0.0, 1.0));
      col = pow(max(col, 0.0), 1.0 / max(uGamma, vec3(0.1)));

      // Soft filmic contrast
      col = applyContrast(col, uContrast);

      // Vibrance (boosts muted colors more than already-vivid jerseys)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      col = mix(vec3(luma), col, uSaturation + uVibrance * (1.0 - clamp(sat * 1.4, 0.0, 1.0)));

      // Natural optical vignette
      float vig = 1.0 - smoothstep(0.38, 0.92, dist) * uVignette;
      col *= vig;

      // Fine organic film grain (subtle, animated)
      float n = hash(vUv * vec2(1280.0, 720.0) + fract(uTime * 13.7)) - 0.5;
      float grainMask = 1.0 - abs(luma - 0.5) * 0.8;
      col += n * uGrain * grainMask;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `
};

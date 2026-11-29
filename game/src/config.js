// EMBER CLASH — configuration and data.
// All tuning constants, stage geometry, fighter definitions and move data.
// No network, no libraries: plain data consumed by the other modules.

export const STAGE = {
  width: 1280,
  height: 720,
  floorY: 620, // y of the fighters' feet / top of the rooftop floor
  leftWall: 46,
  rightWall: 1234,
};

export const ROUND_TIME = 60; // seconds per round
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const ROUNDS_TO_WIN = 2; // best of 3
export const GRAVITY = 0.75;
export const WALK_SPEED = 3.4;
export const JUMP_VELOCITY = -13.8;
export const DASH_SPEED = 9.5;
export const DASH_FRAMES = 13;
export const DOUBLE_TAP_WINDOW = 14; // frames
export const INPUT_BUFFER_WINDOW = 10; // frames an attack input stays buffered
export const FPS = 60;

// A move: timing in frames at 60fps, reach in pixels from the fighter's
// centre, damage in health points, meter in super-meter points.
export const FIGHTER_DEFS = {
  ash: {
    id: 'ash',
    name: 'ASH',
    title: 'Ember Knight',
    colors: { main: '#e8491d', dark: '#8f2410', light: '#ff9a3d', accent: '#ffc23d', skin: '#f2c79b', trim: '#ffd27a' },
    height: 152,
    width: 58,
    walkSpeed: 3.4,
    jumpVelocity: -13.8,
    startX: 380,
    moves: {
      jab: {
        key: 'jab', name: 'Ember Jab', startup: 4, active: 4, recovery: 8,
        range: 82, damage: 4, meterCost: 0, knockback: 3,
        hitstun: 12, blockstun: 8, hitstop: 3, launch: false, knockdown: false,
      },
      heavy: {
        key: 'heavy', name: 'Roundhouse', startup: 11, active: 5, recovery: 18,
        range: 122, damage: 9, meterCost: 0, knockback: 6,
        hitstun: 18, blockstun: 12, hitstop: 5, launch: false, knockdown: false,
      },
      crouchHeavy: {
        key: 'crouchHeavy', name: 'Uppercut', startup: 9, active: 4, recovery: 22,
        range: 88, damage: 12, meterCost: 0, knockback: 5,
        hitstun: 22, blockstun: 14, hitstop: 6, launch: true, knockdown: false,
      },
      special: {
        key: 'special', name: 'Ember Bolt', startup: 10, active: 1, recovery: 20,
        range: 0, damage: 8, meterCost: 50, knockback: 5,
        hitstun: 16, blockstun: 12, hitstop: 4, launch: false, knockdown: false,
        projectile: { speed: 7.5, radius: 16, color: '#ff7a1e', glow: '#ffc23d' },
      },
    },
  },
  vex: {
    id: 'vex',
    name: 'VEX',
    title: 'Storm Rogue',
    colors: { main: '#0fa8a0', dark: '#075e63', light: '#4fe0d4', accent: '#8ef2ff', skin: '#e8c39a', trim: '#c9f7ff' },
    height: 142,
    width: 50,
    walkSpeed: 3.9,
    jumpVelocity: -14.4,
    startX: 900,
    moves: {
      jab: {
        key: 'jab', name: 'Quick Jab', startup: 3, active: 3, recovery: 7,
        range: 74, damage: 3, meterCost: 0, knockback: 2,
        hitstun: 11, blockstun: 7, hitstop: 3, launch: false, knockdown: false,
      },
      heavy: {
        key: 'heavy', name: 'Sweep Kick', startup: 9, active: 5, recovery: 16,
        range: 116, damage: 8, meterCost: 0, knockback: 5,
        hitstun: 16, blockstun: 11, hitstop: 5, launch: false, knockdown: true, // knocks down on counter-hit
      },
      crouchHeavy: {
        key: 'crouchHeavy', name: 'Rising Knee', startup: 8, active: 4, recovery: 20,
        range: 86, damage: 11, meterCost: 0, knockback: 4,
        hitstun: 20, blockstun: 13, hitstop: 6, launch: true, knockdown: false,
      },
      special: {
        key: 'special', name: 'Gale Shard', startup: 9, active: 1, recovery: 18,
        range: 0, damage: 7, meterCost: 50, knockback: 5,
        hitstun: 15, blockstun: 11, hitstop: 4, launch: false, knockdown: false,
        projectile: { speed: 8.5, radius: 14, color: '#37d6e8', glow: '#b8f6ff' },
      },
    },
  },
};

// Meter gained when landing / taking a hit, and when a hit is blocked.
export const METER_GAIN = { onHitDealt: 7, onHitTaken: 4, onBlockDealt: 3, onBlockTaken: 2 };

// Deterministic pseudo-random helper (seeded) so screenshots are stable.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

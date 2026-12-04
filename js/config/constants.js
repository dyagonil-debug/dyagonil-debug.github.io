// ============================================================================
// GRID DIMENSIONS, CELL STATES & FLOOR STRUCTURE CONSTANTS (js/config/constants.js)
// ============================================================================
const ROWS = 6;
const BASE_COLS = 7;
const CYLINDER_COLS = 12;
const MAX_COLS = 12;
let COLS = BASE_COLS;
const VOID_CELL = -1;
const EMPTY = 0;
const PLAYER = 1;
const AI = 2;
const STONE = 3;
const WILD = 4;

// 15-Floor / 5-Act Ascension Structure (2 Standard Sentinels -> 1 Boss per Act across 5 Acts)
const TOTAL_FLOORS = 15;
const TOTAL_ACTS = 5;
const MAX_SHOP_TIER = 5;

function setActiveBoardCols(newCols = BASE_COLS) {
  COLS = (newCols === CYLINDER_COLS) ? CYLINDER_COLS : BASE_COLS;
  if (typeof window !== 'undefined') {
    window.COLS = COLS;
    if (window.C4 && window.C4.config) {
      window.C4.config.COLS = COLS;
    }
  }
  if (typeof aiEngine !== 'undefined' && aiEngine && typeof aiEngine.rebuildColOrder === 'function') {
    aiEngine.rebuildColOrder(COLS);
  }
  return COLS;
}

function createGrid(rows = ROWS, cols = COLS, fillValue = EMPTY) {
  return Array.from({ length: rows }, () => Array(cols).fill(fillValue));
}

// Ascension 1-10, Floor 16+ Endless Abyss & Loop-Safety Guardrail Constants (v67)
const MAX_ASCENSION_LEVEL = 10;
const MAX_CONSECUTIVE_BONUS_TURNS = 2;
const MAX_CASCADE_DEPTH = 8;
const MAX_ENDLESS_ROULETTE_SPINS = 3;

const NO_ECHO_CARD_IDS = new Set([
  'chronos_rewind',
  'ouroboros_fang',
  'echo_drop',
  'twin_eclipse',
  'croupier_jackpot',
  'philosopher_stone',
  'void_singularity',
  'ophanim_wheel',
  'ragnarok_anvil',
  'dead_weight'
]);

function isCardEchoEligible(cardId) {
  return !!cardId && !NO_ECHO_CARD_IDS.has(cardId);
}

function isEndlessActive(allowEndless = null) {
  if (allowEndless !== null) return !!allowEndless;
  return typeof state !== 'undefined' && !!state && !!state.isEndless;
}

function isEndlessFloorIndex(floorIdx) {
  return Number.isInteger(floorIdx) && floorIdx >= TOTAL_FLOORS;
}

function getEndlessCycleInfo(floorIdx) {
  if (!isEndlessFloorIndex(floorIdx)) return null;
  const offset = floorIdx - TOTAL_FLOORS;
  const cycle = Math.floor(offset / 3) + 1; // Cycle 1 = F16-18, Cycle 2 = F19-21...
  const slot = offset % 3;                  // 0 = Echo Vanguard, 1 = Deep Fork / Cylinder Elite, 2 = Apex Boss
  return { cycle, slot, isCylinderElite: slot === 1 && cycle % 2 === 0 };
}

function isValidFloorIndex(floorIdx, allowEndless = null) {
  if (!Number.isInteger(floorIdx) || floorIdx < 0) return false;
  return isEndlessActive(allowEndless) ? true : floorIdx < TOTAL_FLOORS;
}

function isBossFloorIndex(floorIdx, allowEndless = null) {
  // floorIdx is 0-indexed: F3(2), F6(5), F9(8), F12(11), F15(14), and Endless F18(17), F21(20)...
  return isValidFloorIndex(floorIdx, allowEndless) && (floorIdx + 1) % 3 === 0;
}

function isPreBossFloorIndex(floorIdx, allowEndless = null) {
  // F2(1), F5(4), F8(7), F11(10), F14(13), and Endless F17(16), F20(19)...
  return isValidFloorIndex(floorIdx, allowEndless) && (floorIdx + 1) % 3 === 2;
}

// VOIDSHOT — Pure Configuration Data & Constants

// -----------------------------------------------------------------------------
// Persistence, Settings & Backend Constants
// -----------------------------------------------------------------------------
export const RTDB_BASE_URL = 'https://voidshot-9e8f8-default-rtdb.asia-southeast1.firebasedatabase.app'.replace(/\/+$/, '');
export const SETTINGS_STORAGE_KEY = 'voidshot_user_settings';
export const CHECKPOINT_STORAGE_KEY = 'voidshot_unlocked_checkpoints';
export const STATS_STORAGE_KEY = 'voidshot_player_stats';
export const UPGRADES_STORAGE_KEY = 'voidshot_player_upgrades';
export const HEALTH_STATE_STORAGE_KEY = 'voidshot_health_state';
export const SKINS_STORAGE_KEY = 'voidshot_player_skins';
export const ACCOUNT_SESSION_KEY = 'voidshot_account_session';

export const LEGACY_RETICLE_HUES = { cyan: 199, blue: 217, emerald: 158, amber: 43, white: 210 };
export const GRAPHICS_PRESETS = {
  low: { dprMax: 1.0, stars: 240, streaks: 24, rim: false, particleScale: 0.45, exposure: 1.08 },
  normal: { dprMax: 1.75, stars: 520, streaks: 56, rim: true, particleScale: 0.85, exposure: 1.15 },
  high: { dprMax: 2.0, stars: 650, streaks: 72, rim: true, particleScale: 1.0, exposure: 1.18 }
};

export const defaultUserSettings = () => ({
  aimSensitivity: 100,
  graphics: 'normal',
  joystickSize: 100,
  joystickOpacity: 86,
  reticleStyle: 'classic',
  reticleHue: 199,
  perfStats: false,
  invertJoyY: false,
  masterVol: 100,
  laserVol: 100,
  impactVol: 100,
  uiVol: 100,
  musicVol: 100
});

// -----------------------------------------------------------------------------
// Playfield, Camera, Starfield & Control Constants
// -----------------------------------------------------------------------------
export const PLAY_AREA_SCALE = Math.sqrt(1.5);
export const BOSS_PLAY_AREA_EXPANSION = 1.5;
export const BASE_PLAYER_HP = 4;

export const CAMERA_FOV = 62;
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 400;
export const CAMERA_POSITION = [0, 2.35, 8.8];

export const STAR_COUNT = 650;
export const STAR_DEPTH = 260;
export const STREAK_COUNT = 72;

export const DEADZONE = 0.08;
export const AIM_DEADZONE = 0.06;
export const TOUCH_AIM_REACH = 1.55;

export const DUAL_LASER_HALF_OFFSET = 0.98;
export const OVERDRIVE_OUTER_OFFSET = 1.54;

export const NOSE_GUN_MUZZLE_STD_COORDS = [0, 0, -0.50];
export const NOSE_GUN_MUZZLE_SNIPER_COORDS = [0, 0, -1.07];
export const WING_GUN_MUZZLE_STD_COORDS = [0, 0, -0.84];
export const WING_GUN_MUZZLE_SNIPER_COORDS = [0, 0, -1.07];
export const ENEMY_MUZZLE_OFFSET_COORDS = [0, -0.1, 2.02];

// -----------------------------------------------------------------------------
// Object Pool Sizing & Entity Caps
// -----------------------------------------------------------------------------
export const PLAYER_LASER_POOL = 144;
export const SCATTER_POOL_SIZE = 64;
export const ENEMY_LASER_POOL = 144;
export const METEOR_POOL_SIZE = 48;
export const MAX_ACTIVE_ENEMIES = 5;
export const MAX_ACTIVE_ENEMY2 = 3;
export const RED_SHIP_POOL = 16;
export const MINION_POOL_SIZE = 24;
export const SPARK_POOL_SIZE = 150;
export const CRIT_SPARK_POOL_SIZE = 64;
export const DEBRIS_POOL_SIZE = 20;
export const SMOKE_POOL_SIZE = 36;

// -----------------------------------------------------------------------------
// Weapon, Heat, Scoring & Wave / Boss / Meteor Schedules
// -----------------------------------------------------------------------------
export const HEAT_BUILD_SECONDS = 5.0;
export const HEAT_COOL_DELAY_SECONDS = 0.5;
export const BASE_HEAT_COOL_SECONDS = 2.5;
export const BASE_OVERHEAT_LOCKOUT_SECONDS = 4.0;
export const BASE_PLAYER_LASER_SPEED = 130;
export const BASE_FIRE_COOLDOWN = 0.145;

export const BASE_METEOR_POINTS = 10;
export const BASE_ENEMY_POINTS = 25;
export const BASE_BOSS_POINTS = 250;

export const WAVE_CYCLE_LENGTH = 10;
export const STORM_WAVE_MODULO = 4;
export const BOSS_WAVE_MODULO = 9;
export const STORM_BASE_DURATION = 18;
export const STORM_TIER_DURATION_STEP = 2;
export const STORM_MAX_BONUS_DURATION = 8;

export const REG_ENEMY_BASE_HP = 4;
export const ENEMY1_SCALE = 1.3;
export const ENEMY1_BASE_HP = 4;
export const ENEMY1_LASER_BASE_DMG = 2.0;
export const ENEMY1_LASER_HALF_SPACING = 2.2;
export const ENEMY1_MUZZLE_OFFSETS = [[-1.68, -0.14, 1.35], [1.68, -0.14, 1.35]];

export const ENEMY2_BASE_HP = 6;
export const ENEMY2_MINIONS_PER_CYCLE = 4;
export const ENEMY2_DEPLOY_COOLDOWN = 4.2;
export const ENEMY2_MINION_BASE_DMG = 3.0;
export const ENEMY2_MINION_SPEED = 36;

export const BOSS_MAX_HP = 100;
export const BOSS2_MAX_HP = 200;
export const BOSS3_MAX_HP = 500;
export const BOSS4_MAX_HP = 1000;
export const BOSS_SCALE = 1.5;
export const BOSS2_SCALE = 1.3;
export const BOSS3_SCALE = 1.625;
export const BOSS4_SCALE = 1.95;
export const BOSS_ROTATION = [1, 2, 3, 4];
export const BOSS1_BEAM_WIDTH_FRAC = 0.25;
export const BOSS1_BEAM_HALF_HEIGHT = 1.35;
export const BOSS1_BEAM_DAMAGE = 0.2;
export const BOSS1_BEAM_TICK_INTERVAL = 0.1;
export const BOSS1_BEAM_SWEEP_SPEED_MULT = 2.5;
export const BOSS1_BEAM_BURST_COUNT = 3;
export const BOSS1_BEAM_CHARGE_SEC = 0.55;
export const BOSS1_BEAM_FIRE_SEC = 2.2 / BOSS1_BEAM_SWEEP_SPEED_MULT;
export const BOSS1_BEAM_COOLDOWN_SEC = 0.28;
export const BOSS2_MIN_CHARGE_SPEED = 82 * 1.3;
export const BOSS2_MAX_CHARGE_SPEED = 132 * 1.3;
export const BOSS2_ANGLE_DEPTHS = [-42, -60, -78, -96];
export const BOSS1_CANNON_OFFSET_COORDS = [[-3.1, -0.12, 2.8], [3.1, -0.12, 2.8]];
export const BOSS2_ENGINE_PORT_COORDS = [
  [0, 0.06, -4.52],
  [-0.78, 0.02, -2.98],
  [0.78, 0.02, -2.98]
];
export const BOSS3_NOSE_MUZZLE_COORDS = [0.34, -0.40, 9.92];
export const BOSS3_SIDE_MUZZLE_COORDS = [0, 0, 1.94];
export const BOSS4_SPAWN_INTERVAL = 5.0;
export const BOSS4_SUMMONED_ENEMY_BASE_HP = 6;
export const BOSS4_CRATE_SPAWNS_PER_SIDE = 2;
export const BOSS4_CRATE_L_OFFSET = [-3.9, -0.48, 0.25];
export const BOSS4_CRATE_R_OFFSET = [3.9, -0.48, 0.25];

export const getScoreMultiplier = (w) => {
  const tier = Math.max(0, Math.floor(Math.max(1, w) / 5));
  return tier === 0 ? 1 : tier * 1.5;
};

export const MAX_WAVE_ENEMIES = 15;
export const getWaveEnemyCount = (waveNum) => {
  if (waveNum <= 4) return Math.max(1, waveNum);
  let count = 4, step = 0;
  for (let w = 5; w <= waveNum; w++) {
    count += step % 2 === 0 ? 1 : 2;
    step++;
  }
  return Math.min(MAX_WAVE_ENEMIES, count);
};

// -----------------------------------------------------------------------------
// 4-Slot Ship & Shield Skin Palette (16 Colors) + Ship Model Skins
// -----------------------------------------------------------------------------
export const SKIN_COST = 1000;
export const BOSS_SKIN_COST = 2000;
export const SKIN_SLOTS = ['primary', 'secondary', 'accent', 'shield'];
export const SKIN_DEFAULT_IDS = { primary: 'grayWhite', secondary: 'black', accent: 'blue', shield: 'cyan' };
export const DEFAULT_SHIP_MODEL_ID = 'standard';
export const SHIP_MODEL_SKINS = [
  { id: 'standard', name: 'STARTER', fullName: 'Voidshot Interceptor', cost: 0, requiredBoss: null, desc: 'Standard agile starfighter' },
  { id: 'boss1', name: 'BOSS #1', fullName: 'Crimson Ring Frame', cost: BOSS_SKIN_COST, requiredBoss: 1, desc: 'Compact ringed cruiser inspired by Boss #1' },
  { id: 'boss2', name: 'BOSS #2', fullName: 'Anhedral Razor Frame', cost: BOSS_SKIN_COST, requiredBoss: 2, desc: 'Ultra-slim swept frame inspired by Boss #2' },
  { id: 'boss3', name: 'BOSS #3', fullName: 'Dreadnought Frame', cost: BOSS_SKIN_COST, requiredBoss: 3, desc: 'Twin-pod gunship inspired by Boss #3' },
  { id: 'boss4', name: 'BOSS #4', fullName: 'Heavy Carrier Frame', cost: BOSS_SKIN_COST, requiredBoss: 4, desc: 'Compact carrier frame inspired by Boss #4' }
];
export const SHIP_MODEL_BY_ID = Object.fromEntries(SHIP_MODEL_SKINS.map((m) => [m.id, m]));
export const BOSS_DEFEAT_KEYS = ['boss1', 'boss2', 'boss3', 'boss4'];
export const defaultDefeatedBosses = () => ({ boss1: false, boss2: false, boss3: false, boss4: false });

export const SKIN_PALETTE = [
  { id: 'grayWhite', name: 'Frost White', hex: 0xe4e9f0, css: '#e4e9f0' },
  { id: 'silver', name: 'Titanium', hex: 0x94a3b8, css: '#94a3b8' },
  { id: 'slate', name: 'Gunmetal', hex: 0x475569, css: '#475569' },
  { id: 'black', name: 'Void Black', hex: 0x0b0e14, css: '#0b0e14' },
  { id: 'blue', name: 'Ion Blue', hex: 0x3b82f6, css: '#3b82f6' },
  { id: 'cyan', name: 'Hyper Cyan', hex: 0x22d3ee, css: '#22d3ee' },
  { id: 'teal', name: 'Plasma Teal', hex: 0x14b8a6, css: '#14b8a6' },
  { id: 'emerald', name: 'Emerald', hex: 0x10b981, css: '#10b981' },
  { id: 'lime', name: 'Acid Lime', hex: 0x84cc16, css: '#84cc16' },
  { id: 'gold', name: 'Solar Gold', hex: 0xf59e0b, css: '#f59e0b' },
  { id: 'orange', name: 'Blaze Orange', hex: 0xf97316, css: '#f97316' },
  { id: 'crimson', name: 'Crimson', hex: 0xef4444, css: '#ef4444' },
  { id: 'rose', name: 'Neon Rose', hex: 0xf43f5e, css: '#f43f5e' },
  { id: 'magenta', name: 'Ultraviolet', hex: 0xd946ef, css: '#d946ef' },
  { id: 'violet', name: 'Void Violet', hex: 0x8b5cf6, css: '#8b5cf6' },
  { id: 'ivory', name: 'Starlight', hex: 0xfef3c7, css: '#fef3c7' }
];
export const SKIN_BY_ID = Object.fromEntries(SKIN_PALETTE.map((c) => [c.id, c]));

export const SHIP_GRAY_WHITE_HEX = 0xe4e9f0;
export const SHIP_BLACK_HEX = 0x0b0e14;
export const SHIP_BLUE_HEX = 0x3b82f6;
export const SHIP_GRAY_WHITE_CSS = '#e4e9f0';
export const SHIP_BLACK_CSS = '#0b0e14';
export const SHIP_BLUE_CSS = '#3b82f6';

// -----------------------------------------------------------------------------
// Upgrade Scaling Values, Rules & Trees
// -----------------------------------------------------------------------------
export const DAMAGE_BONUSES = [0, 0.30, 0.60, 1.00];
export const ATTACK_SPEED_BONUSES = [0, 0.15, 0.30, 0.50];
export const CRIT_CHANCE_BONUSES = [0, 0.03, 0.06, 0.10];
export const CRIT_CHANCE_PLUS_BONUSES = [0, 0.07, 0.13, 0.20];
export const CRIT_DAMAGE_BONUSES = [0, 0.30, 0.60, 1.00];
export const CRIT_DAMAGE_II_BONUSES = [0, 0.30, 0.65, 1.00];
export const CAPACITOR_SIPHON_BONUSES = [0, 0.08, 0.14, 0.20];
export const LOCKON_CRIT_BONUSES = [0, 0.10, 0.15, 0.20];
export const LOCKON_HOLD_SECONDS = [0, 3.0, 2.0, 1.0];
export const AUTOLOCK_NDC_RADIUS = 0.21;
export const AUTOLOCK_WORLD_RADIUS = 4.8;
export const HEAT_CAPACITY_BONUSES = [0, 0.25, 0.50, 0.75];
export const HYPER_COOLANT_RATE_BONUSES = [0, 0.30, 0.65, 1.00];
export const HYPER_COOLANT_LOCKOUT_SECONDS = [4.0, 3.3, 2.7, 2.0];
export const LASER_SPEED_BONUSES = [0, 0.15, 0.30, 0.50];
export const SCATTER_COUNTS = [0, 1, 2];
export const SCATTER_DAMAGE_MULTS = [0, 0.25, 0.50];
export const HARDENED_HULL_BONUSES = [0, 0.25, 0.50, 1.00];
export const HULL_REGEN_RATES = [0, 0.03, 0.06, 0.10];
export const SHIELD_MAX_VALUES = [0, 1.0, 1.5, 2.0];
export const SHIELD_RECHARGE_DELAY = 1.0;
export const SHIELD_RECHARGE_RATE = 0.50;
export const SHIELD_RECHARGE_RATES = [0, 0.15, 0.30, 0.50];
export const KINETIC_DAMPENER_REDUCTIONS = [0, 0.08, 0.16, 0.25];

export const MIN_TREE_ZOOM = 0.42;
export const MAX_TREE_ZOOM = 1.45;

export const UPGRADE_TABS = ['damage', 'points', 'health', 'utilities'];

export const UPGRADE_RULES = [
  ['damageBoost', null, 3], ['attackSpeed', 'damageBoost', 3], ['critChance', 'damageBoost', 3],
  ['critChancePlus', 'critChance', 3], ['critDamage', 'critChance', 3],
  ['lockOnPrecision', 'critChancePlus', 3], ['capacitorSiphon', 'critDamage', 3],
  ['autoLock', 'lockOnPrecision', 1], ['critDamageII', 'capacitorSiphon', 3],
  ['snipershot', ['autoLock', 'critDamageII'], 1],
  ['laserSpeed', 'attackSpeed', 3], ['heatCapacity', 'laserSpeed', 3], ['scatter', 'laserSpeed', 2],
  ['hyperCoolant', 'heatCapacity', 3], ['dualLaser', 'scatter', 1],
  ['overdrive', ['dualLaser', 'hyperCoolant'], 1],
  ['hardenedHull', null, 3], ['hullRegen', 'hardenedHull', 3], ['shield', 'hardenedHull', 3],
  ['shieldRecharge', 'shield', 3], ['kineticDampeners', 'shield', 3]
];
export const UPGRADE_MAX_MAP = Object.fromEntries(UPGRADE_RULES.map(([k, , max]) => [k, max]));

export const formatTierBonus = (bonuses, tier, label, maxPct, extra = '') => {
  const pct = Math.round((bonuses[tier] || 0) * 100);
  if (tier >= bonuses.length - 1) return `${label} +${pct}% active${extra}`;
  return `${label} +${pct}% → +${Math.round((bonuses[tier + 1] || 0) * 100)}% (Max +${maxPct}%${extra})`;
};

export const svgIcon = (body, sw = 2, join = true) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round"${join ? ' stroke-linejoin="round"' : ''} aria-hidden="true">${body}</svg>`;

export const DAMAGE_UPGRADE_TREE = [
  {
    id: 'damageBoost', row: 1, gridCol: 4, name: 'Kinetic Output', maxTier: 3, costs: [90, 180, 360], requires: null,
    iconSvg: svgIcon('<line x1="6" y1="20" x2="6" y2="6"/><line x1="12" y1="20" x2="12" y2="3"/><line x1="18" y1="20" x2="18" y2="6"/><circle cx="6" cy="5.2" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="2.6" r="1.2" fill="currentColor" stroke="none"/><circle cx="18" cy="5.2" r="1.2" fill="currentColor" stroke="none"/>', 2.1, false),
    describe: (tier) => formatTierBonus(DAMAGE_BONUSES, tier, 'Laser damage', 100)
  },
  {
    id: 'critChance', row: 2, gridCol: 2, name: 'Crit Chance', maxTier: 3, costs: [120, 240, 480], requires: 'damageBoost',
    iconSvg: svgIcon('<polygon points="12 2 14.9 9.1 22 12 14.9 14.9 12 22 9.1 14.9 2 12 9.1 9.1"/>'),
    describe: (tier) => formatTierBonus(CRIT_CHANCE_BONUSES, tier, 'Crit chance', 10)
  },
  {
    id: 'attackSpeed', row: 2, gridCol: 6, name: 'Overclock', maxTier: 3, costs: [110, 220, 430], requires: 'damageBoost',
    iconSvg: svgIcon('<polyline points="5 17 11 12 5 7"/><polyline points="13 17 19 12 13 7"/>', 2.2),
    describe: (tier) => formatTierBonus(ATTACK_SPEED_BONUSES, tier, 'Fire rate', 50)
  },
  {
    id: 'critChancePlus', row: 3, gridCol: 1, name: 'Crit Chance II', maxTier: 3, costs: [320, 640, 1280], requires: 'critChance',
    iconSvg: svgIcon('<polygon points="12 2 14.9 9.1 22 12 14.9 14.9 12 22 9.1 14.9 2 12 9.1 9.1"/><line x1="12" y1="7" x2="12" y2="17"/><line x1="7" y1="12" x2="17" y2="12"/>'),
    describe: (tier) => formatTierBonus(CRIT_CHANCE_PLUS_BONUSES, tier, 'Extra crit chance', 20, tier >= 3 ? ' (30% base crit)' : '')
  },
  {
    id: 'critDamage', row: 3, gridCol: 3, name: 'Crit Damage', maxTier: 3, costs: [260, 520, 1040], requires: 'critChance',
    iconSvg: svgIcon('<polygon points="12 3 4 14 11 14 10 21 18 10 11 10 12 3"/><line x1="19" y1="3.5" x2="19" y2="8.5"/><line x1="16.5" y1="6" x2="21.5" y2="6"/>', 2.0),
    describe: (tier) => formatTierBonus(CRIT_DAMAGE_BONUSES, tier, 'Crit damage', 100, tier >= 3 ? ' (3x crit)' : '')
  },
  {
    id: 'laserSpeed', row: 3, gridCol: 6, name: 'Laser Speed', maxTier: 3, costs: [150, 300, 600], requires: 'attackSpeed',
    iconSvg: svgIcon('<line x1="4" y1="12" x2="20" y2="12"/><polyline points="14 6 20 12 14 18"/><line x1="4" y1="7" x2="10" y2="7"/><line x1="4" y1="17" x2="10" y2="17"/>', 2.1),
    describe: (tier) => formatTierBonus(LASER_SPEED_BONUSES, tier, 'Laser speed', 50)
  },
  {
    id: 'lockOnPrecision', row: 4, gridCol: 1, name: 'Lock-On Precision', maxTier: 3, costs: [420, 840, 1680], requires: 'critChancePlus',
    iconSvg: svgIcon('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/>'),
    describe: (tier) => [
      'Aim lock 3.0s for +10% crit (Max +20% at 1.0s)',
      '3.0s lock: +10% crit → 2.0s lock: +15% crit',
      '2.0s lock: +15% crit → 1.0s lock: +20% crit',
      '1.0s target lock: +20% crit chance active'
    ][tier]
  },
  {
    id: 'capacitorSiphon', row: 4, gridCol: 3, name: 'Capacitor Siphon', maxTier: 3, costs: [460, 920, 1840], requires: 'critDamage',
    iconSvg: svgIcon('<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/><circle cx="19" cy="5" r="2"/>'),
    describe: (tier) => formatTierBonus(CAPACITOR_SIPHON_BONUSES, tier, 'Crit heat refund', 20)
  },
  {
    id: 'heatCapacity', row: 4, gridCol: 6, name: 'Thermal Buffer', maxTier: 3, costs: [280, 560, 1120], requires: 'laserSpeed',
    iconSvg: svgIcon('<path d="M12 2c2.8 3.2 5 6.1 5 9.5a5 5 0 1 1-10 0c0-2.1.9-4.1 2.4-6 .4 1.6 1.2 2.4 2.1 2.7-.2-2 .2-4.1.5-6.2Z"/>'),
    describe: (tier) => formatTierBonus(HEAT_CAPACITY_BONUSES, tier, 'Time till overheat', 75)
  },
  {
    id: 'scatter', row: 4, gridCol: 8, name: 'Scatter', maxTier: 2, costs: [450, 900], requires: 'laserSpeed',
    iconSvg: svgIcon('<circle cx="12" cy="12" r="2.5"/><line x1="12" y1="3" x2="12" y2="7"/><line x1="19" y1="7" x2="15.8" y2="9.4"/><line x1="19" y1="17" x2="15.8" y2="14.6"/><line x1="5" y1="7" x2="8.2" y2="9.4"/><line x1="5" y1="17" x2="8.2" y2="14.6"/>'),
    describe: (tier) => [
      'On impact: fires 1 targeted scatter bolt for 25% bullet dmg (Max 2 opposite × 50%)',
      'On impact: 1 targeted bolt (25% dmg) → 2 opposite bolts (50% dmg each)',
      'On impact: 2 opposite targeted scatter bolts dealing 50% bullet dmg each active'
    ][tier]
  },
  {
    id: 'autoLock', row: 5, gridCol: 1, name: 'AutoLock', maxTier: 1, costs: [4500], requires: 'lockOnPrecision',
    iconSvg: svgIcon('<rect x="6" y="6" width="12" height="12" transform="rotate(45 12 12)"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>', 2.0),
    describe: (tier) => tier >= 1
      ? 'Max-distance proximity AutoLock active with 45° diamond reticle lock'
      : 'Locks onto nearby targets near your aim & reticle (max distance) with 45° diamond lock'
  },
  {
    id: 'critDamageII', row: 5, gridCol: 3, name: 'Crit Damage II', maxTier: 3, costs: [780, 1560, 3120], requires: 'capacitorSiphon',
    iconSvg: svgIcon('<polygon points="9 2 3 12 8.5 12 7 21 15 10 9.5 10 9 2"/><polygon points="16.5 4 12.5 11.5 16.5 11.5 15.5 18 21.5 9.5 17 9.5 16.5 4"/>', 1.9),
    describe: (tier) => formatTierBonus(CRIT_DAMAGE_II_BONUSES, tier, 'Extra crit damage', 100, tier >= 3 ? ' (4x max crit)' : '')
  },
  {
    id: 'hyperCoolant', row: 5, gridCol: 6, name: 'Hyper Coolant', maxTier: 3, costs: [650, 1300, 2600], requires: 'heatCapacity',
    iconSvg: svgIcon('<path d="M12 2v20M4.9 6l14.2 12M19.1 6L4.9 18M9 4l3 3 3-3M9 20l3-3 3 3"/>', 1.9),
    describe: (tier) => [
      'Cooling +30% faster & overheat lockout 3.3s (Max 2× cooling, 2.0s lockout)',
      'Cooling +30% (3.3s lock) → +65% faster (2.7s lock)',
      'Cooling +65% (2.7s lock) → 2× faster (2.0s lock)',
      '2× cooling speed (1.25s) & 2.0s overheat lockout active'
    ][tier]
  },
  {
    id: 'dualLaser', row: 5, gridCol: 8, name: 'Dual Laser', maxTier: 1, costs: [5000], requires: 'scatter',
    iconSvg: svgIcon('<line x1="8" y1="20" x2="8" y2="4"/><line x1="16" y1="20" x2="16" y2="4"/><polyline points="5 8 8 4 11 8"/><polyline points="13 8 16 4 19 8"/>', 2.1),
    describe: (tier) => tier >= 1
      ? 'Wing-mounted parallel lasers active: +25% fire rate, larger hitboxes, -25% dmg/bolt, +25% heat rate'
      : 'Mounts 2 parallel wing lasers (+25% fire rate, larger hitboxes); -25% dmg/bolt & +25% heat buildup'
  },
  {
    id: 'snipershot', row: 6, gridCol: 2, name: 'SNIPERSHOT', maxTier: 1, costs: [7000], requires: ['autoLock', 'critDamageII'],
    iconSvg: svgIcon('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/><line x1="12" y1="1.5" x2="12" y2="6.5"/><line x1="12" y1="17.5" x2="12" y2="22.5"/><line x1="1.5" y1="12" x2="6.5" y2="12"/><line x1="17.5" y1="12" x2="22.5" y2="12"/>', 2.0),
    describe: (tier) => tier >= 1
      ? 'SNIPERSHOT active: +50% bullet damage, halved fire rate (0.5x), +30% crit chance'
      : '+50% bullet damage & +30% crit chance; halves attack speed (0.5x fire rate)'
  },
  {
    id: 'overdrive', row: 6, gridCol: 7, name: 'OVERDRIVE', maxTier: 1, costs: [8500], requires: ['dualLaser', 'hyperCoolant'],
    iconSvg: svgIcon('<line x1="5" y1="20" x2="5" y2="5"/><line x1="9.5" y1="20" x2="9.5" y2="5"/><line x1="14.5" y1="20" x2="14.5" y2="5"/><line x1="19" y1="20" x2="19" y2="5"/><polyline points="3 8 5 5 7 8"/><polyline points="17 8 19 5 21 8"/>', 1.9),
    describe: (tier) => tier >= 1
      ? '2 twin-barrel cannons per wing active (4 parallel beams): +30% fire rate, -20% dmg/bolt, +50% heat rate'
      : 'Mounts 2 guns per side (4 parallel beams, +30% fire rate); -20% dmg/bolt & +50% heat buildup'
  }
];

export const HEALTH_UPGRADE_TREE = [
  {
    id: 'hardenedHull', row: 1, gridCol: 3, name: 'Hardened Hull', maxTier: 3, costs: [90, 180, 360], requires: null,
    iconSvg: svgIcon('<polygon points="6,4 18,4 21,7 21,17 18,20 6,20 3,17 3,7"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>', 2.0),
    describe: (tier) => formatTierBonus(HARDENED_HULL_BONUSES, tier, 'Max hull health', 100, ` (${BASE_PLAYER_HP * (1 + (HARDENED_HULL_BONUSES[tier] || 0))} HP)`)
  },
  {
    id: 'hullRegen', row: 2, gridCol: 1, name: 'Hull Regen', maxTier: 3, costs: [240, 480, 960], requires: 'hardenedHull',
    iconSvg: svgIcon('<path d="M12 4v16M4 12h16"/><circle cx="12" cy="12" r="9"/>', 2.0),
    describe: (tier) => [
      'Regenerates 0.03 HP/s after 1s unhit (Max 0.1 HP/s)',
      'Regen 0.03 HP/s → 0.06 HP/s after 1s unhit',
      'Regen 0.06 HP/s → 0.1 HP/s after 1s unhit',
      'Hull regeneration +0.1 HP/s after 1s unhit active'
    ][tier]
  },
  {
    id: 'shield', row: 2, gridCol: 5, name: 'Shield', maxTier: 3, costs: [280, 560, 1120], requires: 'hardenedHull',
    iconSvg: svgIcon('<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/>', 2.0),
    describe: (tier) => [
      'Grants 1.0 shield capacity (Max 2.0; no passive regen)',
      '1.0 shield capacity active → 1.5 shield capacity',
      '1.5 shield capacity active → 2.0 shield capacity',
      '2.0 shield barrier capacity active'
    ][tier]
  },
  {
    id: 'shieldRecharge', row: 3, gridCol: 4, name: 'SHIELD RECHARGE', maxTier: 3, costs: [360, 720, 1440], requires: 'shield',
    iconSvg: svgIcon('<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M12.5 8l-2.5 4h3l-1 4 3-4.5h-3L12.5 8z"/>', 1.9),
    describe: (tier) => [
      'Recharges 0.15 shield/s after 1s unhit (Max 0.5/s)',
      '0.15 shield/s recharge → 0.30 shield/s after 1s unhit',
      '0.30 shield/s recharge → 0.50 shield/s after 1s unhit',
      'Shield recharge 0.5 shield HP/s after 1s unhit active'
    ][tier]
  },
  {
    id: 'kineticDampeners', row: 3, gridCol: 6, name: 'KINETIC DAMPENERS', maxTier: 3, costs: [380, 760, 1520], requires: 'shield',
    iconSvg: svgIcon('<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><polyline points="8.5 11.5 12 8.5 15.5 11.5"/><polyline points="9.5 15 12 12.8 14.5 15"/>', 1.9),
    describe: (tier) => [
      'Shield takes 8% less damage (Max 25% less damage)',
      '8% less shield damage → 16% less shield damage',
      '16% less shield damage → 25% less shield damage',
      'Kinetic Dampeners active: 25% less shield damage (0.75x)'
    ][tier]
  }
];

export const POINTS_UPGRADE_TREE = [];
export const UTILITIES_UPGRADE_TREE = [];

export const ALL_TREE_NODES = [...DAMAGE_UPGRADE_TREE, ...HEALTH_UPGRADE_TREE, ...POINTS_UPGRADE_TREE, ...UTILITIES_UPGRADE_TREE];
export const UPGRADE_NODE_MAP = Object.fromEntries(ALL_TREE_NODES.map((n) => [n.id, n]));

// -----------------------------------------------------------------------------
// Hitboxes, Collider Spheres & Broadphase Radii
// -----------------------------------------------------------------------------
// Tight local-space [minX, minY, minZ, maxX, maxY, maxZ] hull bounds (+Z forward)
export const REG_HITBOXES = [
  [-0.24, -0.20,  1.52,  0.24,  0.16,  2.55], // nose cone
  [-0.45, -0.35,  0.55,  0.45,  0.41,  1.56], // forward fuselage & canopy
  [-0.58, -0.32, -1.97,  0.58,  0.32,  0.58], // main core & engine pods
  [-0.76, -0.10, -0.10,  0.76,  0.06,  0.54], // forward canards
  [-1.22, -0.10, -1.95,  1.22,  0.05, -0.04], // inner swept wing & rear stabilizers
  [-2.30, -0.10, -1.42,  2.30,  0.05, -0.65], // outer swept wings & tip rails
  [-0.70,  0.02, -1.69, -0.38,  0.73, -0.87], // left angled tail fin
  [ 0.38,  0.02, -1.69,  0.70,  0.73, -0.87]  // right angled tail fin
];

export const RAMMER_HITBOXES = [
  [-0.50, -0.24,  0.90,  0.50,  0.25,  1.88], // chiseled front wedge & bumper
  [-0.72, -0.34, -0.25,  0.72,  0.52,  0.92], // mid wedge & cockpit visor
  [-0.92, -0.43, -1.76,  0.92,  0.43, -0.22], // rear wedge & rear trim
  [-1.50, -0.31, -1.58,  1.50,  0.31,  0.32], // side thruster pods & exhausts
  [-1.80, -0.16, -1.22,  1.80,  0.04, -0.68], // stubby outer side fins
  [-0.64,  0.16, -1.45, -0.44,  0.72, -0.71], // left rear dorsal fin
  [ 0.44,  0.16, -1.45,  0.64,  0.72, -0.71]  // right rear dorsal fin
];

export const PLAYER_COLLIDER_SPHERES = [
  [ 0.00, 0.12,  0.05, 0.62], // core hull & canopy
  [ 0.00, 0.08, -1.20, 0.42], // forward fuselage
  [ 0.00, 0.03, -1.86, 0.22], // nose tip
  [-1.48, 0.04,  0.72, 0.44], // left delta wing
  [ 1.48, 0.04,  0.72, 0.44]  // right delta wing
];

export const BOSS1_RAY_SPHERES = [
  [0, 0, 0, 5.2],
  [-3.2, 0, 0, 2.2],
  [3.2, 0, 0, 2.2]
];
export const BOSS1_LASER_HALF_EXTENTS = [5.0 * BOSS_SCALE, 2.2 * BOSS_SCALE, 5.4 * BOSS_SCALE];
export const BOSS1_SCATTER_BOX = [-5.0 * BOSS_SCALE, -2.2 * BOSS_SCALE, -5.4 * BOSS_SCALE, 5.0 * BOSS_SCALE, 2.2 * BOSS_SCALE, 5.4 * BOSS_SCALE];

export const BOSS2_HITBOXES = [
  [-0.68, -0.18,  2.15,  0.68,  0.42,  4.48], // ultra-slim needle nose & cockpit wedge
  [-1.28, -0.22, -1.55,  1.28,  0.68,  2.55], // slim central hull, front intakes & dorsal pod
  [-0.86, -0.22, -4.48,  0.86,  0.36, -1.50], // slim rear tail boom stinger & exhaust pods
  [-2.75, -0.58, -1.65,  2.75,  0.22,  1.05], // inner downward-canted swept wings
  [-4.35, -1.22, -2.35,  4.35, -0.18, -0.82], // outer dropped wingtips & downward strakes
  [-1.88,  0.12, -3.28,  1.88,  0.96, -1.78]  // splayed upward V-tail stabilizers
];

export const BOSS3_HITBOXES = [
  [-0.64, -0.38,  2.20,  0.64,  0.50,  6.76], // elongated narrow nose & integrated nose cockpit
  [ 0.06, -0.64,  4.00,  0.60, -0.14,  9.94], // extended bottom-left under-nose cannon
  [-1.16, -0.36, -5.55,  1.16,  1.20,  2.45], // central fuselage, clean dorsal module & rear V-fins
  [-2.62, -0.34, -3.25,  2.62,  0.32,  1.05], // broad mid-aft wing body & brackets
  [-3.24, -0.96, -1.75, -2.38,  0.96,  1.95], // left stacked vertical twin side gun pods
  [ 2.38, -0.96, -1.75,  3.24,  0.96,  1.95]  // right stacked vertical twin side gun pods
];

export const ENEMY1_HITBOXES = [
  [-0.38, -0.26,  1.25,  0.38,  0.22,  2.85], // sleek forward nose
  [-0.58, -0.34, -0.45,  0.58,  0.50,  1.45], // central fuselage & canopy
  [-0.78, -0.32, -2.35,  0.78,  0.34, -0.35], // aft body & twin rear nacelles
  [-2.62, -0.18, -1.78,  2.62,  0.16, -0.15], // swept wings & tip rails
  [-1.92, -0.46, -0.62, -1.42,  0.04,  1.48], // left under-wing cannon
  [ 1.42, -0.46, -0.62,  1.92,  0.04,  1.48], // right under-wing cannon
  [-0.86,  0.12, -2.25, -0.36,  0.86, -1.05], // left tail fin
  [ 0.36,  0.12, -2.25,  0.86,  0.86, -1.05]  // right tail fin
];

export const ENEMY2_HITBOXES = [
  [-1.08, -0.96,  2.15,  1.08,  0.96,  3.75], // armored front crate nose bay
  [-0.98, -0.92, -2.45,  0.98,  1.24,  2.25], // ribbed cylindrical hull & dorsal bridge
  [-1.95, -0.46,  0.40,  1.95,  0.16,  1.78], // mid-body stub wings
  [-1.72, -0.94, -3.95,  1.72,  1.12, -1.55]  // quad rear thruster pods & aft block
];

export const BOSS4_HITBOXES = [
  [-1.55, -0.78,  2.55,  1.55,  0.95,  6.25], // blunt de-weaponized armored nose prow
  [-2.25, -0.92, -3.55,  2.25,  1.92,  2.85], // massive central armored hull & dorsal bridge
  [-6.15, -0.42, -2.85,  6.15,  0.62,  1.65], // broad swept wings
  [-4.75, -1.28, -1.45, -3.05,  0.18,  1.85], // left wing drop crates
  [ 3.05, -1.28, -1.45,  4.75,  0.18,  1.85], // right wing drop crates
  [-2.10, -0.68, -6.35,  2.10,  1.15, -3.20]  // twin rear engine nacelles & tail fins
];

export const ENEMY_BROAD_RADIUS = 3.0;
export const ENEMY1_BROAD_RADIUS = 4.2;
export const ENEMY2_BROAD_RADIUS = 5.4;
export const MINION_HITBOX_RADIUS = 0.85;
export const BOSS2_BROAD_RADIUS = 8.4;
export const BOSS3_BROAD_RADIUS = 16.8;
export const BOSS4_BROAD_RADIUS = 18.5;

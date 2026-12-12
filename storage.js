// VOIDSHOT — Persistence, Accounts, Settings, Progress & Debug Hax State

import {
  RTDB_BASE_URL, SETTINGS_STORAGE_KEY, CHECKPOINT_STORAGE_KEY, STATS_STORAGE_KEY,
  UPGRADES_STORAGE_KEY, HEALTH_STATE_STORAGE_KEY, SKINS_STORAGE_KEY, ACCOUNT_SESSION_KEY,
  LEGACY_RETICLE_HUES, GRAPHICS_PRESETS, defaultUserSettings,
  BASE_PLAYER_HP, SKIN_SLOTS, SKIN_DEFAULT_IDS, SKIN_BY_ID,
  DEFAULT_SHIP_MODEL_ID, SHIP_MODEL_BY_ID, BOSS_DEFEAT_KEYS, defaultDefeatedBosses,
  UPGRADE_RULES, UPGRADE_MAX_MAP, HARDENED_HULL_BONUSES, HULL_REGEN_RATES, SHIELD_MAX_VALUES
} from './config.js';

// -----------------------------------------------------------------------------
// Storage & Runtime Binding Helpers
// -----------------------------------------------------------------------------
export const readJSON = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export const writeJSON = (key, val) => {
  try { window.localStorage.setItem(key, JSON.stringify(val)); } catch {}
};

export const removeStorage = (key) => {
  try { window.localStorage.removeItem(key); } catch {}
};

const _runtime = {
  getState: () => null,
  onProgressApplied: null,
  onResetPreRunVisuals: null,
  onProgressUpdatedUI: null
};

export function bindStorageRuntime(hooks) {
  if (!hooks || typeof hooks !== 'object') return;
  if (typeof hooks.getState === 'function') _runtime.getState = hooks.getState;
  if (typeof hooks.onProgressApplied === 'function') _runtime.onProgressApplied = hooks.onProgressApplied;
  if (typeof hooks.onResetPreRunVisuals === 'function') _runtime.onResetPreRunVisuals = hooks.onResetPreRunVisuals;
  if (typeof hooks.onProgressUpdatedUI === 'function') _runtime.onProgressUpdatedUI = hooks.onProgressUpdatedUI;
}

// -----------------------------------------------------------------------------
// User Settings State & Persistence
// -----------------------------------------------------------------------------
export const sanitizeUserSettings = (raw) => {
  const s = defaultUserSettings();
  if (!raw || typeof raw !== 'object') return s;
  const num = (v, min, max, step, fb) => {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return fb;
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.max(min, Math.min(max, Math.round(n / step) * step));
  };
  s.aimSensitivity = num(raw.aimSensitivity, 30, 220, 5, 100);
  s.graphics = raw.graphics === 'low' || raw.graphics === 'high' ? raw.graphics : 'normal';
  s.joystickSize = num(raw.joystickSize, 70, 150, 5, 100);
  s.joystickOpacity = num(raw.joystickOpacity, 20, 100, 2, 86);
  s.reticleStyle = raw.reticleStyle === 'cross' || raw.reticleStyle === 'brackets' || raw.reticleStyle === 'dot' ? raw.reticleStyle : 'classic';
  s.reticleHue = num(raw.reticleHue, 0, 360, 1, LEGACY_RETICLE_HUES[raw.reticleColor] ?? 199);
  s.perfStats = Boolean(raw.perfStats);
  s.invertJoyY = Boolean(raw.invertJoyY);
  s.masterVol = num(raw.masterVol, 0, 100, 5, 100);
  s.laserVol = num(raw.laserVol, 0, 100, 5, 100);
  s.impactVol = num(raw.impactVol, 0, 100, 5, 100);
  s.uiVol = num(raw.uiVol, 0, 100, 5, 100);
  s.musicVol = num(raw.musicVol, 0, 100, 5, 100);
  return s;
};

export const userSettings = (() => {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    return sanitizeUserSettings(raw ? JSON.parse(raw) : null);
  } catch (err) {
    console.warn('VOIDSHOT: Failed to load saved user settings, using defaults.', err);
    return defaultUserSettings();
  }
})();

export const getActiveReticleTheme = () => {
  const hue = Math.max(0, Math.min(360, Math.round(Number(userSettings.reticleHue) || 0)));
  return { stroke: `hsl(${hue}, 92%, 62%)`, dot: `hsl(${hue}, 95%, 88%)` };
};

export const getActiveGraphicsCfg = () => GRAPHICS_PRESETS[userSettings.graphics] || GRAPHICS_PRESETS.normal;

export const saveUserSettings = () => writeJSON(SETTINGS_STORAGE_KEY, userSettings);

// -----------------------------------------------------------------------------
// Debug Hax State
// -----------------------------------------------------------------------------
export const debugHax = { anyLevel: false, immortality: false, noOverheat: false, oneHitKill: false, infPoints: false };

// -----------------------------------------------------------------------------
// Progress Sanitizers, Account Helpers & Mutable Progress Containers
// -----------------------------------------------------------------------------
export const isValidCheckpoint = (n) => Number.isInteger(n) && n >= 10 && n % 10 === 0;
export const sanitizeCheckpoints = (raw) => {
  const arr = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.values(raw) : []);
  return [...new Set(arr.map(Number).filter(isValidCheckpoint))].sort((a, b) => a - b);
};

export const defaultStats = () => ({ totalPoints: 0, mostPoints: 0, mostWaves: 0, totalEnemies: 0, totalBosses: 0 });
export const sanitizeStats = (p) => {
  const s = defaultStats();
  if (!p || typeof p !== 'object') return s;
  for (const k of Object.keys(s)) s[k] = Math.max(0, Math.floor(Number(p[k]) || 0));
  return s;
};

export const defaultUpgrades = () => Object.fromEntries(UPGRADE_RULES.map(([k]) => [k, 0]));
export const sanitizeUpgrades = (raw) => {
  const u = defaultUpgrades();
  if (!raw || typeof raw !== 'object') return u;
  for (const [k, req, max] of UPGRADE_RULES) {
    const reqs = Array.isArray(req) ? req : (req ? [req] : []);
    const unlocked = reqs.every((r) => u[r] >= (UPGRADE_MAX_MAP[r] || 3));
    u[k] = unlocked ? Math.max(0, Math.min(max, Math.floor(Number(raw[k]) || 0))) : 0;
  }
  return u;
};

export const sanitizeDisplayName = (raw) => String(raw || '').trim().replace(/[\r\n\t]+/g, ' ').slice(0, 24);
export const sanitizeTag = (raw) => String(raw || '').trim().replace(/^@+/, '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 24);
export const normalizeTag = (raw) => sanitizeTag(raw).toLowerCase();
export const normalizeLegacyName = (raw) => String(raw || '').trim().toLowerCase();
export const generateAccountId = () => `acc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export async function hashPassword(password) {
  const text = String(password || '');
  if (window.crypto?.subtle && typeof TextEncoder !== 'undefined') {
    const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback for insecure WebView contexts without crypto.subtle
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

export const defaultSkinsState = () => ({
  equipped: {
    primary: SKIN_DEFAULT_IDS.primary,
    secondary: SKIN_DEFAULT_IDS.secondary,
    accent: SKIN_DEFAULT_IDS.accent,
    shield: SKIN_DEFAULT_IDS.shield
  },
  unlocked: {
    primary: [SKIN_DEFAULT_IDS.primary],
    secondary: [SKIN_DEFAULT_IDS.secondary],
    accent: [SKIN_DEFAULT_IDS.accent],
    shield: [SKIN_DEFAULT_IDS.shield]
  },
  equippedModel: DEFAULT_SHIP_MODEL_ID,
  unlockedModels: [DEFAULT_SHIP_MODEL_ID]
});

export const sanitizeSkinsState = (raw) => {
  const def = defaultSkinsState();
  if (!raw || typeof raw !== 'object') return def;
  const out = defaultSkinsState();
  for (const slot of SKIN_SLOTS) {
    const defId = SKIN_DEFAULT_IDS[slot];
    const rawList = Array.isArray(raw.unlocked?.[slot])
      ? raw.unlocked[slot]
      : (raw.unlocked?.[slot] && typeof raw.unlocked[slot] === 'object' ? Object.values(raw.unlocked[slot]) : []);
    const validSet = new Set([defId]);
    for (let i = 0; i < rawList.length; i++) {
      const id = String(rawList[i] || '');
      if (SKIN_BY_ID[id]) validSet.add(id);
    }
    out.unlocked[slot] = [...validSet];
    const eq = String(raw.equipped?.[slot] || '');
    out.equipped[slot] = validSet.has(eq) ? eq : defId;
  }
  const rawModels = Array.isArray(raw.unlockedModels)
    ? raw.unlockedModels
    : (raw.unlockedModels && typeof raw.unlockedModels === 'object' ? Object.values(raw.unlockedModels) : []);
  const modelSet = new Set([DEFAULT_SHIP_MODEL_ID]);
  for (let i = 0; i < rawModels.length; i++) {
    const id = String(rawModels[i] || '');
    if (SHIP_MODEL_BY_ID[id]) modelSet.add(id);
  }
  out.unlockedModels = [...modelSet];
  const eqModel = String(raw.equippedModel || '');
  out.equippedModel = modelSet.has(eqModel) ? eqModel : DEFAULT_SHIP_MODEL_ID;
  return out;
};

export const sanitizeDefeatedBosses = (raw, legacyCheckpoints = null) => {
  const out = defaultDefeatedBosses();
  const hasExplicit = Boolean(raw && typeof raw === 'object');
  if (hasExplicit) {
    out.boss1 = Boolean(raw.boss1 ?? raw[1] ?? raw['1']);
    out.boss2 = Boolean(raw.boss2 ?? raw[2] ?? raw['2']);
    out.boss3 = Boolean(raw.boss3 ?? raw[3] ?? raw['3']);
    out.boss4 = Boolean(raw.boss4 ?? raw[4] ?? raw['4']);
  } else if (Array.isArray(legacyCheckpoints) && legacyCheckpoints.length) {
    if (legacyCheckpoints.includes(10)) out.boss1 = true;
    if (legacyCheckpoints.includes(20)) out.boss2 = true;
    if (legacyCheckpoints.includes(30)) out.boss3 = true;
    if (legacyCheckpoints.includes(40)) out.boss4 = true;
  }
  return out;
};

export let currentAccount = null; // { accountId, tag, displayName }
export let unlockedCheckpoints = [];
export const playerStats = defaultStats();
export const playerUpgrades = defaultUpgrades();
export const playerSkins = defaultSkinsState();
export const defeatedBosses = defaultDefeatedBosses();

export const isBossDefeated = (bossNum) => {
  const key = typeof bossNum === 'string' ? bossNum : `boss${bossNum}`;
  return Boolean(defeatedBosses[key]);
};

export function markBossDefeated(bossNum) {
  const key = typeof bossNum === 'string' ? bossNum : `boss${bossNum}`;
  if (!BOSS_DEFEAT_KEYS.includes(key) || defeatedBosses[key]) return false;
  defeatedBosses[key] = true;
  persistLocalProgress();
  syncAccountProgress();
  return true;
}

export const getPlayerMaxHp = () => BASE_PLAYER_HP * (1 + (HARDENED_HULL_BONUSES[playerUpgrades.hardenedHull] || 0));
export const getHullRegenRate = () => HULL_REGEN_RATES[playerUpgrades.hullRegen] || 0;
export const getPlayerMaxShield = () => SHIELD_MAX_VALUES[playerUpgrades.shield] || 0;

export function exportHealthState() {
  const st = _runtime.getState();
  const maxHp = getPlayerMaxHp(), maxShield = getPlayerMaxShield();
  const clampedShield = st && st.started && !st.gameOver
    ? Math.max(0, Math.min(maxShield, Math.round(st.shield * 100) / 100))
    : maxShield;
  return {
    hardenedHullTier: playerUpgrades.hardenedHull || 0,
    hullRegenTier: playerUpgrades.hullRegen || 0,
    shieldTier: playerUpgrades.shield || 0,
    maxHp,
    maxShield,
    shield: clampedShield,
    hullRegenPerSec: getHullRegenRate()
  };
}

export const mergeLegacyHealthUpgrades = (rawUpgrades, healthState) => {
  if (!healthState || typeof healthState !== 'object') return;
  if (rawUpgrades.hardenedHull === undefined && healthState.hardenedHullTier !== undefined) rawUpgrades.hardenedHull = healthState.hardenedHullTier;
  if (rawUpgrades.hullRegen === undefined && healthState.hullRegenTier !== undefined) rawUpgrades.hullRegen = healthState.hullRegenTier;
  if (rawUpgrades.shield === undefined && healthState.shieldTier !== undefined) rawUpgrades.shield = healthState.shieldTier;
};

export function applyProgressObject(progress) {
  const src = progress && typeof progress === 'object' ? progress : {};
  unlockedCheckpoints = sanitizeCheckpoints(src.unlockedCheckpoints);
  Object.assign(playerStats, sanitizeStats({
    totalPoints: src.totalPoints,
    mostPoints: src.mostPoints ?? src.bestScore,
    mostWaves: src.mostWaves ?? src.bestWaves,
    totalEnemies: src.totalEnemies ?? src.totalEnemiesDestroyed,
    totalBosses: src.totalBosses ?? src.totalBossesDestroyed
  }));
  const rawUpgrades = (src.upgrades && typeof src.upgrades === 'object') ? { ...src.upgrades } : {};
  mergeLegacyHealthUpgrades(rawUpgrades, src.healthState);
  Object.assign(playerUpgrades, sanitizeUpgrades(rawUpgrades));
  const cleanSkins = sanitizeSkinsState(src.skins);
  playerSkins.equipped = cleanSkins.equipped;
  playerSkins.unlocked = cleanSkins.unlocked;
  playerSkins.equippedModel = cleanSkins.equippedModel;
  playerSkins.unlockedModels = cleanSkins.unlockedModels;
  Object.assign(defeatedBosses, sanitizeDefeatedBosses(src.defeatedBosses ?? src.skins?.defeatedBosses, unlockedCheckpoints));
  for (const key of BOSS_DEFEAT_KEYS) {
    if (playerSkins.unlockedModels.includes(key) || playerSkins.equippedModel === key) defeatedBosses[key] = true;
  }
  if (typeof _runtime.onProgressApplied === 'function') _runtime.onProgressApplied();
}

export function exportAccountProgress() {
  return {
    totalPoints: playerStats.totalPoints,
    unlockedCheckpoints: [...unlockedCheckpoints],
    bestScore: playerStats.mostPoints,
    bestWaves: playerStats.mostWaves,
    totalEnemiesDestroyed: playerStats.totalEnemies,
    totalBossesDestroyed: playerStats.totalBosses,
    upgrades: { ...playerUpgrades },
    healthState: exportHealthState(),
    defeatedBosses: { ...defeatedBosses },
    skins: {
      equipped: { ...playerSkins.equipped },
      unlocked: {
        primary: [...playerSkins.unlocked.primary],
        secondary: [...playerSkins.unlocked.secondary],
        accent: [...playerSkins.unlocked.accent],
        shield: [...playerSkins.unlocked.shield]
      },
      equippedModel: playerSkins.equippedModel,
      unlockedModels: [...playerSkins.unlockedModels]
    }
  };
}

export function loadGuestProgress() {
  unlockedCheckpoints = sanitizeCheckpoints(readJSON(CHECKPOINT_STORAGE_KEY, []));
  Object.assign(playerStats, sanitizeStats(readJSON(STATS_STORAGE_KEY, null)));
  const rawUpg = readJSON(UPGRADES_STORAGE_KEY, null) || {};
  mergeLegacyHealthUpgrades(rawUpg, readJSON(HEALTH_STATE_STORAGE_KEY, null));
  Object.assign(playerUpgrades, sanitizeUpgrades(rawUpg));
  const rawSkins = readJSON(SKINS_STORAGE_KEY, null);
  const cleanSkins = sanitizeSkinsState(rawSkins);
  playerSkins.equipped = cleanSkins.equipped;
  playerSkins.unlocked = cleanSkins.unlocked;
  playerSkins.equippedModel = cleanSkins.equippedModel;
  playerSkins.unlockedModels = cleanSkins.unlockedModels;
  Object.assign(defeatedBosses, sanitizeDefeatedBosses(rawSkins?.defeatedBosses, unlockedCheckpoints));
  for (const key of BOSS_DEFEAT_KEYS) {
    if (playerSkins.unlockedModels.includes(key) || playerSkins.equippedModel === key) defeatedBosses[key] = true;
  }
  if (typeof _runtime.onProgressApplied === 'function') _runtime.onProgressApplied();
}

let _saveTimer = 0;
export function persistLocalProgress() {
  if (_saveTimer) { clearTimeout(_saveTimer); _saveTimer = 0; }
  if (currentAccount) {
    writeJSON(ACCOUNT_SESSION_KEY, {
      accountId: currentAccount.accountId,
      tag: currentAccount.tag,
      normalizedTag: normalizeTag(currentAccount.tag),
      displayName: currentAccount.displayName,
      progress: exportAccountProgress()
    });
  } else {
    writeJSON(CHECKPOINT_STORAGE_KEY, unlockedCheckpoints);
    writeJSON(STATS_STORAGE_KEY, playerStats);
    writeJSON(UPGRADES_STORAGE_KEY, playerUpgrades);
    writeJSON(HEALTH_STATE_STORAGE_KEY, exportHealthState());
    writeJSON(SKINS_STORAGE_KEY, { ...playerSkins, defeatedBosses: { ...defeatedBosses } });
  }
}

export function scheduleLocalProgressSave() {
  if (!_saveTimer) _saveTimer = window.setTimeout(persistLocalProgress, 1500);
}

export function flushLocalProgressSave() {
  if (_saveTimer) persistLocalProgress();
}

// -----------------------------------------------------------------------------
// Firebase Realtime Database Sync & Account Authentication / Session Logic
// -----------------------------------------------------------------------------
export const rtdbFetch = (path, method = 'GET', body = null) => fetch(`${RTDB_BASE_URL}/${path}.json`, body === null ? { method } : {
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
});

export async function syncAccountProgress() {
  if (!currentAccount) return;
  persistLocalProgress();
  try {
    const st = _runtime.getState();
    if (debugHax.infPoints || (st && st.infPointsUsedInRun)) {
      const { totalPoints, bestScore, ...safeProgress } = exportAccountProgress();
      await rtdbFetch(`accounts/${encodeURIComponent(currentAccount.accountId)}/progress`, 'PATCH', safeProgress);
    } else {
      await rtdbFetch(`accounts/${encodeURIComponent(currentAccount.accountId)}/progress`, 'PUT', exportAccountProgress());
    }
  } catch {}
}

(() => {
  const saved = readJSON(ACCOUNT_SESSION_KEY, null);
  const accountId = saved ? String(saved.accountId || saved.username || '').trim() : '';
  const displayName = saved ? sanitizeDisplayName(saved.displayName || saved.username || saved.tag) : '';
  const tag = saved ? sanitizeTag(saved.tag || saved.normalizedTag || displayName) : '';
  if (accountId && (displayName || tag)) {
    currentAccount = { accountId, tag: tag || 'player', displayName: displayName || tag };
    applyProgressObject(saved.progress);
  } else {
    loadGuestProgress();
  }
})();

export function findAccountByTag(allAccounts, targetNormTag, rawInputTagLower = '') {
  if (!allAccounts || typeof allAccounts !== 'object') return null;
  for (const [id, rec] of Object.entries(allAccounts)) {
    if (!rec || typeof rec !== 'object') continue;
    if (rec.normalizedTag || rec.tag) {
      if (normalizeTag(rec.normalizedTag || rec.tag) === targetNormTag) return { id, rec };
    } else {
      const legacyName = normalizeLegacyName(rec.displayName ?? id);
      if (legacyName === targetNormTag || (rawInputTagLower && legacyName === rawInputTagLower)) return { id, rec };
    }
  }
  return null;
}

export function validateAccountCredentials(mode, rawTagInput, displayNameInput, password) {
  const rawTag = String(rawTagInput || '').trim().replace(/^@+/, '');
  const cleanTag = sanitizeTag(rawTag);
  const normalizedTag = cleanTag.toLowerCase();
  const displayName = sanitizeDisplayName(displayNameInput);

  if (!rawTag) return { ok: false, error: 'Please enter a tag name' };
  if (mode === 'signup') {
    if (cleanTag !== rawTag || cleanTag.length < 2) {
      return { ok: false, error: 'Tag must be 2–24 chars (letters, numbers, _, ., -)' };
    }
    if (!displayName) return { ok: false, error: 'Please enter a display name', cleanTag, displayName };
  }
  if (!password) return { ok: false, error: 'Please enter a password or PIN', cleanTag, displayName };
  return { ok: true, rawTag, cleanTag, normalizedTag, displayName, password };
}

export async function authenticateAccount(mode, { rawTag, cleanTag, normalizedTag, displayName, password }) {
  const res = await rtdbFetch('accounts');
  if (!res.ok) throw new Error('Network error');
  const [allAccounts, passwordHash] = await Promise.all([res.json(), hashPassword(password)]);
  const existing = findAccountByTag(allAccounts, normalizedTag, rawTag.toLowerCase());

  if (mode === 'signup') {
    if (existing) return { ok: false, error: 'That tag is already taken' };
    const accountId = generateAccountId();
    const putRes = await rtdbFetch(`accounts/${encodeURIComponent(accountId)}`, 'PUT', {
      tag: cleanTag, normalizedTag, displayName, passwordHash, progress: exportAccountProgress()
    });
    if (!putRes.ok) throw new Error('Save failed');
    return { ok: true, accountId, tag: cleanTag, displayName, progress: null };
  }
  if (!existing || existing.rec.passwordHash !== passwordHash) {
    return { ok: false, error: 'Invalid tag name or password' };
  }
  const rec = existing.rec;
  const resolvedTag = sanitizeTag(rec.tag || rec.normalizedTag || rec.displayName || cleanTag) || cleanTag;
  return {
    ok: true,
    accountId: existing.id,
    tag: resolvedTag,
    displayName: sanitizeDisplayName(rec.displayName) || resolvedTag,
    progress: rec.progress
  };
}

export function setSessionAccount(accountId, tag, displayName, progress) {
  currentAccount = { accountId, tag, displayName };
  if (progress) applyProgressObject(progress);
  persistLocalProgress();
}

export async function updateAccountDisplayName(rawName) {
  if (!currentAccount) return { ok: false, reason: 'none' };
  const newName = sanitizeDisplayName(rawName);
  if (!newName) return { ok: false, reason: 'empty', newName };
  if (newName === currentAccount.displayName) return { ok: false, reason: 'unchanged', newName };
  const patchBody = debugHax.infPoints ? { displayName: newName } : { displayName: newName, progress: exportAccountProgress() };
  const res = await rtdbFetch(`accounts/${encodeURIComponent(currentAccount.accountId)}`, 'PATCH', patchBody);
  if (!res.ok) throw new Error('Save failed');
  currentAccount.displayName = newName;
  persistLocalProgress();
  return { ok: true, newName };
}

export function logoutAccountSession() {
  currentAccount = null;
  removeStorage(ACCOUNT_SESSION_KEY);
  loadGuestProgress();
}

export function pullRemoteAccountProgress() {
  if (!currentAccount) return;
  rtdbFetch(`accounts/${encodeURIComponent(currentAccount.accountId)}/progress`)
    .then((r) => (r.ok ? r.json() : null))
    .then((remote) => {
      if (remote && typeof remote === 'object' && currentAccount) {
        applyProgressObject(remote);
        persistLocalProgress();
        if (typeof _runtime.onProgressUpdatedUI === 'function') _runtime.onProgressUpdatedUI();
      }
    })
    .catch(() => {});
}

// -----------------------------------------------------------------------------
// Progress Mutators & Reset Data-Wipe Logic
// -----------------------------------------------------------------------------
export function bankRunStats(score, wave, infPointsUsedInRun) {
  if (!debugHax.infPoints && !infPointsUsedInRun) {
    playerStats.totalPoints += score;
    playerStats.mostPoints = Math.max(playerStats.mostPoints, score);
  }
  playerStats.mostWaves = Math.max(playerStats.mostWaves, wave);
  persistLocalProgress();
  syncAccountProgress();
}

export function addUnlockedCheckpoint(waveNum) {
  if (!isValidCheckpoint(waveNum) || unlockedCheckpoints.includes(waveNum)) return false;
  unlockedCheckpoints = [...unlockedCheckpoints, waveNum].sort((a, b) => a - b);
  persistLocalProgress();
  syncAccountProgress();
  return true;
}

export async function resetAllProgress() {
  if (_saveTimer) { clearTimeout(_saveTimer); _saveTimer = 0; }
  unlockedCheckpoints = [];
  Object.assign(playerStats, defaultStats());
  Object.assign(playerUpgrades, defaultUpgrades());
  const defSkins = defaultSkinsState();
  playerSkins.equipped = defSkins.equipped;
  playerSkins.unlocked = defSkins.unlocked;
  playerSkins.equippedModel = defSkins.equippedModel;
  playerSkins.unlockedModels = defSkins.unlockedModels;
  Object.assign(defeatedBosses, defaultDefeatedBosses());
  if (typeof _runtime.onResetPreRunVisuals === 'function') _runtime.onResetPreRunVisuals();

  persistLocalProgress();
  if (typeof _runtime.onProgressUpdatedUI === 'function') _runtime.onProgressUpdatedUI();

  if (currentAccount) {
    const res = await rtdbFetch(`accounts/${encodeURIComponent(currentAccount.accountId)}/progress`, 'PUT', exportAccountProgress());
    if (!res.ok) throw new Error('Cloud sync failed');
  }
}

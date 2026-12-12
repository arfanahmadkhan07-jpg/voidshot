// VOIDSHOT — Upgrade Tree, HUD, Skins, Settings, Stats, Checkpoint, Accounts, Debug Hax & Modals

import * as THREE from 'three';
import {
  PLAY_AREA_SCALE, CAMERA_POSITION,
  SCATTER_POOL_SIZE, ENEMY_LASER_POOL, METEOR_POOL_SIZE, RED_SHIP_POOL, MINION_POOL_SIZE,
  getScoreMultiplier,
  SKIN_COST, BOSS_SKIN_COST, SKIN_SLOTS, SKIN_DEFAULT_IDS, SKIN_PALETTE, SKIN_BY_ID,
  SHIP_MODEL_SKINS, SHIP_MODEL_BY_ID, DEFAULT_SHIP_MODEL_ID,
  MIN_TREE_ZOOM, MAX_TREE_ZOOM, SHIELD_RECHARGE_DELAY,
  DAMAGE_UPGRADE_TREE, HEALTH_UPGRADE_TREE, UPGRADE_NODE_MAP
} from './config.js';
import { sfx, syncAudioVolumes } from './audio.js';
import {
  userSettings, saveUserSettings, getActiveReticleTheme, getActiveGraphicsCfg,
  debugHax, currentAccount, unlockedCheckpoints, playerStats, playerUpgrades, playerSkins,
  isBossDefeated, markBossDefeated,
  getPlayerMaxHp, getPlayerMaxShield,
  sanitizeDisplayName, persistLocalProgress, flushLocalProgressSave,
  syncAccountProgress, validateAccountCredentials, authenticateAccount, setSessionAccount,
  updateAccountDisplayName, logoutAccountSession, pullRemoteAccountProgress,
  bankRunStats, addUnlockedCheckpoint, resetAllProgress
} from './storage.js';
import { buildShipChassis } from './ship_mesh.js';
import {
  shipRoot, activePlayerLaserCount,
  applyEquippedSkinsToShip, syncPlayerWeaponModel, syncPreRunPlayerState,
  initShipPreview, syncShipPreview, renderShipPreviewFrame, setShipPreviewDrag, resizeShipPreview,
  applyReticleSettings, updateHeatMeterVisual, updateAimReticleState,
  clearKeys, updateMousePosition, releaseAllInputs, resetPlayerSessionVisuals
} from './player.js';
import {
  scatterShots, enemyLasers, meteors, redShips, minions, boss,
  clearAllEntities, startBossWave, startStormWave, setupWave
} from './enemies.js';

// -----------------------------------------------------------------------------
// Runtime Bindings & Shared DOM References
// -----------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);

const _rt = {
  renderer: null,
  camera: null,
  getState: () => null,
  getTargetDpr: () => 1,
  setViewportSize: () => {},
  applyGraphicsSettings: () => {},
  onResumeTick: () => {}
};

let lastTouchTime = -Infinity;
const markUiTouchTime = () => { lastTouchTime = performance.now(); };

const makeEl = (tag, className = '', text = '', attrs = null) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== '') el.textContent = text;
  if (attrs) for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

let startOverlay = null, menuPointsValueEl = null, upgradesPointsValueEl = null;
let checkpointListEl = null;
let statEls = { mostPoints: null, mostWaves: null, totalEnemies: null, totalBosses: null, totalPoints: null };
let healthTrackEl = null, shieldFillEl = null, shieldTextEl = null;
let hudShieldStatEl = null, energyShieldTrackEl = null, energyShieldFillEl = null, energyShieldTextEl = null;
let scoreValueEl = null, scoreMultEl = null;
let waveLabelEl = null, waveValueEl = null;
let bossHudEl = null, bossHpFillEl = null, bossHpTextEl = null;
let stormHudEl = null, stormFillEl = null, stormTimeTextEl = null;
let waveBannerEl = null, pauseOverlay = null, gameoverOverlay = null;
let finalScoreEl = null, finalWavePrefixEl = null, finalWaveEl = null;
let rotateOverlay = null, pauseBtn = null;

// Account DOM refs
let accountBtn = null, accountModal = null;
let accountAuthView = null, accountLoggedView = null;
let accountModeLoginBtn = null, accountModeSignupBtn = null;
let accountForm = null, accountTagInput = null;
let accountDisplayField = null, accountUsernameInput = null;
let accountPasswordInput = null, accountStatusEl = null, accountSubmitBtn = null;
let accountUserNameEl = null, accountUserTagEl = null;
let accountEditForm = null, accountEditNameInput = null;
let accountSaveNameBtn = null, accountEditStatusEl = null;
let accountMode = 'login';

// Settings & Debug Hax DOM refs
let settingsBtn = null, settingsModal = null;
let settingsTabGeneral = null, settingsTabDebug = null;
let settingsPanelGeneral = null, settingsPanelDebug = null;
let settingSensRange = null, settingSensVal = null;
let settingInvertYToggle = null;
let settingJoySizeRange = null, settingJoySizeVal = null;
let settingJoyOpacityRange = null, settingJoyOpacityVal = null;
let gfxPillBtns = [];
let settingPerfToggle = null;
let reticleStyleBtns = [];
let settingReticleHue = null, settingReticleHueVal = null, settingReticlePreview = null;
let audioSliders = [];
let perfStatsHud = null, perfFpsVal = null, perfMsVal = null, perfEntVal = null;
let debugToggles = [];

let resetConfirmModal = null;
let resetConfirmScopeEl = null, resetConfirmStatusEl = null;
let resetCancelBtn = null, resetConfirmBtn = null, resetConfirmCloseBtn = null;
let settingResetStatusEl = null;
let resetInFlight = false;

// Upgrades DOM refs & Tree state
let upgradesOverlay = null, upgradesBtn = null, upgradesBackBtn = null;
let upgradeSubtabBtns = [];
let upgradeSubpanels = {};
let upgradesStage = null;
let upgradeTreeDamageBoard = null, upgradeLinesDamageSvg = null, upgradeNodesDamageEl = null;
let upgradeTreeHealthBoard = null, upgradeLinesHealthSvg = null, upgradeNodesHealthEl = null;
let upgradesZoomControls = null, upgradesZoomOutBtn = null, upgradesZoomFitBtn = null, upgradesZoomInBtn = null;
let treeStageW = 0, treeStageH = 0, treeTransformRaf = 0;
let treeConfigs = null;
let activeUpgradeSubTab = 'damage';

// Skins & Live 3D Preview DOM refs
let panelSkinsEl = null;
let skinSlotBtns = [];
let skinShieldSlotBtn = null;
let skinPaletteGridEl = null;
let skinsStatusEl = null;
let skinSlotDots = {};
let skinSlotLabels = {};
let skinModelGridEl = null;
let skinPreviewCanvasEl = null;
let activeSkinSlot = 'primary';
let previewRafId = 0, previewTimerId = 0, previewLastMs = 0, previewElapsed = 0, previewDragging = false;

// Menu Tabs
let MENU_TABS = {};
let activeMenuTab = null;

// Fullscreen refs
let fullscreenBtn = null, fsEnterIcon = null, fsExitIcon = null;

// -----------------------------------------------------------------------------
// Account UI (@tag Auth, Display Name Edit & Session Modal)
// -----------------------------------------------------------------------------
const setAccountStatus = (msg, isError = false, el = accountStatusEl) => {
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('error', isError);
};

export function renderAccountUI() {
  if (!accountBtn) return;
  const loggedIn = Boolean(currentAccount);
  accountBtn.classList.toggle('logged-in', loggedIn);
  accountBtn.textContent = loggedIn ? currentAccount.displayName : 'ACCOUNT';
  accountBtn.setAttribute('aria-label', loggedIn ? `Signed in as ${currentAccount.displayName} (@${currentAccount.tag})` : 'Account Sign Up or Log In');
  accountAuthView.style.display = loggedIn ? 'none' : 'flex';
  accountAuthView.style.flexDirection = 'column';
  accountLoggedView.style.display = loggedIn ? 'flex' : 'none';
  if (loggedIn) {
    accountUserNameEl.textContent = currentAccount.displayName;
    accountUserTagEl.textContent = currentAccount.tag ? `@${currentAccount.tag}` : '';
    if (document.activeElement !== accountEditNameInput) accountEditNameInput.value = currentAccount.displayName || '';
  }
}

function setAccountMode(mode) {
  accountMode = mode;
  const isLogin = mode === 'login';
  accountModeLoginBtn.classList.toggle('active', isLogin);
  accountModeLoginBtn.setAttribute('aria-selected', String(isLogin));
  accountModeSignupBtn.classList.toggle('active', !isLogin);
  accountModeSignupBtn.setAttribute('aria-selected', String(!isLogin));
  accountDisplayField.style.display = isLogin ? 'none' : 'flex';
  accountUsernameInput.required = !isLogin;
  accountPasswordInput.setAttribute('autocomplete', isLogin ? 'current-password' : 'new-password');
  accountSubmitBtn.textContent = isLogin ? 'LOG IN' : 'CREATE ACCOUNT';
  setAccountStatus('');
}

const toggleAccountModal = (open, silent = false) => {
  if (open) renderAccountUI();
  accountModal.classList.toggle('visible', open);
  setAccountStatus('');
  setAccountStatus('', false, accountEditStatusEl);
  if (!silent) {
    sfx.unlock();
    if (open) sfx.uiOpen(); else sfx.uiClose();
  }
};
const closeAccountModal = (silent = false) => toggleAccountModal(false, silent);

function finishAccountSession(accountId, tag, displayName, progress) {
  setSessionAccount(accountId, tag, displayName, progress);
  renderAccountUI();
  refreshAllProgressUI();
  accountPasswordInput.value = '';
  sfx.accountSuccess();
  closeAccountModal(true);
}

// -----------------------------------------------------------------------------
// Settings, Debug Hax & Reset Progress Confirmation Modal
// -----------------------------------------------------------------------------
const setToggleUI = (el, on, cls) => {
  el.textContent = on ? 'ON' : 'OFF';
  el.classList.toggle(cls, on);
  el.setAttribute('aria-pressed', String(on));
};

export function syncSettingsUI() {
  if (!settingSensRange) return;
  settingSensRange.value = String(userSettings.aimSensitivity);
  settingSensVal.textContent = String(userSettings.aimSensitivity);
  setToggleUI(settingInvertYToggle, userSettings.invertJoyY, 'on');
  settingJoySizeRange.value = String(userSettings.joystickSize);
  settingJoySizeVal.textContent = `${userSettings.joystickSize}%`;
  settingJoyOpacityRange.value = String(userSettings.joystickOpacity);
  settingJoyOpacityVal.textContent = `${userSettings.joystickOpacity}%`;
  gfxPillBtns.forEach((b) => {
    const active = b.dataset.gfx === userSettings.graphics;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  setToggleUI(settingPerfToggle, userSettings.perfStats, 'on');
  reticleStyleBtns.forEach((b) => {
    const active = b.dataset.rstyle === userSettings.reticleStyle;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  const hueVal = Math.max(0, Math.min(360, Math.round(Number(userSettings.reticleHue) || 0)));
  settingReticleHue.value = String(hueVal);
  settingReticleHueVal.textContent = `${hueVal}\u00B0`;
  settingReticlePreview.style.background = getActiveReticleTheme().stroke;
  for (const [rangeEl, valEl, key] of audioSliders) {
    rangeEl.value = String(userSettings[key]);
    valEl.textContent = `${userSettings[key]}%`;
  }
}

export function applyUserSettings(save = true) {
  document.documentElement.style.setProperty('--joy-scale', (userSettings.joystickSize / 100).toFixed(2));
  document.documentElement.style.setProperty('--joy-opacity', (userSettings.joystickOpacity / 100).toFixed(2));
  const safePct = (v) => (typeof v === 'number' && Number.isFinite(v)) ? v : 100;
  sfx.masterVol = safePct(userSettings.masterVol) / 100;
  sfx.weaponVol = safePct(userSettings.laserVol) / 100;
  sfx.impactVol = safePct(userSettings.impactVol) / 100;
  sfx.uiVol = safePct(userSettings.uiVol) / 100;
  sfx.musicVol = safePct(userSettings.musicVol) / 100;
  syncAudioVolumes(userSettings);

  const gfx = getActiveGraphicsCfg();
  _rt.applyGraphicsSettings(gfx);

  applyReticleSettings(userSettings.reticleStyle);
  if (!userSettings.perfStats && perfStatsHud) perfStatsHud.classList.remove('visible');
  syncSettingsUI();
  if (save) saveUserSettings();
}

const syncDebugButtons = () => {
  let anyOn = false;
  for (const [el, key] of debugToggles) { const on = debugHax[key]; if (on) anyOn = true; setToggleUI(el, on, 'hax-on'); }
  if (settingsBtn) settingsBtn.classList.toggle('hax-active', anyOn);
};

function setSettingsTab(tab) {
  const isGeneral = tab === 'general';
  settingsTabGeneral.classList.toggle('active', isGeneral);
  settingsTabGeneral.setAttribute('aria-selected', String(isGeneral));
  settingsTabDebug.classList.toggle('active', !isGeneral);
  settingsTabDebug.setAttribute('aria-selected', String(!isGeneral));
  settingsPanelGeneral.style.display = isGeneral ? 'flex' : 'none';
  settingsPanelDebug.style.display = isGeneral ? 'none' : 'flex';
}

function openResetConfirmModal() {
  resetConfirmScopeEl.textContent = currentAccount
    ? `This will also wipe cloud progress for @${currentAccount.tag} and cannot be undone.`
    : 'This will wipe all locally saved progress and cannot be undone.';
  setAccountStatus('', false, resetConfirmStatusEl);
  resetConfirmModal.classList.add('visible');
}

function closeResetConfirmModal(silent = false) {
  if (resetInFlight) return;
  if (!silent) { sfx.unlock(); sfx.uiClose(); }
  resetConfirmModal.classList.remove('visible');
  setAccountStatus('', false, resetConfirmStatusEl);
}

// -----------------------------------------------------------------------------
// Progress, Points, Career Stats & Checkpoint UI
// -----------------------------------------------------------------------------
export function refreshAllProgressUI() {
  applyEquippedSkinsToShip();
  syncPlayerWeaponModel();
  syncShipPreview();
  renderCheckpointTab();
  renderStatsTab();
  renderUpgradesTree();
  if (typeof renderSkinsTab === 'function') renderSkinsTab();
}

export function renderPointsDisplays() {
  if (!menuPointsValueEl) return;
  const realVal = playerStats.totalPoints.toLocaleString();
  const spendVal = debugHax.infPoints ? '∞' : realVal;
  menuPointsValueEl.textContent = upgradesPointsValueEl.textContent = spendVal;
  statEls.totalPoints.textContent = realVal;
}

export function renderStatsTab() {
  if (!statEls.mostPoints) return;
  statEls.mostPoints.textContent = playerStats.mostPoints.toLocaleString();
  statEls.mostWaves.textContent = playerStats.mostWaves.toLocaleString();
  statEls.totalEnemies.textContent = playerStats.totalEnemies.toLocaleString();
  statEls.totalBosses.textContent = playerStats.totalBosses.toLocaleString();
  renderPointsDisplays();
}

export function finalizeRunStats() {
  const state = _rt.getState();
  if (state.runBanked) return;
  state.runBanked = true;
  bankRunStats(state.score, state.wave, state.infPointsUsedInRun);
  renderStatsTab();
}

export function unlockCheckpoint(waveNum) {
  const state = _rt.getState();
  if (state && state.started && state.isBossWave && boss.bossType >= 1 && boss.bossType <= 4) {
    if (markBossDefeated(boss.bossType)) renderSkinsTab();
  }
  if (!addUnlockedCheckpoint(waveNum)) return;
  if (state.started) sfx.checkpointUnlock();
  renderCheckpointTab();
}

function launchGameFromMenu(startWave, e, bossMode = false) {
  sfx.unlock();
  if (startWave > 1 || bossMode) sfx.checkpointLoad();
  else sfx.uiClick();
  if (e && (e.clientX || e.clientY)) updateMousePosition(e.clientX, e.clientY);
  closeAccountModal(true);
  settingsModal.classList.remove('visible');
  closeUpgradesOverlay(true);
  setMenuTab(null);
  document.body.classList.remove('menu-active');
  startOverlay.classList.add('hidden');
  resetGame(startWave, bossMode);
}

export function renderCheckpointTab() {
  if (!checkpointListEl) return;
  checkpointListEl.innerHTML = '';
  if (debugHax.anyLevel) {
    const jumpRow = makeEl('div', 'debug-jump-row');
    const inputGroup = makeEl('div', 'debug-input-group');
    const waveInput = makeEl('input', 'account-input debug-wave-input', '', { type: 'number', min: 1, max: 999, 'aria-label': 'Wave number' });
    waveInput.value = '10';
    const goBtn = makeEl('button', 'primary-cta debug-go-btn', 'GO', { type: 'button' });
    const submitWave = (e) => launchGameFromMenu(Math.max(1, Math.min(999, Math.floor(Number(waveInput.value) || 1))), e);
    goBtn.addEventListener('click', submitWave);
    waveInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitWave(e); } });
    inputGroup.append(waveInput, goBtn);

    const bossTabBtn = makeEl('button', 'checkpoint-btn debug-boss-tab-btn', 'BOSS', { type: 'button', 'aria-expanded': 'false' });
    const bossPanel = makeEl('div', 'debug-boss-panel');
    const bossList = makeEl('div', 'debug-boss-list');
    [[1, 9], [2, 19], [3, 29], [4, 39]].forEach(([num, wave]) => {
      const btn = makeEl('button', 'checkpoint-btn boss-jump', String(num), { type: 'button', 'aria-label': `Launch Boss ${num}` });
      btn.addEventListener('click', (e) => launchGameFromMenu(wave, e, num));
      bossList.appendChild(btn);
    });
    bossPanel.append(makeEl('span', 'debug-boss-panel-label', 'BOSSES'), bossList);
    bossTabBtn.addEventListener('click', () => {
      sfx.unlock(); sfx.uiTab();
      const open = bossPanel.classList.toggle('visible');
      bossTabBtn.classList.toggle('active', open);
      bossTabBtn.setAttribute('aria-expanded', String(open));
    });
    jumpRow.append(inputGroup, bossTabBtn);
    checkpointListEl.append(jumpRow, bossPanel);
    return;
  }

  if (unlockedCheckpoints.length === 0) {
    checkpointListEl.appendChild(makeEl('p', 'checkpoint-locked-msg', 'Locked — defeat Boss #1 (Wave 9) to unlock Checkpoint 10.'));
    return;
  }
  unlockedCheckpoints.forEach((waveNum) => {
    const btn = makeEl('button', 'checkpoint-btn', String(waveNum), {
      type: 'button', 'aria-label': `Start at Wave ${waveNum} Checkpoint (${getScoreMultiplier(waveNum)}x Score)`
    });
    btn.addEventListener('click', (e) => launchGameFromMenu(waveNum, e));
    checkpointListEl.appendChild(btn);
  });
}

// -----------------------------------------------------------------------------
// Full-Screen Upgrade Tree Stage (Pan / Zoom / SVG Bezier Connectors)
// -----------------------------------------------------------------------------
const isActiveTreeTab = () => activeUpgradeSubTab === 'damage' || activeUpgradeSubTab === 'health';
const getActiveTreeCfg = () => treeConfigs[activeUpgradeSubTab] || treeConfigs.damage;
const getNodeRequires = (node) => !node.requires ? [] : (Array.isArray(node.requires) ? node.requires : [node.requires]);

function isUpgradeNodeUnlocked(node) {
  return getNodeRequires(node).every((reqId) => {
    const reqNode = UPGRADE_NODE_MAP[reqId];
    return Boolean(reqNode) && (playerUpgrades[reqNode.id] || 0) >= reqNode.maxTier;
  });
}

function measureTreeMetrics(cfg = getActiveTreeCfg()) {
  cfg.view.natW = cfg.board.offsetWidth;
  cfg.view.natH = cfg.board.offsetHeight;
  treeStageW = upgradesStage.clientWidth;
  treeStageH = upgradesStage.clientHeight;
}

function getFitTreeZoom(cfg = getActiveTreeCfg()) {
  const v = cfg.view;
  if (v.natW <= 0 || v.natH <= 0 || treeStageW <= 0 || treeStageH <= 0) measureTreeMetrics(cfg);
  if (v.natW <= 0 || v.natH <= 0 || treeStageW <= 0 || treeStageH <= 0) return 0.72;
  const fit = Math.min(1, (treeStageW - 12) / v.natW, (treeStageH - 12) / v.natH);
  return THREE.MathUtils.clamp(fit, MIN_TREE_ZOOM, 0.96);
}

function clampTreePan(cfg = getActiveTreeCfg()) {
  const v = cfg.view;
  if (v.natW <= 0 || treeStageW <= 0) return;
  const scaledW = v.natW * v.zoom, scaledH = v.natH * v.zoom;
  const minX = Math.min(16, treeStageW - scaledW - 24);
  const maxX = Math.max(24, treeStageW - scaledW - 16);
  const minY = Math.min(16, treeStageH - scaledH - 24);
  const maxY = Math.max(24, treeStageH - scaledH - 16);
  v.panX = THREE.MathUtils.clamp(v.panX, minX, maxX);
  v.panY = THREE.MathUtils.clamp(v.panY, minY, maxY);
}

function flushTreeTransform() {
  treeTransformRaf = 0;
  if (!isActiveTreeTab()) return;
  const cfg = getActiveTreeCfg(), v = cfg.view;
  cfg.board.style.transform = `translate3d(${v.panX}px, ${v.panY}px, 0) scale(${v.zoom})`;
  if (upgradesZoomFitBtn) upgradesZoomFitBtn.textContent = `${Math.round(v.zoom * 100)}%`;
}

function scheduleTreeTransform(immediate = false, cfg = getActiveTreeCfg()) {
  clampTreePan(cfg);
  if (immediate) {
    if (treeTransformRaf) { cancelAnimationFrame(treeTransformRaf); treeTransformRaf = 0; }
    if (cfg === getActiveTreeCfg()) flushTreeTransform();
    return;
  }
  if (!treeTransformRaf) treeTransformRaf = requestAnimationFrame(flushTreeTransform);
}

function centerFitTree(immediate = true, cfg = getActiveTreeCfg()) {
  measureTreeMetrics(cfg);
  const v = cfg.view;
  v.zoom = getFitTreeZoom(cfg);
  v.panX = (treeStageW - v.natW * v.zoom) * 0.5;
  v.panY = Math.max(10, (treeStageH - v.natH * v.zoom) * 0.5);
  v.fitDone = true;
  scheduleTreeTransform(immediate, cfg);
}

function setTreeZoom(nextZoom, viewX = null, viewY = null, fixedLocalX = null, fixedLocalY = null, immediate = false, cfg = getActiveTreeCfg()) {
  const v = cfg.view;
  if (v.natW <= 0 || treeStageW <= 0) measureTreeMetrics(cfg);
  const clamped = THREE.MathUtils.clamp(nextZoom, MIN_TREE_ZOOM, MAX_TREE_ZOOM);
  const prevZoom = v.zoom;
  const anchorViewX = viewX !== null ? viewX : treeStageW * 0.5;
  const anchorViewY = viewY !== null ? viewY : treeStageH * 0.5;
  const localX = fixedLocalX !== null ? fixedLocalX : (prevZoom > 0 ? (anchorViewX - v.panX) / prevZoom : 0);
  const localY = fixedLocalY !== null ? fixedLocalY : (prevZoom > 0 ? (anchorViewY - v.panY) / prevZoom : 0);

  v.zoom = clamped;
  v.panX = anchorViewX - localX * v.zoom;
  v.panY = anchorViewY - localY * v.zoom;
  scheduleTreeTransform(immediate, cfg);
}

function drawUpgradeTreeLines(cfg = getActiveTreeCfg()) {
  if (!upgradesOverlay.classList.contains('visible') || !cfg.panel.classList.contains('active')) return;
  measureTreeMetrics(cfg);
  const v = cfg.view;
  if (v.natW <= 0 || v.natH <= 0) return;
  const boardRect = cfg.board.getBoundingClientRect();
  const invZoom = v.zoom > 0 ? 1 / v.zoom : 1;
  cfg.svg.style.width = `${v.natW}px`;
  cfg.svg.style.height = `${v.natH}px`;
  cfg.svg.setAttribute('viewBox', `0 0 ${v.natW} ${v.natH}`);
  cfg.svg.innerHTML = '';

  cfg.tree.forEach((node) => {
    const reqs = getNodeRequires(node);
    if (reqs.length === 0) return;
    const toCard = cfg.nodesEl.querySelector(`[data-node-id="${node.id}"] .upgrade-node-card`);
    if (!toCard) return;
    const r2 = toCard.getBoundingClientRect();
    const x2 = (r2.left + r2.width * 0.5 - boardRect.left) * invZoom, y2 = (r2.top - boardRect.top) * invZoom;

    reqs.forEach((reqId) => {
      const fromWrap = cfg.nodesEl.querySelector(`[data-node-id="${reqId}"]`);
      if (!fromWrap) return;
      const r1 = fromWrap.getBoundingClientRect();
      const x1 = (r1.left + r1.width * 0.5 - boardRect.left) * invZoom, y1 = (r1.bottom - boardRect.top) * invZoom;
      const my = (y1 + y2) * 0.5;
      const reqNode = UPGRADE_NODE_MAP[reqId];
      const edgeUnlocked = Boolean(reqNode) && (playerUpgrades[reqId] || 0) >= reqNode.maxTier;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`);
      path.setAttribute('class', `upgrade-tree-edge${edgeUnlocked ? ' unlocked' : ''}`);
      cfg.svg.appendChild(path);
    });
  });
}

function purchaseUpgrade(nodeId, cardEl) {
  const node = UPGRADE_NODE_MAP[nodeId];
  if (!node || !isUpgradeNodeUnlocked(node)) return;
  const currentTier = playerUpgrades[node.id] || 0;
  if (currentTier >= node.maxTier) return;
  const cost = node.costs[currentTier];
  const infPointsActive = debugHax.infPoints;
  sfx.unlock();
  if (!infPointsActive && playerStats.totalPoints < cost) {
    sfx.upgradeDeny();
    if (cardEl) { cardEl.classList.remove('insufficient'); void cardEl.offsetWidth; cardEl.classList.add('insufficient'); }
    return;
  }
  if (!infPointsActive) playerStats.totalPoints -= cost;
  playerUpgrades[node.id] = currentTier + 1;
  syncPreRunPlayerState(true);
  persistLocalProgress();
  syncAccountProgress();
  sfx.upgradeBuy(node.id === 'autoLock' || node.id === 'snipershot' || node.id === 'scatter' || node.id === 'dualLaser' || node.id === 'overdrive');
  syncPlayerWeaponModel();
  syncShipPreview();
  renderPointsDisplays();
  renderUpgradesTree();
  renderSkinsTab();
}

function renderSingleTree(cfg) {
  cfg.nodesEl.innerHTML = '';
  cfg.tree.forEach((node) => {
    const tier = playerUpgrades[node.id] || 0;
    const unlocked = isUpgradeNodeUnlocked(node), maxed = tier >= node.maxTier;
    const nextCost = maxed ? 0 : node.costs[tier];
    const canAfford = unlocked && !maxed && (debugHax.infPoints || playerStats.totalPoints >= nextCost);
    const reqs = getNodeRequires(node);

    const wrap = makeEl('div', 'upgrade-node-wrap');
    wrap.dataset.nodeId = node.id;
    wrap.style.gridRow = String(node.row);
    wrap.style.gridColumn = `${node.gridCol} / span 2`;

    const card = makeEl('button', `upgrade-node-card${!unlocked ? ' locked' : maxed ? ' maxed' : canAfford ? ' affordable' : ''}`, '', { type: 'button' });
    if (!unlocked) card.disabled = true;

    const head = makeEl('div', 'upgrade-node-head');
    const titleWrap = makeEl('div', 'upgrade-node-title-wrap');
    const iconEl = makeEl('span', 'upgrade-node-icon');
    iconEl.innerHTML = node.iconSvg;
    titleWrap.append(iconEl, makeEl('span', 'upgrade-node-name', node.name));
    head.append(titleWrap, makeEl('span', 'upgrade-node-stage', `${tier}/${node.maxTier}`));

    const footer = makeEl('div', 'upgrade-node-footer');
    const reqLabel = reqs.map((r) => UPGRADE_NODE_MAP[r]?.name || 'Previous').join(' & ').toUpperCase();
    const [costCls, costTxt, actTxt] = !unlocked
      ? [' locked', `LOCKED · MAX ${reqLabel}`, '']
      : maxed ? [' maxed', 'MAXED', 'COMPLETE'] : [canAfford ? '' : ' short', `${nextCost.toLocaleString()} PTS`, canAfford ? 'UPGRADE' : 'NEED PTS'];
    footer.append(makeEl('span', `upgrade-node-cost${costCls}`, costTxt), makeEl('span', 'upgrade-node-action', actTxt));
    card.append(head, makeEl('p', 'upgrade-node-desc', node.describe(tier)), footer);
    card.addEventListener('click', () => purchaseUpgrade(node.id, card));

    const boxes = makeEl('div', 'upgrade-tier-boxes', '', { 'aria-label': `${node.name} tier ${tier} of ${node.maxTier}` });
    for (let i = 0; i < node.maxTier; i++) boxes.appendChild(makeEl('span', `upgrade-tier-box${i < tier ? ' filled' : ''}`));

    wrap.append(card, boxes);
    cfg.nodesEl.appendChild(wrap);
  });
}

export function renderUpgradesTree() {
  if (!treeConfigs) return;
  renderPointsDisplays();
  renderSingleTree(treeConfigs.damage);
  renderSingleTree(treeConfigs.health);

  if (upgradesOverlay.classList.contains('visible') && isActiveTreeTab()) {
    requestAnimationFrame(() => {
      const cfg = getActiveTreeCfg();
      drawUpgradeTreeLines(cfg);
      scheduleTreeTransform(true, cfg);
    });
  }
}

function setUpgradeSubTab(subKey) {
  activeUpgradeSubTab = subKey;
  upgradeSubtabBtns.forEach((btn) => {
    const active = btn.dataset.upgradeTab === subKey;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  Object.entries(upgradeSubpanels).forEach(([key, panel]) => panel.classList.toggle('active', key === subKey));
  const treeActive = isActiveTreeTab();
  if (upgradesZoomControls) upgradesZoomControls.classList.toggle('hidden', !treeActive);
  upgradesStage.classList.toggle('scroll-mode', !treeActive);
  if (treeActive) {
    requestAnimationFrame(() => {
      const cfg = getActiveTreeCfg();
      if (!cfg.view.fitDone) centerFitTree(true, cfg);
      else scheduleTreeTransform(true, cfg);
      drawUpgradeTreeLines(cfg);
    });
  }
}

function toggleUpgradesOverlay(open, silent = false) {
  if (open) { setMenuTab(null); closeAccountModal(true); settingsModal.classList.remove('visible'); }
  upgradesOverlay.classList.toggle('visible', open);
  document.documentElement.classList.toggle('upgrades-active', open);
  document.body.classList.toggle('upgrades-active', open);
  upgradesBtn.classList.toggle('active', open);
  upgradesBtn.setAttribute('aria-expanded', String(open));
  if (!silent) { sfx.unlock(); if (open) sfx.uiOpen(); else sfx.uiClose(); }
  if (open) {
    stopSkinsPreviewLoop();
    treeConfigs.damage.view.fitDone = false;
    treeConfigs.health.view.fitDone = false;
    renderUpgradesTree();
    if (isActiveTreeTab()) {
      requestAnimationFrame(() => {
        const cfg = getActiveTreeCfg();
        centerFitTree(true, cfg);
        drawUpgradeTreeLines(cfg);
      });
    }
  } else {
    syncSkinsPreviewPlayback();
  }
}
const closeUpgradesOverlay = (silent = false) => toggleUpgradesOverlay(false, silent);

export const isUpgradesOverlayOpen = () => Boolean(upgradesOverlay && upgradesOverlay.classList.contains('visible'));

// -----------------------------------------------------------------------------
// Skins Menu, Ship Models, Shield Slot, Live 3D Preview & Main Menu Tabs
// -----------------------------------------------------------------------------
function setSkinsStatus(msg, isError = false) {
  if (!skinsStatusEl) return;
  skinsStatusEl.textContent = msg;
  skinsStatusEl.classList.toggle('error', isError);
}

const isSkinsPreviewVisible = () => Boolean(
  activeMenuTab === 'skins' &&
  panelSkinsEl &&
  panelSkinsEl.classList.contains('visible') &&
  startOverlay &&
  !startOverlay.classList.contains('hidden') &&
  !isUpgradesOverlayOpen() &&
  !document.hidden
);

function stopSkinsPreviewLoop() {
  if (previewRafId) { cancelAnimationFrame(previewRafId); previewRafId = 0; }
  if (previewTimerId) { clearTimeout(previewTimerId); previewTimerId = 0; }
}

function tickSkinsPreview() {
  previewRafId = 0;
  previewTimerId = 0;
  if (!isSkinsPreviewVisible()) return;
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0.001, (now - previewLastMs) * 0.001));
  previewLastMs = now;
  previewElapsed += dt;
  const softGl = renderShipPreviewFrame(dt, previewElapsed, previewDragging);
  if (!isSkinsPreviewVisible()) return;
  if (softGl) previewTimerId = window.setTimeout(tickSkinsPreview, 70);
  else previewRafId = requestAnimationFrame(tickSkinsPreview);
}

function startSkinsPreviewLoop() {
  if (!skinPreviewCanvasEl || !isSkinsPreviewVisible()) return;
  const rig = initShipPreview(skinPreviewCanvasEl);
  if (rig && rig.models && !rig.models.boss4) {
    const b4 = buildShipChassis('boss4', rig.hullMat, rig.skinMats);
    b4.group.visible = false;
    rig.previewShip.add(b4.group);
    rig.models.boss4 = b4;
  }
  syncShipPreview();
  resizeShipPreview();
  if (previewRafId || previewTimerId) return;
  previewLastMs = performance.now();
  tickSkinsPreview();
}

function syncSkinsPreviewPlayback() {
  if (isSkinsPreviewVisible()) startSkinsPreviewLoop();
  else stopSkinsPreviewLoop();
}

function injectSkinsExtensionStyles() {
  if (document.getElementById('voidshot-skins-ext')) return;
  const style = document.createElement('style');
  style.id = 'voidshot-skins-ext';
  style.textContent = `
    #panel-skins { width: min(630px, 95vw); }
    .skins-showcase-row {
      display: flex; align-items: stretch; gap: 10px; margin-bottom: 10px;
    }
    .skin-preview-box {
      position: relative; flex: 1.12 1 255px; min-height: 156px; border-radius: 12px;
      border: 1px solid rgba(56, 189, 248, 0.32);
      background: radial-gradient(circle at 50% 42%, rgba(30, 58, 138, 0.36), rgba(4, 9, 22, 0.94));
      overflow: hidden; box-shadow: inset 0 0 24px rgba(14, 165, 233, 0.14);
    }
    .skin-preview-canvas {
      display: block; width: 100%; height: 156px; touch-action: none; cursor: grab;
    }
    .skin-preview-canvas:active { cursor: grabbing; }
    .skin-preview-hud {
      position: absolute; inset: 7px 9px; pointer-events: none;
      display: flex; flex-direction: column; justify-content: flex-end;
    }
    .skin-preview-bottom {
      display: flex; align-items: center; justify-content: flex-end; gap: 6px;
      font-family: 'Chakra Petch', monospace; font-size: 9px; font-weight: 700;
      letter-spacing: 0.06em; color: rgba(148, 163, 184, 0.82);
    }
    .skin-models-wrap {
      flex: 1 1 235px; display: flex; flex-direction: column; gap: 6px; min-width: 0;
    }
    .skin-models-header {
      font-family: var(--font-display); font-size: 10px; font-weight: 700;
      letter-spacing: 0.1em; color: var(--text-muted); padding-left: 2px;
    }
    .skin-models-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; flex: 1;
    }
    .skin-model-btn {
      display: flex; flex-direction: column; justify-content: space-between; gap: 2px;
      padding: 5px 8px; border-radius: 9px; text-align: left; cursor: pointer;
      touch-action: manipulation; border: 1px solid rgba(148, 189, 255, 0.24);
      background: rgba(15, 23, 42, 0.88); color: #e2e8f0;
      transition: transform 0.1s ease, border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
    }
    .skin-model-btn:first-child { grid-column: 1 / -1; }
    .skin-model-btn:active { transform: scale(0.96); }
    .skin-model-btn.equipped {
      border-color: rgba(56, 189, 248, 0.95); background: rgba(14, 165, 233, 0.24);
      box-shadow: 0 0 12px rgba(56, 189, 248, 0.26);
    }
    .skin-model-btn.unlocked:not(.equipped) {
      border-color: rgba(110, 231, 183, 0.62); background: rgba(6, 78, 59, 0.26);
    }
    .skin-model-btn.affordable {
      border-color: rgba(56, 189, 248, 0.68);
    }
    .skin-model-btn.boss-locked {
      opacity: 0.68; border-color: rgba(148, 163, 184, 0.2); background: rgba(10, 15, 30, 0.72);
    }
    .skin-model-top {
      display: flex; align-items: center; justify-content: space-between; gap: 4px; width: 100%;
    }
    .skin-model-name {
      font-family: var(--font-display); font-size: 11px; font-weight: 700; letter-spacing: 0.05em; color: #f8fafc;
    }
    .skin-model-tag {
      padding: 1px 5px; border-radius: 4px; font-family: 'Chakra Petch', monospace;
      font-size: 9px; font-weight: 700; letter-spacing: 0.04em;
      background: rgba(3, 6, 18, 0.75); border: 1px solid rgba(255, 255, 255, 0.18); color: #cbd5e1;
      white-space: nowrap;
    }
    .skin-model-btn.equipped .skin-model-tag {
      background: rgba(14, 165, 233, 0.9); border-color: #e0f2fe; color: #ffffff;
    }
    .skin-model-btn.unlocked:not(.equipped) .skin-model-tag {
      background: rgba(6, 78, 59, 0.85); border-color: rgba(110, 231, 183, 0.65); color: #d1fae5;
    }
    .skin-model-btn.affordable .skin-model-tag {
      color: #7dd3fc; border-color: rgba(56, 189, 248, 0.55);
    }
    .skin-model-btn.boss-locked .skin-model-tag {
      color: #fca5a5; border-color: rgba(248, 113, 113, 0.35);
    }
    .skin-model-sub {
      font-size: 9px; font-weight: 600; letter-spacing: 0.04em; color: var(--text-muted);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    @media (max-width: 540px) {
      .skins-showcase-row { flex-direction: column; }
      .skin-preview-box, .skin-preview-canvas { min-height: 132px; height: 132px; }
    }
    @media (max-height: 430px) {
      .skin-preview-box, .skin-preview-canvas { min-height: 122px; height: 122px; }
    }
  `;
  document.head.appendChild(style);
}

function buildSkinsPanelExtensions() {
  panelSkinsEl = $('panel-skins');
  if (!panelSkinsEl) return;
  injectSkinsExtensionStyles();

  const headerTitle = panelSkinsEl.querySelector('.menu-panel-title');
  if (headerTitle) headerTitle.textContent = 'SKINS \u2022 COLORS 1,000 \u2022 FRAMES 2,000';

  const slotBtnsWrap = $('skin-slot-btns');
  if (slotBtnsWrap && !slotBtnsWrap.querySelector('[data-skin-slot="shield"]')) {
    const shieldBtn = makeEl('button', 'skin-slot-btn', '', { type: 'button', 'data-skin-slot': 'shield' });
    const dot = makeEl('span', 'skin-slot-dot', '', { id: 'skin-dot-shield' });
    const meta = makeEl('span', 'skin-slot-meta');
    meta.append(
      makeEl('span', 'skin-slot-name', 'SHIELD'),
      makeEl('span', 'skin-slot-color', 'HYPER CYAN', { id: 'skin-label-shield' })
    );
    shieldBtn.append(dot, meta);
    slotBtnsWrap.appendChild(shieldBtn);
    skinShieldSlotBtn = shieldBtn;
  }

  const skinsLayout = panelSkinsEl.querySelector('.skins-layout');
  if (skinsLayout && !panelSkinsEl.querySelector('.skins-showcase-row')) {
    const row = makeEl('div', 'skins-showcase-row');

    const previewBox = makeEl('div', 'skin-preview-box');
    const canvas = makeEl('canvas', 'skin-preview-canvas', '', { id: 'skin-preview-canvas', 'aria-label': 'Interactive 3D Ship Skin Preview' });
    const hud = makeEl('div', 'skin-preview-hud');
    const bottom = makeEl('div', 'skin-preview-bottom');
    bottom.appendChild(makeEl('span', '', 'DRAG TO ROTATE'));
    hud.appendChild(bottom);
    previewBox.append(canvas, hud);
    skinPreviewCanvasEl = canvas;

    // Zero-allocation pointer drag-to-rotate on the live 3D preview canvas
    let dragActive = false, lastX = 0, lastY = 0;
    canvas.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      dragActive = true;
      previewDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragActive) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      setShipPreviewDrag(dx, dy);
    });
    const endDrag = (e) => {
      if (!dragActive) return;
      dragActive = false;
      previewDragging = false;
      if (e && e.pointerId !== undefined) canvas.releasePointerCapture?.(e.pointerId);
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('lostpointercapture', endDrag);

    const modelsWrap = makeEl('div', 'skin-models-wrap');
    modelsWrap.appendChild(makeEl('div', 'skin-models-header', 'SHIP FRAMES (2,000 PTS)'));
    skinModelGridEl = makeEl('div', 'skin-models-grid', '', { id: 'skin-models-grid', role: 'group', 'aria-label': 'Ship 3D Frame Skins' });
    modelsWrap.appendChild(skinModelGridEl);

    row.append(previewBox, modelsWrap);
    panelSkinsEl.insertBefore(row, skinsLayout);
  }
}

function renderShipModelGrid() {
  if (!skinModelGridEl) return;
  const ownedSet = new Set(playerSkins.unlockedModels || [DEFAULT_SHIP_MODEL_ID]);
  const equippedId = playerSkins.equippedModel || DEFAULT_SHIP_MODEL_ID;
  skinModelGridEl.innerHTML = '';

  for (let i = 0; i < SHIP_MODEL_SKINS.length; i++) {
    const model = SHIP_MODEL_SKINS[i];
    const owned = ownedSet.has(model.id);
    const equipped = equippedId === model.id;
    const bossReady = model.requiredBoss === null || isBossDefeated(model.requiredBoss);
    const canAfford = bossReady && !owned && (debugHax.infPoints || playerStats.totalPoints >= model.cost);

    const cls = `skin-model-btn${equipped ? ' equipped' : owned ? ' unlocked' : !bossReady ? ' boss-locked' : canAfford ? ' affordable' : ''}`;
    const tagTxt = equipped ? 'ON' : owned ? 'EQUIP' : !bossReady ? 'LOCKED' : `${model.cost.toLocaleString()}`;
    const subTxt = !bossReady
      ? `DEFEAT BOSS #${model.requiredBoss}`
      : equipped ? 'ACTIVE FRAME' : owned ? 'TAP TO EQUIP' : canAfford ? 'BUY 2,000 PTS' : 'NEED 2,000 PTS';

    const btn = makeEl('button', cls, '', {
      type: 'button',
      title: !bossReady ? `Defeat Boss #${model.requiredBoss} to unlock ${model.fullName}` : model.desc,
      'aria-pressed': String(equipped)
    });
    const top = makeEl('div', 'skin-model-top');
    top.append(makeEl('span', 'skin-model-name', model.name), makeEl('span', 'skin-model-tag', tagTxt));
    btn.append(top, makeEl('span', 'skin-model-sub', subTxt));

    btn.addEventListener('click', () => {
      sfx.unlock();
      if (owned) {
        if (playerSkins.equippedModel !== model.id) {
          playerSkins.equippedModel = model.id;
          applyEquippedSkinsToShip();
          persistLocalProgress();
          syncAccountProgress();
        }
        sfx.skinSelect();
        setSkinsStatus(`${model.fullName.toUpperCase()} EQUIPPED`);
        renderSkinsTab();
        return;
      }
      if (!bossReady) {
        sfx.upgradeDeny();
        setSkinsStatus(`Defeat Boss #${model.requiredBoss} first to unlock ${model.fullName}!`, true);
        return;
      }
      if (!debugHax.infPoints && playerStats.totalPoints < model.cost) {
        sfx.upgradeDeny();
        setSkinsStatus(`Need ${model.cost.toLocaleString()} pts to unlock ${model.fullName}`, true);
        return;
      }
      if (!debugHax.infPoints) playerStats.totalPoints -= model.cost;
      if (!playerSkins.unlockedModels.includes(model.id)) playerSkins.unlockedModels.push(model.id);
      playerSkins.equippedModel = model.id;
      applyEquippedSkinsToShip();
      persistLocalProgress();
      syncAccountProgress();
      renderPointsDisplays();
      renderStatsTab();
      renderUpgradesTree();
      sfx.skinBuy();
      setSkinsStatus(`Unlocked & equipped ${model.fullName}!`);
      renderSkinsTab();
    });

    skinModelGridEl.appendChild(btn);
  }
}

export function renderSkinsTab() {
  if (!skinPaletteGridEl) return;
  const shieldUnlocked = getPlayerMaxShield() > 0 && (playerUpgrades.shield || 0) > 0;
  if (skinShieldSlotBtn) {
    skinShieldSlotBtn.style.display = shieldUnlocked ? 'flex' : 'none';
    skinShieldSlotBtn.disabled = !shieldUnlocked;
  }
  if (!shieldUnlocked && activeSkinSlot === 'shield') {
    activeSkinSlot = 'primary';
  }

  for (const slot of SKIN_SLOTS) {
    const c = SKIN_BY_ID[playerSkins.equipped[slot]] || SKIN_BY_ID[SKIN_DEFAULT_IDS[slot]];
    if (skinSlotDots[slot]) skinSlotDots[slot].style.background = c.css;
    if (skinSlotLabels[slot]) skinSlotLabels[slot].textContent = c.name.toUpperCase();
  }
  skinSlotBtns.forEach((btn) => {
    const active = btn.dataset.skinSlot === activeSkinSlot;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  renderShipModelGrid();
  syncShipPreview();

  const unlockedSet = new Set(playerSkins.unlocked[activeSkinSlot] || [SKIN_DEFAULT_IDS[activeSkinSlot]]);
  const equippedId = playerSkins.equipped[activeSkinSlot];
  const slotName = activeSkinSlot.toUpperCase();
  skinPaletteGridEl.innerHTML = '';

  for (let i = 0; i < SKIN_PALETTE.length; i++) {
    const col = SKIN_PALETTE[i];
    const unlocked = unlockedSet.has(col.id);
    const equipped = equippedId === col.id;
    const btn = makeEl('button', `skin-swatch${equipped ? ' equipped' : (unlocked ? ' unlocked' : '')}`, '', {
      type: 'button',
      title: unlocked ? `${col.name} (${slotName})` : `Unlock ${col.name} for ${slotName} (${SKIN_COST.toLocaleString()} pts)`,
      'aria-label': unlocked ? `${col.name}, ${equipped ? 'Equipped' : 'Unlocked'} for ${slotName}` : `Unlock ${col.name} for ${slotName} for ${SKIN_COST} points`,
      'aria-pressed': String(equipped)
    });
    btn.style.background = col.css;
    btn.appendChild(makeEl('span', 'skin-swatch-badge', equipped ? 'ON' : (unlocked ? '\u2713' : '1,000')));
    btn.addEventListener('click', () => {
      sfx.unlock();
      if (unlocked) {
        if (playerSkins.equipped[activeSkinSlot] !== col.id) {
          playerSkins.equipped[activeSkinSlot] = col.id;
          applyEquippedSkinsToShip();
          persistLocalProgress();
          syncAccountProgress();
        }
        sfx.skinSelect();
        setSkinsStatus(`${slotName}: ${col.name.toUpperCase()} EQUIPPED`);
        renderSkinsTab();
        return;
      }
      if (!debugHax.infPoints && playerStats.totalPoints < SKIN_COST) {
        sfx.upgradeDeny();
        setSkinsStatus(`Need ${SKIN_COST.toLocaleString()} pts to unlock ${col.name} (${slotName})`, true);
        return;
      }
      if (!debugHax.infPoints) playerStats.totalPoints -= SKIN_COST;
      if (!playerSkins.unlocked[activeSkinSlot].includes(col.id)) playerSkins.unlocked[activeSkinSlot].push(col.id);
      playerSkins.equipped[activeSkinSlot] = col.id;
      applyEquippedSkinsToShip();
      persistLocalProgress();
      syncAccountProgress();
      renderPointsDisplays();
      renderStatsTab();
      renderUpgradesTree();
      sfx.skinBuy();
      setSkinsStatus(`Unlocked & equipped ${col.name} for ${slotName}!`);
      renderSkinsTab();
    });
    skinPaletteGridEl.appendChild(btn);
  }
}

function setMenuTab(tabName) {
  activeMenuTab = activeMenuTab === tabName ? null : tabName;
  Object.entries(MENU_TABS).forEach(([key, entry]) => {
    const active = activeMenuTab === key;
    entry.btn.classList.toggle('active', active);
    entry.btn.setAttribute('aria-selected', String(active));
    entry.panel.classList.toggle('visible', active);
    if (active && entry.onOpen) entry.onOpen();
  });
  syncSkinsPreviewPlayback();
}

// -----------------------------------------------------------------------------
// Wave Banner, Mobile Landscape Lock, Dirty-Checked HUDs & Performance Stats
// -----------------------------------------------------------------------------
let waveBannerTimeout = 0;
export function showWaveBanner(text) {
  if (!waveBannerEl) return;
  waveBannerEl.textContent = text;
  waveBannerEl.classList.add('visible');
  clearTimeout(waveBannerTimeout);
  waveBannerTimeout = window.setTimeout(() => waveBannerEl.classList.remove('visible'), 1850);
}

export function updateScreenBounds() {
  const viewWidth = window.innerWidth;
  const viewHeight = Math.max(1, window.innerHeight);
  _rt.setViewportSize(viewWidth, viewHeight);
  const state = _rt.getState();
  const hasFine = Boolean(window.matchMedia?.('(pointer: fine)').matches);
  const hasCoarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  state.isPortrait = viewHeight > viewWidth && !hasFine && (hasCoarse || viewWidth <= 768);
  rotateOverlay.classList.toggle('force-portrait', state.isPortrait);

  const camera = _rt.camera;
  const renderer = _rt.renderer;
  camera.aspect = viewWidth / viewHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(_rt.getTargetDpr());
  renderer.setSize(viewWidth, viewHeight, false);

  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * CAMERA_POSITION[2];
  const halfW = halfH * camera.aspect;
  state.baseBoundsX = Math.max(3.2, halfW * 0.76) * PLAY_AREA_SCALE;
  state.baseBoundsY = Math.max(2.0, halfH * 0.68) * PLAY_AREA_SCALE;
  const areaScale = state.playAreaScale || 1.0;
  state.boundsX = state.baseBoundsX * areaScale;
  state.boundsY = state.baseBoundsY * areaScale;
}

const _hudCache = { hp: -1, maxHp: -1, low: null, shield: -1, maxShield: -1, shieldVis: null, shieldDep: null, score: -1, mult: -1, bossRound: null, mode: '' };
export function syncHUD() {
  if (!shieldFillEl) return;
  const state = _rt.getState();
  const hp = Math.max(0, Math.round(state.hp * 10) / 10);
  const maxHp = state.maxHp;
  if (hp !== _hudCache.hp || maxHp !== _hudCache.maxHp) {
    const ratio = hp / Math.max(1, maxHp);
    const isLow = ratio <= 0.35;
    shieldFillEl.style.transform = `scaleX(${ratio})`;
    if (isLow !== _hudCache.low) { shieldFillEl.classList.toggle('low', isLow); _hudCache.low = isLow; }
    shieldTextEl.textContent = `${Number.isInteger(hp) ? hp : hp.toFixed(1)} / ${maxHp}`;
    if (maxHp !== _hudCache.maxHp) { healthTrackEl.setAttribute('aria-valuemax', String(maxHp)); _hudCache.maxHp = maxHp; }
    healthTrackEl.setAttribute('aria-valuenow', String(hp));
    _hudCache.hp = hp;
  }
  const maxShield = state.maxShield;
  const showShield = maxShield > 0;
  if (showShield !== _hudCache.shieldVis) {
    hudShieldStatEl.style.display = showShield ? 'flex' : 'none';
    _hudCache.shieldVis = showShield;
  }
  if (showShield) {
    const sh = Math.max(0, Math.round(state.shield * 10) / 10);
    if (sh !== _hudCache.shield || maxShield !== _hudCache.maxShield) {
      const sRatio = sh / Math.max(0.1, maxShield);
      const depleted = sh <= 0.01;
      energyShieldFillEl.style.transform = `scaleX(${sRatio})`;
      if (depleted !== _hudCache.shieldDep) { energyShieldFillEl.classList.toggle('depleted', depleted); _hudCache.shieldDep = depleted; }
      energyShieldTextEl.textContent = `${sh.toFixed(1)} / ${maxShield.toFixed(1)}`;
      if (maxShield !== _hudCache.maxShield) { energyShieldTrackEl.setAttribute('aria-valuemax', String(maxShield)); _hudCache.maxShield = maxShield; }
      energyShieldTrackEl.setAttribute('aria-valuenow', String(sh));
      _hudCache.shield = sh;
    }
  }
  if (state.score !== _hudCache.score) {
    scoreValueEl.textContent = state.score.toLocaleString();
    _hudCache.score = state.score;
  }
  const mult = getScoreMultiplier(state.wave);
  if (mult !== _hudCache.mult) {
    scoreMultEl.style.display = mult > 1 ? 'inline-block' : 'none';
    if (mult > 1) scoreMultEl.textContent = `${mult}x`;
    _hudCache.mult = mult;
  }
  const bossRound = state.isBossWave || state.isStormWave;
  const modeKey = state.isBossWave ? 'BOSS WAVE' : (state.isStormWave ? 'BOSS ROUND' : String(state.wave));
  if (bossRound !== _hudCache.bossRound) {
    waveLabelEl.style.display = bossRound ? 'none' : '';
    waveValueEl.classList.toggle('boss-round', bossRound);
    _hudCache.bossRound = bossRound;
  }
  if (modeKey !== _hudCache.mode) {
    waveValueEl.textContent = modeKey;
    _hudCache.mode = modeKey;
  }
}

const _bossHudCache = { hp: -1, maxHp: -1 };
export function syncBossHUD() {
  if (!bossHpFillEl) return;
  const hp = Math.max(0, boss.hp);
  const displayHp = Math.round(hp * 10) / 10;
  if (displayHp === _bossHudCache.hp && boss.maxHp === _bossHudCache.maxHp) return;
  bossHpFillEl.style.transform = `scaleX(${hp / boss.maxHp})`;
  bossHpTextEl.textContent = `${Number.isInteger(displayHp) ? displayHp : displayHp.toFixed(1)} / ${boss.maxHp}`;
  bossHudEl.setAttribute('aria-valuenow', String(displayHp));
  if (boss.maxHp !== _bossHudCache.maxHp) {
    bossHudEl.setAttribute('aria-valuemax', String(boss.maxHp));
    _bossHudCache.maxHp = boss.maxHp;
  }
  _bossHudCache.hp = displayHp;
}

const _stormHudCache = { tenth: -1, pct: -1, qRatio: -1 };
export function syncStormHUD() {
  if (!stormFillEl) return;
  const state = _rt.getState();
  const rem = Math.max(0, state.stormTimer);
  const ratio = state.stormDuration > 0 ? rem / state.stormDuration : 0;
  const qRatio = Math.round(ratio * 1000) * 0.001;
  if (qRatio !== _stormHudCache.qRatio) {
    stormFillEl.style.transform = `scaleX(${ratio})`;
    _stormHudCache.qRatio = qRatio;
  }
  const tenth = Math.round(rem * 10);
  if (tenth !== _stormHudCache.tenth) {
    stormTimeTextEl.textContent = `${(tenth * 0.1).toFixed(1)}s`;
    _stormHudCache.tenth = tenth;
  }
  const pct = Math.round(ratio * 100);
  if (pct !== _stormHudCache.pct) {
    stormHudEl.setAttribute('aria-valuenow', String(pct));
    _stormHudCache.pct = pct;
  }
}

let perfAccumSec = 0, perfFrameCount = 0, perfHudVisible = false;
export function updatePerfStats(rawDt, upgradesOpen) {
  if (!perfStatsHud) return;
  const state = _rt.getState();
  const show = userSettings.perfStats && state.started && !state.paused && !state.gameOver && !upgradesOpen && !state.isPortrait && !document.hidden;
  if (!show) {
    if (perfHudVisible) { perfStatsHud.classList.remove('visible'); perfHudVisible = false; }
    perfAccumSec = 0; perfFrameCount = 0;
    return;
  }
  if (!perfHudVisible) { perfStatsHud.classList.add('visible'); perfHudVisible = true; }
  perfAccumSec += rawDt;
  perfFrameCount++;
  if (perfAccumSec >= 0.25) {
    const fps = Math.round(perfFrameCount / Math.max(0.001, perfAccumSec));
    const ms = (perfAccumSec * 1000) / perfFrameCount;
    let ent = activePlayerLaserCount + (boss.active ? 1 : 0);
    for (let i = 0; i < METEOR_POOL_SIZE; i++) if (meteors[i].active) ent++;
    for (let i = 0; i < RED_SHIP_POOL; i++) if (redShips[i].active) ent++;
    for (let i = 0; i < MINION_POOL_SIZE; i++) if (minions[i].active) ent++;
    const eItems = enemyLasers.items;
    for (let i = 0; i < ENEMY_LASER_POOL; i++) if (eItems[i].active) ent++;
    const sItems = scatterShots.items;
    for (let i = 0; i < SCATTER_POOL_SIZE; i++) if (sItems[i].active) ent++;
    perfFpsVal.textContent = `${fps} FPS`;
    perfMsVal.textContent = `${ms.toFixed(1)} ms`;
    perfEntVal.textContent = `${ent} ENT`;
    perfAccumSec = 0; perfFrameCount = 0;
  }
}

// -----------------------------------------------------------------------------
// Session Reset, Pause, Game Over, Return to Menu & Fullscreen Handlers
// -----------------------------------------------------------------------------
function resetSharedSession(started, starSpeedFactor, waveNum) {
  const state = _rt.getState();
  const startMaxHp = getPlayerMaxHp(), startMaxShield = getPlayerMaxShield();
  const baseBX = state.baseBoundsX || (7.5 * PLAY_AREA_SCALE);
  const baseBY = state.baseBoundsY || (4.0 * PLAY_AREA_SCALE);
  Object.assign(state, {
    started, paused: false, score: 0, wave: waveNum, isBossWave: false, isStormWave: false,
    bossesDefeatedCount: started ? Math.floor(Math.max(0, waveNum) / 10) : 0,
    playAreaScale: 1.0, baseBoundsX: baseBX, baseBoundsY: baseBY, boundsX: baseBX, boundsY: baseBY,
    hp: startMaxHp, maxHp: startMaxHp, shield: startMaxShield, maxShield: startMaxShield, shieldRegenDelay: 0, timeSinceLastHit: SHIELD_RECHARGE_DELAY,
    gameOver: false, runBanked: false, infPointsUsedInRun: started && debugHax.infPoints,
    shipX: 0, shipY: 0, velX: 0, velY: 0, invulnTimer: 0, shakeTimer: 0,
    meteorTimer: started ? 0.8 : 0.9, fireCooldown: 0, heat: 0, heatCoolDelayTimer: 0,
    overheated: false, overheatTimer: 0, heatWarned: false, lockTarget: null, lockTime: 0, lockGrace: 0, autoLockTarget: null, prevLockTarget: null,
    waveTotalEnemies: 1, waveSpawned: 0, waveSmallSpawned: 0, waveClearedCount: 0,
    waveSpawnTimer: 0.6, waveBreakTimer: 0, stormTimer: 0, stormDuration: 0, starSpeedFactor
  });
  if (_rt.camera) {
    _rt.camera.position.set(...CAMERA_POSITION);
  }
  sfx.setPausedDuck(false);
  resetPlayerSessionVisuals(startMaxHp);
  clearAllEntities(true);
  pauseOverlay.classList.remove('visible'); gameoverOverlay.classList.remove('visible');
  document.body.classList.remove('paused-active', 'gameover-active');
  updateHeatMeterVisual();
}

export function resetGame(startWave = 1, bossMode = 0) {
  resetSharedSession(true, 1.0, startWave);
  updateAimReticleState();
  if (bossMode === 'storm') startStormWave();
  else if (bossMode) startBossWave(bossMode === true ? 1 : bossMode);
  else setupWave(startWave);
}

export function pauseGame() {
  const state = _rt.getState();
  if (!state.started || state.gameOver || state.paused) return;
  state.paused = true;
  releaseAllInputs();
  flushLocalProgressSave();
  document.body.classList.add('paused-active');
  pauseOverlay.classList.add('visible');
  updateAimReticleState();
  sfx.pauseCue(true); sfx.setPausedDuck(true);
}

export function resumeGame(e) {
  const state = _rt.getState();
  if (!state.paused) return;
  sfx.unlock();
  if (e && (e.clientX || e.clientY)) updateMousePosition(e.clientX, e.clientY);
  state.paused = false; state.fireCooldown = Math.max(state.fireCooldown, 0.14);
  _rt.onResumeTick();
  document.body.classList.remove('paused-active');
  pauseOverlay.classList.remove('visible');
  updateAimReticleState();
  sfx.pauseCue(false); sfx.setPausedDuck(false);
}

export function returnToMenu() {
  flushLocalProgressSave();
  resetSharedSession(false, 0.65, 1);
  clearKeys(); clearTimeout(waveBannerTimeout);
  waveBannerEl.classList.remove('visible');
  syncHUD(); closeUpgradesOverlay(true); setMenuTab(null); refreshAllProgressUI();
  document.body.classList.add('menu-active');
  startOverlay.classList.remove('hidden');
  updateAimReticleState();
}

export function showGameOverUI() {
  const state = _rt.getState();
  sfx.gameOver();
  state.gameOver = true; releaseAllInputs(); shipRoot.visible = false;
  bossHudEl.classList.remove('visible'); stormHudEl.classList.remove('visible');
  finalizeRunStats();
  finalScoreEl.textContent = state.score.toLocaleString();
  finalWavePrefixEl.textContent = (state.isBossWave || state.isStormWave) ? '' : 'Wave ';
  finalWaveEl.textContent = state.isBossWave ? 'Boss Wave' : (state.isStormWave ? 'Meteor Storm' : String(state.wave));
  document.body.classList.add('gameover-active'); gameoverOverlay.classList.add('visible'); updateAimReticleState();
}

export function handleUiEscape() {
  const state = _rt.getState();
  if (resetConfirmModal.classList.contains('visible')) { closeResetConfirmModal(); return true; }
  if (settingsModal.classList.contains('visible')) { settingsModal.classList.remove('visible'); return true; }
  if (accountModal.classList.contains('visible')) { closeAccountModal(); return true; }
  if (!state.started && upgradesOverlay.classList.contains('visible')) { closeUpgradesOverlay(); return true; }
  return false;
}

const getFullscreenElement = () =>
  document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || null;

function syncFullscreenIcon() {
  if (!fullscreenBtn) return;
  const active = Boolean(getFullscreenElement());
  fullscreenBtn.setAttribute('aria-pressed', String(active));
  fsEnterIcon.style.display = active ? 'none' : 'block';
  fsExitIcon.style.display = active ? 'block' : 'none';
}

const callFirstMethod = (target, names) => {
  for (const name of names) {
    if (typeof target[name] === 'function') { Promise.resolve(target[name]()).catch(() => {}); return; }
  }
};

// -----------------------------------------------------------------------------
// UI Initialization
// -----------------------------------------------------------------------------
let _uiInitialized = false;

export function initUiModule(hooks) {
  if (hooks && typeof hooks === 'object') Object.assign(_rt, hooks);
  if (_uiInitialized) return;
  _uiInitialized = true;

  window.addEventListener('touchstart', markUiTouchTime, { capture: true, passive: true });
  window.addEventListener('touchmove', markUiTouchTime, { capture: true, passive: true });
  window.addEventListener('touchend', markUiTouchTime, { capture: true, passive: true });

  startOverlay = $('start-overlay'); menuPointsValueEl = $('menu-points-value'); upgradesPointsValueEl = $('upgrades-points-value');
  checkpointListEl = $('checkpoint-list');
  statEls = {
    mostPoints: $('stat-most-points'), mostWaves: $('stat-most-waves'),
    totalEnemies: $('stat-total-enemies'), totalBosses: $('stat-total-bosses'), totalPoints: $('stat-total-points')
  };
  healthTrackEl = $('health-track'); shieldFillEl = $('shield-fill'); shieldTextEl = $('shield-text');
  hudShieldStatEl = $('hud-shield-stat'); energyShieldTrackEl = $('energy-shield-track'); energyShieldFillEl = $('energy-shield-fill'); energyShieldTextEl = $('energy-shield-text');
  scoreValueEl = $('score-value'); scoreMultEl = $('score-mult');
  waveLabelEl = $('wave-label'); waveValueEl = $('wave-value');
  bossHudEl = $('boss-hud'); bossHpFillEl = $('boss-hp-fill'); bossHpTextEl = $('boss-hp-text');
  stormHudEl = $('storm-hud'); stormFillEl = $('storm-fill'); stormTimeTextEl = $('storm-time-text');
  waveBannerEl = $('wave-banner'); pauseOverlay = $('pause-overlay'); gameoverOverlay = $('gameover-overlay');
  finalScoreEl = $('final-score'); finalWavePrefixEl = $('final-wave-prefix'); finalWaveEl = $('final-wave');
  rotateOverlay = $('rotate-overlay');
  pauseBtn = $('pause-btn');

  // Account Modal
  accountBtn = $('account-btn'); accountModal = $('account-modal');
  accountAuthView = $('account-auth-view'); accountLoggedView = $('account-logged-view');
  accountModeLoginBtn = $('account-mode-login'); accountModeSignupBtn = $('account-mode-signup');
  accountForm = $('account-form'); accountTagInput = $('account-tag');
  accountDisplayField = $('account-display-field'); accountUsernameInput = $('account-username');
  accountPasswordInput = $('account-password'); accountStatusEl = $('account-status'); accountSubmitBtn = $('account-submit-btn');
  accountUserNameEl = $('account-user-name'); accountUserTagEl = $('account-user-tag');
  accountEditForm = $('account-edit-form'); accountEditNameInput = $('account-edit-name');
  accountSaveNameBtn = $('account-save-name-btn'); accountEditStatusEl = $('account-edit-status');

  accountBtn.addEventListener('click', () => toggleAccountModal(true));
  $('account-close-btn').addEventListener('click', () => closeAccountModal(false));
  accountModal.addEventListener('click', (e) => { if (e.target === accountModal) closeAccountModal(false); });
  accountModeLoginBtn.addEventListener('click', () => { sfx.unlock(); sfx.uiTab(); setAccountMode('login'); });
  accountModeSignupBtn.addEventListener('click', () => { sfx.unlock(); sfx.uiTab(); setAccountMode('signup'); });

  accountEditForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    sfx.unlock();
    if (!currentAccount) return;
    const cleanPreview = sanitizeDisplayName(accountEditNameInput.value);
    accountEditNameInput.value = cleanPreview;
    accountSaveNameBtn.disabled = true;
    if (cleanPreview && cleanPreview !== currentAccount.displayName) {
      setAccountStatus('Saving display name...', false, accountEditStatusEl);
    }
    try {
      const result = await updateAccountDisplayName(cleanPreview);
      if (!result.ok) {
        if (result.reason === 'empty') { sfx.accountError(); return setAccountStatus('Please enter a display name', true, accountEditStatusEl); }
        if (result.reason === 'unchanged') { sfx.uiClick(); return setAccountStatus('That is already your display name', false, accountEditStatusEl); }
        return;
      }
      renderAccountUI();
      sfx.accountSuccess();
      setAccountStatus('Display name updated!', false, accountEditStatusEl);
    } catch {
      sfx.accountError();
      setAccountStatus('Connection error — please try again', true, accountEditStatusEl);
    } finally {
      accountSaveNameBtn.disabled = false;
    }
  });

  $('account-logout-btn').addEventListener('click', () => {
    sfx.unlock(); sfx.uiClick();
    logoutAccountSession();
    refreshAllProgressUI();
    renderAccountUI();
    setAccountMode('login');
    setAccountStatus('', false, accountEditStatusEl);
    accountTagInput.value = accountUsernameInput.value = accountPasswordInput.value = accountEditNameInput.value = '';
  });

  accountForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    sfx.unlock();
    const check = validateAccountCredentials(accountMode, accountTagInput.value, accountUsernameInput.value, accountPasswordInput.value);
    if (accountMode === 'signup' && check.cleanTag !== undefined) {
      accountTagInput.value = check.cleanTag;
      accountUsernameInput.value = check.displayName;
    }
    if (!check.ok) { sfx.accountError(); return setAccountStatus(check.error, true); }

    accountSubmitBtn.disabled = true;
    setAccountStatus(accountMode === 'signup' ? 'Creating account...' : 'Logging in...');
    try {
      const res = await authenticateAccount(accountMode, check);
      if (!res.ok) { sfx.accountError(); return setAccountStatus(res.error, true); }
      finishAccountSession(res.accountId, res.tag, res.displayName, res.progress);
    } catch {
      sfx.accountError();
      setAccountStatus('Connection error — please try again', true);
    } finally {
      accountSubmitBtn.disabled = false;
    }
  });

  renderAccountUI();

  // Settings & Debug Hax Modal
  settingsBtn = $('settings-btn'); settingsModal = $('settings-modal');
  settingsTabGeneral = $('settings-tab-general'); settingsTabDebug = $('settings-tab-debug');
  settingsPanelGeneral = $('settings-panel-general'); settingsPanelDebug = $('settings-panel-debug');
  settingSensRange = $('setting-sens-range'); settingSensVal = $('setting-sens-val');
  settingInvertYToggle = $('setting-inverty-toggle');
  settingJoySizeRange = $('setting-joysize-range'); settingJoySizeVal = $('setting-joysize-val');
  settingJoyOpacityRange = $('setting-joyopacity-range'); settingJoyOpacityVal = $('setting-joyopacity-val');
  gfxPillBtns = document.querySelectorAll('#setting-gfx-pills [data-gfx]');
  settingPerfToggle = $('setting-perf-toggle');
  reticleStyleBtns = document.querySelectorAll('#setting-reticle-styles [data-rstyle]');
  settingReticleHue = $('setting-reticle-hue'); settingReticleHueVal = $('setting-reticle-hue-val'); settingReticlePreview = $('setting-reticle-preview');
  audioSliders = [
    [$('setting-vol-master'), $('setting-vol-master-val'), 'masterVol'],
    [$('setting-vol-laser'), $('setting-vol-laser-val'), 'laserVol'],
    [$('setting-vol-impact'), $('setting-vol-impact-val'), 'impactVol'],
    [$('setting-vol-ui'), $('setting-vol-ui-val'), 'uiVol'],
    [$('setting-vol-music'), $('setting-vol-music-val'), 'musicVol']
  ];
  perfStatsHud = $('perf-stats-hud'); perfFpsVal = $('perf-fps-val'); perfMsVal = $('perf-ms-val'); perfEntVal = $('perf-ent-val');

  debugToggles = [
    [$('debug-anylevel-toggle'), 'anyLevel', () => renderCheckpointTab()],
    [$('debug-immortal-toggle'), 'immortality'],
    [$('debug-noheat-toggle'), 'noOverheat', (on) => {
      const state = _rt.getState();
      if (on) { state.overheated = false; state.overheatTimer = 0; state.heat = 0; updateHeatMeterVisual(); updateAimReticleState(); }
    }],
    [$('debug-onehit-toggle'), 'oneHitKill'],
    [$('debug-infpoints-toggle'), 'infPoints', (on) => {
      const state = _rt.getState();
      if (on && state.started && !state.gameOver) state.infPointsUsedInRun = true;
      renderPointsDisplays();
      renderUpgradesTree();
      renderSkinsTab();
    }]
  ];

  settingsBtn.addEventListener('click', () => {
    sfx.unlock(); sfx.uiOpen();
    syncSettingsUI();
    syncDebugButtons();
    $('setting-reset-status').textContent = '';
    settingsModal.classList.add('visible');
  });
  $('settings-close-btn').addEventListener('click', () => { sfx.unlock(); sfx.uiClose(); settingsModal.classList.remove('visible'); });
  settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) { sfx.unlock(); sfx.uiClose(); settingsModal.classList.remove('visible'); } });
  settingsTabGeneral.addEventListener('click', () => { sfx.unlock(); sfx.uiTab(); setSettingsTab('general'); });
  settingsTabDebug.addEventListener('click', () => { sfx.unlock(); sfx.uiTab(); setSettingsTab('debug'); });

  settingSensRange.addEventListener('input', () => { sfx.unlock(); sfx.uiSlider(); userSettings.aimSensitivity = Number(settingSensRange.value) || 100; applyUserSettings(); });
  settingInvertYToggle.addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); userSettings.invertJoyY = !userSettings.invertJoyY; applyUserSettings(); });
  settingJoySizeRange.addEventListener('input', () => { sfx.unlock(); sfx.uiSlider(); userSettings.joystickSize = Number(settingJoySizeRange.value) || 100; applyUserSettings(); });
  settingJoyOpacityRange.addEventListener('input', () => { sfx.unlock(); sfx.uiSlider(); userSettings.joystickOpacity = Number(settingJoyOpacityRange.value) || 86; applyUserSettings(); });
  gfxPillBtns.forEach((btn) => btn.addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); userSettings.graphics = btn.dataset.gfx || 'normal'; applyUserSettings(); }));
  settingPerfToggle.addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); userSettings.perfStats = !userSettings.perfStats; applyUserSettings(); });
  reticleStyleBtns.forEach((btn) => btn.addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); userSettings.reticleStyle = btn.dataset.rstyle || 'classic'; applyUserSettings(); }));
  settingReticleHue.addEventListener('input', () => {
    sfx.unlock(); sfx.uiSlider();
    userSettings.reticleHue = Math.max(0, Math.min(360, Number(settingReticleHue.value) || 0));
    applyUserSettings();
  });
  for (const [rangeEl, , key] of audioSliders) {
    rangeEl.addEventListener('input', () => { sfx.unlock(); userSettings[key] = Number(rangeEl.value); applyUserSettings(); sfx.uiSlider(); });
  }

  resetConfirmModal = $('reset-confirm-modal');
  resetConfirmScopeEl = $('reset-confirm-scope'); resetConfirmStatusEl = $('reset-confirm-status');
  resetCancelBtn = $('reset-cancel-btn'); resetConfirmBtn = $('reset-confirm-btn'); resetConfirmCloseBtn = $('reset-confirm-close-btn');
  settingResetStatusEl = $('setting-reset-status');

  $('setting-reset-progress-btn').addEventListener('click', () => {
    sfx.unlock(); sfx.uiOpen();
    settingResetStatusEl.textContent = '';
    openResetConfirmModal();
  });
  resetCancelBtn.addEventListener('click', () => closeResetConfirmModal(false));
  resetConfirmCloseBtn.addEventListener('click', () => closeResetConfirmModal(false));
  resetConfirmModal.addEventListener('click', (e) => { if (e.target === resetConfirmModal) closeResetConfirmModal(false); });
  resetConfirmBtn.addEventListener('click', async () => {
    if (resetInFlight) return;
    sfx.unlock();
    resetInFlight = true;
    resetConfirmBtn.disabled = resetCancelBtn.disabled = resetConfirmCloseBtn.disabled = true;
    setAccountStatus(currentAccount ? 'Resetting local & cloud progress...' : 'Resetting progress...', false, resetConfirmStatusEl);
    try {
      await resetAllProgress();
      resetInFlight = false;
      resetConfirmBtn.disabled = resetCancelBtn.disabled = resetConfirmCloseBtn.disabled = false;
      closeResetConfirmModal(true);
      sfx.resetProgress();
      settingResetStatusEl.textContent = currentAccount
        ? 'All progress reset and synced to cloud.'
        : 'All progress reset to starting state.';
    } catch {
      resetInFlight = false;
      resetConfirmBtn.disabled = resetCancelBtn.disabled = resetConfirmCloseBtn.disabled = false;
      sfx.accountError();
      setAccountStatus('Local progress reset, but cloud sync failed — retry while online.', true, resetConfirmStatusEl);
    }
  });

  for (const [el, key, onChange] of debugToggles) {
    el.addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); const on = (debugHax[key] = !debugHax[key]); syncDebugButtons(); if (onChange) onChange(on); });
  }
  syncSettingsUI();
  syncDebugButtons();

  pullRemoteAccountProgress();

  // Upgrades Overlay & Tree Stage
  upgradesOverlay = $('upgrades-overlay'); upgradesBtn = $('tab-upgrades-btn'); upgradesBackBtn = $('upgrades-back-btn');
  upgradeSubtabBtns = document.querySelectorAll('.upgrade-subtab-btn');
  upgradeSubpanels = {
    damage: $('upgrade-panel-damage'), points: $('upgrade-panel-points'),
    health: $('upgrade-panel-health'), utilities: $('upgrade-panel-utilities')
  };
  upgradesStage = upgradesOverlay.querySelector('.upgrades-stage');
  upgradeTreeDamageBoard = $('upgrade-tree-damage'); upgradeLinesDamageSvg = $('upgrade-lines-damage'); upgradeNodesDamageEl = $('upgrade-nodes-damage');
  upgradeTreeHealthBoard = $('upgrade-tree-health'); upgradeLinesHealthSvg = $('upgrade-lines-health'); upgradeNodesHealthEl = $('upgrade-nodes-health');
  upgradesZoomControls = $('upgrades-zoom-controls'); upgradesZoomOutBtn = $('upgrades-zoom-out'); upgradesZoomFitBtn = $('upgrades-zoom-fit'); upgradesZoomInBtn = $('upgrades-zoom-in');

  treeConfigs = {
    damage: {
      tree: DAMAGE_UPGRADE_TREE,
      panel: upgradeSubpanels.damage,
      board: upgradeTreeDamageBoard,
      svg: upgradeLinesDamageSvg,
      nodesEl: upgradeNodesDamageEl,
      view: { zoom: 0.72, panX: 0, panY: 0, natW: 0, natH: 0, fitDone: false }
    },
    health: {
      tree: HEALTH_UPGRADE_TREE,
      panel: upgradeSubpanels.health,
      board: upgradeTreeHealthBoard,
      svg: upgradeLinesHealthSvg,
      nodesEl: upgradeNodesHealthEl,
      view: { zoom: 0.85, panX: 0, panY: 0, natW: 0, natH: 0, fitDone: false }
    }
  };

  upgradeSubtabBtns.forEach((btn) => btn.addEventListener('click', () => { sfx.unlock(); sfx.uiTab(); setUpgradeSubTab(btn.dataset.upgradeTab); }));

  // Zero-reflow transform pan/zoom for Upgrade Tree stages (lag-free mobile touch & mouse wheel)
  (() => {
    let mouseDown = false, mouseMoved = false, sx = 0, sy = 0, startPanX = 0, startPanY = 0;
    let touchId = null, touchMoved = false, tx = 0, ty = 0;
    let pinchActive = false, pinchStartDist = 1, pinchStartZoom = 1, pinchLocalX = 0, pinchLocalY = 0;
    let stageLeft = 0, stageTop = 0;
    let suppressClick = false, suppressTimer = 0;
    const armSuppress = (ms) => {
      suppressClick = true;
      clearTimeout(suppressTimer);
      suppressTimer = window.setTimeout(() => { suppressClick = false; suppressTimer = 0; }, ms);
    };
    const cacheStageOrigin = () => {
      const r = upgradesStage.getBoundingClientRect();
      stageLeft = r.left; stageTop = r.top;
      measureTreeMetrics(getActiveTreeCfg());
    };

    upgradesStage.addEventListener('dragstart', (e) => e.preventDefault());
    upgradesStage.addEventListener('click', (e) => {
      if (!suppressClick) return;
      e.preventDefault(); e.stopPropagation(); suppressClick = false;
    }, true);
    upgradesStage.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || performance.now() - lastTouchTime < 700) return;
      if (!isActiveTreeTab()) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      cacheStageOrigin();
      const v = getActiveTreeCfg().view;
      mouseDown = true; mouseMoved = false; sx = e.clientX; sy = e.clientY;
      startPanX = v.panX; startPanY = v.panY;
    });
    window.addEventListener('mousemove', (e) => {
      if (!mouseDown) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!mouseMoved && Math.hypot(dx, dy) > 6) { mouseMoved = true; upgradesStage.classList.add('dragging'); }
      if (mouseMoved) {
        const cfg = getActiveTreeCfg();
        cfg.view.panX = startPanX + dx;
        cfg.view.panY = startPanY + dy;
        scheduleTreeTransform(false, cfg);
      }
    });
    const endMouse = () => {
      if (!mouseDown) return;
      mouseDown = false; upgradesStage.classList.remove('dragging');
      if (mouseMoved) armSuppress(60);
      mouseMoved = false;
    };
    window.addEventListener('mouseup', endMouse);
    window.addEventListener('blur', endMouse);

    upgradesStage.addEventListener('touchstart', (e) => {
      if (!isActiveTreeTab()) return;
      const cfg = getActiveTreeCfg(), v = cfg.view;
      if (e.touches.length >= 2) {
        e.preventDefault(); e.stopPropagation();
        cacheStageOrigin();
        const t0 = e.touches[0], t1 = e.touches[1];
        pinchActive = true; touchId = null; touchMoved = true;
        pinchStartDist = Math.max(10, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
        pinchStartZoom = v.zoom;
        const midViewX = (t0.clientX + t1.clientX) * 0.5 - stageLeft;
        const midViewY = (t0.clientY + t1.clientY) * 0.5 - stageTop;
        pinchLocalX = v.zoom > 0 ? (midViewX - v.panX) / v.zoom : 0;
        pinchLocalY = v.zoom > 0 ? (midViewY - v.panY) / v.zoom : 0;
        armSuppress(200);
        return;
      }
      if (touchId === null && e.changedTouches.length) {
        cacheStageOrigin();
        const t = e.changedTouches[0];
        touchId = t.identifier; touchMoved = false;
        tx = t.clientX; ty = t.clientY; startPanX = v.panX; startPanY = v.panY;
      }
    }, { passive: false });

    upgradesStage.addEventListener('touchmove', (e) => {
      if (!isActiveTreeTab()) return;
      const cfg = getActiveTreeCfg();
      e.stopPropagation();
      if (pinchActive && e.touches.length >= 2) {
        e.preventDefault();
        const t0 = e.touches[0], t1 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        const midViewX = (t0.clientX + t1.clientX) * 0.5 - stageLeft;
        const midViewY = (t0.clientY + t1.clientY) * 0.5 - stageTop;
        setTreeZoom(pinchStartZoom * (dist / pinchStartDist), midViewX, midViewY, pinchLocalX, pinchLocalY, false, cfg);
        return;
      }
      if (touchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchId) {
          const dx = t.clientX - tx, dy = t.clientY - ty;
          if (!touchMoved && Math.hypot(dx, dy) > 7) touchMoved = true;
          if (touchMoved) {
            e.preventDefault();
            cfg.view.panX = startPanX + dx;
            cfg.view.panY = startPanY + dy;
            scheduleTreeTransform(false, cfg);
          }
          break;
        }
      }
    }, { passive: false });

    const endTouch = (e) => {
      const v = getActiveTreeCfg().view;
      if (pinchActive) {
        e.preventDefault();
        if (e.touches.length < 2) {
          pinchActive = false;
          armSuppress(180);
          if (e.touches.length === 1) {
            const rem = e.touches[0];
            touchId = rem.identifier; touchMoved = true;
            tx = rem.clientX; ty = rem.clientY; startPanX = v.panX; startPanY = v.panY;
          } else {
            touchId = null; touchMoved = false;
          }
        }
        return;
      }
      if (touchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchId) {
          if (touchMoved) { e.preventDefault(); armSuppress(160); }
          touchId = null; touchMoved = false; break;
        }
      }
    };
    upgradesStage.addEventListener('touchend', endTouch, { passive: false });
    upgradesStage.addEventListener('touchcancel', endTouch, { passive: false });

    upgradesStage.addEventListener('wheel', (e) => {
      e.stopPropagation();
      if (!upgradesOverlay.classList.contains('visible') || !isActiveTreeTab()) return;
      e.preventDefault();
      const unitMult = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 240 : 1;
      const dy = THREE.MathUtils.clamp(e.deltaY * unitMult, -180, 180);
      if (Math.abs(dy) < 0.01) return;
      cacheStageOrigin();
      const cfg = getActiveTreeCfg();
      setTreeZoom(cfg.view.zoom * Math.exp(-dy * 0.0022), e.clientX - stageLeft, e.clientY - stageTop, null, null, false, cfg);
    }, { passive: false });
  })();

  upgradesOverlay.addEventListener('wheel', (e) => {
    e.stopPropagation();
    if (!(e.target instanceof Element && e.target.closest('.upgrades-sidebar'))) e.preventDefault();
  }, { passive: false });
  ['touchstart', 'touchmove', 'mousedown'].forEach((ev) => {
    upgradesOverlay.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  });

  upgradesZoomOutBtn.addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); const cfg = getActiveTreeCfg(); measureTreeMetrics(cfg); setTreeZoom(cfg.view.zoom * 0.85, null, null, null, null, true, cfg); });
  upgradesZoomInBtn.addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); const cfg = getActiveTreeCfg(); measureTreeMetrics(cfg); setTreeZoom(cfg.view.zoom / 0.85, null, null, null, null, true, cfg); });
  upgradesZoomFitBtn.addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); centerFitTree(true, getActiveTreeCfg()); });

  upgradesBtn.addEventListener('click', () => toggleUpgradesOverlay(true));
  upgradesBackBtn.addEventListener('click', () => closeUpgradesOverlay(false));
  window.addEventListener('resize', () => {
    if (upgradesOverlay.classList.contains('visible') && isActiveTreeTab()) {
      requestAnimationFrame(() => {
        const cfg = getActiveTreeCfg();
        measureTreeMetrics(cfg);
        drawUpgradeTreeLines(cfg);
        scheduleTreeTransform(true, cfg);
      });
    }
  });

  // Skins Menu (4th Shield color slot + Live 3D Ship Preview + Ship Model Frames)
  buildSkinsPanelExtensions();
  skinSlotBtns = document.querySelectorAll('#skin-slot-btns [data-skin-slot]');
  skinPaletteGridEl = $('skin-palette-grid');
  skinsStatusEl = $('skins-status');
  skinSlotDots = {
    primary: $('skin-dot-primary'),
    secondary: $('skin-dot-secondary'),
    accent: $('skin-dot-accent'),
    shield: $('skin-dot-shield')
  };
  skinSlotLabels = {
    primary: $('skin-label-primary'),
    secondary: $('skin-label-secondary'),
    accent: $('skin-label-accent'),
    shield: $('skin-label-shield')
  };

  skinSlotBtns.forEach((btn) => btn.addEventListener('click', () => {
    sfx.unlock(); sfx.uiTab();
    const targetSlot = btn.dataset.skinSlot;
    if (targetSlot === 'shield' && !(getPlayerMaxShield() > 0 && (playerUpgrades.shield || 0) > 0)) return;
    activeSkinSlot = SKIN_SLOTS.includes(targetSlot) ? targetSlot : 'primary';
    setSkinsStatus('');
    renderSkinsTab();
  }));

  // Main Menu Tabs
  MENU_TABS = {
    checkpoint: { btn: $('tab-checkpoint-btn'), panel: $('panel-checkpoint'), onOpen: renderCheckpointTab },
    stats: { btn: $('tab-stats-btn'), panel: $('panel-stats'), onOpen: renderStatsTab },
    skins: { btn: $('tab-skins-btn'), panel: $('panel-skins'), onOpen: () => { setSkinsStatus(''); renderSkinsTab(); } }
  };

  Object.entries(MENU_TABS).forEach(([key, entry]) => entry.btn.addEventListener('click', () => { sfx.unlock(); sfx.uiTab(); setMenuTab(key); }));
  document.querySelectorAll('[data-close-tab]').forEach((btn) => btn.addEventListener('click', () => { sfx.unlock(); sfx.uiClose(); setMenuTab(null); }));
  document.addEventListener('visibilitychange', syncSkinsPreviewPlayback);
  window.addEventListener('resize', () => { if (isSkinsPreviewVisible()) resizeShipPreview(); });
  refreshAllProgressUI();

  // Viewport / Landscape Lock Resize Listeners
  window.addEventListener('resize', updateScreenBounds);
  window.addEventListener('orientationchange', () => setTimeout(updateScreenBounds, 60));
  updateScreenBounds();

  // Start / Restart / Pause / Menu Listeners
  $('start-btn').addEventListener('click', (e) => launchGameFromMenu(1, e));
  $('restart-btn').addEventListener('click', (e) => {
    sfx.unlock(); sfx.uiClick();
    if (e.clientX || e.clientY) updateMousePosition(e.clientX, e.clientY);
    resetGame(1);
  });
  $('menu-btn').addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); returnToMenu(); });
  pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); sfx.unlock(); pauseGame(); });
  $('pause-resume-btn').addEventListener('click', resumeGame);
  $('pause-menu-btn').addEventListener('click', () => { sfx.unlock(); sfx.uiClick(); returnToMenu(); });

  // Fullscreen Toggle
  fullscreenBtn = $('fullscreen-btn'); fsEnterIcon = $('fs-enter-icon'); fsExitIcon = $('fs-exit-icon');
  fullscreenBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock(); sfx.uiClick();
    try {
      if (getFullscreenElement()) callFirstMethod(document, ['exitFullscreen', 'webkitExitFullscreen', 'webkitCancelFullScreen', 'mozCancelFullScreen', 'msExitFullscreen']);
      else callFirstMethod(document.documentElement, ['requestFullscreen', 'webkitRequestFullscreen', 'webkitRequestFullScreen', 'mozRequestFullScreen', 'msRequestFullscreen']);
    } catch {}
  });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, syncFullscreenIcon));
  syncFullscreenIcon();
}

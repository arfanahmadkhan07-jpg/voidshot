// VOIDSHOT — Player Ship, Weapons, Thrusters, Hull Damage, Controls & Reticles

import * as THREE from 'three';
import {
  CAMERA_POSITION, BOSS_PLAY_AREA_EXPANSION,
  DEADZONE, AIM_DEADZONE,
  DUAL_LASER_HALF_OFFSET, OVERDRIVE_OUTER_OFFSET,
  PLAYER_LASER_POOL, ENEMY_LASER_POOL, METEOR_POOL_SIZE, RED_SHIP_POOL, MINION_POOL_SIZE,
  HEAT_BUILD_SECONDS, HEAT_COOL_DELAY_SECONDS, BASE_HEAT_COOL_SECONDS,
  BASE_OVERHEAT_LOCKOUT_SECONDS, BASE_PLAYER_LASER_SPEED,
  BOSS_SCALE, BOSS4_SCALE,
  SKIN_DEFAULT_IDS, SKIN_BY_ID, DEFAULT_SHIP_MODEL_ID, SHIP_MODEL_BY_ID,
  SHIP_GRAY_WHITE_HEX, SHIP_BLACK_HEX, SHIP_BLUE_HEX,
  DAMAGE_BONUSES, ATTACK_SPEED_BONUSES, CRIT_CHANCE_BONUSES, CRIT_CHANCE_PLUS_BONUSES,
  CRIT_DAMAGE_BONUSES, CRIT_DAMAGE_II_BONUSES, CAPACITOR_SIPHON_BONUSES,
  LOCKON_CRIT_BONUSES, LOCKON_HOLD_SECONDS, AUTOLOCK_NDC_RADIUS, AUTOLOCK_WORLD_RADIUS,
  HEAT_CAPACITY_BONUSES, HYPER_COOLANT_RATE_BONUSES, HYPER_COOLANT_LOCKOUT_SECONDS,
  LASER_SPEED_BONUSES, SCATTER_COUNTS, SCATTER_DAMAGE_MULTS,
  SHIELD_RECHARGE_RATES, KINETIC_DAMPENER_REDUCTIONS,
  REG_HITBOXES, RAMMER_HITBOXES, ENEMY1_HITBOXES, ENEMY2_HITBOXES,
  BOSS2_HITBOXES, BOSS3_HITBOXES, BOSS4_HITBOXES,
  ENEMY_BROAD_RADIUS, ENEMY1_BROAD_RADIUS, ENEMY2_BROAD_RADIUS, MINION_HITBOX_RADIUS,
  BOSS2_BROAD_RADIUS, BOSS3_BROAD_RADIUS, BOSS4_BROAD_RADIUS
} from './config.js';
import { sfx } from './audio.js';
import {
  userSettings, getActiveReticleTheme, debugHax,
  playerUpgrades, playerSkins, getPlayerMaxHp, getPlayerMaxShield,
  flushLocalProgressSave
} from './storage.js';
import {
  stdMat, lambertMat, boxGeo, rotX, cylZ, torusFlat,
  mergeGeos, bakePart, addPart, withTrackedGeos, mergeBuckets, extrudeWing, bakeMirroredWings, bakeBoxes,
  initHullDamageTextures, updatePlayerHullTexture,
  shipRoot, buildShipChassis,
  noseGunMuzzleStd, noseGunMuzzleSniper, wingGunMuzzleStd, wingGunMuzzleSniper,
  shipWeaponAssets, buildWeaponPartGroup, buildNoseGun, buildWingPylon, buildWingGun,
  gunPivot, wingGunPivotL, wingGunPivotR, wingGunPivotL2, wingGunPivotR2, wingGunPivots,
  applyShipMeshSkins, syncShipWeaponVisuals,
  updateActiveThrusterFlames, updateIdleThrusterFlames, updatePreviewThrusterFlames
} from './ship_mesh.js';

export {
  stdMat, lambertMat, boxGeo, rotX, cylZ, torusFlat,
  mergeGeos, bakePart, addPart, withTrackedGeos, mergeBuckets, extrudeWing, bakeMirroredWings, bakeBoxes,
  shipRoot, updatePlayerHullTexture
};

// -----------------------------------------------------------------------------
// Runtime Bindings
// -----------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);

const _rt = {
  renderer: null,
  scene: null,
  camera: null,
  getState: () => null,
  getViewWidth: () => window.innerWidth,
  getViewHeight: () => Math.max(1, window.innerHeight),
  getFrameCounter: () => 0,
  getBoss: () => null,
  getRedShips: () => null,
  getMinions: () => null,
  getMeteors: () => null,
  getPlayerLasers: () => null,
  getScatterShots: () => null,
  getEnemyLasers: () => null,
  nextFreeInstanced: () => null,
  hitsPlayer: () => false,
  applyPlayerDamage: () => {},
  syncHUD: () => {},
  pauseGame: () => {},
  resumeGame: () => {},
  onEscapeKey: () => false,
  onVisibilityReturn: () => {}
};

// -----------------------------------------------------------------------------
// Shared Math Helpers & Scratch Vectors
// -----------------------------------------------------------------------------

export const _vA = new THREE.Vector3();
export const _vB = new THREE.Vector3();
export const _vC = new THREE.Vector3();
export const _upAxis = new THREE.Vector3(0, 1, 0);
const raycaster = new THREE.Raycaster();
const aimNDC = new THREE.Vector2(0, 0);
const aimTargetNDC = new THREE.Vector2(0, 0);
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 32);
const _aimPoint = new THREE.Vector3(0, 0, -32);
const _aimDir = new THREE.Vector3(0, 0, -1);
const _sharedAimDir = new THREE.Vector3(0, 0, -1);
const _muzzleCenter = new THREE.Vector3();
const _muzzleWorldL = new THREE.Vector3(), _muzzleWorldR = new THREE.Vector3();
const _muzzleWorldL2 = new THREE.Vector3(), _muzzleWorldR2 = new THREE.Vector3();
const _muzzleWingList = [_muzzleWorldL, _muzzleWorldR, _muzzleWorldL2, _muzzleWorldR2];
const _dualLatVec = new THREE.Vector3(DUAL_LASER_HALF_OFFSET, 0, 0);
const _dualAimL = new THREE.Vector3(), _dualAimR = new THREE.Vector3();
const _dualNdcL = new THREE.Vector2(), _dualNdcR = new THREE.Vector2();
const _curReticleNdc = new THREE.Vector2();
const _rawNdc = new THREE.Vector2(), _rawAimPt = new THREE.Vector3();
const _rawRay = new THREE.Ray();
const _lockNdc = new THREE.Vector2();
const _muzzleWorld = new THREE.Vector3(), _gunWorldPos = new THREE.Vector3();
const _gunLookMat = new THREE.Matrix4(), _boltLookMat = new THREE.Matrix4();
const _gunTargetWorldQuat = new THREE.Quaternion(), _shipWorldQuatInv = new THREE.Quaternion(), _gunLocalTargetQuat = new THREE.Quaternion();
export const _eulerTmp = new THREE.Euler();
export const _enemyInvMat = new THREE.Matrix4();
export const _playerToEnemyMat = new THREE.Matrix4();
export const _localRayOrig = new THREE.Vector3();
export const _localRayDir = new THREE.Vector3();
export const _localSegA = new THREE.Vector3();
export const _localSegB = new THREE.Vector3();
export const _localPt = new THREE.Vector3();
export const _zAxis = new THREE.Vector3(0, 0, 1);
let aimDirty = true;

export function markAimDirty() {
  aimDirty = true;
}

export function slabBoxHitLocal(ox, oy, oz, dx, dy, dz, box, pad, isRay = false) {
  let tmin = 0, tmax = isRay ? Infinity : 1;
  for (let i = 0; i < 3; i++) {
    const o = i === 0 ? ox : (i === 1 ? oy : oz);
    const d = i === 0 ? dx : (i === 1 ? dy : dz);
    const minB = box[i] - pad, maxB = box[i + 3] + pad;
    if (Math.abs(d) < 1e-8) {
      if (o < minB || o > maxB) return -1;
    } else {
      const inv = 1 / d;
      let t1 = (minB - o) * inv, t2 = (maxB - o) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return -1;
    }
  }
  return isRay ? (tmin > 0 ? tmin : -1) : tmin;
}

export function sphereBoxHitLocal(cx, cy, cz, r, box) {
  const x = cx < box[0] ? box[0] : (cx > box[3] ? box[3] : cx);
  const y = cy < box[1] ? box[1] : (cy > box[4] ? box[4] : cy);
  const z = cz < box[2] ? box[2] : (cz > box[5] ? box[5] : cz);
  const dx = cx - x, dy = cy - y, dz = cz - z;
  return dx * dx + dy * dy + dz * dz <= r * r;
}

export function raySphereHit(ray, cx, cy, cz, radius) {
  const ox = ray.origin.x - cx, oy = ray.origin.y - cy, oz = ray.origin.z - cz;
  const dx = ray.direction.x, dy = ray.direction.y, dz = ray.direction.z;
  const b = ox * dx + oy * dy + oz * dz;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : -1;
}



// -----------------------------------------------------------------------------
// Hexagonal Ovoid Shield Visual & Glass-Break Shatter Pool (Zero-Allocation)
// -----------------------------------------------------------------------------
const SHIELD_OVOID_CENTER_Y = 0.08;
const SHIELD_OVOID_CENTER_Z = -0.05;
const SHIELD_OVOID_SX = 2.65;
const SHIELD_OVOID_SY = 1.12;
const SHIELD_OVOID_SZ = 2.45;
const SHIELD_SHARD_COUNT = 32;

function createShieldHexTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Neutral white tileable honeycomb so material.color cleanly tints all 16 shield skins
  const r = 16;
  const w = r * Math.sqrt(3);
  const h = r * 1.5;
  ctx.lineJoin = 'round';

  for (let row = -1; row <= Math.ceil(256 / h) + 1; row++) {
    const offsetX = (row & 1) ? w * 0.5 : 0;
    const cy = row * h;
    for (let col = -1; col <= Math.ceil(256 / w) + 1; col++) {
      const cx = col * w + offsetX;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 6;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = 1.9;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.needsUpdate = true;
  return tex;
}

const shieldHexTex = createShieldHexTexture();
const shieldShellGeo = new THREE.SphereGeometry(1, 24, 18);
const shieldShellMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  map: shieldHexTex,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide
});
const shieldOvoidMesh = new THREE.Mesh(shieldShellGeo, shieldShellMat);
shieldOvoidMesh.position.set(0, SHIELD_OVOID_CENTER_Y, SHIELD_OVOID_CENTER_Z);
shieldOvoidMesh.scale.set(SHIELD_OVOID_SX, SHIELD_OVOID_SY, SHIELD_OVOID_SZ);
shieldOvoidMesh.visible = false;
shipRoot.add(shieldOvoidMesh);

const shieldWireGeo = new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.025, 1));
const shieldWireMat = new THREE.LineBasicMaterial({
  color: 0xbae6fd,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const shieldWireMesh = new THREE.LineSegments(shieldWireGeo, shieldWireMat);
shieldWireMesh.position.set(0, SHIELD_OVOID_CENTER_Y, SHIELD_OVOID_CENTER_Z);
shieldWireMesh.scale.set(SHIELD_OVOID_SX, SHIELD_OVOID_SY, SHIELD_OVOID_SZ);
shieldWireMesh.visible = false;
shipRoot.add(shieldWireMesh);

const _shieldShardGeo = new THREE.ConeGeometry(0.18, 0.44, 3);
_shieldShardGeo.scale(1.0, 1.0, 0.24);
const _shieldShardMat = new THREE.MeshBasicMaterial({
  color: 0xe0f2fe,
  transparent: true,
  opacity: 0.92,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide
});
const shieldShardsMesh = new THREE.InstancedMesh(_shieldShardGeo, _shieldShardMat, SHIELD_SHARD_COUNT);
shieldShardsMesh.frustumCulled = false;
shieldShardsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
shieldShardsMesh.count = 0;
shieldShardsMesh.visible = false;

const _shieldShards = Array.from({ length: SHIELD_SHARD_COUNT }, (_, i) => {
  // Golden-spiral unit direction precomputed once for crisp uniform ovoid glass shatter
  const y = 1 - (i / (SHIELD_SHARD_COUNT - 1)) * 2;
  const rad = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = i * 2.399963229728653;
  return {
    nx: Math.cos(theta) * rad,
    ny: y,
    nz: Math.sin(theta) * rad,
    active: false,
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    scale: new THREE.Vector3(),
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    ex: 0, ey: 0, ez: 0,
    baseScale: 1,
    life: 0,
    maxLife: 0.6
  };
});

const _shardMat4 = new THREE.Matrix4();
const _shardEuler = new THREE.Euler();
const _whiteTint = new THREE.Color(0xffffff);
const _shieldColIdle = new THREE.Color(0x22d3ee);
const _shieldColFlash = new THREE.Color(0xe0f2fe);
const _shieldWireColIdle = new THREE.Color(0xbae6fd);
const _shieldWireColFlash = new THREE.Color(0xe0f2fe);
const _shieldColBreak = new THREE.Color(0xf43f5e);
let _shieldHitTimer = 0;
let _shieldHitDuration = 0.42;
let _shieldWasBroken = false;
let _shieldHitIsBeam = false;
let _shieldBroken = false;
let _shieldShardsActive = false;

function resolveShieldThemeColors(shieldSkin, outIdle, outFlash, outWireIdle, outWireFlash) {
  if (shieldSkin.id === 'black') {
    outIdle.setHex(0x475569);
    outFlash.setHex(0x94a3b8);
    outWireIdle.setHex(0x64748b);
    outWireFlash.setHex(0xcbd5e1);
  } else {
    outIdle.setHex(shieldSkin.hex);
    outFlash.setHex(shieldSkin.hex).lerp(_whiteTint, 0.55);
    outWireIdle.setHex(shieldSkin.hex).lerp(_whiteTint, 0.35);
    outWireFlash.setHex(shieldSkin.hex).lerp(_whiteTint, 0.72);
  }
}

export function triggerShieldHitEffect(broken = false, isBeam = false) {
  const state = _rt.getState();
  if (state && state.shield > 0) _shieldBroken = false;

  if (broken) {
    if (_shieldBroken || (state && state.maxShield <= 0)) return;
    _shieldBroken = true;
  } else if (_shieldBroken || (state && state.shield <= 0)) {
    return;
  }

  _shieldWasBroken = broken;
  _shieldHitIsBeam = !broken && isBeam;
  _shieldHitDuration = broken ? 0.28 : (isBeam ? 0.14 : 0.44);
  _shieldHitTimer = _shieldHitDuration;
  shieldOvoidMesh.visible = true;
  shieldWireMesh.visible = true;
  shieldShellMat.color.copy(broken ? _shieldColBreak : _shieldColFlash);
  if (broken) shieldWireMat.color.setHex(0xfda4af);
  else shieldWireMat.color.copy(_shieldWireColFlash);
  shieldShellMat.opacity = broken ? 0.92 : (isBeam ? 0.42 : 0.78);
  shieldWireMat.opacity = broken ? 0.85 : (isBeam ? 0.34 : 0.65);

  if (!broken) return;

  const ox = state ? state.shipX : 0;
  const oy = (state ? state.shipY : 0) + SHIELD_OVOID_CENTER_Y;
  const oz = SHIELD_OVOID_CENTER_Z;
  const arr = shieldShardsMesh.instanceMatrix.array;
  for (let i = 0; i < SHIELD_SHARD_COUNT; i++) {
    const sh = _shieldShards[i];
    const rx = sh.nx * SHIELD_OVOID_SX * 0.92;
    const ry = sh.ny * SHIELD_OVOID_SY * 0.92;
    const rz = sh.nz * SHIELD_OVOID_SZ * 0.92;
    sh.active = true;
    sh.life = 0;
    sh.maxLife = 0.48 + Math.random() * 0.28;
    sh.baseScale = 0.75 + Math.random() * 0.85;
    sh.pos.set(ox + rx, oy + ry, oz + rz);
    const spd = 7.0 + Math.random() * 9.5;
    sh.vx = sh.nx * spd + (Math.random() - 0.5) * 2.4;
    sh.vy = sh.ny * spd * 0.75 + (Math.random() - 0.5) * 2.2;
    sh.vz = sh.nz * spd + (Math.random() - 0.5) * 2.4;
    sh.rx = (Math.random() - 0.5) * 14;
    sh.ry = (Math.random() - 0.5) * 14;
    sh.rz = (Math.random() - 0.5) * 14;
    sh.ex = Math.random() * Math.PI * 2;
    sh.ey = Math.random() * Math.PI * 2;
    sh.ez = Math.random() * Math.PI * 2;
    _shardEuler.set(sh.ex, sh.ey, sh.ez);
    sh.quat.setFromEuler(_shardEuler);
    sh.scale.set(sh.baseScale, sh.baseScale * 1.15, sh.baseScale);
    _shardMat4.compose(sh.pos, sh.quat, sh.scale).toArray(arr, i * 16);
  }
  _shieldShardsActive = true;
  shieldShardsMesh.count = SHIELD_SHARD_COUNT;
  shieldShardsMesh.visible = true;
  shieldShardsMesh.instanceMatrix.needsUpdate = true;
  _shieldShardMat.opacity = 0.95;
}

export function updateShieldEffects(dt, elapsed) {
  const state = _rt.getState();
  if (state && state.shield > 0) _shieldBroken = false;
  if (_shieldHitTimer > 0) {
    _shieldHitTimer = Math.max(0, _shieldHitTimer - dt);
    const u = 1 - _shieldHitTimer / Math.max(0.001, _shieldHitDuration);
    const fade = Math.pow(1 - u, 1.65);
    const expand = _shieldWasBroken ? (1 + u * 0.24) : (1 + Math.sin(u * Math.PI) * 0.055);
    shieldOvoidMesh.scale.set(SHIELD_OVOID_SX * expand, SHIELD_OVOID_SY * expand, SHIELD_OVOID_SZ * expand);
    shieldWireMesh.scale.set(SHIELD_OVOID_SX * expand, SHIELD_OVOID_SY * expand, SHIELD_OVOID_SZ * expand);
    shieldHexTex.offset.set(elapsed * 0.22, elapsed * 0.09);
    if (!_shieldWasBroken) {
      const k = Math.min(1, u * 1.6);
      shieldShellMat.color.lerpColors(_shieldColFlash, _shieldColIdle, k);
      shieldWireMat.color.lerpColors(_shieldWireColFlash, _shieldWireColIdle, k);
    }
    shieldShellMat.opacity = (_shieldWasBroken ? 0.92 : (_shieldHitIsBeam ? 0.42 : 0.72)) * fade;
    shieldWireMat.opacity = (_shieldWasBroken ? 0.82 : (_shieldHitIsBeam ? 0.34 : 0.56)) * fade;
    if (_shieldHitTimer <= 0) {
      shieldOvoidMesh.visible = false;
      shieldWireMesh.visible = false;
      shieldShellMat.opacity = 0;
      shieldWireMat.opacity = 0;
      shieldOvoidMesh.scale.set(SHIELD_OVOID_SX, SHIELD_OVOID_SY, SHIELD_OVOID_SZ);
      shieldWireMesh.scale.set(SHIELD_OVOID_SX, SHIELD_OVOID_SY, SHIELD_OVOID_SZ);
    }
  }

  if (_shieldShardsActive) {
    const arr = shieldShardsMesh.instanceMatrix.array;
    let activeCount = 0;
    let maxAlpha = 0;
    for (let i = 0; i < SHIELD_SHARD_COUNT; i++) {
      const sh = _shieldShards[i];
      if (!sh.active) continue;
      sh.life += dt;
      if (sh.life >= sh.maxLife) { sh.active = false; continue; }
      const t = sh.life / sh.maxLife;
      const rem = 1 - t;
      sh.pos.x += sh.vx * dt;
      sh.pos.y += sh.vy * dt;
      sh.pos.z += sh.vz * dt;
      sh.vy -= 4.2 * dt;
      sh.ex += sh.rx * dt;
      sh.ey += sh.ry * dt;
      sh.ez += sh.rz * dt;
      _shardEuler.set(sh.ex, sh.ey, sh.ez);
      sh.quat.setFromEuler(_shardEuler);
      const s = sh.baseScale * Math.pow(rem, 0.75);
      sh.scale.set(s, s * 1.15, s);
      _shardMat4.compose(sh.pos, sh.quat, sh.scale).toArray(arr, activeCount * 16);
      if (rem > maxAlpha) maxAlpha = rem;
      activeCount++;
    }
    shieldShardsMesh.count = activeCount;
    if (activeCount > 0) {
      shieldShardsMesh.instanceMatrix.needsUpdate = true;
      _shieldShardMat.opacity = Math.min(0.95, maxAlpha * 1.25);
    } else {
      _shieldShardsActive = false;
      shieldShardsMesh.visible = false;
    }
  }
}

function resetShieldEffects() {
  _shieldBroken = false;
  _shieldHitTimer = 0;
  _shieldWasBroken = false;
  _shieldHitIsBeam = false;
  _shieldShardsActive = false;
  shieldOvoidMesh.visible = false;
  shieldWireMesh.visible = false;
  shieldShellMat.opacity = 0;
  shieldWireMat.opacity = 0;
  shieldOvoidMesh.scale.set(SHIELD_OVOID_SX, SHIELD_OVOID_SY, SHIELD_OVOID_SZ);
  shieldWireMesh.scale.set(SHIELD_OVOID_SX, SHIELD_OVOID_SY, SHIELD_OVOID_SZ);
  for (let i = 0; i < SHIELD_SHARD_COUNT; i++) _shieldShards[i].active = false;
  shieldShardsMesh.count = 0;
  shieldShardsMesh.visible = false;
}

// -----------------------------------------------------------------------------
// Active Player Lasers, Input State & DOM Refs
// -----------------------------------------------------------------------------
export const activePlayerLasers = new Array(PLAYER_LASER_POOL);
export let activePlayerLaserCount = 0;

export function resetActivePlayerLaserCount() {
  activePlayerLaserCount = 0;
}

export const steerInput = { x: 0, y: 0, active: false };
export const aimInput = { x: 0, y: 0, active: false };
export const keys = { up: false, down: false, left: false, right: false };
let fireHeld = false, pcAimActive = false, touchAimActive = false, lastTouchTime = -Infinity;

let heatHudEl = null, heatLabelEl = null, heatValueEl = null, heatFillEl = null;
let aimReticle = null, aimReticle2 = null;
let aimReticleList = [];
let reticleRings = [], reticleDots = [], reticleTickGroups = [], reticleLockArcs = [], reticleBrackets = [];
let steerZone = null, joystickBase = null, joystickKnob = null;
let aimJoystickWrap = null, aimJoystickBase = null, aimJoystickKnob = null;
let steerHint = null, aimHint = null;

// -----------------------------------------------------------------------------
// Dynamic Skin Application, Weapon Loadout Sync, Stat Formulas & Live 3D Preview
// -----------------------------------------------------------------------------
let _previewRig = null;

export function applyEquippedSkinsToShip(force = false) {
  applyShipMeshSkins(force);
  const shd = SKIN_BY_ID[playerSkins.equipped.shield] || SKIN_BY_ID[SKIN_DEFAULT_IDS.shield];

  resolveShieldThemeColors(shd, _shieldColIdle, _shieldColFlash, _shieldWireColIdle, _shieldWireColFlash);
  _shieldShardMat.color.copy(_shieldColFlash);
  if (_shieldHitTimer <= 0) {
    shieldShellMat.color.copy(_shieldColIdle);
    shieldWireMat.color.copy(_shieldWireColIdle);
  }
  if (_previewRig) syncShipPreview();
}

export const hasDualLaser = () => (playerUpgrades.dualLaser || 0) > 0;
export const hasOverdrive = () => (playerUpgrades.overdrive || 0) > 0;
export const hasSnipershot = () => (playerUpgrades.snipershot || 0) > 0;
export const hasAutoLock = () => (playerUpgrades.autoLock || 0) > 0;

export function syncPlayerWeaponModel() {
  const dual = hasDualLaser();
  const over = hasOverdrive();
  const sniper = hasSnipershot();
  syncShipWeaponVisuals(dual, over, sniper);
  if (_previewRig) syncShipPreview();
}

const _pShieldIdle = new THREE.Color(0x22d3ee);
const _pShieldFlash = new THREE.Color(0xe0f2fe);
const _pShieldWireIdle = new THREE.Color(0xbae6fd);
const _pShieldWireFlash = new THREE.Color(0xe0f2fe);

export function initShipPreview(canvasEl) {
  if (!canvasEl) return null;
  if (_previewRig && _previewRig.canvas === canvasEl) {
    syncShipPreview();
    return _previewRig;
  }
  if (_previewRig) disposeShipPreview();

  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  const gl = renderer.getContext();
  const debugExt = gl?.getExtension?.('WEBGL_debug_renderer_info');
  const glRendererStr = debugExt && gl ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '') : '';
  const isSoftGl = /swiftshader|llvmpipe|softpipe|software/i.test(glRendererStr);
  renderer.setPixelRatio(isSoftGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 60);
  camera.position.set(0, 1.85, 5.45);
  camera.lookAt(0, 0.05, 0);

  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.35);
  const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
  keyLight.position.set(8, 12, 10);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
  rimLight.position.set(-9, -2, -10);
  scene.add(hemiLight, keyLight, rimLight);

  const hullMat = stdMat(SHIP_GRAY_WHITE_HEX, 0.34, 0.38, 0x000000, 0);
  const skinMats = {
    dark: stdMat(SHIP_BLACK_HEX, 0.56, 0.32, 0x000000, 0),
    trim: stdMat(SHIP_GRAY_WHITE_HEX, 0.42, 0.34, 0x000000, 0),
    canopy: new THREE.MeshStandardMaterial({ color: SHIP_BLACK_HEX, metalness: 0.72, roughness: 0.12, emissive: 0x000000, emissiveIntensity: 0, envMapIntensity: 1.45 }),
    glow: new THREE.MeshBasicMaterial({ color: SHIP_BLUE_HEX })
  };
  const weaponMats = {
    blackMat: skinMats.dark,
    grayWhiteMat: hullMat,
    blueMat: skinMats.glow
  };

  const previewShip = new THREE.Group();
  previewShip.rotation.order = 'YXZ';
  scene.add(previewShip);

  const models = {
    standard: buildShipChassis('standard', hullMat, skinMats),
    boss1: buildShipChassis('boss1', hullMat, skinMats),
    boss2: buildShipChassis('boss2', hullMat, skinMats),
    boss3: buildShipChassis('boss3', hullMat, skinMats)
  };
  for (const [id, entry] of Object.entries(models)) {
    entry.group.visible = id === DEFAULT_SHIP_MODEL_ID;
    previewShip.add(entry.group);
  }

  const pNoseGun = buildNoseGun(weaponMats);
  pNoseGun.position.set(0, -0.06, -2.24);
  const pWingPylonL = buildWingPylon(weaponMats), pWingPylonR = buildWingPylon(weaponMats);
  pWingPylonL.position.set(-DUAL_LASER_HALF_OFFSET, -0.03, -0.44);
  pWingPylonR.position.set(DUAL_LASER_HALF_OFFSET, -0.03, -0.44);
  const pWingPylonL2 = buildWingPylon(weaponMats), pWingPylonR2 = buildWingPylon(weaponMats);
  pWingPylonL2.position.set(-OVERDRIVE_OUTER_OFFSET, -0.02, 0.56);
  pWingPylonR2.position.set(OVERDRIVE_OUTER_OFFSET, -0.02, 0.56);
  const pWingGunL = buildWingGun(weaponMats), pWingGunR = buildWingGun(weaponMats);
  pWingGunL.position.set(-DUAL_LASER_HALF_OFFSET, -0.10, -0.44);
  pWingGunR.position.set(DUAL_LASER_HALF_OFFSET, -0.10, -0.44);
  const pWingGunL2 = buildWingGun(weaponMats), pWingGunR2 = buildWingGun(weaponMats);
  pWingGunL2.position.set(-OVERDRIVE_OUTER_OFFSET, -0.09, 0.56);
  pWingGunR2.position.set(OVERDRIVE_OUTER_OFFSET, -0.09, 0.56);

  // Scatter upgrade emitter pods (Tier 1 & Tier 2) visible on the live preview
  const pScatterL1 = buildWeaponPartGroup(shipWeaponAssets.scatterPod, weaponMats);
  const pScatterR1 = buildWeaponPartGroup(shipWeaponAssets.scatterPod, weaponMats);
  pScatterL1.position.set(-0.74, 0.13, 0.08);
  pScatterR1.position.set(0.74, 0.13, 0.08);
  const pScatterL2 = buildWeaponPartGroup(shipWeaponAssets.scatterPod, weaponMats);
  const pScatterR2 = buildWeaponPartGroup(shipWeaponAssets.scatterPod, weaponMats);
  pScatterL2.position.set(-1.32, 0.09, 0.42);
  pScatterR2.position.set(1.32, 0.09, 0.42);

  previewShip.add(
    pNoseGun, pWingPylonL, pWingPylonR, pWingPylonL2, pWingPylonR2,
    pWingGunL, pWingGunR, pWingGunL2, pWingGunR2,
    pScatterL1, pScatterR1, pScatterL2, pScatterR2
  );

  // Preview hexagonal ovoid shield bubble (reuses shared geometries & shieldHexTex)
  const pShieldMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    map: shieldHexTex,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const pShieldMesh = new THREE.Mesh(shieldShellGeo, pShieldMat);
  pShieldMesh.position.set(0, SHIELD_OVOID_CENTER_Y, SHIELD_OVOID_CENTER_Z);
  pShieldMesh.scale.set(SHIELD_OVOID_SX, SHIELD_OVOID_SY, SHIELD_OVOID_SZ);

  const pShieldWireMat = new THREE.LineBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const pShieldWire = new THREE.LineSegments(shieldWireGeo, pShieldWireMat);
  pShieldWire.position.set(0, SHIELD_OVOID_CENTER_Y, SHIELD_OVOID_CENTER_Z);
  pShieldWire.scale.set(SHIELD_OVOID_SX, SHIELD_OVOID_SY, SHIELD_OVOID_SZ);
  previewShip.add(pShieldMesh, pShieldWire);

  _previewRig = {
    canvas: canvasEl,
    renderer,
    scene,
    camera,
    isSoftGl,
    previewShip,
    hullMat,
    skinMats,
    models,
    activeFlames: models[DEFAULT_SHIP_MODEL_ID].flames,
    pNoseGun,
    pWingPylonL,
    pWingPylonR,
    pWingPylonL2,
    pWingPylonR2,
    pWingGuns: [pWingGunL, pWingGunR, pWingGunL2, pWingGunR2],
    pScatter1: [pScatterL1, pScatterR1],
    pScatter2: [pScatterL2, pScatterR2],
    pShieldMesh,
    pShieldMat,
    pShieldWire,
    pShieldWireMat,
    shieldBaseOpacity: 0,
    shieldWireOpacity: 0,
    orbitYaw: -0.58,
    orbitPitch: 0.14,
    dragVelYaw: 0,
    width: 0,
    height: 0
  };

  syncShipPreview();
  resizeShipPreview();
  return _previewRig;
}

export function resizeShipPreview() {
  if (!_previewRig || !_previewRig.canvas) return;
  const rect = _previewRig.canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (w === _previewRig.width && h === _previewRig.height) return;
  _previewRig.width = w;
  _previewRig.height = h;
  _previewRig.camera.aspect = w / h;
  _previewRig.camera.updateProjectionMatrix();
  _previewRig.renderer.setSize(w, h, false);
}

export function syncShipPreview() {
  if (!_previewRig) return;
  const pri = SKIN_BY_ID[playerSkins.equipped.primary] || SKIN_BY_ID[SKIN_DEFAULT_IDS.primary];
  const sec = SKIN_BY_ID[playerSkins.equipped.secondary] || SKIN_BY_ID[SKIN_DEFAULT_IDS.secondary];
  const acc = SKIN_BY_ID[playerSkins.equipped.accent] || SKIN_BY_ID[SKIN_DEFAULT_IDS.accent];
  const shd = SKIN_BY_ID[playerSkins.equipped.shield] || SKIN_BY_ID[SKIN_DEFAULT_IDS.shield];
  const modelId = SHIP_MODEL_BY_ID[playerSkins.equippedModel] ? playerSkins.equippedModel : DEFAULT_SHIP_MODEL_ID;

  for (const [id, entry] of Object.entries(_previewRig.models)) {
    const active = id === modelId;
    entry.group.visible = active;
    if (active) _previewRig.activeFlames = entry.flames;
  }

  const hullReinforced = (playerUpgrades.hardenedHull || 0) > 0;
  _previewRig.hullMat.color.setHex(pri.hex);
  _previewRig.hullMat.metalness = hullReinforced ? 0.42 : 0.34;
  _previewRig.skinMats.trim.color.setHex(pri.hex);
  _previewRig.skinMats.dark.color.setHex(sec.hex);
  _previewRig.skinMats.glow.color.setHex(acc.hex);

  const dual = hasDualLaser();
  const over = hasOverdrive();
  const sniper = hasSnipershot();
  const wingActive = dual || over;

  _previewRig.pNoseGun.visible = !wingActive;
  _previewRig.pNoseGun.stdModel.visible = !sniper;
  _previewRig.pNoseGun.sniperModel.visible = sniper;

  _previewRig.pWingPylonL.visible = _previewRig.pWingPylonR.visible = wingActive;
  _previewRig.pWingGuns[0].visible = _previewRig.pWingGuns[1].visible = wingActive;
  _previewRig.pWingPylonL2.visible = _previewRig.pWingPylonR2.visible = over;
  _previewRig.pWingGuns[2].visible = _previewRig.pWingGuns[3].visible = over;
  for (let i = 0; i < 4; i++) {
    _previewRig.pWingGuns[i].singleModel.visible = !sniper;
    _previewRig.pWingGuns[i].sniperModel.visible = sniper;
  }

  const scatterTier = getScatterCount();
  _previewRig.pScatter1[0].visible = _previewRig.pScatter1[1].visible = scatterTier >= 1;
  _previewRig.pScatter2[0].visible = _previewRig.pScatter2[1].visible = scatterTier >= 2;

  const shieldTier = playerUpgrades.shield || 0;
  const hasShield = getPlayerMaxShield() > 0 && shieldTier > 0;
  _previewRig.pShieldMesh.visible = hasShield;
  _previewRig.pShieldWire.visible = hasShield;
  if (hasShield) {
    resolveShieldThemeColors(shd, _pShieldIdle, _pShieldFlash, _pShieldWireIdle, _pShieldWireFlash);
    _previewRig.pShieldMat.color.copy(_pShieldIdle);
    _previewRig.pShieldWireMat.color.copy(_pShieldWireIdle);
    _previewRig.shieldBaseOpacity = 0.24 + shieldTier * 0.07;
    _previewRig.shieldWireOpacity = 0.18 + shieldTier * 0.05;
    _previewRig.pShieldMat.opacity = _previewRig.shieldBaseOpacity;
    _previewRig.pShieldWireMat.opacity = _previewRig.shieldWireOpacity;
  }
}

export function setShipPreviewDrag(dx, dy) {
  if (!_previewRig) return;
  _previewRig.orbitYaw += dx * 0.011;
  _previewRig.orbitPitch = THREE.MathUtils.clamp(_previewRig.orbitPitch + dy * 0.008, -0.45, 0.58);
  _previewRig.dragVelYaw = dx * 0.04;
}

export function renderShipPreviewFrame(dt, elapsed, isDragging = false) {
  if (!_previewRig) return false;
  resizeShipPreview();
  if (!isDragging) {
    _previewRig.orbitYaw += (0.42 + _previewRig.dragVelYaw) * dt;
    _previewRig.dragVelYaw = THREE.MathUtils.damp(_previewRig.dragVelYaw, 0, 5.5, dt);
    _previewRig.orbitPitch = THREE.MathUtils.damp(_previewRig.orbitPitch, 0.12, 2.2, dt);
  }
  _previewRig.previewShip.rotation.set(_previewRig.orbitPitch, _previewRig.orbitYaw, Math.sin(elapsed * 1.1) * 0.035);
  _previewRig.previewShip.position.y = Math.sin(elapsed * 2.0) * 0.08;

  updatePreviewThrusterFlames(_previewRig.activeFlames, elapsed);

  if (_previewRig.pShieldMesh.visible) {
    const pulse = 0.88 + Math.sin(elapsed * 2.6) * 0.12;
    _previewRig.pShieldMat.opacity = _previewRig.shieldBaseOpacity * pulse;
    _previewRig.pShieldWireMat.opacity = _previewRig.shieldWireOpacity * pulse;
    shieldHexTex.offset.set(elapsed * 0.14, elapsed * 0.06);
  }

  _previewRig.renderer.render(_previewRig.scene, _previewRig.camera);
  return _previewRig.isSoftGl;
}

export function disposeShipPreview() {
  if (!_previewRig) return;
  const disposed = new Set();
  _previewRig.scene.traverse((obj) => {
    if (obj.geometry && !disposed.has(obj.geometry) && obj.geometry !== shieldShellGeo && obj.geometry !== shieldWireGeo) {
      let isSharedWeaponGeo = false;
      for (const k of ['stdNose', 'wingSingle', 'sniperBarrel', 'wingPylon', 'scatterPod']) {
        const g = shipWeaponAssets[k];
        if (obj.geometry === g.black || obj.geometry === g.grayWhite || obj.geometry === g.blue) { isSharedWeaponGeo = true; break; }
      }
      if (!isSharedWeaponGeo) { obj.geometry.dispose(); disposed.add(obj.geometry); }
    }
    if (obj.material && !disposed.has(obj.material)) {
      obj.material.dispose();
      disposed.add(obj.material);
    }
  });
  _previewRig.renderer.dispose();
  _previewRig = null;
}

export const getPlayerLaserDamage = () => (1 + (DAMAGE_BONUSES[playerUpgrades.damageBoost] || 0)) * (hasDualLaser() ? 0.75 : 1) * (hasOverdrive() ? 0.80 : 1) * (hasSnipershot() ? 1.5 : 1);
export const getAttackSpeedMultiplier = () => (1 + (ATTACK_SPEED_BONUSES[playerUpgrades.attackSpeed] || 0)) * (hasDualLaser() ? 1.25 : 1) * (hasOverdrive() ? 1.30 : 1) * (hasSnipershot() ? 0.5 : 1);
export const getFireCooldownDuration = () => 0.145 / getAttackSpeedMultiplier();
export const getBaseCritChance = () => (CRIT_CHANCE_BONUSES[playerUpgrades.critChance] || 0) + (CRIT_CHANCE_PLUS_BONUSES[playerUpgrades.critChancePlus] || 0) + (hasSnipershot() ? 0.30 : 0);
export const getLockOnReqSeconds = () => LOCKON_HOLD_SECONDS[playerUpgrades.lockOnPrecision] || 0;
export const getLockOnMaxBonus = () => LOCKON_CRIT_BONUSES[playerUpgrades.lockOnPrecision] || 0;
export const getLockOnProgress = () => {
  const state = _rt.getState();
  const req = getLockOnReqSeconds();
  return req > 0 && state.lockTarget && state.lockTarget.active ? THREE.MathUtils.clamp(state.lockTime / req, 0, 1) : 0;
};
export const getLockOnCritBonus = () => getLockOnMaxBonus() * getLockOnProgress();
export const getCritChanceFor = (target = null) => {
  const state = _rt.getState();
  return getBaseCritChance() + (target && target === state.lockTarget ? getLockOnCritBonus() : 0);
};
export const getCapacitorSiphonReduction = () => CAPACITOR_SIPHON_BONUSES[playerUpgrades.capacitorSiphon] || 0;
export const getCritMultiplier = () => 2 + (CRIT_DAMAGE_BONUSES[playerUpgrades.critDamage] || 0) + (CRIT_DAMAGE_II_BONUSES[playerUpgrades.critDamageII] || 0);
export const getHeatCapacityMultiplier = () => 1 + (HEAT_CAPACITY_BONUSES[playerUpgrades.heatCapacity] || 0);
export const getHeatGenerationMultiplier = () => (hasOverdrive() ? 1.5 : (hasDualLaser() ? 1.25 : 1));
export const getHeatBuildSeconds = () => (HEAT_BUILD_SECONDS * getHeatCapacityMultiplier()) / getHeatGenerationMultiplier();
export const getHeatCoolSpeedMultiplier = () => 1 + (HYPER_COOLANT_RATE_BONUSES[playerUpgrades.hyperCoolant] || 0);
export const getHeatCoolSeconds = () => BASE_HEAT_COOL_SECONDS / getHeatCoolSpeedMultiplier();
export const getOverheatLockoutSeconds = () => HYPER_COOLANT_LOCKOUT_SECONDS[playerUpgrades.hyperCoolant] || BASE_OVERHEAT_LOCKOUT_SECONDS;
export const getPlayerLaserSpeed = () => BASE_PLAYER_LASER_SPEED * (1 + (LASER_SPEED_BONUSES[playerUpgrades.laserSpeed] || 0));
export const getScatterCount = () => SCATTER_COUNTS[playerUpgrades.scatter] || 0;
export const getScatterDamageMult = () => SCATTER_DAMAGE_MULTS[playerUpgrades.scatter] || 0;
export const getShieldRechargeRate = () => SHIELD_RECHARGE_RATES[playerUpgrades.shieldRecharge] || 0;
export const getShieldDamageMultiplier = () => 1 - (KINETIC_DAMPENER_REDUCTIONS[playerUpgrades.kineticDampeners] || 0);

export function syncPreRunPlayerState(updateVisuals = false) {
  const state = _rt.getState();
  if (!state || state.started) return;
  state.maxHp = getPlayerMaxHp();
  state.hp = state.maxHp;
  state.maxShield = getPlayerMaxShield();
  state.shield = state.maxShield;
  if (state.shield > 0) _shieldBroken = false;
  if (updateVisuals) {
    updatePlayerHullTexture(state.hp, state.maxHp);
    _rt.syncHUD();
  }
}

// -----------------------------------------------------------------------------
// Heat Meter & Reticle Rendering / Hue-Heat Shifts
// -----------------------------------------------------------------------------
const _heatCache = { ratio: -1, overheated: null, labelText: '', valText: '', pct: -1, colorStep: -1, reticleColor: '' };

export function applyReticleSettings(style) {
  for (let i = 0; i < aimReticleList.length; i++) {
    const el = aimReticleList[i];
    el.classList.toggle('reticle-style-cross', style === 'cross');
    el.classList.toggle('reticle-style-brackets', style === 'brackets');
    el.classList.toggle('reticle-style-dot', style === 'dot');
  }
  _heatCache.reticleColor = '';
  _heatCache.overheated = null;
  _heatCache.colorStep = -2;
  updateHeatMeterVisual();
}

export function updateHeatMeterVisual() {
  if (!heatHudEl || !aimReticleList.length) return;
  const state = _rt.getState();
  const h = THREE.MathUtils.clamp(state.heat, 0, 1);
  const ov = state.overheated;
  const qRatio = Math.round(h * 1000) * 0.001;
  if (qRatio !== _heatCache.ratio) {
    heatFillEl.style.transform = `scaleX(${h})`;
    _heatCache.ratio = qRatio;
  }

  const colorStep = ov ? -1 : Math.round(h * 50);
  if (ov !== _heatCache.overheated || colorStep !== _heatCache.colorStep) {
    const r = Math.round(249 + 6 * h);
    const g = Math.round(115 - 81 * h);
    const b = Math.round(22 + 12 * h);
    heatFillEl.style.background = ov ? '#ff2b2b' : `linear-gradient(90deg, #f97316, rgb(${r}, ${g}, ${b}))`;
    if (ov) {
      heatHudEl.style.borderColor = '';
      heatLabelEl.style.color = '';
    } else {
      heatHudEl.style.borderColor = `rgba(${r}, ${g}, ${b}, ${0.32 + h * 0.56})`;
      heatLabelEl.style.color = `rgb(${r}, ${Math.min(255, g + 70)}, ${Math.min(255, b + 50)})`;
    }
    const rcTheme = getActiveReticleTheme();
    const reticleColor = ov ? '#ef4444' : h > 0.55 ? `rgb(${r}, ${Math.min(255, g + 35)}, ${b})` : rcTheme.stroke;
    if (reticleColor !== _heatCache.reticleColor) {
      for (let rIdx = 0; rIdx < aimReticleList.length; rIdx++) {
        reticleRings[rIdx].setAttribute('stroke', reticleColor);
        if (reticleBrackets[rIdx]) reticleBrackets[rIdx].setAttribute('stroke', reticleColor);
        const ticks = reticleTickGroups[rIdx];
        for (let i = 0; i < ticks.length; i++) ticks[i].setAttribute('stroke', reticleColor);
      }
      _heatCache.reticleColor = reticleColor;
    }
    if (ov !== _heatCache.overheated) {
      heatHudEl.classList.toggle('overheated', ov);
      const dotFill = ov ? '#fecaca' : rcTheme.dot;
      for (let rIdx = 0; rIdx < aimReticleList.length; rIdx++) reticleDots[rIdx].setAttribute('fill', dotFill);
      _heatCache.overheated = ov;
    }
    _heatCache.colorStep = colorStep;
  }

  const labelText = ov ? 'OVERHEATED' : 'WEAPON HEAT';
  if (labelText !== _heatCache.labelText) {
    heatLabelEl.textContent = labelText;
    _heatCache.labelText = labelText;
  }

  const valText = ov ? `${Math.max(0.1, state.overheatTimer).toFixed(1)}s` : `${Math.round(h * 100)}%`;
  if (valText !== _heatCache.valText) {
    heatValueEl.textContent = valText;
    _heatCache.valText = valText;
  }

  const pct = Math.round(h * 100);
  if (pct !== _heatCache.pct) {
    heatHudEl.setAttribute('aria-valuenow', String(pct));
    _heatCache.pct = pct;
  }
}

const _lockUiCache = { offset: -1, locking: false, full: false, dual: false, autoLocked: false };
export function updateLockOnReticleVisual() {
  if (!aimReticle || !aimReticle2) return;
  const state = _rt.getState();
  const p = getLockOnProgress();
  const dual = hasDualLaser() || hasOverdrive();
  const activeRun = state.started && !state.gameOver && !state.paused && !state.isPortrait;
  const locking = p > 0.01 && activeRun;
  const full = locking && p >= 0.999;
  const autoLocked = Boolean(state.autoLockTarget && state.autoLockTarget.active) && activeRun && (pcAimActive || touchAimActive);
  const dashOffset = Math.round((100.53 * (1 - p)) * 10) * 0.1;
  if (dashOffset !== _lockUiCache.offset || dual !== _lockUiCache.dual) {
    const dashStr = String(dashOffset);
    reticleLockArcs[0].style.strokeDashoffset = dashStr;
    reticleLockArcs[1].style.strokeDashoffset = dual ? dashStr : '100.53';
    _lockUiCache.offset = dashOffset;
  }
  if (locking !== _lockUiCache.locking || dual !== _lockUiCache.dual) {
    aimReticle.classList.toggle('locking', locking);
    aimReticle2.classList.toggle('locking', dual && locking);
    _lockUiCache.locking = locking;
  }
  if (full !== _lockUiCache.full || dual !== _lockUiCache.dual) {
    aimReticle.classList.toggle('lock-full', full);
    aimReticle2.classList.toggle('lock-full', dual && full);
    _lockUiCache.full = full;
  }
  if (autoLocked !== _lockUiCache.autoLocked || dual !== _lockUiCache.dual) {
    aimReticle.classList.toggle('autolocked', autoLocked);
    aimReticle2.classList.toggle('autolocked', dual && autoLocked);
    _lockUiCache.autoLocked = autoLocked;
  }
  _lockUiCache.dual = dual;
}

const _reticlePosCache = [-9999, -9999, -9999, -9999];
function setReticleScreenPos(idx, px, py) {
  const qx = Math.round(px * 4), qy = Math.round(py * 4), off = idx * 2;
  if (qx === _reticlePosCache[off] && qy === _reticlePosCache[off + 1]) return;
  _reticlePosCache[off] = qx;
  _reticlePosCache[off + 1] = qy;
  aimReticleList[idx].style.transform = `translate3d(${qx * 0.25}px, ${qy * 0.25}px, 0)`;
}

const _reticleDomCache = { dual: null, vis0: null, vis1: null, fire0: null, fire1: null, touch0: null, touch1: null, pcAim: null };
export function updateAimReticleState() {
  if (!aimReticle || !aimReticle2) return;
  const state = _rt.getState();
  const dual = hasDualLaser() || hasOverdrive();
  const show = (pcAimActive || touchAimActive) && state.started && !state.gameOver && !state.paused && !state.isPortrait;
  const isFiring = show && fireHeld && !state.overheated;
  const isTouchAim = show && touchAimActive && !pcAimActive;
  if (dual !== _reticleDomCache.dual) {
    aimReticle.classList.toggle('dual-mode', dual);
    aimReticle2.classList.toggle('dual-mode', dual);
    _reticleDomCache.dual = dual;
  }
  const vis0 = show, vis1 = show && dual;
  if (vis0 !== _reticleDomCache.vis0) { aimReticle.classList.toggle('visible', vis0); _reticleDomCache.vis0 = vis0; }
  if (vis1 !== _reticleDomCache.vis1) { aimReticle2.classList.toggle('visible', vis1); _reticleDomCache.vis1 = vis1; }
  const fire0 = isFiring, fire1 = isFiring && dual;
  if (fire0 !== _reticleDomCache.fire0) { aimReticle.classList.toggle('firing', fire0); _reticleDomCache.fire0 = fire0; }
  if (fire1 !== _reticleDomCache.fire1) { aimReticle2.classList.toggle('firing', fire1); _reticleDomCache.fire1 = fire1; }
  const touch0 = isTouchAim, touch1 = isTouchAim && dual;
  if (touch0 !== _reticleDomCache.touch0) { aimReticle.classList.toggle('touch-aim', touch0); _reticleDomCache.touch0 = touch0; }
  if (touch1 !== _reticleDomCache.touch1) { aimReticle2.classList.toggle('touch-aim', touch1); _reticleDomCache.touch1 = touch1; }
  if (pcAimActive !== _reticleDomCache.pcAim) {
    document.body.classList.toggle('pc-aim-active', pcAimActive);
    _reticleDomCache.pcAim = pcAimActive;
  }
  if (show) {
    if (dual) updateDualReticlePositions(false);
    else if (state.autoLockTarget && state.autoLockTarget.active) updateSingleLockedReticlePosition();
  }
  updateLockOnReticleVisual();
}

// -----------------------------------------------------------------------------
// Analytical Aim, AutoLock, Lock-On Precision, Weapons Firing & Scatter
// -----------------------------------------------------------------------------
let _aimFrameId = -1;
const _rayHit = { t: Infinity, target: null };

function getRedShipHitboxes(rs) {
  if (rs.enemyKind === 'rammer') return RAMMER_HITBOXES;
  if (rs.enemyKind === 'enemy1') return ENEMY1_HITBOXES;
  if (rs.enemyKind === 'enemy2') return ENEMY2_HITBOXES;
  return REG_HITBOXES;
}

function getRedShipBroadRadius(rs) {
  if (rs.enemyKind === 'enemy1') return ENEMY1_BROAD_RADIUS;
  if (rs.enemyKind === 'enemy2') return ENEMY2_BROAD_RADIUS;
  return ENEMY_BROAD_RADIUS;
}

function getBossBroadRadius(bossObj) {
  if (bossObj.bossType === 4) return BOSS4_BROAD_RADIUS;
  if (bossObj.bossType === 3) return BOSS3_BROAD_RADIUS;
  if (bossObj.bossType === 2) return BOSS2_BROAD_RADIUS;
  return 5.2 * BOSS_SCALE;
}

function pickRayTarget(ray, boss2Pad, boss1Pad, redPad, includeMeteors = false) {
  const state = _rt.getState();
  const boss = _rt.getBoss();
  const redShips = _rt.getRedShips();
  const minions = _rt.getMinions();
  const meteors = _rt.getMeteors();
  let bestT = Infinity, target = null;
  if (state.isBossWave && boss.active) {
    const bp = boss.mesh.position;
    if (boss.bossType === 2 || boss.bossType === 3 || boss.bossType === 4) {
      const broadR = boss.bossType === 4 ? BOSS4_BROAD_RADIUS : (boss.bossType === 3 ? BOSS3_BROAD_RADIUS : BOSS2_BROAD_RADIUS);
      const boxes = boss.bossType === 4 ? BOSS4_HITBOXES : (boss.bossType === 3 ? BOSS3_HITBOXES : BOSS2_HITBOXES);
      const bScale = boss.bossType === 4 ? BOSS4_SCALE : 1;
      const localPad = boss.bossType === 4 ? (boss2Pad / BOSS4_SCALE) : boss2Pad;
      if (raySphereHit(ray, bp.x, bp.y, bp.z, broadR + boss2Pad) >= 0) {
        boss.mesh.updateMatrixWorld();
        _enemyInvMat.copy(boss.mesh.matrixWorld).invert();
        _localRayOrig.copy(ray.origin).applyMatrix4(_enemyInvMat);
        _localRayDir.copy(ray.origin).add(ray.direction).applyMatrix4(_enemyInvMat).sub(_localRayOrig);
        for (let b = 0; b < boxes.length; b++) {
          const t = slabBoxHitLocal(_localRayOrig.x, _localRayOrig.y, _localRayOrig.z, _localRayDir.x, _localRayDir.y, _localRayDir.z, boxes[b], localPad, true);
          if (t > 0 && t < bestT) { bestT = t; target = boss; }
        }
      }
      void bScale;
    } else {
      for (let b = 0; b < 3; b++) {
        const bx = b === 0 ? bp.x : bp.x + (b === 1 ? -3.2 : 3.2) * BOSS_SCALE;
        const t = raySphereHit(ray, bx, bp.y, bp.z, (b === 0 ? 5.2 : 2.2) * BOSS_SCALE + boss1Pad);
        if (t > 0 && t < bestT) { bestT = t; target = boss; }
      }
    }
  }
  if (!state.isStormWave) {
    for (let i = 0; i < RED_SHIP_POOL; i++) {
      const rs = redShips[i];
      if (!rs.active) continue;
      const rp = rs.mesh.position;
      const broadR = getRedShipBroadRadius(rs);
      if (raySphereHit(ray, rp.x, rp.y, rp.z, broadR + redPad) < 0) continue;
      rs.model.updateWorldMatrix(true, false);
      _enemyInvMat.copy(rs.model.matrixWorld).invert();
      _localRayOrig.copy(ray.origin).applyMatrix4(_enemyInvMat);
      _localRayDir.copy(ray.direction).transformDirection(_enemyInvMat);
      const boxes = getRedShipHitboxes(rs);
      const localPad = redPad / (rs.scale || 1);
      for (let b = 0; b < boxes.length; b++) {
        const t = slabBoxHitLocal(_localRayOrig.x, _localRayOrig.y, _localRayOrig.z, _localRayDir.x, _localRayDir.y, _localRayDir.z, boxes[b], localPad, true);
        if (t > 0 && t < bestT) { bestT = t; target = rs; }
      }
    }
    if (minions) {
      for (let i = 0; i < MINION_POOL_SIZE; i++) {
        const mn = minions[i];
        if (!mn.active) continue;
        const mp = mn.mesh.position;
        const t = raySphereHit(ray, mp.x, mp.y, mp.z, MINION_HITBOX_RADIUS + redPad);
        if (t > 0 && t < bestT) { bestT = t; target = mn; }
      }
    }
  }
  if (includeMeteors && !state.isBossWave) {
    for (let i = 0; i < METEOR_POOL_SIZE; i++) {
      const m = meteors[i];
      if (!m.active) continue;
      const mp = m.mesh.position;
      const t = raySphereHit(ray, mp.x, mp.y, mp.z, m.radius * 1.15);
      if (t > 0 && t < bestT) { bestT = t; target = m; }
    }
  }
  _rayHit.t = bestT;
  _rayHit.target = target;
  return _rayHit;
}

export const orientBolt = (bolt, tx, ty, tz) => {
  _vA.set(tx, ty, tz);
  _boltLookMat.lookAt(bolt.pos, _vA, _upAxis);
  bolt.quat.setFromRotationMatrix(_boltLookMat);
};

const getTouchAimReach = () => 1.55;

function computeAimDirectionAndLateral() {
  const dual = hasDualLaser();
  const over = hasOverdrive();
  const sniper = hasSnipershot();
  const wingActive = dual || over;
  const wingOffset = sniper ? wingGunMuzzleSniper : wingGunMuzzleStd;
  const noseOffset = sniper ? noseGunMuzzleSniper : noseGunMuzzleStd;
  if (over) {
    _muzzleWorldL.copy(wingOffset).applyMatrix4(wingGunPivotL.matrixWorld);
    _muzzleWorldR.copy(wingOffset).applyMatrix4(wingGunPivotR.matrixWorld);
    _muzzleWorldL2.copy(wingOffset).applyMatrix4(wingGunPivotL2.matrixWorld);
    _muzzleWorldR2.copy(wingOffset).applyMatrix4(wingGunPivotR2.matrixWorld);
    _vA.copy(_muzzleWorldL).add(_muzzleWorldL2).multiplyScalar(0.5);
    _vB.copy(_muzzleWorldR).add(_muzzleWorldR2).multiplyScalar(0.5);
    _muzzleCenter.copy(_vA).add(_vB).multiplyScalar(0.5);
    _dualLatVec.copy(_vB).sub(_vA).multiplyScalar(0.5);
  } else if (dual) {
    _muzzleWorldL.copy(wingOffset).applyMatrix4(wingGunPivotL.matrixWorld);
    _muzzleWorldR.copy(wingOffset).applyMatrix4(wingGunPivotR.matrixWorld);
    _muzzleCenter.copy(_muzzleWorldL).add(_muzzleWorldR).multiplyScalar(0.5);
    _dualLatVec.copy(_muzzleWorldR).sub(_muzzleWorldL).multiplyScalar(0.5);
  } else {
    _muzzleCenter.copy(noseOffset).applyMatrix4(gunPivot.matrixWorld);
    _dualLatVec.set(DUAL_LASER_HALF_OFFSET, 0, 0);
  }
  if (pcAimActive || touchAimActive) {
    _sharedAimDir.copy(_aimPoint).sub(_muzzleCenter);
    if (_sharedAimDir.z >= -0.5 || _sharedAimDir.lengthSq() < 0.001) {
      (wingActive ? wingGunPivotL : gunPivot).getWorldQuaternion(_gunTargetWorldQuat);
      _sharedAimDir.set(0, 0, -1).applyQuaternion(_gunTargetWorldQuat);
    }
    _sharedAimDir.normalize();
  } else {
    _sharedAimDir.set(0, 0, -1);
  }
  if (!wingActive) {
    _dualLatVec.crossVectors(_sharedAimDir, _upAxis);
    if (_dualLatVec.lengthSq() < 1e-5) _dualLatVec.set(1, 0, 0);
    else _dualLatVec.normalize();
    _dualLatVec.multiplyScalar(DUAL_LASER_HALF_OFFSET);
  }
}

let _autoLockFrameId = -1;
function computeRawAimNdcAndRay() {
  const state = _rt.getState();
  const camera = _rt.camera;
  if (pcAimActive) {
    _rawNdc.set(aimNDC.x, aimNDC.y);
  } else {
    const reach = getTouchAimReach();
    _rawAimPt.set(state.shipX + aimInput.x * (state.boundsX * reach), state.shipY + aimInput.y * (state.boundsY * reach), -32);
    _vC.copy(_rawAimPt).project(camera);
    _rawNdc.set(_vC.x, _vC.y);
  }
  raycaster.setFromCamera(_rawNdc, camera);
  _rawRay.copy(raycaster.ray);
}

function isAutoLockTargetInRange(pos, hitRadius, ndcLim, worldLim, checkReticleAlso) {
  const camera = _rt.camera;
  const viewWidth = _rt.getViewWidth();
  const viewHeight = _rt.getViewHeight();
  if (pos.z > -3.5 || pos.z < -175) return -1;
  _vC.copy(pos).project(camera);
  if (_vC.z < -1 || _vC.z > 1 || Math.abs(_vC.x) > 1.05 || Math.abs(_vC.y) > 1.05) return -1;
  const aspect = viewWidth > 0 && viewHeight > 0 ? viewWidth / viewHeight : 16 / 9;
  const rawNdcDist = Math.hypot((_vC.x - _rawNdc.x) * aspect, _vC.y - _rawNdc.y);
  const rawWorldDist = Math.max(0, _rawRay.distanceToPoint(pos) - hitRadius);
  if (checkReticleAlso) {
    let retNdcDist = Math.hypot((_vC.x - _curReticleNdc.x) * aspect, _vC.y - _curReticleNdc.y);
    if (hasDualLaser() || hasOverdrive()) {
      const dL = Math.hypot((_vC.x - _dualNdcL.x) * aspect, _vC.y - _dualNdcL.y);
      const dR = Math.hypot((_vC.x - _dualNdcR.x) * aspect, _vC.y - _dualNdcR.y);
      if (dL < retNdcDist) retNdcDist = dL;
      if (dR < retNdcDist) retNdcDist = dR;
    }
    return (retNdcDist <= ndcLim && rawNdcDist <= ndcLim && rawWorldDist <= worldLim) ? rawNdcDist : -1;
  }
  return (rawNdcDist <= ndcLim * 1.15 && rawWorldDist <= worldLim * 1.15) ? rawNdcDist : -1;
}

function updateAutoLockTarget() {
  const frameCounter = _rt.getFrameCounter();
  if (_autoLockFrameId === frameCounter) return;
  _autoLockFrameId = frameCounter;
  const state = _rt.getState();
  const boss = _rt.getBoss();
  const redShips = _rt.getRedShips();
  const minions = _rt.getMinions();
  const meteors = _rt.getMeteors();
  if (!hasAutoLock() || !(pcAimActive || touchAimActive) || !state.started || state.gameOver || state.paused || state.isPortrait) {
    if (state.autoLockTarget) { state.autoLockTarget = null; updateLockOnReticleVisual(); }
    return;
  }
  const ndcLim = AUTOLOCK_NDC_RADIUS, worldLim = AUTOLOCK_WORLD_RADIUS;
  computeRawAimNdcAndRay();

  if (state.autoLockTarget) {
    const cur = state.autoLockTarget;
    if (!cur.active) {
      state.autoLockTarget = null;
    } else {
      const curHitR = cur === boss
        ? getBossBroadRadius(boss)
        : (cur.isMinion ? MINION_HITBOX_RADIUS : (typeof cur.radius === 'number' ? cur.radius : getRedShipBroadRadius(cur)));
      if (isAutoLockTargetInRange(cur.mesh.position, curHitR, ndcLim, worldLim, false) >= 0) {
        updateLockOnReticleVisual();
        return;
      }
      state.autoLockTarget = null;
    }
  }

  if (!state.autoLockTarget) {
    let bestTarget = null, bestScore = Infinity;
    _curReticleNdc.copy(_rawNdc);
    if (state.isBossWave && boss.active) {
      const hitR = getBossBroadRadius(boss);
      const d = isAutoLockTargetInRange(boss.mesh.position, hitR, ndcLim, worldLim, true);
      if (d >= 0 && d * 0.85 < bestScore) { bestScore = d * 0.85; bestTarget = boss; }
    }
    if (!state.isStormWave) {
      for (let i = 0; i < RED_SHIP_POOL; i++) {
        const rs = redShips[i];
        if (!rs.active) continue;
        const d = isAutoLockTargetInRange(rs.mesh.position, getRedShipBroadRadius(rs), ndcLim, worldLim, true);
        if (d >= 0 && d * 0.85 < bestScore) { bestScore = d * 0.85; bestTarget = rs; }
      }
      if (minions) {
        for (let i = 0; i < MINION_POOL_SIZE; i++) {
          const mn = minions[i];
          if (!mn.active) continue;
          const d = isAutoLockTargetInRange(mn.mesh.position, MINION_HITBOX_RADIUS, ndcLim, worldLim, true);
          if (d >= 0 && d * 0.88 < bestScore) { bestScore = d * 0.88; bestTarget = mn; }
        }
      }
    }
    if (!state.isBossWave) {
      for (let i = 0; i < METEOR_POOL_SIZE; i++) {
        const m = meteors[i];
        if (!m.active) continue;
        const d = isAutoLockTargetInRange(m.mesh.position, m.radius, ndcLim, worldLim, true);
        if (d >= 0 && d < bestScore) { bestScore = d; bestTarget = m; }
      }
    }
    state.autoLockTarget = bestTarget;
    if (bestTarget) sfx.lockAcquire(true);
    updateLockOnReticleVisual();
  }
}

function updateSingleLockedReticlePosition() {
  const camera = _rt.camera;
  const viewWidth = _rt.getViewWidth();
  const viewHeight = _rt.getViewHeight();
  _vC.copy(_aimPoint).project(camera);
  _curReticleNdc.set(_vC.x, _vC.y);
  setReticleScreenPos(0, (_vC.x * 0.5 + 0.5) * viewWidth, (-_vC.y * 0.5 + 0.5) * viewHeight);
}

let _dualReticleFrameId = -1;
function updateDualReticlePositions(force = false) {
  const frameCounter = _rt.getFrameCounter();
  if (!(pcAimActive || touchAimActive) || !(hasDualLaser() || hasOverdrive())) return;
  if (!force && _dualReticleFrameId === frameCounter && !aimDirty) return;
  _dualReticleFrameId = frameCounter;
  const camera = _rt.camera;
  const viewWidth = _rt.getViewWidth();
  const viewHeight = _rt.getViewHeight();
  computeAimDirectionAndLateral();
  _dualAimL.copy(_aimPoint).sub(_dualLatVec);
  _dualAimR.copy(_aimPoint).add(_dualLatVec);
  _vC.copy(_dualAimL).project(camera);
  _dualNdcL.set(_vC.x, _vC.y);
  setReticleScreenPos(0, (_vC.x * 0.5 + 0.5) * viewWidth, (-_vC.y * 0.5 + 0.5) * viewHeight);
  _vC.copy(_dualAimR).project(camera);
  _dualNdcR.set(_vC.x, _vC.y);
  setReticleScreenPos(1, (_vC.x * 0.5 + 0.5) * viewWidth, (-_vC.y * 0.5 + 0.5) * viewHeight);
}

function updateAimPoint() {
  if (!(pcAimActive || touchAimActive)) return;
  const state = _rt.getState();
  const camera = _rt.camera;
  const viewWidth = _rt.getViewWidth();
  const viewHeight = _rt.getViewHeight();
  const frameCounter = _rt.getFrameCounter();
  const wingActive = hasDualLaser() || hasOverdrive();
  updateAutoLockTarget();
  if (state.autoLockTarget && state.autoLockTarget.active) {
    _aimPoint.copy(state.autoLockTarget.mesh.position);
    if (_aimPoint.z > -4) _aimPoint.z = -4;
    if (wingActive) updateDualReticlePositions(false);
    else updateSingleLockedReticlePosition();
    return;
  }
  if (pcAimActive) {
    if (!aimDirty && _aimFrameId === frameCounter) return;
    _aimFrameId = frameCounter;
    aimDirty = false;
    _curReticleNdc.set(aimNDC.x, aimNDC.y);
    raycaster.setFromCamera(aimNDC, camera);
    const ray = raycaster.ray;
    const { t: bestT } = pickRayTarget(ray, 0.1, 0, 0.08, true);
    if (bestT < Infinity) {
      _aimPoint.copy(ray.origin).addScaledVector(ray.direction, bestT);
      if (_aimPoint.z < -4) {
        if (wingActive) updateDualReticlePositions(false);
        else setReticleScreenPos(0, (aimNDC.x * 0.5 + 0.5) * viewWidth, (-aimNDC.y * 0.5 + 0.5) * viewHeight);
        return;
      }
    }
    if (!ray.intersectPlane(aimPlane, _aimPoint) || _aimPoint.z > -4) {
      _aimPoint.copy(ray.origin).addScaledVector(ray.direction, 40);
      if (_aimPoint.z > -8) _aimPoint.z = -32;
    }
    if (wingActive) updateDualReticlePositions(false);
    else setReticleScreenPos(0, (aimNDC.x * 0.5 + 0.5) * viewWidth, (-aimNDC.y * 0.5 + 0.5) * viewHeight);
  } else if (touchAimActive) {
    const reach = getTouchAimReach();
    _aimPoint.set(state.shipX + aimInput.x * (state.boundsX * reach), state.shipY + aimInput.y * (state.boundsY * reach), -32);
    if (wingActive) {
      updateDualReticlePositions(false);
    } else {
      updateSingleLockedReticlePosition();
    }
  }
}

function spawnSingleNoseLaser() {
  const state = _rt.getState();
  if (!state.started || state.paused || state.gameOver || state.isPortrait || state.overheated) return;
  const dual = hasDualLaser(), over = hasOverdrive(), sniper = hasSnipershot();
  const wingActive = dual || over;
  const barrelCount = over ? 4 : (dual ? 2 : 1);
  shipRoot.updateMatrixWorld();
  if (wingActive) {
    wingGunPivotL.updateMatrixWorld(); wingGunPivotR.updateMatrixWorld();
    if (over) { wingGunPivotL2.updateMatrixWorld(); wingGunPivotR2.updateMatrixWorld(); }
  } else {
    gunPivot.updateMatrixWorld();
  }
  const laserSpeed = getPlayerLaserSpeed();
  if (pcAimActive || touchAimActive) updateAimPoint();
  computeAimDirectionAndLateral();

  const aimed = pcAimActive || touchAimActive;
  const vx = aimed ? _sharedAimDir.x * laserSpeed : 0;
  const vy = aimed ? _sharedAimDir.y * laserSpeed : 0;
  const vz = aimed ? _sharedAimDir.z * laserSpeed : -laserSpeed;
  const sx = (wingActive ? 1.45 : 1) * (sniper ? 1.18 : 1);
  const sz = (wingActive ? 1.15 : 1) * (sniper ? 1.38 : 1);
  const playerLasers = _rt.getPlayerLasers();

  for (let k = 0; k < barrelCount; k++) {
    const bolt = _rt.nextFreeInstanced(playerLasers);
    if (!bolt) break;
    if (wingActive) _muzzleWorld.copy(_muzzleWingList[k]);
    else _muzzleWorld.copy(_muzzleCenter);
    bolt.active = true;
    bolt.pos.copy(_muzzleWorld);
    bolt.px = _muzzleWorld.x; bolt.py = _muzzleWorld.y; bolt.pz = _muzzleWorld.z;
    bolt.scale.set(sx, sx, sz);
    bolt.vx = vx; bolt.vy = vy; bolt.vz = vz;

    if (aimed) {
      orientBolt(bolt, _muzzleWorld.x + _sharedAimDir.x, _muzzleWorld.y + _sharedAimDir.y, _muzzleWorld.z + _sharedAimDir.z);
    } else {
      _eulerTmp.set(0, 0, shipRoot.rotation.z * 0.25);
      bolt.quat.setFromEuler(_eulerTmp);
    }
  }
  state.heatCoolDelayTimer = HEAT_COOL_DELAY_SECONDS;
  const sfxMode = over ? (sniper ? 'overdriveSniper' : 'overdrive') : (dual ? (sniper ? 'dualSniper' : 'dual') : (sniper ? 'sniper' : 'standard'));
  sfx.laser(sfxMode);
}

const _scatterOrigin = new THREE.Vector3(), _scatterZAxis = new THREE.Vector3(0, 0, 1);
export function spawnScatterShots(impactPos, bulletDmg, ignoreRef) {
  const count = getScatterCount();
  if (count <= 0) return;
  const state = _rt.getState();
  const boss = _rt.getBoss();
  const redShips = _rt.getRedShips();
  const minions = _rt.getMinions();
  const meteors = _rt.getMeteors();
  const scatterShots = _rt.getScatterShots();
  _scatterOrigin.copy(impactPos);
  const stageDmg = bulletDmg * getScatterDamageMult();
  let bestTarget = null, bestDistSq = 120 * 120;
  if (!state.isStormWave) {
    for (let i = 0; i < RED_SHIP_POOL; i++) {
      const rs = redShips[i];
      if (!rs.active || rs === ignoreRef) continue;
      const pos = rs.mesh.position;
      if (pos.z < -170 || pos.z > 12) continue;
      const dSq = pos.distanceToSquared(_scatterOrigin);
      if (dSq < bestDistSq) { bestDistSq = dSq; bestTarget = pos; }
    }
    if (minions) {
      for (let i = 0; i < MINION_POOL_SIZE; i++) {
        const mn = minions[i];
        if (!mn.active || mn === ignoreRef) continue;
        const pos = mn.mesh.position;
        if (pos.z < -170 || pos.z > 12) continue;
        const dSq = pos.distanceToSquared(_scatterOrigin);
        if (dSq < bestDistSq) { bestDistSq = dSq; bestTarget = pos; }
      }
    }
  }
  if (state.isBossWave && boss.active && boss !== ignoreRef) {
    const pos = boss.mesh.position;
    const dSq = pos.distanceToSquared(_scatterOrigin);
    if (dSq < bestDistSq) { bestDistSq = dSq; bestTarget = pos; }
  }
  for (let i = 0; i < METEOR_POOL_SIZE; i++) {
    const m = meteors[i];
    if (!m.active || m === ignoreRef) continue;
    const pos = m.mesh.position;
    if (pos.z < -170 || pos.z > 12) continue;
    const dSq = pos.distanceToSquared(_scatterOrigin);
    if (dSq < bestDistSq) { bestDistSq = dSq; bestTarget = pos; }
  }
  let dirX, dirY, dirZ;
  if (bestTarget) {
    _vB.copy(bestTarget).sub(_scatterOrigin);
    const dist = _vB.length();
    if (dist > 0.001) {
      dirX = _vB.x / dist; dirY = _vB.y / dist; dirZ = _vB.z / dist;
    }
  }
  if (dirX === undefined) {
    const theta = Math.random() * Math.PI * 2;
    dirX = Math.cos(theta); dirY = Math.sin(theta); dirZ = 0;
  }
  const speed = 90;
  let spawnedAny = false;
  for (let k = 0; k < count; k++) {
    const sb = _rt.nextFreeInstanced(scatterShots);
    if (!sb) break;
    spawnedAny = true;
    const sign = k === 0 ? 1 : -1;
    const vxDir = dirX * sign, vyDir = dirY * sign, vzDir = dirZ * sign;
    sb.active = true;
    sb.pos.copy(_scatterOrigin);
    sb.px = _scatterOrigin.x; sb.py = _scatterOrigin.y; sb.pz = _scatterOrigin.z;
    sb.life = 1.0; sb.damage = stageDmg; sb.ignoreRef = ignoreRef;
    sb.vx = vxDir * speed; sb.vy = vyDir * speed; sb.vz = vzDir * speed;
    _vB.set(vxDir, vyDir, vzDir);
    sb.quat.setFromUnitVectors(_scatterZAxis, _vB);
  }
  if (spawnedAny) sfx.scatter();
}

export function triggerCapacitorSiphon() {
  const state = _rt.getState();
  const refund = getCapacitorSiphonReduction();
  if (refund <= 0 || debugHax.noOverheat) return;
  sfx.siphon();
  if (state.overheated) {
    const lockoutDur = getOverheatLockoutSeconds();
    state.overheatTimer = Math.max(0, state.overheatTimer - lockoutDur * refund);
    state.heat = Math.max(0, state.overheatTimer / lockoutDur);
    if (state.overheatTimer <= 0) {
      state.overheated = false; state.overheatTimer = 0; state.heat = 0; state.heatWarned = false;
      if (aimInput.active) fireHeld = true;
      sfx.coolReady();
      updateAimReticleState();
    }
    updateHeatMeterVisual();
  } else if (state.heat > 0) {
    state.heat = Math.max(0, state.heat - refund);
    if (state.heat < 0.68) state.heatWarned = false;
    updateHeatMeterVisual();
  }
}

function findEnemyUnderReticle() {
  if (!(pcAimActive || touchAimActive)) return null;
  const state = _rt.getState();
  const camera = _rt.camera;
  if (state.autoLockTarget && state.autoLockTarget.active && !state.autoLockTarget.isMeteor) {
    return state.autoLockTarget;
  }
  if (hasDualLaser() || hasOverdrive()) {
    updateDualReticlePositions(false);
    raycaster.setFromCamera(_dualNdcL, camera);
    const hitL = pickRayTarget(raycaster.ray, 0.35, 0.45, 0.28, false);
    let bestT = hitL.t, bestTarget = hitL.target;
    raycaster.setFromCamera(_dualNdcR, camera);
    const hitR = pickRayTarget(raycaster.ray, 0.35, 0.45, 0.28, false);
    if (hitR.target && hitR.t < bestT) { bestT = hitR.t; bestTarget = hitR.target; }
    return bestTarget;
  }
  if (state.autoLockTarget && state.autoLockTarget.active) {
    _lockNdc.copy(_curReticleNdc);
  } else if (pcAimActive) {
    _lockNdc.set(aimNDC.x, aimNDC.y);
  } else {
    const reach = getTouchAimReach();
    _aimPoint.set(state.shipX + aimInput.x * (state.boundsX * reach), state.shipY + aimInput.y * (state.boundsY * reach), -32);
    _vC.copy(_aimPoint).project(camera);
    _lockNdc.set(_vC.x, _vC.y);
  }
  raycaster.setFromCamera(_lockNdc, camera);
  return pickRayTarget(raycaster.ray, 0.35, 0.45, 0.28, false).target;
}

export function updateLockOn(dt) {
  const state = _rt.getState();
  const req = getLockOnReqSeconds();
  if (req <= 0) {
    if (state.lockTarget || state.lockTime > 0) { state.lockTarget = null; state.prevLockTarget = null; state.lockTime = 0; state.lockGrace = 0; updateLockOnReticleVisual(); }
    return;
  }
  if (state.lockTarget && !state.lockTarget.active) { state.lockTarget = null; state.prevLockTarget = null; state.lockTime = 0; state.lockGrace = 0; }
  const target = findEnemyUnderReticle();
  const prevTime = state.lockTime;
  if (target) {
    if (target !== state.prevLockTarget) sfx.lockAcquire(false);
    state.lockTime = target === state.lockTarget ? Math.min(req, state.lockTime + dt) : Math.min(req, dt);
    state.lockTarget = target; state.lockGrace = 0.14;
    if (prevTime < req && state.lockTime >= req) sfx.lockComplete();
  } else if (state.lockTarget) {
    if (state.lockGrace > 0) state.lockGrace = Math.max(0, state.lockGrace - dt);
    else if ((state.lockTime = Math.max(0, state.lockTime - dt * 2.5)) <= 0) state.lockTarget = null;
  }
  state.prevLockTarget = state.lockTarget;
  updateLockOnReticleVisual();
}

// -----------------------------------------------------------------------------
// Dual-Thumb Mobile Virtual Joysticks & PC Controls
// -----------------------------------------------------------------------------
const getSteerMaxRadius = () => 44 * (userSettings.joystickSize / 100);
const getAimMaxRadius = () => 42 * (userSettings.joystickSize / 100);
let activeSteerTouchId = null, activeAimTouchId = null, joyOriginX = 0, joyOriginY = 0, aimJoyOriginX = 0, aimJoyOriginY = 0;

export function clearKeys() { keys.up = keys.down = keys.left = keys.right = false; }

export function updateMousePosition(clientX, clientY) {
  const state = _rt.getState();
  const viewWidth = _rt.getViewWidth();
  const viewHeight = _rt.getViewHeight();
  aimTargetNDC.x = THREE.MathUtils.clamp((clientX / viewWidth) * 2 - 1, -1, 1);
  aimTargetNDC.y = THREE.MathUtils.clamp(-(clientY / viewHeight) * 2 + 1, -1, 1);
  const sensMult = THREE.MathUtils.clamp(userSettings.aimSensitivity / 100, 0.3, 2.2);
  if (sensMult >= 0.99 || !pcAimActive || !state.started || state.paused || state.gameOver) {
    aimNDC.copy(aimTargetNDC);
    aimDirty = true;
    _autoLockFrameId = -1;
    _dualReticleFrameId = -1;
    if ((hasDualLaser() || hasOverdrive() || hasAutoLock()) && pcAimActive && state.started && !state.gameOver && !state.paused && !state.isPortrait) {
      updateAimPoint();
    } else if (aimReticleList.length) {
      setReticleScreenPos(0, (aimNDC.x * 0.5 + 0.5) * viewWidth, (-aimNDC.y * 0.5 + 0.5) * viewHeight);
    }
  }
}

function applyJoystickClamp(dx, dy, maxR, deadzone, knobEl, out, allowInvertY = false, applyAimSens = false) {
  const dist = Math.hypot(dx, dy), scale = dist > maxR ? maxR / dist : 1;
  const cx = dx * scale, cy = dy * scale;
  knobEl.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
  const ySign = (allowInvertY && userSettings.invertJoyY) ? 1 : -1;
  const nx = cx / maxR, ny = (cy / maxR) * ySign, mag = Math.hypot(nx, ny);
  if (mag < deadzone) { out.x = 0; out.y = 0; return; }
  if (applyAimSens) {
    const normMag = Math.min(1, (mag - deadzone) / Math.max(0.01, 1 - deadzone));
    const sensMult = THREE.MathUtils.clamp(userSettings.aimSensitivity / 100, 0.3, 2.2);
    const curvedMag = Math.pow(normMag, 1 / sensMult);
    out.x = (nx / mag) * curvedMag;
    out.y = (ny / mag) * curvedMag;
  } else {
    out.x = nx;
    out.y = ny;
  }
}

export function endJoystick() {
  activeSteerTouchId = null; steerInput.active = false; steerInput.x = steerInput.y = 0;
  if (joystickBase) joystickBase.classList.remove('active');
  if (joystickKnob) joystickKnob.style.transform = 'translate3d(0px, 0px, 0px)';
}

export function endAimJoystick() {
  const state = _rt.getState();
  activeAimTouchId = null; aimInput.active = false; aimInput.x = aimInput.y = 0; touchAimActive = false;
  if (!pcAimActive && state) state.autoLockTarget = null;
  if (aimJoystickBase) aimJoystickBase.classList.remove('active');
  if (aimJoystickKnob) aimJoystickKnob.style.transform = 'translate3d(0px, 0px, 0px)';
}

const findTouch = (touches, id) => {
  for (let i = 0; i < touches.length; i++) if (touches[i].identifier === id) return touches[i];
  return null;
};

const markTouchMode = () => {
  lastTouchTime = performance.now();
  document.body.classList.add('touch-controls-active');
  if (pcAimActive) { pcAimActive = false; updateAimReticleState(); }
};

const KEY_DIR_MAP = { KeyW: 'up', ArrowUp: 'up', w: 'up', KeyS: 'down', ArrowDown: 'down', s: 'down', KeyA: 'left', ArrowLeft: 'left', a: 'left', KeyD: 'right', ArrowRight: 'right', d: 'right' };

function handleKey(e, pressed) {
  if (e.target instanceof Element && e.target.closest('input, textarea')) return;
  const state = _rt.getState();
  if (pressed && e.code === 'Escape') {
    if (_rt.onEscapeKey()) { e.preventDefault(); return; }
    if (state.started && !state.gameOver && !state.isPortrait) { e.preventDefault(); state.paused ? _rt.resumeGame() : _rt.pauseGame(); return; }
  }
  const dir = KEY_DIR_MAP[e.code] || KEY_DIR_MAP[e.key?.toLowerCase()];
  if (!dir) return;
  keys[dir] = pressed;
  if (pressed && state.started && !state.paused && !state.gameOver && !state.isPortrait) { e.preventDefault(); steerHint.classList.add('hidden'); }
}

const activatePcAim = (e) => {
  const state = _rt.getState();
  document.body.classList.remove('touch-controls-active');
  updateMousePosition(e.clientX, e.clientY);
  touchAimActive = false; pcAimActive = true;
  if (state.started && !state.paused && !state.gameOver && !state.isPortrait) { steerHint.classList.add('hidden'); aimHint.classList.add('hidden'); }
};

export const releaseAllInputs = () => { clearKeys(); endJoystick(); endAimJoystick(); if (fireHeld) triggerFireUp(); };

function triggerOverheat() {
  if (debugHax.noOverheat) return;
  const state = _rt.getState();
  state.heat = 1; state.heatCoolDelayTimer = 0; state.overheated = true; state.overheatTimer = getOverheatLockoutSeconds();
  fireHeld = false; sfx.overheat(); updateHeatMeterVisual(); updateAimReticleState();
}

function triggerFireDown() {
  const state = _rt.getState();
  if (!state.started || state.paused || state.gameOver || state.isPortrait) return;
  sfx.unlock();
  if (state.overheated) return;
  fireHeld = true; updateAimReticleState();
  if (state.fireCooldown <= 0) {
    spawnSingleNoseLaser();
    state.fireCooldown = getFireCooldownDuration();
    if (!debugHax.noOverheat) {
      state.heat = Math.min(1, state.heat + (0.015 * getHeatGenerationMultiplier()) / (getAttackSpeedMultiplier() * getHeatCapacityMultiplier()));
      if (state.heat >= 1) triggerOverheat();
      else {
        if (state.heat >= 0.8 && !state.heatWarned) { state.heatWarned = true; sfx.heatWarn(); }
        updateHeatMeterVisual();
      }
    }
  }
}

function triggerFireUp() { fireHeld = false; updateAimReticleState(); }

// -----------------------------------------------------------------------------
// Player Movement, Camera Chase, Weapons, Overheat & Laser Loop
// -----------------------------------------------------------------------------
export function updatePlayerAndWeapons(dt, elapsed, isBossStop) {
  const state = _rt.getState();
  const camera = _rt.camera;
  const playerLasers = _rt.getPlayerLasers();
  const enemyLasers = _rt.getEnemyLasers();

  const boss = _rt.getBoss();
  const targetAreaScale = (state.isBossWave && boss && boss.active) ? BOSS_PLAY_AREA_EXPANSION : 1.0;
  state.playAreaScale = THREE.MathUtils.damp(state.playAreaScale || 1.0, targetAreaScale, 3.2, dt);
  if (Math.abs(state.playAreaScale - targetAreaScale) < 0.0005) state.playAreaScale = targetAreaScale;
  if (state.baseBoundsX && state.baseBoundsY) {
    state.boundsX = state.baseBoundsX * state.playAreaScale;
    state.boundsY = state.baseBoundsY * state.playAreaScale;
  }

  let inputX = steerInput.x, inputY = steerInput.y, steeringNow = steerInput.active;
  if (!steerInput.active) {
    let kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), ky = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    const kmag = Math.hypot(kx, ky);
    if (kmag > 0) { if (kmag > 1) { kx /= kmag; ky /= kmag; } inputX = kx; inputY = ky; steeringNow = true; }
  }
  state.velX = THREE.MathUtils.damp(state.velX, inputX * 14.5, 11, dt);
  state.velY = THREE.MathUtils.damp(state.velY, inputY * 10.5, 11, dt);
  state.shipX = THREE.MathUtils.clamp(state.shipX + state.velX * dt, -state.boundsX, state.boundsX);
  state.shipY = THREE.MathUtils.clamp(state.shipY + state.velY * dt, -state.boundsY, state.boundsY);
  if (Math.abs(state.shipX) >= state.boundsX - 0.01 && Math.sign(state.velX) === Math.sign(state.shipX)) state.velX = THREE.MathUtils.damp(state.velX, 0, 14, dt);
  if (Math.abs(state.shipY) >= state.boundsY - 0.01 && Math.sign(state.velY) === Math.sign(state.shipY)) state.velY = THREE.MathUtils.damp(state.velY, 0, 14, dt);

  shipRoot.position.set(state.shipX, state.shipY, 0);
  shipRoot.rotation.z = THREE.MathUtils.damp(shipRoot.rotation.z, -state.velX * 0.055, 10, dt);
  shipRoot.rotation.x = THREE.MathUtils.damp(shipRoot.rotation.x, state.velY * 0.036, 10, dt);
  shipRoot.rotation.y = THREE.MathUtils.damp(shipRoot.rotation.y, -state.velX * 0.014, 10, dt);

  let shakeX = 0, shakeY = 0;
  if (state.shakeTimer > 0) {
    state.shakeTimer -= dt;
    const mag = state.shakeTimer * 0.9;
    shakeX = (Math.random() - 0.5) * mag; shakeY = (Math.random() - 0.5) * mag;
  }
  const camBaseY = CAMERA_POSITION[1] * (1 + (state.playAreaScale - 1) * 0.35);
  camera.position.x = THREE.MathUtils.damp(camera.position.x, state.shipX * 0.62 + shakeX, 7.5, dt);
  camera.position.y = THREE.MathUtils.damp(camera.position.y, state.shipY * 0.56 + camBaseY + shakeY, 7.5, dt);
  camera.position.z = THREE.MathUtils.damp(camera.position.z, CAMERA_POSITION[2] * state.playAreaScale, 3.2, dt);
  camera.lookAt(state.shipX * 0.86, state.shipY * 0.84 + 0.35, -18);
  camera.rotation.z = THREE.MathUtils.damp(camera.rotation.z, -state.velX * 0.008, 7, dt);
  camera.updateMatrixWorld();

  const overActive = hasOverdrive();
  const dualActive = hasDualLaser() || overActive;
  shipRoot.updateMatrixWorld();
  if (dualActive) {
    _muzzleWorldL.setFromMatrixPosition(wingGunPivotL.matrixWorld);
    _muzzleWorldR.setFromMatrixPosition(wingGunPivotR.matrixWorld);
    _gunWorldPos.copy(_muzzleWorldL).add(_muzzleWorldR).multiplyScalar(0.5);
  } else {
    _gunWorldPos.setFromMatrixPosition(gunPivot.matrixWorld);
  }
  const sensMult = THREE.MathUtils.clamp(userSettings.aimSensitivity / 100, 0.3, 2.2);
  if (pcAimActive || touchAimActive) {
    if (pcAimActive && sensMult < 0.99) {
      const mouseSpeed = 3.5 + 22 * Math.pow((sensMult - 0.3) / 0.7, 1.35);
      const prevX = aimNDC.x, prevY = aimNDC.y;
      aimNDC.x = THREE.MathUtils.damp(aimNDC.x, aimTargetNDC.x, mouseSpeed, dt);
      aimNDC.y = THREE.MathUtils.damp(aimNDC.y, aimTargetNDC.y, mouseSpeed, dt);
      if (Math.abs(aimNDC.x - prevX) > 1e-4 || Math.abs(aimNDC.y - prevY) > 1e-4) {
        aimDirty = true;
        _autoLockFrameId = -1;
        _dualReticleFrameId = -1;
      }
    }
    updateAimPoint();
    _aimDir.copy(_aimPoint).sub(_gunWorldPos);
    if (_aimDir.z > -4) { _aimDir.z = -4; _vA.copy(_gunWorldPos).add(_aimDir); } else _vA.copy(_aimPoint);
    _gunLookMat.lookAt(_gunWorldPos, _vA, _upAxis);
    _gunTargetWorldQuat.setFromRotationMatrix(_gunLookMat);
  } else _gunTargetWorldQuat.identity();
  shipRoot.getWorldQuaternion(_shipWorldQuatInv).invert();
  _gunLocalTargetQuat.copy(_shipWorldQuatInv).multiply(_gunTargetWorldQuat);
  const aimAlpha = 1 - Math.exp(-(12 + 12 * sensMult) * dt);
  if (dualActive) {
    wingGunPivotL.quaternion.slerp(_gunLocalTargetQuat, aimAlpha);
    wingGunPivotR.quaternion.slerp(_gunLocalTargetQuat, aimAlpha);
    wingGunPivotL.updateMatrixWorld();
    wingGunPivotR.updateMatrixWorld();
    if (overActive) {
      wingGunPivotL2.quaternion.slerp(_gunLocalTargetQuat, aimAlpha);
      wingGunPivotR2.quaternion.slerp(_gunLocalTargetQuat, aimAlpha);
      wingGunPivotL2.updateMatrixWorld();
      wingGunPivotR2.updateMatrixWorld();
    }
    if (pcAimActive || touchAimActive) updateDualReticlePositions(true);
  } else {
    gunPivot.quaternion.slerp(_gunLocalTargetQuat, aimAlpha);
    gunPivot.updateMatrixWorld();
  }

  updateActiveThrusterFlames(elapsed, isBossStop, steeringNow);
  if (state.invulnTimer > 0) {
    state.invulnTimer -= dt;
    shipRoot.visible = state.invulnTimer <= 0 || Math.floor(elapsed * 22) % 2 === 0;
  }

  if (state.fireCooldown > 0) state.fireCooldown -= dt;
  if (state.heatCoolDelayTimer > 0) state.heatCoolDelayTimer = Math.max(0, state.heatCoolDelayTimer - dt);
  if (state.overheated) {
    const lockoutDur = getOverheatLockoutSeconds();
    state.overheatTimer -= dt;
    state.heat = Math.max(0, state.overheatTimer / lockoutDur);
    if (state.overheatTimer <= 0) {
      state.overheated = false; state.overheatTimer = 0; state.heat = 0; state.heatWarned = false;
      if (aimInput.active) fireHeld = true;
      sfx.coolReady();
      updateAimReticleState();
    }
    updateHeatMeterVisual();
  } else if (fireHeld) {
    if (!debugHax.noOverheat) state.heat = Math.min(1, state.heat + dt / getHeatBuildSeconds());
    if (!debugHax.noOverheat && state.heat >= 1) triggerOverheat();
    else {
      if (state.heat >= 0.8 && !state.heatWarned) { state.heatWarned = true; sfx.heatWarn(); }
      if (state.fireCooldown <= 0) { spawnSingleNoseLaser(); state.fireCooldown = getFireCooldownDuration(); }
      updateHeatMeterVisual();
    }
  } else if (state.heat > 0 && state.heatCoolDelayTimer <= 0) {
    state.heat = Math.max(0, state.heat - dt / getHeatCoolSeconds());
    if (state.heat < 0.68) state.heatWarned = false;
    updateHeatMeterVisual();
  }

  activePlayerLaserCount = 0;
  const pLaserItems = playerLasers.items;
  for (let i = 0; i < PLAYER_LASER_POOL; i++) {
    const b = pLaserItems[i];
    if (!b.active) continue;
    b.px = b.pos.x; b.py = b.pos.y; b.pz = b.pos.z;
    b.pos.x += b.vx * dt; b.pos.y += b.vy * dt; b.pos.z += b.vz * dt;
    if (b.pos.z < -220 || Math.abs(b.pos.x) > 120 || Math.abs(b.pos.y) > 90) b.active = false;
    else activePlayerLasers[activePlayerLaserCount++] = b;
  }
  const eLaserItems = enemyLasers.items;
  for (let i = 0; i < ENEMY_LASER_POOL; i++) {
    const b = eLaserItems[i];
    if (!b.active) continue;
    b.pos.x += b.vx * dt; b.pos.y += b.vy * dt; b.pos.z += b.vz * dt;
    if (_rt.hitsPlayer(b.pos, 1.3, 1.25)) { b.active = false; _rt.applyPlayerDamage(b.damage ?? 0.5, b.pos); continue; }
    if (b.pos.z > 14 || Math.abs(b.pos.x) > 45 || Math.abs(b.pos.y) > 35) b.active = false;
  }
}

export function resetPlayerSessionVisuals(startMaxHp) {
  updatePlayerHullTexture(startMaxHp, startMaxHp);
  fireHeld = false;
  endAimJoystick();
  endJoystick();
  shipRoot.visible = true;
  shipRoot.position.set(0, 0, 0);
  shipRoot.rotation.set(0, 0, 0);
  gunPivot.quaternion.identity();
  for (let i = 0; i < wingGunPivots.length; i++) wingGunPivots[i].quaternion.identity();
  resetShieldEffects();
  syncPlayerWeaponModel();
}

export function updateIdleShipPose(dt, elapsed) {
  const state = _rt.getState();
  const camera = _rt.camera;
  if (state) {
    state.playAreaScale = THREE.MathUtils.damp(state.playAreaScale || 1.0, 1.0, 4.5, dt);
    if (Math.abs(state.playAreaScale - 1.0) < 0.0005) state.playAreaScale = 1.0;
    if (state.baseBoundsX && state.baseBoundsY) {
      state.boundsX = state.baseBoundsX * state.playAreaScale;
      state.boundsY = state.baseBoundsY * state.playAreaScale;
    }
  }
  shipRoot.position.set(0, Math.sin(elapsed * 2.1) * 0.22, 0);
  shipRoot.rotation.set(Math.sin(elapsed * 1.4) * 0.04, 0, Math.cos(elapsed * 1.3) * 0.08);
  gunPivot.quaternion.identity();
  for (let i = 0; i < wingGunPivots.length; i++) wingGunPivots[i].quaternion.identity();
  updateIdleThrusterFlames(elapsed);
  camera.position.x = THREE.MathUtils.damp(camera.position.x, 0, 6, dt);
  camera.position.y = THREE.MathUtils.damp(camera.position.y, CAMERA_POSITION[1], 6, dt);
  camera.position.z = THREE.MathUtils.damp(camera.position.z, CAMERA_POSITION[2], 6, dt);
  camera.lookAt(0, 0.35, -18);
}

// -----------------------------------------------------------------------------
// Player Initialization (Scene Mount, Textures, Reticles & Control Listeners)
// -----------------------------------------------------------------------------
let _playerInitialized = false;

export function initPlayerModule(hooks) {
  if (hooks && typeof hooks === 'object') Object.assign(_rt, hooks);
  if (_playerInitialized) return;
  _playerInitialized = true;

  initHullDamageTextures(_rt.renderer);

  if (_rt.scene) {
    _rt.scene.add(shipRoot);
    _rt.scene.add(shieldShardsMesh);
  }

  heatHudEl = $('heat-hud'); heatLabelEl = $('heat-label'); heatValueEl = $('heat-value'); heatFillEl = $('heat-fill');
  aimReticle = $('aim-reticle'); aimReticle2 = $('aim-reticle-2');
  aimReticle2.appendChild(aimReticle.firstElementChild.cloneNode(true));
  aimReticleList = [aimReticle, aimReticle2];
  reticleRings = aimReticleList.map((el) => el.querySelector('.reticle-ring'));
  reticleDots = aimReticleList.map((el) => el.querySelector('.reticle-dot'));
  reticleTickGroups = aimReticleList.map((el) => el.querySelectorAll('.reticle-tick'));
  reticleLockArcs = aimReticleList.map((el) => el.querySelector('.reticle-lock-arc'));
  reticleBrackets = aimReticleList.map((el) => el.querySelector('.reticle-bracket'));

  steerHint = $('steer-hint'); aimHint = $('aim-hint');
  steerZone = $('steer-zone'); joystickBase = $('joystick-base'); joystickKnob = $('joystick-knob');
  aimJoystickWrap = $('aim-joystick-wrap'); aimJoystickBase = $('aim-joystick-base'); aimJoystickKnob = $('aim-joystick-knob');

  steerZone.addEventListener('touchstart', (e) => {
    e.preventDefault(); markTouchMode();
    const state = _rt.getState();
    if (!state.started || state.paused || state.gameOver || state.isPortrait || activeSteerTouchId !== null || !e.changedTouches[0]) return;
    const t = e.changedTouches[0];
    activeSteerTouchId = t.identifier;
    sfx.unlock(); steerHint.classList.add('hidden');
    joyOriginX = t.clientX; joyOriginY = t.clientY; steerInput.active = true;
    joystickBase.style.transform = `translate3d(${t.clientX}px, ${t.clientY}px, 0)`;
    joystickBase.classList.add('active');
    applyJoystickClamp(0, 0, getSteerMaxRadius(), DEADZONE, joystickKnob, steerInput, true);
  }, { passive: false });

  steerZone.addEventListener('touchmove', (e) => {
    e.preventDefault(); lastTouchTime = performance.now();
    const t = activeSteerTouchId !== null ? findTouch(e.changedTouches, activeSteerTouchId) : null;
    if (t) applyJoystickClamp(t.clientX - joyOriginX, t.clientY - joyOriginY, getSteerMaxRadius(), DEADZONE, joystickKnob, steerInput, true);
  }, { passive: false });

  const onSteerEnd = (e) => {
    e.preventDefault(); lastTouchTime = performance.now();
    if (activeSteerTouchId !== null && findTouch(e.changedTouches, activeSteerTouchId)) endJoystick();
  };
  ['touchend', 'touchcancel'].forEach((ev) => steerZone.addEventListener(ev, onSteerEnd, { passive: false }));

  aimJoystickWrap.addEventListener('touchstart', (e) => {
    e.preventDefault(); e.stopPropagation(); markTouchMode();
    const state = _rt.getState();
    if (!state.started || state.paused || state.gameOver || state.isPortrait) return;
    sfx.unlock();
    if (activeAimTouchId === null && e.changedTouches[0]) {
      const t = e.changedTouches[0], rect = aimJoystickBase.getBoundingClientRect();
      activeAimTouchId = t.identifier;
      aimJoyOriginX = rect.left + rect.width * 0.5; aimJoyOriginY = rect.top + rect.height * 0.5;
      aimInput.active = touchAimActive = true;
      aimJoystickBase.classList.add('active'); aimHint.classList.add('hidden');
      applyJoystickClamp(t.clientX - aimJoyOriginX, t.clientY - aimJoyOriginY, getAimMaxRadius(), AIM_DEADZONE, aimJoystickKnob, aimInput, false, true);
      updateAimPoint(); triggerFireDown(); updateAimReticleState();
    }
  }, { passive: false });

  aimJoystickWrap.addEventListener('touchmove', (e) => {
    e.preventDefault(); e.stopPropagation(); lastTouchTime = performance.now();
    const t = activeAimTouchId !== null ? findTouch(e.changedTouches, activeAimTouchId) : null;
    if (!t) return;
    aimInput.active = touchAimActive = true;
    applyJoystickClamp(t.clientX - aimJoyOriginX, t.clientY - aimJoyOriginY, getAimMaxRadius(), AIM_DEADZONE, aimJoystickKnob, aimInput, false, true);
    updateAimPoint(); updateAimReticleState();
  }, { passive: false });

  const onAimEnd = (e) => {
    e.preventDefault(); e.stopPropagation(); lastTouchTime = performance.now();
    const t = activeAimTouchId !== null ? findTouch(e.changedTouches, activeAimTouchId) : null;
    if (!t) return;
    endAimJoystick(); triggerFireUp();
  };
  ['touchend', 'touchcancel'].forEach((ev) => aimJoystickWrap.addEventListener(ev, onAimEnd, { passive: false }));

  window.addEventListener('keydown', (e) => handleKey(e, true));
  window.addEventListener('keyup', (e) => handleKey(e, false));

  window.addEventListener('mousemove', (e) => {
    if (performance.now() - lastTouchTime < 700) return;
    activatePcAim(e); updateAimReticleState();
  });
  window.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || performance.now() - lastTouchTime < 700) return;
    activatePcAim(e); updateAimReticleState();
    const state = _rt.getState();
    if (!state.started || state.paused || state.gameOver || state.isPortrait) return;
    if (e.target instanceof Element && e.target.closest('button, a, input, [role="tab"], #start-overlay, #upgrades-overlay, #account-modal, #settings-modal, #pause-overlay, #gameover-overlay')) return;
    e.preventDefault(); triggerFireDown();
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0 && fireHeld && activeAimTouchId === null) triggerFireUp(); });
  document.addEventListener('mouseleave', () => { if (fireHeld && activeAimTouchId === null) triggerFireUp(); });

  window.addEventListener('blur', releaseAllInputs);
  document.addEventListener('visibilitychange', () => {
    sfx.onVisibility(document.hidden);
    if (document.hidden) { releaseAllInputs(); flushLocalProgressSave(); }
    else _rt.onVisibilityReturn();
  });
  window.addEventListener('pagehide', flushLocalProgressSave);

  applyEquippedSkinsToShip();
  syncPreRunPlayerState();
}

// VOIDSHOT — Object Pools, Regular Enemies, Meteor Storms & Bosses #1/#2/#3

import * as THREE from 'three';
import {
  PLAYER_LASER_POOL, SCATTER_POOL_SIZE, ENEMY_LASER_POOL, METEOR_POOL_SIZE,
  MAX_ACTIVE_ENEMIES, MAX_ACTIVE_ENEMY2, RED_SHIP_POOL, MINION_POOL_SIZE,
  SPARK_POOL_SIZE, CRIT_SPARK_POOL_SIZE, DEBRIS_POOL_SIZE, SMOKE_POOL_SIZE,
  BASE_METEOR_POINTS, BASE_ENEMY_POINTS, BASE_BOSS_POINTS,
  REG_ENEMY_BASE_HP, ENEMY1_SCALE, ENEMY1_BASE_HP, ENEMY1_LASER_BASE_DMG, ENEMY1_LASER_HALF_SPACING, ENEMY1_MUZZLE_OFFSETS,
  ENEMY2_BASE_HP, ENEMY2_MINIONS_PER_CYCLE, ENEMY2_DEPLOY_COOLDOWN, ENEMY2_MINION_BASE_DMG, ENEMY2_MINION_SPEED,
  BOSS_MAX_HP, BOSS2_MAX_HP, BOSS3_MAX_HP, BOSS4_MAX_HP,
  BOSS_SCALE, BOSS2_SCALE, BOSS3_SCALE, BOSS4_SCALE, BOSS_ROTATION,
  BOSS1_BEAM_WIDTH_FRAC, BOSS1_BEAM_HALF_HEIGHT, BOSS1_BEAM_DAMAGE, BOSS1_BEAM_TICK_INTERVAL,
  BOSS1_BEAM_BURST_COUNT, BOSS1_BEAM_CHARGE_SEC, BOSS1_BEAM_FIRE_SEC, BOSS1_BEAM_COOLDOWN_SEC,
  BOSS2_MIN_CHARGE_SPEED, BOSS2_MAX_CHARGE_SPEED, BOSS2_ANGLE_DEPTHS,
  BOSS2_ENGINE_PORT_COORDS, BOSS3_NOSE_MUZZLE_COORDS, BOSS3_SIDE_MUZZLE_COORDS,
  BOSS4_SPAWN_INTERVAL, BOSS4_SUMMONED_ENEMY_BASE_HP, BOSS4_CRATE_SPAWNS_PER_SIDE, BOSS4_CRATE_L_OFFSET, BOSS4_CRATE_R_OFFSET,
  getScoreMultiplier, getWaveEnemyCount,
  REG_HITBOXES, RAMMER_HITBOXES, ENEMY1_HITBOXES, ENEMY2_HITBOXES, PLAYER_COLLIDER_SPHERES,
  BOSS1_SCATTER_BOX, BOSS2_HITBOXES, BOSS3_HITBOXES, BOSS4_HITBOXES,
  ENEMY_BROAD_RADIUS, ENEMY1_BROAD_RADIUS, ENEMY2_BROAD_RADIUS, MINION_HITBOX_RADIUS,
  BOSS2_BROAD_RADIUS, BOSS3_BROAD_RADIUS, BOSS4_BROAD_RADIUS
} from './config.js';
import { sfx } from './audio.js';
import {
  debugHax, playerStats, scheduleLocalProgressSave
} from './storage.js';
import {
  stdMat, lambertMat, boxGeo, rotX, cylZ, torusFlat,
  mergeGeos, bakePart, addPart, withTrackedGeos, mergeBuckets, extrudeWing, bakeMirroredWings, bakeBoxes,
  _vA, _vB, _vC, _upAxis, _eulerTmp, _enemyInvMat, _playerToEnemyMat,
  _localSegA, _localSegB, _localPt, _zAxis,
  slabBoxHitLocal, sphereBoxHitLocal,
  shipRoot, activePlayerLasers, activePlayerLaserCount, resetActivePlayerLaserCount,
  hasDualLaser, hasOverdrive,
  getPlayerLaserDamage, getBaseCritChance, getCritChanceFor, getCritMultiplier,
  updateLockOnReticleVisual, orientBolt, spawnScatterShots, triggerCapacitorSiphon
} from './player.js';

// -----------------------------------------------------------------------------
// Runtime Bindings
// -----------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);

const _rt = {
  scene: null,
  camera: null,
  getState: () => null,
  getActiveParticleScale: () => 1,
  applyPlayerDamage: () => {},
  applyPlayerBeamDamage: () => {},
  syncHUD: () => {},
  syncBossHUD: () => {},
  syncStormHUD: () => {},
  showWaveBanner: () => {},
  unlockCheckpoint: () => {}
};

let bossHudEl = null;
let stormHudEl = null;

// -----------------------------------------------------------------------------
// 4. Enemy & Boss Spacecraft Builders
// -----------------------------------------------------------------------------
// Shared merged geometries & static materials for pooled Red Enemy Fighters and Blood-Red Rammers
const enemySharedAssets = (() => {
  const regDarkMat = stdMat(0x64748b, 0.56, 0.3, 0x1e293b, 0.14);
  const regAccentMat = stdMat(0x94a3b8, 0.46, 0.34, 0x1e293b, 0.14);
  const regCanopyMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.35, roughness: 0.12, emissive: 0x0f172a, emissiveIntensity: 0.2, envMapIntensity: 1.3 });
  const regGlowMat = new THREE.MeshBasicMaterial({ color: 0xff8080 });

  const regGeos = withTrackedGeos((track) => {
    const rb = { armor: [], dark: [], accent: [], canopy: [], glow: [] };
    const noseGeo = track(rotX(new THREE.ConeGeometry(0.24, 1.02, 6)));
    noseGeo.scale(0.96, 0.72, 1.0);
    bakePart(rb, 'accent', noseGeo, [0, -0.02, 2.04]);

    const fwdBodyGeo = track(cylZ(0.24, 0.46, 1.45, 6));
    fwdBodyGeo.scale(0.96, 0.72, 1.0);
    bakePart(rb, 'armor', fwdBodyGeo, [0, -0.02, 0.85]);

    const mainBodyGeo = track(cylZ(0.46, 0.52, 2.25, 6));
    mainBodyGeo.scale(1.12, 0.62, 1.0);
    bakePart(rb, 'armor', mainBodyGeo, [0, 0, -0.55]);
    bakePart(rb, 'dark', track(boxGeo(0.72, 0.24, 2.0)), [0, -0.15, -0.25]);

    const canopyGeo = track(new THREE.SphereGeometry(0.27, 8, 6));
    canopyGeo.scale(0.76, 0.58, 2.3);
    bakePart(rb, 'canopy', canopyGeo, [0, 0.24, 0.65]);

    bakeMirroredWings(rb, 'armor', [[0.3, 0.1], [0.74, -0.14], [0.74, -0.5], [0.36, -0.44]], 0.07, 0.02, [0, 0.02, 0.42]);
    bakeMirroredWings(rb, 'armor', [[0.42, -0.76], [2.25, -1.24], [2.2, -0.8], [0.56, 0.1]], 0.09, 0.025, [0, 0.02, -0.16]);
    bakeMirroredWings(rb, 'dark', [[0.42, -1.52], [1.16, -1.88], [1.1, -1.52], [0.46, -1.1]], 0.07, 0.02, [0, 0.01, -0.05]);

    const railGeo = track(boxGeo(0.1, 0.09, 0.74)), finGeo = track(boxGeo(0.08, 0.72, 0.76));
    const podGeo = track(cylZ(0.21, 0.24, 0.92, 8)), exhaustGeo = track(cylZ(0.15, 0.17, 0.14, 8));
    [-1, 1].forEach((s) => {
      bakePart(rb, 'dark', railGeo, [s * 2.25, 0.0, -1.04]);
      bakePart(rb, 'dark', finGeo, [s * 0.54, 0.36, -1.28], [-0.28, 0, -s * 0.32]);
      bakePart(rb, 'dark', podGeo, [s * 0.34, 0.03, -1.42]);
      bakePart(rb, 'glow', exhaustGeo, [s * 0.34, 0.03, -1.9]);
    });
    return { armor: mergeGeos(rb.armor), dark: mergeGeos(rb.dark), accent: mergeGeos(rb.accent), canopy: mergeGeos(rb.canopy), glow: mergeGeos(rb.glow) };
  });

  const darkTrimMat = stdMat(0x475569, 0.58, 0.3, 0x0f172a, 0.14);
  const darkVisorMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.35, roughness: 0.12, emissive: 0x0f172a, emissiveIntensity: 0.2, envMapIntensity: 1.3 });
  const darkGlowMat = new THREE.MeshBasicMaterial({ color: 0xff7b47 });

  const darkGeos = withTrackedGeos((track) => {
    const db = { armor: [], trim: [], visor: [], glow: [] };
    const frontWedge = track(cylZ(0.28, 0.56, 1.02, 4));
    frontWedge.rotateZ(Math.PI / 4);
    frontWedge.scale(1.16, 0.54, 1.0);
    bakePart(db, 'armor', frontWedge, [0, 0.0, 1.36]);
    bakePart(db, 'trim', track(boxGeo(0.92, 0.22, 0.28)), [0, -0.02, 1.74]);

    const midWedge = track(cylZ(0.56, 0.80, 1.20, 4));
    midWedge.rotateZ(Math.PI / 4);
    midWedge.scale(1.14, 0.62, 1.0);
    bakePart(db, 'armor', midWedge, [0, 0.0, 0.34]);

    const visorGeo = track(boxGeo(0.76, 0.22, 0.74));
    bakePart(db, 'visor', visorGeo, [0, 0.34, 0.40], [0.18, 0, 0]);

    const rearWedge = track(cylZ(0.80, 0.96, 1.54, 4));
    rearWedge.rotateZ(Math.PI / 4);
    rearWedge.scale(1.18, 0.58, 1.0);
    bakePart(db, 'armor', rearWedge, [0, 0.0, -0.96]);
    bakePart(db, 'trim', track(boxGeo(1.46, 0.32, 0.22)), [0, 0.0, -1.66]);
    bakePart(db, 'glow', track(boxGeo(0.94, 0.20, 0.10)), [0, 0.0, -1.76]);

    bakeMirroredWings(db, 'armor', [[1.14, -0.22], [1.78, -0.72], [1.72, -1.20], [1.18, -1.14]], 0.09, 0.02, [0, -0.06, 0]);

    const sidePodGeo = track(cylZ(0.24, 0.28, 1.76, 8));
    const sideIntakeGeo = track(cylZ(0.27, 0.27, 0.16, 8));
    const sideGlowGeo = track(cylZ(0.19, 0.21, 0.16, 8));
    const dorsalFinGeo = track(boxGeo(0.10, 0.54, 0.72));
    [-1, 1].forEach((s) => {
      bakePart(db, 'armor', sidePodGeo, [s * 1.18, 0.0, -0.62]);
      bakePart(db, 'trim', sideIntakeGeo, [s * 1.18, 0.0, 0.24]);
      bakePart(db, 'glow', sideGlowGeo, [s * 1.18, 0.0, -1.52]);
      bakePart(db, 'trim', dorsalFinGeo, [s * 0.54, 0.42, -1.08], [-0.20, 0, -s * 0.16]);
    });

    return {
      armor: mergeGeos(db.armor),
      trim: mergeGeos(db.trim),
      visor: mergeGeos(db.visor),
      glow: mergeGeos(db.glow)
    };
  });

  // Enemy #1 (Ref Image 1: sleek rounded-nose interceptor, gull/anhedral wings, under-wing twin cannons, twin nacelles & splayed tail fins)
  const e1DarkMat = stdMat(0x334155, 0.62, 0.30, 0x0f172a, 0.16);
  const e1TrimMat = stdMat(0x94a3b8, 0.48, 0.32, 0x1e293b, 0.14);
  const e1CanopyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.10, emissive: 0x0f172a, emissiveIntensity: 0.22, envMapIntensity: 1.4 });
  const e1GlowMat = new THREE.MeshBasicMaterial({ color: 0xff6b35 });

  const e1Geos = withTrackedGeos((track) => {
    const eb = { armor: [], dark: [], trim: [], canopy: [], glow: [] };
    // Smooth rounded nose + tapered forward fuselage + rear spine
    const noseCap = track(new THREE.SphereGeometry(0.36, 10, 8));
    noseCap.scale(0.95, 0.62, 2.25);
    bakePart(eb, 'armor', noseCap, [0, -0.02, 2.15]);

    const fwdFuse = track(cylZ(0.32, 0.56, 1.85, 8));
    fwdFuse.scale(1.02, 0.68, 1.0);
    bakePart(eb, 'armor', fwdFuse, [0, -0.01, 1.02]);

    const midFuse = track(cylZ(0.56, 0.60, 2.10, 8));
    midFuse.scale(1.08, 0.66, 1.0);
    bakePart(eb, 'armor', midFuse, [0, 0.02, -0.65]);

    bakePart(eb, 'dark', track(boxGeo(0.76, 0.20, 2.45)), [0, -0.18, 0.12]);
    bakePart(eb, 'trim', track(boxGeo(0.24, 0.08, 1.65)), [0, 0.24, -0.45]);

    // Teardrop sleek canopy
    const canopyGeo = track(new THREE.SphereGeometry(0.31, 10, 8));
    canopyGeo.scale(0.84, 0.62, 2.35);
    bakePart(eb, 'canopy', canopyGeo, [0, 0.26, 0.78]);

    // Gull/anhedral swept wings with curved fillets & tip rails
    const innerWingR = track(extrudeWing([[0.42, 0.35], [1.62, -0.48], [1.54, -1.26], [0.46, -1.35]], 0.11, 0.025));
    const innerWingL = track(extrudeWing([[-0.42, 0.35], [-1.62, -0.48], [-1.54, -1.26], [-0.46, -1.35]], 0.11, 0.025));
    bakePart(eb, 'armor', innerWingR, [0, 0.02, -0.22], [0, 0, -0.06]);
    bakePart(eb, 'armor', innerWingL, [0, 0.02, -0.22], [0, 0, 0.06]);

    const outerWingR = track(extrudeWing([[0, 0.25], [1.10, -0.35], [1.04, -0.92], [0, -0.58]], 0.09, 0.02));
    const outerWingL = track(extrudeWing([[0, 0.25], [-1.10, -0.35], [-1.04, -0.92], [0, -0.58]], 0.09, 0.02));
    bakePart(eb, 'armor', outerWingR, [1.52, -0.06, -0.66], [0, 0, -0.22]);
    bakePart(eb, 'armor', outerWingL, [-1.52, -0.06, -0.66], [0, 0, 0.22]);

    const tipRailGeo = track(boxGeo(0.11, 0.14, 0.92));
    const nacelleGeo = track(cylZ(0.24, 0.28, 1.38, 8));
    const intakeCollarGeo = track(cylZ(0.27, 0.27, 0.24, 8));
    const exhaustGeo = track(cylZ(0.18, 0.21, 0.18, 8));
    const tailFinGeo = track(extrudeWing([[0, 0.36], [0.42, -0.58], [0.06, -0.82], [-0.08, -0.18]], 0.08, 0.02));
    const pylonGeo = track(boxGeo(0.14, 0.28, 0.74));
    const gunHousingGeo = track(boxGeo(0.26, 0.24, 1.38));
    const gunBarrelGeo = track(cylZ(0.075, 0.095, 1.48, 8));
    const gunCollarGeo = track(cylZ(0.115, 0.115, 0.22, 8));
    const gunMuzzleGlowGeo = track(cylZ(0.065, 0.065, 0.16, 8));

    [-1, 1].forEach((s) => {
      // Wingtip rails
      bakePart(eb, 'dark', tipRailGeo, [s * 2.54, -0.26, -1.24]);
      // Twin dorsal engine nacelles & intakes
      bakePart(eb, 'dark', nacelleGeo, [s * 0.44, 0.18, -1.48]);
      bakePart(eb, 'trim', intakeCollarGeo, [s * 0.44, 0.22, -0.82]);
      bakePart(eb, 'glow', exhaustGeo, [s * 0.44, 0.18, -2.22]);
      // Splayed tail fins
      bakePart(eb, 'armor', tailFinGeo, [s * 0.56, 0.32, -1.42], [0.22, 0, -s * 0.42]);
      // Prominent slung under-wing twin cannons (offsets align with ENEMY1_MUZZLE_OFFSETS)
      bakePart(eb, 'trim', pylonGeo, [s * 1.66, -0.02, -0.35]);
      bakePart(eb, 'dark', gunHousingGeo, [s * 1.68, -0.14, -0.18]);
      bakePart(eb, 'armor', track(boxGeo(0.28, 0.14, 0.62)), [s * 1.68, -0.14, -0.45]);
      bakePart(eb, 'dark', gunBarrelGeo, [s * 1.68, -0.14, 0.72]);
      bakePart(eb, 'trim', gunCollarGeo, [s * 1.68, -0.14, 0.88]);
      bakePart(eb, 'glow', gunMuzzleGlowGeo, [s * 1.68, -0.14, 1.40]);
    });
    return {
      armor: mergeGeos(eb.armor), dark: mergeGeos(eb.dark), trim: mergeGeos(eb.trim),
      canopy: mergeGeos(eb.canopy), glow: mergeGeos(eb.glow)
    };
  });

  // Enemy #2 Minion Launcher Carrier (lighter red primary + dark red accents, ribbed cylindrical hull, 4 rear thrusters, front cargo bay doors)
  const e2DarkRedMat = stdMat(0x7f1d1d, 0.46, 0.36, 0x2a0508, 0.26);
  const e2TrimMat = stdMat(0x450a0a, 0.52, 0.38, 0x1c0303, 0.22);
  const e2CanopyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.80, roughness: 0.12, emissive: 0x0f172a, emissiveIntensity: 0.22, envMapIntensity: 1.35 });
  const e2GlowMat = new THREE.MeshBasicMaterial({ color: 0xff5a36 });

  const e2Geos = withTrackedGeos((track) => {
    const eb = { armor: [], accent: [], trim: [], canopy: [], glow: [] };
    // Main octagonal ribbed barrel hull (lighter red primary)
    const mainCyl = track(cylZ(0.86, 0.90, 4.95, 8));
    mainCyl.rotateZ(Math.PI / 8);
    mainCyl.scale(1.04, 0.92, 1.0);
    bakePart(eb, 'armor', mainCyl, [0, 0, 0.25]);

    // Front cargo prow frame & recessed glowing bay mouth (dark red accent frame)
    const prowRing = track(cylZ(0.92, 0.94, 1.25, 8));
    prowRing.rotateZ(Math.PI / 8);
    prowRing.scale(1.06, 0.94, 1.0);
    bakePart(eb, 'accent', prowRing, [0, 0, 2.88]);
    bakePart(eb, 'glow', track(boxGeo(1.12, 0.88, 0.18)), [0, 0, 3.36]);

    // Ribbed armored bands along the cargo fuselage (dark red ribs & deeper maroon trim)
    const ribBand = track(cylZ(0.96, 0.96, 0.18, 8));
    ribBand.rotateZ(Math.PI / 8);
    ribBand.scale(1.06, 0.95, 1.0);
    [2.32, 1.58, 0.45, -0.35, -1.15, -1.95].forEach((rz, idx) => {
      bakePart(eb, idx % 2 === 0 ? 'trim' : 'accent', ribBand, [0, 0, rz]);
    });

    // Aft hull block & control hump
    bakeBoxes(eb, track, [
      ['armor', 1.72, 1.24, 1.65, [0, 0.02, -2.55]],
      ['accent', 1.44, 0.56, 1.35, [0, 0.56, -2.55]],
      ['trim', 1.05, 0.22, 0.95, [0, 0.84, -2.55]],
      ['glow', 0.92, 0.34, 0.18, [0, 0.02, -3.42]]
    ]);

    // Forward dorsal cockpit bridge module behind front rib
    bakePart(eb, 'accent', track(boxGeo(0.76, 0.42, 1.24)), [0, 0.78, 1.22]);
    const bridgeCap = track(new THREE.SphereGeometry(0.32, 8, 6));
    bridgeCap.scale(0.88, 0.64, 1.65);
    bakePart(eb, 'canopy', bridgeCap, [0, 0.98, 1.32]);

    // Mid-body stub wings (lighter red upper plates with dark red outer edges)
    bakeMirroredWings(eb, 'accent', [[0.86, 1.72], [1.94, 1.12], [1.86, 0.44], [0.88, 0.52]], 0.18, 0.03, [0, -0.20, 0]);
    bakeMirroredWings(eb, 'armor', [[0.92, 1.48], [1.68, 1.02], [1.62, 0.62], [0.92, 0.72]], 0.12, 0.02, [0, -0.10, 0]);

    // 4 large rear thruster pods (dark red housings & nozzles with lighter red armored bands)
    const podBody = track(cylZ(0.34, 0.42, 1.82, 8));
    const podBand = track(cylZ(0.44, 0.44, 0.28, 8));
    const podNozzle = track(cylZ(0.28, 0.36, 0.34, 8));
    const podGlow = track(cylZ(0.24, 0.24, 0.16, 8));
    [-1, 1].forEach((sx) => {
      [-0.56, 0.56].forEach((sy) => {
        bakePart(eb, 'accent', podBody, [sx * 1.28, sy, -2.62]);
        bakePart(eb, 'armor', podBand, [sx * 1.28, sy, -2.32]);
        bakePart(eb, 'trim', podNozzle, [sx * 1.28, sy, -3.62]);
        bakePart(eb, 'glow', podGlow, [sx * 1.28, sy, -3.80]);
      });
    });

    return {
      armor: mergeGeos(eb.armor), accent: mergeGeos(eb.accent), trim: mergeGeos(eb.trim),
      canopy: mergeGeos(eb.canopy), glow: mergeGeos(eb.glow)
    };
  });

  // Shared hinged front nose bay door geometry for Enemy #2 (dark red accent panels & deeper dark red slats)
  const e2DoorAssets = withTrackedGeos((track) => {
    const dbL = { accent: [], trim: [] };
    const dbR = { accent: [], trim: [] };
    // Hinge is at x = ±0.88, z = 3.52 so door swings cleanly outward
    bakePart(dbL, 'accent', track(boxGeo(0.84, 1.18, 0.16)), [0.42, 0, 0.06]);
    bakePart(dbL, 'trim', track(boxGeo(0.72, 0.14, 0.20)), [0.42, 0.28, 0.08]);
    bakePart(dbL, 'trim', track(boxGeo(0.72, 0.14, 0.20)), [0.42, 0.0, 0.08]);
    bakePart(dbL, 'trim', track(boxGeo(0.72, 0.14, 0.20)), [0.42, -0.28, 0.08]);

    bakePart(dbR, 'accent', track(boxGeo(0.84, 1.18, 0.16)), [-0.42, 0, 0.06]);
    bakePart(dbR, 'trim', track(boxGeo(0.72, 0.14, 0.20)), [-0.42, 0.28, 0.08]);
    bakePart(dbR, 'trim', track(boxGeo(0.72, 0.14, 0.20)), [-0.42, 0.0, 0.08]);
    bakePart(dbR, 'trim', track(boxGeo(0.72, 0.14, 0.20)), [-0.42, -0.28, 0.08]);
    return {
      lAccent: mergeGeos(dbL.accent), lTrim: mergeGeos(dbL.trim),
      rAccent: mergeGeos(dbR.accent), rTrim: mergeGeos(dbR.trim)
    };
  });

  return {
    regDarkMat, regAccentMat, regCanopyMat, regGlowMat, regGeos,
    darkTrimMat, darkVisorMat, darkGlowMat, darkGeos,
    e1DarkMat, e1TrimMat, e1CanopyMat, e1GlowMat, e1Geos,
    e2DarkRedMat, e2TrimMat, e2CanopyMat, e2GlowMat, e2Geos, e2DoorAssets
  };
})();

function buildRedEnemyShip() {
  const group = new THREE.Group(), model = new THREE.Group();
  group.add(model);
  const regGroup = new THREE.Group(), regArmorMat = stdMat(0xf87171, 0.36, 0.34, 0x7f1d1d, 0.48);
  [['armor', regArmorMat], ['dark', enemySharedAssets.regDarkMat], ['accent', enemySharedAssets.regAccentMat], ['canopy', enemySharedAssets.regCanopyMat], ['glow', enemySharedAssets.regGlowMat]]
    .forEach(([k, m]) => addPart(regGroup, enemySharedAssets.regGeos[k], m));
  model.add(regGroup);

  const darkGroup = new THREE.Group();
  darkGroup.visible = false;
  const darkArmorMat = stdMat(0xb91c1c, 0.42, 0.36, 0x450a0a, 0.46);
  [['armor', darkArmorMat], ['trim', enemySharedAssets.darkTrimMat], ['visor', enemySharedAssets.darkVisorMat], ['glow', enemySharedAssets.darkGlowMat]]
    .forEach(([k, m]) => addPart(darkGroup, enemySharedAssets.darkGeos[k], m));
  model.add(darkGroup);

  const enemy1Group = new THREE.Group();
  enemy1Group.visible = false;
  const e1ArmorMat = stdMat(0xef4444, 0.36, 0.32, 0x7f1d1d, 0.44);
  [['armor', e1ArmorMat], ['dark', enemySharedAssets.e1DarkMat], ['trim', enemySharedAssets.e1TrimMat], ['canopy', enemySharedAssets.e1CanopyMat], ['glow', enemySharedAssets.e1GlowMat]]
    .forEach(([k, m]) => addPart(enemy1Group, enemySharedAssets.e1Geos[k], m));
  model.add(enemy1Group);

  const enemy2Group = new THREE.Group();
  enemy2Group.visible = false;
  const e2ArmorMat = stdMat(0xf87171, 0.34, 0.32, 0x991b1b, 0.48);
  [['armor', e2ArmorMat], ['accent', enemySharedAssets.e2DarkRedMat], ['trim', enemySharedAssets.e2TrimMat], ['canopy', enemySharedAssets.e2CanopyMat], ['glow', enemySharedAssets.e2GlowMat]]
    .forEach(([k, m]) => addPart(enemy2Group, enemySharedAssets.e2Geos[k], m));

  const e2DoorL = new THREE.Group();
  e2DoorL.position.set(-0.88, 0, 3.50);
  addPart(e2DoorL, enemySharedAssets.e2DoorAssets.lAccent, enemySharedAssets.e2DarkRedMat);
  addPart(e2DoorL, enemySharedAssets.e2DoorAssets.lTrim, enemySharedAssets.e2TrimMat);

  const e2DoorR = new THREE.Group();
  e2DoorR.position.set(0.88, 0, 3.50);
  addPart(e2DoorR, enemySharedAssets.e2DoorAssets.rAccent, enemySharedAssets.e2DarkRedMat);
  addPart(e2DoorR, enemySharedAssets.e2DoorAssets.rTrim, enemySharedAssets.e2TrimMat);
  enemy2Group.add(e2DoorL, e2DoorR);
  model.add(enemy2Group);

  return {
    group, model, regGroup, darkGroup, enemy1Group, enemy2Group,
    e2DoorL, e2DoorR,
    regArmorMat, darkArmorMat, e1ArmorMat, e2ArmorMat
  };
}

const bossCannonOffsets = [new THREE.Vector3(-3.1, -0.12, 2.8), new THREE.Vector3(3.1, -0.12, 2.8)];

// Updated 1st Boss Ship (Merged into 5 draw calls, preserving ring/prow/cannon silhouette & hit flash)
function buildBossShip() {
  const group = new THREE.Group();
  const crimsonMat = stdMat(0xc81e1e, 0.56, 0.32, 0x450a0a, 0.44);
  const darkCrimsonMat = stdMat(0x7f1d1d, 0.62, 0.36, 0x2b0505, 0.35);
  const darkTrimMat = stdMat(0x1e293b, 0.78, 0.28);
  const amberTrimMat = stdMat(0xf59e0b, 0.68, 0.26, 0x78350f, 0.4);
  const amberGlowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const buckets = { crimson: [], darkCrimson: [], darkTrim: [], amberTrim: [], amberGlow: [] };

  withTrackedGeos((track) => {
    bakePart(buckets, 'darkTrim', track(extrudeWing([
      [-0.68, 5.9], [0.68, 5.9], [1.15, 3.6], [1.62, 1.5], [1.62, -1.6], [1.12, -3.7],
      [0.78, -5.6], [-0.78, -5.6], [-1.12, -3.7], [-1.62, -1.6], [-1.62, 1.5], [-1.15, 3.6]
    ], 0.48, 0.14)), [0, 0.14, 0]);
    bakePart(buckets, 'crimson', track(extrudeWing([
      [-0.56, 5.75], [0.56, 5.75], [1.02, 3.3], [1.46, 1.3], [1.46, -1.4], [0.98, -3.4],
      [0.64, -5.35], [-0.64, -5.35], [-0.98, -3.4], [-1.46, -1.4], [-1.46, 1.3], [-1.02, 3.3]
    ], 0.42, 0.12)), [0, 0.32, 0]);

    const coreBulgeGeo = track(cylZ(1.05, 0.88, 5.6, 8));
    coreBulgeGeo.scale(1.38, 0.66, 1.0);
    bakePart(buckets, 'darkCrimson', coreBulgeGeo, [0, 0.16, 0.15]);
    bakePart(buckets, 'darkCrimson', track(extrudeWing([
      [-0.44, 3.9], [0.44, 3.9], [0.95, 1.6], [0.95, -1.7], [0.62, -3.9], [-0.62, -3.9], [-0.95, -1.7], [-0.95, 1.6]
    ], 0.24, 0.08)), [0, 0.56, 0]);

    bakeBoxes(buckets, track, [
      ['darkTrim', 1.18, 0.48, 3.2, [0, 0.72, 0.1]],
      ['crimson', 0.84, 0.3, 2.1, [0, 0.96, -0.15]],
      ['amberGlow', 0.92, 0.14, 0.48, [0, 0.86, 1.25]],
      ['amberTrim', 0.54, 0.12, 1.45, [0, 1.1, -0.2]],
      ['darkTrim', 0.64, 0.26, 2.35, [0, 0.34, 4.75]],
      ['amberGlow', 0.74, 0.18, 0.34, [0, 0.16, 5.88]],
      ['amberGlow', 0.92, 0.24, 0.35, [0, 0.14, -5.65]],
      ['darkTrim', 8.9, 0.36, 1.45, [0, 0.02, 0]]
    ]);
    bakeMirroredWings(buckets, 'crimson', [[0.92, 4.2], [2.15, 3.35], [1.95, 2.55], [1.02, 2.85]], 0.18, 0.05, [0, 0.06, 0]);
    bakeMirroredWings(buckets, 'amberGlow', [[1.08, 3.85], [1.72, 3.3], [1.6, 3.05], [1.06, 3.4]], 0.08, 0.02, [0, 0.14, 0]);
    bakeMirroredWings(buckets, 'crimson', [[0.78, -3.9], [1.95, -4.65], [1.75, -5.35], [0.68, -5.05]], 0.16, 0.05, [0, 0.08, 0]);

    const flankArmorGeo = track(boxGeo(1.75, 0.48, 1.7)), flankTrimGeo = track(boxGeo(1.4, 0.22, 0.44));
    [-2.85, 2.85].forEach((x) => { bakePart(buckets, 'crimson', flankArmorGeo, [x, 0.1, 0]); bakePart(buckets, 'amberTrim', flankTrimGeo, [x, 0.28, 0]); });

    const bayPodGeo = track(boxGeo(0.95, 0.38, 1.15)), bayGlowGeo = track(boxGeo(0.68, 0.18, 0.42));
    [[-2.15, 2.05, 0.45], [2.15, 2.05, -0.45], [-2.15, -2.05, -0.45], [2.15, -2.05, 0.45]].forEach(([x, z, ry]) => {
      bakePart(buckets, 'darkTrim', bayPodGeo, [x, -0.02, z], [0, ry, 0]);
      bakePart(buckets, 'amberGlow', bayGlowGeo, [x, 0.1, z], [0, ry, 0]);
    });

    bakePart(buckets, 'crimson', track(torusFlat(4.45, 0.44, 6, 24, 0.42)));
    bakePart(buckets, 'darkCrimson', track(torusFlat(4.52, 0.24, 6, 24, 0.52)), [0, 0.16, 0]);
    bakePart(buckets, 'darkTrim', track(torusFlat(4.82, 0.14, 5, 24, 0.48)));
    bakePart(buckets, 'amberGlow', track(torusFlat(3.96, 0.11, 5, 24, 0.46)));
    const lipGeo = track(torusFlat(4.06, 0.06, 5, 22, 0.48));
    bakePart(buckets, 'darkTrim', lipGeo, [0, 0.12, 0]);
    bakePart(buckets, 'darkTrim', lipGeo, [0, -0.12, 0]);

    const ribGeo = track(boxGeo(0.32, 0.42, 0.92));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) <= 0.94) bakePart(buckets, 'darkTrim', ribGeo, [Math.cos(a) * 4.48 * 1.08, 0.06, Math.sin(a) * 4.48], [0, -a + Math.PI / 2, 0]);
    }

    const podGeo = track(boxGeo(0.68, 0.46, 1.35)), barrelGeo = track(cylZ(0.16, 0.22, 1.4, 8)), muzzleGeo = track(boxGeo(0.24, 0.22, 0.3));
    bossCannonOffsets.forEach((off) => {
      bakePart(buckets, 'crimson', podGeo, [off.x, off.y + 0.08, off.z - 0.65]);
      bakePart(buckets, 'darkTrim', barrelGeo, [off.x, off.y, off.z - 0.35]);
      bakePart(buckets, 'amberGlow', muzzleGeo, [off.x, off.y, off.z + 0.28]);
    });
  });

  mergeBuckets(group, buckets, [['crimson', crimsonMat], ['darkCrimson', darkCrimsonMat], ['darkTrim', darkTrimMat], ['amberTrim', amberTrimMat], ['amberGlow', amberGlowMat]]);
  return {
    group,
    flashMaterials: [
      { mat: crimsonMat, baseEmissive: 0x450a0a }, { mat: darkCrimsonMat, baseEmissive: 0x2b0505 },
      { mat: darkTrimMat, baseEmissive: 0x000000 }, { mat: amberTrimMat, baseEmissive: 0x78350f }
    ]
  };
}

// Wave-15 Boss #2 (Image 1 Ultra-Slim Profile 3-View: dark red / black / gold, anhedral swept wings, front flank intakes, dorsal pod, splayed V-tail)
function buildBoss2Ship() {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const darkRedMat = stdMat(0x7f1d1d, 0.50, 0.34, 0x3b0707, 0.36);
  const crimsonWingMat = stdMat(0x991b1b, 0.46, 0.36, 0x450a0a, 0.32);
  const blackTrimMat = stdMat(0x0b0e14, 0.72, 0.28, 0x020617, 0.14);
  const goldTrimMat = stdMat(0xf59e0b, 0.30, 0.72, 0x451a03, 0.24);
  const goldGlowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const buckets = { darkRed: [], crimsonWing: [], blackTrim: [], goldTrim: [], goldGlow: [] };

  withTrackedGeos((track) => {
    // Ultra-slim tapered fuselage silhouette + tapered rear tail boom stinger
    bakePart(buckets, 'darkRed', track(extrudeWing([
      [-0.22, 4.10], [0.22, 4.10], [0.74, 2.35], [1.26, 0.75], [1.14, -1.35], [0.58, -2.55],
      [0.24, -4.42], [-0.24, -4.42], [-0.58, -2.55], [-1.14, -1.35], [-1.26, 0.75], [-0.74, 2.35]
    ], 0.26, 0.065)), [0, 0.08, 0]);
    bakePart(buckets, 'blackTrim', track(extrudeWing([
      [-0.18, 3.72], [0.18, 3.72], [0.52, 2.05], [0.84, 0.55], [0.68, -1.55], [0.34, -2.75],
      [0.18, -4.25], [-0.18, -4.25], [-0.34, -2.75], [-0.68, -1.55], [-0.84, 0.55], [-0.52, 2.05]
    ], 0.18, 0.045)), [0, 0.22, 0]);

    // Sleek needle nose cone + low forward canopy wedge
    const noseCone = track(rotX(new THREE.ConeGeometry(0.32, 1.15, 4)));
    noseCone.scale(0.95, 0.44, 1.0);
    bakePart(buckets, 'blackTrim', noseCone, [0, 0.02, 3.92]);
    bakePart(buckets, 'blackTrim', track(extrudeWing([
      [-0.20, 3.55], [0.20, 3.55], [0.34, 1.85], [-0.34, 1.85]
    ], 0.18, 0.04)), [0, 0.30, 0]);
    bakePart(buckets, 'goldTrim', track(boxGeo(0.30, 0.07, 1.25)), [0, 0.39, 2.75]);

    // Slim dorsal center turret/sensor pod + spine & slim rear stinger
    bakeBoxes(buckets, track, [
      ['crimsonWing', 0.46, 0.18, 2.45, [0, 0.34, 0.35]],
      ['blackTrim', 0.44, 0.20, 1.38, [0, 0.50, 0.10]],
      ['crimsonWing', 0.32, 0.14, 0.96, [0, 0.60, 0.06]],
      ['goldTrim', 0.36, 0.07, 0.72, [0, 0.67, 0.08]],
      ['goldGlow', 0.38, 0.08, 0.24, [0, 0.38, 1.85]],
      ['blackTrim', 0.46, 0.22, 2.10, [0, 0.04, -3.28]],
      ['darkRed', 0.32, 0.14, 1.58, [0, 0.16, -3.18]],
      ['goldTrim', 0.38, 0.08, 0.44, [0, 0.21, -3.72]],
      ['goldGlow', 0.34, 0.15, 0.20, [0, 0.06, -4.44]]
    ]);

    // Swept downward-canted (anhedral) tapered main wings + small downward wingtip vertical winglets + gold leading edges
    const wingMainGeo = track(extrudeWing([[0.0, 0.88], [3.35, -1.65], [3.08, -2.28], [0.0, -0.78]], 0.13, 0.03));
    const wingArmorGeo = track(extrudeWing([[0.12, 0.48], [2.28, -1.16], [2.02, -1.68], [0.08, -0.45]], 0.09, 0.02));
    const wingLeadGoldGeo = track(extrudeWing([[0.02, 0.94], [3.38, -1.62], [3.26, -1.78], [-0.02, 0.72]], 0.075, 0.015));
    const wingletGeo = track(boxGeo(0.11, 0.56, 0.86));
    const wingletTipGlowGeo = track(boxGeo(0.13, 0.14, 0.32));

    // Recessed twin front flank intakes flanking cockpit + gold intake lips
    const intakeHousingGeo = track(boxGeo(0.54, 0.28, 1.85));
    const intakeThroatGeo = track(boxGeo(0.38, 0.16, 0.45));
    const intakeGoldLipGeo = track(boxGeo(0.46, 0.07, 0.36));

    // Twin splayed upward outward-angled V-tail stabilizers
    const vTailGeo = track(extrudeWing([[0, 0.16], [1.45, -0.82], [1.18, -1.24], [0, -0.58]], 0.10, 0.025));
    const vTailGoldGeo = track(extrudeWing([[0.04, 0.16], [1.44, -0.80], [1.34, -0.94], [0.02, -0.02]], 0.06, 0.015));

    const rearThrusterPodGeo = track(boxGeo(0.36, 0.22, 0.88));
    const rearThrusterGlowGeo = track(boxGeo(0.26, 0.13, 0.18));

    [-1, 1].forEach((s) => {
      // Recessed front flank intakes flanking nose/cockpit
      bakePart(buckets, 'blackTrim', intakeHousingGeo, [s * 0.84, 0.06, 1.62], [0, -s * 0.14, 0]);
      bakePart(buckets, 'blackTrim', intakeThroatGeo, [s * 0.90, 0.04, 2.38], [0, -s * 0.14, 0]);
      bakePart(buckets, 'goldTrim', intakeGoldLipGeo, [s * 0.88, 0.19, 2.34], [0, -s * 0.14, 0]);
      bakePart(buckets, 'goldGlow', track(boxGeo(0.26, 0.09, 0.14)), [s * 0.89, 0.04, 2.54], [0, -s * 0.14, 0]);

      // Nose flank gold streaks
      bakePart(buckets, 'goldTrim', track(boxGeo(0.12, 0.07, 1.35)), [s * 0.44, 0.22, 2.75], [0, -s * 0.22, 0]);

      // Downward-canted anhedral main wings anchored at wing roots (+/- 1.05, 0.10, 0.12)
      const wg = s === 1 ? wingMainGeo : track(extrudeWing([[0.0, 0.88], [-3.35, -1.65], [-3.08, -2.28], [0.0, -0.78]], 0.13, 0.03));
      const wa = s === 1 ? wingArmorGeo : track(extrudeWing([[-0.12, 0.48], [-2.28, -1.16], [-2.02, -1.68], [-0.08, -0.45]], 0.09, 0.02));
      const wl = s === 1 ? wingLeadGoldGeo : track(extrudeWing([[-0.02, 0.94], [-3.38, -1.62], [-3.26, -1.78], [0.02, 0.72]], 0.075, 0.015));
      const wingAngleZ = -s * 0.25;
      bakePart(buckets, 'crimsonWing', wg, [s * 1.05, 0.06, 0.12], [0, 0, wingAngleZ]);
      bakePart(buckets, 'blackTrim', wa, [s * 1.05, 0.12, 0.12], [0, 0, wingAngleZ]);
      bakePart(buckets, 'goldTrim', wl, [s * 1.05, 0.09, 0.12], [0, 0, wingAngleZ]);

      // Small downward vertical wingtip strakes/winglets at the dropped wingtips
      const tipX = s * (1.05 + 3.22 * Math.cos(0.25));
      const tipY = 0.06 - 3.22 * Math.sin(0.25) - 0.24;
      bakePart(buckets, 'darkRed', wingletGeo, [tipX, tipY, -1.78], [0.18, 0, s * 0.18]);
      bakePart(buckets, 'goldGlow', wingletTipGlowGeo, [tipX + s * 0.04, tipY - 0.20, -1.96], [0.18, 0, s * 0.18]);

      // Twin splayed upward outward-angled V-tail stabilizers
      const vt = s === 1 ? vTailGeo : track(extrudeWing([[0, 0.16], [-1.45, -0.82], [-1.18, -1.24], [0, -0.58]], 0.10, 0.025));
      const vtg = s === 1 ? vTailGoldGeo : track(extrudeWing([[-0.04, 0.16], [-1.44, -0.80], [-1.34, -0.94], [-0.02, -0.02]], 0.06, 0.015));
      bakePart(buckets, 'blackTrim', vt, [s * 0.42, 0.18, -2.02], [0, 0, s * 0.46]);
      bakePart(buckets, 'goldTrim', vtg, [s * 0.42, 0.23, -2.02], [0, 0, s * 0.46]);
      bakePart(buckets, 'goldGlow', track(boxGeo(0.14, 0.08, 0.22)), [s * 1.62, 0.74, -2.96], [0, 0, s * 0.46]);

      // Rear flanking exhaust pods
      bakePart(buckets, 'blackTrim', rearThrusterPodGeo, [s * 0.78, 0.02, -2.42]);
      bakePart(buckets, 'goldGlow', rearThrusterGlowGeo, [s * 0.78, 0.02, -2.90]);
    });
  });

  mergeBuckets(group, buckets, [['darkRed', darkRedMat], ['crimsonWing', crimsonWingMat], ['blackTrim', blackTrimMat], ['goldTrim', goldTrimMat], ['goldGlow', goldGlowMat]]);
  return {
    group,
    flashMaterials: [
      { mat: darkRedMat, baseEmissive: 0x3b0707 }, { mat: crimsonWingMat, baseEmissive: 0x450a0a },
      { mat: blackTrimMat, baseEmissive: 0x020617 }, { mat: goldTrimMat, baseEmissive: 0x451a03 }
    ]
  };
}

// Wave-29 Boss #3 (Image 2 3-View Orthographic: elongated narrow nose with integrated nose cockpit,
// extended bottom-left under-nose cannon, broad mid-aft wing + vertical stacked twin-pod wingtip nacelles, clean dorsal module + rear V-fins)
function buildBoss3Ship() {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const hullRedMat = stdMat(0x7f1d1d, 0.44, 0.36, 0x2a0707, 0.24);
  const darkBlackMat = stdMat(0x0b0e14, 0.68, 0.28, 0x020617, 0.14);
  const goldTrimMat = stdMat(0xf59e0b, 0.30, 0.72, 0x451a03, 0.24);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0a1322, metalness: 0.90, roughness: 0.08, emissive: 0x16243a, emissiveIntensity: 0.28, envMapIntensity: 1.65 });
  const glowGoldMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const buckets = { red: [], black: [], gold: [], canopy: [], glow: [] };

  let sidePodGeos = null;
  withTrackedGeos((track) => {
    // Elongated narrow tapered forward nose & broad aft core body
    bakePart(buckets, 'red', track(extrudeWing([
      [-0.24, 6.28], [0.24, 6.28], [0.56, 3.65], [0.88, 1.15], [1.14, -1.25], [0.98, -4.15],
      [0.54, -5.45], [-0.54, -5.45], [-0.98, -4.15], [-1.14, -1.25], [-0.88, 1.15], [-0.56, 3.65]
    ], 0.48, 0.08)), [0, 0.02, 0]);
    // Sleek black upper nose deck sloping cleanly toward the forward cockpit brow (no separate rear cockpit)
    bakePart(buckets, 'black', track(extrudeWing([
      [-0.26, 5.42], [0.26, 5.42], [0.46, 3.15], [0.64, 0.65], [0.62, -2.55], [-0.62, -2.55], [-0.64, 0.65], [-0.46, 3.15]
    ], 0.22, 0.05)), [0, 0.26, 0]);
    // Lower ventral nose keel & chin
    bakePart(buckets, 'black', track(extrudeWing([
      [-0.22, 6.32], [0.22, 6.32], [0.50, 2.55], [0.66, -1.85], [0.40, -4.85], [-0.40, -4.85], [-0.66, -1.85], [-0.50, 2.55]
    ], 0.22, 0.045)), [0, -0.22, 0]);

    // Integrated tapered forward nose cockpit (only cockpit on the ship, built directly into the nose prow)
    const noseVisorCore = track(cylZ(0.16, 0.26, 1.24, 6));
    noseVisorCore.scale(1.20, 0.68, 1.0);
    bakePart(buckets, 'canopy', noseVisorCore, [0, 0.17, 5.86], [0.30, 0, 0]);
    bakePart(buckets, 'canopy', track(boxGeo(0.34, 0.16, 0.74)), [0, 0.11, 6.18], [0.28, 0, 0]);
    // Visor cheek windows & armored dark-red/black/gold nose framing struts
    const visorCheekGeo = track(boxGeo(0.085, 0.16, 0.98));
    const visorPillarGeo = track(boxGeo(0.075, 0.085, 1.18));
    [-1, 1].forEach((s) => {
      bakePart(buckets, 'canopy', visorCheekGeo, [s * 0.22, 0.15, 5.82], [0.28, -s * 0.16, -s * 0.22]);
      bakePart(buckets, 'black', visorPillarGeo, [s * 0.27, 0.20, 5.76], [0.30, -s * 0.16, 0]);
      bakePart(buckets, 'red', track(boxGeo(0.065, 0.07, 0.84)), [s * 0.30, 0.07, 5.92], [0.16, -s * 0.16, 0]);
      bakePart(buckets, 'gold', track(boxGeo(0.06, 0.07, 0.56)), [s * 0.29, -0.02, 6.16], [0, -s * 0.16, 0]);
    });
    // Nose cockpit brow plate, lower armored chin jaw & flush nose spine trim
    bakeBoxes(buckets, track, [
      ['red', 0.48, 0.12, 0.54, [0, 0.36, 5.26], [0.16, 0, 0]],
      ['black', 0.44, 0.12, 0.52, [0, 0.33, 5.42], [0.18, 0, 0]],
      ['gold', 0.40, 0.06, 0.26, [0, 0.41, 5.14]],
      ['red', 0.40, 0.14, 0.52, [0, -0.10, 6.40], [-0.14, 0, 0]],
      ['gold', 0.34, 0.09, 0.24, [0, -0.06, 6.60]],
      ['black', 0.36, 0.12, 0.92, [0, -0.22, 6.08]],
      ['gold', 0.24, 0.055, 0.72, [0, 0.39, 4.35]],
      ['gold', 0.18, 0.06, 1.95, [0, 0.38, 2.25]],
      // Clean low-profile aft dorsal spine & reactor housing (zero cockpit on main body)
      ['red', 1.24, 0.34, 2.55, [0, 0.56, -2.25]],
      ['red', 0.88, 0.20, 1.85, [0, 0.78, -2.42]],
      ['black', 1.30, 0.14, 1.45, [0, 0.56, -2.25]],
      ['gold', 1.08, 0.08, 0.32, [0, 0.66, -1.04]],
      ['gold', 0.82, 0.07, 0.18, [0, 0.89, -1.82]],
      ['gold', 0.82, 0.07, 0.18, [0, 0.89, -2.72]],
      ['glow', 0.76, 0.14, 0.20, [0, 0.56, -3.56]],
      ['glow', 0.78, 0.24, 0.22, [0, 0.08, -5.52]]
    ]);

    // Outward-angled twin rear V-fins on the dorsal module (matching Image 2 Top & Front views)
    const rearVFinGeo = track(extrudeWing([[0.18, -0.35], [0.78, -0.95], [0.64, -1.55], [0.06, -0.82]], 0.11, 0.025));
    const rearVFinGoldGeo = track(boxGeo(0.08, 0.34, 0.85));
    [-1, 1].forEach((s) => {
      const rf = s === 1 ? rearVFinGeo : track(extrudeWing([[-0.18, -0.35], [-0.78, -0.95], [-0.64, -1.55], [-0.06, -0.82]], 0.11, 0.025));
      bakePart(buckets, 'red', rf, [s * 0.46, 0.72, -2.08], [0, 0, s * 0.56]);
      bakePart(buckets, 'gold', rearVFinGoldGeo, [s * 0.86, 0.94, -2.88], [0.22, 0, -s * 0.52]);
    });

    // Mechanical flank cowlings & intake pockets along forward hull sides
    const flankCowlGeo = track(boxGeo(0.26, 0.36, 3.25));
    const flankGoldRailGeo = track(boxGeo(0.30, 0.08, 2.95));
    const ventLouverGeo = track(boxGeo(0.08, 0.20, 0.14));
    [-1, 1].forEach((s) => {
      bakePart(buckets, 'black', flankCowlGeo, [s * 0.84, 0.10, 0.45]);
      bakePart(buckets, 'gold', flankGoldRailGeo, [s * 0.86, 0.27, 0.45]);
      for (let v = 0; v < 5; v++) {
        bakePart(buckets, 'gold', ventLouverGeo, [s * 0.99, 0.10, 1.45 - v * 0.52]);
      }
    });

    // Extended underslung main nose cannon mounted on bottom-left underside of nose (+X port side, projecting well past nose tip)
    bakePart(buckets, 'black', track(boxGeo(0.24, 0.24, 1.45)), [0.28, -0.26, 5.15], [0, 0, -0.32]);
    bakePart(buckets, 'red', track(boxGeo(0.22, 0.16, 1.55)), [0.34, -0.30, 5.10]);
    bakePart(buckets, 'black', track(boxGeo(0.26, 0.24, 1.85)), [0.34, -0.38, 5.15]);
    bakePart(buckets, 'gold', track(boxGeo(0.30, 0.11, 0.46)), [0.34, -0.34, 5.56]);
    bakePart(buckets, 'black', track(cylZ(0.115, 0.135, 1.95, 8)), [0.34, -0.40, 6.75]);
    bakePart(buckets, 'gold', track(cylZ(0.13, 0.13, 0.16, 8)), [0.34, -0.40, 7.65]);
    bakePart(buckets, 'black', track(cylZ(0.082, 0.105, 2.10, 8)), [0.34, -0.40, 8.68]);
    bakePart(buckets, 'gold', track(cylZ(0.105, 0.088, 0.20, 8)), [0.34, -0.40, 9.70]);
    bakePart(buckets, 'glow', track(cylZ(0.062, 0.072, 0.18, 8)), [0.34, -0.40, 9.84]);

    // Broad mid-aft wing body with gold collar trim & dark dorsal vent pockets (Image 2 Top View)
    [
      ['red', [[0.84, 0.95], [2.56, -0.25], [2.50, -2.55], [0.84, -3.25]], 0.22, 0.045, 0.02],
      ['gold', [[0.76, 1.18], [1.28, 0.62], [1.22, -0.82], [0.74, -0.48]], 0.24, 0.03, 0.16],
      ['black', [[1.06, 0.25], [1.94, -0.45], [1.86, -1.75], [1.02, -1.25]], 0.12, 0.02, 0.15]
    ].forEach(([k, pts, d, b, y]) => bakeMirroredWings(buckets, k, pts, d, b, [0, y, 0]));

    // Vertical outer pylon struts linking upper + lower stacked wingtip pod nacelles + tiny outer vertical finlets
    const bracketGeo = track(boxGeo(0.40, 1.38, 1.85));
    const bracketGoldGeo = track(boxGeo(0.44, 0.16, 1.35));
    const wingtipFinletGeo = track(boxGeo(0.09, 0.42, 0.72));
    const enginePodGeo = track(boxGeo(0.54, 0.36, 1.68));
    const engineNozzleGeo = track(cylZ(0.17, 0.21, 0.32, 8));
    const engineGlowGeo = track(cylZ(0.13, 0.13, 0.16, 8));
    [-1, 1].forEach((s) => {
      bakePart(buckets, 'black', bracketGeo, [s * 2.52, -0.02, -1.28]);
      bakePart(buckets, 'gold', bracketGoldGeo, [s * 2.52, 0.62, -1.30]);
      bakePart(buckets, 'red', wingtipFinletGeo, [s * 2.68, 0.96, -1.72], [-0.24, 0, -s * 0.12]);
      bakePart(buckets, 'red', enginePodGeo, [s * 0.92, 0.08, -3.75]);
      bakePart(buckets, 'black', engineNozzleGeo, [s * 0.92, 0.08, -4.68]);
      bakePart(buckets, 'glow', engineGlowGeo, [s * 0.92, 0.08, -4.82]);
    });

    // Shared merged geometry for the 4 articulated stacked twin-pod side gun nacelles
    const sb = { red: [], black: [], gold: [], glow: [] };
    bakePart(sb, 'red', track(boxGeo(0.64, 0.58, 2.75)), [0, 0, -0.08]);
    bakePart(sb, 'black', track(boxGeo(0.70, 0.32, 1.25)), [0, -0.04, -0.25]);
    bakePart(sb, 'gold', track(boxGeo(0.50, 0.12, 1.95)), [0, 0.32, -0.14]);
    // Forward recessed grille cowling & gun barrel muzzle (Image 2 Front & Side views)
    bakePart(sb, 'black', track(boxGeo(0.56, 0.46, 0.68)), [0, 0, 1.32]);
    bakePart(sb, 'gold', track(boxGeo(0.46, 0.36, 0.12)), [0, 0, 1.66]);
    bakePart(sb, 'black', track(cylZ(0.11, 0.135, 0.34, 8)), [0, 0, 1.76]);
    bakePart(sb, 'glow', track(cylZ(0.08, 0.08, 0.14, 8)), [0, 0, 1.92]);
    bakePart(sb, 'glow', track(boxGeo(0.38, 0.18, 0.14)), [0, 0, -1.50]);
    sidePodGeos = { red: mergeGeos(sb.red), black: mergeGeos(sb.black), gold: mergeGeos(sb.gold), glow: mergeGeos(sb.glow) };
  });

  mergeBuckets(group, buckets, [['red', hullRedMat], ['black', darkBlackMat], ['gold', goldTrimMat], ['canopy', canopyMat], ['glow', glowGoldMat]]);

  // Stacked vertical twin-pod nacelles per wingtip: [0: upper-L, 1: lower-L, 2: upper-R, 3: lower-R]
  const sideCoords = [
    [-2.86, 0.56, -0.22],
    [-2.86, -0.58, -0.34],
    [2.86, 0.56, -0.22],
    [2.86, -0.58, -0.34]
  ];
  const sideGuns = sideCoords.map(([x, y, z]) => {
    const pod = new THREE.Group();
    pod.rotation.order = 'YXZ';
    addPart(pod, sidePodGeos.red, hullRedMat);
    addPart(pod, sidePodGeos.black, darkBlackMat);
    addPart(pod, sidePodGeos.gold, goldTrimMat);
    addPart(pod, sidePodGeos.glow, glowGoldMat);
    pod.position.set(x, y, z);
    pod.userData.restY = y;
    pod.userData.restZ = z;
    group.add(pod);
    return pod;
  });

  return {
    group,
    sideGuns,
    flashMaterials: [
      { mat: hullRedMat, baseEmissive: 0x2a0707 },
      { mat: darkBlackMat, baseEmissive: 0x020617 },
      { mat: goldTrimMat, baseEmissive: 0x451a03 }
    ]
  };
}

// Wave-39 Boss #4 Heavy Minion Carrier (Orthographically matched to 3-view Heavy Minion Carrier:
// de-weaponized tapered armored nose with recessed visor, sculpted cheek/shoulder blisters, circular dorsal radial hub,
// raised aft dorsal command turret, broad anhedral swept wings, articulated left/right wing drop crates, twin aft tail prongs & nacelles)
function buildBoss4Ship() {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const darkRedMat = stdMat(0x7f1d1d, 0.44, 0.36, 0x320707, 0.28);
  const blackMat = stdMat(0x0b0e14, 0.72, 0.30, 0x020617, 0.14);
  const charcoalMat = stdMat(0x181c24, 0.62, 0.34, 0x090d16, 0.16);
  const goldTrimMat = stdMat(0xf59e0b, 0.28, 0.76, 0x451a03, 0.26);
  const bridgeGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f253d, metalness: 0.88, roughness: 0.10, emissive: 0x164e63, emissiveIntensity: 0.32, envMapIntensity: 1.55 });
  const goldGlowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const buckets = { red: [], black: [], charcoal: [], gold: [], glass: [], glow: [] };
  let crateGeos = null;

  withTrackedGeos((track) => {
    // 1. Main sculpted lower/core hammerhead carrier hull (tapered blunt nose, flared cheeks, broad hexagonal midsection, aft waist)
    bakePart(buckets, 'red', track(extrudeWing([
      [-0.46, 6.20], [0.46, 6.20], [1.05, 5.10], [1.78, 3.15], [2.22, 1.15],
      [2.16, -1.65], [1.84, -3.85], [1.46, -5.15], [-1.46, -5.15], [-1.84, -3.85],
      [-2.16, -1.65], [-2.22, 1.15], [-1.78, 3.15], [-1.05, 5.10]
    ], 0.82, 0.14)), [0, -0.02, 0]);

    // 2. Stepped upper dorsal carapace sloping cleanly from the forward nose bay up over the reactor deck
    bakePart(buckets, 'black', track(extrudeWing([
      [-0.38, 5.95], [0.38, 5.95], [0.90, 4.75], [1.48, 2.85], [1.76, 0.85],
      [1.68, -2.15], [1.28, -4.35], [-1.28, -4.35], [-1.68, -2.15], [-1.76, 0.85],
      [-1.48, 2.85], [-0.90, 4.75]
    ], 0.42, 0.10)), [0, 0.44, 0]);

    // Upper dark-red spine overlay plating over mid/aft dorsal deck
    bakePart(buckets, 'red', track(extrudeWing([
      [-0.44, 4.10], [0.44, 4.10], [0.98, 2.35], [1.42, 0.65], [1.34, -1.95],
      [0.98, -3.95], [-0.98, -3.95], [-1.34, -1.95], [-1.42, 0.65], [-0.98, 2.35]
    ], 0.18, 0.06)), [0, 0.66, 0]);

    // 3. De-weaponized sculpted armored nose prow (zero gun barrels: recessed sensor bay, jaw bumper, nose canopy)
    const noseCap = track(new THREE.SphereGeometry(0.68, 12, 8));
    noseCap.scale(1.12, 0.62, 1.55);
    bakePart(buckets, 'red', noseCap, [0, 0.08, 5.38]);

    bakeBoxes(buckets, track, [
      // Lower chamfered armored nose jaw & recessed dark-blue sensor bay
      ['black', 1.14, 0.36, 1.08, [0, -0.30, 5.58]],
      ['charcoal', 0.96, 0.22, 0.88, [0, -0.46, 5.52]],
      ['glass', 0.86, 0.24, 0.44, [0, -0.10, 6.08]],
      ['black', 1.02, 0.10, 0.36, [0, 0.08, 6.08]],
      ['gold', 0.94, 0.07, 0.28, [0, 0.14, 6.05]],
      // Forward dorsal canopy bay (matching Top-Down oval cockpit bay)
      ['charcoal', 0.84, 0.20, 1.38, [0, 0.56, 4.92]],
      ['gold', 0.76, 0.08, 1.24, [0, 0.64, 4.92]],
      // Belly landing/sensor twin skids (matching Side & Front views)
      ['black', 0.24, 0.22, 1.55, [-0.56, -0.62, 0.35]],
      ['black', 0.24, 0.22, 1.55, [0.56, -0.62, 0.35]],
      ['charcoal', 0.28, 0.18, 0.42, [-0.56, -0.78, 0.55]],
      ['charcoal', 0.28, 0.18, 0.42, [0.56, -0.78, 0.55]],
      ['charcoal', 0.28, 0.18, 0.42, [-0.56, -0.78, -0.15]],
      ['charcoal', 0.28, 0.18, 0.42, [0.56, -0.78, -0.15]]
    ]);
    const dorsalNoseCanopy = track(new THREE.SphereGeometry(0.32, 10, 8));
    dorsalNoseCanopy.scale(0.95, 0.52, 1.85);
    bakePart(buckets, 'glass', dorsalNoseCanopy, [0, 0.65, 4.95]);

    // 4. Sculpted forward cheek/shoulder armor blisters & circular forward intake pods (Top-Down & Front views)
    const cheekPodGeo = track(cylZ(0.42, 0.54, 1.75, 8));
    const cheekIntakeGeo = track(cylZ(0.32, 0.34, 0.24, 8));
    const cheekGoldRing = track(torusFlat(0.34, 0.05, 6, 14, 1.0));
    [-1, 1].forEach((s) => {
      bakePart(buckets, 'black', cheekPodGeo, [s * 1.28, -0.02, 3.65], [0.06, s * 0.22, 0]);
      bakePart(buckets, 'charcoal', cheekIntakeGeo, [s * 1.46, -0.08, 4.48], [0, s * 0.22, 0]);
      bakePart(buckets, 'gold', cheekGoldRing, [s * 1.49, -0.08, 4.58], [Math.PI / 2, s * 0.22, 0]);
      // Shoulder deck gold chevron/marking plates & recessed louvers
      bakePart(buckets, 'red', track(boxGeo(0.76, 0.42, 1.85)), [s * 1.24, 0.30, 3.18], [0, s * 0.18, 0]);
      bakePart(buckets, 'gold', track(boxGeo(0.44, 0.08, 1.12)), [s * 1.20, 0.54, 3.22], [0, s * 0.18, 0]);
      bakePart(buckets, 'charcoal', track(boxGeo(0.68, 0.34, 0.92)), [s * 1.72, 0.18, 2.05]);
      bakePart(buckets, 'glow', track(boxGeo(0.34, 0.12, 0.12)), [s * 1.72, 0.16, 2.52]);
    });

    // 5. Central Circular Dorsal Reactor / Sensor Hub (Top-Down + Side views)
    const hubOuter = track(rotX(new THREE.CylinderGeometry(1.26, 1.38, 0.24, 24), 0));
    const hubWell = track(rotX(new THREE.CylinderGeometry(0.96, 1.02, 0.28, 20), 0));
    const hubCore = track(rotX(new THREE.CylinderGeometry(0.42, 0.46, 0.34, 16), 0));
    const hubOuterGold = track(torusFlat(1.16, 0.055, 6, 24, 1.0));
    const hubInnerGold = track(torusFlat(0.56, 0.045, 6, 18, 1.0));
    bakePart(buckets, 'black', hubOuter, [0, 0.78, 0.25]);
    bakePart(buckets, 'charcoal', hubWell, [0, 0.80, 0.25]);
    bakePart(buckets, 'red', hubCore, [0, 0.84, 0.25]);
    bakePart(buckets, 'gold', hubOuterGold, [0, 0.91, 0.25]);
    bakePart(buckets, 'gold', hubInnerGold, [0, 0.95, 0.25]);
    bakePart(buckets, 'glow', track(rotX(new THREE.CylinderGeometry(0.24, 0.24, 0.38, 12), 0)), [0, 0.86, 0.25]);
    // 8 radial reactor spokes
    const hubSpoke = track(boxGeo(0.10, 0.08, 0.62));
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      bakePart(buckets, k % 2 === 0 ? 'gold' : 'black', hubSpoke, [Math.sin(a) * 0.84, 0.92, 0.25 + Math.cos(a) * 0.84], [0, a, 0]);
    }

    // Dorsal hull greebles forward & aft of circular hub
    bakeBoxes(buckets, track, [
      ['charcoal', 0.72, 0.14, 0.95, [0, 0.76, 2.08]],
      ['gold', 0.24, 0.12, 0.56, [0, 0.82, 2.08]],
      ['glow', 0.44, 0.08, 0.18, [0, 0.80, 2.68]],
      ['charcoal', 1.12, 0.14, 0.78, [0, 0.74, -1.35]],
      ['gold', 0.32, 0.10, 0.55, [-0.62, 0.74, -1.35]],
      ['gold', 0.32, 0.10, 0.55, [0.62, 0.74, -1.35]]
    ]);

    // 6. Raised Aft Dorsal Command Turret / Sensor Bridge (matching Side & Front views)
    bakeBoxes(buckets, track, [
      ['black', 1.24, 0.42, 1.85, [0, 0.86, -2.75]],
      ['red', 0.98, 0.32, 1.45, [0, 1.06, -2.85]],
      ['gold', 0.88, 0.08, 1.12, [0, 1.24, -2.85]]
    ]);
    // Offset rounded sensor turret cupola perched on the aft spine (seen clearly in Side & Front views)
    const turretPod = track(cylZ(0.42, 0.46, 0.96, 10));
    bakePart(buckets, 'charcoal', track(boxGeo(0.76, 0.32, 0.92)), [0.46, 1.22, -2.78]);
    bakePart(buckets, 'black', turretPod, [0.46, 1.44, -2.78]);
    bakePart(buckets, 'gold', track(torusFlat(0.36, 0.05, 6, 12, 1.0)), [0.46, 1.44, -2.28], [Math.PI / 2, 0, 0]);
    bakePart(buckets, 'glass', track(cylZ(0.28, 0.28, 0.14, 10)), [0.46, 1.44, -2.24]);
    // Central aft spine docking/sensor rail between the tail prongs
    bakePart(buckets, 'charcoal', track(boxGeo(0.46, 0.36, 1.95)), [0, 0.54, -4.65]);
    bakePart(buckets, 'gold', track(boxGeo(0.26, 0.10, 1.65)), [0, 0.74, -4.65]);

    // 7. Broad Anhedral Swept Wings (tilted gently downward in Front view, matching Side/Top-Down profile)
    const wRedL = track(extrudeWing([[0, 1.62], [-4.32, -0.35], [-4.22, -1.58], [0, -2.35]], 0.32, 0.06));
    const wRedR = track(extrudeWing([[0, 1.62], [4.32, -0.35], [4.22, -1.58], [0, -2.35]], 0.32, 0.06));
    const wBlkL = track(extrudeWing([[0.12, 1.12], [-3.48, -0.36], [-3.40, -1.25], [0.12, -1.78]], 0.18, 0.03));
    const wBlkR = track(extrudeWing([[-0.12, 1.12], [3.48, -0.36], [3.40, -1.25], [-0.12, -1.78]], 0.18, 0.03));
    const wGoldL = track(extrudeWing([[-0.35, 1.38], [-4.15, -0.32], [-4.04, -0.62], [-0.35, 1.04]], 0.09, 0.02));
    const wGoldR = track(extrudeWing([[0.35, 1.38], [4.15, -0.32], [4.04, -0.62], [0.35, 1.04]], 0.09, 0.02));

    bakePart(buckets, 'red', wRedL, [-1.72, 0.24, 0], [0, 0, 0.09]);
    bakePart(buckets, 'red', wRedR, [1.72, 0.24, 0], [0, 0, -0.09]);
    bakePart(buckets, 'black', wBlkL, [-1.72, 0.36, 0], [0, 0, 0.09]);
    bakePart(buckets, 'black', wBlkR, [1.72, 0.36, 0], [0, 0, -0.09]);
    bakePart(buckets, 'gold', wGoldL, [-1.72, 0.42, 0], [0, 0, 0.09]);
    bakePart(buckets, 'gold', wGoldR, [1.72, 0.42, 0], [0, 0, -0.09]);

    const wingTipGeo = track(boxGeo(0.42, 0.34, 1.48));
    const wingBadgeGeo = track(boxGeo(0.54, 0.08, 0.92));
    const cratePylonGeo = track(boxGeo(0.46, 0.62, 1.85));
    const nacelleGeo = track(cylZ(0.48, 0.56, 2.55, 8));
    const nacelleNozGeo = track(cylZ(0.36, 0.44, 0.48, 8));
    const nacelleGlowGeo = track(cylZ(0.30, 0.30, 0.18, 8));
    const boomGeo = track(boxGeo(0.76, 0.56, 3.15));
    const boomTipGeo = track(boxGeo(0.96, 0.48, 0.62));
    const boomFinGeo = track(extrudeWing([[0, 0.42], [0.95, -0.68], [0.24, -1.08], [-0.10, -0.18]], 0.12, 0.025));
    const boomRibGeo = track(boxGeo(0.14, 0.22, 0.26));

    [-1, 1].forEach((s) => {
      // Wingtip cap & outer gold crescent decal plate (matches Top-Down wing decal)
      bakePart(buckets, 'black', wingTipGeo, [s * 5.98, -0.14, -1.04], [0, 0, -s * 0.09]);
      bakePart(buckets, 'gold', track(boxGeo(0.46, 0.10, 0.72)), [s * 5.98, 0.04, -1.00], [0, 0, -s * 0.09]);
      bakePart(buckets, 'gold', wingBadgeGeo, [s * 4.82, 0.12, -0.58], [0, 0, -s * 0.09]);

      // Heavy crate suspension saddle struts under each wing
      bakePart(buckets, 'charcoal', cratePylonGeo, [s * 3.90, -0.06, 0.25]);
      bakePart(buckets, 'gold', track(boxGeo(0.86, 0.12, 1.65)), [s * 3.90, -0.18, 0.25]);

      // 8. Twin Aft Engine Nacelles, Pronged Tail Booms, Rib Louvers & Splayed Ventral/Aft Fins
      bakePart(buckets, 'red', nacelleGeo, [s * 1.62, 0.02, -4.45]);
      bakePart(buckets, 'black', nacelleNozGeo, [s * 1.62, 0.02, -5.78]);
      bakePart(buckets, 'gold', track(torusFlat(0.42, 0.05, 6, 12, 1.0)), [s * 1.62, 0.02, -5.62], [Math.PI / 2, 0, 0]);
      bakePart(buckets, 'glow', nacelleGlowGeo, [s * 1.62, 0.02, -6.02]);

      // Extended pronged upper tail boom (matches Side & Top-Down twin rear prongs)
      bakePart(buckets, 'black', boomGeo, [s * 1.26, 0.36, -4.68]);
      bakePart(buckets, 'red', track(boxGeo(0.58, 0.24, 2.75)), [s * 1.26, 0.62, -4.62]);
      bakePart(buckets, 'charcoal', boomTipGeo, [s * 1.26, 0.36, -6.12]);
      bakePart(buckets, 'gold', track(boxGeo(0.98, 0.10, 0.44)), [s * 1.26, 0.62, -6.10]);
      // Side louver ribs along outer tail booms (seen in Side & Top-Down views)
      for (let r = 0; r < 5; r++) {
        bakePart(buckets, r % 2 === 0 ? 'gold' : 'red', boomRibGeo, [s * 1.66, 0.34, -3.55 - r * 0.48]);
      }

      // Splayed aft flanking stabilizer fins (matches Top-Down & Front aft fins)
      bakePart(buckets, 'black', boomFinGeo, [s * 1.88, -0.12, -4.15], [0.14, 0, -s * 0.92]);
      bakePart(buckets, 'gold', track(boxGeo(0.10, 0.12, 1.05)), [s * 2.26, -0.34, -4.55], [0.14, 0, -s * 0.92]);
    });

    // 9. High-Detail Mechanical Wing Drop Crate Geometries (stationary housings + animated front bay doors & bottom hatch panels)
    const crHousing = { red: [], black: [], charcoal: [], gold: [], glow: [] };
    // Armored container core & outer structural exoskeleton rails (recessed slightly from front face for bay opening)
    bakePart(crHousing, 'red', track(boxGeo(1.42, 0.68, 2.74)), [0, 0, -0.12]);
    bakePart(crHousing, 'charcoal', track(boxGeo(1.56, 0.22, 2.86)), [0, 0.26, 0]);
    // 4 heavy wrap-around black clamping frames + front/rear collar bumpers
    [-1.36, -0.46, 0.46, 1.36].forEach((cz) => {
      bakePart(crHousing, 'black', track(boxGeo(1.64, 0.80, 0.26)), [0, 0, cz]);
      bakePart(crHousing, 'gold', track(boxGeo(1.68, 0.14, 0.12)), [0, 0.04, cz]);
    });
    // Stationary rear end-cap faceplate & recessed glowing front launch bay throat
    bakePart(crHousing, 'charcoal', track(boxGeo(1.22, 0.66, 0.20)), [0, 0.02, -1.48]);
    bakePart(crHousing, 'black', track(boxGeo(0.92, 0.48, 0.16)), [0, 0.0, -1.53]);
    bakePart(crHousing, 'gold', track(boxGeo(0.64, 0.12, 0.14)), [0, 0.16, -1.55]);
    bakePart(crHousing, 'gold', track(boxGeo(0.64, 0.12, 0.14)), [0, -0.16, -1.55]);
    bakePart(crHousing, 'black', track(boxGeo(1.26, 0.60, 0.24)), [0, 0.0, 1.32]);
    bakePart(crHousing, 'glow', track(boxGeo(1.02, 0.44, 0.14)), [0, 0.0, 1.36]);
    // Side industrial clamp bars & glowing bottom bay interior
    [-1, 1].forEach((sx) => {
      bakePart(crHousing, 'black', track(boxGeo(0.14, 0.18, 2.94)), [sx * 0.78, 0.30, 0]);
      bakePart(crHousing, 'black', track(boxGeo(0.14, 0.18, 2.94)), [sx * 0.78, -0.28, 0]);
      bakePart(crHousing, 'gold', track(boxGeo(0.10, 0.10, 0.72)), [sx * 0.82, 0.0, 0]);
    });
    bakePart(crHousing, 'glow', track(boxGeo(1.06, 0.22, 2.48)), [0, -0.32, 0]);

    const crDoor = { black: [], red: [], gold: [] };
    bakePart(crDoor, 'black', track(boxGeo(0.76, 0.16, 2.74)), [0, 0, 0]);
    bakePart(crDoor, 'red', track(boxGeo(0.62, 0.10, 2.34)), [0, -0.04, 0]);
    [-0.96, 0, 0.96].forEach((dz) => {
      bakePart(crDoor, 'gold', track(boxGeo(0.70, 0.09, 0.22)), [0, -0.07, dz]);
    });

    // Articulated split crate front faceplates (hinged at x = ±0.64, z = 1.50; match Front View when closed)
    const crFrontL = { charcoal: [], black: [], gold: [] };
    bakePart(crFrontL, 'charcoal', track(boxGeo(0.62, 0.66, 0.14)), [0.33, 0.02, 0.02]);
    bakePart(crFrontL, 'black', track(boxGeo(0.46, 0.48, 0.12)), [0.41, 0.0, 0.06]);
    bakePart(crFrontL, 'gold', track(boxGeo(0.32, 0.12, 0.12)), [0.48, 0.16, 0.07]);
    bakePart(crFrontL, 'gold', track(boxGeo(0.32, 0.12, 0.12)), [0.48, -0.16, 0.07]);

    const crFrontR = { charcoal: [], black: [], gold: [] };
    bakePart(crFrontR, 'charcoal', track(boxGeo(0.62, 0.66, 0.14)), [-0.33, 0.02, 0.02]);
    bakePart(crFrontR, 'black', track(boxGeo(0.46, 0.48, 0.12)), [-0.41, 0.0, 0.06]);
    bakePart(crFrontR, 'gold', track(boxGeo(0.32, 0.12, 0.12)), [-0.48, 0.16, 0.07]);
    bakePart(crFrontR, 'gold', track(boxGeo(0.32, 0.12, 0.12)), [-0.48, -0.16, 0.07]);

    crateGeos = {
      red: mergeGeos(crHousing.red),
      black: mergeGeos(crHousing.black),
      charcoal: mergeGeos(crHousing.charcoal),
      gold: mergeGeos(crHousing.gold),
      glow: mergeGeos(crHousing.glow),
      doorBlack: mergeGeos(crDoor.black),
      doorRed: mergeGeos(crDoor.red),
      doorGold: mergeGeos(crDoor.gold),
      frontLCharcoal: mergeGeos(crFrontL.charcoal),
      frontLBlack: mergeGeos(crFrontL.black),
      frontLGold: mergeGeos(crFrontL.gold),
      frontRCharcoal: mergeGeos(crFrontR.charcoal),
      frontRBlack: mergeGeos(crFrontR.black),
      frontRGold: mergeGeos(crFrontR.gold)
    };
  });

  mergeBuckets(group, buckets, [
    ['red', darkRedMat], ['black', blackMat], ['charcoal', charcoalMat],
    ['gold', goldTrimMat], ['glass', bridgeGlassMat], ['glow', goldGlowMat]
  ]);

  const buildCrateRig = (offset) => {
    const crate = new THREE.Group();
    crate.position.set(offset[0], offset[1], offset[2]);
    crate.userData.restY = offset[1];
    addPart(crate, crateGeos.red, darkRedMat);
    addPart(crate, crateGeos.black, blackMat);
    addPart(crate, crateGeos.charcoal, charcoalMat);
    addPart(crate, crateGeos.gold, goldTrimMat);
    addPart(crate, crateGeos.glow, goldGlowMat);

    const doorIn = new THREE.Group();
    doorIn.position.set(-0.38, -0.38, 0);
    addPart(doorIn, crateGeos.doorBlack, blackMat);
    addPart(doorIn, crateGeos.doorRed, darkRedMat);
    addPart(doorIn, crateGeos.doorGold, goldTrimMat);

    const doorOut = new THREE.Group();
    doorOut.position.set(0.38, -0.38, 0);
    addPart(doorOut, crateGeos.doorBlack, blackMat);
    addPart(doorOut, crateGeos.doorRed, darkRedMat);
    addPart(doorOut, crateGeos.doorGold, goldTrimMat);

    const frontL = new THREE.Group();
    frontL.position.set(-0.64, 0, 1.50);
    frontL.userData.restX = -0.64;
    frontL.userData.restZ = 1.50;
    addPart(frontL, crateGeos.frontLCharcoal, charcoalMat);
    addPart(frontL, crateGeos.frontLBlack, blackMat);
    addPart(frontL, crateGeos.frontLGold, goldTrimMat);

    const frontR = new THREE.Group();
    frontR.position.set(0.64, 0, 1.50);
    frontR.userData.restX = 0.64;
    frontR.userData.restZ = 1.50;
    addPart(frontR, crateGeos.frontRCharcoal, charcoalMat);
    addPart(frontR, crateGeos.frontRBlack, blackMat);
    addPart(frontR, crateGeos.frontRGold, goldTrimMat);

    crate.add(doorIn, doorOut, frontL, frontR);
    crate.userData.doorIn = doorIn;
    crate.userData.doorOut = doorOut;
    crate.userData.frontL = frontL;
    crate.userData.frontR = frontR;
    group.add(crate);
    return crate;
  };

  const crateL = buildCrateRig(BOSS4_CRATE_L_OFFSET);
  const crateR = buildCrateRig(BOSS4_CRATE_R_OFFSET);

  return {
    group,
    crateL,
    crateR,
    flashMaterials: [
      { mat: darkRedMat, baseEmissive: 0x320707 },
      { mat: blackMat, baseEmissive: 0x020617 },
      { mat: charcoalMat, baseEmissive: 0x090d16 },
      { mat: goldTrimMat, baseEmissive: 0x451a03 }
    ]
  };
}

// -----------------------------------------------------------------------------
// 5. Object Pools (Instanced Lasers/Sparks, Shared Meteor Materials, Enemies, Boss) & Math
// -----------------------------------------------------------------------------
const makePool = (count, factory) => {
  const pool = Array.from({ length: count }, () => {
    const item = factory();
    item.mesh.visible = false;
    return item;
  });
  pool._cursor = 0;
  return pool;
};

const deactivate = (item) => { item.active = false; item.mesh.visible = false; };
const nextFree = (pool) => {
  const len = pool.length;
  let idx = pool._cursor || 0;
  for (let i = 0; i < len; i++) {
    const item = pool[idx];
    idx = (idx + 1) % len;
    if (!item.active) { pool._cursor = idx; return item; }
  }
  return null;
};
const clearPool = (pool) => { for (let i = 0; i < pool.length; i++) deactivate(pool[i]); pool._cursor = 0; };

function makeInstancedPool(count, geo, mat, factory) {
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.count = 0;
  inst.frustumCulled = false;
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const items = Array.from({ length: count }, () => ({
    active: false,
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    scale: new THREE.Vector3(1, 1, 1),
    ...factory()
  }));
  return { mesh: inst, items, _cursor: 0 };
}

export const nextFreeInstanced = (pool) => {
  const items = pool.items, len = items.length;
  let idx = pool._cursor || 0;
  for (let i = 0; i < len; i++) {
    const item = items[idx];
    idx = (idx + 1) % len;
    if (!item.active) { pool._cursor = idx; return item; }
  }
  return null;
};
const clearInstancedPool = (pool) => {
  const items = pool.items;
  for (let i = 0; i < items.length; i++) items[i].active = false;
  pool.mesh.count = 0;
  pool._cursor = 0;
};

const _instMat4 = new THREE.Matrix4();
function syncInstancedPool(pool) {
  const items = pool.items;
  const arr = pool.mesh.instanceMatrix.array;
  let activeCount = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.active) continue;
    _instMat4.compose(item.pos, item.quat, item.scale).toArray(arr, activeCount * 16);
    activeCount++;
  }
  pool.mesh.count = activeCount;
  if (activeCount > 0) pool.mesh.instanceMatrix.needsUpdate = true;
}

const playerLaserGeo = cylZ(0.085, 0.085, 2.5, 6);
const playerLaserMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
export const playerLasers = makeInstancedPool(PLAYER_LASER_POOL, playerLaserGeo, playerLaserMat, () => ({ vx: 0, vy: 0, vz: -130, px: 0, py: 0, pz: 0 }));

const scatterGeo = cylZ(0.095, 0.095, 1.85, 6);
const scatterMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
export const scatterShots = makeInstancedPool(SCATTER_POOL_SIZE, scatterGeo, scatterMat, () => ({ vx: 0, vy: 0, vz: -90, px: 0, py: 0, pz: 0, life: 0, damage: 0, ignoreRef: null }));

const enemyLaserGeo = cylZ(0.12, 0.12, 2.25, 6);
const enemyLaserMat = new THREE.MeshBasicMaterial({ color: 0xff2e2e });
export const enemyLasers = makeInstancedPool(ENEMY_LASER_POOL, enemyLaserGeo, enemyLaserMat, () => ({ vx: 0, vy: 0, vz: 50, damage: 0.5 }));

const meteorGeo = new THREE.DodecahedronGeometry(1.0, 0);
const meteorGrayMat = lambertMat(0x94a3b8, 0x334155, 0.28);
const meteorYellowMat = lambertMat(0xfef08a, 0x854d0e, 0.38);
const meteorFlashMat = lambertMat(0xffffff, 0xffffff, 1.0);
const meteorCritFlashMat = lambertMat(0xfde047, 0xfde047, 1.0);
export const meteors = makePool(METEOR_POOL_SIZE, () => ({
  mesh: new THREE.Mesh(meteorGeo, meteorGrayMat),
  isMeteor: true,
  active: false, radius: 1.0, speed: 38, rotX: 0, rotY: 0, hp: 1, isYellow: false, flashTimer: 0
}));

export const redShips = makePool(RED_SHIP_POOL, () => {
  const built = buildRedEnemyShip();
  built.group.rotation.order = 'YXZ';
  return {
    mesh: built.group, model: built.model,
    regGroup: built.regGroup, darkGroup: built.darkGroup,
    enemy1Group: built.enemy1Group, enemy2Group: built.enemy2Group,
    e2DoorL: built.e2DoorL, e2DoorR: built.e2DoorR,
    regArmorMat: built.regArmorMat, darkArmorMat: built.darkArmorMat,
    e1ArmorMat: built.e1ArmorMat, e2ArmorMat: built.e2ArmorMat,
    armorMat: built.regArmorMat,
    baseEmissive: 0x7f1d1d, active: false, isRammer: false, enemyKind: 'regular', scale: 1,
    isBossSpawned: false, hp: 2, targetZ: -32, approachSpeed: 56,
    vx: 0, vy: 0, vz: 0, ramSpeed: 40,
    strafePhase: 0, strafeSpeedX: 1.3, strafeSpeedY: 1.0, strafeAmpX: 5.5, strafeAmpY: 2.5,
    prevX: 0, fireTimer: 1.5, flashTimer: 0, whooshed: false,
    deployTimer: 2.2, deployBurstLeft: 0, deployBurstTimer: 0, doorOpenAmt: 0
  };
});

// Kamikaze Minions Pool (Enemy #2 Payload: tiny red-and-black seeking missile drones with flashing beacon)
const minionAssets = (() => {
  const redMat = stdMat(0xb91c1c, 0.44, 0.32, 0x450a0a, 0.42);
  const blackMat = stdMat(0x0b0e14, 0.72, 0.28, 0x020617, 0.14);
  const exhaustGlowMat = new THREE.MeshBasicMaterial({ color: 0xff7b47 });
  const beaconOffMat = new THREE.MeshBasicMaterial({ color: 0x450a0a });
  const beaconOnMat = new THREE.MeshBasicMaterial({ color: 0xff2626 });

  const geos = withTrackedGeos((track) => {
    const mb = { red: [], black: [], glow: [] };
    const nose = track(rotX(new THREE.ConeGeometry(0.24, 0.62, 6)));
    bakePart(mb, 'red', nose, [0, 0, 0.68]);
    const body = track(cylZ(0.22, 0.24, 0.92, 6));
    bakePart(mb, 'black', body, [0, 0, -0.05]);
    const ring = track(cylZ(0.25, 0.25, 0.16, 6));
    bakePart(mb, 'red', ring, [0, 0, 0.12]);
    const fin = track(boxGeo(0.56, 0.05, 0.34));
    bakePart(mb, 'red', fin, [0, 0, -0.28], [0, 0, 0.785]);
    bakePart(mb, 'red', fin, [0, 0, -0.28], [0, 0, -0.785]);
    bakePart(mb, 'glow', track(cylZ(0.14, 0.14, 0.14, 6)), [0, 0, -0.56]);
    return { red: mergeGeos(mb.red), black: mergeGeos(mb.black), glow: mergeGeos(mb.glow) };
  });
  const beaconGeo = new THREE.SphereGeometry(0.14, 6, 5);
  return { redMat, blackMat, exhaustGlowMat, beaconOffMat, beaconOnMat, geos, beaconGeo };
})();

export const minions = makePool(MINION_POOL_SIZE, () => {
  const mesh = new THREE.Group();
  mesh.rotation.order = 'YXZ';
  addPart(mesh, minionAssets.geos.red, minionAssets.redMat);
  addPart(mesh, minionAssets.geos.black, minionAssets.blackMat);
  addPart(mesh, minionAssets.geos.glow, minionAssets.exhaustGlowMat);
  const beaconMesh = new THREE.Mesh(minionAssets.beaconGeo, minionAssets.beaconOffMat);
  beaconMesh.position.set(0, 0.24, 0.16);
  mesh.add(beaconMesh);
  return {
    mesh, beaconMesh,
    isMinion: true, active: false, radius: MINION_HITBOX_RADIUS, hp: 1,
    vx: 0, vy: 0, vz: 0, speed: ENEMY2_MINION_SPEED, damage: ENEMY2_MINION_BASE_DMG,
    blinkPhase: 0, spawnGrace: 0
  };
});

// Pre-allocated Boss #1 Wide Sweeping Beam Assembly (zero per-frame allocations)
const boss1BeamGroup = new THREE.Group();
boss1BeamGroup.visible = false;
const _b1UnitBeamGeo = new THREE.BoxGeometry(1, 1, 1);
_b1UnitBeamGeo.translate(0, 0, 0.5);
const _b1BeamTelegraphMat = new THREE.MeshBasicMaterial({
  color: 0xfef08a, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false
});
const _b1BeamOuterMat = new THREE.MeshBasicMaterial({
  color: 0xff3b1f, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false
});
const _b1BeamCoreMat = new THREE.MeshBasicMaterial({
  color: 0xfff7ed, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false
});
const _b1BeamTelegraphMesh = new THREE.Mesh(_b1UnitBeamGeo, _b1BeamTelegraphMat);
const _b1BeamOuterMesh = new THREE.Mesh(_b1UnitBeamGeo, _b1BeamOuterMat);
const _b1BeamCoreMesh = new THREE.Mesh(_b1UnitBeamGeo, _b1BeamCoreMat);
const _b1BeamMuzzleMesh = new THREE.Mesh(
  new THREE.SphereGeometry(1.15, 10, 8),
  new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
);
boss1BeamGroup.add(_b1BeamTelegraphMesh, _b1BeamOuterMesh, _b1BeamCoreMesh, _b1BeamMuzzleMesh);

const bossBuilt = buildBossShip();
bossBuilt.group.scale.setScalar(BOSS_SCALE);
bossBuilt.group.visible = false;
const boss2Built = buildBoss2Ship();
boss2Built.group.scale.setScalar(BOSS2_SCALE);
boss2Built.group.visible = false;
const boss3Built = buildBoss3Ship();
boss3Built.group.scale.setScalar(BOSS3_SCALE);
boss3Built.group.visible = false;
const boss4Built = buildBoss4Ship();
boss4Built.group.scale.setScalar(BOSS4_SCALE);
boss4Built.group.visible = false;
export const boss = {
  bossType: 1,
  meshes: { 1: bossBuilt.group, 2: boss2Built.group, 3: boss3Built.group, 4: boss4Built.group },
  flashLists: { 1: bossBuilt.flashMaterials, 2: boss2Built.flashMaterials, 3: boss3Built.flashMaterials, 4: boss4Built.flashMaterials },
  sideGuns: boss3Built.sideGuns,
  b4CrateL: boss4Built.crateL,
  b4CrateR: boss4Built.crateR,
  mesh: bossBuilt.group, flashMaterials: bossBuilt.flashMaterials,
  active: false, hp: BOSS_MAX_HP, maxHp: BOSS_MAX_HP, targetZ: -34,
  phase: 0, primaryTimer: 1.6, circleTimer: 4.5, flashTimer: 0,
  b1BeamState: 'idle', b1BeamsRemaining: 0, b1BeamTimer: 0, b1BeamStartX: 0, b1BeamEndX: 0, b1BeamCurX: 0, b1BeamTargetY: 0, b1BeamTickTimer: 0, b1BeamHumTimer: 0,
  b3SideOrder: [0, 1, 2, 3], b3SideRecoil: [0, 0, 0, 0], b3SideStep: -1, b3SideVolleyLeft: 0, b3SideShotTimer: 0, b3SideCooldown: 0.9,
  b3SideOverheated: false, b3SideSmokeTimer: 0, b3StrafeSoundTimer: 0,
  b3NoseCooldown: 1.0, b3NoseBurstLeft: 0, b3NoseBurstTimer: 0,
  b4SpawnTimer: 1.8, b4CrateAnim: 0, b4CratesDeployed: false,
  ramState: 'charge', ramCount: 0, ramTotal: 3, pendingChargeIndex: 0, ramTimer: 0, lastChargeSide: 0, lastNonZeroSide: 1,
  lastAngleKey: '0', sameAngleRun: 1,
  introTime: 0, introDuration: 0.95,
  returnTime: 0, returnDuration: 1.15, returnSide: 1,
  returnPts: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
  turnTime: 0, turnDuration: 1.75, turnSide: 1, turnFromBreak: false, trailAccum: 0,
  chargeRamp: 1,
  turnStartQuat: new THREE.Quaternion(),
  turnPts: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
  introTurnB1: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
  introTurnB2: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
  breakPhase: 0, breakSpeedX: 1.65, breakSpeedY: 1.25, breakDir: 1, breakDirY: 1,
  vx: 0, vy: 0, vz: 0
};

const sparkGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
const sparks = makeInstancedPool(SPARK_POOL_SIZE, sparkGeo, sparkMat, () => ({ vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.55 }));

const critSparkGeo = new THREE.OctahedronGeometry(0.32, 0);
const critSparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const critSparks = makeInstancedPool(CRIT_SPARK_POOL_SIZE, critSparkGeo, critSparkMat, () => ({ vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.48 }));

// Multi-Part Boss Explosion & Gun Exhaust Pools (Core Flash, Shockwave Ring, Hull Debris, Smoke)
const bossFlashMat = new THREE.MeshBasicMaterial({ color: 0xfff7ed, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
const bossFlashMesh = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 8), bossFlashMat);
bossFlashMesh.visible = false;

const bossRingMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
const bossRingMesh = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.2, 6, 20), bossRingMat);
bossRingMesh.visible = false;

const bossBoom = { active: false, time: 0, duration: 0.95, visualsActive: false };

const debrisGeo = new THREE.DodecahedronGeometry(0.55, 0);
const debrisInstMat = lambertMat(0xffffff, 0x331108, 0.35);
const bossDebris = makeInstancedPool(DEBRIS_POOL_SIZE, debrisGeo, debrisInstMat, () => ({
  vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, ex: 0, ey: 0, ez: 0, life: 0, maxLife: 1.4, baseScale: 1
}));
(() => {
  const palette = [new THREE.Color(0xb91c1c), new THREE.Color(0x1e293b), new THREE.Color(0xf59e0b)];
  for (let i = 0; i < DEBRIS_POOL_SIZE; i++) bossDebris.mesh.setColorAt(i, palette[i % 3]);
  if (bossDebris.mesh.instanceColor) bossDebris.mesh.instanceColor.needsUpdate = true;
})();

const smokeGeo = new THREE.IcosahedronGeometry(0.9, 1);
const smokeInstMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.56, depthWrite: false });
const smokePuffs = makeInstancedPool(SMOKE_POOL_SIZE, smokeGeo, smokeInstMat, () => ({ vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1.35, startScale: 1.1, growScale: 3.4, cr: 0.98, cg: 0.45, cb: 0.09 }));
const _smokeOrangeColor = new THREE.Color(0xf97316), _smokeSlateColor = new THREE.Color(0x334155), _smokeMuzzleColor = new THREE.Color(0xdbe2ea);
(() => {
  for (let i = 0; i < SMOKE_POOL_SIZE; i++) smokePuffs.mesh.setColorAt(i, i % 2 === 0 ? _smokeOrangeColor : _smokeSlateColor);
  if (smokePuffs.mesh.instanceColor) smokePuffs.mesh.instanceColor.needsUpdate = true;
})();

const _turnNext = new THREE.Vector3(), _turnFwd = new THREE.Vector3(), _turnAimDir = new THREE.Vector3();
const _turnMat = new THREE.Matrix4(), _turnQuat = new THREE.Quaternion(), _turnRollQuat = new THREE.Quaternion();
const BOSS2_ENGINE_PORTS = BOSS2_ENGINE_PORT_COORDS.map(([x, y, z]) => new THREE.Vector3(x, y, z));

const BOSS3_NOSE_MUZZLE_LOCAL = new THREE.Vector3(...BOSS3_NOSE_MUZZLE_COORDS);
const BOSS3_SIDE_MUZZLE_LOCAL = new THREE.Vector3(...BOSS3_SIDE_MUZZLE_COORDS);

// -----------------------------------------------------------------------------
// 7. Combat, Spawning, Wave/Storm/Boss Behavior & Hitbox Logic
// -----------------------------------------------------------------------------
function spawnEnemyLaserDirected(ox, oy, oz, tx, ty, tz, speed, damage = 0.5) {
  const bolt = nextFreeInstanced(enemyLasers);
  if (!bolt) return false;
  bolt.active = true;
  bolt.damage = damage;
  bolt.pos.set(ox, oy, oz);
  _vB.set(tx - ox, ty - oy, tz - oz);
  const dist = Math.max(0.001, _vB.length());
  bolt.vx = (_vB.x / dist) * speed; bolt.vy = (_vB.y / dist) * speed; bolt.vz = (_vB.z / dist) * speed;
  orientBolt(bolt, tx, ty, tz);
  return true;
}

const enemyMuzzleOffset = new THREE.Vector3(0, -0.1, 2.02);
const _e1MuzzleL = new THREE.Vector3(...ENEMY1_MUZZLE_OFFSETS[0]);
const _e1MuzzleR = new THREE.Vector3(...ENEMY1_MUZZLE_OFFSETS[1]);
const _e1WorldL = new THREE.Vector3();
const _e1WorldR = new THREE.Vector3();
const _e1LatVec = new THREE.Vector3();

function spawnEnemyLaser(enemyMesh) {
  const state = _rt.getState();
  enemyMesh.updateMatrixWorld();
  _vC.copy(enemyMuzzleOffset).applyMatrix4(enemyMesh.matrixWorld);
  const postBossTier = state.bossesDefeatedCount || 0;
  const dmg = ((!state.isBossWave && !state.isStormWave && state.waveTotalEnemies >= 12) ? 1.0 : 0.5) + postBossTier * 0.5;
  if (spawnEnemyLaserDirected(_vC.x, _vC.y, _vC.z, state.shipX, state.shipY, 0, 46 + Math.min(18, state.wave * 2), dmg)) sfx.enemyLaser();
}

function spawnEnemy1ParallelLasers(rs) {
  const state = _rt.getState();
  rs.model.updateWorldMatrix(true, false);
  _e1WorldL.copy(_e1MuzzleL).applyMatrix4(rs.model.matrixWorld);
  _e1WorldR.copy(_e1MuzzleR).applyMatrix4(rs.model.matrixWorld);

  const cx = rs.mesh.position.x, cy = rs.mesh.position.y, cz = rs.mesh.position.z;
  _vA.set(state.shipX - cx, state.shipY - cy, -cz);
  if (_vA.lengthSq() < 0.001) _vA.set(0, 0, 1);
  else _vA.normalize();
  _e1LatVec.crossVectors(_vA, _upAxis);
  if (_e1LatVec.lengthSq() < 1e-5) _e1LatVec.set(1, 0, 0);
  else _e1LatVec.normalize();

  // Horizontal lateral offset ensuring a wide, parallel 4.4-unit center gap at z = 0
  const latX = _e1LatVec.x * ENEMY1_LASER_HALF_SPACING;
  const latZ = _e1LatVec.z * ENEMY1_LASER_HALF_SPACING;
  const postBossTier = state.bossesDefeatedCount || 0;
  const dmg = ENEMY1_LASER_BASE_DMG + postBossTier * 0.5;
  const speed = 48 + Math.min(18, state.wave * 2);

  // Align left/right muzzle world positions with target lateral signs cleanly
  const signL = (_e1WorldL.x - cx) * _e1LatVec.x >= 0 ? 1 : -1;
  const firedL = spawnEnemyLaserDirected(
    _e1WorldL.x, _e1WorldL.y, _e1WorldL.z,
    state.shipX + signL * latX, state.shipY, signL * latZ,
    speed, dmg
  );
  const firedR = spawnEnemyLaserDirected(
    _e1WorldR.x, _e1WorldR.y, _e1WorldR.z,
    state.shipX - signL * latX, state.shipY, -signL * latZ,
    speed, dmg
  );
  if (firedL || firedR) sfx.enemyLaser();
}

function fireBossPrimarySalvo() {
  const state = _rt.getState();
  let fired = false;
  const spreadX = [-1.55, -0.52, 0.52, 1.55], spreadY = [-0.22, 0.22, 0.22, -0.22], muzzleDX = [-0.26, 0.26, -0.26, 0.26];
  for (let m = 0; m < 4; m++) {
    _vA.copy(bossCannonOffsets[m < 2 ? 0 : 1]).applyMatrix4(boss.mesh.matrixWorld);
    _vA.x += muzzleDX[m];
    if (spawnEnemyLaserDirected(_vA.x, _vA.y, _vA.z, state.shipX + spreadX[m], state.shipY + spreadY[m], 0, 48)) fired = true;
  }
  if (fired) sfx.bossPrimary(boss.bossType);
}

function resetBoss1Beam() {
  boss.b1BeamState = 'idle';
  boss.b1BeamsRemaining = 0;
  boss.b1BeamTimer = 0;
  boss.b1BeamTickTimer = 0;
  boss.b1BeamHumTimer = 0;
  boss1BeamGroup.visible = false;
}

function spawnBurstSparks(pool, pos, count, scale, minSpeed, speedSpan, zBiasBase, minLife, lifeSpan) {
  const state = _rt.getState();
  const activeParticleScale = _rt.getActiveParticleScale();
  let emitted = 0;
  const targetCount = activeParticleScale < 0.99 ? Math.max(2, Math.round(count * activeParticleScale)) : count;
  const zBias = zBiasBase * (state.isBossWave ? 0.35 : 1), items = pool.items, len = items.length;
  let idx = pool._cursor || 0;
  for (let i = 0; i < len && emitted < targetCount; i++) {
    const sp = items[idx];
    idx = (idx + 1) % len;
    if (sp.active) continue;
    sp.active = true; sp.pos.copy(pos); sp.scale.setScalar(scale);
    const theta = Math.random() * Math.PI * 2, phi = Math.random() * Math.PI, speed = minSpeed + Math.random() * speedSpan;
    sp.vx = Math.sin(phi) * Math.cos(theta) * speed;
    sp.vy = Math.cos(phi) * speed;
    sp.vz = Math.sin(phi) * Math.sin(theta) * speed + zBias;
    sp.life = 0; sp.maxLife = minLife + Math.random() * lifeSpan;
    emitted++;
  }
  pool._cursor = idx;
}
export const spawnExplosion = (pos, count = 12, speedBoost = 1.0) =>
  spawnBurstSparks(sparks, pos, count, speedBoost > 1 ? 1.45 : 1, 7 * speedBoost, 14 * speedBoost, 14, 0.35, 0.3);
const spawnCritFeedback = (pos, count = 10) =>
  spawnBurstSparks(critSparks, pos, count, 1.35, 11, 15, 10, 0.32, 0.18);

function syncSmokePool() {
  const items = smokePuffs.items;
  const arr = smokePuffs.mesh.instanceMatrix.array;
  const cArr = smokePuffs.mesh.instanceColor ? smokePuffs.mesh.instanceColor.array : null;
  let activeCount = 0;
  for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
    const item = items[i];
    if (!item.active) continue;
    _instMat4.compose(item.pos, item.quat, item.scale).toArray(arr, activeCount * 16);
    if (cArr) {
      const cOff = activeCount * 3;
      cArr[cOff] = item.cr; cArr[cOff + 1] = item.cg; cArr[cOff + 2] = item.cb;
    }
    activeCount++;
  }
  smokePuffs.mesh.count = activeCount;
  if (activeCount > 0) {
    smokePuffs.mesh.instanceMatrix.needsUpdate = true;
    if (smokePuffs.mesh.instanceColor) smokePuffs.mesh.instanceColor.needsUpdate = true;
  }
}

function triggerBossExplosion(pos) {
  bossBoom.active = true; bossBoom.time = 0; bossBoom.visualsActive = true;
  bossFlashMesh.visible = true; bossFlashMesh.position.copy(pos); bossFlashMesh.scale.setScalar(1); bossFlashMat.opacity = 1;
  bossRingMesh.visible = true; bossRingMesh.position.copy(pos); bossRingMesh.rotation.set(0.35, 0, 0); bossRingMesh.scale.setScalar(0.6); bossRingMat.opacity = 1;
  spawnExplosion(pos, 56, 2.2);

  const dItems = bossDebris.items;
  for (let i = 0; i < DEBRIS_POOL_SIZE; i++) {
    const d = dItems[i], a = Math.random() * Math.PI * 2, spd = 12 + Math.random() * 18;
    d.active = true; d.life = 0; d.maxLife = 1.15 + Math.random() * 0.55;
    d.baseScale = 0.75 + Math.random() * 0.85;
    d.pos.copy(pos).addScaledVector(_vA.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.5, Math.random() - 0.5), 3.2);
    d.vx = Math.cos(a) * spd; d.vy = (Math.random() - 0.35) * spd * 0.85; d.vz = Math.sin(a) * spd * 0.65;
    d.rx = (Math.random() - 0.5) * 8; d.ry = (Math.random() - 0.5) * 8; d.rz = (Math.random() - 0.5) * 8;
    d.ex = Math.random() * 6; d.ey = Math.random() * 6; d.ez = Math.random() * 6;
    _eulerTmp.set(d.ex, d.ey, d.ez);
    d.quat.setFromEuler(_eulerTmp);
    d.scale.set(1.2 * d.baseScale, 0.45 * d.baseScale, 1.5 * d.baseScale);
  }
  syncInstancedPool(bossDebris);

  const sItems = smokePuffs.items;
  for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
    const sm = sItems[i], a = Math.random() * Math.PI * 2, spd = 4 + Math.random() * 9;
    const col = i % 2 === 0 ? _smokeOrangeColor : _smokeSlateColor;
    sm.active = true; sm.life = 0; sm.maxLife = 1.0 + Math.random() * 0.6;
    sm.startScale = 1.1; sm.growScale = 3.4;
    sm.cr = col.r; sm.cg = col.g; sm.cb = col.b;
    sm.pos.copy(pos).addScaledVector(_vA.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.5, Math.random() - 0.5), 2.8);
    sm.scale.setScalar(1.1);
    sm.vx = Math.cos(a) * spd; sm.vy = (Math.random() - 0.4) * spd; sm.vz = Math.sin(a) * spd * 0.5;
  }
  syncSmokePool();
}

function emitBoss3SideGunSmoke(puffsPerGun = _rt.getActiveParticleScale() < 0.7 ? 3 : 4) {
  boss.mesh.updateMatrixWorld();
  bossBoom.visualsActive = true;
  for (let g = 0; g < 4; g++) {
    _vA.copy(BOSS3_SIDE_MUZZLE_LOCAL).applyMatrix4(boss.sideGuns[g].matrixWorld);
    const sideSign = g < 2 ? -1 : 1;
    for (let p = 0; p < puffsPerGun; p++) {
      const sm = nextFreeInstanced(smokePuffs);
      if (!sm) return;
      sm.active = true;
      sm.life = 0;
      sm.maxLife = 1.0;
      sm.startScale = 0.34;
      sm.growScale = 1.85;
      sm.cr = _smokeMuzzleColor.r; sm.cg = _smokeMuzzleColor.g; sm.cb = _smokeMuzzleColor.b;
      sm.pos.set(
        _vA.x + (Math.random() - 0.5) * 0.45,
        _vA.y + (Math.random() - 0.5) * 0.35,
        _vA.z + Math.random() * 0.45
      );
      sm.scale.setScalar(0.34);
      sm.vx = sideSign * (1.4 + Math.random() * 1.9) + (Math.random() - 0.5) * 1.1;
      sm.vy = 1.1 + Math.random() * 1.8;
      sm.vz = 2.4 + Math.random() * 2.2;
    }
  }
}

function stepInstancedParticles(pool, dt, scaleMult) {
  const items = pool.items;
  for (let i = 0; i < items.length; i++) {
    const sp = items[i];
    if (!sp.active) continue;
    if ((sp.life += dt) >= sp.maxLife) { sp.active = false; continue; }
    sp.pos.x += sp.vx * dt; sp.pos.y += sp.vy * dt; sp.pos.z += sp.vz * dt;
    sp.scale.setScalar((1 - sp.life / sp.maxLife) * scaleMult);
  }
}

function updateBossExplosion(dt) {
  if (!bossBoom.visualsActive) return;
  if (bossBoom.active) {
    bossBoom.time += dt;
    const t = Math.min(1, bossBoom.time / bossBoom.duration), flashT = Math.min(1, bossBoom.time / 0.45);
    bossFlashMesh.scale.setScalar(1 + flashT * 5.2);
    bossFlashMat.opacity = Math.max(0, 1 - flashT);
    if (flashT >= 1) bossFlashMesh.visible = false;
    bossRingMesh.scale.setScalar(0.6 + t * 14.5);
    bossRingMat.opacity = Math.max(0, (1 - t) * 0.95);
    if (t >= 1) { bossBoom.active = false; bossRingMesh.visible = false; }
  }
  let anyDebris = false;
  const dItems = bossDebris.items;
  for (let i = 0; i < DEBRIS_POOL_SIZE; i++) {
    const d = dItems[i];
    if (!d.active) continue;
    if ((d.life += dt) >= d.maxLife) { d.active = false; continue; }
    anyDebris = true;
    d.pos.x += d.vx * dt; d.pos.y += d.vy * dt; d.pos.z += d.vz * dt;
    d.ex += d.rx * dt; d.ey += d.ry * dt; d.ez += d.rz * dt;
    _eulerTmp.set(d.ex, d.ey, d.ez);
    d.quat.setFromEuler(_eulerTmp);
    const s = (1 - d.life / d.maxLife) * d.baseScale;
    d.scale.set(1.2 * s, 0.45 * s, 1.5 * s);
  }
  if (anyDebris || bossDebris.mesh.count > 0) syncInstancedPool(bossDebris);

  let anySmoke = false;
  const sItems = smokePuffs.items;
  for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
    const sm = sItems[i];
    if (!sm.active) continue;
    if ((sm.life += dt) >= sm.maxLife) { sm.active = false; continue; }
    anySmoke = true;
    const p = sm.life / sm.maxLife;
    sm.pos.x += sm.vx * dt; sm.pos.y += sm.vy * dt; sm.pos.z += sm.vz * dt;
    const startS = sm.startScale || 1.1;
    const growS = sm.growScale || 3.4;
    sm.scale.setScalar(p < 0.65 ? (startS + p * growS) : ((startS + 0.65 * growS) * Math.max(0, (1 - p) / 0.35)));
  }
  if (anySmoke || smokePuffs.mesh.count > 0) syncSmokePool();
  if (!bossBoom.active && !anyDebris && !anySmoke) bossBoom.visualsActive = false;
}

function spawnMeteor(isStorm = false) {
  const state = _rt.getState();
  const m = nextFree(meteors);
  if (!m) return;
  m.active = true; m.mesh.visible = true;
  const isYellow = state.wave >= 5 && Math.random() < 0.38;
  m.isYellow = isYellow; m.hp = isYellow ? 2 : 1; m.flashTimer = 0;
  m.mesh.material = isYellow ? meteorYellowMat : meteorGrayMat;
  const scale = (isStorm ? 0.72 : 0.8) + Math.random() * (isStorm ? 0.85 : 0.9);
  m.mesh.scale.setScalar(scale);
  m.radius = scale * 0.95;

  const maxX = state.boundsX * 1.1;
  const maxY = state.boundsY * 1.06;
  let spawnX = (Math.random() * 2 - 1) * maxX;
  let spawnY = (Math.random() * 2 - 1) * maxY;

  if (isStorm && Math.random() < 0.70) {
    const biasMode = Math.random();
    if (biasMode < 0.55) {
      spawnX = THREE.MathUtils.clamp(state.shipX + (Math.random() * 2 - 1) * 1.9, -maxX, maxX);
      spawnY = THREE.MathUtils.clamp(state.shipY + (Math.random() * 2 - 1) * 1.5, -maxY, maxY);
    } else if (biasMode < 0.82) {
      spawnX = THREE.MathUtils.clamp(state.shipX + (Math.random() * 2 - 1) * 1.75, -maxX, maxX);
    } else {
      spawnY = THREE.MathUtils.clamp(state.shipY + (Math.random() * 2 - 1) * 1.35, -maxY, maxY);
    }
  }

  m.mesh.position.set(
    spawnX,
    spawnY,
    (isStorm ? -185 : -210) - Math.random() * 35
  );
  m.speed = isStorm ? 46 + state.wave * 2.0 + Math.random() * 20 : 38 + state.wave * 3.5 + Math.random() * 16;
  m.rotX = (Math.random() - 0.5) * 2.8; m.rotY = (Math.random() - 0.5) * 2.8;
}

function configureRedShipSlot(rs, enemyKind) {
  const state = _rt.getState();
  const postBossTier = state.bossesDefeatedCount || 0;
  rs.active = true;
  rs.mesh.visible = true;
  rs.enemyKind = enemyKind;
  rs.isRammer = enemyKind === 'rammer';
  rs.regGroup.visible = enemyKind === 'regular';
  rs.darkGroup.visible = enemyKind === 'rammer';
  rs.enemy1Group.visible = enemyKind === 'enemy1';
  rs.enemy2Group.visible = enemyKind === 'enemy2';

  rs.scale = enemyKind === 'enemy1' ? ENEMY1_SCALE : 1;
  rs.model.scale.setScalar(rs.scale);
  rs.model.rotation.set(0, 0, 0);

  if (enemyKind === 'rammer') {
    rs.armorMat = rs.darkArmorMat;
    rs.baseEmissive = 0x450a0a;
    rs.hp = 2;
  } else if (enemyKind === 'enemy1') {
    rs.armorMat = rs.e1ArmorMat;
    rs.baseEmissive = 0x7f1d1d;
    rs.hp = ENEMY1_BASE_HP + postBossTier * 0.5;
  } else if (enemyKind === 'enemy2') {
    rs.armorMat = rs.e2ArmorMat;
    rs.baseEmissive = 0x991b1b;
    rs.hp = ENEMY2_BASE_HP + postBossTier * 0.5;
    rs.deployTimer = 2.0 + Math.random() * 1.1;
    rs.deployBurstLeft = 0;
    rs.deployBurstTimer = 0;
    rs.doorOpenAmt = 0;
    rs.e2DoorL.rotation.y = 0;
    rs.e2DoorR.rotation.y = 0;
  } else {
    rs.armorMat = rs.regArmorMat;
    rs.baseEmissive = 0x7f1d1d;
    rs.hp = REG_ENEMY_BASE_HP + postBossTier * 0.5;
  }
  rs.flashTimer = 0;
  rs.whooshed = false;
  rs.armorMat.emissive.setHex(rs.baseEmissive);
}

function spawnRedShip() {
  const state = _rt.getState();
  const camera = _rt.camera;
  const rs = nextFree(redShips);
  if (!rs) return false;

  const postBossTier = state.bossesDefeatedCount || 0;
  let isRammer = false;
  if (state.wave >= 5) {
    const minSmall = Math.ceil(state.waveTotalEnemies * 0.3);
    const remainingAfterThis = state.waveTotalEnemies - (state.waveSpawned + 1);
    isRammer = remainingAfterThis < Math.max(0, minSmall - state.waveSmallSpawned) ? false : (state.waveSpawned % 2 === 1 || Math.random() < 0.45);
  }

  let enemyKind = 'regular';
  if (isRammer) {
    enemyKind = 'rammer';
  } else {
    state.waveSmallSpawned++;
    let activeEnemy2 = 0;
    if (postBossTier >= 3) {
      for (let i = 0; i < RED_SHIP_POOL; i++) if (redShips[i].active && redShips[i].enemyKind === 'enemy2') activeEnemy2++;
    }
    if (postBossTier >= 3 && activeEnemy2 < MAX_ACTIVE_ENEMY2 && (state.waveSpawned % 3 === 2 || Math.random() < 0.34)) {
      enemyKind = 'enemy2';
    } else if (postBossTier >= 2) {
      enemyKind = 'enemy1';
    }
  }

  configureRedShipSlot(rs, enemyKind);
  rs.isBossSpawned = false;

  if (enemyKind === 'rammer') {
    const side = Math.random() < 0.5 ? -1 : 1, sz = -48 - Math.random() * 14;
    const halfHAtZ = (camera.position.z - sz) * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const sx = side * halfHAtZ * camera.aspect * (1.05 + Math.random() * 0.12);
    const sy = (Math.random() * 2 - 1) * (halfHAtZ * 0.52);
    rs.mesh.position.set(sx, sy, sz);
    rs.ramSpeed = (38 + Math.min(20, (state.wave - 5) * 1.6)) * 1.35;
    const dx = state.shipX - sx, dy = state.shipY - sy, dz = -sz;
    const dist = Math.max(0.001, Math.hypot(dx, dy, dz));
    rs.vx = (dx / dist) * rs.ramSpeed; rs.vy = (dy / dist) * rs.ramSpeed; rs.vz = (dz / dist) * rs.ramSpeed;
    rs.mesh.rotation.set(-Math.atan2(rs.vy, Math.max(0.001, Math.hypot(rs.vx, rs.vz))), Math.atan2(rs.vx, rs.vz), 0);
    rs.prevX = sx;
    return true;
  }

  const sx = (Math.random() * 2 - 1) * state.boundsX * 0.85, sy = (Math.random() * 2 - 1) * state.boundsY * 0.7;
  rs.mesh.position.set(sx, sy, -175 - Math.random() * 35);
  rs.mesh.rotation.set(0, Math.atan2(state.shipX - sx, -rs.mesh.position.z), 0);
  rs.prevX = sx;
  rs.targetZ = enemyKind === 'enemy2' ? (-34 - Math.random() * 14) : ((-24 - Math.random() * 16) * 1.3);
  rs.approachSpeed = enemyKind === 'enemy2' ? (42 + state.wave * 1.5) : (54 + state.wave * 2.5);
  rs.strafePhase = Math.random() * Math.PI * 2;
  rs.strafeSpeedX = enemyKind === 'enemy2' ? (0.65 + Math.random() * 0.35) : (1.05 + Math.random() * 0.55);
  rs.strafeSpeedY = enemyKind === 'enemy2' ? (0.52 + Math.random() * 0.30) : (0.85 + Math.random() * 0.45);
  rs.strafeAmpX = state.boundsX * (enemyKind === 'enemy2' ? 0.58 : (0.55 + Math.random() * 0.3));
  rs.strafeAmpY = state.boundsY * (enemyKind === 'enemy2' ? 0.44 : (0.45 + Math.random() * 0.3));
  rs.fireTimer = 1.2 + Math.random() * 1.2;
  return true;
}

function spawnBoss4CrateEnemy(worldPos, sideSign) {
  const state = _rt.getState();
  const rs = nextFree(redShips);
  if (!rs) return false;
  const enemyKind = (state.bossesDefeatedCount || 0) >= 2 ? 'enemy1' : 'regular';
  configureRedShipSlot(rs, enemyKind);
  rs.isBossSpawned = true;
  rs.hp = BOSS4_SUMMONED_ENEMY_BASE_HP + (state.bossesDefeatedCount || 0) * 0.5;
  rs.mesh.position.copy(worldPos);
  rs.mesh.rotation.set(0, Math.atan2(state.shipX - worldPos.x, -worldPos.z), 0);
  rs.prevX = worldPos.x;
  rs.targetZ = -26 - Math.random() * 12;
  rs.approachSpeed = 34;
  rs.strafePhase = (sideSign > 0 ? 0.35 : Math.PI + 0.35) + Math.random() * 0.5;
  rs.strafeSpeedX = 1.0 + Math.random() * 0.45;
  rs.strafeSpeedY = 0.8 + Math.random() * 0.4;
  rs.strafeAmpX = state.boundsX * (0.46 + Math.random() * 0.22);
  rs.strafeAmpY = state.boundsY * (0.42 + Math.random() * 0.22);
  rs.fireTimer = 1.0 + Math.random() * 0.9;
  spawnExplosion(worldPos, 8, 0.7);
  return true;
}

const _minionStartDir = new THREE.Vector3();
function spawnMinion(ox, oy, oz, burstIndex = 0) {
  const state = _rt.getState();
  const mn = nextFree(minions);
  if (!mn) return false;
  const postBossTier = state.bossesDefeatedCount || 0;
  mn.active = true;
  mn.mesh.visible = true;
  mn.hp = 1;
  mn.speed = ENEMY2_MINION_SPEED + Math.min(12, Math.max(0, postBossTier - 2) * 2.5);
  mn.damage = ENEMY2_MINION_BASE_DMG + postBossTier * 0.5;
  mn.blinkPhase = Math.random() * Math.PI * 2;
  mn.spawnGrace = 0.26;
  mn.mesh.position.set(ox, oy, oz);

  const fanAngle = (burstIndex - 1.5) * 0.36;
  _minionStartDir.set(
    Math.sin(fanAngle) * 0.52,
    ((burstIndex % 2 === 0 ? 1 : -1) * 0.22) + (Math.random() - 0.5) * 0.14,
    1.0
  ).normalize();
  mn.vx = _minionStartDir.x * mn.speed;
  mn.vy = _minionStartDir.y * mn.speed;
  mn.vz = _minionStartDir.z * mn.speed;
  _vA.set(ox + mn.vx, oy + mn.vy, oz + mn.vz);
  mn.mesh.lookAt(_vA);
  mn.beaconMesh.material = minionAssets.beaconOnMat;
  return true;
}

export function clearAllEntities(includePlayerAndSparks = false) {
  const state = _rt.getState();
  clearPool(meteors); clearPool(redShips); clearPool(minions); clearInstancedPool(enemyLasers);
  resetBoss1Beam();
  if (includePlayerAndSparks) {
    clearInstancedPool(playerLasers); clearInstancedPool(scatterShots); clearInstancedPool(sparks); clearInstancedPool(critSparks);
    clearInstancedPool(bossDebris); clearInstancedPool(smokePuffs);
    resetActivePlayerLaserCount();
    bossBoom.active = false; bossBoom.visualsActive = false; bossFlashMesh.visible = false; bossRingMesh.visible = false;
  }
  boss.active = false;
  boss.meshes[1].visible = false; boss.meshes[2].visible = false; boss.meshes[3].visible = false; boss.meshes[4].visible = false;
  bossHudEl.classList.remove('visible'); stormHudEl.classList.remove('visible');
  state.lockTarget = null; state.lockTime = 0; state.lockGrace = 0; state.autoLockTarget = null;
  updateLockOnReticleVisual();
}

function evalCubicBezier(out, p0, p1, p2, p3, u) {
  const inv = 1 - u, inv2 = inv * inv, u2 = u * u;
  const b0 = inv2 * inv, b1 = 3 * inv2 * u, b2 = 3 * inv * u2, b3 = u2 * u;
  out.set(
    b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x,
    b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y,
    b0 * p0.z + b1 * p1.z + b2 * p2.z + b3 * p3.z
  );
}

function applyBoss2BankQuat(pos, fwd, bank, slerpAlpha = 1, fromStartQuat = false) {
  _turnNext.copy(pos).add(fwd);
  _turnMat.lookAt(_turnNext, pos, _upAxis);
  _turnQuat.setFromRotationMatrix(_turnMat);
  _turnRollQuat.setFromAxisAngle(_zAxis, bank);
  _turnQuat.multiply(_turnRollQuat);
  if (fromStartQuat) boss.mesh.quaternion.copy(boss.turnStartQuat).slerp(_turnQuat, slerpAlpha);
  else if (slerpAlpha < 1) boss.mesh.quaternion.slerp(_turnQuat, slerpAlpha);
  else boss.mesh.quaternion.copy(_turnQuat);
}

function emitBoss2EngineTrails(dt, interval, fwd, spdMin, spdSpan, velJitter, lifeBase, lifeSpan, critProb) {
  boss.mesh.updateMatrixWorld();
  boss.trailAccum += dt;
  while (boss.trailAccum >= interval) {
    boss.trailAccum -= interval;
    for (let p = 0; p < BOSS2_ENGINE_PORTS.length; p++) {
      const sp = nextFreeInstanced(p === 0 && Math.random() < critProb ? critSparks : sparks);
      if (!sp) continue;
      sp.active = true;
      sp.pos.copy(BOSS2_ENGINE_PORTS[p]).applyMatrix4(boss.mesh.matrixWorld);
      const spd = spdMin + Math.random() * spdSpan;
      sp.vx = -fwd.x * spd + (Math.random() - 0.5) * velJitter;
      sp.vy = -fwd.y * spd + (Math.random() - 0.5) * velJitter;
      sp.vz = -fwd.z * spd + (Math.random() - 0.5) * velJitter;
      sp.life = 0;
      sp.maxLife = lifeBase + Math.random() * lifeSpan;
    }
  }
}

function pickBoss2AngleChoice() {
  for (let attempt = 0; attempt < 24; attempt++) {
    const isMid = Math.random() < 0.25;
    const side = isMid ? 0 : (Math.random() < 0.5 ? -1 : 1);
    const depth = isMid ? -135 : BOSS2_ANGLE_DEPTHS[Math.floor(Math.random() * BOSS2_ANGLE_DEPTHS.length)];
    const key = isMid ? '0' : `${side}:${depth}`;
    if (key !== boss.lastAngleKey || boss.sameAngleRun < 2) {
      boss.sameAngleRun = key === boss.lastAngleKey ? boss.sameAngleRun + 1 : 1;
      boss.lastAngleKey = key;
      return { side, depth };
    }
  }
  boss.sameAngleRun = 1; boss.lastAngleKey = '1:-60';
  return { side: 1, depth: -60 };
}

function startBoss2ToBreak() {
  const camera = _rt.camera;
  const bp = boss.mesh.position, sz = -58, side = boss.lastNonZeroSide || (Math.random() < 0.5 ? -1 : 1);
  const halfHAtZ = (camera.position.z - sz) * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const sx = camera.position.x + side * (halfHAtZ * camera.aspect * 0.94 + BOSS2_BROAD_RADIUS * 1.15);
  boss.returnSide = side; boss.returnTime = 0; boss.returnDuration = 1.15;
  const pts = boss.returnPts;
  pts[0].set(sx, 5.5, sz); pts[1].set(sx * 0.42, 2.8, boss.targetZ - 4);
  pts[2].set(sx * 0.06, 0.55, boss.targetZ); pts[3].set(0, 0.35, boss.targetZ);
  bp.copy(pts[0]);
  evalCubicBezier(_turnNext, pts[0], pts[1], pts[2], pts[3], 0.02);
  _turnMat.lookAt(_turnNext, pts[0], _upAxis);
  boss.mesh.quaternion.setFromRotationMatrix(_turnMat);
  boss.ramState = 'toBreak';
  sfx.boss2Flyby(1.15);
}

function startBoss2IntroTurn() {
  const side = boss.lastNonZeroSide || (Math.random() < 0.5 ? -1 : 1);
  boss.turnSide = boss.lastNonZeroSide = side;
  boss.pendingChargeIndex = 0; boss.turnTime = 0; boss.turnDuration = 2.25; boss.trailAccum = 0;
  boss.turnStartQuat.copy(boss.mesh.quaternion);
  boss.introTurnB1[0].set(0, 0.5, -21); boss.introTurnB1[1].set(0, 0.5, -12);
  boss.introTurnB1[2].set(side * 24, 0.5, -14); boss.introTurnB1[3].set(side * 24, 0.5, -42);
  boss.introTurnB2[0].set(side * 24, 0.5, -42); boss.introTurnB2[1].set(side * 24, 0.5, -98);
  boss.introTurnB2[2].set(0, 0.5, -162); boss.introTurnB2[3].set(0, 0.5, -135);
  boss.ramState = 'introTurn';
  sfx.boss2Flyby(1.65);
}

function startBoss2Turnaround(fromBreak, nextChargeIndex) {
  const bp = boss.mesh.position;
  const side = fromBreak
    ? (bp.x >= 0.5 ? 1 : bp.x <= -0.5 ? -1 : (boss.lastNonZeroSide || (Math.random() < 0.5 ? -1 : 1)))
    : (boss.lastNonZeroSide || (Math.random() < 0.5 ? -1 : 1));
  boss.turnSide = boss.lastNonZeroSide = side;
  boss.pendingChargeIndex = nextChargeIndex; boss.turnTime = 0; boss.turnDuration = fromBreak ? 1.80 : 1.65;
  boss.trailAccum = 0; boss.turnFromBreak = fromBreak;

  const pts = boss.turnPts;
  if (fromBreak) {
    pts[0].copy(bp);
    boss.turnStartQuat.copy(boss.mesh.quaternion);
  } else {
    pts[0].set(THREE.MathUtils.clamp(bp.x, -22, 22), THREE.MathUtils.clamp(bp.y, -4.5, 3.5), -10);
    bp.copy(pts[0]);
  }
  pts[1].set(side * 34, 23, -72); pts[2].set(side * 14, 24, -158); pts[3].set(0, 0.5, -135);
  if (!fromBreak) {
    evalCubicBezier(_turnNext, pts[0], pts[1], pts[2], pts[3], 0.02);
    _turnMat.lookAt(_turnNext, pts[0], _upAxis);
    boss.mesh.quaternion.setFromRotationMatrix(_turnMat);
    boss.turnStartQuat.copy(boss.mesh.quaternion);
  }
  boss.ramState = 'turnaround';
  sfx.boss2Flyby(fromBreak ? 1.35 : 1.25);
}

function launchBoss2Charge(chargeIndex, fromZ = -135, sideOverride = null, depthOverride = null, rampFrom = 1.0) {
  const state = _rt.getState();
  const camera = _rt.camera;
  const bp = boss.mesh.position;
  const side = sideOverride !== null ? sideOverride : (chargeIndex === 0 ? 0 : (Math.random() < 0.5 ? -1 : 1));
  let sx = 0, sy = 0.5, sz = fromZ;
  boss.lastChargeSide = side;
  if (side === 0) {
    boss.lastAngleKey = '0';
    if (chargeIndex === 0) boss.sameAngleRun = 1;
  } else {
    boss.lastNonZeroSide = side;
    sz = depthOverride !== null ? depthOverride : BOSS2_ANGLE_DEPTHS[Math.floor(Math.random() * BOSS2_ANGLE_DEPTHS.length)];
    const halfHAtZ = (camera.position.z - sz) * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    sx = camera.position.x + side * (halfHAtZ * camera.aspect + BOSS2_BROAD_RADIUS * 1.15);
    sy = THREE.MathUtils.clamp(state.shipY + (Math.random() - 0.5) * state.boundsY * 0.65, -state.boundsY * 0.9, state.boundsY * 0.9);
  }
  bp.set(sx, sy, sz);
  const dx = state.shipX - sx, dy = state.shipY - sy, dz = -sz;
  const dist = Math.max(0.001, Math.hypot(dx, dy, dz));
  const speed = THREE.MathUtils.lerp(BOSS2_MIN_CHARGE_SPEED, BOSS2_MAX_CHARGE_SPEED, THREE.MathUtils.clamp((dist - 75) / 75, 0, 1));
  boss.vx = (dx / dist) * speed; boss.vy = (dy / dist) * speed; boss.vz = (dz / dist) * speed;
  boss.chargeRamp = rampFrom;
  boss.mesh.rotation.set(-Math.atan2(boss.vy, Math.max(0.001, Math.hypot(boss.vx, boss.vz))), Math.atan2(boss.vx, boss.vz), 0);
  boss.ramState = 'charge'; boss.ramCount = chargeIndex;
  sfx.boss2Flyby(0.95);
}

export function startBossWave(bossType = 1) {
  const state = _rt.getState();
  const type = bossType === 4 ? 4 : (bossType === 3 ? 3 : (bossType === 2 ? 2 : 1));
  state.isBossWave = true; state.isStormWave = false; state.waveBreakTimer = 0; state.stormTimer = 0; state.stormDuration = 0;
  _rt.syncHUD(); clearAllEntities(false);
  boss.bossType = type; boss.mesh = boss.meshes[type]; boss.flashMaterials = boss.flashLists[type];
  boss.targetZ = type === 4 ? -44 : -34;
  const bossTier = Math.max(0, Math.floor(state.wave / 10));
  boss.active = true;
  boss.maxHp = type === 4
    ? BOSS4_MAX_HP + Math.floor(Math.max(0, bossTier - 3) / 4) * 250
    : type === 3
      ? BOSS3_MAX_HP + Math.floor(Math.max(0, bossTier - 2) / 4) * 100
      : type === 2
        ? BOSS2_MAX_HP + Math.floor(Math.max(0, bossTier - 1) / 4) * 40
        : BOSS_MAX_HP + Math.floor(bossTier / 4) * 20;
  boss.hp = boss.maxHp; boss.phase = 0; boss.primaryTimer = 1.65; boss.circleTimer = 4.2;
  boss.flashTimer = 0;
  resetBoss1Beam();
  boss.b3SideStep = -1; boss.b3SideVolleyLeft = 0; boss.b3SideShotTimer = 0; boss.b3SideCooldown = 1.05;
  boss.b3SideOverheated = false; boss.b3SideSmokeTimer = 0; boss.b3StrafeSoundTimer = 1.2;
  boss.b3NoseCooldown = 0.35; boss.b3NoseBurstLeft = 0; boss.b3NoseBurstTimer = 0;
  for (let g = 0; g < 4; g++) {
    boss.b3SideOrder[g] = g;
    boss.b3SideRecoil[g] = 0;
    boss.sideGuns[g].position.y = boss.sideGuns[g].userData.restY;
    boss.sideGuns[g].position.z = boss.sideGuns[g].userData.restZ;
    boss.sideGuns[g].rotation.set(0, 0, 0);
  }
  boss.b4SpawnTimer = 1.8;
  boss.b4CrateAnim = 0;
  boss.b4CratesDeployed = false;
  resetBoss4CrateDoors(boss.b4CrateL);
  resetBoss4CrateDoors(boss.b4CrateR);
  boss.ramTotal = Math.random() < 0.5 ? 3 : 4; boss.pendingChargeIndex = 0; boss.lastChargeSide = 0;
  boss.lastNonZeroSide = Math.random() < 0.5 ? -1 : 1; boss.lastAngleKey = '0'; boss.sameAngleRun = 1;
  boss.introTime = 0; boss.introDuration = 0.95; boss.chargeRamp = 1;
  boss.breakPhase = 0; boss.breakSpeedX = 1.65; boss.breakSpeedY = 1.25; boss.breakDir = 1; boss.breakDirY = 1;
  for (let i = 0; i < boss.flashMaterials.length; i++) boss.flashMaterials[i].mat.emissive.setHex(boss.flashMaterials[i].baseEmissive);
  boss.mesh.visible = true;
  boss.mesh.position.set(0, 0.5, type === 2 ? -140 : -185);
  boss.mesh.rotation.set(0, 0, 0);
  if (type === 2) boss.ramState = 'intro';
  _rt.syncBossHUD(); bossHudEl.classList.add('visible'); _rt.showWaveBanner('BOSS WAVE');
  sfx.bossArrive(type);
}

export function startStormWave() {
  const state = _rt.getState();
  state.isBossWave = false; state.isStormWave = true; state.waveBreakTimer = 0;
  _rt.syncHUD(); clearAllEntities(false);
  const stormTier = Math.max(0, Math.floor(state.wave / 10));
  state.stormDuration = 18 + Math.min(8, stormTier * 2);
  state.stormTimer = state.stormDuration; state.meteorTimer = 0.12;
  _rt.syncStormHUD(); stormHudEl.classList.add('visible'); _rt.showWaveBanner('BOSS ROUND');
  sfx.stormStart();
}

export function setupWave(waveNum) {
  const state = _rt.getState();
  state.wave = waveNum; state.isBossWave = false; state.isStormWave = false;
  state.waveBreakTimer = 0; state.stormTimer = 0; state.stormDuration = 0;
  if (waveNum > playerStats.mostWaves) { playerStats.mostWaves = waveNum; scheduleLocalProgressSave(); }
  resetBoss1Beam();
  boss.active = false;
  boss.meshes[1].visible = false; boss.meshes[2].visible = false; boss.meshes[3].visible = false; boss.meshes[4].visible = false;
  bossHudEl.classList.remove('visible'); stormHudEl.classList.remove('visible');
  state.waveTotalEnemies = getWaveEnemyCount(waveNum);
  state.waveSpawned = 0; state.waveSmallSpawned = 0; state.waveClearedCount = 0; state.waveSpawnTimer = 0.55;
  _rt.syncHUD(); _rt.showWaveBanner(`WAVE ${waveNum}`);
  sfx.waveStart();
}

function segmentHitsSphere(ax, ay, az, bx, by, bz, tx, ty, tz, hitDist, hitOut = null) {
  const abx = bx - ax, aby = by - ay, abz = bz - az, lenSq = abx * abx + aby * aby + abz * abz;
  const t = lenSq > 0.00001 ? THREE.MathUtils.clamp(((tx - ax) * abx + (ty - ay) * aby + (tz - az) * abz) / lenSq, 0, 1) : 0;
  const cx = ax + abx * t, cy = ay + aby * t, cz = az + abz * t;
  const dx = cx - tx, dy = cy - ty, dz = cz - tz;
  if (dx * dx + dy * dy + dz * dz < hitDist * hitDist) {
    if (hitOut) hitOut.set(cx, cy, cz);
    return true;
  }
  return false;
}

function hitByPlayerLaser(tx, ty, tz, hitDist, hitOut = null) {
  for (let j = 0; j < activePlayerLaserCount; j++) {
    const b = activePlayerLasers[j];
    if (b.active && segmentHitsSphere(b.px, b.py, b.pz, b.pos.x, b.pos.y, b.pos.z, tx, ty, tz, hitDist, hitOut)) {
      b.active = false;
      return true;
    }
  }
  return false;
}

export function hitsPlayer(pos, zHalf, xyRad) {
  const state = _rt.getState();
  if (state.invulnTimer > 0 || Math.abs(pos.z) >= zHalf) return false;
  const dx = pos.x - state.shipX, dy = pos.y - state.shipY;
  return dx * dx + dy * dy < xyRad * xyRad;
}

function segmentHitsBoxes(ax, ay, az, bx, by, bz, pos, targetObj, broadR, boxes, pad, hitOut = null, invPrecomputed = false) {
  const minX = pos.x - broadR, maxX = pos.x + broadR, minY = pos.y - broadR, maxY = pos.y + broadR, minZ = pos.z - broadR, maxZ = pos.z + broadR;
  if ((ax < minX && bx < minX) || (ax > maxX && bx > maxX) || (ay < minY && by < minY) || (ay > maxY && by > maxY) || (az < minZ && bz < minZ) || (az > maxZ && bz > maxZ)) return false;
  if (!invPrecomputed) { targetObj.updateWorldMatrix(true, false); _enemyInvMat.copy(targetObj.matrixWorld).invert(); }
  _localSegA.set(ax, ay, az).applyMatrix4(_enemyInvMat);
  _localSegB.set(bx, by, bz).applyMatrix4(_enemyInvMat);
  const ldx = _localSegB.x - _localSegA.x, ldy = _localSegB.y - _localSegA.y, ldz = _localSegB.z - _localSegA.z;
  let bestT = Infinity;
  for (let k = 0; k < boxes.length; k++) {
    const t = slabBoxHitLocal(_localSegA.x, _localSegA.y, _localSegA.z, ldx, ldy, ldz, boxes[k], pad, false);
    if (t >= 0 && t < bestT) bestT = t;
  }
  if (bestT <= 1) {
    if (hitOut) hitOut.set(ax + (bx - ax) * bestT, ay + (by - ay) * bestT, az + (bz - az) * bestT);
    return true;
  }
  return false;
}

function hitByPlayerLaserBoxes(pos, targetObj, broadR, boxes, pad, hitOut = null) {
  const minX = pos.x - broadR, maxX = pos.x + broadR, minY = pos.y - broadR, maxY = pos.y + broadR, minZ = pos.z - broadR, maxZ = pos.z + broadR;
  let invReady = false;
  for (let j = 0; j < activePlayerLaserCount; j++) {
    const b = activePlayerLasers[j];
    if (!b.active) continue;
    const ax = b.px, ay = b.py, az = b.pz, bx = b.pos.x, by = b.pos.y, bz = b.pos.z;
    if ((ax < minX && bx < minX) || (ax > maxX && bx > maxX) || (ay < minY && by < minY) || (ay > maxY && by > maxY) || (az < minZ && bz < minZ) || (az > maxZ && bz > maxZ)) continue;
    if (!invReady) { targetObj.updateWorldMatrix(true, false); _enemyInvMat.copy(targetObj.matrixWorld).invert(); invReady = true; }
    if (segmentHitsBoxes(ax, ay, az, bx, by, bz, pos, targetObj, broadR, boxes, pad, hitOut, true)) { b.active = false; return true; }
  }
  return false;
}

function hitsPlayerBoxes(pos, targetObj, broadR, scale, boxes) {
  const state = _rt.getState();
  if (state.invulnTimer > 0 || Math.abs(pos.z) > broadR) return false;
  const dx = pos.x - state.shipX, dy = pos.y - state.shipY;
  if (dx * dx + dy * dy > broadR * broadR) return false;
  targetObj.updateWorldMatrix(true, false);
  _enemyInvMat.copy(targetObj.matrixWorld).invert();
  _playerToEnemyMat.multiplyMatrices(_enemyInvMat, shipRoot.matrixWorld);
  for (let s = 0; s < PLAYER_COLLIDER_SPHERES.length; s++) {
    const sp = PLAYER_COLLIDER_SPHERES[s];
    _localPt.set(sp[0], sp[1], sp[2]).applyMatrix4(_playerToEnemyMat);
    const r = sp[3] / scale;
    for (let k = 0; k < boxes.length; k++) if (sphereBoxHitLocal(_localPt.x, _localPt.y, _localPt.z, r, boxes[k])) return true;
  }
  return false;
}

function resolveLaserHit(hitPos, dmg, critChance, critMult, allowScatter, ignoreRef, critCount) {
  const isCrit = critChance > 0 && Math.random() < critChance;
  if (isCrit) { spawnCritFeedback(hitPos, critCount); sfx.crit(); triggerCapacitorSiphon(); }
  if (allowScatter) spawnScatterShots(hitPos, dmg, ignoreRef);
  return isCrit ? dmg * critMult : dmg;
}

function applyBossLaserHit(hitPos, critChance, critMult, dmg, activeMult, allowScatter = true) {
  const state = _rt.getState();
  const applied = resolveLaserHit(hitPos, dmg, critChance, critMult, allowScatter, boss, 11);
  const isCrit = applied > dmg;
  boss.hp = Math.max(0, boss.hp - applied);
  _rt.syncBossHUD();
  if (boss.hp <= 0) {
    deactivate(boss); bossHudEl.classList.remove('visible');
    resetBoss1Beam();
    if (boss.bossType === 4) {
      for (let i = 0; i < RED_SHIP_POOL; i++) {
        if (redShips[i].active) {
          spawnExplosion(redShips[i].mesh.position, 14);
          deactivate(redShips[i]);
        }
      }
      for (let i = 0; i < MINION_POOL_SIZE; i++) {
        if (minions[i].active) {
          spawnExplosion(minions[i].mesh.position, 8);
          deactivate(minions[i]);
        }
      }
    }
    triggerBossExplosion(boss.mesh.position); sfx.bossExplosion(boss.bossType);
    state.bossesDefeatedCount = (state.bossesDefeatedCount || 0) + 1;
    state.shakeTimer = 1.15; state.score += Math.round(BASE_BOSS_POINTS * activeMult);
    playerStats.totalBosses += 1; scheduleLocalProgressSave();
    _rt.unlockCheckpoint(state.wave + 1); _rt.syncHUD();
    state.waveBreakTimer = 2.35;
    return true;
  }
  sfx.bossHit(boss.bossType);
  boss.flashTimer = isCrit ? 0.1 : 0.075;
  const flashHex = isCrit ? 0xfde047 : 0xffffff;
  for (let f = 0; f < boss.flashMaterials.length; f++) boss.flashMaterials[f].mat.emissive.setHex(flashHex);
  return false;
}

function damageMeteor(m, hitPos, dmg, critChance, critMult, activeMult, allowScatter = true) {
  const state = _rt.getState();
  const applied = resolveLaserHit(hitPos, dmg, critChance, critMult, allowScatter, m, 9);
  const isCrit = applied > dmg;
  m.hp -= applied;
  if (m.hp <= 0) {
    deactivate(m); spawnExplosion(m.mesh.position, m.isYellow ? 14 : 10); sfx.explosion('small');
    state.score += Math.round(BASE_METEOR_POINTS * activeMult); _rt.syncHUD();
    return true;
  }
  sfx.impact(false);
  m.flashTimer = 0.09; m.mesh.material = isCrit ? meteorCritFlashMat : meteorFlashMat;
  return false;
}

function damageRedShip(rs, hitPos, dmg, critChance, critMult, activeMult, allowScatter = true) {
  const state = _rt.getState();
  const applied = resolveLaserHit(hitPos, dmg, critChance, critMult, allowScatter, rs, 10);
  const isCrit = applied > dmg;
  rs.hp -= applied;
  if (rs.hp <= 0) {
    deactivate(rs);
    if (!rs.isBossSpawned && !state.isBossWave) state.waveClearedCount++;
    spawnExplosion(rs.mesh.position, rs.enemyKind === 'enemy2' ? 24 : 18);
    sfx.explosion(rs.isRammer || rs.enemyKind === 'enemy2' ? 'rammer' : 'med');
    const pts = rs.enemyKind === 'enemy2' ? BASE_ENEMY_POINTS * 2 : (rs.enemyKind === 'enemy1' ? BASE_ENEMY_POINTS * 1.5 : BASE_ENEMY_POINTS);
    state.score += Math.round(pts * activeMult);
    playerStats.totalEnemies += 1; scheduleLocalProgressSave(); _rt.syncHUD();
    return true;
  }
  sfx.impact(false);
  rs.flashTimer = isCrit ? 0.11 : 0.09; rs.armorMat.emissive.setHex(isCrit ? 0xfde047 : 0xffffff);
  return false;
}

function damageMinion(mn, hitPos, dmg, critChance, critMult, activeMult, allowScatter = true) {
  const state = _rt.getState();
  const applied = resolveLaserHit(hitPos, dmg, critChance, critMult, allowScatter, mn, 8);
  mn.hp -= applied;
  if (mn.hp <= 0) {
    deactivate(mn);
    spawnExplosion(mn.mesh.position, 10);
    sfx.minionHit();
    state.score += Math.round(15 * activeMult);
    playerStats.totalEnemies += 1;
    scheduleLocalProgressSave();
    _rt.syncHUD();
    return true;
  }
  return false;
}

function updateMeteors(dt, activeMult) {
  const laserDmg = debugHax.oneHitKill ? 999 : getPlayerLaserDamage(), critMult = getCritMultiplier();
  const meteorLaserPad = (hasDualLaser() || hasOverdrive()) ? 1.25 : 0.6;
  for (let i = 0; i < METEOR_POOL_SIZE; i++) {
    const m = meteors[i];
    if (!m.active) continue;
    m.mesh.position.z += m.speed * dt;
    m.mesh.rotation.x += m.rotX * dt; m.mesh.rotation.y += m.rotY * dt;
    if (m.flashTimer > 0 && (m.flashTimer -= dt) <= 0) m.mesh.material = m.isYellow ? meteorYellowMat : meteorGrayMat;
    while (m.active && hitByPlayerLaser(m.mesh.position.x, m.mesh.position.y, m.mesh.position.z, m.radius + meteorLaserPad, _vA)) {
      if (damageMeteor(m, _vA, laserDmg, getCritChanceFor(m), critMult, activeMult, true)) break;
    }
    if (!m.active) continue;
    if (hitsPlayer(m.mesh.position, 1.7, m.radius + 1.05)) { deactivate(m); _rt.applyPlayerDamage(1, m.mesh.position); continue; }
    if (m.mesh.position.z > 14) deactivate(m);
  }
}

function updateBoss2(dt, laserDmg, critMult, activeMult) {
  const state = _rt.getState();
  const bp = boss.mesh.position;
  if (boss.ramState === 'intro') {
    boss.introTime = Math.min(boss.introDuration, boss.introTime + dt);
    const u = boss.introTime / boss.introDuration;
    bp.set(0, 0.5, THREE.MathUtils.lerp(-140, boss.targetZ, 1 - Math.pow(1 - u, 2.3)));
    boss.mesh.rotation.set(
      THREE.MathUtils.damp(boss.mesh.rotation.x, (state.shipY - 0.5) * 0.015, 5, dt),
      THREE.MathUtils.damp(boss.mesh.rotation.y, Math.atan2(state.shipX, -bp.z) * 0.35, 5, dt), 0
    );
    if (u >= 1) startBoss2IntroTurn();
  } else if (boss.ramState === 'introTurn') {
    boss.turnTime = Math.min(boss.turnDuration, boss.turnTime + dt);
    const u = boss.turnTime / boss.turnDuration;
    let bank = 0;
    if (u < 0.24) {
      const t = u / 0.24;
      bp.set(0, 0.5, THREE.MathUtils.lerp(boss.targetZ, -21, 0.35 * t + 0.65 * t * t));
      _turnFwd.set(0, 0, 1);
    } else if (u < 0.58) {
      const s = (u - 0.24) / 0.34, b1 = boss.introTurnB1;
      evalCubicBezier(bp, b1[0], b1[1], b1[2], b1[3], s);
      if (s < 0.03) _turnFwd.set(0, 0, 1);
      else if (s > 0.97) _turnFwd.set(0, 0, -1);
      else { evalCubicBezier(_turnNext, b1[0], b1[1], b1[2], b1[3], Math.min(1, s + 0.02)); _turnFwd.copy(_turnNext).sub(bp).normalize(); }
      bank = -boss.turnSide * 0.78 * Math.sin(Math.PI * s);
    } else {
      const s = (u - 0.58) / 0.42, b2 = boss.introTurnB2;
      evalCubicBezier(bp, b2[0], b2[1], b2[2], b2[3], s);
      if (s < 0.03) _turnFwd.set(0, 0, -1);
      else if (s > 0.96) _turnFwd.set(0, 0, 1);
      else { evalCubicBezier(_turnNext, b2[0], b2[1], b2[2], b2[3], Math.min(1, s + 0.02)); _turnFwd.copy(_turnNext).sub(bp).normalize(); }
      const lockBlend = THREE.MathUtils.smoothstep(s, 0.84, 1.0);
      if (lockBlend > 0) { _turnAimDir.set(state.shipX - bp.x, state.shipY - bp.y, -bp.z).normalize(); _turnFwd.lerp(_turnAimDir, lockBlend).normalize(); }
      bank = -boss.turnSide * 0.74 * Math.sin(Math.PI * THREE.MathUtils.smoothstep(s, 0.25, 0.96));
    }
    applyBoss2BankQuat(bp, _turnFwd, bank, u < 0.14 ? THREE.MathUtils.smoothstep(u, 0, 0.14) : 1, u < 0.14);
    emitBoss2EngineTrails(dt, 0.024, _turnFwd, 8, 7, 3, 0.24, 0.12, 0.4);
    if (boss.turnTime >= boss.turnDuration) launchBoss2Charge(0, -135, 0, null, 0.74);
  } else if (boss.ramState === 'charge') {
    boss.chargeRamp = Math.min(1, boss.chargeRamp + dt * 2.2);
    const ramp = boss.chargeRamp;
    bp.x += boss.vx * ramp * dt; bp.y += boss.vy * ramp * dt; bp.z += boss.vz * ramp * dt;
    boss.mesh.rotation.y = THREE.MathUtils.damp(boss.mesh.rotation.y, Math.atan2(boss.vx, boss.vz), 10, dt);
    boss.mesh.rotation.x = THREE.MathUtils.damp(boss.mesh.rotation.x, -Math.atan2(boss.vy, Math.max(0.001, Math.hypot(boss.vx, boss.vz))), 10, dt);
    boss.mesh.rotation.z = THREE.MathUtils.damp(boss.mesh.rotation.z, Math.sin(boss.phase * 7) * 0.14, 7, dt);
    if (hitsPlayerBoxes(bp, boss.mesh, 11.2, BOSS2_SCALE, BOSS2_HITBOXES)) _rt.applyPlayerDamage(1, bp);
    if (bp.z >= 15.5) {
      if (boss.ramCount < boss.ramTotal - 1) {
        const nextIndex = boss.ramCount + 1, choice = pickBoss2AngleChoice();
        if (choice.side === 0) startBoss2Turnaround(false, nextIndex);
        else launchBoss2Charge(nextIndex, -135, choice.side, choice.depth, 1.0);
      } else startBoss2ToBreak();
    }
  } else if (boss.ramState === 'toBreak') {
    boss.returnTime = Math.min(boss.returnDuration, boss.returnTime + dt);
    const u = boss.returnTime / boss.returnDuration, s = 1 - Math.pow(1 - u, 2.2), pts = boss.returnPts;
    evalCubicBezier(bp, pts[0], pts[1], pts[2], pts[3], s);
    evalCubicBezier(_turnNext, pts[0], pts[1], pts[2], pts[3], Math.min(1, s + 0.02));
    if (s < 0.97) _turnFwd.copy(_turnNext).sub(bp).normalize(); else _turnFwd.set(0, 0, 1);
    const alignBlend = THREE.MathUtils.smoothstep(u, 0.52, 1.0);
    _turnAimDir.set(0, 0, 1);
    _turnFwd.lerp(_turnAimDir, alignBlend).normalize();
    applyBoss2BankQuat(bp, _turnFwd, boss.returnSide * 0.68 * Math.sin(Math.PI * u) * (1 - alignBlend), 1 - Math.exp(-12 * dt), false);
    if (u >= 1) {
      bp.set(0, 0.35, boss.targetZ); boss.mesh.rotation.set(0, 0, 0);
      boss.ramState = 'break'; boss.ramTimer = 2.0; boss.breakPhase = 0;
      boss.breakDir = boss.lastChargeSide ? -boss.lastChargeSide : (Math.random() < 0.5 ? 1 : -1);
      boss.breakDirY = Math.random() < 0.5 ? -1 : 1;
      boss.breakSpeedX = 1.55 + Math.random() * 0.35; boss.breakSpeedY = 1.15 + Math.random() * 0.35;
      sfx.boss2Break();
    }
  } else if (boss.ramState === 'break') {
    const prevX = bp.x, prevY = bp.y;
    boss.breakPhase += dt;
    const maxAmpX = state.boundsX * 0.7, maxAmpY = state.boundsY * 0.62;
    const desiredX = THREE.MathUtils.clamp(Math.sin(boss.breakPhase * boss.breakSpeedX) * maxAmpX * boss.breakDir, -maxAmpX, maxAmpX);
    const desiredY = THREE.MathUtils.clamp(0.35 + Math.sin(boss.breakPhase * boss.breakSpeedY) * (maxAmpY * 0.78) * boss.breakDirY, -maxAmpY, maxAmpY);
    const nextX = THREE.MathUtils.clamp(THREE.MathUtils.damp(bp.x, desiredX, 3.4, dt), -state.boundsX * 0.78, state.boundsX * 0.78);
    const nextY = THREE.MathUtils.clamp(THREE.MathUtils.damp(bp.y, desiredY, 3.4, dt), -state.boundsY * 0.72, state.boundsY * 0.72);
    bp.x = nextX; bp.y = nextY; bp.z = THREE.MathUtils.damp(bp.z, boss.targetZ, 4.5, dt);
    const safeDt = Math.max(0.001, dt), moveVx = (nextX - prevX) / safeDt, moveVy = (nextY - prevY) / safeDt;
    const targetYaw = Math.atan2(moveVx, 14), yawDiff = Math.atan2(Math.sin(targetYaw - boss.mesh.rotation.y), Math.cos(targetYaw - boss.mesh.rotation.y));
    boss.mesh.rotation.y += THREE.MathUtils.clamp(yawDiff, -2.8 * dt, 2.8 * dt);
    boss.mesh.rotation.x = THREE.MathUtils.damp(boss.mesh.rotation.x, -Math.atan2(moveVy, Math.max(0.001, Math.hypot(moveVx, 14))), 5.0, dt);
    boss.mesh.rotation.z = THREE.MathUtils.damp(boss.mesh.rotation.z, THREE.MathUtils.clamp(moveVx * 0.035, -0.38, 0.38), 7, dt);
    if ((boss.ramTimer -= dt) <= 0) { boss.ramTotal = Math.random() < 0.5 ? 3 : 4; startBoss2Turnaround(true, 0); }
  } else {
    boss.turnTime = Math.min(boss.turnDuration, boss.turnTime + dt);
    const u = boss.turnTime / boss.turnDuration;
    const s = boss.turnFromBreak ? (0.10 * u + 0.90 * Math.pow(u, 2.15)) : (0.45 * u + 0.55 * Math.pow(u, 1.5));
    const pts = boss.turnPts;
    evalCubicBezier(bp, pts[0], pts[1], pts[2], pts[3], s);
    evalCubicBezier(_turnNext, pts[0], pts[1], pts[2], pts[3], Math.min(1, s + 0.02));
    if (s < 0.97) _turnFwd.copy(_turnNext).sub(bp).normalize();
    else _turnFwd.set(state.shipX - bp.x, state.shipY - bp.y, -bp.z).normalize();
    const lockBlend = THREE.MathUtils.smoothstep(s, 0.78, 1.0);
    if (lockBlend > 0) { _turnAimDir.set(state.shipX - bp.x, state.shipY - bp.y, -bp.z).normalize(); _turnFwd.lerp(_turnAimDir, lockBlend).normalize(); }
    const rollPhase = u < 0.44
      ? THREE.MathUtils.smoothstep(u, 0, 0.44) * 1.42
      : u < 0.74
        ? 1.42 + THREE.MathUtils.smoothstep(u, 0.44, 0.74) * (Math.PI - 1.42)
        : Math.PI + THREE.MathUtils.smoothstep(u, 0.74, 0.96) * Math.PI;
    const slerpFromStart = boss.turnFromBreak && u < 0.30;
    applyBoss2BankQuat(bp, _turnFwd, boss.turnSide * rollPhase, slerpFromStart ? THREE.MathUtils.smoothstep(u, 0, 0.30) : 1, slerpFromStart);
    emitBoss2EngineTrails(dt, boss.turnFromBreak ? THREE.MathUtils.lerp(0.055, 0.020, THREE.MathUtils.smoothstep(u, 0, 0.45)) : 0.022, _turnFwd, 8, 8, 3.5, 0.24, 0.14, 0.45);
    if (boss.turnTime >= boss.turnDuration) launchBoss2Charge(boss.pendingChargeIndex, -135, 0, null, 0.76);
  }
  const dualActive = hasDualLaser() || hasOverdrive();
  const b2Broad = dualActive ? BOSS2_BROAD_RADIUS + 0.4 : BOSS2_BROAD_RADIUS;
  const b2Pad = (dualActive ? 0.38 : 0.14) / BOSS2_SCALE;
  while (hitByPlayerLaserBoxes(bp, boss.mesh, b2Broad, BOSS2_HITBOXES, b2Pad, _vA)) {
    if (applyBossLaserHit(_vA, getCritChanceFor(boss), critMult, laserDmg, activeMult, true)) break;
  }
}

function startNextBoss1BeamCharge() {
  const state = _rt.getState();
  boss.b1BeamState = 'charge';
  boss.b1BeamTimer = BOSS1_BEAM_CHARGE_SEC;
  const sweepStartSide = state.shipX >= 0 ? 1 : -1;
  boss.b1BeamStartX = sweepStartSide * state.boundsX * 0.72;
  boss.b1BeamEndX = -sweepStartSide * state.boundsX * 0.72;
  boss.b1BeamCurX = boss.b1BeamStartX;
  boss.b1BeamTargetY = THREE.MathUtils.clamp(state.shipY, -state.boundsY * 0.85, state.boundsY * 0.85);
  sfx.boss1BeamCharge();
}

function updateBoss1Beam(dt) {
  const state = _rt.getState();
  const ox = boss.mesh.position.x;
  const oy = boss.mesh.position.y + 0.16 * BOSS_SCALE;
  const oz = boss.mesh.position.z + 5.1 * BOSS_SCALE;
  const beamHalfWidth = state.boundsX * BOSS1_BEAM_WIDTH_FRAC;

  if (boss.b1BeamState === 'charge') {
    boss.b1BeamTimer -= dt;
    const u = THREE.MathUtils.clamp(1 - boss.b1BeamTimer / BOSS1_BEAM_CHARGE_SEC, 0, 1);
    boss1BeamGroup.visible = true;
    boss1BeamGroup.position.set(ox, oy, oz);
    const tPast = (8 - oz) / Math.max(0.1, -oz);
    _vB.set(ox + (boss.b1BeamCurX - ox) * tPast, oy + (boss.b1BeamTargetY - oy) * tPast, 8);
    boss1BeamGroup.lookAt(_vB);
    const dist = boss1BeamGroup.position.distanceTo(_vB);
    _b1BeamTelegraphMesh.visible = true;
    _b1BeamOuterMesh.visible = false;
    _b1BeamCoreMesh.visible = false;
    _b1BeamMuzzleMesh.visible = true;
    _b1BeamTelegraphMesh.scale.set(0.28 + Math.sin(u * 26) * 0.08, 0.28, dist);
    _b1BeamTelegraphMat.opacity = 0.28 + u * 0.48;
    _b1BeamMuzzleMesh.scale.setScalar(0.5 + u * 1.45);
    _b1BeamMuzzleMesh.material.opacity = 0.4 + u * 0.55;

    if (boss.b1BeamTimer <= 0) {
      boss.b1BeamState = 'fire';
      boss.b1BeamTimer = BOSS1_BEAM_FIRE_SEC;
      boss.b1BeamTickTimer = 0;
      boss.b1BeamHumTimer = 0.22;
      sfx.boss1BeamStart();
    }
    return;
  }

  if (boss.b1BeamState === 'fire') {
    boss.b1BeamTimer -= dt;
    const u = THREE.MathUtils.clamp(1 - boss.b1BeamTimer / BOSS1_BEAM_FIRE_SEC, 0, 1);
    boss.b1BeamCurX = THREE.MathUtils.lerp(boss.b1BeamStartX, boss.b1BeamEndX, u);

    boss1BeamGroup.visible = true;
    boss1BeamGroup.position.set(ox, oy, oz);
    const tPast = (8 - oz) / Math.max(0.1, -oz);
    _vB.set(ox + (boss.b1BeamCurX - ox) * tPast, oy + (boss.b1BeamTargetY - oy) * tPast, 8);
    boss1BeamGroup.lookAt(_vB);
    const dist = boss1BeamGroup.position.distanceTo(_vB);

    const pulse = 0.94 + Math.sin(boss.phase * 38) * 0.06;
    _b1BeamTelegraphMesh.visible = false;
    _b1BeamOuterMesh.visible = true;
    _b1BeamCoreMesh.visible = true;
    _b1BeamMuzzleMesh.visible = true;
    _b1BeamOuterMesh.scale.set(beamHalfWidth * 2 * pulse, BOSS1_BEAM_HALF_HEIGHT * 2 * pulse, dist);
    _b1BeamCoreMesh.scale.set(beamHalfWidth * 0.96, BOSS1_BEAM_HALF_HEIGHT * 0.92, dist);
    _b1BeamOuterMat.opacity = 0.48 + Math.sin(boss.phase * 42) * 0.08;
    _b1BeamCoreMat.opacity = 0.88 + Math.sin(boss.phase * 50) * 0.1;
    _b1BeamMuzzleMesh.scale.setScalar(2.1 + Math.sin(boss.phase * 30) * 0.35);
    _b1BeamMuzzleMesh.material.opacity = 0.9;

    if ((boss.b1BeamHumTimer -= dt) <= 0) {
      boss.b1BeamHumTimer = 0.22;
      sfx.boss1BeamHumTick();
    }

    const inBeam = Math.abs(state.shipX - boss.b1BeamCurX) <= beamHalfWidth + 0.65 &&
                   Math.abs(state.shipY - boss.b1BeamTargetY) <= BOSS1_BEAM_HALF_HEIGHT + 0.45;
    if (inBeam) {
      boss.b1BeamTickTimer -= dt;
      while (boss.b1BeamTickTimer <= 0) {
        boss.b1BeamTickTimer += BOSS1_BEAM_TICK_INTERVAL;
        _vC.set(state.shipX, state.shipY, 0);
        _rt.applyPlayerBeamDamage(BOSS1_BEAM_DAMAGE, _vC);
      }
    } else {
      boss.b1BeamTickTimer = 0;
    }

    if (boss.b1BeamTimer <= 0) {
      boss.b1BeamsRemaining--;
      if (boss.b1BeamsRemaining > 0) {
        boss.b1BeamState = 'cooldown';
        boss.b1BeamTimer = BOSS1_BEAM_COOLDOWN_SEC;
        boss.b1BeamTickTimer = 0;
        boss1BeamGroup.visible = false;
      } else {
        resetBoss1Beam();
        boss.primaryTimer = 0.9;
        boss.circleTimer = Math.max(3.6, 4.8 - Math.floor(state.wave / 10) * 0.25);
      }
    }
    return;
  }

  if (boss.b1BeamState === 'cooldown') {
    boss1BeamGroup.visible = false;
    if ((boss.b1BeamTimer -= dt) <= 0) {
      startNextBoss1BeamCharge();
    }
  }
}

function updateBoss1(dt, laserDmg, critMult, activeMult) {
  const state = _rt.getState();
  if (boss.mesh.position.z < boss.targetZ) boss.mesh.position.z = Math.min(boss.targetZ, boss.mesh.position.z + 64 * dt);
  const prevX = boss.mesh.position.x;
  const dampRate = boss.b1BeamState !== 'idle' ? 1.2 : 3.2;
  boss.mesh.position.x = THREE.MathUtils.damp(boss.mesh.position.x, Math.sin(boss.phase * 0.85) * (state.boundsX * 0.65), dampRate, dt);
  boss.mesh.position.y = THREE.MathUtils.damp(boss.mesh.position.y, Math.sin(boss.phase * 1.25) * (state.boundsY * 0.56), dampRate, dt);
  boss.mesh.rotation.z = THREE.MathUtils.damp(boss.mesh.rotation.z, ((boss.mesh.position.x - prevX) / Math.max(0.001, dt)) * 0.025, 6, dt);
  boss.mesh.rotation.x = THREE.MathUtils.damp(boss.mesh.rotation.x, (state.shipY - boss.mesh.position.y) * 0.015, 4, dt);

  if (boss.mesh.position.z >= boss.targetZ - 4) {
    if (boss.b1BeamState !== 'idle') {
      updateBoss1Beam(dt);
    } else {
      if ((boss.primaryTimer -= dt) <= 0) { fireBossPrimarySalvo(); boss.primaryTimer = Math.max(1.35, 1.85 - Math.floor(state.wave / 10) * 0.12); }
      if ((boss.circleTimer -= dt) <= 0) {
        boss.b1BeamsRemaining = BOSS1_BEAM_BURST_COUNT;
        startNextBoss1BeamCharge();
      }
    }
  }

  const b1Pad = (hasDualLaser() || hasOverdrive()) ? 0.45 : 0;
  for (let j = 0; j < activePlayerLaserCount; j++) {
    const b = activePlayerLasers[j];
    if (!b.active) continue;
    if (Math.abs(b.pos.z - boss.mesh.position.z) < 5.4 * BOSS_SCALE + b1Pad && Math.abs(b.pos.x - boss.mesh.position.x) < 5.0 * BOSS_SCALE + b1Pad && Math.abs(b.pos.y - boss.mesh.position.y) < 2.2 * BOSS_SCALE + b1Pad) {
      _vA.copy(b.pos); b.active = false;
      if (applyBossLaserHit(_vA, getCritChanceFor(boss), critMult, laserDmg, activeMult, true)) break;
    }
  }
}

function shuffleSideOrder(ord) {
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = ord[i]; ord[i] = ord[j]; ord[j] = tmp;
  }
}

function updateBoss3(dt, laserDmg, critMult, activeMult) {
  const state = _rt.getState();
  const bp = boss.mesh.position;
  if (bp.z < boss.targetZ) bp.z = Math.min(boss.targetZ, bp.z + 62 * dt);
  const prevX = bp.x;
  bp.x = THREE.MathUtils.damp(bp.x, Math.sin(boss.phase * 0.72) * (state.boundsX * 0.62), 3.0, dt);
  bp.y = THREE.MathUtils.damp(bp.y, Math.sin(boss.phase * 1.05) * (state.boundsY * 0.48), 3.0, dt);
  boss.mesh.rotation.z = THREE.MathUtils.damp(boss.mesh.rotation.z, ((bp.x - prevX) / Math.max(0.001, dt)) * 0.022, 6, dt);
  boss.mesh.rotation.x = THREE.MathUtils.damp(boss.mesh.rotation.x, (state.shipY - bp.y) * 0.014, 4, dt);
  boss.mesh.rotation.y = THREE.MathUtils.damp(boss.mesh.rotation.y, Math.atan2(state.shipX - bp.x, -bp.z) * 0.28, 4.5, dt);

  for (let g = 0; g < 4; g++) {
    const r = (boss.b3SideRecoil[g] = boss.b3SideRecoil[g] > 0.001 ? THREE.MathUtils.damp(boss.b3SideRecoil[g], 0, 11.5, dt) : 0);
    const pod = boss.sideGuns[g];
    pod.position.z = pod.userData.restZ - r * 1.75;
    pod.position.y = pod.userData.restY + r * 0.14;
    pod.rotation.x = -r * 0.26;
    pod.rotation.y = (g < 2 ? -1 : 1) * r * 0.11;
  }

  if (bp.z >= boss.targetZ - 4) {
    if ((boss.b3StrafeSoundTimer -= dt) <= 0) {
      sfx.boss3Strafe();
      boss.b3StrafeSoundTimer = 1.65;
    }
    const sideFiringActive = boss.b3SideStep >= 0;
    if (!sideFiringActive) {
      if ((boss.b3NoseCooldown -= dt) <= 0) {
        boss.b3NoseCooldown = 1.0;
        boss.b3NoseBurstLeft = 3;
        boss.b3NoseBurstTimer = 0;
      }
      if (boss.b3NoseBurstLeft > 0 && (boss.b3NoseBurstTimer -= dt) <= 0) {
        boss.mesh.updateMatrixWorld();
        _vA.copy(BOSS3_NOSE_MUZZLE_LOCAL).applyMatrix4(boss.mesh.matrixWorld);
        if (spawnEnemyLaserDirected(_vA.x, _vA.y, _vA.z, state.shipX, state.shipY, 0, 58, 2.0)) sfx.boss3NoseShot();
        boss.b3NoseBurstLeft--;
        boss.b3NoseBurstTimer = 0.16;
      }
    }

    if (!sideFiringActive) {
      if (boss.b3SideOverheated && boss.b3SideCooldown > 0.12 && (boss.b3SideSmokeTimer -= dt) <= 0) {
        emitBoss3SideGunSmoke(1);
        boss.b3SideSmokeTimer = 0.24;
      }
      if ((boss.b3SideCooldown -= dt) <= 0) {
        boss.b3SideOverheated = false;
        shuffleSideOrder(boss.b3SideOrder);
        boss.b3SideVolleyLeft = 3;
        boss.b3SideStep = 0;
        boss.b3SideShotTimer = 0;
      }
    } else if ((boss.b3SideShotTimer -= dt) <= 0) {
      const gunIdx = boss.b3SideOrder[boss.b3SideStep++];
      boss.mesh.updateMatrixWorld();
      _vA.copy(BOSS3_SIDE_MUZZLE_LOCAL).applyMatrix4(boss.sideGuns[gunIdx].matrixWorld);
      if (spawnEnemyLaserDirected(_vA.x, _vA.y, _vA.z, state.shipX, state.shipY, 0, 54, 1.5)) sfx.boss3SideShot(gunIdx);
      boss.b3SideRecoil[gunIdx] = 1.0;
      const firingPod = boss.sideGuns[gunIdx];
      firingPod.position.z = firingPod.userData.restZ - 1.75;
      firingPod.position.y = firingPod.userData.restY + 0.14;
      firingPod.rotation.x = -0.26;
      firingPod.rotation.y = (gunIdx < 2 ? -1 : 1) * 0.11;
      boss.b3SideShotTimer = 1.0 / 12;
      if (boss.b3SideStep >= 4) {
        boss.b3SideVolleyLeft--;
        if (boss.b3SideVolleyLeft > 0) {
          shuffleSideOrder(boss.b3SideOrder);
          boss.b3SideStep = 0;
        } else {
          emitBoss3SideGunSmoke(2);
          sfx.boss3SideOverheat();
          boss.b3SideStep = -1;
          boss.b3SideOverheated = true;
          boss.b3SideSmokeTimer = 0.24;
          boss.b3SideCooldown = 1.0;
        }
      }
    }
  }

  const dualActive = hasDualLaser() || hasOverdrive();
  const b3Broad = dualActive ? BOSS3_BROAD_RADIUS + 0.45 : BOSS3_BROAD_RADIUS;
  const b3Pad = (dualActive ? 0.38 : 0.14) / BOSS3_SCALE;
  while (hitByPlayerLaserBoxes(bp, boss.mesh, b3Broad, BOSS3_HITBOXES, b3Pad, _vA)) {
    if (applyBossLaserHit(_vA, getCritChanceFor(boss), critMult, laserDmg, activeMult, true)) break;
  }
}

const _b4CrateWorldL = new THREE.Vector3();
const _b4CrateWorldR = new THREE.Vector3();

function applyBoss4CrateDoors(crate, openAmt) {
  const doorSwing = 1.05 * openAmt;
  const frontPivot = 1.42 * openAmt;
  const frontSlide = 0.16 * openAmt;
  const { doorIn, doorOut, frontL, frontR } = crate.userData;
  crate.position.y = crate.userData.restY;
  doorIn.rotation.z = doorSwing;
  doorOut.rotation.z = -doorSwing;
  frontL.position.x = frontL.userData.restX - frontSlide;
  frontL.rotation.y = -frontPivot;
  frontR.position.x = frontR.userData.restX + frontSlide;
  frontR.rotation.y = frontPivot;
}

function resetBoss4CrateDoors(crate) {
  applyBoss4CrateDoors(crate, 0);
}

function updateBoss4(dt, laserDmg, critMult, activeMult) {
  const state = _rt.getState();
  const bp = boss.mesh.position;
  if (bp.z < boss.targetZ) bp.z = Math.min(boss.targetZ, bp.z + 52 * dt);
  const prevX = bp.x;
  bp.x = THREE.MathUtils.damp(bp.x, Math.sin(boss.phase * 0.52) * (state.boundsX * 0.45), 2.2, dt);
  bp.y = THREE.MathUtils.damp(bp.y, Math.sin(boss.phase * 0.78) * (state.boundsY * 0.34), 2.2, dt);
  boss.mesh.rotation.z = THREE.MathUtils.damp(boss.mesh.rotation.z, ((bp.x - prevX) / Math.max(0.001, dt)) * 0.015, 4.5, dt);
  boss.mesh.rotation.x = THREE.MathUtils.damp(boss.mesh.rotation.x, (state.shipY - bp.y) * 0.008, 3.5, dt);
  boss.mesh.rotation.y = THREE.MathUtils.damp(boss.mesh.rotation.y, Math.atan2(state.shipX - bp.x, -bp.z) * 0.16, 3.5, dt);

  // Animate ONLY crate front panels & bay doors (housings stay stationary on wings) and deploy 4 small enemies every 5.0s
  if (bp.z >= boss.targetZ - 4) {
    if ((boss.b4SpawnTimer -= dt) <= 0) {
      boss.b4SpawnTimer = BOSS4_SPAWN_INTERVAL;
      boss.b4CrateAnim = 1.35;
      boss.b4CratesDeployed = false;
      sfx.crateDeploy();
    }
    if (boss.b4CrateAnim > 0) {
      boss.b4CrateAnim = Math.max(0, boss.b4CrateAnim - dt);
      const t = 1 - boss.b4CrateAnim / 1.35;
      const openAmt = Math.sin(t * Math.PI);

      applyBoss4CrateDoors(boss.b4CrateL, openAmt);
      applyBoss4CrateDoors(boss.b4CrateR, openAmt);

      if (!boss.b4CratesDeployed && t >= 0.45) {
        boss.b4CratesDeployed = true;
        boss.mesh.updateMatrixWorld();
        boss.b4CrateL.getWorldPosition(_b4CrateWorldL);
        boss.b4CrateR.getWorldPosition(_b4CrateWorldR);
        for (let k = 0; k < BOSS4_CRATE_SPAWNS_PER_SIDE; k++) {
          _vC.set(_b4CrateWorldL.x + (k === 0 ? -1.4 : 1.4), _b4CrateWorldL.y - 0.35, _b4CrateWorldL.z + 2.2 + k * 0.9);
          spawnBoss4CrateEnemy(_vC, -1);
          _vC.set(_b4CrateWorldR.x + (k === 0 ? -1.4 : 1.4), _b4CrateWorldR.y - 0.35, _b4CrateWorldR.z + 2.2 + k * 0.9);
          spawnBoss4CrateEnemy(_vC, 1);
        }
      }
      if (boss.b4CrateAnim <= 0) {
        resetBoss4CrateDoors(boss.b4CrateL);
        resetBoss4CrateDoors(boss.b4CrateR);
      }
    }
  }

  const dualActive = hasDualLaser() || hasOverdrive();
  const b4Broad = dualActive ? BOSS4_BROAD_RADIUS + 0.5 : BOSS4_BROAD_RADIUS;
  const b4Pad = (dualActive ? 0.42 : 0.16) / BOSS4_SCALE;
  while (hitByPlayerLaserBoxes(bp, boss.mesh, b4Broad, BOSS4_HITBOXES, b4Pad, _vA)) {
    if (applyBossLaserHit(_vA, getCritChanceFor(boss), critMult, laserDmg, activeMult, true)) break;
  }
}

const _e2LaunchPos = new THREE.Vector3();
const _e2LaunchOffset = new THREE.Vector3(0, 0, 3.65);

function updateRedShips(dt, laserDmg, critMult, activeMult) {
  const state = _rt.getState();
  const dualActive = hasDualLaser() || hasOverdrive();
  for (let i = 0; i < RED_SHIP_POOL; i++) {
    const rs = redShips[i];
    if (!rs.active) continue;
    if (rs.isRammer) {
      rs.mesh.position.x += rs.vx * dt; rs.mesh.position.y += rs.vy * dt; rs.mesh.position.z += rs.vz * dt;
      const targetYaw = Math.atan2(rs.vx, rs.vz), yawDiff = Math.atan2(Math.sin(targetYaw - rs.mesh.rotation.y), Math.cos(targetYaw - rs.mesh.rotation.y));
      rs.mesh.rotation.y += THREE.MathUtils.clamp(yawDiff, -4.6 * dt, 4.6 * dt);
      rs.mesh.rotation.x = THREE.MathUtils.damp(rs.mesh.rotation.x, -Math.atan2(rs.vy, Math.max(0.001, Math.hypot(rs.vx, rs.vz))), 6.0, dt);
      rs.model.rotation.z = THREE.MathUtils.damp(rs.model.rotation.z, THREE.MathUtils.clamp(yawDiff * 1.8, -0.48, 0.48), 7, dt);
      if (!rs.whooshed && rs.mesh.position.z > -18) {
        rs.whooshed = true;
        sfx.rammerWhoosh();
      }
      if (hitsPlayerBoxes(rs.mesh.position, rs.model, 4.9, 1, RAMMER_HITBOXES)) {
        deactivate(rs);
        if (!rs.isBossSpawned && !state.isBossWave) state.waveClearedCount++;
        spawnExplosion(rs.mesh.position, 18); sfx.explosion('rammer');
        const ramDmg = (state.waveTotalEnemies >= 12 ? 2 : 1) + (state.bossesDefeatedCount || 0) * 0.5;
        _rt.applyPlayerDamage(ramDmg, rs.mesh.position); continue;
      }
      if (rs.mesh.position.z > 14) {
        deactivate(rs);
        if (!rs.isBossSpawned && !state.isBossWave) state.waveClearedCount++;
        state.score += 10 * activeMult; sfx.dodgeBonus(); _rt.syncHUD(); continue;
      }
    } else {
      if (rs.mesh.position.z < rs.targetZ) rs.mesh.position.z = Math.min(rs.targetZ, rs.mesh.position.z + rs.approachSpeed * dt);
      rs.strafePhase += dt;
      const desiredX = THREE.MathUtils.clamp(Math.sin(rs.strafePhase * rs.strafeSpeedX) * rs.strafeAmpX, -state.boundsX * 0.9, state.boundsX * 0.9);
      const desiredY = THREE.MathUtils.clamp(Math.cos(rs.strafePhase * rs.strafeSpeedY) * rs.strafeAmpY, -state.boundsY * 0.82, state.boundsY * 0.82);
      const nextX = THREE.MathUtils.damp(rs.mesh.position.x, desiredX, 3.4, dt);
      rs.mesh.position.x = nextX; rs.mesh.position.y = THREE.MathUtils.damp(rs.mesh.position.y, desiredY, 3.4, dt);
      const dx = state.shipX - rs.mesh.position.x, dy = state.shipY - rs.mesh.position.y, dz = -rs.mesh.position.z;
      const targetYaw = Math.atan2(dx, dz), yawDiff = Math.atan2(Math.sin(targetYaw - rs.mesh.rotation.y), Math.cos(targetYaw - rs.mesh.rotation.y));
      rs.mesh.rotation.y += THREE.MathUtils.clamp(yawDiff, -2.4 * dt, 2.4 * dt);
      rs.mesh.rotation.x = THREE.MathUtils.damp(rs.mesh.rotation.x, -Math.atan2(dy, Math.max(0.001, Math.hypot(dx, dz))), 5.0, dt);
      rs.model.rotation.z = THREE.MathUtils.damp(rs.model.rotation.z, THREE.MathUtils.clamp(((nextX - rs.prevX) / Math.max(0.001, dt)) * 0.045, -0.45, 0.45), 7, dt);
      rs.prevX = nextX;

      if (rs.enemyKind === 'enemy2') {
        const wantDoorOpen = rs.deployBurstLeft > 0 || (rs.mesh.position.z >= -85 && rs.deployTimer < 0.45);
        rs.doorOpenAmt = THREE.MathUtils.damp(rs.doorOpenAmt, wantDoorOpen ? 1 : 0, 10, dt);
        rs.e2DoorL.rotation.y = -rs.doorOpenAmt * 1.48;
        rs.e2DoorR.rotation.y = rs.doorOpenAmt * 1.48;

        if (rs.mesh.position.z >= -85) {
          if (rs.deployBurstLeft > 0) {
            if ((rs.deployBurstTimer -= dt) <= 0) {
              rs.model.updateWorldMatrix(true, false);
              _e2LaunchPos.copy(_e2LaunchOffset).applyMatrix4(rs.model.matrixWorld);
              const burstIdx = ENEMY2_MINIONS_PER_CYCLE - rs.deployBurstLeft;
              if (spawnMinion(_e2LaunchPos.x, _e2LaunchPos.y, _e2LaunchPos.z, burstIdx)) sfx.minionLaunch();
              rs.deployBurstLeft--;
              rs.deployBurstTimer = 0.16;
            }
          } else if ((rs.deployTimer -= dt) <= 0) {
            rs.deployBurstLeft = ENEMY2_MINIONS_PER_CYCLE;
            rs.deployBurstTimer = 0.06;
            rs.deployTimer = ENEMY2_DEPLOY_COOLDOWN + Math.random() * 0.8;
          }
        }
      } else if (rs.mesh.position.z >= -85 && (rs.fireTimer -= dt) <= 0) {
        if (rs.enemyKind === 'enemy1') spawnEnemy1ParallelLasers(rs);
        else spawnEnemyLaser(rs.mesh);
        rs.fireTimer = Math.max(0.95, 2.2 - state.wave * 0.12) + Math.random() * 0.9;
      }
    }
    if (rs.flashTimer > 0 && (rs.flashTimer -= dt) <= 0) rs.armorMat.emissive.setHex(rs.baseEmissive);
    const broadBase = rs.enemyKind === 'enemy2' ? ENEMY2_BROAD_RADIUS : (rs.enemyKind === 'enemy1' ? ENEMY1_BROAD_RADIUS : ENEMY_BROAD_RADIUS);
    const redBroad = dualActive ? broadBase + 0.35 : broadBase;
    const redPad = (dualActive ? 0.38 : 0.14) / (rs.scale || 1);
    const boxes = rs.enemyKind === 'rammer' ? RAMMER_HITBOXES : (rs.enemyKind === 'enemy2' ? ENEMY2_HITBOXES : (rs.enemyKind === 'enemy1' ? ENEMY1_HITBOXES : REG_HITBOXES));
    while (rs.active && hitByPlayerLaserBoxes(rs.mesh.position, rs.model, redBroad, boxes, redPad, _vA)) {
      if (damageRedShip(rs, _vA, laserDmg, getCritChanceFor(rs), critMult, activeMult, true)) break;
    }
  }
}

const _mnSteerDes = new THREE.Vector3();
const _mnCurDir = new THREE.Vector3();
function updateMinions(dt, laserDmg, critMult, activeMult) {
  const state = _rt.getState();
  const minionPad = (hasDualLaser() || hasOverdrive()) ? 1.15 : 0.65;
  const nowSec = performance.now() * 0.001;
  for (let i = 0; i < MINION_POOL_SIZE; i++) {
    const mn = minions[i];
    if (!mn.active) continue;
    const mp = mn.mesh.position;

    // Independent blinking beacon using shared materials (0 allocations)
    const on = Math.sin(nowSec * 18 + mn.blinkPhase) > 0;
    const targetMat = on ? minionAssets.beaconOnMat : minionAssets.beaconOffMat;
    if (mn.beaconMesh.material !== targetMat) mn.beaconMesh.material = targetMat;

    if (mn.spawnGrace > 0) {
      mn.spawnGrace -= dt;
    } else {
      const dx = state.shipX - mp.x, dy = state.shipY - mp.y, dz = -mp.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 0.01) {
        _mnSteerDes.set(dx / dist, dy / dist, dz / dist);
        _mnCurDir.set(mn.vx, mn.vy, mn.vz).normalize();
        const turnRate = mp.z > -8 ? 0.55 : 3.5;
        const alpha = 1 - Math.exp(-turnRate * dt);
        _mnCurDir.lerp(_mnSteerDes, alpha).normalize();
        mn.vx = _mnCurDir.x * mn.speed;
        mn.vy = _mnCurDir.y * mn.speed;
        mn.vz = _mnCurDir.z * mn.speed;
      }
    }

    mp.x += mn.vx * dt;
    mp.y += mn.vy * dt;
    mp.z += mn.vz * dt;
    _vB.set(mp.x + mn.vx, mp.y + mn.vy, mp.z + mn.vz);
    mn.mesh.lookAt(_vB);

    if (hitByPlayerLaser(mp.x, mp.y, mp.z, mn.radius + minionPad, _vA)) {
      damageMinion(mn, _vA, laserDmg, getCritChanceFor(mn), critMult, activeMult, true);
      continue;
    }
    if (hitsPlayer(mp, 1.45, mn.radius + 0.95)) {
      deactivate(mn);
      spawnExplosion(mp, 14);
      sfx.minionHit();
      _rt.applyPlayerDamage(mn.damage, mp);
      continue;
    }
    if (mp.z > 14 || Math.abs(mp.x) > 70 || Math.abs(mp.y) > 50) {
      deactivate(mn);
    }
  }
}

function updateScatterShots(dt, baseCritChance, critMult, activeMult) {
  const state = _rt.getState();
  const items = scatterShots.items;
  for (let i = 0; i < SCATTER_POOL_SIZE; i++) {
    const sb = items[i];
    if (!sb.active) continue;
    sb.px = sb.pos.x; sb.py = sb.pos.y; sb.pz = sb.pos.z;
    sb.pos.x += sb.vx * dt; sb.pos.y += sb.vy * dt; sb.pos.z += sb.vz * dt;
    if ((sb.life -= dt) <= 0 || sb.pos.z < -220 || sb.pos.z > 18 || Math.abs(sb.pos.x) > 120 || Math.abs(sb.pos.y) > 90) { sb.active = false; continue; }
    let consumed = false;
    for (let mIdx = 0; mIdx < METEOR_POOL_SIZE; mIdx++) {
      const m = meteors[mIdx];
      if (m.active && m !== sb.ignoreRef && segmentHitsSphere(sb.px, sb.py, sb.pz, sb.pos.x, sb.pos.y, sb.pos.z, m.mesh.position.x, m.mesh.position.y, m.mesh.position.z, m.radius + 1.85, _vA)) {
        sb.active = false; damageMeteor(m, _vA, sb.damage, baseCritChance, critMult, activeMult, false); consumed = true; break;
      }
    }
    if (consumed) continue;
    if (!state.isStormWave) {
      for (let mnIdx = 0; mnIdx < MINION_POOL_SIZE; mnIdx++) {
        const mn = minions[mnIdx];
        if (mn.active && mn !== sb.ignoreRef && segmentHitsSphere(sb.px, sb.py, sb.pz, sb.pos.x, sb.pos.y, sb.pos.z, mn.mesh.position.x, mn.mesh.position.y, mn.mesh.position.z, mn.radius + 1.25, _vA)) {
          sb.active = false; damageMinion(mn, _vA, sb.damage, getCritChanceFor(mn), critMult, activeMult, false); consumed = true; break;
        }
      }
      if (consumed) continue;
      for (let rIdx = 0; rIdx < RED_SHIP_POOL; rIdx++) {
        const rs = redShips[rIdx];
        if (!rs.active || rs === sb.ignoreRef) continue;
        const broad = rs.enemyKind === 'enemy2' ? ENEMY2_BROAD_RADIUS : (rs.enemyKind === 'enemy1' ? ENEMY1_BROAD_RADIUS : ENEMY_BROAD_RADIUS);
        const boxes = rs.enemyKind === 'rammer' ? RAMMER_HITBOXES : (rs.enemyKind === 'enemy2' ? ENEMY2_HITBOXES : (rs.enemyKind === 'enemy1' ? ENEMY1_HITBOXES : REG_HITBOXES));
        if (segmentHitsBoxes(sb.px, sb.py, sb.pz, sb.pos.x, sb.pos.y, sb.pos.z, rs.mesh.position, rs.model, broad + 0.55, boxes, 0.45 / (rs.scale || 1), _vA)) {
          sb.active = false; damageRedShip(rs, _vA, sb.damage, getCritChanceFor(rs), critMult, activeMult, false); consumed = true; break;
        }
      }
      if (consumed) continue;
    }
    if (state.isBossWave && boss.active && boss !== sb.ignoreRef) {
      if (boss.bossType === 2 || boss.bossType === 3 || boss.bossType === 4) {
        const broadR = boss.bossType === 4 ? BOSS4_BROAD_RADIUS : (boss.bossType === 3 ? BOSS3_BROAD_RADIUS : BOSS2_BROAD_RADIUS);
        const boxes = boss.bossType === 4 ? BOSS4_HITBOXES : (boss.bossType === 3 ? BOSS3_HITBOXES : BOSS2_HITBOXES);
        const bScale = boss.bossType === 4 ? BOSS4_SCALE : (boss.bossType === 3 ? BOSS3_SCALE : BOSS2_SCALE);
        if (segmentHitsBoxes(sb.px, sb.py, sb.pz, sb.pos.x, sb.pos.y, sb.pos.z, boss.mesh.position, boss.mesh, broadR + 0.6, boxes, 0.45 / bScale, _vA)) {
          sb.active = false; applyBossLaserHit(_vA, getCritChanceFor(boss), critMult, sb.damage, activeMult, false);
        }
      } else {
        const bp = boss.mesh.position;
        const tB1 = slabBoxHitLocal(sb.px - bp.x, sb.py - bp.y, sb.pz - bp.z, sb.pos.x - sb.px, sb.pos.y - sb.py, sb.pos.z - sb.pz, BOSS1_SCATTER_BOX, 0.55, false);
        if (tB1 >= 0 && tB1 <= 1) {
          _vA.set(sb.px + (sb.pos.x - sb.px) * tB1, sb.py + (sb.pos.y - sb.py) * tB1, sb.pz + (sb.pos.z - sb.pz) * tB1);
          sb.active = false; applyBossLaserHit(_vA, getCritChanceFor(boss), critMult, sb.damage, activeMult, false);
        }
      }
    }
  }
}

export function updateEnemiesAndWaves(dt) {
  const state = _rt.getState();
  const activeMult = getScoreMultiplier(state.wave), laserDmg = debugHax.oneHitKill ? 999 : getPlayerLaserDamage();
  const baseCritChance = getBaseCritChance(), critMult = getCritMultiplier();
  const inWaveBreak = state.waveBreakTimer > 0;
  if (inWaveBreak && (state.waveBreakTimer -= dt) <= 0) {
    if (!state.isBossWave && !state.isStormWave && state.wave % 10 === 4) startStormWave();
    else if (!state.isBossWave && !state.isStormWave && state.wave % 10 === 9) startBossWave(BOSS_ROTATION[Math.floor(state.wave / 10) % BOSS_ROTATION.length]);
    else setupWave(state.wave + 1);
  }

  if (state.isBossWave) {
    if (!inWaveBreak && boss.active) {
      boss.phase += dt;
      if (boss.flashTimer > 0 && (boss.flashTimer -= dt) <= 0) {
        for (let f = 0; f < boss.flashMaterials.length; f++) boss.flashMaterials[f].mat.emissive.setHex(boss.flashMaterials[f].baseEmissive);
      }
      if (boss.bossType === 4) updateBoss4(dt, laserDmg, critMult, activeMult);
      else if (boss.bossType === 3) updateBoss3(dt, laserDmg, critMult, activeMult);
      else if (boss.bossType === 2) updateBoss2(dt, laserDmg, critMult, activeMult);
      else updateBoss1(dt, laserDmg, critMult, activeMult);
    }
    updateRedShips(dt, laserDmg, critMult, activeMult);
    updateMinions(dt, laserDmg, critMult, activeMult);
  } else if (state.isStormWave) {
    if (!inWaveBreak) {
      if ((state.meteorTimer -= dt) <= 0) {
        spawnMeteor(true);
        state.meteorTimer = Math.max(0.1, 0.19 - Math.max(0, Math.floor(state.wave / 10)) * 0.015) * (0.7 + Math.random() * 0.6);
      }
      state.stormTimer -= dt; _rt.syncStormHUD();
      if (state.stormTimer <= 0) {
        state.stormTimer = 0; stormHudEl.classList.remove('visible');
        for (let i = 0; i < METEOR_POOL_SIZE; i++) {
          const m = meteors[i];
          if (!m.active) continue;
          if (m.mesh.position.z > -120) spawnExplosion(m.mesh.position, 6);
          deactivate(m);
        }
        sfx.stormEnd(); sfx.waveClear(); state.waveBreakTimer = 1.45;
      }
    }
    updateMeteors(dt, activeMult);
  } else {
    if ((state.meteorTimer -= dt) <= 0) { spawnMeteor(false); state.meteorTimer = Math.max(0.45, 1.15 - state.wave * 0.06) * (0.75 + Math.random() * 0.5); }
    if (!inWaveBreak) {
      if (state.waveSpawned < state.waveTotalEnemies) {
        let activeRed = 0;
        for (let i = 0; i < RED_SHIP_POOL; i++) if (redShips[i].active) activeRed++;
        if ((state.waveSpawnTimer -= dt) <= 0 && activeRed < MAX_ACTIVE_ENEMIES && spawnRedShip()) {
          state.waveSpawned++; state.waveSpawnTimer = Math.max(0.6, 1.45 - state.wave * 0.08);
        }
      } else if (state.waveClearedCount >= state.waveTotalEnemies) { sfx.waveClear(); state.waveBreakTimer = 1.15; }
    }
    updateMeteors(dt, activeMult);
    updateRedShips(dt, laserDmg, critMult, activeMult);
    updateMinions(dt, laserDmg, critMult, activeMult);
  }

  updateScatterShots(dt, baseCritChance, critMult, activeMult);
  stepInstancedParticles(sparks, dt, 1);
  stepInstancedParticles(critSparks, dt, 1.35);
  updateBossExplosion(dt);
  syncInstancedPool(playerLasers); syncInstancedPool(scatterShots); syncInstancedPool(enemyLasers);
  syncInstancedPool(sparks); syncInstancedPool(critSparks);
}

// -----------------------------------------------------------------------------
// Enemies Initialization (Scene Mount & HUD Refs)
// -----------------------------------------------------------------------------
let _enemiesInitialized = false;

export function initEnemiesModule(hooks) {
  if (hooks && typeof hooks === 'object') Object.assign(_rt, hooks);
  if (_enemiesInitialized) return;
  _enemiesInitialized = true;

  bossHudEl = $('boss-hud');
  stormHudEl = $('storm-hud');

  const scene = _rt.scene;
  if (scene) {
    scene.add(playerLasers.mesh, scatterShots.mesh, enemyLasers.mesh);
    for (let i = 0; i < meteors.length; i++) scene.add(meteors[i].mesh);
    for (let i = 0; i < redShips.length; i++) scene.add(redShips[i].mesh);
    for (let i = 0; i < minions.length; i++) scene.add(minions[i].mesh);
    scene.add(bossBuilt.group, boss2Built.group, boss3Built.group, boss4Built.group, boss1BeamGroup);
    scene.add(sparks.mesh, critSparks.mesh, bossFlashMesh, bossRingMesh, bossDebris.mesh, smokePuffs.mesh);
  }
}

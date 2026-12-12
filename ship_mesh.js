// VOIDSHOT — Player Ship 3D Meshes, Gun Barrel Models, Thrusters, 3-Slot Skins & Procedural Hull Wear

import * as THREE from 'three';
import {
  DUAL_LASER_HALF_OFFSET, OVERDRIVE_OUTER_OFFSET,
  SKIN_DEFAULT_IDS, SKIN_BY_ID, DEFAULT_SHIP_MODEL_ID, SHIP_MODEL_BY_ID,
  SHIP_GRAY_WHITE_HEX, SHIP_BLACK_HEX, SHIP_BLUE_HEX,
  SHIP_GRAY_WHITE_CSS, SHIP_BLACK_CSS, SHIP_BLUE_CSS
} from './config.js';
import { playerSkins } from './storage.js';

// -----------------------------------------------------------------------------
// Shared Geometry & Material Helpers
// -----------------------------------------------------------------------------
export const stdMat = (color, metalness, roughness, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive, emissiveIntensity, flatShading: true });

export const lambertMat = (color, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity, flatShading: true });

export const boxGeo = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const rotX = (geo, angle = Math.PI / 2) => (geo.rotateX(angle), geo);
export const cylZ = (rt, rb, h, seg = 8) => rotX(new THREE.CylinderGeometry(rt, rb, h, seg));
export const torusFlat = (r, t, rs, ts, sy = 0.55) => {
  const g = rotX(new THREE.TorusGeometry(r, t, rs, ts));
  g.scale(1.08, sy, 1);
  return g;
};

const _bakeMat = new THREE.Matrix4();
const _bakePos = new THREE.Vector3();
const _bakeEuler = new THREE.Euler();
const _bakeQuat = new THREE.Quaternion();
const _bakeScale = new THREE.Vector3(1, 1, 1);

export function mergeGeos(list) {
  const nonIndexed = [];
  let totalVerts = 0, hasUv = false;
  for (const orig of list) {
    let g = orig;
    if (g.index) { const ni = g.toNonIndexed(); g.dispose(); g = ni; }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (g.attributes.uv) hasUv = true;
    totalVerts += g.attributes.position.count;
    nonIndexed.push(g);
  }
  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = hasUv ? new Float32Array(totalVerts * 2) : null;
  let vOff = 0;
  for (const g of nonIndexed) {
    const count = g.attributes.position.count;
    posArr.set(g.attributes.position.array, vOff * 3);
    normArr.set(g.attributes.normal.array, vOff * 3);
    if (uvArr && g.attributes.uv) uvArr.set(g.attributes.uv.array, vOff * 2);
    vOff += count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  if (uvArr) merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  merged.computeBoundingSphere();
  return merged;
}

export const bakePart = (buckets, key, geo, pos = [0, 0, 0], rot = [0, 0, 0]) => {
  const g = geo.clone();
  _bakePos.set(pos[0], pos[1], pos[2]);
  _bakeEuler.set(rot[0], rot[1], rot[2]);
  _bakeQuat.setFromEuler(_bakeEuler);
  _bakeMat.compose(_bakePos, _bakeQuat, _bakeScale);
  g.applyMatrix4(_bakeMat);
  (buckets[key] || (buckets[key] = [])).push(g);
};

export const addPart = (parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
};

export const withTrackedGeos = (fn) => {
  const temp = [];
  try { return fn((g) => (temp.push(g), g)); }
  finally { for (const g of temp) g.dispose(); }
};

export const mergeBuckets = (parent, buckets, pairs) => {
  for (const [k, mat] of pairs) addPart(parent, mergeGeos(buckets[k]), mat);
};

export const extrudeWing = (pts, depth, bevel) => {
  const shape = new THREE.Shape();
  pts.forEach(([x, y], idx) => (idx === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  return rotX(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 }));
};

export const bakeMirroredWings = (buckets, key, pts, depth, bevel, pos) => {
  const g1 = extrudeWing(pts, depth, bevel);
  const g2 = extrudeWing(pts.slice().reverse().map(([x, y]) => [-x, y]), depth, bevel);
  bakePart(buckets, key, g1, pos);
  bakePart(buckets, key, g2, pos);
  g1.dispose(); g2.dispose();
};

export const bakeBoxes = (buckets, track, specs) => {
  for (const [key, w, h, d, pos, rot] of specs) bakePart(buckets, key, track(boxGeo(w, h, d)), pos, rot);
};

// -----------------------------------------------------------------------------
// Player Ship Mesh, 4-Tier Hull Damage Textures & Thrusters
// -----------------------------------------------------------------------------
let activeShipAccentHex = SHIP_BLUE_HEX;
let maxAniso = 1;

function buildHullTierTexture(tier, primaryCss = SHIP_GRAY_WHITE_CSS, secondaryCss = SHIP_BLACK_CSS, accentCss = SHIP_BLUE_CSS) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = primaryCss;
  ctx.fillRect(0, 0, 256, 256);

  let seed = 1337 + tier * 97;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  if (tier >= 1) {
    ctx.strokeStyle = secondaryCss;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 10 + tier * 6; i++) {
      const x = rand() * 230, y = rand() * 230, len = 14 + rand() * 32;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rand() - 0.5) * 14); ctx.stroke();
    }
    ctx.fillStyle = secondaryCss;
    for (let i = 0; i < 4 + tier * 3; i++) {
      ctx.beginPath(); ctx.arc(rand() * 256, rand() * 256, 5 + rand() * 9, 0, Math.PI * 2); ctx.fill();
    }
  }

  if (tier >= 2) {
    ctx.fillStyle = secondaryCss;
    for (let i = 0; i < 4 + tier * 4; i++) {
      ctx.beginPath(); ctx.arc(rand() * 256, rand() * 256, 8 + rand() * 14, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 5 + tier * 4; i++) {
      let x = rand() * 230 + 12, y = rand() * 230 + 12;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) { x += (rand() - 0.5) * 34; y += (rand() - 0.5) * 34; ctx.lineTo(x, y); }
      if (tier === 3) {
        ctx.strokeStyle = accentCss; ctx.lineWidth = 4.2; ctx.stroke();
      }
      ctx.strokeStyle = secondaryCss; ctx.lineWidth = tier === 3 ? 1.8 : 2.4; ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.45, 0.45);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

let playerHullTextures = [];
const playerHullMat = new THREE.MeshStandardMaterial({
  color: 0xffffff, map: null, metalness: 0.34, roughness: 0.38, emissive: 0x000000, emissiveIntensity: 0, flatShading: true
});
let currentHullTier = 0;

export function initHullDamageTextures(renderer) {
  maxAniso = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
  playerHullTextures = [0, 1, 2, 3].map((t) => buildHullTierTexture(t));
  playerHullMat.map = playerHullTextures[0];
  playerHullMat.needsUpdate = true;
}

export function updatePlayerHullTexture(hp, maxHp) {
  if (!playerHullTextures.length) return;
  const pct = (hp / Math.max(0.001, maxHp)) * 100;
  const tier = pct > 75 ? 0 : pct > 50 ? 1 : pct > 25 ? 2 : 3;
  if (tier === currentHullTier) return;
  currentHullTier = tier;
  playerHullMat.map = playerHullTextures[tier];
  playerHullMat.emissive.setHex(tier === 3 ? activeShipAccentHex : 0x000000);
  playerHullMat.emissiveIntensity = tier === 3 ? 0.14 : 0;
  playerHullMat.needsUpdate = true;
}

export const shipRoot = new THREE.Group();
shipRoot.rotation.order = 'YXZ';

let activeThrusterFlames = [];
const shipSkinMaterials = {
  dark: stdMat(SHIP_BLACK_HEX, 0.56, 0.32, 0x000000, 0),
  trim: stdMat(SHIP_GRAY_WHITE_HEX, 0.42, 0.34, 0x000000, 0),
  canopy: new THREE.MeshStandardMaterial({ color: SHIP_BLACK_HEX, metalness: 0.72, roughness: 0.12, emissive: 0x000000, emissiveIntensity: 0, envMapIntensity: 1.45 }),
  glow: new THREE.MeshBasicMaterial({ color: SHIP_BLUE_HEX })
};

function buildFlameGeo(radius, len) {
  const outer = rotX(new THREE.ConeGeometry(radius, len, 8), Math.PI / 2);
  outer.translate(0, 0, len * 0.5);
  const inner = rotX(new THREE.ConeGeometry(radius * 0.56, len * 0.62, 6), Math.PI / 2);
  inner.translate(0, 0, len * 0.31);
  return mergeGeos([outer, inner]);
}

function addThrusterNozzle(buckets, track, ship, flames, tx, ty, tz, scale, glowMat, flameGeo) {
  const s = scale;
  bakePart(buckets, 'dark', track(cylZ(0.24 * s, 0.27 * s, 0.14 * s, 8)), [tx, ty, tz]);
  bakePart(buckets, 'trim', track(cylZ(0.25 * s, 0.19 * s, 0.30 * s, 8)), [tx, ty, tz + 0.18 * s]);
  bakePart(buckets, 'dark', track(cylZ(0.195 * s, 0.225 * s, 0.09 * s, 8)), [tx, ty, tz + 0.35 * s]);
  bakePart(buckets, 'glow', track(new THREE.TorusGeometry(0.165 * s, 0.024 * s, 6, 8)), [tx, ty, tz + 0.38 * s]);
  bakePart(buckets, 'glow', track(cylZ(0.14 * s, 0.16 * s, 0.08 * s, 8)), [tx, ty, tz + 0.34 * s]);
  const petalGeo = track(boxGeo(0.048 * s, 0.095 * s, 0.26 * s));
  for (let p = 0; p < 4; p++) {
    const ang = (p * Math.PI) / 2 + Math.PI / 4;
    bakePart(buckets, 'dark', petalGeo, [tx + Math.cos(ang) * 0.215 * s, ty + Math.sin(ang) * 0.215 * s, tz + 0.25 * s], [0, 0, ang + Math.PI / 2]);
  }
  flames.push(addPart(ship, flameGeo, glowMat, [tx, ty, tz + 0.38 * s]));
}

// Sculpted Starter Fighter (Merged by material into 5 static draw calls + 3 thruster flames)
function buildStarterShip(hullMat, skinMats) {
  const ship = new THREE.Group();
  const { dark: darkHullMat, trim: trimMat, canopy: canopyMat, glow: glowMat } = skinMats;
  const buckets = { hull: [], dark: [], trim: [], canopy: [], glow: [] };
  const flames = [];

  withTrackedGeos((track) => {
    bakePart(buckets, 'hull', track(extrudeWing([
      [-0.12, -2.08], [0.12, -2.08], [0.46, -0.85], [0.64, 0.25], [0.56, 1.38],
      [0.28, 1.56], [-0.28, 1.56], [-0.56, 1.38], [-0.64, 0.25], [-0.46, -0.85]
    ], 0.26, 0.055)), [0, 0.13, 0]);
    const noseGeo = track(rotX(new THREE.ConeGeometry(0.16, 0.48, 6), -Math.PI / 2));
    noseGeo.scale(1.1, 0.62, 1.0);
    bakePart(buckets, 'hull', noseGeo, [0, 0.01, -2.04]);
    bakePart(buckets, 'hull', track(extrudeWing([
      [-0.09, -1.78], [0.09, -1.78], [0.34, -0.55], [0.44, 0.55], [0.3, 1.34], [-0.3, 1.34], [-0.44, 0.55], [-0.34, -0.55]
    ], 0.14, 0.04)), [0, 0.26, 0]);
    bakePart(buckets, 'trim', track(extrudeWing([[-0.11, -1.62], [0.11, -1.62], [0.22, -0.68], [-0.22, -0.68]], 0.08, 0.025)), [0, 0.34, 0]);

    const frontCanopyGeo = track(cylZ(0.17, 0.075, 0.86, 6));
    frontCanopyGeo.scale(0.84, 0.48, 1.0);
    bakePart(buckets, 'canopy', frontCanopyGeo, [0, 0.33, -1.14], [0.1, 0, 0]);
    const domeGeo = track(new THREE.SphereGeometry(0.28, 8, 6));
    domeGeo.scale(0.86, 0.55, 1.48);
    bakePart(buckets, 'canopy', domeGeo, [0, 0.36, -0.22]);

    bakeBoxes(buckets, track, [
      ['trim', 0.52, 0.14, 0.22, [0, 0.33, 0.25]],
      ['hull', 0.38, 0.16, 0.94, [0, 0.35, 0.78]],
      ['dark', 0.16, 0.08, 0.30, [0, 0.22, -1.78]],
      ['dark', 0.26, 0.055, 0.28, [0, 0.01, -2.02]],
      ['glow', 0.30, 0.06, 0.09, [0, -0.20, -1.52]],
      ['glow', 0.055, 0.032, 0.46, [0, 0.37, -1.52]],
      ['glow', 0.56, 0.028, 0.06, [0, 0.405, 0.25]],
      ['glow', 0.36, 0.024, 0.055, [0, 0.44, 1.24]]
    ]);
    const ventGeo = track(boxGeo(0.28, 0.065, 0.18));
    for (let v = 0; v < 4; v++) bakePart(buckets, 'dark', ventGeo, [0, 0.435, 0.48 + v * 0.24]);

    const sensorPodGeo = track(new THREE.CylinderGeometry(0.36, 0.3, 0.16, 10));
    sensorPodGeo.scale(1.0, 1.0, 1.25);
    bakePart(buckets, 'hull', sensorPodGeo, [0, -0.18, -1.24]);
    bakePart(buckets, 'dark', track(rotX(new THREE.TorusGeometry(0.27, 0.045, 6, 10, Math.PI), -Math.PI / 2)), [0, -0.21, -1.25]);
    bakePart(buckets, 'glow', track(rotX(new THREE.TorusGeometry(0.29, 0.022, 6, 10, Math.PI), -Math.PI / 2)), [0, -0.22, -1.25]);

    [
      ['dark', [[0.38, -0.82], [0.5, -1.42], [0.58, -0.52], [0.56, 0.42], [0.38, 0.48]], 0.08, 0.02, 0.08],
      ['hull', [[0.52, -0.78], [0.62, -1.62], [0.76, -0.56], [0.78, 0.36], [0.52, 0.46]], 0.14, 0.03, 0.14],
      ['dark', [[0.50, -0.82], [0.64, -1.60], [0.70, -1.35], [0.56, -0.68]], 0.10, 0.02, 0.21],
      ['hull', [[0.58, -0.68], [1.22, -0.14], [1.14, 0.06], [1.74, 0.34], [1.62, 0.5], [2.26, 0.86], [2.14, 1.06], [1.56, 1.0], [1.48, 1.24], [0.92, 1.18], [0.54, 1.02]], 0.09, 0.025, 0.03],
      ['dark', [[0.58, -0.72], [1.24, -0.16], [1.76, 0.32], [2.26, 0.84], [2.14, 0.94], [1.62, 0.44], [1.12, -0.02], [0.56, -0.52]], 0.055, 0.015, 0.092],
      ['dark', [[0.78, -0.02], [1.86, 0.78], [0.84, 0.82]], 0.045, 0.015, 0.095],
      ['hull', [[0.62, -0.45], [1.18, 0.12], [1.04, 0.24], [0.6, -0.08]], 0.05, 0.018, 0.125],
      ['dark', [[0.62, -0.47], [1.18, 0.11], [1.12, 0.17], [0.59, -0.35]], 0.04, 0.012, 0.155],
      ['trim', [[0.96, 1.0], [1.44, 1.02], [1.42, 1.2], [0.94, 1.16]], 0.04, 0.012, 0.075],
      ['dark', [[0.58, 0.96], [0.98, 1.02], [0.96, 1.18], [0.56, 1.08]], 0.05, 0.014, 0.085]
    ].forEach(([k, pts, d, b, y]) => bakeMirroredWings(buckets, k, pts, d, b, [0, y, 0]));

    const tailShape = new THREE.Shape();
    [[0.38, 0], [-0.34, 0], [-0.44, 0.52], [-0.1, 0.52]].forEach(([x, y], idx) => (idx === 0 ? tailShape.moveTo(x, y) : tailShape.lineTo(x, y)));
    tailShape.closePath();
    const tailFinGeo = track(new THREE.ExtrudeGeometry(tailShape, { depth: 0.065, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 }));
    tailFinGeo.rotateY(Math.PI / 2);
    tailFinGeo.translate(-0.0325, 0, 0);

    const noseStrakeDarkGeo = track(boxGeo(0.085, 0.075, 0.98));
    const canopyRailDarkGeo = track(boxGeo(0.075, 0.09, 0.92));
    const cheekIntakeDarkGeo = track(boxGeo(0.14, 0.15, 0.36));
    const wingtipDarkCapGeo = track(boxGeo(0.18, 0.085, 0.34));
    const wingRibDarkGeo = track(boxGeo(0.08, 0.048, 0.42));
    const finStrakeDarkGeo = track(boxGeo(0.082, 0.12, 0.54));
    const thrusterMountDarkGeo = track(boxGeo(0.16, 0.12, 0.38));

    const wingtipGlowGeo = track(boxGeo(0.16, 0.058, 0.42));
    const wingSweepGlowGeo = track(boxGeo(0.055, 0.026, 0.88));
    const wingTrailingGlowGeo = track(boxGeo(0.56, 0.032, 0.048));
    const wingMidStepGlowGeo = track(boxGeo(0.045, 0.034, 0.48));
    const noseSeamGlowGeo = track(boxGeo(0.038, 0.032, 0.78));
    const hullSideEdgeGlowGeo = track(boxGeo(0.038, 0.042, 1.18));
    const cheekIntakeGlowGeo = track(boxGeo(0.08, 0.048, 0.26));
    const spineGlowGeo = track(boxGeo(0.042, 0.028, 0.82));
    const finCrestGlowGeo = track(boxGeo(0.036, 0.036, 0.36));
    const canardTipGlowGeo = track(boxGeo(0.048, 0.03, 0.32));
    const thrusterStripeGeo = track(boxGeo(0.034, 0.034, 0.32));

    const sideCollarGeo = track(cylZ(0.24, 0.27, 0.14, 8));
    const sideBellGeo = track(cylZ(0.25, 0.19, 0.30, 8));
    const sideLipGeo = track(cylZ(0.195, 0.225, 0.09, 8));
    const sideBurnerRingGeo = track(new THREE.TorusGeometry(0.165, 0.024, 6, 8));
    const sideCoreGeo = track(cylZ(0.14, 0.16, 0.08, 8));
    const petalGeo = track(boxGeo(0.048, 0.095, 0.26));
    const sideFlameGeo = buildFlameGeo(0.155, 1.02);

    [-1, 1].forEach((s) => {
      bakePart(buckets, 'dark', noseStrakeDarkGeo, [s * 0.26, 0.295, -1.06], [0, s * 0.14, 0]);
      bakePart(buckets, 'dark', canopyRailDarkGeo, [s * 0.25, 0.34, -0.24], [0, -s * 0.06, 0]);
      bakePart(buckets, 'dark', cheekIntakeDarkGeo, [s * 0.64, 0.12, -1.16], [0, -s * 0.12, 0]);
      bakePart(buckets, 'dark', wingRibDarkGeo, [s * 1.48, 0.095, 0.88], [0, s * 0.32, 0]);
      bakePart(buckets, 'dark', wingtipDarkCapGeo, [s * 2.22, 0.035, 0.94], [0, s * 0.52, 0]);
      bakePart(buckets, 'dark', finStrakeDarkGeo, [s * 0.50, 0.22, 0.98], [0, 0, -s * 0.24]);
      bakePart(buckets, 'dark', thrusterMountDarkGeo, [s * 0.40, 0.16, 1.30]);

      bakePart(buckets, 'glow', wingtipGlowGeo, [s * 2.16, 0.0, 0.93], [0, s * 0.52, 0]);
      bakePart(buckets, 'glow', wingSweepGlowGeo, [s * 1.18, 0.092, 0.34], [0, s * 0.88, 0]);
      bakePart(buckets, 'glow', wingTrailingGlowGeo, [s * 1.20, 0.065, 1.19], [0, -s * 0.08, 0]);
      bakePart(buckets, 'glow', wingMidStepGlowGeo, [s * 1.66, 0.075, 0.64], [0, s * 0.96, 0]);
      bakePart(buckets, 'glow', cheekIntakeGlowGeo, [s * 0.64, 0.09, -1.24], [0, -s * 0.12, 0]);
      bakePart(buckets, 'glow', noseSeamGlowGeo, [s * 0.21, 0.335, -1.04], [0, s * 0.14, 0]);
      bakePart(buckets, 'glow', hullSideEdgeGlowGeo, [s * 0.56, 0.22, 0.58], [0, -s * 0.05, 0]);
      bakePart(buckets, 'glow', canardTipGlowGeo, [s * 0.94, 0.135, -0.10], [0, s * 0.72, 0]);
      bakePart(buckets, 'glow', spineGlowGeo, [s * 0.14, 0.445, 0.78]);
      bakePart(buckets, 'hull', tailFinGeo, [s * 0.48, 0.2, 0.98], [0, 0, -s * 0.24]);
      bakePart(buckets, 'glow', finCrestGlowGeo, [s * 0.60, 0.71, 1.16], [0, 0, -s * 0.24]);

      const tx = s * 0.38, ty = 0.0;
      bakePart(buckets, 'dark', sideCollarGeo, [tx, ty, 1.44]);
      bakePart(buckets, 'trim', sideBellGeo, [tx, ty, 1.62]);
      bakePart(buckets, 'dark', sideLipGeo, [tx, ty, 1.79]);
      bakePart(buckets, 'glow', sideBurnerRingGeo, [tx, ty, 1.82]);
      bakePart(buckets, 'glow', sideCoreGeo, [tx, ty, 1.78]);
      bakePart(buckets, 'glow', thrusterStripeGeo, [tx + s * 0.255, ty + 0.06, 1.56]);
      for (let p = 0; p < 4; p++) {
        const ang = (p * Math.PI) / 2 + Math.PI / 4;
        bakePart(buckets, 'dark', petalGeo, [tx + Math.cos(ang) * 0.215, ty + Math.sin(ang) * 0.215, 1.69], [0, 0, ang + Math.PI / 2]);
      }
      flames.push(addPart(ship, sideFlameGeo, glowMat, [tx, ty, 1.82]));
    });

    bakePart(buckets, 'dark', track(cylZ(0.28, 0.32, 0.18, 8)), [0, 0.03, 1.48]);
    bakePart(buckets, 'trim', track(cylZ(0.27, 0.22, 0.28, 8)), [0, 0.03, 1.65]);
    bakePart(buckets, 'dark', track(cylZ(0.22, 0.25, 0.10, 8)), [0, 0.03, 1.82]);
    bakePart(buckets, 'glow', track(new THREE.TorusGeometry(0.185, 0.026, 6, 8)), [0, 0.03, 1.86]);
    bakePart(buckets, 'glow', track(cylZ(0.15, 0.175, 0.08, 8)), [0, 0.03, 1.81]);
    bakePart(buckets, 'glow', thrusterStripeGeo, [0, 0.30, 1.60]);
    for (let p = 0; p < 4; p++) {
      const ang = (p * Math.PI) / 2;
      bakePart(buckets, 'dark', petalGeo, [Math.cos(ang) * 0.245, 0.03 + Math.sin(ang) * 0.245, 1.72], [0, 0, ang + Math.PI / 2]);
    }
    flames.push(addPart(ship, buildFlameGeo(0.17, 1.08), glowMat, [0, 0.03, 1.85]));
  });

  mergeBuckets(ship, buckets, [['hull', hullMat], ['dark', darkHullMat], ['trim', trimMat], ['canopy', canopyMat], ['glow', glowMat]]);
  return { group: ship, flames };
}

// Player-Scaled Boss #1 Ship Skin (Compact Ringed Cruiser facing -Z, extra hull ribs, canopy bridge & twin cannon bays)
function buildBoss1PlayerShip(hullMat, skinMats) {
  const ship = new THREE.Group();
  const { dark: darkMat, trim: trimMat, canopy: canopyMat, glow: glowMat } = skinMats;
  const buckets = { hull: [], dark: [], trim: [], canopy: [], glow: [] };
  const flames = [];

  withTrackedGeos((track) => {
    // Stepped armored core fuselage facing -Z
    bakePart(buckets, 'dark', track(extrudeWing([
      [-0.24, -2.18], [0.24, -2.18], [0.46, -1.35], [0.64, -0.58], [0.64, 0.62], [0.44, 1.44],
      [0.30, 1.98], [-0.30, 1.98], [-0.44, 1.44], [-0.64, 0.62], [-0.64, -0.58], [-0.46, -1.35]
    ], 0.22, 0.055)), [0, 0.06, 0]);
    bakePart(buckets, 'hull', track(extrudeWing([
      [-0.20, -2.12], [0.20, -2.12], [0.40, -1.24], [0.57, -0.50], [0.57, 0.54], [0.38, 1.32],
      [0.25, 1.88], [-0.25, 1.88], [-0.38, 1.32], [-0.57, 0.54], [-0.57, -0.50], [-0.40, -1.24]
    ], 0.18, 0.045)), [0, 0.14, 0]);

    const coreBulge = track(cylZ(0.42, 0.36, 2.25, 8));
    coreBulge.scale(1.36, 0.64, 1.0);
    bakePart(buckets, 'dark', coreBulge, [0, 0.08, -0.05]);

    bakePart(buckets, 'hull', track(extrudeWing([
      [-0.17, -1.52], [0.17, -1.52], [0.38, -0.62], [0.38, 0.66], [0.24, 1.50], [-0.24, 1.50], [-0.38, 0.66], [-0.38, -0.62]
    ], 0.12, 0.032)), [0, 0.24, 0]);

    // Dorsal command bridge, canopy slit & spine trim
    const bridgeDome = track(cylZ(0.16, 0.24, 0.72, 6));
    bridgeDome.scale(1.18, 0.52, 1.0);
    bakePart(buckets, 'canopy', bridgeDome, [0, 0.34, -0.44], [0.12, 0, 0]);
    bakeBoxes(buckets, track, [
      ['dark', 0.48, 0.19, 1.26, [0, 0.31, -0.02]],
      ['hull', 0.35, 0.12, 0.84, [0, 0.41, 0.12]],
      ['trim', 0.22, 0.06, 0.66, [0, 0.47, 0.14]],
      ['glow', 0.36, 0.055, 0.18, [0, 0.37, -0.50]],
      ['dark', 0.26, 0.11, 0.96, [0, 0.15, -1.82]],
      ['trim', 0.14, 0.07, 0.82, [0, 0.22, -1.78]],
      ['glow', 0.28, 0.07, 0.13, [0, 0.07, -2.20]],
      ['dark', 3.48, 0.15, 0.58, [0, 0.01, 0]],
      ['trim', 3.16, 0.06, 0.22, [0, 0.10, 0]]
    ]);

    // Swept forward prow fins & aft stabilizer fins
    bakeMirroredWings(buckets, 'hull', [[0.36, -1.62], [0.88, -1.30], [0.80, -0.96], [0.40, -1.08]], 0.08, 0.022, [0, 0.03, 0]);
    bakeMirroredWings(buckets, 'glow', [[0.42, -1.48], [0.72, -1.26], [0.66, -1.16], [0.42, -1.30]], 0.04, 0.012, [0, 0.07, 0]);
    bakeMirroredWings(buckets, 'hull', [[0.30, 1.48], [0.82, 1.76], [0.74, 2.02], [0.27, 1.92]], 0.075, 0.02, [0, 0.04, 0]);
    bakeMirroredWings(buckets, 'dark', [[0.48, -0.56], [1.46, 0.42], [1.38, 0.82], [0.48, 0.22]], 0.06, 0.016, [0, -0.02, 0]);

    // Flank armor sponsons & diagonal bay pods
    const flankGeo = track(boxGeo(0.72, 0.20, 0.72)), flankTrimGeo = track(boxGeo(0.56, 0.10, 0.22));
    [-1.14, 1.14].forEach((x) => {
      bakePart(buckets, 'hull', flankGeo, [x, 0.05, 0]);
      bakePart(buckets, 'trim', flankTrimGeo, [x, 0.15, 0]);
    });
    const bayPodGeo = track(boxGeo(0.38, 0.16, 0.46)), bayGlowGeo = track(boxGeo(0.28, 0.07, 0.17));
    [[-0.86, -0.82, -0.45], [0.86, -0.82, 0.45], [-0.86, 0.82, 0.45], [0.86, 0.82, -0.45]].forEach(([x, z, ry]) => {
      bakePart(buckets, 'dark', bayPodGeo, [x, -0.01, z], [0, ry, 0]);
      bakePart(buckets, 'glow', bayGlowGeo, [x, 0.04, z], [0, ry, 0]);
    });

    // Gyroscopic outer cruiser ring + armored rim + glowing plasma inner ring + 12 structural ribs
    bakePart(buckets, 'hull', track(torusFlat(1.76, 0.175, 6, 26, 0.44)));
    bakePart(buckets, 'dark', track(torusFlat(1.79, 0.095, 6, 26, 0.54)), [0, 0.065, 0]);
    bakePart(buckets, 'trim', track(torusFlat(1.91, 0.055, 5, 26, 0.48)));
    bakePart(buckets, 'glow', track(torusFlat(1.56, 0.045, 5, 26, 0.46)));
    const lipGeo = track(torusFlat(1.60, 0.026, 5, 24, 0.48));
    bakePart(buckets, 'dark', lipGeo, [0, 0.05, 0]);
    bakePart(buckets, 'dark', lipGeo, [0, -0.05, 0]);

    const ribGeo = track(boxGeo(0.14, 0.18, 0.38));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) <= 0.94) {
        bakePart(buckets, 'dark', ribGeo, [Math.cos(a) * 1.77 * 1.08, 0.025, Math.sin(a) * 1.77], [0, -a + Math.PI / 2, 0]);
      }
    }

    // Twin ring-mounted cannon housings & wing pylon mount bridges
    const podGeo = track(boxGeo(0.28, 0.20, 0.56)), barrelGeo = track(cylZ(0.065, 0.09, 0.58, 8)), muzzleGeo = track(boxGeo(0.10, 0.09, 0.12));
    [-1.24, 1.24].forEach((ox) => {
      bakePart(buckets, 'hull', podGeo, [ox, 0.0, -0.84]);
      bakePart(buckets, 'dark', barrelGeo, [ox, -0.04, -0.96]);
      bakePart(buckets, 'glow', muzzleGeo, [ox, -0.04, -1.24]);
    });

    // 3 Aft Thrusters
    const flameGeo = buildFlameGeo(0.135, 0.92);
    addThrusterNozzle(buckets, track, ship, flames, -0.44, 0.02, 1.54, 0.78, glowMat, flameGeo);
    addThrusterNozzle(buckets, track, ship, flames, 0.44, 0.02, 1.54, 0.78, glowMat, flameGeo);
    addThrusterNozzle(buckets, track, ship, flames, 0.0, 0.04, 1.62, 0.92, glowMat, buildFlameGeo(0.155, 1.02));
  });

  mergeBuckets(ship, buckets, [['hull', hullMat], ['dark', darkMat], ['trim', trimMat], ['canopy', canopyMat], ['glow', glowMat]]);
  return { group: ship, flames };
}

// Player-Scaled Boss #2 Ship Skin (Ultra-Slim Anhedral Razor facing -Z, front flank intakes, dropped wingtip strakes & splayed V-tail)
function buildBoss2PlayerShip(hullMat, skinMats) {
  const ship = new THREE.Group();
  const { dark: darkMat, trim: trimMat, canopy: canopyMat, glow: glowMat } = skinMats;
  const buckets = { hull: [], dark: [], trim: [], canopy: [], glow: [] };
  const flames = [];

  withTrackedGeos((track) => {
    // Ultra-slim tapered fuselage silhouette + rear stinger facing -Z
    bakePart(buckets, 'hull', track(extrudeWing([
      [-0.11, -1.98], [0.11, -1.98], [0.36, -1.14], [0.61, -0.36], [0.55, 0.65], [0.28, 1.24],
      [0.12, 2.12], [-0.12, 2.12], [-0.28, 1.24], [-0.55, 0.65], [-0.61, -0.36], [-0.36, -1.14]
    ], 0.14, 0.032)), [0, 0.05, 0]);
    bakePart(buckets, 'dark', track(extrudeWing([
      [-0.09, -1.80], [0.09, -1.80], [0.25, -0.98], [0.41, -0.26], [0.33, 0.75], [0.17, 1.32],
      [0.09, 2.04], [-0.09, 2.04], [-0.17, 1.32], [-0.33, 0.75], [-0.41, -0.26], [-0.25, -0.98]
    ], 0.095, 0.022)), [0, 0.125, 0]);

    // Needle nose cone & faceted canopy wedge
    const noseCone = track(rotX(new THREE.ConeGeometry(0.16, 0.56, 4), -Math.PI / 2));
    noseCone.scale(0.95, 0.45, 1.0);
    bakePart(buckets, 'dark', noseCone, [0, 0.02, -1.90]);
    bakePart(buckets, 'canopy', track(extrudeWing([
      [-0.10, -1.72], [0.10, -1.72], [0.17, -0.88], [-0.17, -0.88]
    ], 0.10, 0.022)), [0, 0.165, 0]);
    bakePart(buckets, 'trim', track(boxGeo(0.14, 0.04, 0.62)), [0, 0.22, -1.32]);

    // Dorsal sensor pod, spine & slim rear stinger
    bakeBoxes(buckets, track, [
      ['hull', 0.23, 0.10, 1.20, [0, 0.18, -0.17]],
      ['dark', 0.22, 0.11, 0.68, [0, 0.26, -0.05]],
      ['hull', 0.16, 0.07, 0.48, [0, 0.31, -0.03]],
      ['trim', 0.18, 0.04, 0.36, [0, 0.35, -0.04]],
      ['glow', 0.19, 0.045, 0.12, [0, 0.20, -0.90]],
      ['dark', 0.24, 0.11, 1.04, [0, 0.03, 1.56]],
      ['hull', 0.16, 0.075, 0.78, [0, 0.09, 1.52]],
      ['trim', 0.19, 0.045, 0.22, [0, 0.12, 1.78]],
      // Subtle wing-root mounting bridges supporting Dual/Overdrive pylons
      ['dark', 2.08, 0.06, 0.36, [0, 0.0, -0.44]],
      ['dark', 3.16, 0.05, 0.28, [0, -0.04, 0.56]]
    ]);

    const intakeHousingGeo = track(boxGeo(0.26, 0.14, 0.90));
    const intakeThroatGeo = track(boxGeo(0.18, 0.08, 0.22));
    const intakeTrimLipGeo = track(boxGeo(0.22, 0.035, 0.18));
    const intakeGlowGeo = track(boxGeo(0.13, 0.045, 0.07));
    const wingletGeo = track(boxGeo(0.06, 0.28, 0.44));
    const wingletTipGlowGeo = track(boxGeo(0.07, 0.075, 0.16));

    const wingMainR = track(extrudeWing([[0.0, -0.44], [1.66, 0.80], [1.52, 1.12], [0.0, 0.38]], 0.07, 0.016));
    const wingMainL = track(extrudeWing([[0.0, -0.44], [-1.66, 0.80], [-1.52, 1.12], [0.0, 0.38]], 0.07, 0.016));
    const wingArmorR = track(extrudeWing([[0.06, -0.24], [1.14, 0.56], [1.00, 0.82], [0.04, 0.22]], 0.048, 0.012));
    const wingArmorL = track(extrudeWing([[-0.06, -0.24], [-1.14, 0.56], [-1.00, 0.82], [-0.04, 0.22]], 0.048, 0.012));
    const wingLeadTrimR = track(extrudeWing([[0.01, -0.47], [1.68, 0.78], [1.61, 0.86], [-0.01, -0.36]], 0.04, 0.01));
    const wingLeadTrimL = track(extrudeWing([[-0.01, -0.47], [-1.68, 0.78], [-1.61, 0.86], [0.01, -0.36]], 0.04, 0.01));

    const vTailR = track(extrudeWing([[0, -0.08], [0.74, 0.40], [0.60, 0.62], [0, 0.28]], 0.055, 0.014));
    const vTailL = track(extrudeWing([[0, -0.08], [-0.74, 0.40], [-0.60, 0.62], [0, 0.28]], 0.055, 0.014));
    const vTailTrimR = track(extrudeWing([[0.02, -0.08], [0.73, 0.39], [0.68, 0.46], [0.01, 0.01]], 0.032, 0.01));
    const vTailTrimL = track(extrudeWing([[-0.02, -0.08], [-0.73, 0.39], [-0.68, 0.46], [-0.01, 0.01]], 0.032, 0.01));
    const vTailGlowGeo = track(boxGeo(0.075, 0.045, 0.12));

    const sideFlameGeo = buildFlameGeo(0.115, 0.82);

    [-1, 1].forEach((s) => {
      // Recessed front flank intakes flanking nose/cockpit
      bakePart(buckets, 'dark', intakeHousingGeo, [s * 0.42, 0.04, -0.78], [0, s * 0.14, 0]);
      bakePart(buckets, 'dark', intakeThroatGeo, [s * 0.45, 0.03, -1.16], [0, s * 0.14, 0]);
      bakePart(buckets, 'trim', intakeTrimLipGeo, [s * 0.44, 0.105, -1.14], [0, s * 0.14, 0]);
      bakePart(buckets, 'glow', intakeGlowGeo, [s * 0.445, 0.03, -1.24], [0, s * 0.14, 0]);
      bakePart(buckets, 'trim', track(boxGeo(0.06, 0.038, 0.66)), [s * 0.22, 0.12, -1.32], [0, s * 0.22, 0]);

      // Downward-canted anhedral main wings anchored at wing roots (+/- 0.52, 0.04, -0.06)
      const wingAngleZ = -s * 0.24;
      bakePart(buckets, 'hull', s === 1 ? wingMainR : wingMainL, [s * 0.52, 0.04, -0.06], [0, 0, wingAngleZ]);
      bakePart(buckets, 'dark', s === 1 ? wingArmorR : wingArmorL, [s * 0.52, 0.072, -0.06], [0, 0, wingAngleZ]);
      bakePart(buckets, 'trim', s === 1 ? wingLeadTrimR : wingLeadTrimL, [s * 0.52, 0.056, -0.06], [0, 0, wingAngleZ]);

      // Dropped wingtip vertical strakes & glow tips
      const tipX = s * (0.52 + 1.59 * Math.cos(0.24));
      const tipY = 0.04 - 1.59 * Math.sin(0.24) - 0.12;
      bakePart(buckets, 'hull', wingletGeo, [tipX, tipY, 0.88], [-0.18, 0, s * 0.18]);
      bakePart(buckets, 'glow', wingletTipGlowGeo, [tipX + s * 0.02, tipY - 0.10, 0.96], [-0.18, 0, s * 0.18]);

      // Splayed upward V-tail stabilizers
      bakePart(buckets, 'dark', s === 1 ? vTailR : vTailL, [s * 0.21, 0.10, 1.00], [0, 0, s * 0.45]);
      bakePart(buckets, 'trim', s === 1 ? vTailTrimR : vTailTrimL, [s * 0.21, 0.13, 1.00], [0, 0, s * 0.45]);
      bakePart(buckets, 'glow', vTailGlowGeo, [s * 0.82, 0.38, 1.48], [0, 0, s * 0.45]);

      // Twin flanking exhaust pods + flames
      addThrusterNozzle(buckets, track, ship, flames, s * 0.40, 0.02, 1.24, 0.70, glowMat, sideFlameGeo);
    });

    // Center stinger thruster + flame
    addThrusterNozzle(buckets, track, ship, flames, 0, 0.03, 1.72, 0.80, glowMat, buildFlameGeo(0.13, 0.94));
  });

  mergeBuckets(ship, buckets, [['hull', hullMat], ['dark', darkMat], ['trim', trimMat], ['canopy', canopyMat], ['glow', glowMat]]);
  return { group: ship, flames };
}

// Player-Scaled Boss #3 Ship Skin (Dreadnought Gunship facing -Z, integrated nose cockpit, ventral chin, V-fins & stacked twin-pod wingtips)
function buildBoss3PlayerShip(hullMat, skinMats) {
  const ship = new THREE.Group();
  const { dark: darkMat, trim: trimMat, canopy: canopyMat, glow: glowMat } = skinMats;
  const buckets = { hull: [], dark: [], trim: [], canopy: [], glow: [] };
  const flames = [];

  withTrackedGeos((track) => {
    // Elongated narrow forward prow & broad aft core body facing -Z
    bakePart(buckets, 'hull', track(extrudeWing([
      [-0.085, -2.14], [0.085, -2.14], [0.20, -1.24], [0.31, -0.39], [0.40, 0.42], [0.35, 1.41],
      [0.19, 1.85], [-0.19, 1.85], [-0.35, 1.41], [-0.40, 0.42], [-0.31, -0.39], [-0.20, -1.24]
    ], 0.17, 0.03)), [0, 0.02, 0]);
    bakePart(buckets, 'dark', track(extrudeWing([
      [-0.09, -1.84], [0.09, -1.84], [0.16, -1.07], [0.23, -0.22], [0.22, 0.87], [-0.22, 0.87], [-0.23, -0.22], [-0.16, -1.07]
    ], 0.08, 0.02)), [0, 0.11, 0]);
    bakePart(buckets, 'dark', track(extrudeWing([
      [-0.08, -2.15], [0.08, -2.15], [0.17, -0.87], [0.23, 0.63], [0.14, 1.65], [-0.14, 1.65], [-0.23, 0.63], [-0.17, -0.87]
    ], 0.08, 0.018)), [0, -0.08, 0]);

    // Integrated forward nose cockpit & armored visor frame
    const noseVisorCore = track(cylZ(0.06, 0.095, 0.44, 6));
    noseVisorCore.scale(1.20, 0.68, 1.0);
    bakePart(buckets, 'canopy', noseVisorCore, [0, 0.08, -2.00], [-0.30, 0, 0]);
    bakePart(buckets, 'canopy', track(boxGeo(0.12, 0.06, 0.26)), [0, 0.055, -2.10], [-0.28, 0, 0]);
    const visorCheekGeo = track(boxGeo(0.035, 0.06, 0.34));
    const visorPillarGeo = track(boxGeo(0.032, 0.035, 0.40));
    [-1, 1].forEach((s) => {
      bakePart(buckets, 'canopy', visorCheekGeo, [s * 0.08, 0.07, -1.98], [-0.28, -s * 0.16, s * 0.22]);
      bakePart(buckets, 'dark', visorPillarGeo, [s * 0.098, 0.09, -1.96], [-0.30, -s * 0.16, 0]);
      bakePart(buckets, 'hull', track(boxGeo(0.026, 0.028, 0.30)), [s * 0.108, 0.04, -2.02], [-0.16, -s * 0.16, 0]);
      bakePart(buckets, 'trim', track(boxGeo(0.024, 0.028, 0.20)), [s * 0.105, 0.01, -2.10], [0, -s * 0.16, 0]);
    });

    bakeBoxes(buckets, track, [
      ['hull', 0.17, 0.048, 0.19, [0, 0.145, -1.79], [-0.16, 0, 0]],
      ['dark', 0.16, 0.048, 0.18, [0, 0.135, -1.85], [-0.18, 0, 0]],
      ['trim', 0.14, 0.024, 0.10, [0, 0.165, -1.75]],
      ['hull', 0.14, 0.05, 0.18, [0, -0.02, -2.18], [0.14, 0, 0]],
      ['trim', 0.12, 0.034, 0.09, [0, -0.005, -2.24]],
      ['dark', 0.13, 0.045, 0.32, [0, -0.06, -2.06]],
      ['trim', 0.09, 0.024, 0.26, [0, 0.16, -1.48]],
      ['trim', 0.07, 0.024, 0.68, [0, 0.155, -0.76]],
      // Aft dorsal reactor spine & trim crossbars
      ['hull', 0.44, 0.13, 0.88, [0, 0.21, 0.78]],
      ['hull', 0.32, 0.075, 0.64, [0, 0.29, 0.84]],
      ['dark', 0.46, 0.055, 0.50, [0, 0.21, 0.78]],
      ['trim', 0.38, 0.034, 0.12, [0, 0.25, 0.36]],
      ['trim', 0.30, 0.030, 0.07, [0, 0.33, 0.63]],
      ['trim', 0.30, 0.030, 0.07, [0, 0.33, 0.94]],
      ['glow', 0.28, 0.052, 0.08, [0, 0.21, 1.24]]
    ]);

    // Outward-angled twin rear V-fins
    const rearVFinR = track(extrudeWing([[0.06, 0.12], [0.30, 0.34], [0.24, 0.56], [0.02, 0.29]], 0.045, 0.012));
    const rearVFinL = track(extrudeWing([[-0.06, 0.12], [-0.30, 0.34], [-0.24, 0.56], [-0.02, 0.29]], 0.045, 0.012));
    const rearVFinTrimGeo = track(boxGeo(0.034, 0.13, 0.32));
    const flankCowlGeo = track(boxGeo(0.10, 0.13, 1.14));
    const flankTrimRailGeo = track(boxGeo(0.115, 0.032, 1.04));
    const ventLouverGeo = track(boxGeo(0.034, 0.075, 0.055));

    [-1, 1].forEach((s) => {
      bakePart(buckets, 'hull', s === 1 ? rearVFinR : rearVFinL, [s * 0.17, 0.27, 0.72], [0, 0, s * 0.56]);
      bakePart(buckets, 'trim', rearVFinTrimGeo, [s * 0.32, 0.35, 1.00], [-0.22, 0, -s * 0.52]);
      bakePart(buckets, 'dark', flankCowlGeo, [s * 0.30, 0.05, -0.15]);
      bakePart(buckets, 'trim', flankTrimRailGeo, [s * 0.31, 0.11, -0.15]);
      for (let v = 0; v < 5; v++) {
        bakePart(buckets, 'trim', ventLouverGeo, [s * 0.355, 0.05, -0.50 + v * 0.18]);
      }
    });

    // Broad mid-aft wing deck + weapon pylon forward root bridge + dark vent pockets
    [
      ['hull', [[0.29, -0.34], [1.46, 0.12], [1.42, 0.96], [0.29, 1.16]], 0.095, 0.02, 0.01],
      ['trim', [[0.26, -0.44], [0.56, -0.22], [0.52, 0.28], [0.26, 0.16]], 0.105, 0.014, 0.06],
      ['dark', [[0.38, -0.09], [1.06, 0.18], [1.02, 0.66], [0.36, 0.46]], 0.052, 0.012, 0.065],
      ['dark', [[0.34, -0.52], [1.04, -0.50], [1.04, -0.26], [0.32, -0.22]], 0.05, 0.012, -0.01]
    ].forEach(([k, pts, d, b, y]) => bakeMirroredWings(buckets, k, pts, d, b, [0, y, 0]));

    // Outer vertical pylon brackets + finlets + stacked twin-pod wingtip gun nacelles (upper & lower)
    const bracketGeo = track(boxGeo(0.16, 0.56, 0.72));
    const bracketTrimGeo = track(boxGeo(0.18, 0.07, 0.54));
    const wingtipFinletGeo = track(boxGeo(0.04, 0.18, 0.28));
    const podHullGeo = track(boxGeo(0.24, 0.21, 1.02));
    const podBandDarkGeo = track(boxGeo(0.26, 0.12, 0.46));
    const podTopTrimGeo = track(boxGeo(0.18, 0.046, 0.72));
    const podCowlDarkGeo = track(boxGeo(0.21, 0.17, 0.26));
    const podGrilleTrimGeo = track(boxGeo(0.17, 0.13, 0.05));
    const podMuzzleDarkGeo = track(cylZ(0.042, 0.052, 0.14, 8));
    const podGlowGeo = track(cylZ(0.032, 0.032, 0.06, 8));
    const podRearGlowGeo = track(boxGeo(0.14, 0.07, 0.06));

    const sideCoords = [
      [-1.56, 0.22, 0.12],
      [-1.56, -0.22, 0.18],
      [1.56, 0.22, 0.12],
      [1.56, -0.22, 0.18]
    ];
    [-1, 1].forEach((s) => {
      bakePart(buckets, 'dark', bracketGeo, [s * 1.44, 0.0, 0.46]);
      bakePart(buckets, 'trim', bracketTrimGeo, [s * 1.44, 0.26, 0.46]);
      bakePart(buckets, 'hull', wingtipFinletGeo, [s * 1.50, 0.39, 0.62], [0.22, 0, -s * 0.12]);
      addThrusterNozzle(buckets, track, ship, flames, s * 0.38, 0.03, 1.42, 0.72, glowMat, buildFlameGeo(0.12, 0.84));
    });
    for (let i = 0; i < sideCoords.length; i++) {
      const [px, py, pz] = sideCoords[i];
      bakePart(buckets, 'hull', podHullGeo, [px, py, pz + 0.03]);
      bakePart(buckets, 'dark', podBandDarkGeo, [px, py - 0.015, pz + 0.10]);
      bakePart(buckets, 'trim', podTopTrimGeo, [px, py + 0.12, pz + 0.05]);
      bakePart(buckets, 'dark', podCowlDarkGeo, [px, py, pz - 0.49]);
      bakePart(buckets, 'trim', podGrilleTrimGeo, [px, py, pz - 0.62]);
      bakePart(buckets, 'dark', podMuzzleDarkGeo, [px, py, pz - 0.66]);
      bakePart(buckets, 'glow', podGlowGeo, [px, py, pz - 0.72]);
      bakePart(buckets, 'glow', podRearGlowGeo, [px, py, pz + 0.56]);
    }

    addThrusterNozzle(buckets, track, ship, flames, 0, 0.02, 1.62, 0.88, glowMat, buildFlameGeo(0.15, 0.98));
  });

  mergeBuckets(ship, buckets, [['hull', hullMat], ['dark', darkMat], ['trim', trimMat], ['canopy', canopyMat], ['glow', glowMat]]);
  return { group: ship, flames };
}

// Player-Scaled Boss #4 Ship Skin (Compact Heavy Minion Carrier facing -Z:
// blunt armored prow & recessed visor, cheek intake pods, circular dorsal reactor hub, raised aft turret cupola,
// broad anhedral swept wings, under-wing drop crates, twin aft tail booms & 3 thrusters)
function buildBoss4PlayerShip(hullMat, skinMats) {
  const ship = new THREE.Group();
  const { dark: darkMat, trim: trimMat, canopy: canopyMat, glow: glowMat } = skinMats;
  const buckets = { hull: [], dark: [], trim: [], canopy: [], glow: [] };
  const flames = [];

  withTrackedGeos((track) => {
    // 1. Main sculpted lower/core hammerhead carrier hull facing -Z
    bakePart(buckets, 'hull', track(extrudeWing([
      [-0.16, -2.08], [0.16, -2.08], [0.36, -1.72], [0.60, -1.06], [0.76, -0.38],
      [0.74, 0.56], [0.62, 1.30], [0.50, 1.75], [-0.50, 1.75], [-0.62, 1.30],
      [-0.74, 0.56], [-0.76, -0.38], [-0.60, -1.06], [-0.36, -1.72]
    ], 0.28, 0.045)), [0, 0.12, 0]);

    // Stepped upper dorsal carapace & dorsal spine overlay
    bakePart(buckets, 'dark', track(extrudeWing([
      [-0.13, -1.98], [0.13, -1.98], [0.31, -1.58], [0.50, -0.95], [0.60, -0.28],
      [0.57, 0.72], [0.44, 1.46], [-0.44, 1.46], [-0.57, 0.72], [-0.60, -0.28],
      [-0.50, -0.95], [-0.31, -1.58]
    ], 0.14, 0.032)), [0, 0.26, 0]);
    bakePart(buckets, 'hull', track(extrudeWing([
      [-0.15, -1.38], [0.15, -1.38], [0.34, -0.78], [0.48, -0.22], [0.46, 0.66],
      [0.34, 1.32], [-0.34, 1.32], [-0.46, 0.66], [-0.48, -0.22], [-0.34, -0.78]
    ], 0.07, 0.02)), [0, 0.31, 0]);

    // 2. Blunt armored nose prow, recessed front visor, forward dorsal canopy & ventral skids
    const noseCap = track(new THREE.SphereGeometry(0.24, 10, 8));
    noseCap.scale(1.12, 0.62, 1.50);
    bakePart(buckets, 'hull', noseCap, [0, 0.02, -1.82]);

    const dorsalNoseCanopy = track(new THREE.SphereGeometry(0.11, 8, 6));
    dorsalNoseCanopy.scale(0.95, 0.52, 1.80);
    bakePart(buckets, 'canopy', dorsalNoseCanopy, [0, 0.23, -1.66]);

    bakeBoxes(buckets, track, [
      ['dark', 0.39, 0.12, 0.36, [0, -0.10, -1.88]],
      ['trim', 0.33, 0.07, 0.28, [0, -0.15, -1.86]],
      ['canopy', 0.29, 0.085, 0.15, [0, -0.03, -2.04]],
      ['dark', 0.35, 0.036, 0.12, [0, 0.03, -2.04]],
      ['trim', 0.32, 0.026, 0.10, [0, 0.055, -2.03]],
      ['dark', 0.29, 0.07, 0.46, [0, 0.19, -1.65]],
      ['trim', 0.26, 0.028, 0.42, [0, 0.22, -1.65]],
      // Ventral landing/sensor twin skids
      ['dark', 0.085, 0.075, 0.54, [-0.20, -0.21, -0.12]],
      ['dark', 0.085, 0.075, 0.54, [0.20, -0.21, -0.12]],
      // Forward/aft dorsal greebles
      ['dark', 0.25, 0.05, 0.32, [0, 0.28, -0.70]],
      ['trim', 0.09, 0.04, 0.20, [0, 0.31, -0.70]],
      ['glow', 0.15, 0.03, 0.06, [0, 0.30, -0.92]],
      ['dark', 0.38, 0.05, 0.26, [0, 0.27, 0.46]],
      ['trim', 0.11, 0.035, 0.19, [-0.21, 0.27, 0.46]],
      ['trim', 0.11, 0.035, 0.19, [0.21, 0.27, 0.46]],
      // Raised aft dorsal command turret & central aft docking rail
      ['dark', 0.42, 0.14, 0.62, [0, 0.31, 0.94]],
      ['hull', 0.33, 0.11, 0.48, [0, 0.38, 0.98]],
      ['trim', 0.30, 0.028, 0.38, [0, 0.44, 0.98]],
      ['dark', 0.16, 0.12, 0.66, [0, 0.19, 1.58]],
      ['trim', 0.09, 0.035, 0.56, [0, 0.26, 1.58]],
      // Subtle wing-root mounting bridges supporting Dual/Overdrive pylons
      ['dark', 2.04, 0.055, 0.26, [0, -0.01, -0.44]],
      ['dark', 3.16, 0.048, 0.24, [0, -0.01, 0.56]]
    ]);

    // Offset rounded sensor turret cupola perched on the aft spine
    bakePart(buckets, 'dark', track(boxGeo(0.26, 0.11, 0.32)), [0.16, 0.43, 0.95]);
    bakePart(buckets, 'dark', track(cylZ(0.145, 0.16, 0.33, 8)), [0.16, 0.50, 0.95]);
    bakePart(buckets, 'trim', track(torusFlat(0.125, 0.018, 6, 12, 1.0)), [0.16, 0.50, 0.78], [Math.PI / 2, 0, 0]);
    bakePart(buckets, 'canopy', track(cylZ(0.095, 0.095, 0.05, 8)), [0.16, 0.50, 0.76]);

    // 3. Central Circular Dorsal Reactor / Sensor Hub
    const hubZ = -0.08;
    bakePart(buckets, 'dark', track(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 18)), [0, 0.28, hubZ]);
    bakePart(buckets, 'dark', track(new THREE.CylinderGeometry(0.32, 0.34, 0.095, 16)), [0, 0.29, hubZ]);
    bakePart(buckets, 'hull', track(new THREE.CylinderGeometry(0.145, 0.16, 0.115, 12)), [0, 0.305, hubZ]);
    bakePart(buckets, 'trim', track(torusFlat(0.39, 0.019, 6, 20, 1.0)), [0, 0.33, hubZ]);
    bakePart(buckets, 'trim', track(torusFlat(0.19, 0.016, 6, 14, 1.0)), [0, 0.345, hubZ]);
    bakePart(buckets, 'glow', track(new THREE.CylinderGeometry(0.085, 0.085, 0.13, 10)), [0, 0.31, hubZ]);
    const hubSpoke = track(boxGeo(0.036, 0.028, 0.21));
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      bakePart(buckets, k % 2 === 0 ? 'trim' : 'dark', hubSpoke, [Math.sin(a) * 0.285, 0.33, hubZ + Math.cos(a) * 0.285], [0, a, 0]);
    }

    // 4. Sculpted forward cheek/shoulder armor blisters & circular forward intake pods
    const cheekPodGeo = track(cylZ(0.14, 0.185, 0.58, 8));
    const cheekIntakeGeo = track(cylZ(0.11, 0.115, 0.085, 8));
    const cheekTrimRing = track(torusFlat(0.115, 0.018, 6, 12, 1.0));
    const shoulderPlateGeo = track(boxGeo(0.26, 0.14, 0.62));
    const shoulderTrimGeo = track(boxGeo(0.15, 0.028, 0.38));
    const shoulderVentGeo = track(boxGeo(0.23, 0.115, 0.31));
    const shoulderGlowGeo = track(boxGeo(0.12, 0.042, 0.045));

    // 5. Broad Anhedral Swept Wings
    const wHullL = track(extrudeWing([[0, -0.56], [-1.48, 0.12], [-1.44, 0.54], [0, 0.80]], 0.11, 0.022));
    const wHullR = track(extrudeWing([[0, -0.56], [1.48, 0.12], [1.44, 0.54], [0, 0.80]], 0.11, 0.022));
    const wDarkL = track(extrudeWing([[0.04, -0.38], [-1.18, 0.12], [-1.15, 0.42], [0.04, 0.60]], 0.062, 0.012));
    const wDarkR = track(extrudeWing([[-0.04, -0.38], [1.18, 0.12], [1.15, 0.42], [-0.04, 0.60]], 0.062, 0.012));
    const wTrimL = track(extrudeWing([[-0.12, -0.47], [-1.42, 0.11], [-1.38, 0.21], [-0.12, -0.35]], 0.032, 0.008));
    const wTrimR = track(extrudeWing([[0.12, -0.47], [1.42, 0.11], [1.38, 0.21], [0.12, -0.35]], 0.032, 0.008));

    const wingTipGeo = track(boxGeo(0.145, 0.115, 0.50));
    const wingTipTrimGeo = track(boxGeo(0.16, 0.034, 0.25));
    const wingBadgeGeo = track(boxGeo(0.18, 0.03, 0.31));

    // Wing drop crate components (compact under-wing carrier pods between Dual x=0.98 and Overdrive x=1.54)
    const cratePylonGeo = track(boxGeo(0.16, 0.18, 0.58));
    const crateSaddleTrimGeo = track(boxGeo(0.28, 0.042, 0.52));
    const crateCoreGeo = track(boxGeo(0.38, 0.20, 0.78));
    const crateTopRailGeo = track(boxGeo(0.42, 0.065, 0.82));
    const crateClampGeo = track(boxGeo(0.44, 0.24, 0.075));
    const crateClampTrimGeo = track(boxGeo(0.455, 0.045, 0.04));
    const crateFrontPlateGeo = track(boxGeo(0.33, 0.18, 0.06));
    const crateFrontDarkGeo = track(boxGeo(0.24, 0.12, 0.05));
    const crateFrontGlowGeo = track(boxGeo(0.26, 0.11, 0.04));
    const crateVentralGlowGeo = track(boxGeo(0.26, 0.05, 0.66));

    // Twin aft engine nacelles, pronged tail booms & splayed fins
    const nacelleGeo = track(cylZ(0.16, 0.19, 0.82, 8));
    const boomGeo = track(boxGeo(0.26, 0.19, 1.06));
    const boomTopGeo = track(boxGeo(0.20, 0.085, 0.92));
    const boomTipGeo = track(boxGeo(0.32, 0.16, 0.21));
    const boomTipTrimGeo = track(boxGeo(0.33, 0.036, 0.15));
    const boomRibGeo = track(boxGeo(0.05, 0.075, 0.09));
    const boomFinGeo = track(extrudeWing([[0, -0.14], [0.32, 0.23], [0.08, 0.36], [-0.04, 0.06]], 0.042, 0.01));
    const boomFinTrimGeo = track(boxGeo(0.036, 0.042, 0.36));

    const sideFlameGeo = buildFlameGeo(0.13, 0.88);

    [-1, 1].forEach((s) => {
      // Forward cheek/shoulder blisters & circular intake pods
      bakePart(buckets, 'dark', cheekPodGeo, [s * 0.44, 0.0, -1.24], [0.06, -s * 0.22, 0]);
      bakePart(buckets, 'trim', cheekIntakeGeo, [s * 0.50, -0.02, -1.52], [0, -s * 0.22, 0]);
      bakePart(buckets, 'trim', cheekTrimRing, [s * 0.51, -0.02, -1.55], [Math.PI / 2, -s * 0.22, 0]);
      bakePart(buckets, 'hull', shoulderPlateGeo, [s * 0.42, 0.11, -1.08], [0, -s * 0.18, 0]);
      bakePart(buckets, 'trim', shoulderTrimGeo, [s * 0.41, 0.19, -1.10], [0, -s * 0.18, 0]);
      bakePart(buckets, 'dark', shoulderVentGeo, [s * 0.58, 0.06, -0.70]);
      bakePart(buckets, 'glow', shoulderGlowGeo, [s * 0.58, 0.055, -0.86]);

      // Broad anhedral main wings anchored at wing roots (+/- 0.58, 0.10, 0)
      const wingAngleZ = -s * 0.09;
      bakePart(buckets, 'hull', s === 1 ? wHullR : wHullL, [s * 0.58, 0.10, 0], [0, 0, wingAngleZ]);
      bakePart(buckets, 'dark', s === 1 ? wDarkR : wDarkL, [s * 0.58, 0.14, 0], [0, 0, wingAngleZ]);
      bakePart(buckets, 'trim', s === 1 ? wTrimR : wTrimL, [s * 0.58, 0.155, 0], [0, 0, wingAngleZ]);

      // Wingtip caps & outer crescent badges
      bakePart(buckets, 'dark', wingTipGeo, [s * 2.02, -0.03, 0.34], [0, 0, wingAngleZ]);
      bakePart(buckets, 'trim', wingTipTrimGeo, [s * 2.02, 0.035, 0.33], [0, 0, wingAngleZ]);
      bakePart(buckets, 'trim', wingBadgeGeo, [s * 1.64, 0.065, 0.18], [0, 0, wingAngleZ]);

      // Compact under-wing mechanical drop crates at x = +/- 1.28, y = -0.16, z = 0.02
      const cx = s * 1.28, cy = -0.16, cz = 0.02;
      bakePart(buckets, 'dark', cratePylonGeo, [cx, -0.02, cz]);
      bakePart(buckets, 'trim', crateSaddleTrimGeo, [cx, -0.06, cz]);
      bakePart(buckets, 'hull', crateCoreGeo, [cx, cy, cz]);
      bakePart(buckets, 'dark', crateTopRailGeo, [cx, cy + 0.09, cz]);
      [-0.36, 0.0, 0.36].forEach((dz) => {
        bakePart(buckets, 'dark', crateClampGeo, [cx, cy, cz + dz]);
        bakePart(buckets, 'trim', crateClampTrimGeo, [cx, cy + 0.015, cz + dz]);
      });
      bakePart(buckets, 'dark', crateFrontPlateGeo, [cx, cy, cz + 0.41]);
      bakePart(buckets, 'dark', crateFrontPlateGeo, [cx, cy, cz - 0.40]);
      bakePart(buckets, 'dark', crateFrontDarkGeo, [cx, cy, cz - 0.42]);
      bakePart(buckets, 'glow', crateFrontGlowGeo, [cx, cy, cz - 0.39]);
      bakePart(buckets, 'glow', crateVentralGlowGeo, [cx, cy - 0.095, cz]);

      // Twin aft engine nacelles + thrusters
      bakePart(buckets, 'hull', nacelleGeo, [s * 0.56, 0.02, 1.36]);
      addThrusterNozzle(buckets, track, ship, flames, s * 0.56, 0.02, 1.54, 0.74, glowMat, sideFlameGeo);

      // Extended pronged upper tail booms + rib louvers + splayed stabilizer fins
      bakePart(buckets, 'dark', boomGeo, [s * 0.44, 0.13, 1.54]);
      bakePart(buckets, 'hull', boomTopGeo, [s * 0.44, 0.22, 1.52]);
      bakePart(buckets, 'dark', boomTipGeo, [s * 0.44, 0.13, 2.02]);
      bakePart(buckets, 'trim', boomTipTrimGeo, [s * 0.44, 0.22, 2.01]);
      for (let r = 0; r < 5; r++) {
        bakePart(buckets, r % 2 === 0 ? 'trim' : 'hull', boomRibGeo, [s * 0.58, 0.12, 1.18 + r * 0.16]);
      }
      bakePart(buckets, 'dark', boomFinGeo, [s * 0.64, -0.04, 1.40], [-0.14, 0, -s * 0.92]);
      bakePart(buckets, 'trim', boomFinTrimGeo, [s * 0.77, -0.11, 1.54], [-0.14, 0, -s * 0.92]);
    });

    // Center aft core thruster + flame
    addThrusterNozzle(buckets, track, ship, flames, 0, 0.02, 1.64, 0.86, glowMat, buildFlameGeo(0.145, 0.96));
  });

  mergeBuckets(ship, buckets, [['hull', hullMat], ['dark', darkMat], ['trim', trimMat], ['canopy', canopyMat], ['glow', glowMat]]);
  return { group: ship, flames };
}

export function buildShipChassis(modelId, hullMat, skinMats) {
  if (modelId === 'boss1') return buildBoss1PlayerShip(hullMat, skinMats);
  if (modelId === 'boss2') return buildBoss2PlayerShip(hullMat, skinMats);
  if (modelId === 'boss3') return buildBoss3PlayerShip(hullMat, skinMats);
  if (modelId === 'boss4') return buildBoss4PlayerShip(hullMat, skinMats);
  return buildStarterShip(hullMat, skinMats);
}

// -----------------------------------------------------------------------------
// Weapon Loadout 3D Models
// -----------------------------------------------------------------------------
export const noseGunMuzzleStd = new THREE.Vector3(0, 0, -0.50);
export const noseGunMuzzleSniper = new THREE.Vector3(0, 0, -1.07);
export const wingGunMuzzleStd = new THREE.Vector3(0, 0, -0.84);
export const wingGunMuzzleSniper = new THREE.Vector3(0, 0, -1.07);

// Strict 3-color shared weapon materials & reference-aligned merged geometries (Primary grayWhiteMat, Secondary blackMat, Accent blueMat)
export const shipWeaponAssets = (() => {
  const blackMat = stdMat(SHIP_BLACK_HEX, 0.56, 0.34, 0x000000, 0);
  const grayWhiteMat = stdMat(SHIP_GRAY_WHITE_HEX, 0.44, 0.30, 0x000000, 0);
  const blueMat = new THREE.MeshBasicMaterial({ color: SHIP_BLUE_HEX });
  const octZ = (rt, rb, len) => {
    const g = cylZ(rt, rb, len, 8);
    g.rotateZ(Math.PI / 8);
    return g;
  };
  const buildMergedTriplet = (fn) => {
    const b = { black: [], grayWhite: [], blue: [] };
    withTrackedGeos((track) => fn(b, track));
    return {
      black: mergeGeos(b.black),
      grayWhite: mergeGeos(b.grayWhite),
      blue: mergeGeos(b.blue)
    };
  };

  // 1. Standard Single Nose Gun (sleek nose-mounted pulse emitter)
  const stdNose = buildMergedTriplet((b, track) => {
    bakePart(b, 'black', track(new THREE.SphereGeometry(0.135, 8, 6)));
    bakePart(b, 'black', track(boxGeo(0.15, 0.11, 0.22)), [0, 0, -0.09]);
    bakePart(b, 'grayWhite', track(cylZ(0.050, 0.074, 0.34, 8)), [0, 0, -0.24]);
    bakePart(b, 'grayWhite', track(boxGeo(0.055, 0.125, 0.18)), [0, 0.01, -0.17]);
    bakePart(b, 'blue', track(cylZ(0.068, 0.068, 0.055, 8)), [0, 0, -0.17]);
    bakePart(b, 'blue', track(cylZ(0.036, 0.048, 0.11, 8)), [0, 0, -0.44]);
  });

  // 1b. Dual Laser & Overdrive Wing Pod (single-barrel parallel wing gun, strict 3 colors)
  const wingSingle = buildMergedTriplet((b, track) => {
    bakePart(b, 'black', track(boxGeo(0.14, 0.11, 0.24)), [0, 0, -0.06]);
    bakePart(b, 'grayWhite', track(boxGeo(0.11, 0.048, 0.28)), [0, 0.056, -0.10]);
    bakePart(b, 'black', track(boxGeo(0.088, 0.096, 0.48)), [0, 0, -0.38]);
    bakePart(b, 'grayWhite', track(boxGeo(0.098, 0.108, 0.095)), [0, 0, -0.58]);
    bakePart(b, 'blue', track(boxGeo(0.022, 0.032, 0.34)), [0, 0.056, -0.38]);
    bakePart(b, 'black', track(cylZ(0.028, 0.036, 0.16, 8)), [0, 0, -0.68]);
    bakePart(b, 'blue', track(cylZ(0.020, 0.020, 0.045, 8)), [0, 0, -0.76]);
  });

  // 3. SNIPERSHOT Segmented Octagonal Stepped Barrel: main barrel uses Primary ship color (grayWhite), accented by Secondary (black) & Accent (blue)
  const sniperBarrel = buildMergedTriplet((b, track) => {
    bakePart(b, 'black', track(octZ(0.128, 0.138, 0.14)), [0, 0, -0.02]);
    bakePart(b, 'grayWhite', track(octZ(0.132, 0.132, 0.026)), [0, 0, -0.08]);

    bakePart(b, 'grayWhite', track(octZ(0.106, 0.120, 0.24)), [0, 0, -0.18]);
    bakePart(b, 'blue', track(octZ(0.110, 0.110, 0.030)), [0, 0, -0.295]);

    bakePart(b, 'grayWhite', track(octZ(0.089, 0.102, 0.25)), [0, 0, -0.42]);
    bakePart(b, 'black', track(boxGeo(0.028, 0.182, 0.22)), [0, 0, -0.42]);

    bakePart(b, 'grayWhite', track(octZ(0.074, 0.085, 0.24)), [0, 0, -0.66]);
    bakePart(b, 'blue', track(octZ(0.079, 0.079, 0.028)), [0, 0, -0.775]);

    bakePart(b, 'grayWhite', track(octZ(0.062, 0.070, 0.18)), [0, 0, -0.86]);

    bakePart(b, 'grayWhite', track(octZ(0.104, 0.078, 0.14)), [0, 0, -0.99]);
    bakePart(b, 'black', track(octZ(0.108, 0.100, 0.030)), [0, 0, -1.045]);
    bakePart(b, 'blue', track(octZ(0.056, 0.056, 0.045)), [0, 0, -1.052]);
  });

  const wingPylon = buildMergedTriplet((b, track) => {
    bakePart(b, 'black', track(boxGeo(0.16, 0.08, 0.34)), [0, 0, 0]);
    bakePart(b, 'grayWhite', track(boxGeo(0.08, 0.06, 0.38)), [0, 0.02, -0.02]);
    bakePart(b, 'blue', track(boxGeo(0.18, 0.022, 0.22)), [0, -0.01, -0.02]);
  });

  const scatterPod = buildMergedTriplet((b, track) => {
    bakePart(b, 'black', track(boxGeo(0.14, 0.09, 0.34)), [0, 0, 0]);
    bakePart(b, 'grayWhite', track(boxGeo(0.09, 0.065, 0.38)), [0, 0.035, -0.02]);
    bakePart(b, 'blue', track(cylZ(0.038, 0.046, 0.14, 6)), [0, 0.02, -0.22]);
    bakePart(b, 'blue', track(boxGeo(0.15, 0.026, 0.24)), [0, 0.01, 0.02]);
  });

  return { blackMat, grayWhiteMat, blueMat, stdNose, wingSingle, sniperBarrel, wingPylon, scatterPod };
})();

export function buildWeaponPartGroup(triplet, mats = shipWeaponAssets) {
  const grp = new THREE.Group();
  addPart(grp, triplet.black, mats.blackMat);
  addPart(grp, triplet.grayWhite, mats.grayWhiteMat);
  addPart(grp, triplet.blue, mats.blueMat);
  return grp;
}

export function buildNoseGun(mats = shipWeaponAssets) {
  const gun = new THREE.Group();
  const stdModel = buildWeaponPartGroup(shipWeaponAssets.stdNose, mats);
  const sniperModel = buildWeaponPartGroup(shipWeaponAssets.sniperBarrel, mats);
  sniperModel.visible = false;
  gun.add(stdModel, sniperModel);
  gun.stdModel = stdModel;
  gun.sniperModel = sniperModel;
  return gun;
}

export function buildWingPylon(mats = shipWeaponAssets) {
  return buildWeaponPartGroup(shipWeaponAssets.wingPylon, mats);
}

export function buildWingGun(mats = shipWeaponAssets) {
  const gun = new THREE.Group();
  const singleModel = buildWeaponPartGroup(shipWeaponAssets.wingSingle, mats);
  const sniperModel = buildWeaponPartGroup(shipWeaponAssets.sniperBarrel, mats);
  sniperModel.visible = false;
  gun.add(singleModel, sniperModel);
  gun.singleModel = singleModel;
  gun.sniperModel = sniperModel;
  return gun;
}

const shipModels = {
  standard: buildShipChassis('standard', playerHullMat, shipSkinMaterials),
  boss1: buildShipChassis('boss1', playerHullMat, shipSkinMaterials),
  boss2: buildShipChassis('boss2', playerHullMat, shipSkinMaterials),
  boss3: buildShipChassis('boss3', playerHullMat, shipSkinMaterials),
  boss4: buildShipChassis('boss4', playerHullMat, shipSkinMaterials)
};
for (const [id, entry] of Object.entries(shipModels)) {
  entry.group.visible = id === DEFAULT_SHIP_MODEL_ID;
  shipRoot.add(entry.group);
}
activeThrusterFlames = shipModels[DEFAULT_SHIP_MODEL_ID].flames;

export const gunPivot = buildNoseGun();
gunPivot.position.set(0, -0.06, -2.24);
shipRoot.add(gunPivot);
const wingPylonL = buildWingPylon(), wingPylonR = buildWingPylon();
wingPylonL.position.set(-DUAL_LASER_HALF_OFFSET, -0.03, -0.44);
wingPylonR.position.set(DUAL_LASER_HALF_OFFSET, -0.03, -0.44);
wingPylonL.visible = wingPylonR.visible = false;
shipRoot.add(wingPylonL, wingPylonR);
const wingPylonL2 = buildWingPylon(), wingPylonR2 = buildWingPylon();
wingPylonL2.position.set(-OVERDRIVE_OUTER_OFFSET, -0.02, 0.56);
wingPylonR2.position.set(OVERDRIVE_OUTER_OFFSET, -0.02, 0.56);
wingPylonL2.visible = wingPylonR2.visible = false;
shipRoot.add(wingPylonL2, wingPylonR2);
export const wingGunPivotL = buildWingGun(), wingGunPivotR = buildWingGun();
wingGunPivotL.position.set(-DUAL_LASER_HALF_OFFSET, -0.10, -0.44);
wingGunPivotR.position.set(DUAL_LASER_HALF_OFFSET, -0.10, -0.44);
wingGunPivotL.visible = wingGunPivotR.visible = false;
shipRoot.add(wingGunPivotL, wingGunPivotR);
export const wingGunPivotL2 = buildWingGun(), wingGunPivotR2 = buildWingGun();
wingGunPivotL2.position.set(-OVERDRIVE_OUTER_OFFSET, -0.09, 0.56);
wingGunPivotR2.position.set(OVERDRIVE_OUTER_OFFSET, -0.09, 0.56);
wingGunPivotL2.visible = wingGunPivotR2.visible = false;
shipRoot.add(wingGunPivotL2, wingGunPivotR2);
export const wingGunPivots = [wingGunPivotL, wingGunPivotR, wingGunPivotL2, wingGunPivotR2];

// -----------------------------------------------------------------------------
// 3-Slot Skin Material Updates, Weapon Loadout Sync & Thruster Flame Animation
// -----------------------------------------------------------------------------
let appliedSkinKey = '';

export function applyShipMeshSkins(force = false) {
  const pri = SKIN_BY_ID[playerSkins.equipped.primary] || SKIN_BY_ID[SKIN_DEFAULT_IDS.primary];
  const sec = SKIN_BY_ID[playerSkins.equipped.secondary] || SKIN_BY_ID[SKIN_DEFAULT_IDS.secondary];
  const acc = SKIN_BY_ID[playerSkins.equipped.accent] || SKIN_BY_ID[SKIN_DEFAULT_IDS.accent];
  const modelId = SHIP_MODEL_BY_ID[playerSkins.equippedModel] ? playerSkins.equippedModel : DEFAULT_SHIP_MODEL_ID;
  const key = `${pri.id}|${sec.id}|${acc.id}`;
  activeShipAccentHex = acc.hex;

  for (const [id, entry] of Object.entries(shipModels)) {
    const active = id === modelId;
    entry.group.visible = active;
    if (active) activeThrusterFlames = entry.flames;
  }

  if (playerHullTextures.length && (force || key !== appliedSkinKey)) {
    appliedSkinKey = key;
    const oldTextures = playerHullTextures;
    playerHullTextures = [0, 1, 2, 3].map((t) => buildHullTierTexture(t, pri.css, sec.css, acc.css));
    for (let i = 0; i < oldTextures.length; i++) oldTextures[i].dispose();
    playerHullMat.map = playerHullTextures[currentHullTier] || playerHullTextures[0];
    playerHullMat.emissive.setHex(currentHullTier === 3 ? activeShipAccentHex : 0x000000);
    playerHullMat.needsUpdate = true;
  }
  shipSkinMaterials.trim.color.setHex(pri.hex);
  shipSkinMaterials.dark.color.setHex(sec.hex);
  shipSkinMaterials.glow.color.setHex(acc.hex);
  shipWeaponAssets.grayWhiteMat.color.setHex(pri.hex);
  shipWeaponAssets.blackMat.color.setHex(sec.hex);
  shipWeaponAssets.blueMat.color.setHex(acc.hex);
}

export function syncShipWeaponVisuals(dual, over, sniper) {
  const wingActive = dual || over;

  gunPivot.visible = !wingActive;
  gunPivot.stdModel.visible = !sniper;
  gunPivot.sniperModel.visible = sniper;

  wingPylonL.visible = wingPylonR.visible = wingActive;
  wingGunPivotL.visible = wingGunPivotR.visible = wingActive;
  wingPylonL2.visible = wingPylonR2.visible = over;
  wingGunPivotL2.visible = wingGunPivotR2.visible = over;
  for (let i = 0; i < wingGunPivots.length; i++) {
    wingGunPivots[i].singleModel.visible = !sniper;
    wingGunPivots[i].sniperModel.visible = sniper;
  }
}

export function updateActiveThrusterFlames(elapsed, isBossStop, steeringNow) {
  const thrustScale = (isBossStop ? 0.52 : 0.88) + Math.sin(elapsed * 42) * 0.12 + (steeringNow ? 0.22 : 0);
  const thrustRad = 0.92 + (thrustScale - 0.85) * 0.18;
  for (let i = 0; i < activeThrusterFlames.length; i++) activeThrusterFlames[i].scale.set(thrustRad, thrustRad, thrustScale);
}

export function updateIdleThrusterFlames(elapsed) {
  const idleThrust = 0.85 + Math.sin(elapsed * 32) * 0.12;
  const idleRad = 0.92 + (idleThrust - 0.85) * 0.18;
  for (let i = 0; i < activeThrusterFlames.length; i++) activeThrusterFlames[i].scale.set(idleRad, idleRad, idleThrust);
}

export function updatePreviewThrusterFlames(flames, elapsed) {
  const thrustScale = 0.86 + Math.sin(elapsed * 26) * 0.12;
  const thrustRad = 0.92 + (thrustScale - 0.85) * 0.18;
  for (let i = 0; i < flames.length; i++) flames[i].scale.set(thrustRad, thrustRad, thrustScale);
}

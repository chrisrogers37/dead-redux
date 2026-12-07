import * as THREE from "three";
import { FACING, STAGE } from "./ground.js";
import { mergeStill, mesh } from "./landmarks.js";
import { FLOOR } from "./stage.js";
import { AISLE_HALF, AISLE_STEP, aisleHeight, BOWL, bowlPoint } from "./coliseum-layout.js";

const { center, floor, roof, lowerEnd, crossEnd, upperEnd, galleryWall } = BOWL;
const UP = new THREE.Vector3(0, 1, 0);
const CONCRETE = 0x7b756e;
const AISLE = 0xa1927c;
const RISER = 0x4c4645;
const SEATS = [0x743a31, 0x894438, 0x9b5040, 0x82382d];
const BRASS = 0xc6a373;
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const materials = new Map();

function materialFor(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color }));
  return materials.get(color);
}

function parts(parent, name) {
  const group = new THREE.Group();
  group.name = name;
  parent.add(group);
  return group;
}

function box(group, color, x, y, z, width, height, depth, rotation = 0) {
  const part = mesh(UNIT_BOX, materialFor(color), x, y, z);
  part.scale.set(width, height, depth);
  part.rotation.y = rotation;
  group.add(part);
  return part;
}

function beam(group, color, a, b, width, depth = width) {
  const delta = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
  const part = box(group, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
    width, delta.length(), depth);
  part.quaternion.setFromUnitVectors(UP, delta.normalize());
}

function strip(group, color, inner, outer, from, to, segments) {
  const positions = [];
  const sweep = to - from;
  let a = inner(from), c = outer(from);
  for (let i = 1; i <= segments; i++) {
    const angle = from + sweep * i / segments;
    const b = inner(angle), d = outer(angle);
    positions.push(...a, ...c, ...b, ...b, ...c, ...d);
    a = b;
    c = d;
  }
  addSurface(group, color, positions);
}

function addSurface(group, color, positions) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  group.add(mesh(geo, materialFor(color), 0, 0, 0));
}

const ring = (r, y) => (angle) => bowlPoint(r, angle, y);
const round = (r, y) => (angle) => [r * Math.sin(angle), y, center + r * Math.cos(angle)];
const arc = (group, color, r1, y1, r2, y2, from = 0, to = 2 * Math.PI, segments = 72) =>
  strip(group, color, ring(r1, y1), ring(r2, y2), from, to, segments);

// The original cable roof hung from a perimeter compression ring. Its
// precast ribs meet the steel tension ring, with diaphragms between ribs.
function buildRoof(shell, detail, lights) {
  const height = (radius) => 22 + 8 * (radius / roof) ** 1.6;
  const step = 2 * Math.PI / 48;
  const panelColors = [0x696465, 0x736b68, 0x635e60];
  const radii = [7.6, 16, 26, 37, 46, roof];
  for (let panel = 0; panel < 48; panel++) {
    const angle = panel * step, next = angle + step;
    for (let row = 1; row < radii.length; row++) {
      const inner = radii[row - 1], outer = radii[row];
      strip(shell, panelColors[(row + panel % 2) % 3], round(outer, height(outer)), round(inner, height(inner)), angle, next, 2);
      beam(detail, 0x837971, round(inner, height(inner) - 0.32)(angle), round(outer, height(outer) - 0.32)(angle), 0.49, 0.63);
      if (row < radii.length - 1) {
        beam(detail, 0x484346, round(outer, height(outer) - 0.2)(angle), round(outer, height(outer) - 0.2)(next), 0.28, 0.38);
      }
    }
    if (panel % 2 === 0) {
      const [x, y, z] = round(37, height(37) - 0.75)(angle);
      box(detail, 0x29272c, x, y, z, 0.88, 0.47, 0.77, angle);
      box(lights, 0xb1a290, x, y - 0.25, z, 0.64, 0.04, 0.58, angle);
    }
  }
  strip(shell, 0x3d373b, round(7.6, height(7.6)), round(0, height(7.6)), 0, 2 * Math.PI, 48);
  strip(detail, 0x925248, round(7.65, height(7.6) - 0.85), round(7.65, height(7.6) + 0.15), 0, 2 * Math.PI, 48);
  strip(detail, 0x633d35, round(7.82, height(7.6) - 0.85), round(6.94, height(7.6) - 0.85), 0, 2 * Math.PI, 48);
}

function buildWalls(shell, detail) {
  const segments = 48, step = 2 * Math.PI / segments;
  const cladding = [0x45434a, 0x534b4e, 0x48454a];
  for (let i = 0; i < segments; i++) {
    const a = i * step, b = a + step;
    strip(shell, CONCRETE, round(roof, floor - 0.1), round(roof, 17.7), a, b, 2);
    strip(shell, cladding[i % cladding.length], round(roof, 17.7), round(roof, 29.1), a, b, 2);
    strip(shell, 0x82766d, round(roof, 29.1), round(roof, 30.05), a, b, 2);
    if (i % 2 === 0) {
      // The upper perimeter reads through the concrete X-columns.
      for (const direction of [-1, 1]) {
        beam(detail, 0xa0978e, round(roof - 0.77, 17.65)(a + step * direction),
          round(roof - 0.73, 29.4)(a - step * direction), 0.67, 0.51);
      }
    }
  }
  arc(shell, 0x5e5551, galleryWall, BOWL.upperY, galleryWall, BOWL.upperY + 1.05);
  arc(shell, 0x4a4141, galleryWall, BOWL.upperY + 1.05, galleryWall, 17.7);
  strip(shell, 0x615859, ring(galleryWall, 17.7), round(roof, 17.7), 0, 2 * Math.PI, 96);
}

function seatRows(terraces, chairs, start, end, from, to, section, compact) {
  const rows = 7;
  const step = (end - start) / rows;
  const chairCount = compact ? 8 : 12;
  const chairWidth = compact ? 0.78 : 0.6;
  for (let row = 0; row < rows; row++) {
    const r0 = start + row * step, r1 = r0 + step;
    const top = aisleHeight(r0 + step * 0.5);
    const below = row === 0 ? aisleHeight(r0) : aisleHeight(r0 - step * 0.5);
    arc(terraces, RISER, r0, below, r0, top, from, to, 5);
    arc(terraces, row % 2 ? 0x726963 : CONCRETE, r0, top, r1, top, from, to, 5);
    if (row === rows - 1) arc(terraces, RISER, r1, top, r1, aisleHeight(end), from, to, 5);
    for (const [angle, reverse] of [[from, false], [to, true]]) {
      const a = bowlPoint(r0, angle, top);
      const b = bowlPoint(r0, angle, aisleHeight(r0));
      const c = bowlPoint(r1, angle, aisleHeight(r1));
      const d = bowlPoint(r1, angle, top);
      // Close the exposed side of each tier beside the sloping aisle.
      addSurface(terraces, RISER, (reverse ? [b, a, d, b, d, c] : [a, b, d, d, b, c]).flat());
    }

    for (let n = 0; n < chairCount; n++) {
      const angle = from + (to - from) * (n + 0.5) / chairCount;
      const [x, , z] = bowlPoint(r0 + step * 0.62, angle, 0);
      const color = SEATS[(section + (n % 5 === 0 ? 1 : 0)) % SEATS.length];
      box(chairs, color, x, top + 0.41, z, chairWidth, 0.52, 0.13, angle);
      box(chairs, 0x63352d, x - 0.17 * Math.sin(angle), top + 0.22, z - 0.17 * Math.cos(angle),
        chairWidth, 0.12, 0.37, angle);
    }
  }
}

function buildBowl(shell, detail, lights, compact) {
  arc(shell, 0x474245, 0, floor, 1, floor);
  arc(shell, AISLE, lowerEnd, BOWL.midY, crossEnd, BOWL.midY);
  arc(shell, AISLE, upperEnd, BOWL.upperY, galleryWall, BOWL.upperY);
  for (let i = 0; i < 12; i++) {
    const a = i * AISLE_STEP;
    const left = a - AISLE_HALF, right = a + AISLE_HALF;
    for (const [lo, hi] of [[1, lowerEnd], [crossEnd, upperEnd]]) {
      arc(shell, AISLE, lo, aisleHeight(lo), hi, aisleHeight(hi), left, right, 4);
      seatRows(shell, detail, lo, hi, right, a + AISLE_STEP - AISLE_HALF, i, compact);
      for (const edge of [left - 0.014, right + 0.014]) {
        beam(detail, 0x423a39, bowlPoint(lo + 0.016, edge, aisleHeight(lo + 0.016) + 0.71),
          bowlPoint(hi - 0.016, edge, aisleHeight(hi - 0.016) + 0.71), 0.07);
        for (let post = 1; post <= 4; post++) {
          const radius = lo + (hi - lo) * post / 5;
          const height = aisleHeight(radius);
          const [x, , z] = bowlPoint(radius, edge, height);
          box(detail, 0x4b423d, x, height + 0.35, z, 0.075, 0.7, 0.075);
          box(lights, BRASS, x, height + 0.052, z, 0.16, 0.075, 0.18);
        }
      }
    }
    for (const r of [1.025, 1.105, 1.19, 1.355, 1.43, 1.505, 1.555]) {
      arc(lights, BRASS, r, aisleHeight(r) + 0.017, r + 0.004, aisleHeight(r + 0.004) + 0.017,
        left + 0.012, right - 0.012, 4);
    }
    const [x, , z] = bowlPoint(galleryWall - 0.001, a, BOWL.upperY);
    box(detail, 0x302b2d, x, BOWL.upperY + 1.0, z, 3.9, 2, 0.045, a);
    box(lights, 0x87a080, x - 0.045 * Math.sin(a), BOWL.upperY + 2.2, z - 0.045 * Math.cos(a),
      0.64, 0.19, 0.12, a);
  }
  // Taped lanes lead from the lowest aisle into the general-admission floor.
  for (const side of [-1, 1]) {
    box(detail, 0x997855, side * 2.45, floor + 0.012, 26, 0.08, 0.02, 31.5);
    box(detail, 0x997855, side * 4.1, floor + 0.012, 40.95, 3.35, 0.02, 0.075);
  }
}

export function buildColiseumRoom(scene, { phone, tier }) {
  const room = parts(scene, "oakland-coliseum-arena");
  room.position.set(STAGE[0], 0, STAGE[1]);
  room.rotation.y = FACING;
  const shell = parts(room, "concrete-bowl");
  const detail = parts(room, "radial-ribs-and-seats");
  const lights = parts(room, "steady-aisle-lights");
  buildRoof(shell, detail, lights);
  buildWalls(shell, detail);
  buildBowl(shell, detail, lights, phone || tier === "tv");
  for (const group of [shell, detail, lights]) {
    mergeStill(group);
    const batch = group.children[0];
    batch.material = batch.material.clone();
    batch.material.emissive.setHex(group === lights ? 0x69543b : 0x181719);
  }
  return { shade() {} };
}

export function buildColiseumStage(still, { era }) {
  const late = era === "stadium";
  const trim = late ? 0x4c403f : 0x634641;
  box(still, 0x383235, 0, FLOOR / 2, 0.4, 24, FLOOR, 12.5);
  box(still, 0x776057, 0, FLOOR - 0.12, 6.69, 23.9, 0.14, 0.17);
  box(still, 0x332831, 0, 4.55, -5.5, 23.6, 8.55, 0.3);
  box(still, trim, 0, 8.92, -5.3, 26.6, 0.42, 0.64);
  for (const sign of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const x = sign * (9.85 + (k % 2) * 2.2);
      const y = 2.38 + Math.floor(k / 2) * 1.36;
      box(still, 0x292427, x, y, -2.05, 2.12, 1.28, 1.55);
      box(still, k < 2 ? trim : 0x534948, x, y, -1.23, 1.83, 1.04, 0.12);
    }
    for (let k = 0; k < 3; k++) {
      const y = 5.5 + k * 0.84;
      box(still, 0x30292e, sign * 13.7, y, 1.4 + 0.15 * k, 1.57, 0.76, 1.07, sign * 0.26);
    }
  }
}

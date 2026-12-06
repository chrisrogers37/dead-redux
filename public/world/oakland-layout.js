import { FACING, SHELF_Y, STAGE } from "./ground.js";

export const ROOM = {
  half: 29, front: -8, back: 69, eave: 18.2, ridge: 26,
  floor: SHELF_Y, balcony: 8.9, rampIn: 20, rampOut: 27,
  rampFoot: 27, rampTop: 56,
};

const { half, front, back, eave, ridge, floor, balcony, rampIn, rampOut, rampFoot, rampTop } = ROOM;
const sin = Math.sin(FACING), cos = Math.cos(FACING);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const local = { side: 0, depth: 0 };
const EPS = 1e-8;

export function oaklandPoint(side, depth, out = { x: 0, z: 0 }) {
  out.x = STAGE[0] + side * cos + depth * sin;
  out.z = STAGE[1] - side * sin + depth * cos;
  return out;
}

export function oaklandCoordinates(x, z, out = { side: 0, depth: 0 }) {
  const dx = x - STAGE[0], dz = z - STAGE[1];
  out.side = dx * cos - dz * sin;
  out.depth = dx * sin + dz * cos;
  return out;
}

export function roofHeight(side) {
  return ridge - (ridge - eave) * Math.abs(side) / half;
}

export function rampHeight(depth) {
  return floor + (balcony - floor) * clamp((depth - rampFoot) / (rampTop - rampFoot), 0, 1);
}

export function oaklandHeight(x, z) {
  const { side, depth } = oaklandCoordinates(x, z, local);
  if (depth >= rampTop - EPS) return balcony;
  return Math.abs(side) >= rampIn - EPS ? rampHeight(depth) : floor;
}

// The balcony and each ramp open into the level cross aisle at their ends.
// Keep the walker's center away from the railing and steep faces.
const walkZones = [
  [0, front + 2, rampOut - 1.5, rampFoot - 1.5],
  [0, rampFoot - 1.5, rampIn - 1.7, rampTop - 1.7],
  [rampIn + 1.45, rampFoot - 1.5, rampOut - 1.45, rampTop + 1.7],
  [0, rampTop + 1.7, rampOut - 1.45, 63.1],
];

export function oaklandWalks(x, z, margin = 0) {
  const { side, depth } = oaklandCoordinates(x, z, local);
  const width = Math.abs(side);
  return walkZones.some(([left, near, right, far]) =>
    (left === 0 || width >= left + margin - EPS) && width <= right - margin + EPS &&
    depth >= near + margin - EPS && depth <= far - margin + EPS);
}

export function confineOakland(point) {
  if (oaklandWalks(point.x, point.z)) return;
  const { side, depth } = local;
  const width = Math.abs(side);
  let distance = Infinity;
  for (const [left, near, right, far] of walkZones) {
    const a = clamp(width, left, right), b = clamp(depth, near, far);
    const d = (a - width) ** 2 + (b - depth) ** 2;
    if (d >= distance) continue;
    distance = d;
    oaklandPoint(side < 0 ? -a : a, b, point);
  }
}

export function oaklandPose(side, depth, targetSide, targetDepth, pitch) {
  const dx = side - targetSide, dz = depth - targetDepth;
  return { ...oaklandPoint(side, depth), heading: FACING + Math.atan2(dx, dz), pitch };
}

export const ENTRY = oaklandPose(9, 44, -3, 0, 0.16);

// Set 1 crosses the crowd, then the path rises to the balcony for the
// second set, crosses the far end and returns down the opposite ramp.
export const LOOP = [
  [0, 16], [13, 17], [20, 19], [23.5, 23], [23.5, 29], [23.5, 42],
  [23.5, 56], [23.5, 60], [20, 62], [10, 62], [0, 62],
  [-12, 62], [-20, 62], [-23.5, 60], [-23.5, 55], [-23.5, 41],
  [-23.5, 27], [-23.5, 23], [-20, 19], [-13, 17],
].map(([side, depth]) => {
  const { x, z } = oaklandPoint(side, depth);
  return [x, z];
});

/** @type {[number, number, number]} */
export const PINS = [8, 10, 14];

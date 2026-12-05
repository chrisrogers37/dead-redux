import { FACING, SHELF_Y, STAGE } from "./ground.js";

export const WINTERLAND = Object.freeze({
  wallHalfWidth: 32,
  wallFront: -12,
  wallBack: 76,
  floorY: SHELF_Y,
  galleryY: 11.3,
  roofY: 24,
  aisleStart: 43,
  galleryStart: 61,
  walkHalfWidth: 29,
  walkFront: -6,
  walkBack: 73,
  floorBack: 53,
  floorHalfWidth: 17,
  aisleInside: 20,
});

const {
  floorY, galleryY, aisleStart, galleryStart, walkHalfWidth, walkFront,
  walkBack, floorBack, floorHalfWidth, aisleInside,
} = WINTERLAND;
const sin = Math.sin(FACING);
const cos = Math.cos(FACING);
const EPSILON = 1e-9;
const local = { side: 0, depth: 0 };
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function winterlandPoint(side, depth, out = { x: 0, z: 0 }) {
  out.x = STAGE[0] + side * cos + depth * sin;
  out.z = STAGE[1] - side * sin + depth * cos;
  return out;
}

export function winterlandCoordinates(x, z, out = { side: 0, depth: 0 }) {
  const dx = x - STAGE[0];
  const dz = z - STAGE[1];
  out.side = dx * cos - dz * sin;
  out.depth = dx * sin + dz * cos;
  return out;
}

export function winterlandHeight(x, z) {
  const { side, depth } = winterlandCoordinates(x, z, local);
  if (depth >= galleryStart - EPSILON) return galleryY;
  if (Math.abs(side) < aisleInside - EPSILON) return floorY;
  const rise = clamp((depth - aisleStart) / (galleryStart - aisleStart), 0, 1);
  return floorY + rise * (galleryY - floorY);
}

function inside(side, depth) {
  const width = Math.abs(side);
  if (width > walkHalfWidth + EPSILON || depth < walkFront - EPSILON || depth > walkBack + EPSILON) return false;
  return depth <= aisleStart + EPSILON || depth >= galleryStart - EPSILON ||
    width >= aisleInside - EPSILON || (width <= floorHalfWidth + EPSILON && depth <= floorBack + EPSILON);
}

// Trace half of the perimeter, including the opening between the aisles and the rear floor.
const edges = [
  [0, walkFront, walkHalfWidth, walkFront],
  [walkHalfWidth, walkFront, walkHalfWidth, walkBack],
  [0, walkBack, walkHalfWidth, walkBack],
  [floorHalfWidth, aisleStart, aisleInside, aisleStart],
  [floorHalfWidth, aisleStart, floorHalfWidth, floorBack],
  [0, floorBack, floorHalfWidth, floorBack],
  [aisleInside, aisleStart, aisleInside, galleryStart],
  [0, galleryStart, aisleInside, galleryStart],
];

function nearestEdge(side, depth, destination = null) {
  const width = Math.abs(side);
  let distance = Infinity;
  let bestSide = 0, bestDepth = 0;
  for (const [minSide, minDepth, maxSide, maxDepth] of edges) {
    const s = clamp(width, minSide, maxSide);
    const d = clamp(depth, minDepth, maxDepth);
    const gap = (width - s) ** 2 + (depth - d) ** 2;
    if (gap >= distance) continue;
    distance = gap;
    bestSide = s;
    bestDepth = d;
  }
  if (destination) winterlandPoint(side < 0 ? -bestSide : bestSide, bestDepth, destination);
  return distance;
}

export function winterlandWalks(x, z, margin = 0) {
  const { side, depth } = winterlandCoordinates(x, z, local);
  return inside(side, depth) && (margin <= 0 || nearestEdge(side, depth) >= Math.max(0, margin - EPSILON) ** 2);
}

/**
 * @template {{ x: number, z: number }} Point
 * @param {Point} p
 * @returns {Point}
 */
export function confineWinterland(p) {
  const { side, depth } = winterlandCoordinates(p.x, p.z, local);
  if (!inside(side, depth)) nearestEdge(side, depth, p);
  return p;
}

// Keep the walker's center back from rails, without closing either entrance to a ramp.
const WALK_CLEARANCE = 1.8;
const walkSide = walkHalfWidth - WALK_CLEARANCE;
const rampSide = aisleInside + WALK_CLEARANCE;
const rampFront = aisleStart - WALK_CLEARANCE;
const rampBack = galleryStart + WALK_CLEARANCE;
const walkCenter = [
  [0, walkFront + WALK_CLEARANCE, walkSide, rampFront],
  [0, rampFront, floorHalfWidth - WALK_CLEARANCE, floorBack - WALK_CLEARANCE],
  [rampSide, rampFront, walkSide, rampBack],
  [0, rampBack, walkSide, walkBack - WALK_CLEARANCE],
];

export function winterlandWalkerFits(x, z) {
  const { side, depth } = winterlandCoordinates(x, z, local);
  const width = Math.abs(side);
  for (const [left, front, right, back] of walkCenter) {
    if (width >= left - EPSILON && width <= right + EPSILON && depth >= front - EPSILON && depth <= back + EPSILON) return true;
  }
  return false;
}

/** @param {{ x: number, z: number }} p */
export function confineWinterlandWalker(p) {
  if (winterlandWalkerFits(p.x, p.z)) return;
  const { side, depth } = local;
  const width = Math.abs(side);
  let distance = Infinity;
  let bestSide = 0, bestDepth = 0;
  for (const [left, front, right, back] of walkCenter) {
    const s = clamp(width, left, right), d = clamp(depth, front, back);
    const gap = (width - s) ** 2 + (depth - d) ** 2;
    if (gap >= distance) continue;
    distance = gap;
    bestSide = s;
    bestDepth = d;
  }
  winterlandPoint(side < 0 ? -bestSide : bestSide, bestDepth, p);
}

export const WINTERLAND_ENTRY = Object.freeze({
  ...winterlandPoint(0, 41),
  heading: FACING,
  pitch: 0,
});

// Start on the floor, climb the positive-side aisle, cross the gallery, and descend the opposite aisle.
export const WINTERLAND_LOOP = [
  [0, 23], [14, 23], [22, 26], [24.5, 34],
  [24.5, 43], [24.5, 52], [24.5, 61], [24.5, 65],
  [22.5, 68], [16, 68], [0, 68], [-16, 68], [-22.5, 68],
  [-24.5, 65], [-24.5, 61], [-24.5, 52], [-24.5, 43],
  [-24.5, 34], [-22, 26], [-14, 23],
].map(([side, depth]) => {
  const { x, z } = winterlandPoint(side, depth);
  return [x, z];
});

/**
 * Set 2, Drums, and Space in ride order.
 * @type {[number, number, number]}
 */
export const WINTERLAND_PINS = [10, 12, 17];

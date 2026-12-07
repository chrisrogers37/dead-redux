import { FACING, SHELF_Y, STAGE } from "./ground.js";

export const BOWL = {
  center: 23, halfWidth: 24, halfLength: 31, floor: SHELF_Y,
  roof: 54.5, lowerEnd: 1.22, crossEnd: 1.33, upperEnd: 1.58, rim: 1.67,
  midY: SHELF_Y + 4.6, upperY: SHELF_Y + 10.6,
};
export const AISLE_STEP = Math.PI / 6;
export const AISLE_HALF = 0.109;

const { center, halfWidth, halfLength, floor, lowerEnd, crossEnd, upperEnd, rim, midY, upperY } = BOWL;
const sin = Math.sin(FACING), cos = Math.cos(FACING);
const sample = { angle: 0, radius: 0 };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const aisleOffset = (angle) => angle - AISLE_STEP * Math.round(angle / AISLE_STEP);

export function bowlPoint(radius, angle, y) {
  return [halfWidth * radius * Math.sin(angle), y, center + halfLength * radius * Math.cos(angle)];
}

export function worldPoint(side, depth, out = { x: 0, z: 0 }) {
  out.x = STAGE[0] + side * cos + depth * sin;
  out.z = STAGE[1] - side * sin + depth * cos;
  return out;
}

export function bowlCoordinates(x, z, out = { angle: 0, radius: 0 }) {
  const dx = x - STAGE[0], dz = z - STAGE[1];
  const side = (dx * cos - dz * sin) / halfWidth;
  const depth = (dx * sin + dz * cos - center) / halfLength;
  out.radius = Math.hypot(side, depth);
  out.angle = Math.atan2(side, depth);
  return out;
}

export function aisleHeight(radius) {
  const lower = clamp((radius - 1) / (lowerEnd - 1), 0, 1);
  const upper = clamp((radius - crossEnd) / (upperEnd - crossEnd), 0, 1);
  return floor + (midY - floor) * lower + (upperY - midY) * upper;
}

export function coliseumHeight(x, z) {
  return aisleHeight(bowlCoordinates(x, z, sample).radius);
}

// The bowl has a level floor, a cross aisle between banks of seats, and a
// level upper gallery. Wedge-shaped radial aisles connect all three.
const walkRim = rim - 0.019;
const aisleWalkHalf = AISLE_HALF - 0.026;
const walkTolerance = 1e-9;
const walkBands = [[0, 0.977], [lowerEnd + 0.014, crossEnd - 0.014], [upperEnd + 0.014, walkRim]];

function walksAt(radius, offset) {
  return walkBands.some(([lo, hi]) => radius >= lo - walkTolerance && radius <= hi + walkTolerance) ||
    (radius <= walkRim + walkTolerance && Math.abs(offset) <= aisleWalkHalf + walkTolerance);
}

export function coliseumWalks(x, z) {
  const { radius, angle } = bowlCoordinates(x, z, sample);
  return walksAt(radius, aisleOffset(angle));
}

export function confineColiseum(point) {
  const { radius, angle } = bowlCoordinates(point.x, point.z, sample);
  const offset = aisleOffset(angle);
  if (walksAt(radius, offset)) return;
  const candidates = walkBands.map(([lo, hi]) => [clamp(radius, lo, hi), angle]);
  candidates.push([Math.min(radius, walkRim), angle - offset + clamp(offset, -aisleWalkHalf, aisleWalkHalf)]);
  let nearest = Infinity;
  const position = { x: 0, z: 0 };
  const sourceX = point.x, sourceZ = point.z;
  for (const [r, a] of candidates) {
    const [side, , depth] = bowlPoint(r, a, 0);
    worldPoint(side, depth, position);
    const distance = (position.x - sourceX) ** 2 + (position.z - sourceZ) ** 2;
    if (distance < nearest) {
      nearest = distance;
      point.x = position.x;
      point.z = position.z;
    }
  }
}

export function bowlPose(radius, angle, targetSide, targetDepth, pitch) {
  const [side, , depth] = bowlPoint(radius, angle, 0);
  return { ...worldPoint(side, depth),
    heading: FACING + Math.atan2(side - targetSide, depth - targetDepth), pitch };
}

export const ENTRY = bowlPose(1.59, 0, 0, 0, -0.19);

// The first set crosses the floor and climbs house right. The second set
// opens in the gallery, goes around the bowl and comes down house left.
const polar = (radius, angle) => {
  const [side, , depth] = bowlPoint(radius, angle, 0);
  return [side, depth];
};

export const LOOP = [
  [0, 15], [12, 15], [18, 23], [19.7, 34], [21.4, 39],
  ...[1.14, 1.26, 1.42, 1.57, 1.621].map((r) => polar(r, 2 * AISLE_STEP)),
  ...[0.91, 0.72, 0.49, 0.26, 0, -0.26, -0.49, -0.72, -0.91].map((a) => polar(1.622, a)),
  ...[1.621, 1.57, 1.42, 1.26, 1.14].map((r) => polar(r, -2 * AISLE_STEP)),
  [-21.4, 39], [-19.7, 34], [-18, 23], [-12, 15],
].map(([side, depth]) => {
  const { x, z } = worldPoint(side, depth);
  return [x, z];
});

/** @type {[number, number, number]} */
export const PINS = [10, 14, 19];

import { FACING, SHELF_Y, STAGE } from "./ground.js";

export const BOWL = {
  center: 23, halfWidth: 24, halfLength: 31, floor: SHELF_Y,
  roof: 54.5, lowerEnd: 1.20, crossEnd: 1.36, upperEnd: 1.55,
  galleryWall: 1.755,
  midY: SHELF_Y + 4.6, upperY: SHELF_Y + 10.6,
};
export const AISLE_STEP = Math.PI / 6;
export const AISLE_HALF = 0.122;

const { center, halfWidth, halfLength, floor, lowerEnd, crossEnd, upperEnd, midY, upperY } = BOWL;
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
// Recess the solid wall behind the walk stop and keep the paws clear of
// the handrails. Distances are largest on the long side of the ellipse.
export const WALK_RIM = 1.632;
export const AISLE_WALK_HALF = 0.060;
const walkTolerance = 1e-9;
// Inset the walker's center from every seating riser by at least 1.64 m,
// using the ellipse's shortest axis to keep that clearance around the bowl.
const treadClearance = 1.64 / halfWidth;
const walkBands = [
  [0, 1 - treadClearance], [lowerEnd + treadClearance, crossEnd - treadClearance],
  [upperEnd + treadClearance, WALK_RIM],
];

function walksAt(radius, offset) {
  return walkBands.some(([lo, hi]) => radius >= lo - walkTolerance && radius <= hi + walkTolerance) ||
    (radius <= WALK_RIM + walkTolerance && Math.abs(offset) <= AISLE_WALK_HALF + walkTolerance);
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
  candidates.push([Math.min(radius, WALK_RIM), angle - offset + clamp(offset, -AISLE_WALK_HALF, AISLE_WALK_HALF)]);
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

export const ENTRY = bowlPose(1.625, 0, 0, 0, -0.19);

// The first set climbs house right. The second set circles the gallery
// and comes down house left. The link across the floor runs behind the
// standing crowd so the bears at the opener leave the band's sightline clear.
const polar = (radius, angle) => {
  const [side, , depth] = bowlPoint(radius, angle, 0);
  return [side, depth];
};

export const LOOP = [
  [11, 17], [16, 16], [20, 21], [20, 30],
  ...[0.90, 0.985, 1.055, 1.14, 1.26, 1.42, 1.57, 1.621].map((r) => polar(r, 2 * AISLE_STEP)),
  ...[0.91, 0.72, 0.49, 0.26, 0, -0.26, -0.49, -0.72, -0.91].map((a) => polar(1.622, a)),
  ...[1.621, 1.57, 1.42, 1.26, 1.14, 1.055, 0.985, 0.90].map((r) => polar(r, -2 * AISLE_STEP)),
  [-15, 41], [-10, 46], [0, 48], [10, 46], [15, 41], [15, 32], [13, 24],
].map(([side, depth]) => {
  const { x, z } = worldPoint(side, depth);
  return [x, z];
});

/** @type {[number, number, number]} */
export const PINS = [12, 16, 20];

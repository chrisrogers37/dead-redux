import { STAGE } from "./ground.js";

const stageDistance = Math.hypot(...STAGE);
const depthX = STAGE[0] / stageDistance;
const depthZ = STAGE[1] / stageDistance;
const centerDistance = stageDistance - 39;

export const GARDEN = Object.freeze({
  center: Object.freeze({ x: depthX * centerDistance, z: depthZ * centerDistance }),
  floorY: 2.5,
  concourseY: 10.5,
  floorRadius: 50,
  concourseStart: 64,
  walkRadius: 72,
  wallRadius: 76,
  ceilingY: 35,
  rampAngle: 1.9,
  rampHalfWidth: 0.36,
});

const { center, floorY, concourseY, floorRadius, concourseStart, walkRadius, rampAngle, rampHalfWidth } = GARDEN;
const frontEdge = rampAngle - rampHalfWidth;
const rearEdge = rampAngle + rampHalfWidth;
const EPSILON = 1e-9;

export function gardenPoint(side, depth) {
  return {
    x: center.x + side * depthZ + depth * depthX,
    z: center.z - side * depthX + depth * depthZ,
  };
}

function sideOf(dx, dz) { return dx * depthZ - dz * depthX; }
function depthOf(dx, dz) { return dx * depthX + dz * depthZ; }

export function gardenCoordinates(x, z) {
  const dx = x - center.x;
  const dz = z - center.z;
  return { side: sideOf(dx, dz), depth: depthOf(dx, dz) };
}

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function gardenHeight(x, z) {
  const radius = Math.hypot(x - center.x, z - center.z);
  const slope = clamp((radius - floorRadius) / (concourseStart - floorRadius), 0, 1);
  return floorY + slope * (concourseY - floorY);
}

// The walkable region is symmetric, so one half of its perimeter describes both.
const arcs = [
  [floorRadius, 0, frontEdge],
  [floorRadius, rearEdge, Math.PI],
  [concourseStart, rearEdge, Math.PI],
  [walkRadius, frontEdge, Math.PI],
];
const edges = [
  [frontEdge, floorRadius, walkRadius],
  [rearEdge, floorRadius, concourseStart],
].map(([angle, inner, outer]) => ({ sin: Math.sin(angle), cos: Math.cos(angle), inner, outer }));

function inside(radius, angle) {
  if (radius <= floorRadius + EPSILON) return true;
  if (radius > walkRadius + EPSILON || angle < frontEdge - EPSILON) return false;
  return radius >= concourseStart - EPSILON || angle <= rearEdge + EPSILON;
}

// Find the closest perimeter point. With a destination, also project onto it.
function boundaryDistanceSquared(side, depth, angle, destination = null) {
  const foldedSide = Math.abs(side);
  let best = Infinity;
  let bestSide = 0;
  let bestDepth = 0;

  for (const [radius, start, end] of arcs) {
    const bearing = clamp(angle, start, end);
    const s = radius * Math.sin(bearing);
    const d = radius * Math.cos(bearing);
    const distance = (s - foldedSide) ** 2 + (d - depth) ** 2;
    if (distance < best) {
      best = distance;
      bestSide = s;
      bestDepth = d;
    }
  }
  for (const { sin, cos, inner, outer } of edges) {
    const radius = clamp(foldedSide * sin + depth * cos, inner, outer);
    const s = radius * sin;
    const d = radius * cos;
    const distance = (s - foldedSide) ** 2 + (d - depth) ** 2;
    if (distance < best) {
      best = distance;
      bestSide = s;
      bestDepth = d;
    }
  }

  if (destination) {
    if (side < 0) bestSide = -bestSide;
    destination.x = center.x + bestSide * depthZ + bestDepth * depthX;
    destination.z = center.z - bestSide * depthX + bestDepth * depthZ;
  }
  return best;
}

export function gardenWalks(x, z, margin = 0) {
  const dx = x - center.x;
  const dz = z - center.z;
  const radius = Math.hypot(dx, dz);
  if (radius + margin <= floorRadius) return true;
  const side = sideOf(dx, dz);
  const depth = depthOf(dx, dz);
  const angle = Math.atan2(Math.abs(side), depth);
  return inside(radius, angle) && (margin <= 0 || boundaryDistanceSquared(side, depth, angle) >= margin ** 2);
}

/**
 * @template {{ x: number, z: number }} Point
 * @param {Point} p
 * @returns {Point}
 */
export function confineGarden(p) {
  const dx = p.x - center.x;
  const dz = p.z - center.z;
  const radius = Math.hypot(dx, dz);
  if (radius <= floorRadius) return p;
  const side = sideOf(dx, dz);
  const depth = depthOf(dx, dz);
  const angle = Math.atan2(Math.abs(side), depth);
  if (!inside(radius, angle)) boundaryDistanceSquared(side, depth, angle, p);
  return p;
}

const polar = (radius, angle) => [radius * Math.sin(angle), radius * Math.cos(angle)];

export const GARDEN_LOOP = [
  [0, -16], [17, -15], [35, -13],
  polar(47, rampAngle), polar(56, rampAngle), polar(65, rampAngle),
  polar(68, 2.15), polar(68, 2.47), polar(68, 2.80),
  polar(68, Math.PI), polar(68, -2.80), polar(68, -2.47), polar(68, -2.15),
  polar(65, -rampAngle), polar(56, -rampAngle), polar(47, -rampAngle),
  [-35, -13], [-17, -15],
].map(([side, depth]) => {
  const { x, z } = gardenPoint(side, depth);
  return [x, z];
});

/** @type {[number, number, number]} */
export const GARDEN_PINS = [7, 9, 11];

export const GARDEN_ENTRY = Object.freeze({
  ...gardenPoint(8, -35),
  heading: Math.atan2(-depthX, -depthZ),
  pitch: 0.25,
});

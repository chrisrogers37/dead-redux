import { FACING, SHELF_Y, STAGE } from "./ground.js";

export const AISLES = [-1.11, -0.57, 0, 0.57, 1.11];
export const BANKS = [[27, 42], [48, 63]];
export const AISLE_HALF = 4.5;
export const CANOPY_CLEARANCE = 13.2;
export const WALK_ANGLE = 1.25;
export const WALK_BACK = 124;
const WALK_FRONT = 24;
const WING_CLEARANCE = 21;
const CENTER_DEPTH = -12;
const sin = Math.sin(FACING);
const cos = Math.cos(FACING);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The seating arcs share a centre just behind the stage.
export function shorelinePoint(side, depth) {
  return { x: STAGE[0] + side * cos + depth * sin, z: STAGE[1] - side * sin + depth * cos };
}

export function shorelinePolar(radius, angle) {
  return shorelinePoint(radius * Math.sin(angle), CENTER_DEPTH + radius * Math.cos(angle));
}

export function shorelineCoordinates(x, z, out = { radius: 0, angle: 0 }) {
  const dx = x - STAGE[0], dz = z - STAGE[1];
  const side = dx * cos - dz * sin, depth = dx * sin + dz * cos - CENTER_DEPTH;
  out.radius = Math.hypot(side, depth);
  out.angle = Math.atan2(side, depth);
  return out;
}

export function aisleDistance(radius, angle) {
  let nearest = Infinity;
  for (const aisle of AISLES) nearest = Math.min(nearest, Math.abs(angle - aisle));
  return radius * Math.sin(nearest);
}

// Both long ramps and the cross-concourses meet the grass without steps.
export const GRADE = [
  [0, 0], [24, 0], [27, 0.12], [42, 4.35], [48, 4.64],
  [63, 9.2], [69, 9.5], [104, 20.9], [124, 25.5], [144, 25.5], [181, 3.0],
];

export function gradeAt(radius, angle) {
  let rise = GRADE.at(-1)[1];
  for (let i = 1; i < GRADE.length; i++) {
    const [end, top] = GRADE[i];
    if (radius > end) continue;
    const [start, bottom] = GRADE[i - 1];
    rise = bottom + (top - bottom) * (radius - start) / (end - start);
    break;
  }
  // Form shallow earth shoulders beyond both ends of the seating fan.
  const shoulder = clamp((Math.abs(angle) - 1.18) / 0.25, 0, 1);
  const bank = shoulder * shoulder * (3 - 2 * shoulder);
  const end = 1 - clamp((radius - WALK_BACK) / 55, 0, 1);
  return SHELF_Y + rise * (1 - bank * 0.78) + bank * end * (4 * clamp((radius - 20) / 20, 0, 1));
}

const local = { radius: 0, angle: 0 };
export function shorelineHeight(x, z) {
  const { radius, angle } = shorelineCoordinates(x, z, local);
  return gradeAt(radius, angle);
}

function seatBank(radius) {
  return BANKS.find(([from, to]) => radius > from + 1e-8 && radius < to - 1e-8);
}

export function shorelineWalks(x, z, margin = 0) {
  const { radius, angle } = shorelineCoordinates(x, z, local);
  const inFan = radius >= WALK_FRONT + margin - 1e-8 && radius <= WALK_BACK - margin + 1e-8 &&
    Math.abs(angle) <= WALK_ANGLE - margin / radius + 1e-8 &&
    radius * Math.cos(angle) >= WING_CLEARANCE + margin - 1e-8;
  if (!inFan) return false;
  const bank = seatBank(radius);
  return !bank || aisleDistance(radius, angle) <= AISLE_HALF - margin + 1e-8;
}

const angleEdge = (radius) => Math.min(WALK_ANGLE, Math.acos(WING_CLEARANCE / radius));

export function confineShoreline(point) {
  const start = shorelineCoordinates(point.x, point.z, local);
  let radius = clamp(start.radius, WALK_FRONT, WALK_BACK);
  const limit = angleEdge(radius);
  let angle = clamp(start.angle, -limit, limit);
  const bank = seatBank(radius);
  if (bank && aisleDistance(radius, angle) > AISLE_HALF) {
    const [front, back] = bank;
    const passage = Math.asin(AISLE_HALF / radius);
    let near = angle;
    let closest = Infinity;
    for (const aisle of AISLES) {
      const edge = clamp(angle, aisle - passage, aisle + passage);
      if (Math.abs(edge) > limit) continue;
      const distance = Math.abs(edge - angle);
      if (distance < closest) { near = edge; closest = distance; }
    }
    const edge = radius - front < back - radius && Math.abs(angle) <= angleEdge(front) ? front : back;
    if (Math.abs(edge - radius) <= closest * radius) radius = edge;
    else angle = near;
  }
  Object.assign(point, shorelinePolar(radius, angle));
}

export function facingShoreline(radius, angle, pitch) {
  const point = shorelinePolar(radius, angle);
  return { ...point, heading: Math.atan2(point.x - STAGE[0], point.z - STAGE[1]), pitch };
}

// Look down the central aisle, with space to see both peaks on a portrait display.
export const SHORELINE_ENTRY = facingShoreline(118, 0, -0.08);

// An outer ramp descends from the lawn, then the crosswalk and the opposite ramp
// bring the bears back uphill. They cross behind the arrival so the central
// descent stays clear. Pins put set two by the stage and Drums/Space opposite.
const ROUTE = [
  [107, 0.47], [101, 0.53], [94, 0.57], [84, 0.57], [69, 0.57], [55, 0.57],
  [46, 0.57], [34, 0.57], [26, 0.57], [25.6, 0.31], [25.6, 0],
  [25.6, -0.31], [26, -0.57], [34, -0.57], [46, -0.57], [55, -0.57],
  [69, -0.57], [84, -0.57], [99, -0.52], [113, -0.43],
  [121, -0.24], [123, 0], [121, 0.24], [115, 0.37],
];

export const SHORELINE_LOOP = ROUTE.map(([r, a]) => {
  const { x, z } = shorelinePolar(r, a);
  return [x, z];
});

/** @type {[number, number, number]} */
export const SHORELINE_PINS = [10, 13, 15];

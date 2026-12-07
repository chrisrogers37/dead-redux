import { FACING, STAGE } from "./ground.js";
import { buildColiseumRoom, buildColiseumStage } from "./coliseum-interior.js";
import {
  AISLE_STEP, BOWL, bowlCoordinates, bowlPose, coliseumHeight, coliseumWalks, confineColiseum, ENTRY, LOOP, PINS, worldPoint,
} from "./coliseum-layout.js";
import { keepOuts } from "./seats.js";
import { buildVenueMarkers } from "./venue-markers.js";

export { buildColiseumRoom as buildRoom, coliseumHeight as ground, ENTRY as entry };
export { frameCrane } from "./pose.js";

export const pathOptions = { points: LOOP, ground: coliseumHeight, pins: PINS, aim: 0.5 };
export const stageOptions = { indoor: true, ground: coliseumHeight, profile: buildColiseumStage, rigScale: 0.46 };
export const boundary = { fits: coliseumWalks, confine: confineColiseum };
export const poses = {
  "coliseum-upper": ENTRY,
  "coliseum-cross": bowlPose(1.275, 0, 0, 0, -0.11),
  "coliseum-floor": bowlPose(0.59, 0, 0, 0, 0.04),
  "coliseum-lookback": bowlPose(0.59, 0, 0, BOWL.center + BOWL.halfLength * 1.55, 0.13),
};

export const cameraGround = coliseumHeight;
const sin = Math.sin(FACING), cos = Math.cos(FACING);

export function keepCameraInRoom(point, margin = 1.2) {
  const dx = point.x - STAGE[0], dz = point.z - STAGE[1];
  const side = dx * cos - dz * sin, depth = dx * sin + dz * cos - BOWL.center;
  const limit = Math.hypot(side / (BOWL.galleryWall * BOWL.halfWidth - margin),
    depth / (BOWL.galleryWall * BOWL.halfLength - margin));
  if (limit > 1) worldPoint(side / limit, BOWL.center + depth / limit, point);
}

export function ceiling(x, _y, z, margin = 1.2) {
  const dx = x - STAGE[0], dz = z - STAGE[1];
  const radius = Math.hypot(dx - BOWL.center * sin, dz - BOWL.center * cos);
  return 21.1 + 8 * (radius / BOWL.roof) ** 1.6 - margin;
}

export function confineCamera(point) {
  keepCameraInRoom(point);
  const min = coliseumHeight(point.x, point.z) + 1.8;
  point.y = Math.max(min, Math.min(point.y, ceiling(point.x, point.y, point.z)));
}

// Present the short dimension across the level walkways. On the
// inclines, center the plaque between the handrails and aim it uphill.
export function markerPlacement(point) {
  const { lowerEnd, crossEnd, upperEnd, galleryWall, halfWidth, halfLength } = BOWL;
  let { radius, angle } = bowlCoordinates(point.x, point.z);
  const incline = (radius > 1 && radius < lowerEnd) || (radius > crossEnd && radius < upperEnd);
  if (incline) {
    angle = AISLE_STEP * Math.round(angle / AISLE_STEP);
    const [foot, landing] = radius < lowerEnd ? [1, lowerEnd] : [crossEnd, upperEnd];
    // The plaque is a flat mesh. Its footprint must stay on one slope
    // so the change in grade at a landing cannot cut through its middle.
    const inset = 1.9 / halfWidth; // The plaque's half-diagonal rounds up to 1.9 m.
    radius = Math.max(foot + inset, Math.min(radius, landing - inset));
  } else if (radius <= 1) {
    radius = Math.min(0.956, radius);
  } else if (radius >= upperEnd) {
    radius = Math.max(upperEnd + 0.041, Math.min(radius, galleryWall - 0.041));
  } else {
    radius = (lowerEnd + crossEnd) / 2;
  }
  const side = Math.sin(angle), depth = Math.cos(angle);
  const position = worldPoint(halfWidth * radius * side, BOWL.center + halfLength * radius * depth);
  const axisX = incline ? side * halfWidth : side / halfWidth;
  const axisZ = incline ? depth * halfLength : depth / halfLength;
  const magnitude = Math.hypot(axisX, axisZ);
  const tangent = { x: (axisX * cos + axisZ * sin) / magnitude, z: (axisZ * cos - axisX * sin) / magnitude };
  return { ...position, tangent };
}

export function buildMarkers(scene, path, landmarkU, tracks) {
  return buildVenueMarkers(scene, path, landmarkU, tracks, {
    ground: coliseumHeight, fits: coliseumWalks, name: "coliseum-setlist", place: markerPlacement,
    palette: { base: "#413238", rim: "#d4af75" },
  });
}

// A standing floor with an open center aisle and a looser rear edge.
export function placeCrowd(around, seed, count) {
  const keep = keepOuts(around, Infinity);
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const people = [];
  for (const sign of [-1, 1]) {
    for (let depth = 10.5; depth < 47; depth += 1.85) {
      for (let side = 5.1; side <= 19.6; side += 1.65) {
        if (Math.abs(depth - 37) < 2.1) continue;
        const { x, z } = worldPoint(sign * (side + (random() - 0.5) * 1.05), depth + (random() - 0.5) * 1.1);
        if (bowlCoordinates(x, z).radius > 0.88 || keep.some(([kx, kz, r]) => Math.hypot(x - kx, z - kz) < r)) continue;
        const dx = STAGE[0] - x, dz = STAGE[1] - z;
        people.push({ x, z, r: Math.hypot(dx, dz), face: Math.atan2(dx, dz),
          sit: depth > 39 && random() < 0.34, blanket: -1, group: people.length, order: random() });
      }
    }
  }
  return people.sort((a, b) => a.order - b.order).slice(0, count);
}

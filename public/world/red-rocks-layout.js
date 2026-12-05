import { FACING, SHELF_Y, STAGE } from "./ground.js";

export const RED_ROCKS = Object.freeze({
  floorY: SHELF_Y,
  walkHalfWidth: 39,
  walkFront: -10,
  walkBack: 94,
  rowStart: 17,
  rowDepth: 1.9,
  rowCount: 36,
  rowRise: 0.85,
  riserDepth: 0.2,
  treadHalfWidth: 28,
  aisleInside: 32,
});

const {
  floorY, walkHalfWidth, walkFront, walkBack, rowStart, rowDepth,
  rowCount, rowRise, riserDepth, treadHalfWidth, aisleInside,
} = RED_ROCKS;
const sin = Math.sin(FACING), cos = Math.cos(FACING);
const epsilon = 1e-9;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const groundPoint = { side: 0, depth: 0 };

export function redRocksPoint(side, depth, out = { x: 0, z: 0 }) {
  out.x = STAGE[0] + side * cos + depth * sin;
  out.z = STAGE[1] - side * sin + depth * cos;
  return out;
}

export function redRocksCoordinates(x, z, out = { side: 0, depth: 0 }) {
  const dx = x - STAGE[0], dz = z - STAGE[1];
  out.side = dx * cos - dz * sin;
  out.depth = dx * sin + dz * cos;
  return out;
}

export function redRocksHeight(x, z) {
  const { side, depth } = redRocksCoordinates(x, z, groundPoint);
  const distance = clamp(depth - rowStart, 0, rowDepth * rowCount);
  const rows = Math.floor(distance / rowDepth);
  const within = distance - rows * rowDepth;
  const tread = (rows + clamp((within - rowDepth + riserDepth) / riserDepth, 0, 1)) * rowRise;
  const ramp = distance * rowRise / rowDepth;
  const blend = clamp((Math.abs(side) - treadHalfWidth) / (aisleInside - treadHalfWidth), 0, 1);
  return floorY + tread + blend * (ramp - tread);
}

export function redRocksWalks(x, z, margin = 0) {
  const { side, depth } = redRocksCoordinates(x, z, groundPoint);
  return Math.abs(side) + margin <= walkHalfWidth + epsilon &&
    depth - margin >= walkFront - epsilon && depth + margin <= walkBack + epsilon;
}

/**
 * @template {{ x: number, z: number }} Point
 * @param {Point} point
 * @returns {Point}
 */
export function confineRedRocks(point) {
  const { side, depth } = redRocksCoordinates(point.x, point.z, groundPoint);
  redRocksPoint(clamp(side, -walkHalfWidth, walkHalfWidth), clamp(depth, walkFront, walkBack), point);
  return point;
}

// Enter above the terraces, a few steps off the bears' path, with both formations framing the stage.
export const RED_ROCKS_ENTRY = Object.freeze({
  ...redRocksPoint(6, 84), heading: FACING + Math.atan2(6, 84), pitch: -0.20,
});

export const RED_ROCKS_LOOP = [
  [0, 85], [19, 86], [30, 83], [34.8, 77], [35.2, 67], [35.3, 51],
  [35.3, 36], [34.7, 26], [27, 22], [15, 22], [0, 22], [-15, 22],
  [-27, 22], [-34.7, 26], [-35.3, 36], [-35.3, 51], [-35.2, 67],
  [-34.8, 77], [-30, 83], [-19, 86],
].map(([side, depth]) => {
  const { x, z } = redRocksPoint(side, depth);
  return [x, z];
});

/** @type {[number, number, number]} */
export const RED_ROCKS_PINS = [7, 11, 15];

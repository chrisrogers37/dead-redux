import * as THREE from "three";
import { RED_ROCKS, redRocksHeight, redRocksPoint } from "./red-rocks-layout.js";

const STONE = [0x985538, 0xc17c53, 0x985239, 0xb66944, 0xcd8a5c, 0x9e583d, 0xba744e, 0xd18f64];
const OUTLINE = [
  [-0.63, -0.99], [0.28, -1], [0.73, -0.76], [0.97, -0.41], [1, 0.05],
  [0.83, 0.48], [0.95, 0.72], [0.44, 0.94], [-0.17, 1],
  [-0.75, 0.81], [-1, 0.43], [-0.92, -0.32],
];
const STRATA = [
  [0, 1], [0.14, 0.96], [0.30, 0.88], [0.33, 0.92], [0.49, 0.76],
  [0.63, 0.70], [0.67, 0.73], [0.82, 0.58], [1, 0.28],
];

function batch(scene, name, material) {
  const positions = [];
  const colors = [];
  const tone = new THREE.Color();
  const world = { x: 0, z: 0 };

  function triangle(a, b, c, color, gain = 1) {
    tone.setHex(color).multiplyScalar(gain);
    for (const [side, y, depth] of [a, b, c]) {
      redRocksPoint(side, depth, world);
      positions.push(world.x, y, world.z);
      colors.push(tone.r, tone.g, tone.b);
    }
  }

  function quad(a, b, c, d, color, gain = 1) {
    triangle(a, b, c, color, gain);
    triangle(a, c, d, color, gain);
  }

  function mesh() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    const object = new THREE.Mesh(geometry, material);
    object.name = name;
    scene.add(object);
  }

  return { triangle, quad, mesh };
}

function groundAt(side, depth) {
  const { x, z } = redRocksPoint(side, depth);
  return redRocksHeight(x, z);
}

function buildWalk(ground) {
  const {
    walkHalfWidth, walkFront, walkBack, rowStart, rowCount, rowDepth,
    riserDepth, treadHalfWidth, aisleInside,
  } = RED_ROCKS;
  const rowEnd = rowStart + rowCount * rowDepth;
  // The strips use identical elevations at their edges and across the aisle
  // seams. A centre sample halves the triangulation error in the blended slope.
  const transition = Array.from({ length: 5 }, (_, i) =>
    treadHalfWidth + (aisleInside - treadHalfWidth) * i / 4);
  const sides = [
    -walkHalfWidth - 2, ...transition.map(x => -x).reverse(), -14, 0, 14,
    ...transition, walkHalfWidth + 2,
  ];
  const surface = (side, depth) => [side, groundAt(side, depth), depth];
  const segments = [
    [-34, walkFront, "apron"], [walkFront, rowStart - 5, "apron"],
    [rowStart - 5, rowStart, "cross"],
  ];
  for (let row = 0; row < rowCount; row++) {
    const start = rowStart + row * rowDepth;
    segments.push([start, start + rowDepth - riserDepth, "tread", row]);
    segments.push([start + rowDepth - riserDepth, start + rowDepth, "riser", row]);
  }
  segments.push([rowEnd, walkBack + 6, "cross"]);

  for (const [start, end, kind, row = 0] of segments) {
    for (let i = 1; i < sides.length; i++) {
      const left = sides[i - 1], right = sides[i];
      const side = (left + right) / 2;
      const aisle = Math.abs(side) >= treadHalfWidth;
      const blend = aisle && Math.abs(side) < aisleInside;
      const hue = kind === "apron" ? 0x8a7261 : kind === "cross" ? 0xa68a70
        : aisle ? 0x9e846e : kind === "riser" ? 0x704b38 : 0xb88d63;
      const grain = 0.96 + ((row * 11 + i * 3) % 7) * 0.014;
      const gain = kind === "cross" || aisle ? 1 : grain * (row % 2 ? 0.85 : 1);
      const a = surface(left, start), b = surface(left, end);
      const c = surface(right, end), d = surface(right, start);
      if (blend && (kind === "tread" || kind === "riser")) {
        const middle = surface(side, (start + end) / 2);
        ground.triangle(a, b, middle, hue, gain);
        ground.triangle(b, c, middle, hue, gain);
        ground.triangle(c, d, middle, hue, gain);
        ground.triangle(d, a, middle, hue, gain);
      } else {
        ground.quad(a, b, c, d, hue, gain);
      }
    }
  }

  // Buttress the paved bowl with earth beyond each aisle. The outward slopes
  // meet the sandstone skirts and fill the foreground when looking across it.
  for (const sign of [-1, 1]) {
    const edge = sign * (walkHalfWidth + 2);
    const depths = [-34, walkFront, rowStart, rowEnd, walkBack + 6];
    for (let i = 1; i < depths.length; i++) {
      const a = surface(edge, depths[i - 1]), b = surface(edge, depths[i]);
      const c = [sign * 120, b[1] - 11, b[2]];
      const d = [sign * 120, a[1] - 11, a[2]];
      if (sign > 0) ground.quad(a, b, c, d, 0x956947);
      else ground.quad(d, c, b, a, 0x956947);
    }
  }
}

// Most beds slant together. The embedded ledges thicken, split and pinch out
// along that slope, so the tilted rock reads from near the floor and the crest.
function slab(batch, { side, depth, width, length, height, lean, leanDepth, ridge, base = -3, phase = 0 }) {
  const rings = STRATA.map(([level, taper], band) => OUTLINE.map(([x, z], i) => {
    const irregular = Math.sin(i * 11 + phase) * 0.08;
    const offset = (band % 3 === 0 ? 0.035 : -0.02) * Math.sin(i * 5 + band);
    const rise = level * height * (ridge[i] + 0.15 * x - 0.18 * z);
    return [
      side + width * x * (taper + irregular + offset) + level * lean,
      base + rise,
      depth + length * z * (taper + 0.35 * level + irregular) + level * leanDepth,
    ];
  }));

  for (let band = 1; band < rings.length; band++) {
    const lower = rings[band - 1], upper = rings[band];
    for (let i = 0; i < OUTLINE.length; i++) {
      const next = (i + 1) % OUTLINE.length;
      const gain = 0.84 + 0.21 * ((i * 17 + phase) % 13) / 13;
      const hue = STONE[(band + phase + STONE.length) % STONE.length];
      batch.triangle(lower[i], upper[i], upper[next], hue, gain);
      batch.triangle(lower[i], upper[next], lower[next], hue, gain * (0.9 + 0.13 * ((band * 3 + i) % 4) / 3));
    }
  }
  const crown = rings.at(-1);
  const crownPeak = [side + lean, base + height * 1.06, depth + leanDepth];
  for (let i = 0; i < crown.length; i++) {
    batch.triangle(crown[i], crownPeak, crown[(i + 1) % crown.length], STONE[4], 0.91 + 0.025 * (i % 5));
  }
}

function buildFormations(creation, ship, stageRock, compact) {
  const northRidge = [0.86, 1.08, 1.04, 1.03, 0.91, 0.88, 0.96, 0.82, 0.66, 0.62, 0.76, 0.77];
  const southRidge = [0.71, 0.90, 0.86, 0.98, 1.03, 0.88, 0.74, 0.84, 0.74, 0.71, 0.76, 0.76];
  slab(creation, { side: -65, depth: 52, width: 20, length: 69, height: 63,
    lean: -9, leanDepth: -12, ridge: northRidge, phase: 1 });
  slab(creation, { side: -58, depth: 22, width: 14, length: 34, height: 34,
    lean: -6, leanDepth: -9, ridge: northRidge, phase: 7 });
  slab(ship, { side: 62, depth: 43, width: 19, length: 57, height: 49,
    lean: 8, leanDepth: -17, ridge: southRidge, phase: 2 });
  slab(ship, { side: 56, depth: 73, width: 13, length: 30, height: 31,
    lean: 4, leanDepth: -8, ridge: southRidge, phase: 3 });
  // Downhill buttresses curl beyond the apron and frame the stage on narrow
  // displays, where the nearest faces of the main flanks sit outside the view.
  slab(creation, { side: -51, depth: -29, width: 25, length: 20, height: 32,
    lean: 6, leanDepth: -7, ridge: northRidge, phase: 4 });
  slab(ship, { side: 49, depth: -36, width: 24, length: 26, height: 24,
    lean: -4, leanDepth: -3, ridge: southRidge, phase: 6 });
  slab(stageRock, { side: 13, depth: -29, width: 23, length: 12, height: 15,
    lean: -4, leanDepth: -7, ridge: southRidge, phase: 7 });

  if (!compact) {
    slab(creation, { side: -92, depth: 17, width: 27, length: 52, height: 43,
      lean: -4, leanDepth: -10, ridge: southRidge, phase: 5 });
    slab(ship, { side: 85, depth: 15, width: 27, length: 47, height: 31,
      lean: 8, leanDepth: -8, ridge: northRidge, phase: 4 });
  }
}

function buildFoothills(hills, compact) {
  const sections = compact ? 18 : 26;
  const ridges = [
    { depth: -160, height: 28, relief: 11, hue: 0x7f7b88 },
    { depth: -112, height: 18, relief: 9, hue: 0x80786a },
    { depth: -72, height: 10, relief: 6, hue: 0x89765f },
  ];
  for (const [layer, ridge] of ridges.entries()) {
    const crest = Array.from({ length: sections + 1 }, (_, i) => {
      const side = (i / sections - 0.5) * 360;
      const crestY = ridge.height + ridge.relief * (
        0.74 * Math.sin(side * 0.037 + layer * 3) + 0.26 * Math.sin(side * 0.086 + layer));
      return [side, crestY, ridge.depth + 10 * Math.cos(side * 0.034 + layer * 2)];
    });
    for (let i = 1; i < crest.length; i++) {
      const a = crest[i - 1], b = crest[i];
      const footA = [a[0], -4, a[2] + 55];
      const footB = [b[0], -4, b[2] + 55];
      hills.triangle(footA, footB, a, ridge.hue, 0.94 + (i % 5) * 0.015);
      hills.triangle(footB, b, a, ridge.hue, 0.95 + ((i + 3) % 5) * 0.013);
    }
  }
}

function box(batch, a, b, c, d, height, color) {
  const top = ([x, y, z]) => [x, y + height, z];
  const upper = [a, b, c, d].map(top);
  batch.quad(...upper, color);
  const bottom = [a, b, c, d];
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    batch.quad(bottom[i], bottom[next], upper[next], upper[i], color);
  }
}

function bollard(batch, side, y, depth, width, height, color) {
  const half = width / 2;
  box(batch, [side - half, y, depth - half], [side - half, y, depth + half],
    [side + half, y, depth + half], [side + half, y, depth - half], height, color);
}

function rail(batch, points) {
  const iron = 0x5b4539;
  const half = 0.085;
  // Beams follow the grade between posts. Their overlap at the corners leaves
  // a continuous edge around the upper and side walks.
  for (let i = 1; i < points.length; i++) {
    const [x0, z0] = points[i - 1], [x1, z1] = points[i];
    const alongDepth = x0 === x1;
    const dx = alongDepth ? half : 0, dz = alongDepth ? 0 : half;
    const y0 = groundAt(x0, z0) + 0.97, y1 = groundAt(x1, z1) + 0.97;
    const a = [x0 - dx, y0, z0 + dz], b = [x1 - dx, y1, z1 + dz];
    const c = [x1 + dx, y1, z1 - dz], d = [x0 + dx, y0, z0 - dz];
    box(batch, a, b, c, d, 0.12, iron);
  }
  for (const [x, z] of points) {
    bollard(batch, x, groundAt(x, z) - 0.08, z, 0.19, 1.22, iron);
  }
}

function bunch(fixtures, side, depth, scale, seed, blades) {
  const baseY = groundAt(side, depth) - 0.13;
  for (let i = 0; i < blades; i++) {
    const angle = seed + 2.4 * i;
    const x = Math.sin(angle), z = Math.cos(angle);
    const spread = scale * (0.38 + 0.12 * (i % 4)), rise = scale * (0.2 + 0.11 * (i % 5));
    const tip = [side + x * spread, baseY + rise, depth + z * spread];
    const left = [side - z * scale * 0.13, baseY, depth + x * scale * 0.13];
    const right = [side + z * scale * 0.13, baseY, depth - x * scale * 0.13];
    const hue = i % 3 ? 0x879362 : 0xb5a476;
    fixtures.triangle(left, right, tip, hue);
    fixtures.triangle(right, left, tip, hue);
  }
}

function buildFixtures(fixtures, lamps, compact) {
  const { walkHalfWidth, walkFront, walkBack, rowStart, rowCount, rowDepth } = RED_ROCKS;
  const edge = walkHalfWidth + 0.85, top = walkBack + 0.85;
  const rowEnd = rowStart + rowCount * rowDepth;
  const intervals = compact ? 7 : 12;
  const depths = [walkFront + 2, 7, rowStart,
    ...Array.from({ length: intervals - 1 }, (_, i) => rowStart + (rowEnd - rowStart) * (i + 1) / intervals),
    rowEnd, top];
  for (const sign of [-1, 1]) {
    rail(fixtures, depths.map(depth => [sign * edge, depth]));
    for (let i = 0; i <= intervals; i++) {
      const depth = rowStart + (rowEnd - rowStart) * i / intervals;
      const side = sign * (walkHalfWidth + 1.45);
      const y = groundAt(side, depth);
      bollard(fixtures, side, y - 0.08, depth, 0.30, 0.76, 0x43372d);
      bollard(lamps, side, y + 0.68, depth, 0.22, 0.16, 0xffbb76);
      bollard(fixtures, side, y + 0.84, depth, 0.31, 0.11, 0x43372d);
    }
    for (let i = 0; i < (compact ? 13 : 26); i++) {
      const depth = 1 + ((i * 29.57) % 94);
      bunch(fixtures, sign * (40.42 + 0.32 * Math.sin(i * 5)), depth, 0.55 + 0.38 * (i % 5) / 4, i, compact ? 4 : 6);
    }
  }
  // Pale timber strips read across the seating rows, with a break for the middle walk.
  for (let row = 0; row < rowCount; row++) {
    const depth = rowStart + rowDepth * row + 0.18;
    const height = groundAt(0, depth) + 0.02;
    for (const [left, right] of [[-27, -2.6], [2.6, 27]]) {
      fixtures.quad([left, height, depth], [left, height, depth + 0.21],
        [right, height, depth + 0.21], [right, height, depth], 0xc4a584);
    }
  }
  rail(fixtures, Array.from({ length: intervals + 1 }, (_, i) => [edge * (2 * i / intervals - 1), top]));
}

/** @param {{ phone?: boolean, tier?: string }} [options] */
export function buildRedRocksTerrain(scene, options = {}) {
  const { phone = false, tier } = options;
  const compact = phone || tier === "phone" || tier === "tv";
  const stone = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const ground = batch(scene, "red-rocks-walk", stone);
  const creation = batch(scene, "red-rocks-creation", stone);
  const ship = batch(scene, "red-rocks-ship", stone);
  const stageRock = batch(scene, "red-rocks-stage-rock", stone);
  const hills = batch(scene, "red-rocks-foothills", stone);
  const fixtures = batch(scene, "red-rocks-fixtures", stone);
  const lamps = batch(scene, "red-rocks-aisle-lamps", glow);

  buildWalk(ground);
  buildFormations(creation, ship, stageRock, compact);
  buildFoothills(hills, compact);
  buildFixtures(fixtures, lamps, compact);
  for (const scenery of [ground, creation, ship, stageRock, hills, fixtures, lamps]) scenery.mesh();

  return {
    shade(look) {
      glow.color.setScalar(0.38 + 0.75 * look.dark);
    },
  };
}

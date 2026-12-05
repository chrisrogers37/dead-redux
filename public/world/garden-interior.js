import * as THREE from "three";
import { GARDEN, gardenCoordinates, gardenHeight, gardenPoint } from "./garden-layout.js";

const TAU = 2 * Math.PI;
export const GARDEN_GALLERY = Object.freeze({ innerRadius: 65.6, undersideY: 21.6, stageVoid: 0.48 });
const { innerRadius: galleryRadius, undersideY: galleryY, stageVoid: STAGE_VOID } = GARDEN_GALLERY;
const PORTAL_ANGLES = [2.04, 2.53, Math.PI, 3.75, 4.24];
const PORTAL_HALF_WIDTH = 0.045;
const SECTION_DIGITS = ["bc", "abged", "abgcd", "fgbc", "afgcd"];
const DIGIT_STROKES = {
  a: [-0.21, 0.37, 0.21, 0.43],
  b: [0.18, 0.02, 0.24, 0.39],
  c: [0.18, -0.39, 0.24, -0.02],
  d: [-0.21, -0.43, 0.21, -0.37],
  e: [-0.24, -0.39, -0.18, -0.02],
  f: [-0.24, 0.02, -0.18, 0.39],
  g: [-0.21, -0.03, 0.21, 0.03],
};
const ROOF_RADII = [4, 20, 38, 57, GARDEN.wallRadius];

function roofRingHeight(radius) {
  return GARDEN.ceilingY + 0.62 + 6.48 * (radius / GARDEN.wallRadius) ** 1.65;
}

export function gardenRoofHeight(x, z) {
  const { side, depth } = gardenCoordinates(x, z);
  const radius = Math.hypot(side, depth);
  if (radius < ROOF_RADII[0]) return GARDEN.ceilingY + 0.12;
  for (let i = 1; i < ROOF_RADII.length; i++) {
    const outer = ROOF_RADII[i], inner = ROOF_RADII[i - 1];
    if (radius <= outer) return THREE.MathUtils.lerp(roofRingHeight(inner), roofRingHeight(outer), (radius - inner) / (outer - inner));
  }
  return roofRingHeight(GARDEN.wallRadius);
}

function polar(angle, radius, y) {
  return [radius * Math.sin(angle), y, radius * Math.cos(angle)];
}

// Vertices stay in the arena's local coordinates until a batch is finished.
function batch(name, room) {
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  function triangle(a, b, c, tint) {
    positions.push(...a, ...b, ...c);
    color.setHex(tint);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  function quad(a, b, c, d, tint) {
    triangle(a, b, c, tint);
    triangle(a, c, d, tint);
  }
  function strip(from, to, steps, inner, outer, tint) {
    for (let i = 0; i < steps; i++) {
      const a = from + (to - from) * i / steps;
      const b = from + (to - from) * (i + 1) / steps;
      quad(inner(a), outer(a), outer(b), inner(b), Array.isArray(tint) ? tint[i % tint.length] : tint);
    }
  }
  function finish() {
    for (let i = 0; i < positions.length; i += 3) {
      const { x, z } = gardenPoint(positions[i], positions[i + 2]);
      positions[i] = x;
      positions[i + 2] = z;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    room.add(mesh);
    return material;
  }
  return { triangle, quad, strip, finish };
}

function ring(batch, from, to, steps, r0, y0, r1, y1, tint) {
  if (r0 === 0) {
    const center = polar(0, 0, y0);
    for (let i = 0; i < steps; i++) {
      const a = from + (to - from) * i / steps;
      const b = from + (to - from) * (i + 1) / steps;
      batch.triangle(center, polar(a, r1, y1), polar(b, r1, y1), Array.isArray(tint) ? tint[i % tint.length] : tint);
    }
    return;
  }
  batch.strip(from, to, steps, a => polar(a, r0, y0), a => polar(a, r1, y1), tint);
}

function rail(batch, a, b, width, tint) {
  // Square section with its top and both sides, and a level cross-section on sloping rails.
  const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
  if (length <= 0.00001) return;
  const dx = (b[2] - a[2]) / length * width / 2;
  const dz = (a[0] - b[0]) / length * width / 2;
  const corners = ([x, y, z]) => [
    [x + dx, y, z + dz], [x - dx, y, z - dz],
    [x - dx, y + width, z - dz], [x + dx, y + width, z + dz],
  ];
  const p = corners(a), q = corners(b);
  for (let i = 0; i < 4; i++) batch.quad(p[i], p[(i + 1) % 4], q[(i + 1) % 4], q[i], tint);
}

export function buildGardenInterior(scene, { phone, tier }) {
  const spokeCount = phone ? 24 : tier === "tv" ? 32 : 40;
  const { floorY, concourseY, floorRadius, concourseStart, walkRadius, wallRadius, ceilingY, rampAngle, rampHalfWidth } = GARDEN;
  const room = new THREE.Group();
  room.name = "garden-interior";
  scene.add(room);
  const grounds = batch("garden-grounds", room);
  const seating = batch("garden-seating", room);
  const shell = batch("garden-shell", room);
  const roof = batch("garden-roof", room);
  const rails = batch("garden-rails", room);
  const lights = batch("garden-aisle-lights", room);
  const rearStart = rampAngle - rampHalfWidth;
  const rearEnd = TAU - rearStart;
  const rampStarts = [rearStart, TAU - rampAngle - rampHalfWidth];
  const seatingSpans = [
    [STAGE_VOID, rearStart],
    [rampAngle + rampHalfWidth, TAU - rampAngle - rampHalfWidth],
    [rearEnd, TAU - STAGE_VOID],
  ];

  // Floor, ramps and concourse meet on the same heights as the walkers and the track.
  // The circumscribed edge closes tiny gaps along the floor's navigation circle.
  const floorSteps = phone ? 78 : 120;
  ring(grounds, 0, TAU, 64, 0, floorY - 0.1, wallRadius, floorY - 0.1, 0x302d2d);
  ring(grounds, 0, TAU, floorSteps, 0, floorY, floorRadius / Math.cos(Math.PI / floorSteps), floorY,
    [0x373635, 0x383736, 0x3a3836, 0x383736, 0x393736]);
  for (const from of rampStarts) {
    const to = from + 2 * rampHalfWidth;
    ring(grounds, from, to, 26, floorRadius, floorY, concourseStart, concourseY,
      [0x5c504a, 0x5a4e48, 0x594d47, 0x5c504a, 0x5b4f49]);
    for (const r of [52, 56, 60, 63]) {
      const { x, z } = gardenPoint(r * Math.sin(from), r * Math.cos(from));
      const y = gardenHeight(x, z);
      ring(grounds, from + 0.045, to - 0.045, 8, r, y + 0.04, r + 0.11, y + 0.10, 0x67594f);
    }
  }
  ring(grounds, rearStart, rearEnd, 64, concourseStart - 0.04, concourseY, wallRadius, concourseY,
    [0x57514e, 0x5e574f, 0x5d564f, 0x57514e, 0x5b554f]);
  ring(grounds, rearStart, rearEnd, phone ? 57 : 74, walkRadius - 0.32, concourseY + 0.025, walkRadius - 0.13, concourseY + 0.025, 0x92765e);
  ring(grounds, rearStart, rearEnd, phone ? 57 : 74, concourseStart + 0.33, concourseY + 0.025, concourseStart + 0.46, concourseY + 0.025, 0x7b6657);

  // Broken marks are embedded in the floor, leaving the center and side aisles open.
  for (const side of [-9, 9]) {
    for (let depth = -34; depth < 22; depth += 3.7) {
      const y = floorY + 0.025;
      const x = side + 0.05 * Math.sin(depth);
      grounds.quad([x, y, depth], [x + 0.13, y, depth], [x + 0.13, y, depth + 1.6], [x, y, depth + 1.6],
        0x746658);
    }
  }
  for (let i = 0; i < (phone ? 55 : 105); i++) {
    const a = i * 2.399963;
    const r = 47 * Math.sqrt((i + 0.5) / (phone ? 55 : 105));
    const y = floorY + 0.027;
    grounds.triangle(polar(a, r, y), polar(a + 0.025, r + 0.2, y), polar(a + 0.013, r + 0.04, y),
      i % 2 === 0 ? 0x483f3b : 0x2d2b2a);
  }

  // Empty seat blocks leave a plain well at the stage end and complete gaps at the ramps.
  // Each row has a concrete tread, a dark riser, and small upholstered seat groupings.
  function seatBank(from, to, { rows, start, run, base, rise, upper }) {
    const steps = Math.ceil((to - from) * (phone ? 5 : 7));
    for (let row = 0; row < rows; row++) {
      const r = start + run * row;
      const y = base + rise * row;
      ring(seating, from, to, steps, r, y - rise, r, y, upper ? 0x363439 : 0x464042);
      ring(seating, from, to, steps, r, y, r + run, y, row % 2 ? 0x60554e : 0x554a45);
      const sections = Math.max(1, Math.round((to - from) * (phone ? 2.2 : 2.6)));
      const blockAngle = (to - from) / sections;
      const blocks = phone ? 2 : 3;
      for (let section = 0; section < sections; section++) {
        const startAngle = from + section * blockAngle + 0.014;
        const seatAngle = (blockAngle - 0.028) / blocks;
        for (let seat = 0; seat < blocks; seat++) {
          const a = startAngle + seat * seatAngle;
          const b = a + seatAngle * 0.85;
          const jacket = (row + seat + section) % 3 === 0 ? 0x78464a : 0x6d3c43;
          ring(seating, a, b, 1, r + run * 0.43, y + 0.42, r + run * 0.62, y + 0.72, jacket);
          ring(seating, a, b, 1, r + run * 0.20, y + 0.30, r + run * 0.43, y + 0.42, 0x553138);
        }
      }
    }
  }
  for (const [from, to] of seatingSpans) {
    seatBank(from, to, { rows: phone ? 6 : 8, start: floorRadius + 0.15, run: (concourseStart - floorRadius - 0.15) / (phone ? 6 : 8),
      base: floorY + 0.6, rise: 8 / (phone ? 6 : 8), upper: false });
    for (const angle of [from, to]) {
      const inner = polar(angle, floorRadius + 0.05, floorY);
      const outer = polar(angle, concourseStart, concourseY);
      seating.triangle(inner, polar(angle, concourseStart, floorY), outer, 0x464042);
    }
  }
  const upperRows = phone ? 5 : 7;
  seatBank(STAGE_VOID, TAU - STAGE_VOID, { rows: upperRows, start: 66, run: (wallRadius - 66) / upperRows,
    base: 22.4, rise: 7.2 / upperRows, upper: true });

  // The shell's inner recess is closed by the outer wall. Real openings in the fascia
  // show an inset return and light across the portal floor.
  const roofEdgeY = roofRingHeight(wallRadius);
  ring(shell, 0, TAU, spokeCount * 2, wallRadius, floorY - 1, wallRadius, roofEdgeY,
    [0x302a2c, 0x332e30, 0x342e30, 0x332d31]);
  ring(shell, STAGE_VOID, TAU - STAGE_VOID, 48, galleryRadius, 21.86, 66, 22.4, 0x555054);
  ring(shell, STAGE_VOID, TAU - STAGE_VOID, 48, galleryRadius, galleryY, galleryRadius, 21.86, 0x8a705d);
  ring(shell, STAGE_VOID, TAU - STAGE_VOID, 48, galleryRadius, galleryY, 74, galleryY, 0x312b2b);
  let first = 0;
  for (const [i, angle] of PORTAL_ANGLES.entries()) {
    const lo = angle - PORTAL_HALF_WIDTH, hi = angle + PORTAL_HALF_WIDTH;
    ring(shell, first, lo, Math.ceil((lo - first) * 14), 74, floorY - 0.01, 74, 21.6, 0x463b36);
    ring(shell, lo, hi, 8, 74, 14.35, 74, 21.6, 0x564942);
    for (const edge of [lo, hi]) {
      shell.quad(polar(edge, 73.96, concourseY), polar(edge, wallRadius, concourseY),
        polar(edge, wallRadius, 14.35), polar(edge, 73.96, 14.35), 0x78594a);
    }
    ring(grounds, lo, hi, 8, 72, concourseY + 0.023, 75.8, concourseY + 0.023, 0x685345);
    ring(lights, lo, hi, 4, 73.92, 14.11, 73.92, 14.32, 0xe0ad75);
    for (const edge of [lo, hi]) {
      ring(lights, edge - 0.001, edge + 0.001, 1, 73.89, 12.85, 73.89, 14.15, 0xd39b66);
    }
    ring(shell, angle - 0.012, angle + 0.012, 1, 73.86, 14.55, 73.86, 15.75, 0x654e41);
    for (const stroke of SECTION_DIGITS[i]) {
      const [left, bottom, right, top] = DIGIT_STROKES[stroke];
      ring(lights, angle + left / 74, angle + right / 74, 1, 73.82, 15.15 + bottom, 73.82, 15.15 + top, 0xf0c387);
    }
    first = hi;
  }
  ring(shell, first, TAU, Math.ceil((TAU - first) * 14), 74, floorY - 0.01, 74, 21.6, 0x453a36);
  // Tall acoustic panels keep the bowl's far end visually quiet behind the stage.
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.07;
    ring(shell, a - 0.026, a + 0.026, 1, 74.6, floorY, 74.6, 29, i % 2 ? 0x372e31 : 0x3e3437);
  }
  ring(shell, 0, TAU, 64, wallRadius - 0.1, 29.9, wallRadius - 0.1, 31.05, 0x5e504b);
  ring(shell, 0, TAU, 64, wallRadius - 0.16, 31.05, wallRadius - 0.16, 31.21, 0x88725f);
  ring(shell, 0, TAU, 64, wallRadius - 0.08, 35, wallRadius - 0.08, 35.42, 0x3f3739);

  // The low central hub and lifted perimeter express the suspended cable roof.
  for (let i = 0; i < spokeCount; i++) {
    const a = TAU * i / spokeCount, b = TAU * (i + 1) / spokeCount;
    for (let level = 1; level < ROOF_RADII.length; level++) {
      const inner = ROOF_RADII[level - 1], outer = ROOF_RADII[level];
      ring(roof, a, b, 2, inner, roofRingHeight(inner), outer, roofRingHeight(outer),
        i % 2 === 0 ? [0x493e40, 0x4a3f41] : 0x514446);
      // Undersides of the cable bundles, visible below the roof panels.
      const width = phone ? 0.22 : 0.18;
      roof.quad(polar(a - width / inner, inner, roofRingHeight(inner) - 0.19),
        polar(a - width / outer, outer, roofRingHeight(outer) - 0.19),
        polar(a + width / outer, outer, roofRingHeight(outer) - 0.19),
        polar(a + width / inner, inner, roofRingHeight(inner) - 0.19), i % 4 === 0 ? 0x8b7867 : 0x79695f);
    }
  }
  for (const r of [20, 38, 57, wallRadius - 0.24]) {
    const y = roofRingHeight(r) - 0.22;
    ring(roof, 0, TAU, spokeCount * 2, r - 0.14, y, r + 0.14, y, 0x6b5954);
  }
  ring(roof, 0, TAU, spokeCount, 0, ceilingY + 0.12, 4.2, ceilingY + 0.12, 0x79665c);
  ring(roof, 0, TAU, spokeCount, 4.2, ceilingY + 0.12, 4, roofRingHeight(4), 0x947761);
  ring(roof, 0, TAU, spokeCount, 1.4, ceilingY + 0.105, 3.1, ceilingY + 0.105, 0x52454a);

  const railTint = 0x92775f;
  for (const from of rampStarts) {
    for (const a of [from - 0.006, from + 2 * rampHalfWidth + 0.006]) {
      rail(rails, polar(a, floorRadius + 0.04, floorY + 1.15), polar(a, concourseStart, concourseY + 1.15), 0.14, railTint);
      for (let i = 0; i <= 4; i++) {
        const fraction = i / 4;
        const r = floorRadius + 0.04 + (concourseStart - floorRadius - 0.04) * fraction;
        const y = floorY + (concourseY - floorY) * fraction;
        ring(rails, a - 0.0011, a + 0.0011, 1, r, y, r, y + 1.2, 0x5e524c);
        if (i % 2 === 0) {
          ring(lights, a - 0.0035, a + 0.0035, 1, r - 0.32, y + 1.04, r - 0.28, y + 1.29, 0xe0ad75);
        }
      }
    }
  }
  for (const a of [rearStart - 0.004, rearEnd + 0.004]) {
    rail(rails, polar(a, concourseStart, concourseY + 1.15), polar(a, walkRadius, concourseY + 1.15), 0.14, railTint);
    for (const r of [concourseStart, concourseStart + 4, walkRadius]) {
      ring(rails, a - 0.001, a + 0.001, 1, r, concourseY, r, concourseY + 1.15, 0x5e524c);
    }
  }
  const lipFrom = rampAngle + rampHalfWidth, lipTo = TAU - lipFrom;
  ring(rails, lipFrom, lipTo, 34, concourseStart - 0.1, concourseY + 1.27, concourseStart + 0.08, concourseY + 1.27, railTint);
  ring(rails, lipFrom, lipTo, 34, concourseStart - 0.1, concourseY + 1.15, concourseStart - 0.1, concourseY + 1.27, 0x79604f);
  for (let i = 0; i <= 12; i++) {
    const a = lipFrom + (lipTo - lipFrom) * i / 12;
    ring(rails, a - 0.0012, a + 0.0012, 1, concourseStart - 0.09, concourseY, concourseStart - 0.09, concourseY + 1.26, 0x6a5648);
    if (i % 2 === 0) ring(lights, a - 0.003, a + 0.003, 1, concourseStart - 0.12, concourseY + 1.05,
      concourseStart - 0.12, concourseY + 1.18, 0xdbac73);
  }

  const walls = shell.finish(), rows = seating.finish(), cables = roof.finish(), deck = grounds.finish();
  rails.finish();
  lights.finish();
  const dimmable = [[walls, 0.75], [rows, 0.71], [cables, 0.78], [deck, 0.82]];
  return {
    shade(look) {
      const dark = THREE.MathUtils.clamp(look.dark ?? 0, 0, 1);
      for (const [material, minimum] of dimmable) {
        const gain = THREE.MathUtils.lerp(1, minimum, dark);
        material.color.setRGB(gain, gain, gain);
      }
    },
  };
}

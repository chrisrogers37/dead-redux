import * as THREE from "three";
import { mergeStill, mesh } from "./landmarks.js";
import { FLOOR, PANEL } from "./stage.js";
import { FACING, SHELF_Y, STAGE } from "./ground.js";
import {
  AISLE_HALF, BANKS, CANOPY_CLEARANCE, GRADE, WALK_ANGLE, aisleDistance, gradeAt, shorelineCoordinates, shorelineHeight, shorelinePoint, shorelinePolar,
} from "./shoreline-layout.js";

const material = (color) => new THREE.MeshLambertMaterial({ color });
const SHELL = { brick: 0x935a4b, trim: 0xc07758, fascia: 0x293940, steel: 0x344752 };

function box(group, mat, width, height, depth, x, y, z) {
  group.add(mesh(new THREE.BoxGeometry(width, height, depth), mat, x, y, z));
}

export function buildShorelineStage(stage, { era }) {
  const deck = material(0x6a5547), curtain = material(0x23282d), frame = material(SHELL.fascia);
  const brick = material(SHELL.brick), trim = material(SHELL.trim), steel = material(SHELL.steel);
  const grille = material(0x40454a);
  const cabinets = era === "stadium" ? 5 : 4;

  box(stage, deck, 24, FLOOR + 0.5, 12, 0, (FLOOR - 0.5) / 2, 0.8);
  box(stage, frame, 24.1, 0.55, 0.2, 0, FLOOR - 0.31, 6.87);
  box(stage, curtain, PANEL.w + 2.7, PANEL.h + 1.25, 0.65, 0, PANEL.y + 0.2, PANEL.z - 0.37);
  box(stage, frame, 22.5, 1.1, 2, 0, 8.25, 1.9);
  box(stage, trim, 22.6, 0.17, 0.15, 0, 8.74, 2.96);

  for (const side of [-1, 1]) {
    box(stage, brick, 1.8, 8.4, 6.8, side * 11.25, 4.05, -1.5);
    box(stage, steel, 1.9, 0.34, 7.0, side * 11.25, 8.36, -1.5);
    box(stage, frame, 1.9, 1.05, 1.3, side * 9.45, FLOOR + 0.52, 2.4);
    for (let row = 0; row < cabinets; row++) {
      const y = 7.5 - row * 0.66;
      box(stage, curtain, 1.84, 0.61, 1.08, side * 9.62, y, 1.72);
      box(stage, grille, 1.64, 0.45, 0.045, side * 9.62, y, 2.28);
    }
    for (let step = 0; step < 4; step++) {
      const height = FLOOR * (1 - step / 4);
      box(stage, deck, 0.47, height, 1.85, side * (12.21 + step * 0.46), height / 2, 4.4);
    }
  }
}

function surface(scene, name, positions, colors, indices, mat) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const object = new THREE.Mesh(geometry, mat);
  object.name = name;
  scene.add(object);
  return geometry;
}

function strip(indices, width, rows, reverse, offset = 0) {
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < width - 1; col++) {
      const a = offset + row * width + col, b = a + width;
      if (reverse) indices.push(a, b, a + 1, b, b + 1, a + 1);
      else indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
}

function buildGround(scene) {
  const positions = [], colors = [], indices = [];
  const grass = new THREE.Color(0x54774c), dry = new THREE.Color(0x78844e);
  const concrete = new THREE.Color(0xa6a298), seating = new THREE.Color(0x818581);
  const asphalt = new THREE.Color(0x5e6465), color = new THREE.Color();
  const radii = [0.02];
  for (const [end] of GRADE.slice(1)) {
    const start = radii.at(-1), steps = Math.ceil((end - start) / 0.9);
    for (let i = 1; i <= steps; i++) radii.push(start + (end - start) * i / steps);
  }
  radii.push(260, 420);
  const segments = 252;
  for (const radius of radii) {
    for (let i = 0; i <= segments; i++) {
      const angle = Math.PI * (2 * i / segments - 1);
      const { x, z } = shorelinePolar(radius, angle);
      const fine = 0.048 * Math.cos(x * 1.7 + z * 2.3) + 0.08 * Math.sin(x * 0.69 - z * 1.35);
      const worn = 0.42 + 0.19 * Math.sin(x * 0.11 - z * 0.23) * Math.cos(x * 0.18 + z * 0.39);
      const striping = 0.025 * Math.cos((x * 0.67 + z * 0.33) * Math.PI / 3);
      color.copy(grass).lerp(dry, worn);
      if (radius < 68 && Math.abs(angle) < 1.18) {
        const row = BANKS.find(([a, b]) => radius > a && radius < b);
        if (radius < 24) color.copy(asphalt);
        else if (row && aisleDistance(radius, angle) > AISLE_HALF) color.copy(seating);
        else color.copy(concrete);
      }
      color.multiplyScalar(1 + fine + striping);
      positions.push(x, gradeAt(radius, angle), z);
      colors.push(color.r, color.g, color.b);
    }
  }
  strip(indices, segments + 1, radii.length, true);
  surface(scene, "shoreline-lawn-and-concourses", positions, colors, indices,
    new THREE.MeshLambertMaterial({ vertexColors: true }));
}

function buildChairs(scene, compact) {
  const template = new THREE.Group();
  const shell = material(0xa75d49), legs = material(0x4d4a44);
  box(template, shell, 0.85, 0.58, 0.14, 0, 0.69, 0.25);
  box(template, shell, 0.75, 0.12, 0.53, 0, 0.43, 0);
  box(template, legs, 0.7, 0.16, 0.55, 0, 0.19, 0.03);
  mergeStill(template);
  const geometry = template.children[0].geometry;
  const chairMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const chairs = [];
  for (const [front, back] of BANKS) {
    for (let radius = front + 2.15; radius < back - 0.2; radius += 2.5) {
      for (let angle = -1.08; angle < 1.08; angle += (compact ? 1.31 : 1.15) / radius) {
        if (aisleDistance(radius, angle) > AISLE_HALF + 0.46) chairs.push([radius, angle]);
      }
    }
  }
  const seats = new THREE.InstancedMesh(geometry, chairMat, chairs.length);
  seats.name = "shoreline-reserved-seats";
  const dummy = new THREE.Object3D(), tone = new THREE.Color();
  chairs.forEach(([r, a], i) => {
    const { x, z } = shorelinePolar(r, a);
    dummy.position.set(x, gradeAt(r, a), z);
    // The backrest is uphill, with each seat facing the stage.
    dummy.rotation.y = FACING + a;
    dummy.updateMatrix();
    seats.setMatrixAt(i, dummy.matrix);
    seats.setColorAt(i, tone.setScalar(0.76 + 0.24 * ((i * 17) % 13) / 12));
  });
  scene.add(seats);
}

function beam(group, mat, from, to, width, depth = width) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const direction = b.clone().sub(a);
  const part = mesh(new THREE.BoxGeometry(width, direction.length(), depth), mat, 0, 0, 0);
  part.position.copy(a).lerp(b, 0.5);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  group.add(part);
}

const PEAK = [24, 43, 14];
const EDGE = [[0, 13.6, -20], [34, 11, -18], [62, 7, 3], [65, 7, 27],
  [42, 14.8, 44], [23, 19.5, 47.5], [0, 20.7, 49]];

function buildCanopy(scene) {
  const positions = [], colors = [], indices = [];
  const woven = new THREE.Color(0xe2e6eb), cream = new THREE.Color(0xf4f7ff);
  const rim = new THREE.CatmullRomCurve3(EDGE.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const [px, py, pz] = PEAK, edgeSteps = 48, seamSteps = 32, radial = 26;
  const outline = rim.getPoints(edgeSteps);
  // Both halves meet on the saddle seam. The sag between the two masts
  // remains visible from the lawn even when the canopy is backlit.
  for (let k = 1; k <= seamSteps; k++) {
    const t = k / seamSteps;
    outline.push(new THREE.Vector3(0, EDGE.at(-1)[1] * (1 - t) + EDGE[0][1] * t + 8.6 * Math.sin(Math.PI * t), 49 - 69 * t));
  }
  const span = outline.length;
  const local = { radius: 0, angle: 0 };
  for (const side of [-1, 1]) {
    const base = positions.length / 3;
    for (let row = 0; row <= radial; row++) {
      const t = Math.max(0.00001, (row / radial) ** 1.5);
      for (const [i, edge] of outline.entries()) {
        const { x, z } = shorelinePoint(side * (px * (1 - t) + edge.x * t), pz * (1 - t) + edge.z * t);
        const lift = edge.y + (py - edge.y) * (1 - t ** 0.42);
        const { radius, angle } = shorelineCoordinates(x, z, local);
        // The hem can trail down past the shoulders of the bowl. Over the
        // playable land it must clear the raised rear camera as well as the bears.
        const outside = Math.max(0, radius * (Math.abs(angle) - WALK_ANGLE - 0.12));
        const clearance = gradeAt(radius, angle) + CANOPY_CLEARANCE - outside;
        positions.push(x, Math.max(SHELF_Y + lift, clearance), z);
        const tint = i % 8 === 0 ? woven : cream;
        colors.push(tint.r, tint.g, tint.b);
      }
    }
    strip(indices, span, radial + 1, side < 0, base);
  }
  const fabric = surface(scene, "shoreline-twin-sail-canopy", positions, colors, indices, mat);
  const normals = fabric.getAttribute("normal"), joined = new THREE.Vector3(), other = new THREE.Vector3();
  const half = span * (radial + 1), hem = span * radial;
  // Share the light at the join, including the repeated vertex at the back.
  for (const [left, right] of [[0, span - 1], ...Array.from({ length: span - edgeSteps - 1 }, (_, i) => [edgeSteps + i, edgeSteps + i])]) {
    const a = hem + left, b = half + hem + right;
    joined.fromBufferAttribute(normals, a).add(other.fromBufferAttribute(normals, b)).normalize();
    normals.setXYZ(a, joined.x, joined.y, joined.z);
    normals.setXYZ(b, joined.x, joined.y, joined.z);
    if (left === 0) {
      normals.setXYZ(hem + span - 1, joined.x, joined.y, joined.z);
      normals.setXYZ(half + hem, joined.x, joined.y, joined.z);
    }
  }

  const fixtures = new THREE.Group();
  const steel = material(0x596872), cable = material(0xb5b4a5);
  const red = material(0x9c5248), cap = material(0x445d73);
  for (const side of [-1, 1]) {
    const location = shorelinePoint(side * px, pz);
    const anchor = shorelinePoint(side * 25, -13);
    beam(fixtures, steel, [anchor.x, SHELF_Y - 0.9, anchor.z], [location.x, SHELF_Y + py + 2, location.z], 0.58);
    fixtures.add(mesh(new THREE.CylinderGeometry(0.62, 1.12, 2.1, 16), red, location.x, SHELF_Y + py + 1.0, location.z));
    fixtures.add(mesh(new THREE.ConeGeometry(0.64, 1.55, 16), cap, location.x, SHELF_Y + py + 2.79, location.z));
    box(fixtures, steel, 0.09, 2.6, 0.09, location.x, SHELF_Y + py + 4.75, location.z);
    box(fixtures, red, 1.0, 0.58, 0.065, location.x + 0.48, SHELF_Y + py + 5.78, location.z);

    for (const [x, y, depth] of [EDGE[2], EDGE[3]]) {
      const tip = shorelinePoint(side * x, depth);
      const tie = shorelinePoint(side * (x + 12), depth + 4);
      beam(fixtures, cable, [tip.x, SHELF_Y + y, tip.z], [tie.x, shorelineHeight(tie.x, tie.z), tie.z], 0.13);
    }
  }
  mergeStill(fixtures);
  scene.add(fixtures);
}

function buildWings(scene) {
  const wings = new THREE.Group();
  const brick = material(SHELL.brick), trim = material(SHELL.trim);
  const steel = material(SHELL.steel), doors = material(0x363b39);
  for (const side of [-1, 1]) {
    const sideGroup = new THREE.Group();
    sideGroup.position.set(STAGE[0], 0, STAGE[1]);
    sideGroup.rotation.y = FACING;
    for (let section = 0; section < 6; section++) {
      const height = 7.5 - section * 0.77, x = side * (15 + section * 6.4);
      const depth = -4.3 + section * 0.75;
      box(sideGroup, brick, 6.45, height + 2, 4.5, x, SHELF_Y + (height - 2) / 2, depth);
      box(sideGroup, trim, 6.46, 0.23, 4.59, x, SHELF_Y + height * 0.87, depth);
      box(sideGroup, steel, 6.47, 0.25, 4.61, x, SHELF_Y + height, depth);
      box(sideGroup, doors, 1.48, Math.min(2.9, height), 0.11, x,
        SHELF_Y + Math.min(1.45, height / 2), -1.99 + section * 0.75);
    }
    mergeStill(sideGroup);
    wings.add(sideGroup);
  }
  scene.add(wings);
}

export function buildShorelineRoom(scene, { tier }) {
  buildGround(scene);
  buildCanopy(scene);
  buildWings(scene);
  buildChairs(scene, tier !== "desktop");
  return { shade() {} };
}

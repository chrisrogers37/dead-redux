import * as THREE from "three";
import { mergeStill, mesh } from "./landmarks.js";
import { WINTERLAND, winterlandPoint } from "./winterland-layout.js";

const {
  wallHalfWidth, wallFront, wallBack, floorY, galleryY, roofY, aisleStart,
  galleryStart, walkHalfWidth, walkFront, walkBack, floorBack, floorHalfWidth, aisleInside,
} = WINTERLAND;
const WOOD = [0x775537, 0x826040, 0x886344, 0x916a45, 0x956e4c, 0x7f5a3d, 0x8a643f];
const IRON = 0x33383e;
const PLASTER = 0x8d7971;
const STONE = 0xa49180;
const OXBLOOD = 0x532e35;
const TRIM = 0x967255;
const LAMP = 0xffce82;
const materials = new Map();

function material(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color }));
  return materials.get(color);
}

function box(batch, color, x, y, z, width, height, depth) {
  const part = mesh(new THREE.BoxGeometry(width, height, depth), material(color), x, y, z);
  batch.add(part);
  return part;
}

function beam(batch, color, a, b, width, depth = width) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const along = to.clone().sub(from);
  const center = from.addScaledVector(along, 0.5);
  const part = box(batch, color, center.x, center.y, center.z, width, along.length(), depth);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
}

function face(batch, color, a, b, c, d) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, c, b, d].flat(), 3));
  geometry.computeVertexNormals();
  batch.add(new THREE.Mesh(geometry, material(color)));
}

function tread(batch, color, x0, x1, z0, z1, y0, y1) {
  face(batch, color, [x0, y0, z0], [x0, y1, z1], [x1, y0, z0], [x1, y1, z1]);
}

// Draw the house name in simple monoline capitals, as inlaid strokes on the plaque.
const CAPITALS = {
  W: [[0, 1, 0.1, 0, 0.33, 0.55, 0.56, 0, 0.66, 1]],
  I: [[0.33, 0, 0.33, 1]],
  N: [[0, 0, 0, 1, 0.66, 0, 0.66, 1]],
  T: [[0, 1, 0.66, 1], [0.33, 1, 0.33, 0]],
  E: [[0.59, 1, 0, 1, 0, 0, 0.59, 0], [0, 0.52, 0.49, 0.52]],
  R: [[0, 0, 0, 1, 0.48, 1, 0.62, 0.86, 0.62, 0.66, 0.48, 0.54, 0, 0.54], [0.29, 0.54, 0.64, 0]],
  L: [[0, 1, 0, 0, 0.62, 0]],
  A: [[0, 0, 0.33, 1, 0.66, 0], [0.13, 0.39, 0.53, 0.39]],
  D: [[0, 0, 0, 1, 0.42, 1, 0.65, 0.76, 0.65, 0.24, 0.42, 0, 0, 0]],
};

function stageWall(detail) {
  const panel = wallFront + 0.085;
  for (const x of [-17.5, 17.5]) {
    box(detail, 0x745851, x, 13.4, panel, 10.5, 8.2, 0.16);
    box(detail, 0x4f3838, x, 13.4, panel + 0.085, 10.16, 7.86, 0.04);
    for (const offset of [-3.2, 0, 3.2]) {
      box(detail, 0x644944, x + offset, 13.4, panel + 0.108, 2.87, 7.5, 0.037);
    }
  }
  box(detail, 0x987359, 0, 15.4, panel, 14.1, 2.45, 0.13);
  box(detail, 0x432e30, 0, 15.4, panel + 0.065, 13.8, 2.16, 0.06);
  const z = panel + 0.11;
  for (const [letter, glyph] of [..."WINTERLAND"].entries()) {
    const x = (letter - 4.5) * 1.26 - 0.44;
    for (const stroke of CAPITALS[glyph]) {
      for (let i = 0; i < stroke.length - 2; i += 2) {
        const x0 = x + 1.34 * stroke[i], x1 = x + 1.34 * stroke[i + 2];
        const y0 = 14.74 + 1.32 * stroke[i + 1], y1 = 14.74 + 1.32 * stroke[i + 3];
        const dx = x1 - x0, dy = y1 - y0;
        const width = 0.064 / Math.hypot(dx, dy);
        const wx = -dy * width, wy = dx * width;
        face(detail, 0xc0a182, [x0 + wx, y0 + wy, z], [x0 - wx, y0 - wy, z],
          [x1 + wx, y1 + wy, z], [x1 - wx, y1 - wy, z]);
      }
    }
  }
}

function sprungFloor(batch, phone) {
  // Butt joints are staggered across courses. Adjoining boards share edges to keep the walk plane continuous.
  for (const [left, right, front, back] of [
    [-wallHalfWidth, wallHalfWidth, wallFront, aisleStart],
    [-floorHalfWidth, floorHalfWidth, aisleStart, floorBack],
  ]) {
    const course = phone ? 1.3 : 0.82;
    for (let row = 0; left + row * course < right; row++) {
      const x0 = left + row * course;
      const x1 = Math.min(right, x0 + course);
      let z0 = front;
      let z1 = Math.min(back, front + 2.3 + row % 5);
      for (let joint = 0; z0 < back; joint++) {
        tread(batch, WOOD[(row * 3 + joint * 5) % WOOD.length], x0, x1, z0, z1, floorY, floorY);
        z0 = z1;
        z1 = Math.min(back, z0 + 6.5 + (row + joint * 2) % 4);
      }
    }
  }
}

function aisles(batch, detail, lamps) {
  const run = galleryStart - aisleStart;
  const rise = galleryY - floorY;
  for (const sign of [-1, 1]) {
    const lowSide = sign < 0 ? -walkHalfWidth : aisleInside;
    const highSide = sign < 0 ? -aisleInside : walkHalfWidth;
    for (let course = 0; lowSide + course < highSide; course++) {
      const x0 = lowSide + course;
      tread(batch, WOOD[(course * 3) % WOOD.length], x0, Math.min(x0 + 1, highSide),
        aisleStart, galleryStart, floorY, galleryY);
    }
    // Rail posts and light faces sit beyond the clear width of the ramp.
    const inner = sign * (aisleInside - 0.25);
    const outer = sign * (walkHalfWidth + 0.35);
    for (const x of [inner, outer]) {
      for (const height of [0.15, 1.08]) {
        beam(detail, height > 1 ? TRIM : IRON,
          [x, floorY + height, aisleStart], [x, galleryY + height, galleryStart], 0.1);
      }
      for (let i = 0; i <= 9; i++) {
        const y = floorY + rise * i / 9;
        const z = aisleStart + run * i / 9;
        box(detail, IRON, x, y + 0.54, z, 0.1, 1.08, 0.1);
        if (i % 2 === 1 && x === outer) box(lamps, LAMP, x, y + 0.37, z, 0.12, 0.12, 0.28);
      }
    }
    // The masonry cheek follows the rise up to the edge of the wooden deck.
    const front = [inner, floorY, aisleStart];
    const bottom = [inner, floorY, galleryStart];
    const top = [inner, galleryY, galleryStart];
    const cheek = new THREE.BufferGeometry();
    cheek.setAttribute("position", new THREE.Float32BufferAttribute(
      (sign > 0 ? [front, bottom, top] : [front, top, bottom]).flat(), 3));
    cheek.computeVertexNormals();
    detail.add(new THREE.Mesh(cheek, material(0x514247)));

    // The sloped fascia hides the undercroft without overhanging the walking surface.
    const z = (aisleStart + galleryStart) / 2;
    const fascia = box(detail, OXBLOOD, inner, (floorY + galleryY) / 2 - 0.38, z,
      0.18, 0.45, Math.hypot(run, rise));
    fascia.rotation.x = -Math.atan2(rise, run);
  }
}

function balcony(batch, detail, seating, lamps, phone) {
  const deckBack = wallBack;
  box(batch, 0x705641, 0, galleryY - 0.35, (galleryStart + deckBack) / 2,
    2 * wallHalfWidth, 0.7, deckBack - galleryStart);
  // A shallow, ribbed fascia frames the gallery, keeping the connection at both side aisles open.
  const fasciaWidth = 2 * aisleInside - 0.7;
  box(detail, OXBLOOD, 0, galleryY - 1.23, galleryStart - 0.08, fasciaWidth, 2.46, 0.24);
  for (const y of [galleryY - 2.36, galleryY - 0.16]) {
    box(detail, TRIM, 0, y, galleryStart - 0.23, fasciaWidth, 0.19, 0.17);
  }
  for (let x = -18; x <= 18; x += 6) {
    for (const offset of [-0.16, 0, 0.16]) {
      box(detail, TRIM, x + offset, galleryY - 1.25, galleryStart - 0.23, 0.06, 1.97, 0.12);
    }
    if (x < 18) {
      box(detail, STONE, x + 3, galleryY - 1.24, galleryStart - 0.24, 3.3, 1.26, 0.12);
      box(detail, OXBLOOD, x + 3, galleryY - 1.24, galleryStart - 0.32, 3.1, 1, 0.1);
      box(detail, OXBLOOD, x + 3, galleryY - 1.24, galleryStart - 0.32, 3.7, 0.54, 0.1);
      box(lamps, LAMP, x + 3, galleryY - 2.53, galleryStart + 0.4, 0.65, 0.1, 0.3);
    }
  }
  const edge = aisleInside - 0.25;
  for (const [height, color] of [[0.16, IRON], [1.03, TRIM]]) {
    box(detail, color, 0, galleryY + height, galleryStart, 2 * edge, 0.11, 0.13);
  }
  for (let x = -18; x <= 18; x += phone ? 2 : 1) {
    box(detail, IRON, x, galleryY + 0.54, galleryStart, 0.067, 1.0, 0.067);
  }

  const rows = 4;
  const rowDepth = (galleryStart - floorBack) / rows;
  for (let row = 0; row < rows; row++) {
    const height = 1.05 + 1.32 * row;
    const z = floorBack + (row + 0.5) * rowDepth;
    for (const sign of [-1, 1]) {
      box(batch, row % 2 ? 0x514847 : 0x604c49, sign * 10.3, floorY + height / 2,
        z, 15.6, height, rowDepth);
      for (let seat = 0; seat < (phone ? 7 : 10); seat++) {
        const x = sign * (3.45 + seat * (phone ? 2.15 : 1.5));
        const y = floorY + height;
        box(seating, 0x623a42, x, y + 0.29, z, 0.91, 0.19, 0.64);
        const back = box(seating, 0x4d2936, x, y + 0.63, z + 0.31, 0.91, 0.57, 0.15);
        back.rotation.x = 0.15;
      }
    }
    for (let step = 0; step < 5; step++) {
      const stepHeight = row * 1.32 + (step + 1) * 0.264;
      box(batch, 0x775f51, 0, floorY + stepHeight / 2, z - rowDepth / 2 + (step + 0.5) * rowDepth / 5,
        5, stepHeight, rowDepth / 5);
    }
  }
}

function shell(batch, detail, roof, lamps, phone) {
  const span = wallBack - wallFront;
  const center = (wallFront + wallBack) / 2;
  box(batch, 0x544342, 0, floorY - 0.27, (aisleStart + wallBack) / 2,
    2 * wallHalfWidth, 0.46, wallBack - aisleStart);
  box(roof, 0x514148, 0, roofY + 0.4, center, 2 * wallHalfWidth, 0.8, span);
  for (const z of [wallFront - 0.25, wallBack + 0.25]) {
    box(batch, z < 0 ? 0x392728 : PLASTER, 0, roofY / 2, z, 2 * wallHalfWidth, roofY, 0.5);
  }
  for (const sign of [-1, 1]) {
    const wall = sign * wallHalfWidth;
    box(batch, PLASTER, wall + sign * 0.25, roofY / 2, center, 0.5, roofY, span);
    box(detail, OXBLOOD, wall - sign * 0.08, floorY + 1.45, center, 0.16, 2.9, span);
    for (const y of [floorY + 2.95, 14.8, 18.8]) {
      box(detail, TRIM, wall - sign * 0.15, y, center, 0.3, 0.14, span);
    }
    for (let z = -5; z < wallBack; z += 13) {
      box(detail, STONE, wall - sign * 0.22, (roofY + floorY) / 2, z, 0.44, roofY - floorY, 0.85);
      for (const y of z < aisleStart ? [6.6, 14.8] : [15.4]) {
        box(detail, IRON, wall - sign * 0.64, y, z + 0.12, 0.4, 0.55, 0.64);
        box(lamps, LAMP, wall - sign * 0.87, y, z + 0.12, 0.12, 0.36, 0.44);
      }
      if (z < aisleStart - 4) {
        box(detail, OXBLOOD, wall - sign * 0.1, 16.8, z + 6, 0.2, 3.9, 8.1);
        for (let i = 0; i < (phone ? 3 : 6); i++) {
          const x = wall - sign * 0.325;
          const slat = z + 2.7 + i * (phone ? 2.2 : 1.32);
          const front = slat + sign * 0.06, back = slat - sign * 0.06;
          face(detail, 0x725c59, [x, 14.975, front], [x, 18.625, front],
            [x, 14.975, back], [x, 18.625, back]);
        }
      }
    }
    // Recess-colored door bays and steady exit lamps leave the walk boundary clear.
    for (const z of [walkFront + 3, aisleStart - 5]) {
      box(detail, STONE, wall - sign * 0.11, floorY + 1.78, z, 0.22, 3.56, 4);
      box(detail, IRON, wall - sign * 0.25, floorY + 1.57, z, 0.18, 3.14, 3.52);
      box(detail, TRIM, wall - sign * 0.37, floorY + 1.51, z, 0.08, 0.12, 3.25);
      box(lamps, 0xfc7652, wall - sign * 0.31, floorY + 3.92, z, 0.14, 0.3, 1.08);
    }
    box(detail, STONE, sign * 25.5, galleryY + 1.76, walkBack + 2.65, 4.3, 3.52, 0.24);
    box(detail, IRON, sign * 25.5, galleryY + 1.57, walkBack + 2.49, 3.86, 3.14, 0.16);
    box(lamps, 0xfc7652, sign * 25.5, galleryY + 3.85, walkBack + 2.45, 1.1, 0.3, 0.15);
  }
  for (const z of [-5, 8, 21, 34, 47, 60, 73]) {
    box(roof, IRON, 0, roofY - 2.33, z, 2 * wallHalfWidth, 0.34, 0.42);
    box(roof, 0x635457, 0, roofY - 0.28, z, 2 * wallHalfWidth, 0.56, 0.52);
    const bay = phone ? 8 : 4;
    for (let x = -wallHalfWidth, i = 0; x < wallHalfWidth; x += bay, i++) {
      const [low, high] = [roofY - 2.15, roofY - 0.56];
      const [start, end] = i % 2 ? [high, low] : [low, high];
      beam(roof, IRON, [x, start, z], [x + bay, end, z], 0.15);
    }
    for (const x of [-23, 23]) {
      box(roof, IRON, x, roofY - 2.22, z, 0.85, 0.52, 0.75);
      box(lamps, LAMP, x, roofY - 2.46, z, 0.54, 0.08, 0.5);
    }
  }
  for (let x = -28; x <= 28; x += phone ? 7 : 4) {
    box(roof, 0x726063, x, roofY - 0.15, center, 0.16, 0.3, span);
  }
}

export function buildWinterlandInterior(scene, { phone, tier }) {
  const room = new THREE.Group();
  room.name = "winterland-interior";
  const origin = winterlandPoint(0, 0);
  const forward = winterlandPoint(0, 1);
  room.position.set(origin.x, 0, origin.z);
  room.rotation.y = Math.atan2(forward.x - origin.x, forward.z - origin.z);

  const [floor, structure, detail, seats, roof, lights] = [
    "sprung-floor-and-ramps", "walls-and-terraces", "balcony-and-ironwork", "theater-seats", "roof-and-trusses", "house-lamps",
  ].map((name) => {
    const batch = new THREE.Group();
    batch.name = name;
    room.add(batch);
    return batch;
  });
  const compact = phone || tier === "tv";
  sprungFloor(floor, compact);
  aisles(floor, detail, lights);
  balcony(structure, detail, seats, lights, compact);
  shell(structure, detail, roof, lights, compact);
  stageWall(detail);
  for (const batch of room.children) {
    mergeStill(batch);
    batch.children[0].name = batch.name;
    // Each room batch gets its own tint rather than mutating the world-wide merge material.
    batch.children[0].material = batch.children[0].material.clone();
  }
  scene.add(room);
  const lamp = lights.children[0].material;
  const wall = structure.children[0].material;
  const trim = detail.children[0].material;
  const timber = floor.children[0].material;
  const ceiling = roof.children[0].material;
  lamp.emissive.setHex(0xff9955);
  wall.emissive.setHex(0x61404a);
  trim.emissive.setHex(0x634038);
  timber.emissive.setHex(0x663c25);
  ceiling.emissive.setHex(0x543d4f);
  return function shade(look) {
    lamp.emissiveIntensity = 0.29 + 0.45 * look.dark;
    wall.emissiveIntensity = 0.16 + 0.12 * look.dark;
    trim.emissiveIntensity = 0.13 + 0.10 * look.dark;
    timber.emissiveIntensity = 0.06 + 0.06 * look.dark;
    ceiling.emissiveIntensity = 0.12 + 0.1 * look.dark;
  };
}

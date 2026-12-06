import * as THREE from "three";
import { FACING, STAGE } from "./ground.js";
import { mergeStill } from "./landmarks.js";
import { FLOOR } from "./stage.js";
import { rampHeight, roofHeight, ROOM } from "./oakland-layout.js";

const { half, front, back, floor, eave, balcony, rampIn, rampOut, rampFoot, rampTop } = ROOM;
const STEEL = 0xa35d43, IRON = 0x403c3c, BRONZE = 0xae8054, CONCRETE = 0xb19980;
const WOOD = [0x876044, 0x976c4b, 0xa77a54, 0x93674b, 0xac825b, 0x9c7456];
const BRASS = 0xc59b60, GREEN = 0x365751, DARK = 0x293d3a;
const UP = new THREE.Vector3(0, 1, 0);

function group(parent, name) {
  const parts = new THREE.Group();
  parts.name = name;
  parent.add(parts);
  return parts;
}

function add(parent, color, geometry, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function box(parent, color, x, y, z, w, h, d) {
  return add(parent, color, new THREE.BoxGeometry(w, h, d), x, y, z);
}

function beam(parent, color, a, b, width, depth = width) {
  const along = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const part = box(parent, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
    width, along.length(), depth);
  part.quaternion.setFromUnitVectors(UP, along.normalize());
}

function quad(parent, color, a, b, c, d) {
  const pane = new THREE.BufferGeometry();
  pane.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, c, b, d].flat(), 3));
  pane.computeVertexNormals();
  add(parent, color, pane);
}

function roof(shell, metal, bulbs, compact) {
  const pitch = (ROOM.ridge - eave) / half;
  const length = back - front;
  const center = (front + back) / 2;
  const arch = (x) => eave - 1.65 + 6.75 * (1 - (x / half) ** 2);
  const bays = compact ? 10 : 14;
  for (const sign of [-1, 1]) {
    const roofPanel = box(shell, 0x666367, sign * half / 2, eave + pitch * half / 2 + 0.3,
      center, Math.hypot(half, ROOM.ridge - eave) + 0.15, 0.6, length);
    roofPanel.rotation.z = -sign * Math.atan(pitch);
    for (let x = 2; x < half; x += 3.85) {
      box(metal, x < 11 ? 0x97766b : 0x604946, sign * x, roofHeight(x) - 0.19,
        center, 0.16, 0.4, length);
    }
  }
  for (let z = front + 3.5; z < back; z += 9) {
    for (let i = 0; i < bays; i++) {
      const a = half * (2 * i / bays - 1);
      const b = half * (2 * (i + 1) / bays - 1);
      beam(metal, STEEL, [a, arch(a), z], [b, arch(b), z], 0.47, 0.38);
      beam(metal, STEEL, [a, roofHeight(a) - 0.4, z], [b, roofHeight(b) - 0.4, z], 0.33, 0.28);
      beam(metal, STEEL, [a, arch(a), z], [b, roofHeight(b) - 0.4, z], 0.18);
    }
    for (const x of [-18, -7, 7, 18]) {
      box(metal, IRON, x, arch(x) - 0.33, z, 0.73, 0.63, 0.79);
      box(bulbs, 0xe6bc85, x, arch(x) - 0.67, z, 0.52, 0.07, 0.57);
    }
  }
}

function walls(shell, trim, bulbs, renovated) {
  const length = back - front;
  const center = (front + back) / 2;
  const plaster = renovated ? 0xb29d8c : 0xa89778;
  for (const [z, color] of [[front - 0.35, 0x534849], [back + 0.35, plaster]]) {
    box(shell, color, 0, ROOM.ridge / 2, z, 2 * half + 0.5, ROOM.ridge, 0.7);
  }

  for (const sign of [-1, 1]) {
    box(shell, plaster, sign * (half + 0.3), eave / 2, center, 0.6, eave, length + 0.4);
    box(trim, DARK, sign * (half - 0.05), floor + 1.6, center, 0.18, 3.2, length);
    for (const height of [floor + 3.15, 13.55, 15.1]) {
      box(trim, height < 8 ? BRONZE : CONCRETE, sign * (half - 0.15), height, center,
        0.35, 0.19, length);
    }
    for (let z = front + 4; z < back - 2; z += 8.8) {
      box(shell, CONCRETE, sign * (half - 0.08), (floor + eave) / 2, z, 0.8, eave - floor, 0.63);
      const y = rampHeight(z) + 2.25;
      box(trim, IRON, sign * (half - 0.34), y, z + 1.2, 0.33, 0.85, 0.44);
      box(bulbs, 0xe4b77b, sign * (half - 0.535), y, z + 1.2, 0.08, 0.49, 0.27);
    }
    for (const z of [4, 19, 31, 44, 61]) {
      const y = rampHeight(z);
      box(trim, 0x393334, sign * (half - 0.05), y + 1.35, z, 0.18, 2.7, 2);
      box(trim, CONCRETE, sign * (half - 0.15), y + 2.84, z, 0.29, 0.25, 2.42);
    }
  }

  // Five tall blind arches on the rear wall. The windows are covered
  // for the concert: a paneled recess rather than daylight behind the seats.
  for (const x of [-20, -10, 0, 10, 20]) {
    const shape = new THREE.Shape();
    shape.moveTo(-3, 0);
    shape.lineTo(3, 0);
    shape.lineTo(3, 2.45);
    shape.absarc(0, 2.45, 3, 0, Math.PI, false);
    shape.lineTo(-3, 0);
    const inset = add(trim, 0x5b5b56, new THREE.ShapeGeometry(shape, 8), x, 13.1, back - 0.08);
    inset.rotation.y = Math.PI;
    for (const dx of [-1.5, 0, 1.5]) {
      box(trim, 0x777364, x + dx, 15.31, back - 0.12, 0.1, 4.3, 0.13);
    }
    box(trim, BRONZE, x, 13.05, back - 0.14, 6.38, 0.19, 0.24);
  }
}

function stageEnd(room, trim, renamed) {
  const z = front + 0.15;
  box(trim, 0x534747, 0, 11.1, z, 57.8, 1.25, 0.28);
  box(trim, BRONZE, 0, 11.85, z + 0.19, 57.8, 0.22, 0.2);
  for (const x of [-22, -15, 15, 22]) {
    box(trim, 0x80675c, x, 14.2, z, 5.65, 3.3, 0.42);
    box(trim, 0x484646, x, 14.2, z + 0.28, 5.22, 2.93, 0.19);
    for (let i = -2; i <= 2; i++) {
      box(trim, 0x625655, x, 14.2 + 0.48 * i, z + 0.4, 5.12, 0.08, 0.19);
    }
  }
  box(trim, BRONZE, 0, 13.91, z, 21.8, 2.25, 0.35);

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 112;
  const ink = canvas.getContext("2d");
  if (!ink) return;
  ink.fillStyle = "#313c38";
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.strokeStyle = "#b68c60";
  ink.lineWidth = 4;
  ink.strokeRect(9, 9, canvas.width - 18, canvas.height - 18);
  ink.fillStyle = "#ead2a7";
  ink.font = "600 52px Georgia, serif";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.fillText(renamed ? "HENRY J. KAISER CONVENTION CENTER" : "OAKLAND AUDITORIUM ARENA",
    canvas.width / 2, canvas.height / 2, canvas.width - 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(21.5, 1.98), new THREE.MeshBasicMaterial({ map, color: 0xc0b8ab }));
  sign.position.set(0, 13.91, z + 0.19);
  room.add(sign);
}

function boards(ground, compact) {
  const span = 2 * rampOut;
  const courses = compact ? 36 : 51;
  for (let row = 0; row < courses; row++) {
    const a = -rampOut + row * span / courses;
    const b = -rampOut + (row + 1) * span / courses;
    for (let z = front, joint = 0; z < rampTop; joint++) {
      const next = Math.min(rampTop, z + 4 + (row * 3 + joint * 2) % 6);
      quad(ground, WOOD[(row * 7 + joint * 5) % WOOD.length],
        [a, floor, z], [a, floor, next], [b, floor, z], [b, floor, next]);
      z = next;
    }
  }
  for (const x of [-18.65, 18.65]) {
    box(ground, 0x98744c, x, floor + 0.012, 32.3, 0.08, 0.016, 38);
  }
}

function gallery(ground, detail, bulbs, compact) {
  const rise = balcony - floor;
  const run = rampTop - rampFoot;
  for (const sign of [-1, 1]) {
    const a = sign > 0 ? rampIn : -rampOut;
    const b = sign > 0 ? rampOut : -rampIn;
    quad(ground, 0x8e7861, [a, floor, rampFoot], [a, balcony, rampTop],
      [b, floor, rampFoot], [b, balcony, rampTop]);

    const inner = sign * rampIn;
    const triangle = new THREE.BufferGeometry();
    const corners = [[inner, floor, rampFoot], [inner, floor, rampTop], [inner, balcony, rampTop]];
    triangle.setAttribute("position", new THREE.Float32BufferAttribute(
      (sign < 0 ? corners.reverse() : corners).flat(), 3));
    triangle.computeVertexNormals();
    add(ground, 0x60524b, triangle);
    for (const x of [inner, sign * rampOut]) {
      beam(detail, BRONZE, [x, floor + 1.08, rampFoot], [x, balcony + 1.08, rampTop], 0.13);
      beam(detail, DARK, [x, floor + 0.14, rampFoot], [x, balcony + 0.14, rampTop], 0.22);
      for (let i = 0; i <= 10; i++) {
        const z = rampFoot + run * i / 10;
        const y = floor + rise * i / 10;
        box(detail, DARK, x, y + 0.55, z, 0.095, 1.09, 0.095);
        if (i % 2 === 0 && x === inner) {
          box(bulbs, 0xdfb67b, x, y + 0.29, z + 0.14, 0.18, 0.18, 0.32);
        }
      }
    }
    // Fixed side seats above the approach, before the ramp enters the balcony.
    for (let row = 0; row < 3; row++) {
      const x = sign * (26.3 + row * 0.86);
      const y = 6.1 + row * 0.8;
      box(ground, 0x786151, x, y - 0.2, 8.65, 0.86, 0.4, 34.5);
      for (let z = -6; z < 25; z += compact ? 1.6 : 0.96) {
        const seat = box(detail, row % 2 ? GREEN : DARK, x, y + 0.29, z, 0.54, 0.53, 0.13);
        seat.rotation.y = sign * Math.PI / 2;
      }
    }
  }

  box(ground, 0x8b7158, 0, balcony - 0.4, (back + rampTop) / 2, 2 * half, 0.8, back - rampTop);
  box(detail, GREEN, 0, balcony - 0.83, rampTop - 0.12, 2 * rampIn, 1.25, 0.33);
  box(detail, BRONZE, 0, balcony - 0.29, rampTop - 0.27, 2 * rampIn, 0.15, 0.17);
  box(detail, BRONZE, 0, balcony + 1.06, rampTop, 2 * rampIn, 0.11, 0.11);
  for (let x = -rampIn; x <= rampIn; x += compact ? 1.25 : 0.8) {
    box(detail, DARK, x, balcony + 0.53, rampTop, 0.085, 1.06, 0.09);
  }
  for (const x of [-15, -9, -3, 3, 9, 15]) {
    box(detail, CONCRETE, x, balcony - 0.89, rampTop - 0.31, 0.49, 1.2, 0.24);
    box(bulbs, 0xce9f63, x, balcony - 1.55, rampTop + 0.12, 0.67, 0.12, 0.34);
  }
  // The seating wraps around the corners. Its front edge and rail
  // remain behind the straight, playable crossing along the balcony.
  for (let row = 0; row < 3; row++) {
    const y = balcony + row * 0.51;
    for (let x = -25; x <= 25; x++) {
      if (Math.abs(x) < 1.8) continue;
      const z = 65.9 + row * 1.03 - Math.max(0, Math.abs(x) - 19) * 0.17;
      box(ground, 0x786151, x, y - 0.07, z, 1.012, 0.2, 1.04);
      box(detail, GREEN, x, y + 0.23, z, 0.72, 0.13, 0.53);
      box(detail, DARK, x, y + 0.49, z + 0.27, 0.71, 0.57, 0.14);
    }
  }
}

export function buildOaklandRoom(scene, { tier, showDate }) {
  const room = group(scene, "oakland-auditorium");
  room.position.set(STAGE[0], 0, STAGE[1]);
  room.rotation.y = FACING;
  const shell = group(room, "arena-shell");
  const trim = group(room, "arena-trim");
  const metal = group(room, "three-hinged-trusses");
  const ground = group(room, "arena-floor-and-ramps");
  const bulbs = group(room, "steady-house-lights");
  const compact = tier !== "desktop";

  roof(shell, metal, bulbs, compact);
  const renamed = showDate >= "1985-02-18";
  walls(shell, trim, bulbs, renamed);
  stageEnd(room, trim, renamed);
  boards(ground, compact);
  gallery(ground, trim, bulbs, compact);
  for (const batch of [shell, trim, metal, ground, bulbs]) {
    mergeStill(batch);
    const mesh = batch.children[0];
    mesh.name = batch.name;
    mesh.material = mesh.material.clone();
    // Keep the room legible between songs with steady emissive colors.
    mesh.material.emissive.setHex(batch === bulbs ? 0x94774f : 0x25201c);
  }
  return { shade() {} };
}

export function buildOaklandStage(still) {
  box(still, 0x3d3530, 0, FLOOR - 0.075, 1.35, 23, 0.15, 13.1);
  box(still, DARK, 0, (FLOOR - 0.15) / 2, 1.35, 22.8, FLOOR - 0.15, 13);
  box(still, BRONZE, 0, FLOOR - 0.12, 7.89, 22.9, 0.09, 0.1);
  // Green curtain wings and square, stacked cabinets frame the shared panel.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const x = sign * (8.8 + i * 0.34);
      box(still, i % 2 ? 0x26413d : 0x304d47, x, 4.55, -4.75 + (i % 2) * 0.14,
        0.37, 6.65, 0.29);
    }
    for (let i = 0; i < 4; i++) {
      const x = sign * 12.1;
      const y = 0.81 + i * 1.44;
      box(still, 0x2e292b, x, y, 0.4, 2.32, 1.39, 1.75);
      box(still, 0x54433d, x, y, 1.29, 1.98, 1.13, 0.05);
      box(still, IRON, x, y - 0.08, 1.325, 1.71, 0.86, 0.05);
    }
  }
  box(still, DARK, 0, 8.07, -4.72, 26.7, 0.58, 0.52);
  box(still, BRASS, 0, 7.76, -4.42, 26.7, 0.11, 0.11);
}

import * as THREE from "three";
import { mesh } from "./landmarks.js";
import { FLOOR, PANEL } from "./stage.js";

const material = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });

export function buildRedRocksStage(still, { era } = {}) {
  const boards = [0x8b674a, 0x927051, 0x84634a, 0x987453, 0x89654b].map(material);
  const timber = material(0x69482e), fascia = material(0x49342a), trim = material(0xa67d53);
  const sandstone = [0xa26348, 0x784838, 0xb07956, 0x93583f].map(material);
  const backing = material(0x393035), iron = material(0x695a51);
  const cabinet = material(0x282327), cloth = material(0x413c41), cone = material(0x25222a);

  function box(mat, width, height, depth, x, y, z) {
    const part = mesh(new THREE.BoxGeometry(width, height, depth), mat, x, y, z);
    still.add(part);
    return part;
  }

  // Timber boards run from the stage lip to the sandstone behind the panel.
  const width = 24.8, depth = 14, count = 29, boardWidth = width / count;
  box(fascia, width - 0.03, FLOOR + 0.35, depth - 0.03, 0, (FLOOR - 0.37) / 2, 1);
  for (let i = 0; i < count; i++) {
    const board = mesh(new THREE.PlaneGeometry(boardWidth + 0.0001, depth),
      boards[(i * 3 + Math.floor(i / 7)) % boards.length], (i + 0.5) * boardWidth - width / 2, FLOOR, 1);
    board.rotation.x = -Math.PI / 2;
    still.add(board);
  }
  box(trim, width, 0.18, 0.16, 0, FLOOR - 0.1, 7.94);
  box(timber, width - 0.22, 0.21, 0.12, 0, 0.34, 7.94);
  for (let x = -11.8; x < 12; x += 1.68) box(timber, 0.25, 0.65, 0.12, x, 0.70, 7.96);

  // The shared light panel sits in a shallow timber-lined recess.
  box(backing, PANEL.w + 0.68, PANEL.h + 0.17, 0.42, 0, PANEL.y, PANEL.z - 0.3);
  box(timber, PANEL.w + 0.86, 0.22, 0.7, 0, PANEL.y + PANEL.h / 2 + 0.13, PANEL.z - 0.26);
  for (const side of [-1, 1]) {
    box(timber, 0.28, PANEL.h, 0.65, side * (PANEL.w / 2 + 0.26), PANEL.y, PANEL.z - 0.24);

    // Offset beds of masonry step back from the stage wings toward the rear.
    sandstone.forEach((mat, layer) => {
      const h = 0.55;
      box(mat, 3.8 - layer * 0.22, h, 6.7 - layer * 0.7,
        side * (10.43 + layer * 0.09), FLOOR + (layer + 0.5) * h, -2.55 - layer * 0.3).rotation.y = side * 0.036;
    });

    // A short side stair leads from the concert floor to each wing.
    for (let step = 0; step < 4; step++) {
      const top = (step + 1) * FLOOR / 4;
      box(step % 2 ? timber : trim, 1.65, top, 0.45,
        side * (width / 2 + (3.5 - step) * 0.45 - 0.825), top / 2, 5.6);
    }

    // Ground-supported speaker cabinets and narrow lighting standards leave the skyline open.
    const stack = era === "arena" || era === "stadium" ? 3 : 2;
    const x = side * 10.4;
    box(cabinet, 2.4, 1.15, 1.28, x, FLOOR + 0.575, 2.7);
    box(cloth, 2.12, 0.88, 0.07, x, FLOOR + 0.58, 3.35);
    for (let row = 0; row < stack; row++) {
      const y = FLOOR + 1.53 + row * 0.74;
      box(cabinet, 1.77, 0.71, 0.99, x, y, 2.61);
      box(cloth, 1.53, 0.54, 0.07, x, y, 3.12);
      for (const dx of [-0.38, 0.38]) {
        const driver = mesh(new THREE.CircleGeometry(0.20, 10), cone, x + dx, y, 3.16);
        still.add(driver);
      }
    }
    box(iron, 0.22, 7.9 - FLOOR, 0.22, side * 11.77, (7.9 + FLOOR) / 2, 4.3);
    box(iron, 2.1, 0.19, 0.22, side * 10.83, 7.83, 4.3);
    for (const dx of [-0.66, 0, 0.66]) {
      box(cabinet, 0.28, 0.33, 0.51, side * 10.83 + dx, 7.58, 4.36);
      box(trim, 0.21, 0.22, 0.06, side * 10.83 + dx, 7.56, 4.63);
    }
  }
}

import * as THREE from "three";
import { mergeStill } from "./landmarks.js";
import { buildWallOfSound, FLOOR } from "./stage.js";

const material = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });

function box(parent, color, size, at) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), color);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

function group(parent, name) {
  const node = new THREE.Group();
  node.name = name;
  parent.add(node);
  return node;
}

function mergeStageBatch(batch) {
  mergeStill(batch);
  for (const part of batch.children) {
    part.castShadow = true;
    part.receiveShadow = true;
  }
}

export function buildWinterlandStage(still, { era }) {
  const brass = material(0x9b7352), wood = material(0x624332), deck = material(0x392d2d);
  const wine = material(0x543144), cloth = material(0x37222b), grille = material(0x353237), black = material(0x221f21);

  const apron = group(still, "winterland-apron");
  box(still, deck, [23, 0.16, 13.7], [0, FLOOR - 0.08, 1.45]).name = "winterland-deck";
  box(apron, wood, [22.9, FLOOR - 0.16, 13.6], [0, (FLOOR - 0.16) / 2, 1.45]);
  box(apron, brass, [23.08, 0.08, 0.09], [0, FLOOR - 0.18, 8.33]);
  for (let x = -10.4; x <= 10.4; x += 1.6) {
    box(apron, deck, [1.34, 0.57, 0.05], [x, 0.44, 8.28]);
  }

  mergeStageBatch(apron);
  if (era === "wall") {
    const wall = group(still, "winterland-wall-of-sound");
    buildWallOfSound(wall, black, wood);
    mergeStageBatch(wall);
    return;
  }

  const proscenium = group(still, "winterland-proscenium");
  for (const sign of [-1, 1]) {
    box(proscenium, wood, [0.65, 7.1, 0.72], [sign * 11.4, 4.42, -3.22]);
    box(proscenium, brass, [0.75, 0.18, 0.81], [sign * 11.4, 7.87, -3.22]);
    // The pleated curtain is held back from the panel and the band's sides.
    for (let i = 0; i < 9; i++) {
      const x = sign * (8.3 + i * 0.37), z = -3.5 + (i % 2) * 0.17;
      box(proscenium, i % 2 ? wine : cloth, [0.39, 6.2, 0.29], [x, 4.26, z]);
    }
  }
  box(proscenium, wood, [23.7, 0.46, 0.83], [0, 8.2, -3.22]);
  box(proscenium, brass, [23.9, 0.12, 0.94], [0, 8.49, -3.22]);
  box(proscenium, wine, [22.22, 0.51, 0.26], [0, 7.74, -3.3]);

  const pa = group(still, "winterland-pa");
  const rows = era === "ballroom" || era === "roof" ? 2 : 4;
  for (const sign of [-1, 1]) {
    const x = sign * 12.22;
    box(pa, black, [2.23, 1.64, 1.55], [x, 0.82, 2.84]);
    box(pa, grille, [1.86, 1.23, 0.05], [x, 0.82, 3.625]);
    for (let row = 0; row < rows; row++) {
      const y = 2.06 + row * 0.84;
      box(pa, black, [1.82, 0.81, 1.28], [x, y, 2.74]);
      box(pa, grille, [1.54, 0.58, 0.05], [x, y, 3.39]);
    }
  }
  for (const batch of [proscenium, pa]) mergeStageBatch(batch);
}

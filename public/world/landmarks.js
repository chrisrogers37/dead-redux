/* eslint-disable */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { isDrums, isSpace, isTuning } from "./seats.js";

export const mesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };

/* One material whose colour comes from the vertices, shared by every merged mesh. It shades by the normals each part brings: a part
   whose own material is flat-shaded brings its faces' normals (colouredPart), so it is as faceted merged as it was alone, and a
   part whose material is smooth keeps its round. */
const vertexColoured = new THREE.MeshLambertMaterial({ vertexColors: true });

/* A still mesh: a Lambert one that does not glow and is not listed in `keep`. Meshes that glow (an emissive colour) or wear another
   material (unlit or shiny), and lights, are never merged. */
const isStill = (c, keep) => c.isMesh && !keep.includes(c) && c.material.isMeshLambertMaterial && c.material.emissive.getHex() === 0;

/* A mesh's geometry in the space `matrix` takes it to, with a colour per vertex: the colours it already carries when its material
   reads them (a merged mesh), else its material's colour. A flat-shaded part's normals are its faces' own, and so are those of a
   part that brings none. Only the corners' places, normals and colours are kept: the merged mesh reads nothing else. */
function colouredPart(m, matrix) {
  const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(matrix);
  if (m.material.flatShading || !geo.attributes.normal) geo.computeVertexNormals();
  for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "color"].includes(name)) geo.deleteAttribute(name);
  if (!m.material.vertexColors) {
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) m.material.color.toArray(colors, i);
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  return geo;
}

/* Merges a group's still meshes into one vertex-coloured mesh, so together they cost one draw call. */
export function mergeStill(group, keep = []) {
  const still = group.children.filter((c) => isStill(c, keep));
  if (still.length < 2) return;
  const parts = still.map((m) => {
    m.updateMatrix();
    return colouredPart(m, m.matrix);
  });
  group.remove(...still);
  group.add(new THREE.Mesh(mergeGeometries(parts), vertexColoured));
}

/* Every landmark's still parts in one mesh across the whole path. A landmark merged on its own (makeBuilders) still costs a draw call
   or two, and a view along the path from the walk's edge holds every landmark; merged across the path, their still parts cost one
   call between them. Run it after anything reads a landmark's own bounds (the camera's keep-out boxes, avatar.js), which the merge a
   landmark at a time keeps tight to its parts. A part that moves (`keep`), glows or wears another material stays in its landmark. */
export function mergeLandmarks(scene, landmarks, keep) {
  const still = landmarks.flatMap((g) => g.children.filter((c) => isStill(c, keep)));
  if (still.length < 2) return;
  scene.updateMatrixWorld(true);
  const parts = still.map((m) => colouredPart(m, m.matrixWorld));
  for (const m of still) m.removeFromParent();
  scene.add(new THREE.Mesh(mergeGeometries(parts), vertexColoured));
}

/* A song's name as its stone is picked by, so that one song has one stone however a show's taper wrote it. The rule, in order: an
   accent is dropped from its letter ("Señor" is "senor"); capitals are lowered; a leading "the" is dropped ("The Other One" is
   "Other One"); a dropped g is put back, "in'" at a word's end read as "ing" ("Throwin' Stones" is "Throwing Stones"); and then
   only letters and digits count, so a space, a comma or a segue mark changes nothing ("Deal" and "Deal ->" are one song). */
export const songKey = (title) => String(title ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^\s*the\s+/, "").replace(/in['\u2019](?![a-z])/g, "ing").replace(/[^a-z0-9]/g, "");
/* A title's number, 0 to 2^32: FNV-1a over its song's name (songKey), then mixed so the low bits spread. Never Math.random: a song
   has the same stone every day. */
export const titleHash = (title) => {
  const s = songKey(title);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return h >>> 0;
};
export const STONE_KINDS = 8;
export const stoneKind = (title) => titleHash(title) % STONE_KINDS;

/* How far a footing or a post goes on down under the landmark's own ground: a landmark stands level, and on a slope the ground
   falls away under its lower side. */
export const SUNK = 1.6;
/* A rim (path.js rimLift): a built landmark stands level, and where the ground rises under its upper side over a part that must
   show, it stands higher. Its builder says which parts, each by an outline seen from above and the height of its top: `around` is a
   regular polygon of radius r. Its first corner faces +z, as in a three.js cylinder, unless offset by `step` sides.
   `oblong` runs from one corner to the other. Builders without a rim stand level at their middle's ground. */
const around = (n, r, step = 0) => Array.from({ length: n }, (_, i) => [r * Math.sin(((i + step) / n) * 2 * Math.PI), r * Math.cos(((i + step) / n) * 2 * Math.PI)]);
const oblong = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/* The plain stone's own grey, and the tones the builders share. They are said out here, with the newest five's own depths and
   tones under them, so that those five's tests read them from here and state none of them again (landmarks.test.ts). */
export const STONE = 0x8e8a82;
export const BRASS = 0xb08a3c, TIMBER = 0x6b4e2e, DARK_TIMBER = 0x4a3520, ROOF = 0x3b2a1a, IRON = 0x55595c;
export const STRAW = 0xc9a24a, PALE_STRAW = 0xdcc079, LEATHER = 0x8a5a34, STRAP = 0x6a4426, STRING = 0xcfc8b4;
export const GREY = 0x7d7a74, PALE_STONE = 0xa9a59c, MOSS = 0x55663f, SNOW = 0xeceae4, BASALT = 0x4a3a30, PINE = 0x33503a;
/* The road sign's, the trestle's, the kite's, the pier's and the bandstand's own: how far the trestle's posts and bandstand's
   piers go down, which is as far as the ground falls under them on the path and a hand more (their builders say how far that
   is), and their tones. */
export const TRESTLE_SUNK = 7.4, BAND_SUNK = 8.75;
/* The lighthouse's footing, from where its rim lifts it (path.js rimLift), and the terrapin's legs, the same way (their
   builders say how far the ground falls under them). */
export const LIGHT_SUNK = 3.75, TERRAPIN_SUNK = 2.4, RAIN_SUNK = 3.9, POOL_SUNK = 7.8;
/* The wheel's footing and the dew's leaf, which stand higher where the ground rises over their rims (path.js rimLift), and which
   the plain SUNK no longer covers: as far as the ground falls under each below where it stands, at the lowest of every quarter
   metre of the path, on the ground any tier draws, and a hand more: 3.40 and 2.15 m. */
export const WHEEL_SUNK = 3.65, DEW_SUNK = 2.4;
/* The hitching rail's posts reach below the low side when its rail or stirrups lift it on a slope. */
export const HITCH_SUNK = 3.45;
/* The diamond's footing reaches below the 3.67 m fall measured from its lifted rim along the path. */
export const DIAMOND_SUNK = 3.9;
/* The tuning peg stands above its uphill shoulder, with the footing still buried on the downhill side. */
export const PEG_SUNK = 3;
/* The pier remains buried on its downhill side after the cap clears the hill. */
export const PIER_SUNK = 2.05;
/* The lotus footing reaches below the downhill side after its bevel clears the slope. */
export const LOTUS_SUNK = 2.8;
/* The compact cabin's foundations reach under the lower side after the porch clears the hill. */
export const CABIN_SCALE = 0.9, CABIN_SUNK = 7.1;
export const SIGN_YELLOW = 0xd4a056, SIGN_DARK = 0x3a2a1e, PLAQUE = 0xe0d9c4, POST = 0x7a5230, HANDRAIL = 0xa98a5c, PLANK_TONES = [DARK_TIMBER, 0x5a4128, 0x3d2b1a];
export const KITE_TONES = [0xd4607a, 0xe8b04b], BOW_TONES = [0x5b8fb5, 0xf0dba0];
export const PIER_PLINTH = 0x6f6a63, PIER_NICHE = 0x2a2622, CREAM = 0xd8d2c4, COPPER = [0x5f8f7f, 0x4e7a6c];
/* The lighthouse's, the eyes', the lotus bowl's, the banner's and the terrapin's own tones. */
export const SCARLET = 0xb8333a, DEEP_RED = 0x8f2630, IRIS = 0x2f6f6a, PUPIL = 0x15110d, WATER = 0xbfe3ea, BOWL_PALE = 0xd9d2b8;
/* The lotus's petals' pale tips, and the banner's own red: a vermilion, brighter and more orange than the lighthouse's scarlet,
   which against the crimson dusk read as the sky's own colour. */
export const LOTUS_PALE = 0xf1ece2, BANNER_RED = 0xe0472a;
/* How much darker the banner's cloth is in a fold: each tongue is folded down its middle, one half lit and the other in the
   fold's shade, all the way up the cloth. */
export const BANNER_FOLD = 0.78;
export const TRIM = 0xc89a3c, BEGONIA = 0xf2b7ae, HEART = 0xf0c860, BEGONIA_LEAF = 0x538550;
export const SEAM = 0x2e3524, SCUTES = [0x5d6b3a, 0x8a8548, 0x8f7440], BELLY = 0xcdbf8a, HIDE = 0x86946a, PAD = 0x6b7850, CLAW = 0xcfc4a2;
/* Box Of Rain's, the dew's, the fingerpost's and the pool's own tones, and how thick a streak of rain is round. The dew's drops are
   paler at the foot than at the tip, with a cool depth of their own (DEW_DEEP), and their rim takes DEW_RIM of the sky's light; the
   pool's ripples are lit with their normals tipped up toward the sky's by RIPPLE_LIFT. */
export const RAIN_PLANKS = [0x6b4e2e, 0x7d5c39, 0x5a4128, 0x86643f], RAIN = 0xb4cbdb, RAIN_WATER = 0x5f7a8c, CLOUD = 0xc9cdd3, CLOUD_OVER = 0xeef0f3, CLOUD_UNDER = 0x9ca1aa, RAIN_STREAK = 0.08;
export const WHEEL_PALE = 0x8a6a44, WHEEL_SPOKE = 0xa08058;
export const DEW_FOOT = 0xd2eef7, DEW_TIP = 0x7fb2cf, DEW_DEEP = 0x16303c, DEW_RIM = 1.2;
export const LEAF_FACE = 0x4f7d3f, LEAF_RIM = 0x6b9a4f, LEAF_RIB = 0x9cc07a, LEAF_VEIN = 0x62904c, LEAF_UNDER = 0x2c4a2a;
export const FINGER_BOARD = 0x3d2b1a, FINGER_BORDER = 0xe6d8a8, POOL_WATER = 0x8f86c8, RIPPLE = 0xe8eef6, RIPPLE_LIFT = 2;

/* The builders table: a title rule and the landmark it builds; a song no rule matches gets one of eight standing stones, by its title. */
export function makeBuilders(phone) {
  const stone = new THREE.MeshLambertMaterial({ color: STONE, flatShading: true });
  const wood = new THREE.MeshLambertMaterial({ color: 0x6b4e2e, flatShading: true });
  const amber = new THREE.MeshLambertMaterial({ color: 0xe8b04b, emissive: 0xe8b04b, emissiveIntensity: 0.6 });
  const moving = []; // objects that spin, bob, pulse or swell, and the flame's light (still under reduced motion)

  /* A still part's material by its colour, smooth-shaded or flat, made once. */
  const tones = new Map();
  const tone = (color, flat = false) => {
    const key = `${color}:${flat}`;
    if (!tones.has(key)) tones.set(key, new THREE.MeshLambertMaterial({ color, flatShading: flat }));
    return tones.get(key);
  };
  /* Adds a part to a landmark at a place, turned (about z, then y, then x, as three turns it), and gives it back. */
  const put = (g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = mesh(geo, mat, x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  /* Stands a thing built in its own frame (`parts`, a group) in a landmark: each of its parts joins the landmark itself, placed,
     turned and scaled as the group was, since only a landmark's own parts merge. The group's scale is the same every way: a
     scale that differed by axis would shear a turned part, which a part's own place, turn and scale cannot hold. */
  const stand = (g, parts, x, y, z, rx = 0, ry = 0, rz = 0) => {
    parts.position.set(x, y, z);
    parts.rotation.set(rx, ry, rz);
    parts.updateMatrix();
    for (const m of [...parts.children]) { m.updateMatrix(); m.applyMatrix4(parts.matrix); g.add(m); }
  };

  /* A number 0 to 1 from a corner's own place and a salt, the same on every visit, so corners that faces share move together and a
     landmark is built the same each time. */
  const roll = (x, y, z, salt) => {
    let h = Math.imul(Math.round(x * 97), 374761393) ^ Math.imul(Math.round(y * 97), 668265263) ^ Math.imul(Math.round(z * 97), 1274126177) ^ Math.imul(salt, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  /* Rough stone: a shape whose corners stand in or out from its own middle line by up to `rough` of where they were. `keep` says
     which corners stay put (a peak's tip). */
  const roughen = (geo, rough, salt, keep = () => false) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (keep(x, y, z)) continue;
      const k = 1 - rough + 2 * rough * roll(x, y, z, salt);
      pos.setXYZ(i, x * k, y, z * k);
    }
    return geo;
  };
  /* A boulder `r` across its half, rough all round. */
  const rock = (r, detail, rough, salt) => {
    const geo = new THREE.IcosahedronGeometry(r, detail), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = 1 - rough + 2 * rough * roll(x, y, z, salt);
      pos.setXYZ(i, x * k, y * k, z * k);
    }
    return geo;
  };
  /* A shape from its faces' corners, three to a face, each [x, y, z] laid end to end. */
  const solid = (corners) => new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  /* A shape turned smooth about the upright from a profile of [radius, height], foot first. */
  const lathe = (profile, sides) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
  /* Paints a shape face by face: `colour(x, y, z)` of a face's middle, in the shape's own frame, gives its hex. The part then wears
     `painted`, which reads those colours and shades flat. */
  const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const paint = (source, colour) => {
    const geo = source.index ? source.toNonIndexed() : source, pos = geo.attributes.position, colors = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 3) {
      c.setHex(colour((pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3));
      for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
    }
    return geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  };
  /* A loose stone lies with its middle LOOSE of its radius under the landmark's ground, so most of it is in the ground, it still
     shows on the level, and a slope's lower side seldom shows under it. */
  const LOOSE = -0.55;

  /* Where a landmark stands is reckoned from its outline seen from above (path.js): one that reaches further than the bears' line
     leaves room for is stood off its song's point, as far as it must go, and on the summit that is a long way. So each of these
     keeps inside the outline of the plain shape it replaced, on a phone as on a desktop, and stands where that shape stood. */

  /* My Brother Esau: two standing stones, brothers, thin as slabs. The elder is the taller and the rougher, with moss on him; the
     younger leans toward him. A small stone or two lie between their feet. They keep to the two slabs' ground: 4 m by 1.2 m. */
  function brotherStones(g) {
    put(g, rock(0.74, 1, 0.1, 5).scale(1, 4.4, 0.72), tone(0x8e8a82, true), -1.1, 3.3 - SUNK, 0, 0, 0, -0.07);
    put(g, rock(0.66, 1, 0.1, 6).scale(1, 4.2, 0.78), tone(GREY, true), 1.05, 2.45 - SUNK * 0.75, 0, 0, 0, 0.11);
    for (const [x, y, z, r] of [[-1.7, 2.4, 0.15, 0.3], [-0.55, 3.5, 0.2, 0.28], [-1.15, 1.3, 0.3, 0.3], [-1.4, 4.3, -0.2, 0.26]].slice(0, phone ? 2 : 4)) put(g, rock(r, 0, 0.18, 7).scale(1, 0.55, 1), tone(MOSS, true), x, y, z);
    for (const [x, z, r] of [[-0.1, 0.22, 0.34], [0.25, -0.28, 0.28]].slice(0, phone ? 1 : 2)) put(g, rock(r, 0, 0.2, 8 + Math.round(r * 10)).scale(1, 1.1, 1), tone(PALE_STONE, true), x, LOOSE * r, z);
  }

  /* Touch Of Grey: a great boulder with a pale vein through it, and two lesser ones against it, all within the 3 m the old one
     reached. */
  function greyBoulder(g) {
    const vein = (x, y, z) => (Math.abs(y - 0.55 * x - 0.3 * z - 0.3) < 0.34 ? SNOW : y > 1.5 && roll(x, y, z, 3) > 0.5 ? PALE_STONE : GREY);
    put(g, paint(rock(2.4, phone ? 1 : 2, 0.09, 11).scale(1, 0.85, 0.94), vein), painted, 0, 1.55, 0);
    put(g, rock(0.85, 1, 0.14, 12).scale(1, 0.8, 1), tone(0x6f6a63, true), 1.95, 0.3, 0.75);
    put(g, rock(0.6, 1, 0.16, 13).scale(1, 0.75, 1), tone(GREY, true), -2.0, 0.15, 1.1);
  }

  /* A little mountain, its foot at its own ground: a cone of eleven sides, rough but for its tip and its rim, painted by `colour`.
     It widens for PEAK_SUNK m under its ground to a rim `r` m out and round, which is the peak's outline from above, the same on
     a phone, whose peak has fewer rings. From the rim a skirt of the same eleven sides goes straight on down PEAK_SKIRT m more,
     so on a slope the rim does not hang in the air on the lower side, and the outline is no wider for it. */
  const PEAK_SUNK = 1, PEAK_SKIRT = 1;
  const peak = (r, tall, rough, salt, colour) => {
    const cone = new THREE.ConeGeometry(r, tall + PEAK_SUNK, 11, phone ? 4 : 6).translate(0, (tall - PEAK_SUNK) / 2, 0);
    const skirt = new THREE.CylinderGeometry(r, r, PEAK_SKIRT, 11).translate(0, -PEAK_SUNK - PEAK_SKIRT / 2, 0);
    return mergeGeometries([paint(roughen(cone, rough, salt, (x, y) => y > tall - 0.05 || y < 0.05 - PEAK_SUNK), colour), paint(skirt, colour)]);
  };
  /* A pine in its own frame: a trunk and three skirts of boughs. */
  const pine = (tall) => {
    const parts = new THREE.Group();
    put(parts, new THREE.CylinderGeometry(0.08 * tall, 0.11 * tall, 0.4 * tall + SUNK, 5), tone(DARK_TIMBER, true), 0, 0.2 * tall - SUNK / 2, 0);
    [[0.42, 0.5, 0.36], [0.32, 0.42, 0.62], [0.2, 0.36, 0.84]].forEach(([r, h, y], k) => put(parts, new THREE.ConeGeometry(r * tall, h * tall, 6), tone(PINE, true), 0, y * tall, 0, 0, k * 0.5, 0));
    return parts;
  };

  /* Cold Rain And Snow: a peak with snow on its top, lying lower down one side, and small pines on its lower slopes, inside its
     rim. */
  function snowPeak(g) {
    const snowline = (x, y, z) => (y > 4.3 - 0.9 * roll(Math.round(x * 2), 0, Math.round(z * 2), 21) - 0.25 * z ? SNOW : y > 2.2 && roll(x, y, z, 22) > 0.6 ? PALE_STONE : 0x8e8a82);
    put(g, peak(3, 7.4, 0.13, 20, snowline), painted, 0, 0, 0);
    for (const [x, z] of [[2.0, 0.9], [1.2, -1.85], [-2.1, 0.7]].slice(0, phone ? 1 : 3)) stand(g, pine(1.5), x, 1.1, z);
  }

  /* Fire On The Mountain: a dark peak, burnt at its top, with rocks at its foot, and the fire on it. The flame stands on the
     mountain's top, 5 m up, with its base at its own origin, so a swell grows it up and out from there. */
  function fireMountain(g) {
    /* By a face's middle: a phone's peak has fewer rings, and its top faces' middles lie 4.07 m up. */
    const burnt = (x, y, z) => (y > 3.9 ? 0x2a1d18 : roll(x, y, z, 31) > 0.72 ? 0x5e4a3c : BASALT);
    put(g, peak(2.2, 5.2, 0.14, 30, burnt), painted, 0, 0, 0);
    for (const [x, z, r] of [[1.5, 0.6, 0.45], [-1.4, 0.85, 0.4], [0.75, -1.45, 0.36]].slice(0, phone ? 1 : 3)) put(g, rock(r, 0, 0.2, 32).scale(1, 1.1, 1), tone(0x3b2e27, true), x, LOOSE * r + 0.5, z);
    /* The flame is main's one cone: three tongues in one mesh were counted at 5 swings a second at one block through the song's
       peak, where the one cone counts 3. */
    const f = mesh(new THREE.ConeGeometry(1, 2.4, 6).translate(0, 1.2, 0), new THREE.MeshLambertMaterial({ color: 0xff7a2a, emissive: 0xff7a2a, emissiveIntensity: 0.8 }), 0, 5, 0);
    g.add(f);
    moving.push({ obj: f, kind: "swell" });
    if (!phone) { const l = new THREE.PointLight(0xff8a3a, 40, 30); l.position.set(0, 6.5, 0); g.add(l); moving.push({ obj: l, kind: "flame", base: l.intensity }); }
  }

  /* A temple's column in its own frame, its foot at its own ground: a stepped base, a shaft of ten flat flutes that narrows as it
     rises, and a capital. `tall` is to the capital's top. */
  const column = (tall, capital = true) => {
    const parts = new THREE.Group(), flute = tone(PALE_STONE, true);
    put(parts, new THREE.BoxGeometry(1.7, 0.3 + SUNK, 1.7), stone, 0, 0.15 - SUNK / 2, 0);
    put(parts, new THREE.CylinderGeometry(0.72, 0.8, 0.3, 10), flute, 0, 0.45, 0);
    put(parts, new THREE.CylinderGeometry(0.5, 0.62, tall - 1.2, 10), flute, 0, 0.6 + (tall - 1.2) / 2, 0);
    if (capital) {
      put(parts, new THREE.CylinderGeometry(0.78, 0.52, 0.32, 10), flute, 0, tall - 0.44, 0);
      put(parts, new THREE.BoxGeometry(1.6, 0.28, 1.6), stone, 0, tall - 0.14, 0);
    }
    return parts;
  };
  /* Samson And Delilah: the temple as he brings it down. One column stands; the other is pushed over and broken, and the lintel
     has slipped from it: it leans from the standing column's capital down to the broken shaft. The broken column's drums and its
     capital lie fallen between the two, under the lintel, with rubble, so the whole keeps to the two columns' ground. */
  function templePillars(g) {
    stand(g, column(6), -1.6, 0, 0);
    stand(g, column(3.4, false), 1.6, 0, 0, 0, 0, -0.2);
    const flute = tone(PALE_STONE, true);
    put(g, new THREE.CylinderGeometry(0.44, 0.47, 1.4, 10), flute, 0.2, 0.2, -0.4, 0, 0.06, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.38, 0.4, 1.0, 10), flute, -0.1, 0.15, 0.47, 0, -0.08, Math.PI / 2);
    put(g, new THREE.CylinderGeometry(0.7, 0.48, 0.3, 10), flute, 0.15, 0.78, 0.05, 0.32, 0, 0.2);
    /* The lintel: its upper end lies on the standing capital's edge and its lower on the broken shaft's top, in neither. */
    put(g, new THREE.BoxGeometry(4.6, 0.6, 1.0), stone, 0.68, 4.76, 0.05, 0, 0.06, -0.875);
    if (!phone) for (const [x, z, r] of [[-0.72, 0.5, 0.26], [0.7, 0.52, 0.24], [-0.6, -0.55, 0.22]]) put(g, rock(r, 0, 0.22, 41).scale(1, 1.1, 1), tone(0x8e8a82, true), x, LOOSE * r, z);
  }

  /* Tuning: a guitar's tuning peg, taller than a bear. A turned post on a stone footing, brass collars, the string wound round it,
     and its key, a flattened oval, amber and glowing. */
  function tuningPeg(landmark) {
    const g = new THREE.Group();
    // A slightly smaller peg leaves room for the walking camera to turn beside the raised footing.
    const scale = 0.95, sunk = PEG_SUNK / scale, footTop = 0.4, footRadius = 0.84, capHeight = 0.34;
    landmark.userData.rim = [[around(8, footRadius * scale), footTop * scale]];
    const baseTop = footTop - capHeight;
    // The dark, flared skirt meets the ground while the cap reads as a separate course of stone.
    put(g, new THREE.CylinderGeometry(footRadius, 1.3, baseTop + sunk, 8, 1, true), tone(MOSS, true), 0, (baseTop - sunk) / 2, 0);
    put(g, new THREE.CylinderGeometry(footRadius, footRadius, capHeight, 8), tone(BOWL_PALE, true), 0, footTop - capHeight / 2, 0);
    put(g, new THREE.CylinderGeometry(0.62, 0.76, 0.35, 8), stone, 0, 0.575, 0);
    const post = [[0.42, 0], [0.42, 0.4], [0.3, 0.65], [0.26, 2], [0.34, 2.25], [0.34, 2.6], [0.24, 2.85], [0.22, 4.1], [0.36, 4.35], [0.36, 4.6], [0.2, 4.8]];
    put(g, lathe(post, phone ? 8 : 12), tone(TIMBER), 0, 0.75, 0);
    for (const y of [3.2, 5.2]) put(g, new THREE.TorusGeometry(0.36, 0.07, 5, 12), tone(BRASS), 0, y, 0, Math.PI / 2);
    for (let k = 0; k < (phone ? 3 : 6); k++) put(g, new THREE.TorusGeometry(0.29, 0.035, 4, 10), tone(STRING), 0, 3.75 + 0.11 * k, 0, Math.PI / 2 + 0.06);
    put(g, new THREE.CylinderGeometry(0.14, 0.2, 0.7, 8), tone(BRASS), 0, 5.85, 0);
    g.add(mesh(new THREE.SphereGeometry(1.2, 14, 10).scale(1, 0.82, 0.42), amber, 0, 7.0, 0));
    g.scale.setScalar(scale);
    stand(landmark, g, 0, 0, 0);
  }

  /* A round bale of straw lying along x in its own frame: the coil showing at each end, and two bands of twine. */
  function bale(r, long) {
    const parts = new THREE.Group();
    put(parts, new THREE.CylinderGeometry(r, r, long, phone ? 10 : 16), tone(STRAW), 0, 0, 0, 0, 0, Math.PI / 2);
    for (const end of [-1, 1]) [0.3, 0.58, 0.86].forEach((share, k) => put(parts, new THREE.TorusGeometry(share * r, 0.07, 3, phone ? 10 : 16), tone(k % 2 ? STRAW : PALE_STRAW), end * (long / 2 + 0.01), 0, 0, 0, Math.PI / 2));
    for (const x of [-long / 4, long / 4]) put(parts, new THREE.TorusGeometry(r + 0.02, 0.045, 4, phone ? 12 : 20), tone(DARK_TIMBER), x, 0, 0, 0, Math.PI / 2);
    return parts;
  }
  /* Jack Straw: two bales, the small one against the big one, and a pitchfork leaning on the big one. Each
     bale lies BALE_SUNK m into the ground, as a heavy bale settles, which also keeps it on a slope's lower side. */
  const BALE_SUNK = 0.45;
  function strawBales(g) {
    stand(g, bale(1.9, 3.6), 0, 1.9 - BALE_SUNK, 0, 0, 0.25, 0);
    stand(g, bale(1.15, 2.3), 2.9, 1.15 - BALE_SUNK, 1.5, 0, 1.2, 0);
    /* The pitchfork leans on the big bale, on the side the walker comes from, its foot in the ground and its tines up. */
    const fork = new THREE.Group();
    put(fork, new THREE.CylinderGeometry(0.06, 0.07, 3.6, 6), tone(TIMBER), 0, 1.8, 0);
    put(fork, new THREE.BoxGeometry(0.7, 0.08, 0.08), tone(IRON), 0, 3.6, 0);
    for (const x of [-0.3, 0, 0.3]) put(fork, new THREE.ConeGeometry(0.045, 0.85, 4), tone(IRON), x, 4.05, 0);
    stand(g, fork, -0.5, -0.45, -2.75, 0.36, 0.25, 0);
  }

  /* Dupree's Diamond Blues: a cut stone, its table up and its point down, held in four brass claws over a stepped stone foot. */
  function cutDiamond(g) {
    const foot = 0.45;
    g.userData.rim = [[around(8, 1.5), foot]];
    put(g, new THREE.CylinderGeometry(1.5, 1.7, foot + DIAMOND_SUNK, 8), stone, 0, (foot - DIAMOND_SUNK) / 2, 0);
    put(g, new THREE.CylinderGeometry(1.15, 1.35, 0.4, 8), stone, 0, 0.65, 0);
    put(g, new THREE.CylinderGeometry(0.6, 0.95, 0.9, 8), stone, 0, 1.3, 0);
    const pavilion = 3.18, girdle = 4.2, table = 5.05;
    const ring = (r, y, step) => around(8, r, step).map(([x, z]) => [x, y, z]);
    /* The rings on either side of the girdle turn half a facet, so adjoining triangles catch the light at different angles. */
    const rings = [ring(1.1, pavilion, -0.5), ring(1.72, girdle, 0), ring(1, table, 0.5)];
    const jewel = loft(rings, [0, table, 0], [0, 1.85, 0], () => true);
    put(g, paint(jewel, (_, y) => {
      if (y > table - 0.01) return 0xd9edf5;
      if (y > girdle) return y > (girdle + table) / 2 ? 0xbadbe9 : 0x7eb8d2;
      if (y > pavilion) return y > (pavilion + girdle) / 2 ? 0x75a8c9 : 0xabcfe4;
      return 0x6495b7;
    }), painted, 0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const turn = (k / 4) * 2 * Math.PI + Math.PI / 8, claw = new THREE.Group();
      put(claw, new THREE.CylinderGeometry(0.07, 0.1, 2.9, 5), tone(BRASS), 0, 1.45, 0);
      put(claw, new THREE.SphereGeometry(0.14, 6, 5), tone(BRASS), 0, 2.9, 0);
      stand(g, claw, 0.5 * Math.cos(turn), 1.55, 0.5 * Math.sin(turn), 0, -turn, -0.44);
    }
  }

  /* C C Rider: a hitching rail of split timber, its posts leaning as they like, a saddle over the top rail and a rope coiled on
     the end post. A phone draws three posts and no rope. */
  function hitchingRail(g) {
    const posts = phone ? [-2, 0, 2] : [-2, -1, 0, 1, 2], gap = phone ? 4.8 : 2.4;
    posts.forEach((i, k) => {
      const lean = 0.05 * Math.sin(i * 2.3 + 1);
      put(g, new THREE.CylinderGeometry(0.15, 0.2, 2.6 + HITCH_SUNK, 6), tone(TIMBER, true), i * 2.4 + (HITCH_SUNK / 2) * Math.sin(lean), 1.3 - HITCH_SUNK / 2, 0, 0, 0, lean);
      put(g, new THREE.ConeGeometry(0.19, 0.32, 6), tone(DARK_TIMBER, true), i * 2.4 - 1.44 * Math.sin(lean), 2.74, 0, 0, 0, lean);
      if (k === posts.length - 1) return;
      [[1.95, 0.13], [1.1, -0.13]].forEach(([y, z], rail) => put(g, new THREE.BoxGeometry(gap + 0.5, 0.17, 0.13), tone(rail ? DARK_TIMBER : TIMBER, true), i * 2.4 + gap / 2, y, z, 0.2 * (rail ? -1 : 1), 0, 0.03 * Math.sin(i * 3.1 + rail)));
    });
    const saddle = new THREE.Group(), hide = tone(LEATHER);
    for (const side of [-1, 1]) {
      put(saddle, new THREE.BoxGeometry(1.25, 0.95, 0.05), tone(0xc85a72), 0, -0.3, side * 0.4, side * 0.3);
      put(saddle, new THREE.BoxGeometry(1.27, 0.12, 0.06), tone(STRING), 0, -0.62, side * 0.5, side * 0.3);
    }
    put(saddle, new THREE.SphereGeometry(0.6, 12, 8).scale(1.25, 0.42, 0.85), hide, 0, 0.12, 0);
    put(saddle, new THREE.SphereGeometry(0.34, 8, 6).scale(0.4, 0.95, 1.5), hide, -0.62, 0.34, 0);
    put(saddle, new THREE.CylinderGeometry(0.07, 0.11, 0.36, 6), hide, 0.6, 0.4, 0);
    put(saddle, new THREE.SphereGeometry(0.12, 6, 5), tone(DARK_TIMBER), 0.6, 0.62, 0);
    for (const side of [-1, 1]) {
      put(saddle, new THREE.BoxGeometry(0.8, 0.6, 0.06), tone(0x7a5230), 0, -0.2, side * 0.47, side * 0.3);
      /* A stirrup's strap hangs straight down from behind the skirt's lower edge, and the stirrup from the strap's foot. */
      put(saddle, new THREE.BoxGeometry(0.07, 0.9, 0.03), tone(STRAP), 0.05, -0.85, side * 0.42);
      put(saddle, new THREE.TorusGeometry(0.15, 0.03, 4, 8), tone(IRON), 0.05, -1.4, side * 0.42, 0, Math.PI / 2);
    }
    saddle.scale.setScalar(1.35);
    stand(g, saddle, 1.2, 2.2, 0.13, 0, 0.08, 0.03);
    if (!phone) for (const [r, tip] of [[0.4, 0.15], [0.33, -0.2]]) put(g, new THREE.TorusGeometry(r, 0.05, 5, 14), tone(STRING), -4.8, 1.75, 0.24, tip, 0, 0.1);
    // The tilted lower rail and the hanging stirrups set the minimum clearance over the hill.
    g.userData.rim = [[oblong(-5.05, -0.22, 5.05, -0.04), 0.95], [oblong(1.2, -0.65, 1.35, 0.9), 0.07]];
  }

  /* Tennessee Jed: a log cabin. Six courses of logs crossing at the corners on a stone footing, a plank roof with a gable at each end,
     a stone chimney, a door and a pale window, and a porch along the front with a barrel on it. The window does not glow: in the
     deep of the night the stage is the island's one warm light. */
  function logCabin(landmark) {
    const g = new THREE.Group();
    const log = tone(TIMBER), plank = tone(DARK_TIMBER, true), round = phone ? 6 : 8;
    const footingTop = 0.3, sunk = CABIN_SUNK / CABIN_SCALE;
    const footing = (width, depth, x, z, top = footingTop) =>
      put(g, new THREE.BoxGeometry(width, top + sunk, depth), stone, x, (top - sunk) / 2, z);
    const sill = 0.12;
    const base = put(g, new THREE.BoxGeometry(5.5, footingTop - sill, 4.5), stone, 0, (footingTop + sill) / 2, 0);
    for (const x of [-2.15, 2.15]) for (const z of [-1.65, 1.65]) footing(0.9, 0.9, x, z, sill);
    for (let k = 0; k < 6; k++) {
      const y = 0.53 + 0.45 * k;
      for (const z of [-1.95, 1.95]) put(g, new THREE.CylinderGeometry(0.235, 0.235, 5.7, round), log, 0, y, z, 0, 0, Math.PI / 2);
      for (const x of [-2.45, 2.45]) put(g, new THREE.CylinderGeometry(0.235, 0.235, 4.7, round), log, x, y + 0.225, 0, Math.PI / 2);
    }
    /* A sill under each side wall, whose first log lies half a course up, and a board under each eave, where the front and back
       walls stop short of the roof. */
    for (const x of [-2.45, 2.45]) put(g, new THREE.BoxGeometry(0.4, 0.26, 3.6), plank, x, 0.42, 0);
    for (const z of [-1.95, 1.95]) put(g, new THREE.BoxGeometry(5.3, 0.34, 0.3), plank, 0, 3.17, z);
    /* The gables: a triangle of planks at each end, between the top logs and the ridge. */
    const eave = 3.25, ridge = 4.85, half = 2.25;
    const gable = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, ridge - eave)]);
    for (const x of [-2.5, 2.4]) put(g, new THREE.ExtrudeGeometry(gable, { depth: 0.1, bevelEnabled: false }), plank, x, eave, 0, 0, Math.PI / 2);
    const pitch = Math.atan2(ridge - eave, half), slope = Math.hypot(ridge - eave, half) + 0.55;
    for (const side of [-1, 1]) put(g, new THREE.BoxGeometry(6.1, 0.14, slope), tone(ROOF, true), 0, (eave + ridge) / 2 - 0.06, side * (half / 2 + 0.2), side * pitch);
    put(g, new THREE.BoxGeometry(6.2, 0.16, 0.3), tone(ROOF, true), 0, ridge + 0.1, 0);
    /* The chimney, up the back wall and past the ridge. */
    const chimney = footing(1, 0.9, 1.3, -2.3, 5.6);
    put(g, new THREE.BoxGeometry(1.25, 0.22, 1.15), tone(0x6f6a63, true), 1.3, 5.7, -2.3);
    /* The door and the window, proud of the front wall's logs. */
    put(g, new THREE.BoxGeometry(1.15, 2.1, 0.1), plank, -0.8, 1.45, 2.2);
    put(g, new THREE.BoxGeometry(0.95, 1.9, 0.12), tone(0x2e2015, true), -0.8, 1.4, 2.22);
    put(g, new THREE.SphereGeometry(0.06, 6, 5), tone(BRASS), -0.45, 1.4, 2.3);
    put(g, new THREE.BoxGeometry(1.1, 1.0, 0.1), plank, 1.25, 1.95, 2.2);
    put(g, new THREE.BoxGeometry(0.9, 0.8, 0.12), tone(0xe8c477, true), 1.25, 1.95, 2.22);
    put(g, new THREE.BoxGeometry(0.06, 0.78, 0.14), plank, 1.25, 1.95, 2.23);
    put(g, new THREE.BoxGeometry(0.88, 0.06, 0.14), plank, 1.25, 1.95, 2.23);
    /* The porch: its boards, two posts and a lean-to roof, and a barrel by the door. */
    const deck = put(g, new THREE.BoxGeometry(5.4, 0.2, 1.5), plank, 0, footingTop + 0.1, 2.95);
    for (const x of [-2.25, 0, 2.25]) footing(0.75, 0.85, x, 3.25);
    for (const x of [-2.5, 2.5]) put(g, new THREE.CylinderGeometry(0.1, 0.12, 2.35, 6), log, x, 1.67, 3.55);
    put(g, new THREE.BoxGeometry(5.9, 0.1, 1.9), tone(ROOF, true), 0, 2.98, 3.0, 0.26);
    put(g, new THREE.CylinderGeometry(0.36, 0.3, 0.85, 10), tone(0x7a5a36), -2.0, 0.92, 3.1);
    for (const y of [0.72, 1.14]) put(g, new THREE.TorusGeometry(0.345, 0.03, 4, 10), tone(IRON), -2.0, y, 3.1, Math.PI / 2);
    /* The smaller footprint fits the hill and gives passing walkers room. The door faces the approach. */
    g.scale.setScalar(CABIN_SCALE);
    stand(landmark, g, 0, 0, 0, 0, Math.PI, 0);
    // After the half turn, each rectangle still aligns with the landmark's axes.
    landmark.userData.rim = [base, deck, chimney].map((part) => {
      const { width, depth } = part.geometry.parameters;
      const { x, z } = part.position;
      const halfWidth = width * CABIN_SCALE / 2, halfDepth = depth * CABIN_SCALE / 2;
      return [oblong(x - halfWidth, z - halfDepth, x + halfWidth, z + halfDepth), footingTop * CABIN_SCALE];
    });
  }

  const BUILDERS = [
    /* The tuning peg, Drums and Space by the world's title rule (seats.js); each other landmark by its song's name anywhere in a title. */
    [{ test: isTuning }, tuningPeg],
    [/playin/i, kitePost],
    [/truckin/i, roadSign],
    [/sugar magnolia|sugaree/i, magnolia],
    [/ripple/i, stillWater],
    [/eyes/i, eyes],
    [/scarlet/i, scarletBanner],
    [/terrapin/i, terrapin],
    [/dark star/i, darkStar],
    [/morning dew/i, dewdrop],
    [/box of rain/i, rainBox],
    [/not fade/i, stonePillar],
    [/one more saturday/i, fingerpost],
    [/straw/i, strawBales],
    [/diamond/i, cutDiamond],
    [/rider/i, hitchingRail],
    [/jed/i, logCabin],
    [/esau/i, brotherStones],
    [/grey|gray/i, greyBoulder],
    [/snow/i, snowPeak],
    /* The flame stands on the mountain's top, 5 m up, with its base at its own origin, so a swell grows it up and out from there. */
    [/fire/i, fireMountain],
    [/samson/i, templePillars],
    [/wheel/i, spokedWheel],
    [/miracle/i, miracleBowl],
    [/band/i, bandstand],
    [{ test: isDrums }, drumCircle],
    [{ test: isSpace }, spaceRim],
    [/lovin/i, leaningStones],
    [/road/i, trestle],
    [/lovelight|light/i, lighthouse],
    [/blues/i, bannerPole],
  ];
  /* ---------- the standing stones ---------- */
  /* A song no rule matches gets a standing stone: one of eight kinds, by its title's number, the same on every visit. Each is cut
     from the plain block that stood for them all, 1.6 m across the path, 1.2 m along it and 4.5 m tall, and keeps inside that
     block's faces: a landmark is stood off its song's point by its outline seen from above (path.js), so a stone inside the block's
     outline is never stood further off than the block was, whatever its title. Keeping within a metre of the middle is not enough:
     a round stone 0.9 m out is wider than the block along the path, and is stood a step further off where the bears' line passes
     close.
     A stone shows the walker its broad side, as the block did, and fills the block: each kind stands most of 1.6 m across the path
     and most of 4.5 m tall, so that from the path it holds the frame the block held. A title turns no stone about: it gives the
     stone its lean, to one side or the other, and its roughness.
     Nothing trims a stone to the block: each kind's own numbers keep it there, and each kind says its widest beside them. A hewn
     ring reaches no further than its middle's offset + its half-width x (1 + its roughness), across the path (0.8 m at the most)
     and along it (0.6 m); a boulder, its radius x (1 + its roughness) x its scale, + how far off the middle it is laid. None is
     taller than 4.5 m at its full height.
     A foot goes SUNK under the ground, as every landmark's does. A landmark stands level, and on a slope the ground climbs its
     upper side: under a stone's corners it stands up to 0.75 m over the stone's own ground on the maps' steepest stand, and under
     the block's outline up to 0.85 m at the steepest place on the path. CLEAR is over both, with a hand to spare: nothing of a
     stone but its plain foot is under it. A split stone's crack ends there, a stone laid on another is over it, and a holed
     stone's hole and a stele's band are 2 m up and more. */
  const CLEAR = 0.95;
  /* A tone a little darker or lighter, and one tone with a share of another over it. */
  const shade = (hex, k) => [16, 8, 0].reduce((sum, bit) => sum | (Math.min(255, Math.round(((hex >> bit) & 255) * k)) << bit), 0);
  const blend = (hex, other, share) => [16, 8, 0].reduce((sum, bit) => sum | (Math.round(((hex >> bit) & 255) * (1 - share) + ((other >> bit) & 255) * share) << bit), 0);
  /* A stone's tones, worked out once for each of the four: its own, a shade darker and a shade lighter for its faces' grain, a
     paler one for a face where it has broken or a mason has cut it, and its own with moss on it and with lichen. The four are a
     grey, a bluestone, a sandstone and a pale rock: the grey's darkest face is the plain block's own grey (BLOCK_GREY), so no stone
     is darker than the block was, and the four stand a step apart in lightness and warm against cool, so that they are still four
     in the dusk's red light. What grows on a stone is a pale grey-green or an ochre over its own tone, never a dark coat. */
  const BLOCK_GREY = 0x8e8a82, GREY_STONE = 0x969289, BLUESTONE = 0xa8bad2, SANDSTONE = 0xcea670, PALE_ROCK = 0xe6dfcf, MOSSY = 0xa0b08c, LICHEN = 0xccb464;
  const STONE_TONES = [GREY_STONE, PALE_ROCK, BLUESTONE, SANDSTONE].map((tone) => ({ tone, dark: shade(tone, 0.95), light: shade(tone, 1.06), fresh: shade(tone, 1.15), moss: blend(tone, MOSSY, 0.55), lichen: blend(tone, LICHEN, 0.55) }));
  /* What a title's number gives its stone: its tones, which way it leans or points (`turn`, 1 or -1), how tall it stands of its
     kind's full height, and a salt for each of its pieces. Two stones of one kind differ in all four. */
  const stoneOf = (h) => ({ tones: STONE_TONES[(h >>> 8) & 3], turn: (h >>> 10) & 1 ? 1 : -1, tall: 0.975 + (0.025 * ((h >>> 13) & 7)) / 7, salt: (k) => (h >>> 11) + k });
  /* Clothes a piece face by face, by the face's middle in the landmark's frame: its stone's tone, a face here and there a shade
     darker or lighter; and on a small face over the foot, here and there, moss or lichen, so that what grows on a stone is a
     scatter of pale patches and never a whole broad face. `pale`, where a kind gives one, says which faces are freshly broken or
     cut, and those are paler and bare. A shape made of `facets` (a worked stone's flat faces, each of several triangles) is
     clothed a facet at a time, so a flat face is one tone from edge to edge. */
  const SMALL = 0.16;
  const clothe = (geo, { tone, dark, light, fresh, moss, lichen }, salt, pale = () => false) => {
    const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3), c = new THREE.Color(), facets = geo.userData.facets, worn = new Map();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      const facet = facets ? facets[i / 3] : i;
      if (!worn.has(facet)) {
        a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); m.fromBufferAttribute(pos, i + 2);
        const area = b.clone().sub(a).cross(m.clone().sub(a)).length() / 2;
        m.add(a).add(b).divideScalar(3);
        const grain = roll(m.x, m.y, m.z, salt), grown = m.y > 0.3 && area < SMALL && !facets ? roll(m.x, m.y, m.z, salt + 1) : 0.5;
        worn.set(facet, pale(m.x, m.y, m.z) ? fresh : grown > 0.92 ? moss : grown < 0.07 ? lichen : grain > 0.7 ? dark : grain < 0.2 ? light : tone);
      }
      c.setHex(worn.get(facet));
      for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
    }
    return geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  };
  /* One piece of a stone: the shape its salt gives it, clothed as that salt has it. */
  const piece = (g, tones, salt, shape, pale) => put(g, clothe(shape(salt), tones, salt, pale), painted, 0, 0, 0);
  /* A closed shape from rings of corners, each ring as many as the next, from the foot up: faces between the rings, a top that
     closes on `over` and a foot that closes on `under`. Where `skew(k)` says the corners of ring k + 1 stand half a step round from
     those of ring k, the faces between them lean both ways; elsewhere they stand corner over corner. With `flat`, each side's two
     triangles and each end's are told apart as one facet, for a worked stone's flat faces. */
  const loft = (P, over, under, skew = () => false, flat = false) => {
    const corners = [], facets = [], sides = P[0].length;
    const face = (id, ...three) => { corners.push(...three.flat()); facets.push(id); };
    for (let k = 0; k < P.length - 1; k++) {
      for (let i = 0; i < sides; i++) {
        const A = P[k], B = P[k + 1], n = (i + 1) % sides, id = 2 + k * sides + i;
        if (skew(k)) { face(id, A[i], A[n], B[i]); face(id, A[n], B[n], B[i]); } else { face(id, A[i], A[n], B[n]); face(id, A[i], B[n], B[i]); }
      }
    }
    const foot = P[0], top = P[P.length - 1];
    for (let i = 0; i < sides; i++) { face(0, top[i], top[(i + 1) % sides], over); face(1, foot[(i + 1) % sides], foot[i], under); }
    const geo = solid(corners);
    if (flat) geo.userData.facets = facets;
    return geo;
  };
  /* A closed shape that goes round a hole: `P` is its sections, in order round the hole, each the same number of corners, in order
     round the section; faces join each section to the next and the last to the first. It has no ends to close. */
  const looped = (P) => {
    const corners = [], face = (...three) => corners.push(...three.flat());
    P.forEach((A, i) => A.forEach((a, k) => {
      const B = P[(i + 1) % P.length], n = (k + 1) % A.length;
      if ((i + k) % 2) { face(a, B[k], B[n]); face(a, B[n], A[n]); } else { face(a, B[k], A[n]); face(B[k], B[n], A[n]); }
    }));
    return solid(corners);
  };
  /* A stone hewn in rings, from the foot up. A ring is [y, rx, rz, cx, cz, slant]: its height, its half-width across the path and
     along it, its middle, and how much higher its +x side stands, per metre. The corners of each ring stand half a step round from
     those of the ring under it, so the faces between lean both ways and no ring shows as a level line; each corner stands in or
     out from its ring's middle by up to `rough` of its distance, and, above the foot, up or down by a part of the gap to the next
     ring. `square` over 2 squares the section's corners. The top closes on `tip` and the foot on its own middle.
     `from` and `to` hew a part of the stone, between two of its rings: the part closes level on each of those, and the ring two
     parts share is the same in both, corner for corner, so one stands on the other with no step between them. */
  const hewn = (rings, tip, sides, rough, salt, square = 2, from = 0, to = rings.length - 1) => {
    const whole = to === rings.length - 1, middle = ([y, , , cx = 0, cz = 0]) => [cx, y, cz];
    const P = rings.slice(from, to + 1).map(([y, rx, rz, cx = 0, cz = 0, slant = 0], n) => {
      const j = from + n, gap = Math.min(n ? y - rings[j - 1][0] : 0, j < to ? rings[j + 1][0] - y : whole ? Math.abs(tip[1] - y) : 0);
      return Array.from({ length: sides }, (_, i) => {
        const a = ((i + (j % 2) / 2) / sides) * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a), k = 1 - rough + 2 * rough * roll(i, j, 0, salt);
        const x = cx + rx * k * Math.sign(s) * Math.abs(s) ** (2 / square), up = roll(i, j, 1, salt) - 0.5;
        return [x, y + slant * (x - cx) + 4 * rough * up * gap, cz + rz * k * Math.sign(c) * Math.abs(c) ** (2 / square)];
      });
    });
    return loft(P, whole ? tip : middle(rings[to]), middle(rings[from]), (k) => (from + k) % 2 === 0);
  };
  /* A kind's rings, and its tip, as a title's stone has them: turned `turn` (1, or -1 for the other way), and `tall` of their
     height above the ground. */
  const stood = (rings, turn, tall) => rings.map(([y, rx, rz, cx = 0, cz = 0, slant = 0]) => [y > 0 ? y * tall : y, rx, rz, cx * turn, cz, slant * turn]);
  const point = ([x, y, z], turn, tall) => [x * turn, y * tall, z];
  /* A shape is a hewn stone's numbers: its rings and its tip, its sides on a desktop and on a phone, the ring a phone leaves out
     (`fine`, where it leaves any out), its roughness and its section's squareness. This hews it for the tier, turned and as tall
     as told, and is the one place where a phone's stone is made the coarser. `from` and `to` are the heights of two of its rings,
     for a part of it. */
  const hewnAs = ({ rings, tip, sides, fine, rough, square }, turn, tall, salt, from, to) => {
    const kept = stood(phone && fine ? rings.filter((_, j) => !fine.includes(j)) : rings, turn, tall), at = (y) => (y === undefined ? undefined : kept.findIndex((ring) => ring[0] === y));
    return hewn(kept, point(tip, turn, tall), sides[phone ? 1 : 0], rough, salt, square, at(from), at(to));
  };
  /* A stone's heights where `base` is at the one height for every title and the stone over it is as tall as its title has it:
     over `base` they are stretched so that `top` comes to `tall` of `top`. */
  const above = (base, top, tall) => (y) => (y <= base ? y : base + ((y - base) * (top * tall - base)) / (top - base));
  /* Where the upright line through (x, z) meets a shape's faces: the highest such place (`top`), or the lowest. */
  const meets = (geo, x, z, top) => {
    const p = geo.attributes.position;
    let best = top ? -Infinity : Infinity;
    for (let i = 0; i < p.count; i += 3) {
      const x0 = p.getX(i) - x, z0 = p.getZ(i) - z, x1 = p.getX(i + 1) - x, z1 = p.getZ(i + 1) - z, x2 = p.getX(i + 2) - x, z2 = p.getZ(i + 2) - z;
      const w0 = x1 * z2 - x2 * z1, w1 = x2 * z0 - x0 * z2, w2 = x0 * z1 - x1 * z0, w = w0 + w1 + w2;
      if (Math.abs(w) < 1e-12 || ((w0 < 0 || w1 < 0 || w2 < 0) && (w0 > 0 || w1 > 0 || w2 > 0))) continue;
      const y = (w0 * p.getY(i) + w1 * p.getY(i + 1) + w2 * p.getY(i + 2)) / w;
      best = top ? Math.max(best, y) : Math.min(best, y);
    }
    return best;
  };
  /* How far a shape can come straight down before it touches the one under it: the least way from a corner of either to the
     other's face over or under it. */
  const fall = (upper, lower) => {
    const u = upper.attributes.position, l = lower.attributes.position;
    let least = Infinity;
    for (let i = 0; i < u.count; i++) least = Math.min(least, u.getY(i) - meets(lower, u.getX(i), u.getZ(i), true));
    for (let i = 0; i < l.count; i++) least = Math.min(least, meets(upper, l.getX(i), l.getZ(i), false) - l.getY(i));
    return least;
  };
  /* A stone laid on others, at (x, z): it comes straight down until it has touched every one of them, and settles LAP further.
     So it lies in each stone it is laid on, wherever on them it lands, and none is left with air under it. */
  const LAP = 0.05;
  const rest = (geo, unders, x = 0, z = 0) => {
    geo.translate(x, 0, z);
    return geo.translate(0, -Math.max(...unders.map((under) => fall(geo, under))) - LAP, 0);
  };
  /* A boulder with a flat face up and one down, to lie in a pile: an icosahedron's faces come in level pairs once one is turned up. */
  const FACE_UP = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0));
  const flatRock = (r, rough, salt) => rock(r, 0, rough, salt).applyQuaternion(FACE_UP);

  /* The plain stones: each is one piece, hewn as its numbers say and stood as its title has it. */
  const PLAIN = {
    /* A menhir: the broadest and the tallest single stone of them all, full to its shoulder, then drawn in to a point that stands
       off to one side. Widest at its belly: 0.01 + 0.755 x 1.04 = 0.795 m across, 0.54 x 1.04 = 0.562 m along. */
    menhir: { rings: [[-SUNK, 0.73, 0.52], [0.35, 0.75, 0.54], [1.0, 0.755, 0.54, 0.005], [1.7, 0.755, 0.53, 0.01], [2.4, 0.755, 0.51, 0.01], [3.05, 0.75, 0.48, 0.015], [3.6, 0.735, 0.44, 0.035], [4.0, 0.63, 0.36, 0.1], [4.28, 0.38, 0.24, 0.2]], tip: [0.3, 4.5, 0.02], sides: [9, 7], fine: [2, 5], rough: 0.04, square: 2.6 },
    /* The pair: a tall broad stone, full at its belly and drawn in a little as it rises to a top broken off aslant, and a short
       slim one beside it, under three quarters of its height, its top blunt, with a hand's gap between them from the ground up.
       The tall one reaches 0.305 + 0.46 x 1.07 = 0.797 m across, to one side, and 0.187 m to the other; the short one,
       0.51 + 0.27 x 1.07 = 0.799 m and no nearer the middle than 0.221 m: so they never meet. Along the path they reach
       0.5 x 1.07 = 0.535 m. The slanted top stands 4.28 + 0.4 x 0.385 + 0.01 = 4.44 m at its high side, and the short one 3.2 m. */
    elder: { rings: [[-SUNK, 0.45, 0.48, -0.305], [0.3, 0.46, 0.5, -0.305], [1.1, 0.46, 0.5, -0.305], [2.0, 0.45, 0.49, -0.305], [2.9, 0.43, 0.46, -0.305], [3.7, 0.4, 0.43, -0.305], [4.28, 0.36, 0.38, -0.305, 0, -0.4]], tip: [-0.46, 4.35, 0], sides: [8, 7], fine: [2, 4], rough: 0.07, square: 2.6 },
    younger: { rings: [[-SUNK, 0.265, 0.42, 0.51], [0.3, 0.27, 0.44, 0.51], [1.1, 0.27, 0.43, 0.51], [1.9, 0.26, 0.41, 0.51], [2.6, 0.245, 0.38, 0.51], [3.05, 0.22, 0.33, 0.51]], tip: [0.5, 3.2, 0], sides: [6, 5], fine: [2, 4], rough: 0.07, square: 2.6 },
  };
  const plain = (g, of, shape, part) => piece(g, of.tones, of.salt(part), (salt) => hewnAs(shape, of.turn, of.tall, salt));

  /* 0. A menhir. */
  const menhir = (g, of) => plain(g, of, PLAIN.menhir, 0);
  /* 1. A holed stone: a broad slab that leans a hand out of true, with a round hole clean through it that the sky shows through,
     and its top broken off unevenly, one shoulder gone. It is built round the hole: a section of it runs from the hole's rim out
     across its near face to its edge, over the edge and back across its far face to the rim, and there is one for each corner of
     its edge. A section's rim corner stands on the line from the hole's middle to its edge corner, so every section runs
     straight out from the hole and none crosses its neighbour, whichever corners a tier has: a slab whose sections crossed would
     fold a face over the next. Its faces are rough, the slab thins towards its edge and is worn thinner still round the hole, and
     where its top broke its edge is paler. `outline` is its edge on a desktop and on a phone, going round from its high shoulder:
     the top's five corners, down one side, the two feet, and up the other, the sides' corners spread so that the rim's are no
     more than 36 degrees apart on a desktop and 48 on a phone, and the hole is round.
     An edge corner is moved by no more than 0.008 m in or out and 0.06 m up or down, and the lean takes it 0.015 m further for
     each metre it stands over the ground: the furthest across is the corner 2.85 m up, 0.745 + 0.008 + 0.015 x 2.91 = 0.797 m.
     Along the path the slab reaches 0.25 + 0.06 = 0.31 m. Its top is no higher than 4.42 + 0.06 = 4.48 m. */
  const HOLED = {
    outline: [
      [[0.72, 4.25], [0.4, 4.42], [-0.08, 4.34], [-0.46, 4.1], [-0.74, 3.92], [-0.765, 3.25], [-0.765, 2.8], [-0.765, 2.15], [-0.75, -SUNK], [0.75, -SUNK], [0.75, 2.22], [0.745, 2.85], [0.735, 3.33]],
      [[0.72, 4.25], [0.4, 4.42], [-0.08, 4.34], [-0.46, 4.1], [-0.74, 3.92], [-0.765, 3.09], [-0.765, 2.42], [-0.75, -SUNK], [0.75, -SUNK], [0.75, 2.49], [0.74, 3.17]],
    ],
    hole: [0, 3.0, 0.34], rings: [[0.3, 0.65], [0.5]], lean: 0.015, broken: 3.6,
  };
  function holedStone(g, of) {
    piece(g, of.tones, of.salt(1), (salt) => {
      const tier = phone ? 1 : 0, [hx, hy, r] = HOLED.hole, between = HOLED.rings[tier];
      const stand = (x, y, z) => [(x + HOLED.lean * Math.max(0, y)) * of.turn, y > 0 ? y * of.tall : y, z];
      const sections = HOLED.outline[tier].map(([ex, ey], i) => {
        /* Its edge corner, a little in or out and, over the ground, up or down; its rim corner on the line to it from the hole's
           middle, a little in or out from the round; then its corners from the rim out, near face and far. */
        const far = ey > 0 ? [ex + 0.016 * (roll(i, 1, 2, salt) - 0.5), ey + 0.12 * (roll(i, 2, 2, salt) - 0.5)] : [ex, ey];
        const out = (r * (0.94 + 0.12 * roll(i, 0, 2, salt))) / Math.hypot(far[0] - hx, far[1] - hy), rim = [hx + out * (far[0] - hx), hy + out * (far[1] - hy)];
        const across = [0, ...between, 1].map((f) => [rim[0] + f * (far[0] - rim[0]), rim[1] + f * (far[1] - rim[1]), f === 0 ? 0.13 : f === 1 ? 0.19 : 0.25]);
        const side = (face) => across.map(([x, y, thick], k) => stand(x, y, face * (thick + 0.06 * roll(i, k, 3 + face, salt))));
        return [...side(-1), ...side(1).reverse()];
      });
      /* Turned the other way the slab is its own mirror, and its sections go round the hole the other way. */
      return looped(of.turn > 0 ? sections : sections.reverse());
    }, (x, y, z) => y > HOLED.broken * of.tall && Math.abs(z) < 0.14);
  }
  /* 2. A split stone: one stone cracked from its top down to ROOT, where its two halves begin, a hair apart, and lean away from each
     other as they rise, with the sky between them, to tops that are snapped off aslant. Under ROOT it is one solid, with no face
     inside it, and ROOT is CLEAR, so the crack ends over the ground on any slope. The halves' inner faces match, paler where the
     stone broke, and the lesser half is a little the shorter. Each half is the whole upper stone with every corner past the cleft
     drawn straight back to it, so the halves' outsides are one stone's and their insides the break's, the whole depth of the
     stone. They stand on the foot's top ring corner for corner, drawn in by INSET, a hair: so the foot and the two halves are
     three solids, no corner of one on another's. The whole stone reaches 0.745 x 1.07 = 0.797 m across and 0.52 x 1.07 = 0.556 m
     along, and drawing a corner back takes it no further out. Each half's top, its corners over CROWN, is snapped off aslant,
     SNAP up or down for each metre across from the stone's middle, where the half itself stands: its top is no higher than
     4.17 + 0.01 + 0.36 x 0.792 = 4.47 m. */
  const ROOT = CLEAR, HAIR = 0.002, CLEFT = (y) => HAIR + 0.06 * Math.max(0, y - ROOT), LESSER = 0.9, INSET = 0.995, CROWN = 3.82, SNAP = 0.36;
  const SPLIT = { rings: [[-SUNK, 0.66, 0.5], [0.3, 0.68, 0.52], [ROOT, 0.7, 0.52], [1.8, 0.72, 0.52], [2.7, 0.735, 0.5], [3.5, 0.745, 0.47], [4.17, 0.74, 0.44]], tip: [0, 4.19, 0], sides: [8, 6], fine: [3], rough: 0.07 };
  function splitStone(g, of) {
    /* Over the root it is as tall as its title has it. */
    const up = above(ROOT, SPLIT.tip[1], of.tall), off = 0.06 * of.turn, crown = up(CROWN);
    const whole = { ...SPLIT, rings: SPLIT.rings.map(([y, ...ring]) => [up(y), ...ring]), tip: [0, up(SPLIT.tip[1]), 0] };
    piece(g, of.tones, of.salt(2), (salt) => hewnAs(whole, of.turn, 1, salt, -SUNK, ROOT));
    for (const side of [-1, 1]) {
      const lesser = side === of.turn;
      piece(g, of.tones, of.salt(2), (salt) => {
        const half = hewnAs(whole, of.turn, 1, salt, ROOT), pos = half.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i), root = y < ROOT + 0.001, edge = off + side * CLEFT(y);
          /* The middles that its foot's faces and its top's meet at are the whole stone's, on its middle line: each is moved into
             the half, a hand from the cleft, or the faces from it to the corners drawn back to the cleft would have no area, and
             the top's could fall on one of those corners. */
          const middle = pos.getX(i) === 0 && pos.getZ(i) === 0, x = pos.getX(i) * (root ? INSET : 1);
          const drawn = middle ? edge + side * 0.2 : side * (x - edge) < 0 ? edge : x, snapped = y > crown ? y - SNAP * of.turn * drawn : y;
          pos.setXYZ(i, drawn, lesser ? ROOT + (snapped - ROOT) * LESSER : snapped, pos.getZ(i) * (root ? INSET : 1));
        }
        return half;
      }, (x, y) => y > ROOT && Math.abs(x - off) < CLEFT(lesser ? ROOT + (y - ROOT) / LESSER : y) + 0.04);
    }
  }
  /* 3. A cairn: a great stone in the ground and six lesser ones piled on it, each smaller than the one under and laid to the
     other side of it, so the pile leans this way and that. Each of them has a tone of its own. The great stone reaches
     0.74 x 1.08 = 0.799 m across and 0.54 x 1.08 = 0.583 m along; the largest laid on it, 0.06 + 0.67 x 1.1 = 0.797 m and
     0.04 + 0.74 x 0.67 x 1.1 = 0.585 m. Its top is 1.1 m up, so the first stone laid on it lies over CLEAR; and a laid stone's
     corners are no more than 0.874 of its radius over or under its middle, so the pile's top is no higher than
     1.1 + 2 x 0.874 x 0.72 x (0.67 + 0.6 + 0.53 + 0.46 + 0.38 + 0.3) - 6 x LAP = 4.5 m. */
  const CAIRN_FOOT = { rings: [[-SUNK, 0.72, 0.52], [0.2, 0.74, 0.54], [0.98, 0.62, 0.46]], tip: [0.05, 1.1, 0], sides: [6, 5], rough: 0.08 };
  function cairn(g, of) {
    let under = piece(g, of.tones, of.salt(4), (salt) => hewnAs(CAIRN_FOOT, of.turn, 1, salt)).geometry;
    [0.67, 0.6, 0.53, 0.46, 0.38, 0.3].forEach((r, k) => {
      const laid = (salt) => rest(flatRock(r, 0.1, salt).rotateY(k * 2.1).scale(1, 0.72 * of.tall, 0.74), [under], (k % 2 ? -0.06 : 0.06) * of.turn, k % 2 ? 0.04 : -0.04);
      under = piece(g, STONE_TONES[(STONE_TONES.indexOf(of.tones) + k + 1) & 3], of.salt(5 + k), laid).geometry;
    });
  }
  /* 4. A trilithon: two rough uprights, thick at the foot and drawn in as they rise, one the broader and the shorter, with a
     heavy lintel laid across them that overhangs them before and behind, and the sky through the doorway, which faces the walker
     and widens as the uprights draw in. The lintel lies on both: it is tilted as their tops are, the shorter upright's end the
     lower, so the taller upright shows. An upright's outer side stands at the block's: each ring's middle is `out` less its
     half-width x (1 + its roughness) from the block's middle, so the ring reaches 0.795 m across at the most, and its inner side
     is no nearer the middle than 0.795 - 2 x 0.31 x 1.08 = 0.125 m for the broader and 0.19 m for the other: the doorway is never
     under 0.31 m. Along the path an upright reaches 0.43 x 1.08 = 0.464 m. The lintel is hewn standing and laid over, its length
     across the path, and tilted 0.175 rad at the most a title gives it: its tip, 0.79 m out on its middle line, then reaches
     0.79 x 0.985 = 0.778 m across, and its end ring, 0.74 m out and 0.33 x 1.07 = 0.353 m off that line,
     0.74 x 0.985 + 0.353 x 0.174 = 0.79 m; along, it reaches 0.55 x 1.07 = 0.589 m. Its top is no higher than the taller
     upright's, 3.6 m, + its own thickness, 2 x 0.37 x 1.07 = 0.79 m, + the rise of its tilt, 0.79 x 0.174 = 0.137 m, - LAP: 4.48 m. */
  const UPRIGHT = { broad: [[-SUNK, 0.3], [0.3, 0.31], [1.2, 0.29], [2.1, 0.3], [2.9, 0.27], [3.36, 0.25]], slim: [[-SUNK, 0.27], [0.3, 0.28], [1.2, 0.265], [2.1, 0.275], [2.9, 0.25], [3.54, 0.23]], out: 0.795, rough: 0.08 };
  const LINTEL = { rings: [[-0.74, 0.33, 0.52], [0, 0.37, 0.55], [0.74, 0.33, 0.52]], tip: [0, 0.79, 0], sides: [6, 5], fine: [1], rough: 0.07, square: 3 };
  function trilithon(g, of) {
    /* Each upright stands on its own side; the title's turn says which is the broader and the shorter. */
    const uprights = [-1, 1].map((side) => {
      const rings = (side === of.turn ? UPRIGHT.broad : UPRIGHT.slim).map(([y, rx]) => [y, rx, 0.43, side * (UPRIGHT.out - rx * (1 + UPRIGHT.rough))]), [top, , , at] = rings[rings.length - 1];
      return { rings, tip: [at, top + 0.04, 0], sides: [6, 5], fine: [2, 4], rough: UPRIGHT.rough, square: 2.6 };
    });
    const [left, right] = uprights.map((upright, k) => piece(g, of.tones, of.salt(5 + 2 * k), (salt) => hewnAs(upright, 1, of.tall, salt)).geometry);
    const tilt = Math.atan2((uprights[1].tip[1] - uprights[0].tip[1]) * of.tall, uprights[1].tip[0] - uprights[0].tip[0]);
    piece(g, of.tones, of.salt(8), (salt) => rest(hewnAs(LINTEL, 1, 1, salt).rotateZ(Math.PI / 2 + tilt), [left, right]));
  }
  /* 5. A pair: two plain stones. */
  const stonePair = (g, of) => { plain(g, of, PLAIN.elder, 9); plain(g, of, PLAIN.younger, 10); };
  /* 6. A stele: an upright slab, worked: broad to the walker and under half as thick, its sides straight and drawn in a little
     as it rises, its top squared, with one corner broken off, and leaning a little. It has no band, no shoulder and no head:
     from the ground up it is nowhere wider than it was below. Its two broad faces are flat, and in the near one a panel is cut,
     a hand deep, as for an inscription. The panel's sill is a broad bevel and its head a sharp one, so that in shade, where only
     what looks up or down shows, it is a pale line low down and a hair of shadow high up, and no slot. It begins 1.45 m up, over
     CLEAR, and ends where the break begins. Over the panel the near face is worn back to the top, `worn` at the top itself: one
     flat facet at a slight angle, which catches the light the face under it does not. Its upright edges are chipped, each by its
     own share of the slab's thickness and no two levels alike (a phone's far two are left square).
     It wears the plain block's own grey all over, whatever its song's tone: a worked face is one flat tone, and a pale one in
     the dusk's sun reads as a casting, so a stele is weathered to the darkest a stone may be.
     `levels` are its rings' heights: its foot, the panel's sill (two, for its bevel), the panel's head (two), and its top. It is
     widest at its foot, 0.755 + 0.025 = 0.78 m across at the most and 0.26 m along: it draws in faster than it leans. */
  const STELE = { levels: [-SUNK, 1.45, 1.55, 3.57, 3.6, 4.42], wide: 0.755, deep: 0.26, taper: [0.013, 0.004], lean: 0.008, panel: [0.48, 0.1, 0.08], broken: 0.45, worn: 0.16 };
  const WORKED = Object.fromEntries(Object.keys(STONE_TONES[0]).map((worn) => [worn, BLOCK_GREY]));
  function stele(g, of) {
    const salt = of.salt(11), wide = STELE.wide + 0.025 * roll(0, 0, 3, salt), [across, splay, sunk] = STELE.panel, top = STELE.levels.length - 1;
    const P = STELE.levels.map((level, j) => {
      /* How high the level stands over the foot's own foot: the slab draws in, and leans, by that. */
      const y = level > 0 ? level * of.tall : level, h = y + SUNK, mid = STELE.lean * h, deep = STELE.deep - STELE.taper[1] * h;
      const xl = mid - wide + STELE.taper[0] * h, xr = mid + wide - STELE.taper[0] * h - (j === top ? STELE.broken : 0), zf = -deep + (j === top ? STELE.worn : 0), zb = deep;
      /* Each upright edge is chipped back by its own share of the slab's half-thickness, a little more or less at each level. */
      const cut = [0, 1, 2, 3].map((k) => (0.12 + 0.16 * roll(k, 1, 3, salt) + 0.12 * roll(k, 2 + j, 3, salt)) * deep);
      /* The panel's two sides, and how deep it is cut at this level. At the top, where the break has narrowed the face, the
         lines of its sides run on in the flat of the face, drawn in with it. */
      const pl = j === top ? xl + 0.3 * (xr - xl) : mid - across, pr = j === top ? xl + 0.7 * (xr - xl) : mid + across, cutIn = j === 2 || j === 3 ? sunk : 0;
      /* Its corners, going round as a hewn ring's do, so its faces look outward: along the near face, panel and all, then the
         far side. */
      const far = phone ? [[xl, y, zb], [xr, y, zb]] : [[xl, y, zb - cut[2]], [xl + cut[2], y, zb], [xr - cut[1], y, zb], [xr, y, zb - cut[1]]];
      const ring = [[xr - cut[0], y, zf], [pr, y, zf], [pr - splay, y, zf + cutIn], [pl + splay, y, zf + cutIn], [pl, y, zf], [xl + cut[3], y, zf], [xl, y, zf + cut[3]], ...far, [xr, y, zf + cut[0]]];
      /* Turned the other way it is its own mirror, its corners going round the other way. */
      return of.turn > 0 ? ring : ring.map(([x, ...rest]) => [-x, ...rest]).reverse();
    });
    const middle = (ring) => [0, 1, 2].map((k) => ring.reduce((sum, corner) => sum + corner[k], 0) / ring.length);
    piece(g, WORKED, salt, () => loft(P, middle(P[top]), middle(P[0]), () => false, true));
  }
  /* 7. A rock on a rock: a great uneven boulder, heavy at one shoulder and cut away under the other, its top aslant, lying on a
     squat rough stone of another tone that stands in the ground, whose top slopes, so the boulder lies tilted. The squat stone
     reaches 0.76 x 1.045 = 0.794 m across and 0.54 x 1.045 = 0.564 m along, and the lowest of its top is
     1.3 - 0.18 x 0.75 - 0.02 = 1.14 m up, over CLEAR. The boulder's rings are slanted, and each stands a little to one side of
     the one under it: at its shoulder it reaches the same 0.794 m across and 0.564 m along. From its lowest corner to its highest
     it is no more than 3.09 m, and its lowest is no higher than the squat stone's top, 1.45 m, less LAP: its top is under 4.49 m. */
  const UNDER = { rings: [[-SUNK, 0.74, 0.5], [0.25, 0.76, 0.54], [0.9, 0.76, 0.53], [1.3, 0.71, 0.47, 0, 0, 0.18]], tip: [0.05, 1.42, 0], sides: [7, 5], rough: 0.045, square: 2.6 };
  const BOULDER = { rings: [[0, 0.48, 0.34, 0.12, 0, 0.18], [0.4, 0.73, 0.5, 0.03, 0, 0.12], [1.1, 0.76, 0.54, 0, 0, 0.02], [1.8, 0.76, 0.53, 0, 0, -0.08], [2.4, 0.735, 0.48, -0.025, 0, -0.2], [2.84, 0.62, 0.38, -0.1, 0, -0.22]], tip: [-0.2, 2.99, 0], sides: [9, 7], rough: 0.045, square: 3 };
  function rockOnRock(g, of) {
    const under = piece(g, STONE_TONES[(STONE_TONES.indexOf(of.tones) + 1) & 3], of.salt(12), (salt) => hewnAs(UNDER, of.turn, of.tall, salt)).geometry;
    piece(g, of.tones, of.salt(14), (salt) => rest(hewnAs(BOULDER, of.turn, 1, salt), [under]));
  }
  /* The kinds, in the order of a title's kind (stoneKind), and the title's own stone. */
  const STONES = [menhir, holedStone, splitStone, cairn, trilithon, stonePair, stele, rockOnRock];
  const standingStone = (g, title = "") => STONES[stoneKind(title)](g, stoneOf(titleHash(title)));

  /* ---------- Drums, the blues, Space, Sugar Magnolia and Lovin' ---------- */
  /* Each of these five keeps inside the outline, seen from above, of the plain shape it replaced: the hull of that shape's parts,
     which is what a landmark is stood off its song's point by (path.js). Keeping within the old shape's furthest reach is not
     enough: a rounder shape inside that reach is wider somewhere than the old one was. None is taller than the shape it replaced
     but Space's rim, which stands round a disc that lay flat.
     A wide landmark sees more of a slope than a stone does: it stands level, and under its far side the ground falls further than
     SUNK. So each foot here goes down as far as the ground falls under its own place anywhere on the path, and a hand more. */
  const UP = new THREE.Vector3(0, 1, 0);
  /* Lays a part from one place to another and gives it back: `shape(length)` makes it upright and as long as the way between
     them, it is put at their middle, and `turn(quaternion, way)` turns it from upright to the way from the one to the other. */
  const laid = (g, mat, from, to, shape, turn) => {
    const along = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)), length = along.length();
    const m = mesh(shape(length), mat, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
    turn(m.quaternion, along.divideScalar(length));
    g.add(m);
    return m;
  };
  /* A rod from one place to another, `r` thick, of `sides` flat sides, open at its ends unless `capped`; one that tapers is
     `foot` thick where it begins. It is turned the shortest way from upright, which is all a round thing asks. */
  const rod = (g, mat, from, to, r, sides = 4, capped = false, foot = r) => { laid(g, mat, from, to, (length) => new THREE.CylinderGeometry(r, foot, length, sides, 1, !capped), (quaternion, way) => quaternion.setFromUnitVectors(UP, way)); };
  /* A shape turned about the upright from a profile of [radius, height], foot first, with `sides` flat sides. Where the profile
     meets the upright it closes on a point, with no face of no area there. */
  const turned = (profile, sides) => {
    const corners = [], at = ([r, y], i) => { const a = (i / sides) * 2 * Math.PI; return [r * Math.sin(a), y, r * Math.cos(a)]; };
    for (let k = 0; k < profile.length - 1; k++) {
      const low = profile[k], high = profile[k + 1];
      for (let i = 0; i < sides; i++) {
        if (low[0] > 0) corners.push(...at(low, i), ...at(low, i + 1), ...at(high, i + 1));
        if (high[0] > 0) corners.push(...at(low, i), ...at(high, i + 1), ...at(high, i));
      }
    }
    return solid(corners);
  };
  /* The faces between two rings of as many corners, one over the other, all round: two to a side, added to `corners`. */
  const between = (corners, lower, upper) => lower.forEach((_, i) => { const n = (i + 1) % lower.length; corners.push(...lower[n], ...lower[i], ...upper[i], ...lower[n], ...upper[i], ...upper[n]); });

  /* Drums: a drum circle, three great drums where the three plain ones stood, each as broad as the old one's ten sides let it
     be: a bass drum, broad and low, laced with rope from hoop to hoop, two beaters left on its head; a goblet drum behind it, the
     tallest, laced round its bowl; and a barrel drum with iron bands and the rods that draw its head down. Each head is a pale
     skin whose edge is turned down over the shell's rim, with a hoop under it, which is what says drum from the side.
     They stand level on a slope, and wide. Under the bass drum the ground falls 2.8 m at the path's steepest, so the shells go
     on down DRUM_SUNK. And it rises, over the landmark's own ground: under the bass drum, 1.36 m at the steepest stand the maps
     give it; under the barrel, out to its rods, 1.6 m anywhere on the path; and under the goblet, out to its rope, 2.64 m. Each
     drum's hoop begins over that: the bass drum's 1.55 m up (BASS less its head and its hoop), the barrel's 2.15 m, and the
     goblet's 2.68 m, which clears the path's one steepest place by 4 cm. So a drum's head and its hoop show wherever a show has
     stood it; only the bass drum can lose them, where the ground rises more than 1.55 m under it, which it does along some 7 %
     of the path. */
  const SKIN = 0xd9c9a0, WORN = 0xc2a878, BEATER = 0x8f6c3e, OXBLOOD = 0x8a3d2b, HONEY = 0xa3733f, DRUM_SUNK = 3.2, BASS = 1.85;
  /* A head is HEAD of skin down from its top, LIP wider than the shell all round; the hoop under it is HOOP tall and PROUD of the
     shell. */
  const HEAD = 0.16, HOOP = 0.14, LIP = 0.04, PROUD = 0.09;
  /* A drum in its own frame, its foot at its own ground: a shell turned from `profile` ([radius, height], foot first), which goes
     straight on down from its foot; its head, as high as the profile's top; and under the head the hoop that holds it. Gives its
     parts, its head's height, its hoop's radius and the height of the hoop's foot, where a rope or a rod meets it. */
  const drum = (profile, wood, metal, sides) => {
    const parts = new THREE.Group(), [rim, tall] = profile[profile.length - 1], edge = rim + LIP, hoop = rim + PROUD, worn = 0.55 * rim;
    put(parts, lathe([[profile[0][0], -DRUM_SUNK], ...profile], sides), tone(wood, true), 0, 0, 0);
    /* The head: the skin's edge turned down over the rim, and on top a ring of it round its middle, which is worn where it is
       played. */
    put(parts, new THREE.CylinderGeometry(edge, edge, HEAD, sides, 1, true), tone(SKIN, true), 0, tall - HEAD / 2, 0);
    put(parts, new THREE.RingGeometry(worn, edge, sides).rotateX(-Math.PI / 2), tone(SKIN, true), 0, tall, 0);
    put(parts, new THREE.CircleGeometry(worn, sides).rotateX(-Math.PI / 2), tone(WORN, true), 0, tall, 0);
    put(parts, new THREE.CylinderGeometry(hoop, hoop, HOOP, sides), tone(metal, true), 0, tall - HEAD - HOOP / 2, 0);
    return { parts, tall, hoop, under: tall - HEAD - HOOP };
  };
  /* A drum's lacing: one rope in `n` V's round it, between two rings, each given as the rope's own [radius, height] there. It
     goes down from the first ring to the second, then up again, turn about. */
  const lace = (parts, n, upper, lower) => {
    const at = ([r, y], k) => { const a = (k / (2 * n)) * 2 * Math.PI; return [r * Math.sin(a), y, r * Math.cos(a)]; };
    for (let k = 0; k < 2 * n; k++) { const [from, to] = k % 2 ? [lower, upper] : [upper, lower]; rod(parts, tone(STRING), at(from, k), at(to, k + 1), 0.03); }
  };
  function drumCircle(g) {
    const sides = phone ? 8 : 12;
    /* The bass drum: a straight shell, a hoop under its head and one like it near its foot, and the rope between them. Its eight
       V's turn where a phone's eight-sided shell has its corners, so each length of rope lies over a flat of the shell, clear of
       it. */
    const bass = drum([[1.62, BASS]], OXBLOOD, DARK_TIMBER, sides);
    put(bass.parts, new THREE.CylinderGeometry(bass.hoop, bass.hoop, HOOP, sides), tone(DARK_TIMBER, true), 0, 0.37, 0);
    lace(bass.parts, 8, [1.68, bass.under], [1.68, 0.44]);
    /* The beaters lie on the head, a centimetre or two into it: a stick's foot and its padded end both rest there. */
    for (const [x, z, turn] of [[-0.3, -0.4, 0.5], [0.2, 0.45, -0.4]]) {
      const beater = new THREE.Group();
      rod(beater, tone(BEATER), [-0.75, 0.025, 0], [0.62, 0.105, 0], 0.045, phone ? 4 : 6, true);
      put(beater, new THREE.SphereGeometry(0.13, phone ? 5 : 6, phone ? 3 : 4), tone(LEATHER), 0.7, 0.11, 0);
      stand(bass.parts, beater, x, bass.tall, z, 0, turn, 0);
    }
    stand(g, bass.parts, 2.4, 0, -1);
    /* The goblet drum: a foot that flares, a waist, and a bowl that widens straight to its head from `bowl` up, where an iron
       ring goes round it, so the rope lies along it; its V's turn at the shell's corners on both tiers. */
    const bowl = 1.66, goblet = drum([[0.9, 0], [0.92, 0.08], [0.68, 0.6], [0.54, 1.12], [0.57, 1.38], [0.7, bowl], [0.94, 2.72], [0.92, 2.98]], HONEY, IRON, sides);
    put(goblet.parts, new THREE.CylinderGeometry(0.78, 0.75, 0.1, sides), tone(IRON, true), 0, bowl, 0);
    lace(goblet.parts, phone ? 4 : 6, [0.99, goblet.under], [0.76, 1.71]);
    stand(g, goblet.parts, 0.6, 0, 1);
    /* The barrel drum: staves that swell to its belly, two iron bands, and rods from the upper band up into the hoop. */
    const barrel = drum([[1.06, 0], [1.13, 0.45], [1.22, 1.2], [1.25, 1.62], [1.19, 2.06], [1.12, 2.45]], TIMBER, IRON, sides);
    for (const [r, y] of [[1.185, 0.72], [1.275, 1.58]]) put(barrel.parts, new THREE.CylinderGeometry(r, r, 0.1, sides, 1, true), tone(IRON, true), 0, y, 0);
    const lugs = phone ? 4 : 6;
    for (let k = 0; k < lugs; k++) {
      const a = ((k + 0.5) / lugs) * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a);
      rod(barrel.parts, tone(IRON), [1.29 * s, 1.6, 1.29 * c], [1.235 * s, barrel.tall - HEAD - HOOP / 2, 1.235 * c], 0.03);
    }
    stand(g, barrel.parts, -2, 0, 0);
  }

  /* The blues: a banner pole. The plain one was a thin pole with a flag out to one side, and seen from above that is all the room
     there is: a pole no thicker than 0.26 m, and a banner no thicker than the old flag's 5 cm that reaches 3.1 m. So it is a
     pale turned pole with brass collars and a finial, a yard near its top, a cord from the pole's head to the yard's end, and a
     long banner in the blues' own colour hung from the yard, broad face to the walker: banded, and cut to two tails. Its bands
     are the banner's own cloth, not laid on it. */
  const BLUE = 0x5c86e0, PALE_BLUE = 0xdce8fa, POLE = 0xd8d2c4;
  /* The yard crosses the pole YARD up and is YARD_DEEP from its top to its underside; the cloth, and the yard with it, is CLOTH
     through. The pole swells to a seat for a brass collar in two places: COLLAR up, and at the yard. */
  const YARD = 11.31, YARD_DEEP = 0.12, CLOTH = 0.05, COLLAR = 2.41;
  function bannerPole(g) {
    const sides = phone ? 6 : 8, pole = [[0.125, -SUNK], [0.125, 0.45], [0.095, 0.7], [0.085, 2.2], [0.118, COLLAR - 0.09], [0.118, COLLAR + 0.09], [0.08, 2.64], [0.07, 11], [0.105, YARD - 0.19], [0.105, YARD + 0.19], [0.07, 11.6]];
    put(g, lathe(pole, sides), tone(POLE), 0, 0, 0);
    for (const y of [COLLAR, YARD]) put(g, new THREE.CylinderGeometry(0.125, 0.125, 0.1, sides, 1, true), tone(BRASS), 0, y, 0);
    /* The finial stands on the pole's own last ring. */
    put(g, turned([pole[pole.length - 1], [0.115, 11.66], [0.125, 11.76], [0.085, 11.86], [0.035, 11.9], [0, 11.99]], sides), tone(BRASS, true), 0, 0, 0);
    /* The yard, from the pole's middle, and the cord that holds its far end up, from the pole's head to the yard's top. */
    put(g, new THREE.BoxGeometry(3.08, YARD_DEEP, CLOTH), tone(DARK_TIMBER, true), 1.54, YARD, 0);
    rod(g, tone(STRING), [0, 11.8, 0], [2.9, YARD + 0.09, 0], 0.03);
    /* The banner hangs from the yard's underside: three bands of blue with two pale ones between, then the tails. */
    const left = 0.3, wide = 2.75, hung = YARD - YARD_DEEP / 2;
    let y = hung;
    for (const [deep, colour] of [[0.85, BLUE], [0.27, PALE_BLUE], [0.9, BLUE], [0.27, PALE_BLUE], [1.05, BLUE]]) {
      put(g, new THREE.BoxGeometry(wide, deep, CLOTH), tone(colour, true), left + wide / 2, y - deep / 2, 0);
      y -= deep;
    }
    const tails = new THREE.Shape([[0, 0], [0, -1.9], [wide / 2, -0.75], [wide, -1.9], [wide, 0]].map(([x, drop]) => new THREE.Vector2(x, drop)));
    put(g, new THREE.ExtrudeGeometry(tails, { depth: CLOTH, bevelEnabled: false }), tone(BLUE, true), left, y, -CLOTH / 2);
    /* The halyard comes down the pole from the yard's underside to a cleat set into it. */
    rod(g, tone(STRING), [0.17, hung, 0], [0.17, 1.45, 0], 0.03);
    put(g, new THREE.BoxGeometry(0.14, 0.3, 0.06), tone(BRASS, true), 0.13, 1.4, 0);
  }

  /* Space: main's black disc, level, 0.15 m over its own ground, in a ring of rough blue-grey stones on a wall of them. A level
     disc 10 m across lies in a slope: in the right cave, where Space is pinned, the ground stands 3.05 m over the disc at its
     edge on the hill's side, which buries half of it there as it always did, and falls 2.19 m under it on the other. Nowhere
     on the path does the ground at the disc's edge fall further than 4.64 m under the landmark's own ground, which is 4.79 m
     under the disc. So the wall goes down RIM_SUNK under that ground, and stands at the disc's very edge all round: the disc
     is a polygon, and the wall's corners are the disc's own corners, bit for bit, from the stones' shoulders, which are over
     the disc, to under it, so none of the disc shows past the wall and no gap lets the eye in under it. Further down the wall
     is rough, drawn in from that edge. Over the shoulders each stone is its own: a belly that swells in over the disc, and a
     rough head, some tall and some low, RIM_TOP up at the most, with a cleft between it and the next; its inner foot is
     RIM_UNDER up, under the disc, so its inner face comes up through the disc with no gap under it. */
  const VOID = { r: 5, sides: 24, y: 0.15 }, RIM_SUNK = 5, RIM_IN = 3.95, RIM_SHOULDER = 0.3, RIM_UNDER = 0.05, RIM_TOP = 0.8;
  /* The rim's own three blue-greys, dark to light. */
  const RIM_TONES = [0x5f6570, 0x6f7782, 0x80868f];
  /* How many of the disc's sides each stone stands along, round the ring. */
  const RIM_SPANS = [2, 1, 2, 1, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, 1, 2];
  /* The wall's levels, from the top down: RIM_EDGE, the shoulder and a level under the disc, both at the disc's very edge; then
     RIM_ROUGH, drawn in from it; and the foot. */
  const RIM_EDGE = [RIM_SHOULDER, 0.1], RIM_ROUGH = phone ? [-1.2, -2.6] : [-0.5, -1.2, -2, -2.9];
  /* A face of the rim: a shade darker or lighter here and there. */
  const rimGrain = (tint, salt, lit = () => 1) => (x, y, z) => { const rough = roll(x, y, z, salt); return shade(tint, lit(y) * (rough > 0.7 ? 0.84 : rough < 0.25 ? 1.14 : 1)); };
  function spaceRim(g) {
    const disc = mesh(new THREE.CircleGeometry(VOID.r, VOID.sides).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, VOID.y, 0);
    g.add(disc);
    /* The disc's own corners [x, z], round from +x toward +z. */
    const edge = Array.from({ length: VOID.sides }, (_, k) => { const i = ((VOID.sides - k) % VOID.sides) + 1; return [disc.geometry.attributes.position.getX(i), disc.geometry.attributes.position.getZ(i)]; });
    /* The wall, level by level: a corner under each of the disc's at each. A corner of a rough level is drawn in toward the
       middle, and stands a little higher or lower than its level; the foot's are drawn in and stand level. */
    const levels = [...RIM_EDGE, ...RIM_ROUGH, -RIM_SUNK].map((y, j) => edge.map(([x, z], i) => {
      if (j < RIM_EDGE.length) return [x, y, z];
      const k = 1 - (0.04 + 0.2 * roll(i, j, 0, 55)) / VOID.r;
      return [x * k, y + (j < RIM_EDGE.length + RIM_ROUGH.length ? 0.35 * (roll(i, j, 1, 55) - 0.5) : 0), z * k];
    }));
    const wall = [];
    for (let j = 0; j + 1 < levels.length; j++) between(wall, levels[j + 1], levels[j]);
    put(g, paint(solid(wall), rimGrain(shade(RIM_TONES[0], 0.8), 54)), painted, 0, 0, 0);
    /* The stones, each on its sides of the disc; every third one tall. */
    let first = 0;
    RIM_SPANS.forEach((span, k) => {
      const tall = k % 3 ? 0.4 + 0.25 * roll(k, 1, 0, 52) : RIM_TOP - 0.16 * roll(k, 1, 0, 52), r = (i, n) => roll(i, n, 0, 60 + k);
      /* Its ground: the disc's corners along it, then the same ones drawn in toward the disc's middle, back again, as far in as
         this stone is deep; and its heart. */
      const outer = Array.from({ length: span + 1 }, (_, i) => edge[(first + i) % VOID.sides]), m = outer.length, loop = 2 * m, deep = (RIM_IN + 0.6 * (r(0, 0) - 0.6)) / VOID.r;
      const ground = [...outer, ...outer.slice().reverse().map(([x, z]) => [x * deep, z * deep])];
      const heart = [0, 1].map((axis) => ground.reduce((sum, corner) => sum + corner[axis], 0) / loop);
      /* A ring of it: corner i is drawn `inn` of its way to the heart (past its own place, away from the heart, under 0: an
         inner corner only, which then swells in over the disc) and stands `y` up. */
      const ring = (inn, y) => ground.map(([x, z], i) => [x + (heart[0] - x) * inn(i), y(i), z + (heart[1] - z) * inn(i)]);
      const up = (i, share) => (i < m ? RIM_SHOULDER : VOID.y) + (tall - RIM_SHOULDER) * share;
      const rings = [ring(() => 0, (i) => (i < m ? RIM_SHOULDER : RIM_UNDER))];
      if (!phone) rings.push(ring((i) => (i < m ? 0.03 + 0.08 * r(i, 1) : 0.1 - 0.3 * r(i, 2)), (i) => up(i, 0.38 + 0.22 * r(i, 3))));
      rings.push(ring((i) => (i < m ? 0.28 + 0.25 * r(i, 4) : 0.22 + 0.3 * r(i, 5)), (i) => up(i, 0.7 + 0.22 * r(i, 6))));
      const top = [heart[0] * (1 + 0.06 * (r(0, 7) - 0.5)), tall, heart[1] * (1 + 0.06 * (r(1, 7) - 0.5))];
      const corners = [];
      for (let n = 0; n + 1 < rings.length; n++) between(corners, rings[n], rings[n + 1]);
      const last = rings[rings.length - 1];
      for (let i = 0; i < loop; i++) corners.push(...last[(i + 1) % loop], ...last[i], ...top);
      /* Its upward faces are the lighter, as the sky lights them. */
      put(g, paint(solid(corners), rimGrain(RIM_TONES[Math.floor(3 * roll(k, 2, 0, 53))], 56 + k, (y) => (y > RIM_SHOULDER + 0.7 * (tall - RIM_SHOULDER) ? 1.18 : 1))), painted, 0, 0, 0);
      first += span;
    });
  }

  /* Sugar Magnolia and Sugaree: a magnolia in flower, as broad and as tall as the plain bush it replaces, which was a ball 4 m
     across on the ground. A short stout trunk; a crown of leaf clumps in tiers, dark beneath and lighter where the sky is on
     them, out to the old bush's own corners seen from above and down to half a metre over the ground, with the trunk showing
     under it; and its great blossoms standing in the leaves like pale candles, each a bud of six petals (a phone's, five),
     blush at its foot. */
  const BARK = 0x6a5a4a, LEAF = 0x6da564, LEAF_LIT = 0x8cc47e, LEAF_SHADE = 0x538550, PETAL = 0xf6eee2, FLUSH = 0xf2c6d1, BLUSH = 0xd9879f;
  /* A clump of leaves is a boulder RUGGED rough, FLAT of its radius up and down. */
  const RUGGED = 0.1, FLAT = 0.84;
  function magnolia(g) {
    /* The trunk goes up into the crown's middle, which the clumps stand round. */
    put(g, new THREE.CylinderGeometry(0.2, 0.38, 1.7 + SUNK, 7), tone(BARK, true), 0, (1.7 - SUNK) / 2, 0);
    /* The clumps: where each is, its radius `r`, how far its blossom leans from upright, and how much broader the clump is
       across the path. A low tier out toward the old bush's six corners, a middle tier that fills its breadth across the path,
       a high tier at its shoulders, and the top. A phone's tree has the low tier, four of the middle one, and one broad top in
       place of the high tier. The two middle clumps at the tree's sides stand under the high tier's broad ones, so their
       blossoms `swing` round toward the walker and lean further, out from under the leaves over them. */
    const clumps = [];
    [[0.99, 0.61], [0, 1.02], [-0.99, 0.61], [-0.99, -0.61], [0, -1.02], [0.99, -0.61]].forEach(([x, z], k) => clumps.push({ x, y: k % 2 ? 1.12 : 0.98, z, r: 0.6, lean: 0.8, wide: 1 }));
    [[1.08, 0, 0.55, -1.1], [0.5, 0.85, 0.52], [-0.5, 0.85, 0.52], [-1.08, 0, 0.55, 1.1], [-0.5, -0.85, 0.52], [0.5, -0.85, 0.52]].forEach(([x, z, r, swing], k) => { if (!phone || k !== 1 && k !== 4) clumps.push({ x, y: k % 2 ? 2.04 : 1.9, z, r, lean: swing ? 1 : 0.6, wide: 1, swing }); });
    if (!phone) for (const [x, z, wide] of [[0.85, 0.1, 1.3], [-0.85, 0.1, 1.3], [0, -0.62, 1]]) clumps.push({ x, y: 2.66, z, r: 0.56, lean: 0.4, wide });
    clumps.push(phone ? { x: 0.03, y: 2.78, z: -0.03, r: 0.72, lean: 0.1, wide: 1.55 } : { x: 0.03, y: 2.98, z: -0.03, r: 0.56, lean: 0.1, wide: 1 });
    clumps.forEach(({ x, y, z, r, wide }, k) => {
      const leaves = (fx, fy, fz) => (fy > 0.28 * r ? (roll(fx, fy, fz, 61) > 0.3 ? LEAF_LIT : LEAF) : fy < -0.3 * r ? LEAF_SHADE : roll(fx, fy, fz, 62) > 0.6 ? LEAF_SHADE : LEAF);
      put(g, paint(rock(r, 1, RUGGED, 63 + k).scale(wide, FLAT, 1), leaves), painted, x, y, z);
    });
    /* The crown's heart: one dark clump inside the others, so that a gap between two of them shows leaves in shade, not the sky. */
    put(g, rock(0.95, 0, RUGGED, 62).scale(1, 1.15, 1), tone(LEAF_SHADE, true), 0, 1.8, 0);
    /* The blossoms: a bud turned from a profile, its petals pale and flushed by turns, blush at its foot. One stands on each
       clump, leaning out from the tree's middle, and on a phone a second on the top; its foot is a little way into the leaves. */
    const petals = phone ? 5 : 6;
    const bud = (size) => paint(turned([[0, 0], [0.15, 0.1], [0.2, 0.3], [0.13, 0.5], [0, 0.62]].map(([r, y]) => [r * size, y * size]), petals), (x, y, z) => (y < 0.11 * size ? BLUSH : Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 1) * petals) % 2 ? FLUSH : PETAL));
    const blossom = ({ x, y, z, r, wide }, lean, turn, size) => {
      const way = new THREE.Vector3(Math.sin(lean) * Math.cos(turn), Math.cos(lean), Math.sin(lean) * Math.sin(turn));
      /* How far out the clump's face is that way, at the least its roughness leaves it. The bud's foot is 0.1 m further in. */
      const out = (r * (1 - RUGGED)) / Math.hypot(way.x / wide, way.y / FLAT, way.z) - 0.1;
      put(g, bud(size), painted, x + way.x * out, y + way.y * out, z + way.z * out).quaternion.setFromUnitVectors(UP, way);
    };
    clumps.forEach((clump, k) => {
      const top = k === clumps.length - 1, outward = Math.atan2(clump.z, clump.x);
      /* A clump straight ahead of the tree's middle or behind it leans its blossom to one side: the old bush's outline is
         nearest there. */
      blossom(clump, clump.lean, top ? 0.6 : outward + (clump.swing ?? (Math.abs(clump.x) < 0.1 ? 0.9 : 0.5 * (roll(k, 0, 0, 64) - 0.5))), top ? 0.66 : 0.84 + 0.14 * roll(k, 1, 0, 64));
      if (top && phone) blossom(clump, 0.85, 3.6, 0.8);
    });
  }

  /* Good Lovin' and Gimme Some Lovin': two great slabs that lean on each other, where the two plain blocks leaned, each broader
     than a block was and its broad face to the walker. The taller leans in over the middle, and the other is brought in to it
     until the two touch, and LAP further, so its head lies in the taller one's side and they hold each other up, with the sky
     between them below. They are hewn like the standing stones, one pale and one warm, and keep inside the two blocks' ground:
     6.2 m by 1 m. Under an end of that ground the ground falls 1.5 m at the path's steepest, so their feet go LEAN_SUNK under.
     Their faces are bare stone in the grain of their own two tones, and what grows on them grows in one blotch on each: low on
     the weather side, which is the walker's (-z), spreading from the hearts in `growth`, each [x, y, how far it spreads]. A
     face in a blotch is one of `grown`, a muted grey-green near the stone's own tone, the deeper of the two at a heart: a shade
     under the stone's own face, no darker than its darkest, and never its brightest. Moss and lichen a face here and a face
     there, as a standing stone's small faces wear them, read on faces this large as stray bright triangles. */
  const LEAN_SUNK = 2;
  /* Their two tones, each with a shade darker and a shade lighter for its faces' grain. They are these stones' own: the standing
     stones' four tones are paler, with a narrower grain. */
  const LEAN_TONES = [PALE_STONE, 0x9a8c74].map((tone) => ({ tone, dark: shade(tone, 0.86), light: shade(tone, 1.1) }));
  const LEANING = {
    taller: { rings: [[-LEAN_SUNK, 0.72, 0.45, -2.3], [0.3, 0.74, 0.46, -2.26], [1.2, 0.74, 0.45, -1.93], [2.1, 0.73, 0.44, -1.6], [3, 0.72, 0.43, -1.27], [3.9, 0.7, 0.41, -0.94], [4.7, 0.66, 0.38, -0.65], [5.35, 0.56, 0.33, -0.41]], tip: [-0.3, 5.76, 0.02], sides: [10, 7], fine: [3], rough: 0.06, square: 3, tones: LEAN_TONES[0], grown: [0x8fa37c, 0x86986f], growth: [[-2.3, 0.8, 0.75], [-1.75, 1.85, 0.55]] },
    other: { rings: [[-LEAN_SUNK, 0.72, 0.45, 2.3], [0.3, 0.74, 0.46, 2.26], [1.1, 0.74, 0.45, 1.95], [1.9, 0.73, 0.44, 1.64], [2.7, 0.72, 0.43, 1.33], [3.5, 0.7, 0.41, 1.03], [4.2, 0.62, 0.38, 0.76], [4.85, 0.48, 0.33, 0.55]], tip: [0.42, 5.3, -0.02], sides: [10, 7], fine: [3], rough: 0.06, square: 3, tones: LEAN_TONES[1], grown: [0x8c8e68, 0x7e825e], growth: [[2.3, 0.7, 0.75], [1.7, 1.65, 0.55]] },
  };
  /* A leaning stone's bare face, by its middle in the landmark's frame: the stone's tone, a face here and there a shade darker or
     lighter. A standing stone is clothed by `clothe`, which also grows moss and lichen on a small face; these stones' growth is
     their own, below. */
  const bareFace = ({ tone, dark, light }, salt) => (x, y, z) => { const at = roll(x, y, z, salt); return at > 0.7 ? dark : at < 0.2 ? light : tone; };
  /* A leaning stone's skin, by a face's middle: its bare face, or what has grown on it. */
  const leanSkin = ({ tones, grown, growth }, salt) => {
    const bare = bareFace(tones, salt);
    return (x, y, z) => {
      /* How near the face is to a blotch's heart, as a share of how far the blotch spreads: under 1, it is in the blotch. */
      const near = z < 0 ? Math.min(...growth.map(([gx, gy, spread]) => Math.hypot(x - gx, y - gy) / spread)) : Infinity;
      return near < 0.55 ? grown[1] : near < 1 ? grown[0] : bare(x, y, z);
    };
  };
  /* A shape with its side up: what stood to its +x is over it, so that how near two stones stand, side by side, is how far one
     can fall on the other. */
  const onItsSide = (geo) => geo.clone().rotateZ(Math.PI / 2);
  function leaningStones(g) {
    const taller = hewnAs(LEANING.taller, 1, 1, 71), other = hewnAs(LEANING.other, 1, 1, 72);
    other.translate(-fall(onItsSide(other), onItsSide(taller)) - LAP, 0, 0);
    put(g, paint(taller, leanSkin(LEANING.taller, 71)), painted, 0, 0, 0);
    put(g, paint(other, leanSkin(LEANING.other, 72)), painted, 0, 0, 0);
  }

  /* ---------- Truckin', the road, Playin', Not Fade Away and Uncle John's Band ---------- */
  /* These five keep inside the outlines of the plain shapes they replace, seen from above, and under their tops, as the five
     before them do; and each holds what its plain shape held of the walker's view. Two of those outlines are slivers, a thin
     pole's with a board on its corner at its top: so the sign and the kite are flat things, built in layers where the outline
     is deep enough for each. Two are broad, and stand level on a slope: so the trestle's posts and the bandstand's plinth go
     down as far as the ground falls under them anywhere on the path. */
  /* A squared timber from one place to another: `level` across, measured level and square to its run (an upright one's is across
     the path), and `tall` the other way. Its ends are cut square. It is laid as a rod is, but not turned as one: the shortest
     turn from upright twists a level timber about its run, by the way it heads, and leaves a rail's top out of level. So its
     sides are set by its run: one level, across the run, and the other square to both. */
  const beam = (g, mat, from, to, level, tall) => laid(g, mat, from, to, (length) => new THREE.BoxGeometry(level, length, tall), (quaternion, y) => {
    const x = new THREE.Vector3().crossVectors(UP, y);
    if (x.lengthSq() < 1e-12) x.set(1, 0, 0);
    quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x.normalize(), y, new THREE.Vector3().crossVectors(x, y)));
  });
  /* A flat piece cut from a board `thick` through that stands across the path: its outline is [x, y] in the board's own face. */
  const cut = (outline, thick) => new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);

  /* Truckin': a road sign on its corner, where the plain board stood and as large. A dark board is its border; on it lies a
     yellow board, SIGN.rim smaller all round; and on the yellow are painted the bends of a winding road, with an arrow at its
     head. Under the sign a pale plaque carries two lines. The boards are turned a little askew on their post, as a sign is that
     has stood a while.
     It is built in layers, each SIGN.board through. The border board is layer 0, and its back is a millimetre inside the plain
     board's; the yellow board is layer 1; the road, and the plaque, layer 2; the plaque's lines, layer 3. A layer's face stands
     SIGN.proud nearer the walker (-z) than the face of the layer behind it, which it lies a centimetre into. The post is a
     plank behind the yellow board's face, so the sign's face is whole, and it shows only under the boards, with the plaque on
     its face.
     The plain shape's outline is deepest at its middle, where its pole stood, and comes to the board's own two faces at its
     tips: 14 cm nearer the walker at the middle for each metre in from a tip. So each layer is no wider than the outline lets
     it be at its face: the yellow board's tips are 1.03 m out, the road and the plaque keep within 0.45 m of the middle, and
     the plaque's lines and bolts within 0.4 m. */
  const SIGN = { at: 4.6, side: 1.69, rim: 0.12, askew: 0.04, back: 0.149, board: 0.06, proud: 0.05, plaque: 2.95, stroke: 0.11 };
  function roadSign(g) {
    const dark = tone(SIGN_DARK, true), iron = tone(IRON, true), { board, proud, stroke } = SIGN, bolt = new THREE.BoxGeometry(0.07, 0.07, board);
    /* Where a layer's middle stands along the path. */
    const layer = (n) => SIGN.back - board / 2 - n * proud;
    /* A stroke of paint on layer 2, between two places in the board's face; its ends run on half its width, so two strokes that
       meet at a place close the corner there. */
    const stroked = (parts, [x0, y0], [x1, y1]) => put(parts, new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0) + stroke, stroke, board), dark, (x0 + x1) / 2, (y0 + y1) / 2, layer(2), 0, 0, Math.atan2(y1 - y0, x1 - x0));
    const sign = new THREE.Group(), yellow = SIGN.side - 2 * SIGN.rim;
    put(sign, new THREE.BoxGeometry(SIGN.side, SIGN.side, board), dark, 0, 0, layer(0), 0, 0, Math.PI / 4);
    put(sign, new THREE.BoxGeometry(yellow, yellow, board), tone(SIGN_YELLOW, true), 0, 0, layer(1), 0, 0, Math.PI / 4);
    /* The road, from its foot to its head, and the arrow's two barbs. */
    const road = [[0, -0.56], [0, -0.3], [0.26, -0.02], [-0.2, 0.26], [-0.2, 0.54]], head = road[road.length - 1], barb = 0.2;
    for (let k = 0; k + 1 < road.length; k++) stroked(sign, road[k], road[k + 1]);
    for (const side of [-1, 1]) stroked(sign, head, [head[0] + side * barb, head[1] - barb]);
    /* A bolt's head over the road and one under it, where the boards are bolted to the post. A phone leaves the bolts out. */
    if (!phone) for (const y of [-0.82, 0.82]) put(sign, bolt, iron, 0, y, layer(2));
    stand(g, sign, 0, SIGN.at, 0, 0, 0, SIGN.askew);
    /* The post: its face is `inset` behind the yellow board's, and its back `inset` inside the border board's. */
    const inset = board - proud, front = layer(1) - board / 2 + inset, back = SIGN.back - inset, high = SIGN.at + 0.3;
    put(g, new THREE.BoxGeometry(0.24, high + SUNK, back - front), tone(TIMBER, true), 0, (high - SUNK) / 2, (front + back) / 2);
    put(g, new THREE.BoxGeometry(0.9, 0.34, board), tone(PLAQUE, true), 0, SIGN.plaque, layer(2));
    for (const [y, wide] of [[0.07, 0.62], [-0.07, 0.44]]) put(g, new THREE.BoxGeometry(wide, 0.08, board), dark, 0, SIGN.plaque + y, layer(3));
    /* A bolt's head at each end of the plaque, in the lines' own layer and clear of their ends. */
    if (!phone) for (const x of [-0.36, 0.36]) put(g, bolt, iron, x, SIGN.plaque, layer(3));
  }

  /* Goin' Down The Road Feeling Bad, and the railroad blues: a timber trestle with a road on it, where the plain slab lay, as
     long and nearly as broad. Its deck is one solid, its top half a centimetre under the slab's, with its planking drawn on
     it: each plank a tone of its own, never its neighbour's, and no gap between them. So where the ground rises through the
     deck it cuts it in one clean line, as it cut the slab; and the deck covers the lit band that lies along the path between
     two songs that run on (path.js buildSegues) wherever it stands over it, as the slab did.
     Along each side of the deck a handrail stands for its whole length: a top rail whose top is RAIL.top over the deck and a
     mid rail under it, on posts whose feet are in the deck and whose heads are in the top rail, nine a side and on a phone
     seven. A landmark stands level and this one is 18 m long, so on most ground the hill takes some of the deck: the rails
     are what stands clear of it, two lines with the path between them, and the trestle reads as one bridge that runs into
     the hill. They make it 1.2 m taller than the slab, which nothing else of these five is than its plain shape; seen from
     above they stand inside the deck's own edge, and the whole inside the slab's outline. The walk's camera keeps out of the
     trestle only up to its deck, as it kept out of the slab (`userData.keepOutTop`, below): the rails are open, and the
     camera does at the trestle what it would without them.
     Under the deck are two stringers and the bents: a cap under the stringers on two posts that spread as they go down, a
     cross of braces between them on the walker's side, twice over, and a girt across at each cross's foot on the far side; a
     phone has three bents, with no girts, where a desktop has five. On level ground nothing of a bent shows but its cap;
     wherever the ground falls away along the deck, it stands out from the hill on its bents.
     Three things were measured with it stood at every quarter metre of the path, turned to the path there and where its
     outline stands clear of the bears' line, as a landmark is stood (collide.js standClear), and its test holds each
     (landmarks.test.ts). The ground under a corner of a bent's post's foot lies 6.95 m under the landmark's own ground at the
     lowest: so the posts go TRESTLE_SUNK down, and their feet are 0.45 m in the ground there. Each handrail's top stands half
     a metre or more over the ground along 43 % of its length at the least, and along 56 % at the least at the stops of the
     shows that had a road song when this was written, which the test names by date. And what shows of the trestle is one
     thing, each part that shows touching another that does, at every one of those stops; on the path it is so but in three
     stretches beside the caves' mouths, 33 of the 3,151 stands, where a ridge of the hill hides a handrail and an end of
     the trestle shows beyond it. The test says how each is measured. */
  /* The deck and what carries it, from the deck down: each layer's top and how tall it is. */
  const DECK = { planks: [0.495, 0.205], stringer: [0.29, 0.22], cap: [0.07, 0.26] };
  /* The deck: how long and how broad. The handrails: how far out each stands; how high over the deck its top rail's top and
     its mid rail's middle are; how broad and how tall the top rail is, and how thick the mid rail and a post are; how far a
     post's foot goes into the deck and its head into the top rail; and where the end posts stand along the deck. */
  const SPAN = { long: 17.9, wide: 3.6 };
  const RAIL = { out: 1.72, top: 1.2, mid: 0.62, section: [0.14, 0.1], bar: 0.08, post: 0.12, foot: 0.12, head: 0.06, ends: 8.85 };
  function trestle(g) {
    /* The walk's camera keeps out of the trestle up to its deck, as it kept out of the slab: the handrails are open, and no part
       of the box the boom meets (avatar.js keepOutBox). With the rails in that box it stood 1.2 m taller, the bear's head
       stood inside it at more places beside a slope, where the camera takes no notice of a box, and the camera snapped as
       the head left it: 9.9 m in one frame at one show's stop, where it moves 0.3 m now (landmarks.test.ts). */
    g.userData.keepOutTop = DECK.planks[0];
    const timber = tone(TIMBER, true), dark = tone(DARK_TIMBER, true), post = tone(POST, true), pale = tone(HANDRAIL, true);
    const { long } = SPAN, rail = 1.15, square = 0.3, middle = ([top, tall]) => top - tall / 2;
    for (const x of [-rail, rail]) put(g, new THREE.BoxGeometry(square, DECK.stringer[1], long), timber, x, middle(DECK.stringer), 0);
    /* The deck's planks, from end to end: each one's tone a step or two on from the one before it, of the three. */
    const planks = phone ? 20 : 30, tones = [];
    for (let k = 0; k < planks; k++) tones.push(((tones[k - 1] ?? 0) + 1 + Math.floor(2 * roll(k, 0, 0, 81))) % PLANK_TONES.length);
    const plank = (x, y, z) => PLANK_TONES[tones[Math.min(planks - 1, Math.floor(((z + long / 2) / long) * planks))]];
    put(g, paint(new THREE.BoxGeometry(SPAN.wide, DECK.planks[1], long, 1, 1, planks), plank), painted, 0, middle(DECK.planks), 0);
    /* The handrails: each one's top rail, its mid rail, and its posts, evenly from end post to end post. */
    const posts = phone ? 7 : 9, floor = DECK.planks[0], top = floor + RAIL.top, foot = floor - RAIL.foot, head = top - RAIL.head;
    for (const x of [-RAIL.out, RAIL.out]) {
      put(g, new THREE.BoxGeometry(...RAIL.section, long), pale, x, middle([top, RAIL.section[1]]), 0);
      put(g, new THREE.BoxGeometry(RAIL.bar, RAIL.bar, long), pale, x, floor + RAIL.mid, 0);
      for (let k = 0; k < posts; k++) put(g, new THREE.BoxGeometry(RAIL.post, head - foot, RAIL.post), post, x, (head + foot) / 2, RAIL.ends * ((2 * k) / (posts - 1) - 1));
    }
    /* A bent's post's middle line: under its stringer at its head, `out` at its foot. Its head is INTO its cap, and the cap is
       OVER deeper than its posts before and behind: a cap as deep as its posts would have each post's head lie in the cap's own
       two faces, two timbers' tones in one plane, which flicker. */
    const under = DECK.cap[0] - DECK.cap[1], out = 1.8, INTO = 0.1, OVER = 0.01, spread = (y) => rail + ((out - rail) * (under - y)) / (under + TRESTLE_SUNK);
    /* Each cross of braces, from its foot to its head, a board's depth before the posts' middle; the girts are as far behind it. */
    const crosses = [[-2.3, -0.3], [-4.3, -2.3]], board = [0.08, 0.16], off = 0.19;
    for (const z of phone ? [-8, 0, 8] : [-8, -4, 0, 4, 8]) {
      put(g, new THREE.BoxGeometry(3, DECK.cap[1], square + 2 * OVER), dark, 0, middle(DECK.cap), z);
      for (const side of [-1, 1]) {
        beam(g, post, [side * out, -TRESTLE_SUNK, z], [side * spread(under + INTO), under + INTO, z], square, square);
        for (const [low, high] of crosses) beam(g, timber, [side * spread(low), low, z - off], [-side * spread(high), high, z - off], ...board);
      }
      if (!phone) for (const [low] of crosses) put(g, new THREE.BoxGeometry(2 * spread(low) + 0.5, board[1], board[0]), timber, 0, low, z + off);
    }
  }

  /* Playin' In The Band: a kite, flying on its line over a post, where the plain board stood on its pole. A diamond kite of four
     panels, two of the plain board's own rose and two gold, on a spine and a cross spar that show on both its faces; its line
     runs up from the post's head to where the spars cross; and from its foot hangs a tail of cord that swings out clear of the
     post, with a bow tied at each knot. A phone's tail has three bows, where a desktop's has five.
     The plain shape's outline is 0.3 m deep at its middle and the board's own 8 cm at its tips, so the kite is flat: its sail
     is KITE.sail through and its spars a centimetre proud of each face, its line lies on its near spar's face, and its bows
     are cut from the sail's cloth. The kite is nearly as broad as the plain board was, corner to corner, and taller than it. */
  const KITE = { wing: 1.2, nose: 0.9, tail: 1.9, tilt: 0.2, at: [0.08, 7.98], sail: 0.06, line: 0.03 };
  /* A panel of a sail `thick` through, between its middle and two of its corners, each [x, y] in the sail's own face, the
     corners in their order round the sail as its far side sees them go clockwise: its near face, its far one, and its edge
     from the one corner to the other. Its other two sides are the panels' beside it, so a sail's panels close it between them. */
  const panel = (middle, from, to, thick) => {
    const near = ([x, y]) => [x, y, -thick / 2], far = ([x, y]) => [x, y, thick / 2];
    return solid([near(middle), near(from), near(to), far(middle), far(to), far(from), near(from), far(to), near(to), near(from), far(from), far(to)].flat());
  };
  /* A bow in its own frame, its knot at the middle and the cord running along x: two wings drawn in to a waist. */
  const BOW = [[-0.13, 0.3], [0.13, 0.3], [0.03, 0], [0.13, -0.3], [-0.13, -0.3], [-0.03, 0]];
  function kitePost(g) {
    const high = 5;
    put(g, new THREE.CylinderGeometry(0.1, 0.13, high + SUNK, 6), tone(TIMBER, true), 0, (high - SUNK) / 2, 0);
    /* The kite in its own frame, the spars' crossing at its middle: its nose, a wing, its foot, the other wing. */
    const kite = new THREE.Group(), { wing, nose, tail, sail, line } = KITE, spar = tone(DARK_TIMBER, true), string = tone(STRING);
    const corners = [[0, nose], [wing, 0], [0, -tail], [-wing, 0]], thick = sail + 0.02, short = 0.05, broad = 0.07;
    corners.forEach((corner, k) => put(kite, panel([0, 0], corner, corners[(k + 1) % corners.length], sail), tone(KITE_TONES[k % 2], true), 0, 0, 0));
    beam(kite, spar, [0, short - tail, 0], [0, nose - short, 0], broad, thick);
    beam(kite, spar, [short - wing, 0, 0], [wing - short, 0, 0], thick, broad);
    const [cx, cy] = KITE.at, sin = Math.sin(KITE.tilt), cos = Math.cos(KITE.tilt);
    stand(g, kite, cx, cy, 0, 0, 0, -KITE.tilt);
    /* The line, from inside the post's head to where the spars cross, its side on the near spar's face. */
    const before = -(thick / 2 + line);
    rod(g, string, [0, high - 0.12, before], [cx, cy, before], line);
    /* The tail, from the kite's foot: each knot is this far from the foot, and a bow is tied at each after it, across the cord. */
    const knots = [[0, 0], [0.3, -0.4], [0.64, -0.78], [0.84, -1.26], [0.94, -1.78], [0.98, -2.3]].slice(0, phone ? 4 : 6).map(([x, y]) => [cx - tail * sin + x, cy - tail * cos + y]);
    for (let k = 1; k < knots.length; k++) {
      const [x0, y0] = knots[k - 1], [x, y] = knots[k], turn = Math.atan2(y - y0, x - x0);
      rod(g, string, [x0, y0, 0], [x, y, 0], line);
      put(g, cut(BOW, sail), tone(BOW_TONES[k % 2], true), x, y, 0, 0, 0, turn);
    }
  }

  /* Not Fade Away: a lantern on a stone pier, where the plain block stood with its ball on it. The pier is built: a plinth
     nearly as broad as the block; six courses of dressed stone, drawn in a little as they rise, each of two blocks whose joint steps from
     side to side up the pier, the blocks of three greys and their corners a little out of true; in its near face a niche, two
     courses tall, dark inside, with a pale sill under it and a pale keystone over it; and a cornice, a cap as broad as the
     block, and a block for the lantern to stand on. The lantern is an iron cage, a ring at its foot and one at its top with
     bars between, and in it main's own ball, which glows and pulses as it did: its size, its place and its material are main's.
     No bar stands before the ball's middle as the walker sees it. A phone's cage has four bars, where a desktop's has six. */
  const PIER = { wide: 1.5, deep: 1.08, draw: 0.03, foot: 0.55, course: 0.55, courses: 6, niche: [3, 4], bay: 0.3, recess: 0.3, cornice: 0.15, cap: 0.22 };
  const CAGE = { r: 0.47, bar: 0.03, foot: 4.5, top: 5.35, ring: 0.1 };
  /* How far a block of the pier is keyed into the courses over and under it, so that no two tops lie in one plane. */
  const KEYED = 0.01;
  const BALL = { r: 0.4, y: 5 };
  function stonePillar(g) {
    const greys = [STONE, GREY, PALE_STONE], rows = Array.from({ length: PIER.courses }, (_, k) => k), nicheTop = PIER.niche[PIER.niche.length - 1];
    /* A dressed block, its corners a little out of true: from its low corner [x0, y0, z0] to its high one. With `near`, its near
       face is of that tone and the rest of its own. */
    const block = (x0, y0, z0, x1, y1, z1, hex, salt, near) => {
      const geo = roughen(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), 0.02, salt);
      return near === undefined ? put(g, geo, tone(hex, true), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2) : put(g, paint(geo, (x, y, z) => (z < (z0 - z1) / 4 ? near : hex)), painted, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    };
    /* A course's foot, and its half-breadth and half-depth. */
    const level = (k) => PIER.foot + k * PIER.course, half = (k) => [(PIER.wide - k * PIER.draw) / 2, (PIER.deep - k * PIER.draw) / 2];
    // The pale bevel stays legible above the hill; the darker masonry continues below it.
    const plinthWidth = 1.56, plinthDepth = 1.16, halfHeight = (PIER.foot + PIER_SUNK) / 2;
    const shoulder = halfHeight - 0.24;
    const plinth = new THREE.BoxGeometry(plinthWidth, 2 * halfHeight, plinthDepth, 1, 2, 1), corners = plinth.attributes.position;
    for (let i = 0; i < corners.count; i++) {
      const y = corners.getY(i);
      if (y > 0) continue;
      corners.setXYZ(i, 0.96 * corners.getX(i), y < 0 ? y : shoulder, 0.96 * corners.getZ(i));
    }
    put(g, paint(plinth, (x, y) => y > shoulder ? CREAM : PIER_PLINTH), painted, 0, PIER.foot - halfHeight, 0);
    g.userData.rim = [[oblong(-plinthWidth / 2, -plinthDepth / 2, plinthWidth / 2, plinthDepth / 2), PIER.foot]];
    for (const k of rows) {
      const [w, d] = half(k), grey = (n) => greys[Math.floor(greys.length * roll(k, n, 0, 91))], salt = 92 + 3 * k, LAP = 0.015;
      /* A niche's course is two jambs; the course over it, two blocks and the keystone between them, proud of them; any other,
         two blocks that lap at their joint. Of two blocks that lap, the second is KEYED taller at its top and at its foot, into
         the courses over and under it, and so is the keystone: laid at one height, the two would have their tops in one
         plane where they lap, one grey over another. */
      const jambs = PIER.niche.includes(k), keystone = k === nicheTop + 1, joint = jambs || keystone ? PIER.bay - (jambs ? 0 : LAP) : (k % 2 ? 0.24 : -0.24) + LAP, keyed = jambs || keystone ? 0 : KEYED;
      block(-w, level(k), -d, jambs || keystone ? -joint : joint, level(k + 1), d, grey(0), salt);
      block(jambs || keystone ? joint : joint - 2 * LAP, level(k) - keyed, -d + (jambs ? 0 : 0.02 * roll(k, 5, 0, 91)), w, level(k + 1) + keyed, d, grey(1), salt + 1);
      if (keystone) block(-PIER.bay, level(k) - KEYED, -d - 0.03, PIER.bay, level(k + 1) + KEYED, d, PALE_STONE, salt + 2);
    }
    /* The niche: one block between the jambs, keyed into the course under it and into the keystone, whose near face is the
       niche's dark back, PIER.recess in from the pier's face, and which goes on to the pier's back, NICHE_BACK short of the
       jambs' backs: stone there, a shallow panel, where a block that stopped short would leave a second niche in the back. And
       the sill, proud of the face, its top KEYED under the niche's floor. */
    const sill = level(PIER.niche[0]), face = -half(PIER.niche[0])[1], NICHE_BACK = 0.03;
    block(-PIER.bay - 0.02, sill - KEYED, face + PIER.recess, PIER.bay + 0.02, level(nicheTop + 1) + KEYED, half(nicheTop)[1] - NICHE_BACK, greys[1], 110, PIER_NICHE);
    put(g, new THREE.BoxGeometry(0.84, 0.1, 0.22), tone(PALE_STONE, true), 0, sill - KEYED - 0.05, -0.49);
    /* The cornice, the cap, and the block the lantern stands on, up to the cage's foot. */
    const shaft = level(PIER.courses), under = shaft + PIER.cornice, over = under + PIER.cap;
    put(g, new THREE.BoxGeometry(1.5, PIER.cornice, 1.1), tone(GREY, true), 0, (shaft + under) / 2, 0);
    put(g, new THREE.BoxGeometry(1.6, PIER.cap, 1.2), tone(PALE_STONE, true), 0, (under + over) / 2, 0);
    put(g, new THREE.BoxGeometry(1.24, CAGE.foot - over, 1.04), tone(greys[0], true), 0, (over + CAGE.foot) / 2, 0);
    /* The lantern's cage: its bars stand half a step round from the walker's line, so none is before the ball's middle. */
    const iron = tone(IRON, true), bars = phone ? 4 : 6;
    put(g, new THREE.CylinderGeometry(0.55, 0.58, CAGE.ring, phone ? 6 : 8), iron, 0, CAGE.foot + CAGE.ring / 2, 0);
    for (let k = 0; k < bars; k++) {
      const a = ((k + 0.5) / bars) * 2 * Math.PI, x = CAGE.r * Math.sin(a), z = CAGE.r * Math.cos(a);
      rod(g, iron, [x, CAGE.foot + CAGE.ring, z], [x, CAGE.top, z], CAGE.bar);
    }
    put(g, new THREE.TorusGeometry(CAGE.r, 0.04, 4, phone ? 8 : 10), iron, 0, CAGE.top, 0, Math.PI / 2);
    const ball = mesh(new THREE.SphereGeometry(BALL.r, 8, 6), new THREE.MeshLambertMaterial({ color: 0xe8b04b, emissive: 0xe8b04b, emissiveIntensity: 0.6 }), 0, BALL.y, 0);
    g.add(ball);
    moving.push({ obj: ball, kind: "pulse" });
  }

  /* Uncle John's Band: a bandstand, eight-sided as the plain roof was and as broad, a corner of it toward the walker as the
     roof's was. A stone plinth as broad as the plain floor, a timber deck on it at the plain floor's height, and two stone
     steps up to it on the side that looks to the walker's right; eight turned posts, one at each corner, cream; between them
     a rail, a top one and a bottom one with a cross of laths between, in every bay but the steps'; and the roof: an eave's
     board and soffit, three courses of copper green, the middle one the darker, that rise more gently as they go, a cupola
     under its own cap, and a brass ball on that. A phone's posts are four-sided and simpler, and its rail has no laths.
     On a slope the stand rises just enough to expose its plinth and both treads. Sampled every quarter metre of the path on
     all three terrain grids, the ground under their downhill corners falls up to 8.42 m below that lifted origin.
     BAND_SUNK keeps the piers rooted there. The step bottoms sit a centimetre above the pier bottoms. */
  const BAND = { sides: 8, plinth: [4, 0.45], deck: 3.88, floor: 0.8, posts: 3.55, steps: 3, tread: 0.27, rail: [0.95, 0.2], soffit: 0.16 };
  /* The roof's courses, each ring [radius, height], from the eave up to the cupola's foot. */
  const BAND_ROOF = [[4.6, 3.8], [3.45, 4.4], [2.2, 4.9], [0.95, 5.28]];
  function bandstand(g) {
    const { sides, floor } = BAND, [plinth, plinthTop] = BAND.plinth, [roof, eave] = BAND_ROOF[0], cream = tone(CREAM, true);
    /* Round the stand by its corners: corner k is at this turn, and the side after it looks out half a step further round. */
    const turn = (k) => (k / sides) * 2 * Math.PI, at = (r, k) => [r * Math.sin(turn(k)), r * Math.cos(turn(k))];
    g.userData.rim = [[around(sides, plinth), plinthTop]];
    // A shallow stone apron over four timber piers leaves the downhill side open.
    // Each pier sits directly under a corner post and reaches the soil below the deck.
    const apronBottom = 0.03, pierTop = 0.12;
    put(g, new THREE.CylinderGeometry(plinth, plinth, plinthTop - apronBottom, sides), stone, 0, (plinthTop + apronBottom) / 2, 0);
    for (const k of [1, 3, 5, 7]) {
      const [x, z] = at(BAND.posts, k);
      // The ends stay inside the apron and the ground; only the four faces can show.
      put(g, new THREE.CylinderGeometry(0.38, 0.38, pierTop + BAND_SUNK, 4, 1, true), cream, x, (pierTop - BAND_SUNK) / 2, z, 0, Math.PI / 4);
    }
    put(g, new THREE.CylinderGeometry(BAND.deck, BAND.deck, floor - plinthTop, sides), tone(TIMBER, true), 0, (floor + plinthTop) / 2, 0);
    /* The steps, the upper one first: each a tread deep and a third of the floor's height over the one below, against the
       plinth's side and a centimetre into what is behind it. The masonry extends to the ground on the downhill side. */
    const out = turn(BAND.steps + 0.5), side = plinth * Math.cos(Math.PI / sides), LAP = 0.01;
    const sin = Math.sin(out), cos = Math.cos(out), width = 1.8, depth = BAND.tread + LAP;
    for (const n of [2, 1]) {
      const d = side + (2.5 - n) * BAND.tread - LAP / 2, high = (n * floor) / 3;
      const tread = oblong(-width / 2, d - depth / 2, width / 2, d + depth / 2).map(([x, z]) => [x * cos + z * sin, z * cos - x * sin]);
      g.userData.rim.push([tread, high]);
      put(g, new THREE.BoxGeometry(width, high + BAND_SUNK - LAP, depth), tone(PALE_STONE, true), d * sin, (high - BAND_SUNK + LAP) / 2, d * cos, 0, out, 0);
    }
    /* The posts, from the floor up into the eave's soffit. */
    const soffit = eave - BAND.soffit, tall = soffit - floor + 0.04;
    const profile = phone ? [[0.16, 0], [0.1, 0.4], [0.09, tall - 0.32], [0.14, tall - 0.2]] : [[0.17, 0], [0.17, 0.28], [0.11, 0.42], [0.1, 1.04], [0.14, 1.12], [0.09, tall - 0.32], [0.15, tall - 0.2]];
    for (let k = 0; k < sides; k++) { const [x, z] = at(BAND.posts, k); put(g, lathe([...profile, [profile[profile.length - 1][0], tall]], phone ? 4 : 6), tone(CREAM), x, floor, z); }
    /* The rail, post to post: a top rail, a bottom one, and on a desktop a cross of laths between them. */
    const [top, bottom] = BAND.rail.map((y) => floor + y);
    for (let k = 0; k < sides; k++) {
      if (k === BAND.steps) continue;
      const [x0, z0] = at(BAND.posts, k), [x1, z1] = at(BAND.posts, k + 1);
      for (const [y, deep] of [[top, 0.1], [bottom, 0.08]]) beam(g, cream, [x0, y, z0], [x1, y, z1], 0.1, deep);
      if (!phone) for (const [from, to] of [[bottom, top], [top, bottom]]) beam(g, cream, [x0, from, z0], [x1, to, z1], 0.06, 0.08);
    }
    /* The roof: the eave's board and soffit, the courses, the cupola, its cap, and the ball. */
    // The underside follows the roof up to the cupola, with a flat ledge over the posts.
    const [cupola, crown] = BAND_ROOF[BAND_ROOF.length - 1];
    put(g, turned([[0, crown + 0.08], [cupola, crown - 0.10], [3.2, soffit], [roof, soffit], [roof, eave]], sides), cream, 0, 0, 0);
    for (let k = 0; k + 1 < BAND_ROOF.length; k++) {
      const [r0, y0] = BAND_ROOF[k], [r1, y1] = BAND_ROOF[k + 1];
      put(g, new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true), tone(COPPER[k % 2], true), 0, (y0 + y1) / 2, 0);
    }
    /* The cupola's cap has an eave of its own: its underside, its edge, and its slope up to a point. */
    const drum = 0.16, under = crown + drum, tip = under + 0.26, ball = 0.08;
    put(g, new THREE.CylinderGeometry(cupola, cupola, drum, sides, 1, true), cream, 0, crown + drum / 2, 0);
    put(g, turned([[0, under], [1.2, under], [1.2, under + 0.06], [0, tip]], sides), tone(COPPER[1], true), 0, 0, 0);
    put(g, new THREE.SphereGeometry(ball, phone ? 4 : 6, phone ? 2 : 4), tone(BRASS), 0, tip + 0.01, 0);
  }

  /* ---------- Lovelight, Eyes Of The World, I Need A Miracle, Scarlet Begonias and Terrapin Station ---------- */
  /* Each of these five keeps inside the outline, seen from above, of the plain shape it replaced, and under its top, as the
     batches before it do: a landmark is stood off its song's point by its outline (path.js), and the walk's camera and the
     crowd keep out of its box (avatar.js, crowd.js).
     Three of them hold a light, and each light is main's own part: the lighthouse's lamp, the eyes' two balls and the
     miracle's light are the shapes main drew, in main's materials, and move as they did. The light show was counted with
     them. What is built here stands under a light, round it or over it, and none of it glows.
     The renderer does not smooth an edge, so a part thinner than a pixel breaks into specks that come and go as the eye
     moves. No post, rail, stalk or pole here is thinner than 13 cm, which is two pixels of a desktop's frame from 50 m: the
     lighthouse's gallery has a stout rail on a few stanchions, not a wire one, and the banner hangs by loops of cloth and
     has no cords.
     Two of them are broad, and stand level on a slope: so the lighthouse's footing and the terrapin's legs go down as far as
     the ground falls under them anywhere on the path, and a hand more, as the trestle's posts do. */

  /* Lovelight, Smokestack Lightning, Lazy Lightnin': a lighthouse, where the plain tower stood, as tall and on a footing as
     broad. The footing is main's tower's own foot, eight-sided and 1.6 m out, so the outline is main's. On it a step, and a
     tower in seven hoops, white and red turn about, a flat of it toward the walker with a door in a pale surround and two
     windows over it; a corbel under the gallery; the gallery's deck, its stanchions and its rail; the lantern room, a low
     wall with a pedestal in it and six posts from the wall to the roof's plate; and a low red roof with a brass ball on it.
     The lamp is main's: a box of a metre in the shared amber, which turns. It stands 1.1 m lower than it did, on the
     pedestal, so that the roof over it ends under main's top. It turns inside the posts, clear of them, and no post stands
     before its middle as the walker sees it. The room's wall is low, and the roof's plate stands 30 cm over the lamp, so the
     lamp shows whole from the path and under the roof from over it. A phone's tower has eight sides, and six stanchions
     where a desktop has eight.
     The footing is 3.2 m across. The lighthouse stands higher where the ground rises over its footing's top (path.js
     rimLift), so the top stays visible uphill. From there the ground falls up to 3.51 m below it along the path, and the
     foot goes LIGHT_SUNK down, which is that and a hand more. */
  /* The lighthouse's heights: its footing's top, the tower's foot and its top, the lantern's sill, the roof's plate, how tall the
     roof is and how much of that is its upright eave, and the lamp's middle. And how far out each ring stands. */
  const TOWER = { footing: 0.5, foot: 0.75, top: 7.85, hoops: 7, room: 8.55, sill: 9, plate: 10.3, roof: 0.54, eave: 0.22, lamp: 9.5 };
  const TOWER_OUT = { footing: { foot: 1.6, top: 1.5 }, step: { foot: 1.46, top: 1.42 }, wall: { foot: 1.38, top: 1.02 }, corbel: 1.38, deck: 1.46, rail: 1.27, room: 0.98, sill: 0.5, posts: 0.88, plate: 0.96, roof: 1.04 };
  const FASCIA_RED = 0xd75239;
  function lighthouse(g) {
    const sides = phone ? 8 : 12, flat = Math.PI / sides, posts = phone ? 6 : 8, lantern = 6, { footing, foot, top, sill, plate } = TOWER, out = TOWER_OUT;
    const iron = tone(IRON, true), pale = tone(PALE_STONE, true), white = tone(SNOW, true);
    /* How far out the tower's wall is at a height, at a corner; and its flat toward the walker, at a part's foot, where the
       wall is furthest out under it. Each thing on the wall is set by that. */
    const wall = (y) => out.wall.foot - ((out.wall.foot - out.wall.top) * (y - foot)) / (top - foot), face = (y) => wall(y) * Math.cos(flat);
    put(g, new THREE.CylinderGeometry(out.footing.top, out.footing.foot, footing + LIGHT_SUNK, 8), stone, 0, (footing - LIGHT_SUNK) / 2, 0);
    g.userData.rim = [[around(8, out.footing.top), footing]];
    put(g, new THREE.CylinderGeometry(out.step.top, out.step.foot, foot - footing + KEYED, sides).rotateY(flat), pale, 0, (foot + footing - KEYED) / 2, 0);
    /* The tower's hoops are its own faces, painted: seven of them, the first and the last white. */
    const tall = top - foot + 2 * KEYED;
    put(g, paint(new THREE.CylinderGeometry(out.wall.top, out.wall.foot, tall, sides, TOWER.hoops).rotateY(flat), (x, y) => (Math.floor(((y + tall / 2) / tall) * TOWER.hoops) % 2 ? SCARLET : SNOW)), painted, 0, (top + foot) / 2, 0);
    /* A thing on the wall, from `y` up: a pale surround, 5 cm proud of the wall at its foot, and in it a dark leaf or pane,
       `rise` over the surround's foot and 3 cm proud of it. Both go 0.3 m back into the tower. The door's foot is half of
       KEYED into the step, between its surround's foot and the tower's: at one height with either, two feet would lie in
       one plane. */
    const set = (y, [across, high], [leaf, leafHigh], rise, dark) => {
      const flush = face(y);
      put(g, new THREE.BoxGeometry(across, high, 0.3), pale, 0, y + high / 2, 0.1 - flush);
      put(g, new THREE.BoxGeometry(leaf, leafHigh, 0.3), tone(dark, true), 0, y + rise + leafHigh / 2, 0.07 - flush);
    };
    set(foot, [0.82, 1.6], [0.56, 1.44 + KEYED / 2], -KEYED / 2, DARK_TIMBER);
    for (const y of phone ? [4.9] : [3.0, 5.1]) set(y, [0.52, 0.8], [0.34, 0.6], 0.1, PIER_NICHE);
    /* The corbel widens from the wall to the deck's underside; the deck; and on it the rail that joins the stanchions'
       heads. */
    const deck = top + 0.18, rail = deck + 0.7;
    put(g, new THREE.CylinderGeometry(out.corbel, wall(top - 0.4) + 0.005, 0.4 + KEYED, sides, 1, true).rotateY(flat), pale, 0, top - 0.2 + KEYED / 2, 0);
    put(g, new THREE.CylinderGeometry(out.deck, out.deck, deck - top, sides).rotateY(flat), iron, 0, (deck + top) / 2, 0);
    put(g, new THREE.TorusGeometry(out.rail, 0.08, 4, phone ? 12 : 16), iron, 0, rail, 0, Math.PI / 2);
    /* The lantern room: its low wall, the pedestal the lamp stands on, from the wall's floor up to the lamp's foot, the roof's
       plate, the roof and its ball. The wall is low and the pedestal narrow, so that from the path the lamp shows whole over
       them; the plate is a hand over the lamp and the roof low and no broader than it must be, so that from over it, coming
       down onto the island at night, the lamp shows under them. */
    put(g, new THREE.CylinderGeometry(out.room, out.room, TOWER.room - deck + KEYED, sides).rotateY(flat), white, 0, (TOWER.room + deck - KEYED) / 2, 0);
    put(g, new THREE.CylinderGeometry(out.sill, out.sill + 0.08, sill - TOWER.room + KEYED, sides).rotateY(flat), iron, 0, (sill + TOWER.room - KEYED) / 2, 0);
    put(g, new THREE.CylinderGeometry(out.plate, out.plate, 0.12, sides).rotateY(flat), iron, 0, plate + 0.06, 0);
    // The red fascia reads from below when the eave hides the slope of the roof.
    const eave = around(sides, out.roof, 0.5);
    const roof = loft([0, TOWER.eave].map((y) => eave.map(([x, z]) => [x, y, z])), [0, TOWER.roof, 0], [0, 0, 0]);
    put(g, paint(roof, (_, y) => y < TOWER.eave ? FASCIA_RED : DEEP_RED), painted, 0, plate + 0.11, 0);
    /* The uprights, each half a step round from the walker's line: at every such place a stanchion of the gallery, from the
       deck up into the rail; and six posts of the lantern room, from the room's wall up into the plate. */
    for (let k = 0; k < posts; k++) {
      const a = ((k + 0.5) / posts) * 2 * Math.PI;
      put(g, new THREE.BoxGeometry(0.13, rail - deck, 0.13), iron, out.rail * Math.sin(a), (rail + deck) / 2, out.rail * Math.cos(a), 0, a, 0);
    }
    for (let k = 0; k < lantern; k++) {
      const a = ((k + 0.5) / lantern) * 2 * Math.PI;
      put(g, new THREE.BoxGeometry(0.14, plate - TOWER.room + 2 * KEYED, 0.14), iron, out.posts * Math.sin(a), (plate + TOWER.room) / 2, out.posts * Math.cos(a), 0, a, 0);
    }
    put(g, new THREE.SphereGeometry(0.09, 6, 5), tone(BRASS), 0, plate + 0.11 + TOWER.roof + 0.04, 0);
    /* The lamp is main's: a box of a metre in the shared amber, turning. */
    const lamp = mesh(new THREE.BoxGeometry(1, 1, 1), amber, 0, TOWER.lamp, 0);
    g.add(lamp);
    moving.push({ obj: lamp, kind: "spin" });
  }

  /* Eyes Of The World: two eyes on stalks, where the two plain balls stood on their poles, and looking at the walker. Each is
     a turned stalk with a brass collar at its foot and one under its cup; the cup, which the stalk widens into and the eye
     sits in, round its lowest part only; the eye; a lid over it, like a hood, down to a hand over the iris; and on the eye's
     face an iris with a dark pupil on it. The cup and the lid leave the ball's glow showing all round the iris. The two eyes are main's balls, their size and their material main's, drawn as one mesh where main drew two;
     they glow and do not pulse. They stand a tenth of a metre lower than they did, so that the lids end under main's top,
     and nearer each other, which leaves the outline room for each iris: main's balls stood at the outline's own edge.
     Seen from above a ball fills the outline from front to back: main's ball had a corner at the outline's very edge, 0.45 m
     before its middle, and nothing can stand before that. So each ball is turned an eighth of a turn about the upright,
     which puts an edge of it foremost, 0.416 m before its middle, and leaves 3 cm: the iris and the pupil are discs let into
     the ball, their faces in those 3 cm, and the ball falls away from them at either side. A corner left foremost would
     stand through the pupil, a bright point in its middle. A lid is no broader than its ball. */
  const EYE = { out: 0.68, at: 3.4, r: 0.45, iris: 0.18, pupil: 0.1, lid: 0.3, cup: 3.08 };
  function eyes(g) {
    const sides = phone ? 6 : 8, round = phone ? 8 : 10, { out, at, r, cup } = EYE;
    const stalk = [[0.2, -SUNK], [0.2, 0.22], [0.26, 0.36], [0.14, 0.6], [0.115, 1.7], [0.1, 2.62], [0.2, 2.77], [0.36, 2.94], [0.41, cup - 0.04], [0.41, cup], [0.3, cup]];
    /* The lid, about its eye's middle: its underside, its edge, and its dome up to 0.54 m over the middle. */
    const lid = [[0, EYE.lid], [r - 0.005, EYE.lid], [r - 0.005, EYE.lid + 0.04], [0.38, 0.42], [0.22, 0.5], [0, 0.54]];
    for (const x of [-out, out]) {
      put(g, lathe(stalk, sides), tone(TIMBER), x, 0, 0);
      for (const [y, wide] of [[0.6, 0.155], [2.58, 0.125]]) put(g, new THREE.CylinderGeometry(wide, wide, 0.1, sides, 1, true), tone(BRASS), x, y, 0);
      put(g, turned(lid, round), tone(DARK_TIMBER, true), x, at, 0);
      /* The iris's face is 13 mm inside the outline's front edge and 2 cm proud of the ball's foremost edge, and the pupil's
         is 1 cm proud of the iris's. */
      put(g, new THREE.CylinderGeometry(EYE.iris, EYE.iris, 0.12, phone ? 8 : 12).rotateX(Math.PI / 2), tone(IRIS, true), x, at, -(r - 0.013 - 0.06));
      put(g, new THREE.CylinderGeometry(EYE.pupil, EYE.pupil, 0.12, 8).rotateX(Math.PI / 2), tone(PUPIL, true), x, at, -(r - 0.003 - 0.06));
    }
    const ball = (x) => new THREE.SphereGeometry(r, 8, 6).rotateY(Math.PI / 8).translate(x, at, 0);
    g.add(mesh(mergeGeometries([ball(-out), ball(out)]), amber, 0, 0, 0));
  }

  /* I Need A Miracle: main's light, which rises and falls, over a stone lotus. The plain landmark was the light alone, and
     the outline is the light's: eight-sided, a metre out at its corners. So the footing has those eight sides; on it a step
     and an eight-sided pillar; on the pillar a bowl with water in it; and round the bowl eight petals, one toward each corner
     of the outline, which is where they have room to open. The light is main's sphere in main's material, 4 m up and moved
     as main moves it: at its lowest its underside is 2.5 m up, and the petals' tips are 12 cm under that. */
  /* The bowl's rim and its water; and a petal: how far out and how high its middle is, half its length, and its lean. */
  const LOTUS = { rim: 2.27, water: 2.17, petal: { out: 0.735, at: 1.97, long: 0.47, wide: 0.32, lean: 0.54 }, between: { out: 0.66, at: 1.95, long: 0.4, wide: 0.28, lean: 0.4 } };
  function miracleBowl(g) {
    const round = phone ? 8 : 12, { rim, petal } = LOTUS;
    const bevel = 0.16, cap = 0.35, radius = 0.98;
    const foot = turned([[0, -LOTUS_SUNK], [radius, -LOTUS_SUNK], [radius, bevel], [0.9, cap], [0, cap]], 8);
    put(g, paint(foot, (_x, y) => y > bevel ? CREAM : STONE), painted, 0, 0, 0);
    g.userData.rim = [[around(8, radius), bevel]];
    // The step's bottom is wholly inside the cap.
    put(g, turned([[0.78, cap - KEYED], [0.72, 0.55], [0, 0.55]], 8), tone(PALE_STONE, true), 0, 0, 0);
    put(g, lathe([[0.5, 0.54], [0.5, 0.62], [0.36, 0.74], [0.3, 1.0], [0.3, 1.42], [0.36, 1.54], [0.4, 1.62]], 8), tone(GREY, true), 0, 0, 0);
    /* The bowl is one closed shape: its outside up to its rim, the rim's top, and its inside down to its floor. Its inside
       and its rim's top are the paler. */
    const bowl = [[0, 1.58], [0.36, 1.6], [0.56, 1.8], [0.68, 2.0], [0.72, 2.2], [0.72, rim], [0.62, rim], [0.58, LOTUS.water], [0.4, 2.03], [0, 1.98]];
    put(g, paint(turned(bowl, round), (x, y, z) => (y > rim - 0.01 || (y > 1.975 && Math.hypot(x, z) < 0.61) ? BOWL_PALE : GREY)), painted, 0, 0, 0);
    put(g, new THREE.CircleGeometry(0.6, round).rotateX(-Math.PI / 2), tone(WATER, true), 0, LOTUS.water, 0);
    /* The petals: each a long broad leaf that leans out from the pillar's head past the bowl's rim, its tip toward a corner
       of the outline, pale stone at its foot and paler toward its tip; and between each two of them a shorter one that leans
       out less, toward the outline's side, where there is less room. So the flower is sixteen petals round, and from the path
       its pale tips stand round the bowl. A phone's has the eight long ones alone. */
    const leaf = ({ long, wide, lean }, round) => paint(new THREE.SphereGeometry(1, ...round).scale(wide, long, 0.085).rotateX(lean), (x, y) => (y > 0.05 * long ? LOTUS_PALE : PALE_STONE));
    for (let k = 0; k < 16; k += phone ? 2 : 1) {
      const a = (k / 16) * 2 * Math.PI, of = k % 2 ? LOTUS.between : petal;
      put(g, leaf(of, k % 2 || phone ? [5, 3] : [6, 4]), painted, of.out * Math.sin(a), of.at, of.out * Math.cos(a), 0, a, 0);
    }
    const s = mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 }), 0, 4, 0);
    g.add(s);
    moving.push({ obj: s, kind: "bob" });
  }

  /* Scarlet Begonias: a banner of begonias, where the plain red board hung beside its pole. Seen from above the plain shape
     was a pole of six sides and a board 6 cm through, and that is all the room there is: 12 cm either way at the pole, and
     3 cm at the board's far edge. So the pole is main's own six sides, turned, with brass collars and a brass head; a yard
     runs from it, 13 cm tall and thinner than the cloth; and the banner hangs from the yard by loops of gold cloth, broad face to the walker.
     It is scarlet, with a gold band at its head and a dark one over its foot, and its foot is cut to tongues, a brass drop
     hung from each. The begonias are sewn on both its faces: each a ring of five pale petals round a gold heart, with two
     leaves under it. A layer lies 4 mm proud of the one under it, which is as much as the outline leaves at the blossoms'
     far side. A phone's banner has three tongues and two blossoms, where a desktop's has four and three. */
  const FLAG = { pole: -1.1, yard: 6.08, spar: 0.13, head: 5.9, tall: 2.8, wide: 1.86, mid: 0.05, cut: 0.3, layer: 0.004, loop: 0.007 };
  function scarletBanner(g) {
    const { pole, yard, head, tall, wide, mid, layer } = FLAG, cols = phone ? 6 : 8, rows = phone ? 6 : 8, gold = tone(TRIM, true);
    put(g, lathe([[0.115, -SUNK], [0.115, 0.45], [0.095, 0.7], [0.085, 5.7], [0.112, 5.82], [0.112, 6.2], [0.085, 6.26]], 6), tone(TIMBER), pole, 0, 0);
    /* The collars are as broad as main's pole was, and six-sided as it was, and the yard's brass end is as thick as main's
       board and ends where it ended, each less a tenth of a millimetre: so the outline is main's to within 0.09 mm at the
       pole and 0.14 mm at the far end's two corners, and inside it. */
    for (const y of [0.58, 5.76]) put(g, new THREE.CylinderGeometry(0.1199, 0.1199, 0.1, 6, 1, true), tone(BRASS), pole, y, 0);
    put(g, turned([[0.085, 6.26], [0.118, 6.32], [0.07, 6.42], [0, 6.49]], 6), tone(BRASS, true), pole, 0, 0);
    put(g, new THREE.BoxGeometry(0.98 - pole, FLAG.spar, CLOTH - 2 * FLAG.loop), tone(DARK_TIMBER, true), (0.98 + pole) / 2, yard, 0);
    put(g, new THREE.BoxGeometry(0.06, 0.16, 0.0598), tone(BRASS, true), 0.9699, yard, 0);
    /* The loops go over the yard, 2 cm over its top, and are the cloth's own thickness: so the yard is FLAG.loop thinner than
       the cloth before and behind, and a loop is proud of it by that, with no step where it meets the cloth's head. A loop
       thicker than the cloth showed its underside there as a dark dash, a pixel thick, that came and went. */
    const loops = phone ? 4 : 5;
    const over = yard + FLAG.spar / 2 + 0.02;
    for (let k = 0; k < loops; k++) put(g, new THREE.BoxGeometry(0.18, over - head + 0.04, CLOTH), gold, mid + (wide - 0.3) * (k / (loops - 1) - 0.5), (over + head - 0.04) / 2, 0);
    /* The cloth: a slab of cells. Along its foot every other corner is lifted, so the ones between hang as tongues. It has no
       underside: along the tongues' slanting edges that showed from the path as dark specks, a pixel each, that came and
       went, and without it the sky shows there, as it does beside the cloth. */
    const cloth = new THREE.BoxGeometry(wide, tall, CLOTH, cols, rows, 1), pos = cloth.attributes.position, row = tall / rows;
    const under = cloth.groups.find((group) => group.materialIndex === 3), faces = Array.from(cloth.index.array);
    faces.splice(under.start, under.count);
    cloth.setIndex(faces);
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) + tall / 2) > 1e-6) continue;
      if (Math.round(((pos.getX(i) + wide / 2) / wide) * cols) % 2 === 0) pos.setY(i, pos.getY(i) + FLAG.cut);
    }
    /* Its bands, and its folds: under the gold band at its head, which the loops hold flat, a column of cells that is the right
       half of a tongue lies in the fold's shade, so that the cloth hangs in pleats, one to a tongue, where a flat sheet read as a
       board. (The head is not folded: a loop lies flush on it, and a loop's gold on a gold in shade would flicker.) */
    const band = (y) => (y < -tall / 2 + row ? TRIM : y < -tall / 2 + 2 * row ? DEEP_RED : BANNER_RED);
    put(g, paint(cloth, (x, y) => (y > tall / 2 - row ? TRIM : Math.floor(((x + wide / 2) / wide) * cols) % 2 ? shade(band(y), BANNER_FOLD) : band(y))), painted, mid, head - tall / 2, 0);
    /* A drop is 20 cm broad for most of its length: a slimmer one broke into specks from 45 m on a phone. */
    for (let k = 1; k < cols; k += 2) put(g, cut([[-0.04, 0.05], [0.04, 0.05], [0.1, -0.08], [0.1, -0.28], [0, -0.38], [-0.1, -0.28], [-0.1, -0.08]], CLOTH - 0.01), tone(BRASS, true), mid - wide / 2 + (k * wide) / cols, head - tall, 0);
    /* The begonias, each [x, y, how far its petals reach], on the cloth's near face and on its far one. */
    const blossoms = phone ? [[-0.3, 5.0, 0.36], [0.4, 4.25, 0.36]] : [[-0.36, 5.08, 0.34], [0.42, 4.5, 0.36], [-0.3, 3.92, 0.32]];
    for (const side of [-1, 1]) {
      const face = side * (CLOTH / 2), turn = side < 0 ? Math.PI : 0;
      blossoms.forEach(([x, y, reach], n) => {
        for (const leaf of [0.5 + n, 3.4 + n]) put(g, new THREE.CircleGeometry(1, 6).scale(0.55 * reach, 0.26 * reach, 1), tone(BEGONIA_LEAF, true), x + 0.8 * reach * Math.cos(leaf), y + 0.8 * reach * Math.sin(leaf), face + side * layer, 0, turn, side * leaf);
        for (let k = 0; k < 5; k++) { const a = ((k + 0.25 * n) / 5) * 2 * Math.PI; put(g, new THREE.CircleGeometry(0.42 * reach, phone ? 6 : 8), tone(BEGONIA, true), x + 0.52 * reach * Math.cos(a), y + 0.52 * reach * Math.sin(a), face + side * 2 * layer, 0, turn, 0); }
        /* The heart covers the gap the petals leave at the blossom's middle, with a margin: a smaller one left slivers of the
           cloth showing between it and the petals. */
        put(g, new THREE.CircleGeometry(0.28 * reach, 6), tone(HEART, true), x, y, face + side * 3 * layer, 0, turn, 0);
      });
    }
  }

  /* Terrapin Station: a terrapin, its head toward the walker and raised. Its shell is a dome of plates: a crown plate, a ring
     of tall ones round it, a ring under those, and a ring of marginals that flares to the shell's edge, each plate a shade
     of its own and never its neighbour's, raised from the dark shell under it, which shows between them as the seams. Under
     the shell's edge is its pale belly. Four stout legs go on down under the ground, splayed, each with a broad foot before
     it, and the forefeet with three claws; a neck comes out under the shell's front and carries the head, with a dark eye
     at each side; and a tail hangs behind.
     The plain shape reached 1.6 m toward the walker, and 2.45 m the other way, where its head was. So the shell stands back
     of the landmark's middle, with the head before it inside those 1.6 m, and the shell's hind end and the tail lie where
     the plain head was. A phone's shell has eight plates to a ring, where a desktop's has twelve, and no claws.
     Stood at every quarter metre of the path, the ground under a corner of a leg's foot lies 1.91 m under the landmark's own
     ground at the lowest: so the legs go TERRAPIN_SUNK down, which is that and a hand more, their feet cut square to their
     lean. Their test sweeps the path and holds the depth to covering the fall by no more than a hand. */
  /* The shell: how far along the path its middle is, and how far it is drawn out along it; its crown's height; its rings, each
     [how far out, how high], from the crown's plate down to its edge; under its edge, the ring its belly turns in at, and the
     belly's lowest; how far a plate stands proud, is drawn in and goes into the shell; and each ring's two shades, turn
     about round it, which are never the shades over them. */
  const SHELL = { at: 0.55, long: 1.09, crown: 2.28, rings: [[0.5, 2.2], [1.02, 1.9], [1.31, 1.42], [1.4, 0.9]], under: [1.14, 0.7], belly: 0.6, proud: 0.05, inset: 0.1, keyed: 0.02, shades: [{ even: 1, odd: 0 }, { even: 2, odd: 1 }, { even: 0, odd: 2 }] };
  /* The legs: how high a leg's head is, in the shell, and how thick it is there and at its foot; and for the fore pair and the
     hind pair, how far across the path and along it a leg's head and its foot are. */
  const LEG = { up: 1, head: 0.34, foot: 0.4 };
  const LEGS = [{ fore: true, head: { across: 0.74, along: -0.2 }, foot: { across: 1.0, along: -0.75 } }, { fore: false, head: { across: 0.72, along: 1.2 }, foot: { across: 0.88, along: 1.35 } }];
  function terrapin(g) {
    const sectors = phone ? 8 : 12, { rings, crown, proud, inset } = SHELL, hide = tone(HIDE, true);
    /* A place on the shell, `r` out and `y` up at sector k's corner, drawn out along the path and set back as the shell is. */
    const at = ([r, y], k) => { const a = (k / sectors) * 2 * Math.PI; return new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a) * SHELL.long + SHELL.at); };
    /* The shell under the plates, one closed shape, dark over its edge and pale under it. */
    const under = turned([[0, SHELL.belly], SHELL.under, ...[...rings].reverse(), [0, crown]], sectors).scale(1, 1, SHELL.long).translate(0, 0, SHELL.at);
    put(g, paint(under, (x, y) => (y < rings[rings.length - 1][1] ? BELLY : SEAM)), painted, 0, 0, 0);
    /* A plate over a facet of the shell, whose corners go round it anticlockwise as it is seen from outside: its top is the
       facet drawn in toward its middle and raised, and its sides go down into the shell. The crown's plate rises to a `tip`
       over the shell's own. */
    const plates = SCUTES.map(() => []);
    const plate = (shade, facet, tip = null) => {
      const middle = facet.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(facet.length);
      const look = facet[1].clone().sub(facet[0]).cross(facet[2].clone().sub(facet[0])).normalize();
      const top = facet.map((p) => p.clone().lerp(middle, inset).addScaledVector(look, proud)), foot = facet.map((p) => p.clone().lerp(middle, inset / 3).addScaledVector(look, -SHELL.keyed));
      const corners = plates[shade], push = (...points) => { for (const p of points) corners.push(p.x, p.y, p.z); };
      for (let i = tip ? 0 : 1; i < facet.length - (tip ? 0 : 1); i++) push(tip ?? top[0], top[i], top[(i + 1) % facet.length]);
      facet.forEach((_, i) => { const n = (i + 1) % facet.length; push(foot[i], foot[n], top[n], foot[i], top[n], top[i]); });
    };
    plate(2, Array.from({ length: sectors }, (_, k) => at(rings[0], k)), at([0, crown + proud], 0));
    for (let band = 0; band + 1 < rings.length; band++) for (let k = 0; k < sectors; k++) plate(SHELL.shades[band][k % 2 ? "odd" : "even"], [at(rings[band], k), at(rings[band + 1], k), at(rings[band + 1], k + 1), at(rings[band], k + 1)]);
    plates.forEach((corners, shade) => put(g, solid(corners), tone(SCUTES[shade], true), 0, 0, 0));
    /* The legs, each from its foot under the ground to its head inside the shell: they lean out as they go down, the fore ones
       forward and the hind ones back. A foot lies before each fore leg and behind each hind one, where the leg meets the
       ground, and each forefoot has three claws. */
    for (const leg of LEGS) for (const side of [-1, 1]) {
      const head = [side * leg.head.across, LEG.up, leg.head.along], foot = [side * leg.foot.across, -TERRAPIN_SUNK, leg.foot.along], share = LEG.up / (LEG.up + TERRAPIN_SUNK);
      rod(g, hide, foot, head, LEG.head, phone ? 5 : 7, true, LEG.foot);
      /* Where the leg's middle meets the ground, and the foot's own middle, before it or behind it. */
      const x = head[0] + (foot[0] - head[0]) * share, z = head[2] + (foot[2] - head[2]) * share + (leg.fore ? -0.22 : 0.22), long = leg.fore ? 1.25 : 1.1;
      put(g, new THREE.SphereGeometry(0.4, phone ? 5 : 7, 4).scale(1, 0.38, long), tone(PAD, true), x * 1.04, 0.1, z);
      if (leg.fore && !phone) for (const off of [-0.2, 0, 0.2]) put(g, new THREE.ConeGeometry(0.085, 0.3, 4).rotateX(-Math.PI / 2), tone(CLAW, true), x * 1.04 + off, 0.11, z - 0.4 * long - 0.02 + 0.3 * Math.abs(off));
    }
    /* The neck, from inside the shell's front to inside the head; the head, its nose a little up; and its eyes. */
    rod(g, hide, [0, 1.0, -0.55], [0, 1.64, -1.12], 0.2, phone ? 6 : 8, true, 0.26);
    put(g, new THREE.SphereGeometry(0.36, phone ? 6 : 8, phone ? 4 : 6).scale(0.84, 0.74, 1.12), hide, 0, 1.74, -1.17, 0.2, 0, 0);
    for (const x of [-0.21, 0.21]) put(g, new THREE.IcosahedronGeometry(0.07, 0), tone(PUPIL, true), x, 1.86, -1.37);
    put(g, new THREE.ConeGeometry(0.15, 0.5, 5).rotateX(Math.PI / 2 + 0.3), hide, 0, 0.84, SHELL.at + SHELL.long * rings[rings.length - 1][0] + 0.02);
  }

  /* ---------- Box Of Rain, The Wheel, Dark Star, Morning Dew, One More Saturday Night and Ripple ---------- */
  /* Each of these six keeps inside the outline, seen from above, of the plain shape it replaced, and under its top, as the batches
     before it do. The wheel, the star and the dew are main's own moving or special parts: the wheel turns as main's turned and the
     star is main's unlit near-black, in main's materials; the dew is shiny as main's stone was, but water now. Each is still its
     own draw call. The lantern on the fingerpost is the one lit part this batch adds: it glows in the shared amber and does not
     move, so it costs a draw call and nothing in the light show. No post, rail, stalk, spoke or streak of rain here is thinner than 13 cm, as in the batch
     before. */
  /* A part painted face by face that shades smooth: a cloud's puffs, which flat-shaded would read as stones. */
  const paintedSmooth = new THREE.MeshLambertMaterial({ vertexColors: true });

  /* Box Of Rain: a planked box open to the sky, where the four stone walls stood, and over it a small cloud that rains into it.
     The plain walls were 2.6 m tall, and a cloud over them would have stood over their top: so the box is 0.75 m tall, the cloud's
     top is under the walls' old top, and the rain shows between them, a metre of it: from the path the box's near wall hides what
     falls inside it, and with walls a metre tall the rain showed as stubs under the cloud. The box is three courses of planks, no plank the
     tone of the one under it or of the one beside it at a corner, on four corner posts that stand a hand proud of them; it holds
     its water a little under its brim. The cloud is a cluster of soft puffs, pale over and grey under. The rain falls from the
     cloud into the water in streaks, each a stout one, 14 cm through and more, leaning a little with the wind; a phone has fewer. The
     walls' outer faces keep to the plain walls' 1.6 m from the middle.
     The box is 3.2 m across and stands level, and higher where the ground rises under its walls' tops or its water (path.js
     rimLift). Stood at every quarter metre of the path, the ground under a corner of its foot lies 3.66 m under where it stands
     at the lowest: so the posts, planks and water go RAIN_SUNK down, which is that
     and a hand more. */
  const RAIN_BOX = { out: 1.6, wall: 0.16, post: 0.24, inset: 0.02, course: 0.25, courses: 3, proud: 0.08, water: 0.55, slant: 0.12, streak: [0.34, 0.24] };
  function rainBox(g) {
    const { out, wall, post, inset, course, courses, proud, water } = RAIN_BOX, high = course * courses;
    /* The boards' faces stand `inset` inside the posts', and the boards' inner faces at `inner` from the middle. */
    const mid = out - inset - wall / 2, inner = out - inset - wall, deep = 0.05;
    /* Its rim: the walls' tops and the water. */
    g.userData.rim = [[oblong(-out, -out, out, out), high], [oblong(-inner, -inner, inner, inner), water]];
    /* The walls, course by course: the front and back boards run into the posts, the side boards between the front and back
       boards. A board's tone steps on round the box and up it, so no two boards that meet share one. */
    for (let c = 0; c < courses; c++) {
      const low = c === 0, h = low ? course + RAIN_SUNK : course, y = low ? (course - RAIN_SUNK) / 2 : (c + 0.5) * course;
      [[0, -mid], [1, mid]].forEach(([k, z]) => put(g, new THREE.BoxGeometry(2 * (out - post / 2), h, wall), tone(RAIN_PLANKS[(c + 2 * k) % 4], true), 0, y, z));
      [[1, -mid], [3, mid]].forEach(([k, x]) => put(g, new THREE.BoxGeometry(wall, h, 2 * inner), tone(RAIN_PLANKS[(c + k) % 4], true), x, y, 0));
    }
    /* The posts go a little deeper than the boards, and the water deeper than the boards but less than the posts, so no two of
       their feet lie in one plane. */
    for (const x of [-1, 1]) for (const z of [-1, 1]) put(g, new THREE.BoxGeometry(post, high + proud + RAIN_SUNK + deep, post), tone(DARK_TIMBER, true), x * (out - post / 2), (high + proud - RAIN_SUNK - deep) / 2, z * (out - post / 2));
    /* The water: a level face a little under the brim, from wall to wall and a centimetre into them, and the box full of it on down. */
    put(g, new THREE.BoxGeometry(2 * inner + 0.02, water + RAIN_SUNK + deep / 2, 2 * inner + 0.02), tone(RAIN_WATER, true), 0, (water - RAIN_SUNK - deep / 2) / 2, 0);
    /* The cloud: puffs pressed flat, pale where they look up and grey where they look down. */
    const puffs = [[0, 2.2, 0, 0.5], [0.72, 2.12, 0.18, 0.4], [-0.74, 2.13, -0.12, 0.42], [0.22, 2.08, -0.55, 0.36], [-0.28, 2.07, 0.52, 0.36], [1.12, 2.04, -0.22, 0.28], [-1.12, 2.05, 0.32, 0.28]].slice(0, phone ? 4 : 7);
    for (const [x, y, z, r] of puffs) put(g, paint(new THREE.IcosahedronGeometry(r, 1).scale(1.25, 0.72, 1.1), (fx, fy) => (fy < -0.25 * r ? CLOUD_UNDER : fy < 0.1 * r ? CLOUD : CLOUD_OVER)), paintedSmooth, x, y, z);
    /* The rain: in each column, streaks from the water up to the cloud, each its length and a gap apart, leaning with the wind.
       Each column's lowest streak goes a few centimetres into the water and is as long as that column's own share of a streak,
       so the columns do not fall in step; its highest ends in the cloud, or under it where a gap comes there. */
    const [long, gap] = RAIN_BOX.streak, top = 1.95, columns = [[-0.7, -0.4, 0], [-0.2, 0.3, 0.55], [0.3, -0.35, 0.25], [0.72, 0.22, 0.75], [-0.48, 0.1, 0.4], [0.05, -0.02, 0.1], [0.5, 0.48, 0.65]].slice(0, phone ? 4 : 7);
    const at = (x, h) => x + Math.tan(RAIN_BOX.slant) * (top - h);
    for (const [x, z, share] of columns) {
      for (let foot = water - 0.04, head = foot + long * (0.4 + 0.6 * share); foot < top - 0.12; foot = head + gap, head = foot + long) {
        const y = Math.min(head, top);
        put(g, new THREE.CylinderGeometry(RAIN_STREAK, RAIN_STREAK, (y - foot) / Math.cos(RAIN_BOX.slant), 5), tone(RAIN, true), (at(x, y) + at(x, foot)) / 2, (y + foot) / 2, z, 0, 0, RAIN_BOX.slant);
      }
    }
  }

  /* The Wheel: main's turning wheel, a wagon wheel now. One mesh, so it turns as one as main's did, 3.6 m up: a timber tyre in
     ten felloes, an iron rim round it, ten spokes from the hub to the tyre, and the hub with its brass caps. It turns about the
     upright through its middle, as main's did, so it can touch the ground only where its rim crosses that line at its foot: a
     stone footing stands under that point, a few centimetres short of it, with a brass pivot on it whose tip is in the rim. No
     spoke stands upright, so none runs down the line it turns about. */
  const WHEEL_REACH = 0.2;
  const WHEEL = { at: 3.6, tyre: [2.95, 3.3, 0.25], rim: [3.28, 3.45, 0.27], hub: [0.46, 0.56], cap: [0.26, 0.68], spokes: 10, spoke: 0.16, from: 0.35, to: 3.1 };
  function spokedWheel(g) {
    const sides = phone ? 12 : 24, ring = (r0, r1, half) => lathe([[r0, -half], [r1, -half], [r1, half], [r0, half], [r0, -half]], sides).rotateX(Math.PI / 2);
    /* The tyre's felloes are painted turn about, one between each pair of spokes, and its inner face is one pale tone all round:
       seen from under the wheel at dusk, an inner face in two tones broke into a row of dark slivers along the tyre's top. The
       spokes are paler still, and the hub is the timber's own tone: in darker wood, a spoke two pixels wide went near-black at
       night and broke into specks along its length. */
    const felloe = (x, y) => (Math.hypot(x, y) < WHEEL.tyre[0] + 0.05 ? WHEEL_PALE : Math.floor(((Math.atan2(x, y) / (2 * Math.PI) + 1) * WHEEL.spokes)) % 2 ? TIMBER : WHEEL_PALE);
    const parts = [paint(ring(...WHEEL.tyre), felloe), paint(ring(...WHEEL.rim), () => IRON)];
    parts.push(paint(new THREE.CylinderGeometry(WHEEL.hub[0], WHEEL.hub[0], WHEEL.hub[1], 12).rotateX(Math.PI / 2), () => TIMBER), paint(new THREE.CylinderGeometry(WHEEL.cap[0], WHEEL.cap[0], WHEEL.cap[1], 10).rotateX(Math.PI / 2), () => BRASS));
    for (let k = 0; k < WHEEL.spokes; k++) {
      const a = ((k + 0.5) / WHEEL.spokes) * 2 * Math.PI, mid = (WHEEL.from + WHEEL.to) / 2;
      parts.push(paint(new THREE.BoxGeometry(WHEEL.spoke, WHEEL.to - WHEEL.from, WHEEL.spoke).rotateZ(-a).translate(Math.sin(a) * mid, Math.cos(a) * mid, 0), () => WHEEL_SPOKE));
    }
    const wheel = mesh(mergeGeometries(parts.map((p) => { for (const n of Object.keys(p.attributes)) if (!["position", "normal", "color"].includes(n)) p.deleteAttribute(n); return p; })), painted, 0, WHEEL.at, 0);
    g.add(wheel);
    moving.push({ obj: wheel, kind: "spin" });
    /* The footing and the pivot under the rim's foot, which is WHEEL.at less the rim's radius over the ground. */
    const foot = WHEEL.at - WHEEL.rim[1];
    put(g, new THREE.CylinderGeometry(0.7, 0.95, foot - 0.03 + WHEEL_SUNK, 8), stone, 0, (foot - 0.03 - WHEEL_SUNK) / 2, 0);
    /* Its rim: the footing's top, and what the wheel turns through: within each WHEEL_REACH m out from the line it turns about,
       the ground keeps under the lowest the rim comes that far out, where it is nearest the ground. */
    g.userData.rim = [[around(8, 0.7), foot - 0.03]];
    for (let r = 0.7 + WHEEL_REACH; r < WHEEL.rim[1]; r += WHEEL_REACH) g.userData.rim.push([around(24, r), WHEEL.at - Math.sqrt(WHEEL.rim[1] ** 2 - (r - WHEEL_REACH) ** 2)]);
    put(g, new THREE.ConeGeometry(0.11, 0.1 + KEYED, 6), tone(BRASS), 0, foot - 0.03 + (0.1 - KEYED) / 2, 0);
  }

  /* Dark Star: main's dark ball, a star now. Main's unlit near-black, in a mesh of its own as main's was: an icosahedron with a long
     spike at each of its twelve corners and, on a desktop, a short one on each of its twenty faces. It rests on one corner, the
     lowest spike's tip a hand into its plinth, a rough stone of seven sides. */
  const STAR = { at: 2.5, body: 0.9, root: 0.8, long: 1.4, short: 1.15, plinth: 1.2 };
  function darkStar(g) {
    /* The plinth's faces are two shades of its stone, by chance but the same every visit. */
    put(g, paint(roughen(new THREE.CylinderGeometry(0.95, 1.2, STAR.plinth + SUNK, 7, 2), 0.1, 50), (x, y, z) => (roll(x, y, z, 51) > 0.5 ? PIER_PLINTH : shade(PIER_PLINTH, 0.86))), painted, 0, (STAR.plinth - SUNK) / 2, 0);
    const ico = new THREE.IcosahedronGeometry(1, 0), pos = ico.attributes.position, corners = [], seen = new Set();
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i), key = v.toArray().map((n) => n.toFixed(4)).join();
      if (!seen.has(key)) { seen.add(key); corners.push(v.normalize()); }
    }
    /* Turned so that its first corner points straight down. */
    const turn = new THREE.Quaternion().setFromUnitVectors(corners[0], new THREE.Vector3(0, -1, 0));
    const spike = (way, tip, base) => new THREE.ConeGeometry(base, tip - STAR.root, 5).translate(0, (tip + STAR.root) / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way)).toNonIndexed();
    const parts = [new THREE.IcosahedronGeometry(STAR.body, 1)];
    for (const c of corners) parts.push(spike(c.clone().applyQuaternion(turn), STAR.long, 0.22));
    if (!phone) for (let f = 0; f < pos.count; f += 3) {
      const m = new THREE.Vector3().fromBufferAttribute(pos, f).add(new THREE.Vector3().fromBufferAttribute(pos, f + 1)).add(new THREE.Vector3().fromBufferAttribute(pos, f + 2));
      parts.push(spike(m.normalize().applyQuaternion(turn), STAR.short, 0.16));
    }
    g.add(mesh(mergeGeometries(parts.map((p) => { for (const n of Object.keys(p.attributes)) if (n !== "position" && n !== "normal") p.deleteAttribute(n); return p; })), new THREE.MeshBasicMaterial({ color: 0x0b0b0d }), 0, STAR.at, 0));
  }

  /* Morning Dew: main's shiny stone, a dewdrop now, in its own mesh as main's was: a great drop and two small ones, on a broad leaf
     that lies across the path, its tips to either side, its rim curled up and its midrib down the middle. Each drop is full and
     round at its foot and drawn up to a short tip, as a drop of water is drawn. They are water: shiny as main's stone was, with
     main's white highlight, but shaded round, pale and clear, paler toward the foot, where the light a drop gathers comes out,
     and with a cool depth of their own, so that at night they are blue and not black; and their rim takes the sky's light. Drawn
     tall, a spire, in main's grey, it read as a grey cone. The great drop is broader across the path than along it, 2.4 m at its
     widest as the walker sees it; the small ones stand out toward the leaf's tips, clear of it. The leaf keeps inside the plain
     stone's outline seen from above, and its edge goes on down into the ground. */
  const DEW = { long: 2.02, wide: 1.0, r: 0.95, broad: 1.25, foot: 0.38, small: [[1.48, 0.03, 0.27], [-1.44, 0.08, 0.24]] };
  /* A drop's profile, [radius, height] for a drop a metre round at its widest, foot first: a flat foot a little over half as broad
     as the drop, where it stands into the leaf; its round, whose middle is 0.85 over the foot, out to its widest and on over; and
     from where the round turns toward the tip, its sides drawn a little in up to a short point 2.45 over the foot. `COARSE` is
     the profile a phone's great drop and a desktop's small ones keep, and `TINY` a phone's small ones'. */
  const DROP = [[0, 0], [0.527, 0], [0.766, 0.207], [0.94, 0.508], [1, 0.85], [0.94, 1.192], [0.866, 1.35], [0.78, 1.475], [0.43, 1.865], [0.185, 2.177], [0.07, 2.34], [0, 2.45]];
  const COARSE = [0, 1, 3, 4, 5, 7, 8, 10, 11], TINY = [0, 1, 3, 4, 7, 11];
  /* The leaf's rings, from its foot up and in: how far out each stands along the leaf and across it, and how high. */
  const LEAF_RINGS = [[1, 1, -DEW_SUNK], [1, 1, 0.6], [0.985, 0.96, 0.72], [0.94, 0.78, 0.6], [0.86, 0.5, 0.5], [0.74, 0.22, 0.45], [0.6, 0.05, 0.43]];
  function dewdrop(g) {
    const sides = phone ? 12 : 24, rings = phone ? [0, 1, 2, 3, 4, 6] : [0, 1, 2, 3, 4, 5, 6];
    /* A ring of the leaf: corner i goes round it; along the leaf (x) it reaches its tips, and across it (z) it is pointed at them. */
    const ring = ([along, across, y]) => Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a), x = DEW.long * along * s;
      return [x, y > 0 ? y - 0.06 * (x / DEW.long) ** 2 : y, DEW.wide * across * c * Math.abs(c)];
    });
    const leaf = loft(rings.map((k) => ring(LEAF_RINGS[k])), [0, LEAF_RINGS[6][2] - 0.01, 0], [0, -DEW_SUNK, 0]);
    /* Its rim: inside each ring of its face, the lower of that ring and the next one in, where it droops toward its tips. */
    g.userData.rim = rings.slice(1).map((k, j, face) => [ring(LEAF_RINGS[k]).map(([x, , z]) => [x, z]), Math.min(...face.slice(j, j + 2).map((n) => LEAF_RINGS[n][2] - 0.06 * LEAF_RINGS[n][0] ** 2))]);
    /* Its tones: dark where its edge goes down, its midrib pale, its veins a little lighter, and the rest of its face green. */
    const vein = (x, z) => { const t = (Math.abs(x) + 1.3 * Math.abs(z)) / 0.42; return Math.abs(t - Math.round(t)) < 0.12; };
    put(g, paint(leaf, (x, y, z) => (y < 0.4 ? LEAF_UNDER : Math.abs(z) < 0.09 ? LEAF_RIB : vein(x, z) ? LEAF_VEIN : y > 0.62 ? LEAF_RIM : LEAF_FACE)), painted, 0, 0, 0);
    /* The drops, each standing a few centimetres into the leaf where it lies, smooth: one shape of corners shared, so it shades
       round. */
    const drop = (r, sides, profile) => turned(profile.map((k) => DROP[k]).map(([x, y]) => [x * r, y * r]), sides);
    const parts = [drop(DEW.r, phone ? 10 : 20, phone ? COARSE : DROP.map((_, k) => k)).scale(DEW.broad, 1, 1).translate(0, DEW.foot, 0)];
    for (const [x, z, r] of DEW.small) parts.push(drop(r, phone ? 5 : 10, phone ? TINY : COARSE).translate(x, meets(leaf, x, z, true) - 0.04, z));
    /* Each drop is clear and pale toward its foot, where the light it gathers comes out, and deeper toward its tip, corner by corner,
       so the one tone runs into the other. */
    const foot = new THREE.Color(DEW_FOOT), tip = new THREE.Color(DEW_TIP), c = new THREE.Color();
    for (const part of parts) {
      const position = part.attributes.position, colors = new Float32Array(position.count * 3);
      let low = Infinity, high = -Infinity;
      for (let i = 0; i < position.count; i++) { low = Math.min(low, position.getY(i)); high = Math.max(high, position.getY(i)); }
      for (let i = 0; i < position.count; i++) c.lerpColors(foot, tip, THREE.MathUtils.smoothstep((position.getY(i) - low) / (high - low), 0.15, 0.75)).toArray(colors, i * 3);
      part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    }
    const drops = mergeVertices(mergeGeometries(parts));
    drops.computeVertexNormals();
    const water = new THREE.MeshPhongMaterial({ vertexColors: true, emissive: DEW_DEEP, specular: 0xffffff, shininess: 80 });
    /* Its rim catches the sky: where its face turns away from the eye it takes the sky's light, the hemisphere light's colour from
       above, as a pale surface lit by it would. */
    water.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        #if NUM_HEMI_LIGHTS > 0
          outgoingLight += hemisphereLights[ 0 ].skyColor * RECIPROCAL_PI * ${DEW_RIM.toFixed(2)} * pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
        #endif
        #include <opaque_fragment>`);
    };
    g.add(mesh(drops, water, 0, 0, 0));
  }

  /* One More Saturday Night: a lamp post at a crossroads. A turned post with a lantern on its head, and under it two fingerboards
     that point their two ways, each with a pale border painted on it. The lantern glows in the shared amber and does not move: an
     iron base, its glass, which glows, a cap and a brass finial. The plain shape's outline is a band toward the walker, wide along
     the path's line and shallow across it, so the post stands toward the walker in it and the boards point along it. */
  const FINGERPOST = { at: -0.2, post: 4.15, boards: [[3.72, [1.85, -0.4]], [3.1, [-1.8, -0.5]]], board: [0.52, 0.08], border: [0.09, 0.075, 0.01], lantern: { foot: 0.08, glass: [0.19, 0.14, 0.4], ring: 0.05, cap: [0.24, 0.18], finial: 0.065 } };
  function fingerpost(g) {
    const { at, post, lantern } = FINGERPOST, sides = phone ? 8 : 12, iron = tone(IRON, true);
    put(g, turned([[0, -SUNK], [0.24, -SUNK], [0.24, 0.22], [0.3, 0.3], [0.3, 0.46], [0.17, 0.62], [0.13, 0.95], [0.13, post - 0.35], [0.17, post - 0.3], [0.17, post - 0.18], [0.13, post - 0.12], [0.13, post], [0, post]], sides), tone(TIMBER), 0, 0, at);
    /* The boards: each from inside the post to its tip, its point toward its way, with an iron collar round the post where it is
       held. Each is a dark board with a pale band along it near its top and near its foot, a centimetre proud of both its faces. */
    const [tall, thick] = FINGERPOST.board, [band, inset, proud] = FINGERPOST.border, pale = tone(FINGER_BORDER, true);
    for (const [y, [tx, tz]] of FINGERPOST.boards) {
      const long = Math.hypot(tx, tz - at), turn = Math.atan2(-(tz - at), tx), head = long - 0.28;
      const board = new THREE.Group();
      put(board, cut([[0.04, -tall / 2], [head, -tall / 2], [long, 0], [head, tall / 2], [0.04, tall / 2]], thick), tone(FINGER_BOARD, true), 0, 0, 0);
      for (const side of [-1, 1]) put(board, new THREE.BoxGeometry(head - 0.32, band, thick + 2 * proud), pale, (head + 0.32) / 2, side * (tall / 2 - inset), 0);
      stand(g, board, 0, y, at, 0, turn, 0);
      put(g, new THREE.CylinderGeometry(0.18, 0.18, tall + 0.08, 8), iron, 0, y, at);
    }
    /* The lantern on the post's head, from its foot up: its base, its glass, the ring its cap stands on, the cap, and the finial. */
    const [top, bottom, glass] = lantern.glass, [capR, capH] = lantern.cap, foot = post + lantern.foot, ring = foot + glass;
    put(g, new THREE.CylinderGeometry(bottom + 0.04, 0.15, lantern.foot + KEYED, 6), iron, 0, post + (lantern.foot - KEYED) / 2, at);
    g.add(mesh(new THREE.CylinderGeometry(top, bottom, glass, 6), amber, 0, foot + glass / 2, at));
    put(g, new THREE.CylinderGeometry(capR, capR, lantern.ring, 6), iron, 0, ring + lantern.ring / 2, at);
    put(g, new THREE.ConeGeometry(capR - 0.02, capH + KEYED, 6), iron, 0, ring + lantern.ring + (capH - KEYED) / 2, at);
    put(g, new THREE.SphereGeometry(lantern.finial, 6, 5), tone(BRASS), 0, ring + lantern.ring + capH + lantern.finial / 2, at);
  }

  /* Ripple: still water in a kerb of stone, where the dark disc lay in its stone ring, and on it three ripples, each smaller and
     lower than the one round it, and no pebble at their middle. The water is a pale violet that takes the sky's light, as the sea
     takes the sky's tone: rose at dusk and blue at night. The ripples are paler still, by their own tone, and lit as the water is.
     Dark water read from the path as a hole, its ripples as the grooves of a record. The kerb is the plain ring's own stone,
     12 cm over the water, with rough stones set in it. Nothing stands over 0.28 m, as nothing of the plain one did.
     The kerb is 6.6 m across and stands level, and higher where the ground rises under the kerb's top or the water (path.js
     rimLift). Stood at every quarter metre of the path, the ground under its rim lies 7.54 m under where it stands at the
     lowest, where the path is steepest: so the pool and the kerb go POOL_SUNK down, which is that and a hand more. No map has
     Ripple yet; at the steepest the kerb stands 4 m over the ground under its middle, a cistern of stone on the hill's lower
     side. */
  const POOL = { r: 2.6, top: 0.08, kerb: [2.55, 3.3, 0.2], stones: 10, ridges: [[2.1, 0.12], [1.45, 0.09], [0.8, 0.06]], half: 0.09 };
  function stillWater(g) {
    const sides = phone ? 12 : 24;
    put(g, new THREE.CylinderGeometry(POOL.r, POOL.r, POOL.top + POOL_SUNK, sides), tone(POOL_WATER), 0, (POOL.top - POOL_SUNK) / 2, 0);
    const [k0, k1, kh] = POOL.kerb;
    /* Its rim: the kerb's top and the water. */
    g.userData.rim = [[around(sides, k1), kh], [around(sides, POOL.r), POOL.top]];
    put(g, lathe([[k0, -POOL_SUNK - 0.05], [k1, -POOL_SUNK - 0.05], [k1, kh], [k0, kh], [k0, -POOL_SUNK - 0.05]], sides), tone(STONE, true), 0, 0, 0);
    const n = phone ? 8 : POOL.stones;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI, r = 0.3 + 0.05 * roll(k, 0, 0, 60);
      put(g, rock(r, 0, 0.15, 61 + k).scale(1.3, 0.55, 1), tone(k % 3 ? GREY : PALE_STONE, true), 2.8 * Math.cos(a), 0.05, 2.8 * Math.sin(a), 0, -a);
    }
    /* Each ripple is lit as the water round it is: its normals are tipped up toward the sky's, so that it is paler than the water
       by its own tone alone. Lit as its own slopes, its near side caught the low sun and its foot went dark, a groove. */
    const lit = (geo) => {
      const normal = geo.attributes.normal, n = new THREE.Vector3();
      for (let i = 0; i < normal.count; i++) { n.fromBufferAttribute(normal, i); n.y += RIPPLE_LIFT; n.normalize(); normal.setXYZ(i, n.x, n.y, n.z); }
      return geo;
    };
    for (const [R, h] of POOL.ridges) put(g, lit(lathe([[R - POOL.half, POOL.top], [R, POOL.top + h], [R + POOL.half, POOL.top], [R - POOL.half, POOL.top]].reverse(), sides)), tone(RIPPLE), 0, 0, 0);
  }

  /* Each landmark's still parts merge into one mesh once it is built; a part that moves stays apart. The standing stone alone is
     built for its song's title. */
  const merged = (build) => (g) => { build(g); mergeStill(g, moving.map((m) => m.obj)); };
  return { BUILDERS: BUILDERS.map(([re, build]) => [re, merged(build)]), standingStone: (g, title) => merged((group) => standingStone(group, title))(g), moving };
}

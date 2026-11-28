/* eslint-disable */
import * as THREE from "three";
import { buildBand, SIX } from "./band.js";
import { FACING, height, STAGE, SHELF_Y } from "./ground.js";
import { mesh, mergeStill } from "./landmarks.js";
import { eraOn, lineupOn } from "./lineup.js";
import { BEAMS, buildRig, lampOf } from "./rig.js";

/* The stage, on its shelf at the island's north-east edge: a platform whose open front faces the island's middle (ground.js), and on
   it the stage of the show's era (STAGES): a roof on two posts over a back wall, with a PA stack at each side; in 1974, the Wall
   of Sound; from 1975 to 1989, an arena's stage, with a lighting truss, flown PA and a backline; or, from 1990, a stadium's stage,
   a roof on a scaffold with the PA flown on its wings; a light panel that plays the sky's liquid light; a light; the rig's beams
   under the roof's front edge (rig.js); and the band (band.js): the line-up that played the show (lineup.js), five to seven players,
   lit, dressed in their era's colours and faceless, never likenesses, in its roles (two guitars and a bass, one or two drummers, and
   the organ, the keys, the piano and a singer as its era had them), with their instruments and the stage's furniture. */

/* The walk's reach round the stage and the column the third-person camera keeps out of, STAGE_REACH and STAGE_COLUMN, are ground.js's:
   they follow the platform's edge, the PA stacks', the Wall's, the arena's truss's and the stadium's wings' outer corners and the tops
   of the roof, the Wall, the arena's truss and the stadium's roof built here. */
/* Where the show sounds from: over the platform's centre, 2 m above the shelf, which puts it 0.8 m above the platform's floor (1.2 m
   up); and the way its sound faces: the stage's own. */
export const STAGE_SOUND = { x: STAGE[0], y: SHELF_Y + 2, z: STAGE[1], facing: [Math.sin(FACING), 0, Math.cos(FACING)] };
/* The light panel in the stage's own frame: its middle centred, PANEL.y m over the shelf, on the back wall; PANEL.w m wide and PANEL.h
   high, so it stands on the platform's floor. */
export const PANEL = { y: 3.7, z: -4.08, w: 16, h: 5 };
/* The platform's floor, in the stage's own frame: FLOOR m over the shelf, and FLOOR_R m out to the FLOOR_SIDES corners of its edge. */
export const FLOOR = 1.2, FLOOR_R = 9, FLOOR_SIDES = 16;

/* The stage by the show's date, as the band's line-up is (lineup.js LINEUPS, whose rule for a date, eraOn, it shares): each row is
   [from, to, stage], both dates the row's own, in date order and with no two overlapping, and a date takes the last row that starts on
   or before it. "roof" is the roof on its two posts, the back wall and the PA stacks, which every era stood on before this table;
   "wall" is the Wall of Sound; "arena" is the arena years' stage, an arena rock show's: the roof's, its front a lighting truss, its
   PA flown at its sides, with side-fills and a backline on its floor; "stadium" is the stadium years' stage, a stadium rock show's of
   the early nineties: a broader roof on a scaffold, its front the arena's lighting truss, its PA flown on the scaffold's wings, with
   subwoofers under it, and the arena's side-fills and backline. A show with no date stands on the roof's stage, as it does on the six
   (band.js SIX).

   The Wall's dates are Wikipedia's "Wall of Sound (Grateful Dead)" (https://en.wikipedia.org/wiki/Wall_of_Sound_(Grateful_Dead), read
   2026-11-26): the completed Wall's touring debut, at the Cow Palace on March 23, 1974, to the shows at Winterland of October 16 to 20,
   1974, after which it was retired ("the full Wall of Sound was only used from March to October of 1974"). Both edges are shows of the
   catalog (data/shows.json), so they need no lean: its show before the first is 1974-03-01 (Mars Hotel outtakes) and its last on a
   stage 1974-02-24 (Winterland), and its next after the last is 1974-12-01 (a studio date), then 1975's.

   The arena's row runs from the day after the Wall's last show to the last day of 1989: the years the stage pass's research reads as
   one era of the stage, 1975 and 1976 folded in with 1977 to 1989. No source here dates a change of the stage's gear inside it or at
   its end; its edges are the Wall's last show and the year's turn, and both fall between two of the catalog's shows, so they move
   none: after the Wall's last, 1974-10-20, the catalog's next is 1974-12-01 (a studio date), then 1975's; its last show of 1989 is
   1989-12-31 (Oakland-Alameda County Coliseum), and its next 1990-02-25, at the same hall.

   The stadium's row runs from the year's turn to the band's last show: the years the research reads as the summer stadium tours and
   the big arenas, 1990 to 1995, as one era of the stage. Its edges are the catalog's (data/shows.json): its first show is 1990-02-25,
   at the Oakland-Alameda County Coliseum, the first after the arena's last, and its last 1995-07-09, at Soldier Field in Chicago, the
   band's last; 430 shows. The table's first row starts on the line-up table's first day, and its last ends on the band's last show. */
export const STAGES = [
  ["1965-06-01", "1974-03-22", "roof"],
  ["1974-03-23", "1974-10-20", "wall"],
  ["1974-10-21", "1989-12-31", "arena"],
  ["1990-01-01", "1995-07-09", "stadium"],
];

/* The stage of a show on `date` (YYYY-MM-DD): its row of STAGES, as { from, to, stage }. */
export function stageOn(date) {
  const row = eraOn(STAGES, date);
  return { from: row[0], to: row[1], stage: row[2] };
}

/* The Wall of Sound, in the stage's own frame: columns of cabinets you can count, stepped up to a cluster in the middle. A column is
   one box of the stage's dark, and on its front, FACE m proud, each cabinet's face: a frame that shades from a shade lighter than the
   dark (SEAM) at its edges to the dark BEVEL m in, so that where two cabinets meet the seam is a soft ridge; on the face its speakers
   are discs a shade darker (SPEAKER), PROUD m proud, each of SIDES sides. A seam of hard edges a few centimetres wide falls under a
   pixel from the hill and comes and goes as the camera walks; a ridge shades over a pixel or two and holds. From the hill the stepped
   tops carry the Wall, and the seams and discs read as a fine, steady grid.

   Above the light panel: WALL_COLS columns of cabinets TOP_W wide, TOP_H high and TOP_D deep, from TOP_Y, just over the panel's top,
   their fronts on the back wall's at TOP_Z, so that none stands in front of the panel; each column as many cabinets high as TOP_ROWS
   says, from the crowd's left, stepping up from the sides to the cluster in the middle, which reaches the column's top (ground.js
   STAGE_COLUMN). Each of these cabinets carries two speakers side by side, of TOP_R m. At each end, beside the panel: a tower of the
   bass's cabinets, END_COLS of them END_W wide across, from the ground, END_D deep, its inner front corner on the panel's edge at
   END_AT and turned END_TURN rad toward the crowd, so the Wall wraps the band; its inner column as high as the top's outer columns
   (END_ROWS[0] cabinets of END_H) and its outer column a cabinet lower, so the skyline steps down at the ends too. Its outer back
   corner is the stage's furthest from its centre, 10.85 m. Each bass cabinet carries two speakers side by side, of END_R m.

   Over the front of the platform, on the posts, the rig's bridge: the roof's front BRIDGE m, as wide as the roof, which the lamps hang
   under as they hang under the roof (rig.js LAMP_Y, LAMP_Z). It is that deep so that from the hill it hides the top of the panel as
   the roof does: over a beam half a metre deep the panel's top showed from there as a bright strip between the beam and the cabinets,
   which at night the beams' feet lit near white. It is the roof's width so that from among the people the panel's top corner does not
   show past its end beside the tower. */
const SIDES = 8, BRIDGE = 2.5, SEAM = 0x2e2a26, SPEAKER = 0x0b0a09, BEVEL = 0.09, FACE = 0.01, PROUD = 0.02;
const WALL_COLS = 20, TOP_W = 0.805, TOP_H = 0.44, TOP_D = 0.75, TOP_Y = 6.25, TOP_Z = -4.1, TOP_R = 0.14;
const TOP_ROWS = [2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2];
const END_COLS = 2, END_ROWS = [9, 8], END_W = 1.1, END_H = (TOP_Y + TOP_ROWS[0] * TOP_H) / END_ROWS[0], END_D = 0.75;
const END_AT = [WALL_COLS * TOP_W / 2, TOP_Z], END_TURN = 0.61, END_R = 0.22;

/* The arena's stage, in the stage's own frame: the roof's stage with no PA stacks on the ground, and

   - in the posts' place, a tower of the truss's (tower), round a core of the posts' stone, CORE m inside its chords;
   - over the front, the lighting truss: the roof's front TRUSS_D m, its height and thickness, a box truss in place of the roof's slab,
     reaching TRUSS_X m out to either side, past the roof's ends, in the truss's grey (TRUSS): a chord CHORD m square along each edge,
     on its front and its top a zigzag of webs WEB m square from chord to chord, a bay BAY m or so long, and between its bottom chords
     a floor of the dark. The slab behind it fills the roof's depth as before, and the floor closes the truss below, so from every
     camera the truss shows what the roof's front showed and no more of the light panel. Under it, straight over each of the rig's
     lamps (rig.js lampOf), a clamp CLAMP[0] m wide and CLAMP[1] deep, as high as a chord and CLAMP[2] m lower than the floor, so that
     its foot and the floor's do not share a plane. Nothing hangs below the lamps: the panel's top shows just under the roof's front edge,
     from the cameras that look down on it, and anything hung there would stand in front of it;
   - at each side, outboard of a tower, the flown PA: a cluster of FLY_COLS by FLY_ROWS PA cabinets (CAB) under a bumper, its top
     FLY_HANG m under the truss's end, hung on two chains, angled FLY_DOWN rad down toward the crowd and FLY_IN rad in toward its
     middle, its top's middle at FLY_AT ([x, z]);
   - on the floor at each wing, behind the tower, a side-fill: SIDE_COLS by SIDE_ROWS PA cabinets facing across the stage to the
     band, its middle at SIDE_AT;
   - and beside the side-fills, the backline: guitar amplifiers (AMP), each a cabinet under a head, standing at the wings and turned
     AMP_TURN rad from facing across the stage toward the crowd, as AMPS lists them: the lead guitar's and the bass's at the crowd's
     left, where they stand, and the rhythm guitar's at its right. They stand at the wings and not behind the players, as a backline
     does, because behind the players stands the light panel, and nothing dark stands in front of it.

   The side-fills and the backline keep under the light panel from the cameras that look down over them (their tops, from where they
   stand), and outside its ends from those that look across (where they stand): so the arena shows exactly the panel the roof's
   stage shows, from every camera of the shoot and of the flash counter (stage.test.ts).

   A PA cabinet is CAB[0] wide, CAB[1] high and CAB[2] deep, its face the Wall's (framed), a seam a shade lighter than the dark at its
   edges shading to the dark BEVEL m in; on it, PROUD m proud and in the speakers' shade, a horn's mouth HORN[0] of its width across
   and HORN[1] of its height high, HORN[2] of its height over its middle, and under it a woofer, a disc WOOFER of its width across,
   WOOFER_SIDES sided. An amplifier's cabinet is AMP[0] wide, AMP[1] high and AMP[2] deep, its face a grille of GRILLE in a frame of
   the dark; its head AMP[3] high and as wide and deep, its face a strip of the truss's grey (its panel) in a frame of the dark.

   Each of its shades is either the stage's black to the outline gates, under 0.05 in linear light (the dark, the seams and the
   speakers), or at least twice that (the truss's grey 0.144, the grilles' 0.125, the posts' stone 0.27 and the platform's wood
   0.147), so that the band keeps its outline against what is near it by contrast and not by a hair (band-outline.ts, stage.test.ts). */
const TRUSS = 0x6a665f, TRUSS_D = 0.6, TRUSS_X = 9.9, CHORD = 0.08, WEB = 0.05, BAY = 0.5, ROOF_UNDER = 7.95, ROOF_TOP = 8.45;
const CLAMP = [0.14, 0.2, 0.02], CORE = 0.02;
const CAB = [0.6, 0.78, 0.6], HORN = [0.6, 0.18, 0.3], WOOFER = 0.7, WOOFER_SIDES = 12;
const FLY_COLS = 2, FLY_ROWS = 3, FLY_HANG = 0.25, FLY_AT = [9.1, 4.05], FLY_DOWN = 0.12, FLY_IN = 0.15;
const SIDE_COLS = 2, SIDE_ROWS = 2, SIDE_AT = [7.76, 2.7];
const AMP = [0.8, 0.95, 0.45, 0.3], GRILLE = 0x635c53, AMP_TURN = 0.35;
const AMPS = [{ role: "lead", at: [-8.25, -1.05] }, { role: "bass", at: [-8.45, 0.25] }, { role: "rhythm", at: [8.45, -0.85] }];

/* Builds the stage. With `shadows` the sun casts the desktop's one shadow map, framed on the stage alone. `panelMat` is the light panel's
   material (sky.js) and `colors` the sky's uniforms, whose two colours the rig's beams take. Returns the group, the light panel, the stage
   light (the downgrade turns it off), the rig (rig.js), the band (band.js), `move`, which plays it, `fit`, which fits its thin parts
   to the canvas, and `lightBand`, which sets the band's own steady light for the hour (band.js `light`). The stage and the band are those of the show on `showDate` (YYYY-MM-DD, STAGES and lineup.js); without one, the roof's
   stage and the six of 1979 to 1990. */
export function buildStage(scene, sun, shadows, panelMat, colors, showDate) {
  const group = new THREE.Group();
  group.position.set(STAGE[0], SHELF_Y, STAGE[1]);
  group.rotation.y = FACING;
  group.updateMatrixWorld();
  scene.add(group);

  /* The still parts, merged into one mesh that casts the stage's shadow and takes it: the platform, whose skirt reaches 1.5 m below the
     shelf, so no gap opens under its edge where the shelf blends into the ground; and the era's (STILL), the posts among them. */
  const wood = new THREE.MeshLambertMaterial({ color: 0x6b4e2e, flatShading: true });
  const stone = new THREE.MeshLambertMaterial({ color: 0x8e8a82, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a1816, flatShading: true });
  const still = new THREE.Group();
  still.add(mesh(new THREE.CylinderGeometry(FLOOR_R, 9.5, 2.7, FLOOR_SIDES), wood, 0, -0.15, 0));
  STILL[showDate ? stageOn(showDate).stage : "roof"](still, group, { dark, stone });
  group.add(still);
  mergeStill(still);
  for (const m of still.children) { m.castShadow = true; m.receiveShadow = true; }

  /* The light panel covers the wall from the platform's floor up and plays the sky's liquid light (sky.js). */
  const panel = mesh(new THREE.PlaneGeometry(PANEL.w, PANEL.h), panelMat, 0, PANEL.y, PANEL.z);
  const light = new THREE.PointLight(0xe8b04b, 60, 40);
  light.position.set(0, 7, 0);
  group.add(panel, light);

  /* The band and its furniture stand on the platform's floor (band.js), as the show's line-up (lineup.js). */
  const band = buildBand(group, FLOOR, showDate ? lineupOn(showDate).roles : SIX, showDate ?? null);
  const rig = buildRig(group, colors);

  if (shadows) {
    /* The sun keeps its direction but aims at the stage, so its shadow camera frames the stage alone. */
    const toSun = sun.position.clone().sub(sun.target.position);
    sun.target.position.set(STAGE[0], SHELF_Y, STAGE[1]);
    sun.position.copy(sun.target.position).add(toSun);
    scene.add(sun.target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 100, far: 150 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
  }

  return { group, panel, light, rig, band, move: band.move, fit: band.fit, lightBand: band.light };
}

/* The two posts, of stone, at the front of the platform: the roof's stage's and the Wall's, each era's first parts. */
const posts = (still, stone) => { for (const x of [-8, 8]) still.add(mesh(new THREE.BoxGeometry(0.6, 8, 0.6), stone, x, 4, 4)); };

/* Each era's still parts, added to `still` in the stage's `group`, after the platform, in the stage's dark and stone. */
const STILL = {
  /* The posts; the roof on them, 18 m by 9 at 8.2 m up; the back wall behind the panel; and the PA stacks, standing on the ground beside
     the platform. */
  roof(still, group, { dark, stone }) {
    posts(still, stone);
    still.add(mesh(new THREE.BoxGeometry(18, 0.5, 9), dark, 0, 8.2, 0), mesh(new THREE.BoxGeometry(18, 7, 0.4), dark, 0, 4.7, -4.3));
    for (const x of [-9.5, 9.5]) {
      const p = group.localToWorld(new THREE.Vector3(x, 0, 3));
      still.add(mesh(new THREE.BoxGeometry(1.6, 3.2, 1.2), dark, x, height(p.x, p.z) - SHELF_Y + 1.6, 3));
    }
  },
  /* The Wall of Sound, 1974, behind the band, with no stacks at the sides and no roof behind the rig's bridge, so that it stands
     against the sky (WALL_COLS and the rest): its cabinets above the panel and its towers at the ends, and the panel's backing, the back
     wall's below the cabinets, up to their faces' foot and no further, so that no face shares its plane; and over the front, on the
     posts, the bridge (BRIDGE), the roof's front with the same front edge. The towers stand on the ground, which there is 3 to 14 cm
     over the shelf. */
  wall(still, group, { dark, stone }) {
    posts(still, stone);
    const mats = { dark, seam: new THREE.Color(SEAM), speaker: new THREE.MeshLambertMaterial({ color: SPEAKER, flatShading: true }) };
    still.add(mesh(new THREE.BoxGeometry(18, 0.5, BRIDGE), dark, 0, 8.2, 4.5 - BRIDGE / 2));
    still.add(mesh(new THREE.BoxGeometry(WALL_COLS * TOP_W, TOP_Y - FLOOR, 0.4), dark, 0, (TOP_Y + FLOOR) / 2, TOP_Z - 0.2));
    TOP_ROWS.forEach((rows, c) => stack(still, mats, [TOP_W * (c + 0.5 - WALL_COLS / 2), TOP_Z], 0, TOP_Y, TOP_W, TOP_H, TOP_D, rows, TOP_R));
    for (const side of [-1, 1]) {
      const at = [side * END_AT[0], END_AT[1]], turn = -side * END_TURN;
      for (let c = 0; c < END_COLS; c++) {
        const along = side * END_W * (c + 0.5);
        stack(still, mats, [at[0] + along * Math.cos(turn), at[1] - along * Math.sin(turn)], turn, 0, END_W, END_H, END_D, END_ROWS[c], END_R);
      }
    }
  },
};

/* The arena's stage (TRUSS and the rest): the roof's slab behind the truss and its back wall, the truss and its clamps, and at each side
   the flown PA, the side-fill and the backline. */
STILL.arena = function arena(still, group, { dark, stone }) {
  const grey = new THREE.MeshLambertMaterial({ color: TRUSS, flatShading: true });
  for (const x of [-8, 8]) tower(still, grey, stone, x);
  const mats = { dark, seam: new THREE.Color(SEAM), speaker: new THREE.MeshLambertMaterial({ color: SPEAKER, flatShading: true }) };
  const front = [4.5 - TRUSS_D, 4.5], under = ROOF_UNDER - CLAMP[2] + CHORD / 2;
  still.add(mesh(new THREE.BoxGeometry(18, ROOF_TOP - ROOF_UNDER, 9 - TRUSS_D), dark, 0, (ROOF_UNDER + ROOF_TOP) / 2, -TRUSS_D / 2));
  still.add(mesh(new THREE.BoxGeometry(18, 7, 0.4), dark, 0, 4.7, -4.3));
  truss(still, grey, -TRUSS_X, TRUSS_X, front, [ROOF_UNDER, ROOF_TOP], ["front", "top"]);
  still.add(mesh(new THREE.BoxGeometry(2 * TRUSS_X, CHORD / 2, TRUSS_D - 2 * CHORD), dark, 0, ROOF_UNDER + CHORD / 4, (front[0] + front[1]) / 2));
  for (let i = 0; i < BEAMS; i++) still.add(mesh(new THREE.BoxGeometry(CLAMP[0], CHORD, CLAMP[1]), grey, lampOf(i).x, under, lampOf(i).z));

  for (const side of [-1, 1]) {
    /* The flown PA, on two chains from the truss's bottom chords. */
    const fly = new THREE.Group(), top = ROOF_UNDER - FLY_HANG;
    fly.position.set(side * FLY_AT[0], top, FLY_AT[1]);
    fly.rotation.set(FLY_DOWN, -side * FLY_IN, 0, "YXZ");
    fly.add(mesh(new THREE.BoxGeometry(FLY_COLS * CAB[0] + 0.1, 0.08, CAB[2]), dark, 0, -0.04, 0));
    for (let c = 0; c < FLY_COLS; c++) for (let r = 0; r < FLY_ROWS; r++) {
      cabinet(fly, mats, (c + 0.5 - FLY_COLS / 2) * CAB[0], -0.08 - (r + 0.5) * CAB[1]);
    }
    fly.updateMatrix();
    for (const u of [-0.5, 0.5]) {
      const hook = new THREE.Vector3(u * CAB[0], 0, 0).applyMatrix4(fly.matrix), drop = ROOF_UNDER - hook.y;
      still.add(mesh(new THREE.BoxGeometry(0.04, drop, 0.04), dark, hook.x, hook.y + drop / 2, hook.z));
    }
    bake(still, fly);
    sideFill(still, mats, side);
  }
  backline(still, dark);
};

/* The side-fill at one side (SIDE_AT), on the floor at its wing, facing across the stage. */
function sideFill(still, mats, side, at = SIDE_AT) {
  const fill = new THREE.Group();
  fill.position.set(side * at[0], FLOOR, at[1]);
  fill.rotation.y = -side * Math.PI / 2;
  for (let c = 0; c < SIDE_COLS; c++) for (let r = 0; r < SIDE_ROWS; r++) cabinet(fill, mats, (c + 0.5 - SIDE_COLS / 2) * CAB[0], (r + 0.5) * CAB[1]);
  bake(still, fill);
}

/* The backline (AMPS, or the places `amps` lists): each amplifier, its cabinet's face a grille and its head's a panel, facing across
   the stage and turned toward the crowd. */
function backline(still, dark, amps = AMPS) {
  const grille = new THREE.Color(GRILLE), panel = new THREE.Color(TRUSS), [w, h, d, head] = AMP;
  for (const { at: [x, z] } of amps) {
    const amp = new THREE.Group(), side = Math.sign(x);
    amp.position.set(x, FLOOR, z);
    amp.rotation.y = -side * (Math.PI / 2 - AMP_TURN);
    amp.add(mesh(new THREE.BoxGeometry(w, h, d), dark, 0, h / 2, 0), mesh(new THREE.BoxGeometry(w, head, d - 0.05), dark, 0, h + head / 2, -0.025));
    amp.add(face(framed(w, h, 0.06, dark.color, grille), 0, h / 2, d / 2 + FACE), face(framed(w, head, 0.08, dark.color, panel), 0, h + head / 2, d / 2 - 0.05 + FACE));
    bake(still, amp);
  }
}

/* A face (framed) as a mesh at (x, y, z), its colours its corners'. */
const face = (geo, x, y, z) => mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), x, y, z);

/* Moves a group's parts into `still`, each where the group puts it, so that they merge with the rest (mergeStill). */
function bake(still, group) {
  group.updateMatrix();
  for (const m of [...group.children]) {
    m.applyMatrix4(group.matrix);
    still.add(m);
  }
}

/* A tower of box truss in the posts' place, the post's width and as high as the truss's bottom, round a core, so that it stands in the
   way of what the post stood in the way of: a truss on end (truss), its webs on all four faces in the truss's grey, round a core of the
   post's own stone, CORE m inside the chords. A player seen beside the tower is seen against the stone and the grey as against the
   post, which is no part of the stage's black (band-outline.ts): the seven of 1974 to 1979's pianist, from among the crowd, stands
   within two pixels of it, as of the post. */
function tower(still, grey, stone, x) {
  const t = new THREE.Group(), r = 0.3;
  t.position.set(x, 0, 4);
  t.rotation.z = Math.PI / 2;
  truss(t, grey, 0, ROOF_UNDER, [-r, r], [-r, r], ["front", "back", "top", "bottom"]);
  t.add(mesh(new THREE.BoxGeometry(ROOF_UNDER, 2 * r - 2 * CORE, 2 * r - 2 * CORE), stone, ROOF_UNDER / 2, 0, 0));
  bake(still, t);
}

/* A box truss along x, from x0 to x1, its section from z0 to z1 and from y0 to y1, in `mat`: a chord along each edge, and on each face
   `faces` names a zigzag of webs from chord to chord, BAY m or so a bay (TRUSS and the rest). */
function truss(still, mat, x0, x1, [z0, z1], [y0, y1], faces) {
  const c = CHORD / 2, long = x1 - x0, mid = (x0 + x1) / 2, chord = new THREE.BoxGeometry(long, CHORD, CHORD);
  for (const z of [z0 + c, z1 - c]) for (const y of [y0 + c, y1 - c]) still.add(mesh(chord, mat, mid, y, z));
  const bays = Math.max(1, Math.round(long / BAY)), bay = long / bays;
  for (const face of faces) {
    const upright = face === "front" || face === "back", across = upright ? [y0 + c, y1 - c] : [z0 + c, z1 - c];
    const at = { front: z1 - c, back: z0 + c, top: y1 - c, bottom: y0 + c }[face], span = across[1] - across[0];
    const web = new THREE.BoxGeometry(Math.hypot(bay, span), WEB, WEB), tilt = Math.atan2(span, bay), u = (across[0] + across[1]) / 2;
    for (let k = 0; k < bays; k++) {
      const x = x0 + (k + 0.5) * bay, sign = k % 2 ? -1 : 1, m = upright ? mesh(web, mat, x, u, at) : mesh(web, mat, x, at, u);
      if (upright) m.rotation.z = sign * tilt; else m.rotation.y = -sign * tilt;
      still.add(m);
    }
  }
}

/* A PA cabinet (CAB) in `group`, facing +z, its face's middle at (x, y, CAB[2] / 2): one box of the dark, FACE m short of its face; the
   face (framed); and on it, PROUD m proud, its horn's mouth over its woofer (HORN, WOOFER), in the speakers' shade. */
function cabinet(group, { dark, seam, speaker }, x, y) {
  const [w, h, d] = CAB;
  group.add(mesh(new THREE.BoxGeometry(w, h, d - FACE), dark, x, y, -FACE / 2), face(framed(w, h, BEVEL, seam, dark.color), x, y, d / 2));
  group.add(mesh(new THREE.PlaneGeometry(HORN[0] * w, HORN[1] * h), speaker, x, y + HORN[2] * h, d / 2 + PROUD));
  group.add(mesh(new THREE.CircleGeometry((WOOFER * w) / 2, WOOFER_SIDES), speaker, x, y - (HORN[1] * h) / 2, d / 2 + PROUD));
}

/* A column of `rows` cabinets, each `w` wide, `h` high and `d` deep, from `y` up, its front's middle at `at` ([x, z]) and facing `turn`
   rad round from the crowd: one box of the dark, FACE m short of the front; on it each cabinet's face (framed), shading from the
   seam's shade (a colour) at its edges to the dark BEVEL m in; and on each face two speakers side by side, discs of radius `r` in the speaker's
   shade, PROUD m proud of it. */
function stack(still, { dark, seam, speaker }, [x, z], turn, y, w, h, d, rows, r) {
  const sin = Math.sin(turn), cos = Math.cos(turn);
  const put = (m, across, up, out) => {
    m.position.set(x + across * cos + out * sin, up, z - across * sin + out * cos);
    m.rotation.y = turn;
    return m;
  };
  still.add(put(new THREE.Mesh(new THREE.BoxGeometry(w, rows * h, d - FACE), dark), 0, y + (rows * h) / 2, -(d + FACE) / 2));
  const face = new THREE.Mesh(framed(w, h, BEVEL, seam, dark.color), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const disc = new THREE.CircleGeometry(r, SIDES);
  for (let k = 0; k < rows; k++) {
    const up = y + h * (k + 0.5);
    still.add(put(face.clone(), 0, up, 0));
    for (const i of [-1, 1]) still.add(put(new THREE.Mesh(disc, speaker), (i * w) / 4, up, PROUD));
  }
}

/* A cabinet's face, `w` by `h`, facing +z: its edge, in the colour `edge`, framing a middle `b` in on every side, in `middle`, the
   colours shading between them across the frame (mergeStill keeps a part's own colours). Ten triangles: four for the frame's sides
   and two for the middle. */
function framed(w, h, b, edge, middle) {
  const X = w / 2, Y = h / 2, x = X - b, y = Y - b;
  const at = [[-X, -Y], [X, -Y], [X, Y], [-X, Y], [-x, -y], [x, -y], [x, y], [-x, y]];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(at.flatMap(([u, v]) => [u, v, 0]), 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(at.flatMap((_, k) => (k < 4 ? edge : middle).toArray()), 3));
  geo.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7]);
  return geo;
}

/* ---------- the stadium years ---------- */

/* The stadium's stage, in the stage's own frame: a roof on a scaffold, an open frame of tubes in the truss's grey, at the front of the
   platform and at its sides, read from the hill by its wings and its roof's frame. The column the walk and the camera keep out of
   (ground.js STAGE_COLUMN) holds it, 10.95 m round and its top the roof's: so the roof is no higher than the roof's stage's, and the
   scaffold reaches out to its sides, not up.

   - A scaffold's tubes: its standards (upright) STANDARD m square, its ledgers (level) LEDGER and its braces (across a bay) BRACE.
   - In each post's place a leg (leg): four standards at the post's corners round the post's own stone, which hides what the post hid
     of the light panel, a ledger round it at each lift (LEG_LIFTS) and a brace across each of its faces between them.
   - At each side a wing (wing), a tower of scaffold beside the platform, from the ground to the roof: standards at WING_X by WING_Z, a
     ledger round its four faces at each lift (LIFT) and a brace across each bay of them, alternating, so its faces read as a lattice;
     its outer standards stand past the roof's end and rise to its top, with a ledger round them there. Under the roof the top bay's
     braces end where the legs' top ledgers are, LEDGER / 2 under its underside, so that no corner of theirs stands in it. Its inner
     standards stand WING_X[0] m out, clear of the line along which the crowd sees the panel's end past the post from among the crowd.
   - The roof, the roof's stage's slab and back wall made TRUSS_X m wide, as wide as the arena's truss reaches, which is as far as the
     column lets its front corners; its front the arena's lighting truss, with a clamp over each of the rig's lamps (rig.js lampOf),
     so that from every camera it shows the panel as the roof's stage does; and on its top, in its plane, its frame (roofTop).
   - On each wing, the flown PA (hang): HANG_COLS by HANG_ROWS PA cabinets (CAB) under a bumper as deep as they are, HANG_TOP m up and
     hung on two chains from the truss's end, its top's middle at HANG_AT ([x, z]), under the truss's middle, so that it hangs in front
     of the wing's front face, turned HANG_IN rad in toward the crowd's middle; down the hang each row hangs from the front edge of the
     foot of the row above it and faces HANG_SPLAY rad further down, from HANG_TILT, so the hang curves: its top aims up the hill, where
     the crowd stands above the stage, and its foot at the front of the crowd. Each cabinet's top slopes down to its back by
     HANG_SPLAY, as a flown array's boxes are made, so that each row closes on the foot of the one above it. Under it, in the wing's
     front bay, the subwoofers (subs): SUB_COLS by SUB_ROWS cabinets SUB[0] wide, SUB[1] high and SUB[2] deep on the ground, each face
     the PA's framed face with one woofer, SUB_WOOFER of the smaller of its width and height across.
   - On the floor, the arena's side-fills, at FILL_AT, further out than the arena's, so that the seven of 1990 to 1992's pianist
     stands clear of the right one from among the crowd (band-outline.ts), and the arena's amplifiers (AMP) at STADIUM_AMPS, 8 m out,
     inside the wings' inner standards, which stand where the arena's amplifiers do; the rhythm guitar's 1.5 m further forward than
     the arena's, for 8 m out and further back it stood in front of the panel's end from the hill's path and from among the crowd,
     and within two pixels of the 1990 to 1992 pianist from the back of the crowd on a phone (band-outline.ts).

   No part of it passes through another but where they are joined: a tube's end in the tube it meets, a clamp on the truss, a leg's
   tubes round its core; and, as on the roof's stage, the platform's edge round what stands in the posts' places and the back wall's
   head in the roof, and here the platform round the scaffold under its edge (stage.test.ts). Every tube, the hang and the
   subwoofers are in the stage's own shades: the truss's grey, the dark, the PA's seams and speakers. */
const STANDARD = 0.12, LEDGER = 0.1, BRACE = 0.08;
const LEG_LIFTS = [0.35, 2.05, 3.75, 5.45, 7.15, ROOF_UNDER - LEDGER / 2];
const WING_X = [8.5, 9.35, 10.2], WING_Z = [-3, -0.8, 1.4, 3.6], LIFT = [0.35, 2.05, 3.75, 5.45, 7.15];
const HANG_COLS = 2, HANG_ROWS = 5, HANG_AT = [9.2, 4.5 - TRUSS_D / 2], HANG_TOP = 7.7, HANG_IN = 0.2;
const HANG_TILT = -0.06, HANG_SPLAY = 0.045;
const SUB = [0.68, 0.58, 0.7], SUB_COLS = 2, SUB_ROWS = 2, SUB_AT = [9.35, 3.45], SUB_WOOFER = 0.84, FILL_AT = [8, 2.7];
const STADIUM_AMPS = [{ role: "lead", at: [-8, -1.05] }, { role: "bass", at: [-8, 0.25] }, { role: "rhythm", at: [8, 0.65] }];

/* The roof's top, in its plane at ROOF_TOP, from its back to the truss's back: its frame in the truss's grey, a strip STRIP m wide
   along its back and down each end, GIRDERS across it GIRDER m wide and PURLINS along it, STRIP wide, and the dark between them. It
   is tiles laid edge to edge over the slab, whose top is SKIN m under them, so its frame reads from the hill and from among the crowd,
   who look down on it, as a frame and not a slab, and none of it stands proud of the roof: every tile faces up, away from the stage
   light under the roof, which lights none of it (a strip a centimetre proud, its sides lit from under the roof, drew a bright broken
   line along each girder from the stage pose). The girders are wider than the purlins because they run across the view, which sees
   them foreshortened: at the purlins' width they broke into dashes from among the crowd. */
const SKIN = 0.01, STRIP = 0.15, GIRDER = 0.25, GIRDERS = [-3.1, -1.7, -0.3, 1.1, 2.5], PURLINS = [0, 3, 6, 8.5];

/* The stadium's stage (STANDARD and the rest): the legs, the roof and its frame, the back wall, the truss and its clamps, and at each
   side the wing, the flown PA, the subwoofers and the side-fill; and the backline. */
STILL.stadium = function stadium(still, group, { dark, stone }) {
  const grey = new THREE.MeshLambertMaterial({ color: TRUSS, flatShading: true });
  const mats = { dark, seam: new THREE.Color(SEAM), speaker: new THREE.MeshLambertMaterial({ color: SPEAKER, flatShading: true }) };
  for (const x of [-8, 8]) leg(still, grey, stone, x);
  const front = [4.5 - TRUSS_D, 4.5], under = ROOF_UNDER - CLAMP[2] + CHORD / 2, skin = ROOF_TOP - SKIN;
  still.add(mesh(new THREE.BoxGeometry(2 * TRUSS_X, skin - ROOF_UNDER, 9 - TRUSS_D), dark, 0, (ROOF_UNDER + skin) / 2, -TRUSS_D / 2));
  roofTop(still, grey, dark, front[0]);
  still.add(mesh(new THREE.BoxGeometry(18, 7, 0.4), dark, 0, 4.7, -4.3));
  truss(still, grey, -TRUSS_X, TRUSS_X, front, [ROOF_UNDER, ROOF_TOP], ["front", "top"]);
  still.add(mesh(new THREE.BoxGeometry(2 * TRUSS_X, CHORD / 2, TRUSS_D - 2 * CHORD), dark, 0, ROOF_UNDER + CHORD / 4, (front[0] + front[1]) / 2));
  for (let i = 0; i < BEAMS; i++) still.add(mesh(new THREE.BoxGeometry(CLAMP[0], CHORD, CLAMP[1]), grey, lampOf(i).x, under, lampOf(i).z));
  for (const side of [-1, 1]) {
    wing(still, group, grey, side);
    hang(still, mats, side);
    subs(still, group, mats, side);
    sideFill(still, mats, side, FILL_AT);
  }
  backline(still, dark, STADIUM_AMPS);
};

/* A tube `size` m square from `a` to `b` ([x, y, z] in the stage's frame), in `mat`. */
function tube(still, mat, a, b, size) {
  const from = new THREE.Vector3(...a), along = new THREE.Vector3(...b).sub(from);
  const m = mesh(new THREE.BoxGeometry(size, size, along.length()), mat, ...from.clone().addScaledVector(along, 0.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), along.normalize());
  still.add(m);
}

/* The ground's height over the shelf at (x, z) in the stage's frame, which there is 3 to 14 cm. */
const groundAt = (group, x, z) => { const p = group.localToWorld(new THREE.Vector3(x, 0, z)); return height(p.x, p.z) - SHELF_Y; };

/* A leg of scaffold in the post at `x`'s place (STANDARD and the rest). */
function leg(still, grey, stone, x) {
  const r = 0.3, z = 4, s = r - STANDARD / 2, l = r - LEDGER / 2, b = r - BRACE / 2;
  still.add(mesh(new THREE.BoxGeometry(2 * r - 0.04, ROOF_UNDER, 2 * r - 0.04), stone, x, ROOF_UNDER / 2, z));
  for (const dx of [-s, s]) for (const dz of [-s, s]) tube(still, grey, [x + dx, 0, z + dz], [x + dx, ROOF_UNDER, z + dz], STANDARD);
  for (const [k, y] of LEG_LIFTS.entries()) {
    for (const dz of [-l, l]) tube(still, grey, [x - s, y, z + dz], [x + s, y, z + dz], LEDGER);
    for (const dx of [-l, l]) tube(still, grey, [x + dx, y, z - s], [x + dx, y, z + s], LEDGER);
    if (k + 1 === LEG_LIFTS.length) continue;
    const up = k % 2 ? -1 : 1, y1 = LEG_LIFTS[k + 1];
    for (const dz of [-b, b]) tube(still, grey, [x - s * up, y, z + dz], [x + s * up, y1, z + dz], BRACE);
    for (const dx of [-b, b]) tube(still, grey, [x + dx, y, z - s * up], [x + dx, y1, z + s * up], BRACE);
  }
}

/* The wing at `side` (WING_X and the rest): its standards from the ground, to the roof's underside under the roof and to its top past
   its end; at each lift a ledger along each bay of its front, its back and its two sides, and over the roof the outer standards'; and
   in each bay of each face between two lifts a brace, the way it leans alternating from bay to bay and lift to lift. */
function wing(still, group, grey, side) {
  const xs = WING_X.map((x) => side * x), front = WING_Z.length - 1, top = (x) => (Math.abs(x) > TRUSS_X ? ROOF_TOP : ROOF_UNDER);
  const faces = [...[0, front].flatMap((j) => xs.slice(1).map((x, i) => [[xs[i], WING_Z[j]], [x, WING_Z[j]]])), ...[xs[0], xs.at(-1)].flatMap((x) => WING_Z.slice(1).map((z, j) => [[x, WING_Z[j]], [x, z]]))];
  for (const x of xs) for (const z of WING_Z) tube(still, grey, [x, groundAt(group, x, z), z], [x, top(x), z], STANDARD);
  for (const y of LIFT) for (const [[x0, z0], [x1, z1]] of faces) tube(still, grey, [x0, y, z0], [x1, y, z1], LEDGER);
  const over = ROOF_TOP - LEDGER / 2, outer = (x) => Math.abs(x) > TRUSS_X;
  for (const [[x0, z0], [x1, z1]] of faces) if (outer(x0) && outer(x1)) tube(still, grey, [x0, over, z0], [x1, over, z1], LEDGER);
  for (const [k, y0] of LIFT.entries()) for (const [n, [[x0, z0], [x1, z1]]] of faces.entries()) {
    const y1 = Math.min(LIFT[k + 1] ?? over, outer(x0) && outer(x1) ? over : ROOF_UNDER - LEDGER / 2), lean = (n + k) % 2 === 0;
    tube(still, grey, [x0, lean ? y0 : y1, z0], [x1, lean ? y1 : y0, z1], BRACE);
  }
}

/* The roof's top (SKIN and the rest), from its back, 4.5 m behind the platform's middle, to the truss's back at `front`. */
function roofTop(still, grey, dark, front) {
  const back = -4.5, tile = (x0, x1, z0, z1, mat) => {
    const m = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat, (x0 + x1) / 2, ROOF_TOP, (z0 + z1) / 2);
    m.rotation.x = -Math.PI / 2;
    still.add(m);
  };
  // Across the roof, the edges of its strips: its ends', and each purlin's either side of its line. Between two edges, a strip and a
  // panel of the dark by turns.
  const xs = [-TRUSS_X, -TRUSS_X + STRIP, ...PURLINS.flatMap((x) => (x ? [-x, x] : [0])).sort((a, b) => a - b).flatMap((x) => [x - STRIP / 2, x + STRIP / 2]), TRUSS_X - STRIP, TRUSS_X];
  const row = (z0, z1) => { for (let i = 0; i < xs.length - 1; i++) tile(xs[i], xs[i + 1], z0, z1, i % 2 ? dark : grey); };
  let z = back + STRIP;
  tile(-TRUSS_X, TRUSS_X, back, z, grey);
  for (const g of GIRDERS) {
    row(z, g - GIRDER / 2);
    tile(-TRUSS_X, TRUSS_X, g - GIRDER / 2, g + GIRDER / 2, grey);
    z = g + GIRDER / 2;
  }
  row(z, front);
}

/* The flown PA at `side` (HANG_COLS and the rest): the bumper, and under it each row of cabinets hung from the front edge of the row
   above's foot, turned down by its row's tilt, each cabinet's top sloping down to its back by the splay; and the two chains up from
   the bumper to the truss's underside. */
function hang(still, mats, side) {
  const fly = new THREE.Group(), [w, h, d] = CAB;
  fly.position.set(side * HANG_AT[0], HANG_TOP, HANG_AT[1]);
  fly.rotation.y = -side * HANG_IN;
  fly.add(mesh(new THREE.BoxGeometry(HANG_COLS * w + 0.1, 0.08, d), mats.dark, 0, 0.04, 0));
  let hinge = new THREE.Vector3(0, 0, d / 2);
  for (let r = 0; r < HANG_ROWS; r++) {
    const t = HANG_TILT + r * HANG_SPLAY, turn = new THREE.Euler(t, 0, 0);
    // The cabinet's middle, from its top front edge, and its foot's front edge, the next row's hinge, turned down by t.
    const middle = hinge.clone().sub(new THREE.Vector3(0, h / 2, d / 2).applyEuler(turn));
    for (let c = 0; c < HANG_COLS; c++) {
      const box = new THREE.Group();
      box.position.set((c + 0.5 - HANG_COLS / 2) * w, middle.y, middle.z);
      box.rotation.copy(turn);
      cabinet(box, mats, 0, 0);
      // Its box's top, in the plane through the front edge of its face's top turned down to its back by the splay.
      const { geometry: geo, position: at } = box.children[0], p = geo.getAttribute("position");
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, h / 2 - (d / 2 - (p.getZ(i) + at.z)) * Math.tan(HANG_SPLAY));
      bake(fly, box);
    }
    hinge = middle.clone().add(new THREE.Vector3(0, -h / 2, d / 2).applyEuler(turn));
  }
  fly.updateMatrix();
  for (const u of [-0.5, 0.5]) {
    const hook = new THREE.Vector3(u * w, 0.08, 0).applyMatrix4(fly.matrix), drop = ROOF_UNDER - hook.y;
    still.add(mesh(new THREE.BoxGeometry(0.04, drop, 0.04), mats.dark, hook.x, hook.y + drop / 2, hook.z));
  }
  bake(still, fly);
}

/* The subwoofers at `side` (SUB and the rest), on the ground at the wing's front bay, their faces SUB_AT[1] m forward, toward the
   crowd: each cabinet a box of the dark, its face the PA's (framed), and on it its woofer. The ground there rises outward, by 3 or 4
   cm across a cabinet, so each column's foot is at the lowest of the ground under its corners: it sits in the ground at its higher
   corners and floats nowhere. */
function subs(still, group, mats, side) {
  const [w, h, d] = SUB, x0 = side * SUB_AT[0], z = SUB_AT[1];
  for (let c = 0; c < SUB_COLS; c++) {
    const x = x0 + (c + 0.5 - SUB_COLS / 2) * w, foot = Math.min(...[x - w / 2, x + w / 2].flatMap((u) => [z - d, z].map((v) => groundAt(group, u, v))));
    for (let r = 0; r < SUB_ROWS; r++) {
      const y = foot + (r + 0.5) * h;
      still.add(mesh(new THREE.BoxGeometry(w, h, d - FACE), mats.dark, x, y, z - d / 2 - FACE / 2), face(framed(w, h, BEVEL, mats.seam, mats.dark.color), x, y, z));
      still.add(mesh(new THREE.CircleGeometry((SUB_WOOFER * Math.min(w, h)) / 2, WOOFER_SIDES), mats.speaker, x, y, z + PROUD));
    }
  }
}

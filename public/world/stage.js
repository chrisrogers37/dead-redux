/* eslint-disable */
import * as THREE from "three";
import { reachOver } from "./avatar.js";
import { buildBand, SIX } from "./band.js";
import { hull } from "./collide.js";
import { FACING, height, PLATFORM_REACH, STAGE, SHELF_Y, STAGE_REACH } from "./ground.js";
import { mesh, mergeStill } from "./landmarks.js";
import { eraOn, lineupOn } from "./lineup.js";
import { BEAMS, buildRig, lampOf } from "./rig.js";

/* The stage, on its shelf at the island's north-east edge: a platform whose open front faces the island's middle (ground.js), and on
   it the stage of the show's era (STAGES): to 1970, a ballroom's stage, an arch of stone with its curtains of wine drawn back, a
   backline of amplifier stacks at its wings, a PA of horns at its sides and a panelled apron; with no show, a roof on two posts over a back wall, with a
   PA stack at each side; from 1971, the early seventies' stage, its PA stacked in columns at the deck's sides and a drape behind the
   band; in 1974, the Wall of Sound; from 1975 to 1989, an arena's stage, with a lighting truss, flown PA and a backline; or, from
   1990, a stadium's stage, a roof on a scaffold with the PA flown on its wings; a light panel that plays the sky's liquid light; a
   light; the rig's beams under the roof's front edge (rig.js); and the band (band.js): the line-up that played the show (lineup.js),
   five to seven players, lit, dressed in their era's colours and faceless, never likenesses, in its roles (two guitars and a bass,
   one or two drummers, and the organ, the keys, the piano and a singer as its era had them), with their instruments and the stage's
   furniture. */

/* The column the third-person camera keeps out of, STAGE_COLUMN, is ground.js's: it follows the PA stacks', the ballroom's PA's, the
   hall's deck's and PA's, the Wall's, the arena's truss's and the stadium's wings' outer corners and the tops of the roof, the Wall,
   the arena's truss and the stadium's roof built here. The walk's reach round the stage is each era's own (reachRound). */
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
   or before it. "ballroom" is the late sixties' stage, a rock stage of the ballrooms, the free shows in the parks and the first
   festivals: the roof's stage made a proscenium, its posts and its header one arch of the posts' stone under a cornice, its
   curtains of wine drawn back to its sides under a pelmet, a backline of amplifier stacks and combos at its wings, a PA of bass
   horns under a horn on the ground at its sides, and a panelled apron on the platform's front; "roof" is the
   roof on its two posts, the back wall and the PA stacks, which every era stood on before this table and which a show with no date
   stands on; "hall" is the early seventies' stage, a rock stage of the big halls, the theatres and the summer fields before the
   Wall: its deck wider than the platform, with an edge and a skirt, the PA stacked in columns of cabinets at its sides, the rig's
   bridge on the posts and a drape behind the band; "wall" is the Wall of Sound; "arena" is the arena years' stage, an arena rock
   show's: the roof's, its front a lighting truss, its PA flown at its sides, with side-fills and a backline on its floor; "stadium"
   is the stadium years' stage, a stadium rock show's of the early nineties: a broader roof on a scaffold, its front the arena's
   lighting truss, its PA flown on the scaffold's wings, with subwoofers under it, and the arena's side-fills and backline. A show
   with no date stands on the roof's stage, as it does on the six (band.js SIX).

   The ballroom's row runs from the line-up table's first day to the last day of 1970: the years the stage pass's research reads as
   one era of the stage, from the first show to 1970, a low deck with no roof and a backline of amplifiers. The ballroom keeps the
   roof's slab all the same, whose underside the stage light warms over the band and which hides the panel's top from the hill, as
   the roof does (STILL.ballroom). Its edges are the catalog's (data/shows.json) and fall before its first show and between two of
   its shows, so they move none: its first show is 1965-11-01 (various, San Francisco), and its last 1970-12-31 (Winterland), after
   which the catalog's next is 1971-01-21 (Freeborn Hall, in Davis), the hall's first; 311 shows, two of 1970 of unknown day among
   them, a radio advertisement of December and a studio date.

   The hall's row runs from the year's turn to the day before the Wall's first show: the years the stage pass's research reads as
   one era of the stage, 1971 to the Wall. Its edges are the catalog's (data/shows.json) and fall between two of its shows, so they
   move none: the ballroom's last show is 1970-12-31 (Winterland) and the hall's first 1971-01-21 (Freeborn Hall, in Davis); its
   last on a stage is 1974-02-24 (Winterland), then 1974-03-01 (Mars Hotel outtakes, a studio date), and the Wall's first
   1974-03-23; 249 shows.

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
  ["1965-06-01", "1970-12-31", "ballroom"],
  ["1971-01-01", "1974-03-22", "hall"],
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

const defaultCeiling = () => 35;

/* Builds the stage. With `shadows` the sun casts the desktop's one shadow map, framed on the stage alone. `panelMat` is the light panel's
   material (sky.js) and `colors` the sky's uniforms, whose two colours the rig's beams take. Returns the group, the light panel, the stage
   light (the downgrade turns it off), the rig (rig.js), the band (band.js), `move`, which plays it, `fit`, which fits its thin parts
   to the canvas, and `lightBand`, which sets the band's own steady light for the hour (band.js `light`). The stage and the band are those of the show on `showDate` (YYYY-MM-DD, STAGES and lineup.js); without one, the roof's
   stage and the six of 1979 to 1990. The indoor profile uses the same line-up and takes the arena's
   ground function for the deck and walking clearance and the ceiling height at each suspension point. */
/** @param {{ indoor?: boolean, ground?: (x: number, z: number) => number, ceiling?: (x: number, z: number) => number }} [options] */
export function buildStage(scene, sun, shadows, panelMat, colors, showDate = /** @type {string | null} */ (null), options = {}) {
  const { indoor = false, ground = height, ceiling = defaultCeiling } = options;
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
  const era = showDate ? stageOn(showDate).stage : "roof";
  if (indoor) {
    gardenStage(still, group, { dark, ground, ceiling, late: era === "stadium" });
  } else {
    still.add(mesh(new THREE.CylinderGeometry(FLOOR_R, 9.5, 2.7, FLOOR_SIDES), wood, 0, -0.15, 0));
    STILL[era](still, group, { dark, stone });
  }
  group.add(still);
  const reach = indoor ? reachRound(still.children, group, ground, []) : reachRound(still.children.slice(1), group);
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
  if (indoor) {
    // Shorten the cones in lamp space, leaving their origin, normalized fade and animated aim intact.
    const scale = new THREE.Vector3().setScalar(0.46), lamp = new THREE.Matrix4();
    for (let i = 0; i < BEAMS; i++) {
      rig.mesh.getMatrixAt(i, lamp);
      rig.mesh.setMatrixAt(i, lamp.scale(scale));
    }
  }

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

  return { group, panel, light, rig, band, reach, move: band.move, fit: band.fit, lightBand: band.light };
}

/* The walk's reach round the stage (modes.js walkLimits): the outline, seen from above, that the visitor's bear's centre keeps out
   of, so that no part of the bear comes into the stage, from any side and facing any way, standing, walking or turning. It is the
   convex outline round the platform's reach (ground.js PLATFORM_REACH) and round each of the era's still parts `parts`, as stage.js
   builds them in the stage's `group`, by the bear's reach at the heights the part stands (avatar.js reachOver): a part that stands
   under the bear's chest, as the hall's deck and its skirt do, is kept out of by its paws' reach; one that stands as high as its
   head, as a PA stack, a post or a curtain does, by its nose's; one that hangs over its brow, as the arena's flown PA does, by its
   head's or its crown's; and one over its head, as a roof is, by none. Each part is taken as its outline seen from above, and the
   bear's feet as standing as high or as low as the ground does anywhere they could stand while a part is within its reach (ground.js
   height). Convex, so a walk slides along it and never into a corner of it; where the parts stand back from the platform's edge, as
   at the front, it is the platform's own. In the world's frame, counter-clockwise, as collide.js's outlines are. A part is each
   mesh among `parts`, a group's too: what is not a mesh has no shape of its own. An empty platform outline includes the deck's
   actual shape in `parts` instead. */
export function reachRound(parts, group, ground = height, platform = PLATFORM_REACH) {
  const p = new THREE.Vector3(), each = [], meshes = [];
  let far = 0;
  group.updateMatrixWorld(true);
  for (const part of parts) part.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const part of meshes) {
    const at = part.geometry.getAttribute("position"), feet = [];
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).applyMatrix4(part.matrixWorld);
      feet.push([p.x, p.z]);
      low = Math.min(low, p.y); high = Math.max(high, p.y);
      far = Math.max(far, Math.hypot(p.x - STAGE[0], p.z - STAGE[1]));
    }
    each.push({ feet, low: low - SHELF_Y, high: high - SHELF_Y });
  }
  /* How far over and under the shelf the ground stands where the bear could stand within reach of a part: from the platform's reach
     out to the furthest part's reach, read every degree round and every quarter metre out. */
  const out = far + reachOver(-Infinity, Infinity);
  let rise = -Infinity, dip = -Infinity;
  for (let k = 0; k < 360; k++) for (let r = platform.length ? STAGE_REACH : 0; r <= out + 0.25; r += 0.25) {
    const a = (k * Math.PI) / 180, h = ground(STAGE[0] + r * Math.sin(a), STAGE[1] + r * Math.cos(a)) - SHELF_Y;
    rise = Math.max(rise, h); dip = Math.max(dip, -h);
  }
  /* The parts by how far the bear reaches at their heights, each reach's parts as one outline; each corner of it carried that far out
     every way, on a ring of 32 corners whose edges touch the circle of the reach. */
  const byReach = new Map();
  for (const { feet, low, high } of each) {
    const reach = reachOver(low - rise, high + dip);
    if (reach === 0) continue;
    if (!byReach.has(reach)) byReach.set(reach, []);
    byReach.get(reach).push(...feet);
  }
  const corners = [...platform], k = 1 / Math.cos(Math.PI / 32);
  for (const [reach, feet] of byReach) for (const [x, z] of hull(feet)) {
    for (let j = 0; j < 32; j++) corners.push([x + reach * k * Math.sin((j * Math.PI) / 16), z + reach * k * Math.cos((j * Math.PI) / 16)]);
  }
  return hull(corners);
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
    flownPA(still, mats, side);
    sideFill(still, mats, side);
  }
  backline(still, dark);
};

/* The flown PA, on two chains from the truss's bottom chords. */
function flownPA(still, mats, side, rows = FLY_ROWS) {
  const { dark } = mats, fly = new THREE.Group(), top = ROOF_UNDER - FLY_HANG;
  fly.position.set(side * FLY_AT[0], top, FLY_AT[1]);
  fly.rotation.set(FLY_DOWN, -side * FLY_IN, 0, "YXZ");
  fly.add(mesh(new THREE.BoxGeometry(FLY_COLS * CAB[0] + 0.1, 0.08, CAB[2]), dark, 0, -0.04, 0));
  for (let c = 0; c < FLY_COLS; c++) for (let r = 0; r < rows; r++) {
    cabinet(fly, mats, (c + 0.5 - FLY_COLS / 2) * CAB[0], -0.08 - (r + 0.5) * CAB[1]);
  }
  fly.updateMatrix();
  for (const u of [-0.5, 0.5]) {
    const hook = new THREE.Vector3(u * CAB[0], 0, 0).applyMatrix4(fly.matrix), drop = ROOF_UNDER - hook.y;
    still.add(mesh(new THREE.BoxGeometry(0.04, drop, 0.04), dark, hook.x, hook.y + drop / 2, hook.z));
  }
  bake(still, fly);
}

/* The Garden's end stage is a straight-sided rolling deck with a black upstage drape. The lighting
   bridge and cabinet clusters hang from the house roof, leaving the space over the band open. */
function gardenStage(still, group, { dark, ground, ceiling, late }) {
  const deckWidth = 19, deckBack = -7, deckFront = 8.5;
  const probe = new THREE.Vector3();
  let base = SHELF_Y;
  for (const x of [-deckWidth / 2, 0, deckWidth / 2]) for (const z of [deckBack, 0, deckFront]) {
    group.localToWorld(probe.set(x, 0, z));
    base = Math.min(base, ground(probe.x, probe.z));
  }
  const bottom = base - SHELF_Y - 0.04, middle = (deckFront + deckBack) / 2, depth = deckFront - deckBack;
  const deckTop = new THREE.MeshLambertMaterial({ color: 0x464045, flatShading: true });
  const cloth = new THREE.MeshLambertMaterial({ color: 0x17131a, flatShading: true });
  const grey = new THREE.MeshLambertMaterial({ color: TRUSS, flatShading: true });
  still.add(
    mesh(new THREE.BoxGeometry(deckWidth, 0.1, depth), deckTop, 0, FLOOR - 0.05, middle),
    mesh(new THREE.BoxGeometry(deckWidth - 0.04, FLOOR - 0.1 - bottom, depth - 0.04), dark, 0, (FLOOR - 0.1 + bottom) / 2, middle),
    folds(cloth, (u) => [deckWidth * (u - 0.5), -4.55], [0, 1], FLOOR, ROOF_TOP, deckWidth, 0.12, 36),
  );

  const front = [4.5 - TRUSS_D, 4.5];
  truss(still, grey, -TRUSS_X, TRUSS_X, front, [ROOF_UNDER, ROOF_TOP], ["front", "back", "top"]);
  for (let i = 0; i < BEAMS; i++) {
    const lamp = lampOf(i);
    still.add(mesh(new THREE.BoxGeometry(CLAMP[0], ROOF_UNDER - lamp.y + CHORD, CLAMP[1]), grey, lamp.x, (ROOF_UNDER + lamp.y + CHORD) / 2, lamp.z));
  }
  const mats = { dark, seam: new THREE.Color(SEAM), speaker: new THREE.MeshLambertMaterial({ color: SPEAKER, flatShading: true }) };
  for (const side of [-1, 1]) {
    const x = side * 9.32, z = 4;
    group.localToWorld(probe.set(x, 0, z));
    const roof = ceiling(probe.x, probe.z) - SHELF_Y + 0.05;
    still.add(mesh(new THREE.BoxGeometry(0.065, roof - ROOF_TOP, 0.065), grey, x, (roof + ROOF_TOP) / 2, z));
    flownPA(still, mats, side, late ? FLY_ROWS + 1 : FLY_ROWS);
    sideFill(still, mats, side);
  }
  backline(still, dark);
}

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

/* ---------- the early seventies ---------- */

/* The hall's stage, in the stage's own frame: a rock stage of the early seventies, of the big halls, the theatres and the summer
   fields before the Wall of Sound, read from the hill by its PA, stacked in columns at the deck's two sides: the Wall's ancestors.
   The column the walk and the camera keep out of (ground.js STAGE_COLUMN) holds it, 10.95 m round and its top the roof's.

   - The deck (deck): the platform, and at each side a wing of deck as high as its floor, out to DECK_X, from the platform's corner
     at its front (DECK_FRONT) back to DECK_BACK, its back corner cut at DECK_CORNER, so that it keeps inside the column. Its edge is
     a band EDGE m deep of the platform's wood, and under it, down into the ground (SKIRT_FOOT), the stage's dark, a skirt that hangs
     in folds (folds) along the front: along each of the platform's sides between the wings, on a board FASCIA_P m proud of the side,
     the folds on the side itself, which leans out under it; and along each wing's front, FASCIA m behind its edge, from the platform's
     corner, which leans out in front of it. A wing is three pieces, each a solid whose side against the platform leans as the
     platform's does, so that it meets the platform and does not pass into it.
   - The PA, at each side on the wing (pa): two columns of two bass cabinets each (BIN), side by side from PA_X m out, their faces
     PA_Z m forward, each face one woofer, a disc BIN_R m round; on the inner column three cabinets of the mids (MID), each face four
     speakers, and on them a horn's cabinet (HORN_BOX), its face a horn's mouth (MOUTH); and on the outer column a vocal column (VOX),
     VOX_ROWS cabinets high, each face two speakers one over the other, turned VOX_TURN rad in toward the crowd's middle, and up past
     the bridge's end to 20 cm under its top. Every cabinet's face is framed as the Wall's are (framed), but in the truss's grey, and
     each speaker is a disc PROUD m proud, the speakers' shade at its middle shading out to the grey at its rim (rimmed), so that the
     cabinets can be counted and their speakers seen at night too. The faces turn away from the stage light, which hangs behind them,
     so at night what lights them is the night's own light; the grey takes it as the posts' stone does.
   - Over the front of the platform, on the posts, the bridge the lamps hang from (bridge), the Wall's (BRIDGE), its face a valance:
     folds of the dark between two pipes of the truss's grey, PIPE m square, the lower along the roof's front edge and the upper along
     its top, so that from every camera it shows the panel as the roof's front does; and under it, straight over each of the rig's
     lamps (rig.js lampOf), the arena's clamp.
   - Behind the band, a drape on a frame of pipe (drape): the panel's backing, the back wall's up to BACK_TOP and no higher; on it
     beside the panel, and over it from BACK_TOP to DRAPE_TOP, a cloth of the dark in folds; and the frame it hangs from, a pipe along
     its head and one upright at each end, on the wings.
   - Over the band, behind the bridge, the ceiling (ceiling): the roof's stage's slab from the bridge's back to CEILING_BACK, 1 cm in
     front of the drape's folds, so that the stage light warms its underside over the band as it warms the roof's.
   - On the floor, the arena's backline at the wings (AMPS).

   No part of it passes through another but where they are joined: a post's foot in the platform and its head in the bridge, a
   clamp's in the bridge, and the drape's head pipe's ends in its uprights; the deck's edge and its skirt leave a gap round each post
   (stage.test.ts). Every part is in the stage's own shades: the dark, the platform's wood, the posts' stone, the truss's grey, the
   grilles', and the PA's speakers. */
const EDGE = 0.12, SKIRT_FOOT = -0.25, FOLD = 0.3, FOLD_D = 0.07, FASCIA = FOLD_D + 0.01, FASCIA_P = 0.1;
const DECK_X = 10.25, DECK_FRONT = FLOOR_R * Math.cos((3 * Math.PI) / 8), DECK_BACK = -4.5, DECK_CORNER = [9.8, DECK_BACK];
const PA_X = 8.45, PA_Z = 3.3, BIN = [0.9, 0.9, 0.8], BIN_R = 0.3, BIN_SIDES = 16;
const MID = [0.9, 0.62, 0.7], MID_ROWS = 3, MID_R = 0.115, HORN_BOX = [0.9, 0.42, 0.7], MOUTH = [0.76, 0.2];
const VOX = [0.56, 0.75, 0.5], VOX_ROWS = 7, VOX_R = 0.12, VOX_Z = 3.2, VOX_TURN = 0.3, DISC_SIDES = 10;
const PIPE = 0.06, BACK_TOP = 6.25, DRAPE_TOP = ROOF_TOP - 2 * PIPE, DRAPE_Z = -4.1;
const CEILING_BACK = DRAPE_Z + FOLD_D + 0.01;
/* The platform's foot, under its floor (buildStage): FOOT_R m out at FOOT m. */
const FOOT_R = 9.5, FOOT = -1.5;

/* The hall's stage (EDGE and the rest): the posts, the deck's wings, edge and skirt, the PA, the bridge, the drape on its frame, and
   the backline. */
STILL.hall = function hall(still, group, { dark, stone }) {
  const grey = new THREE.MeshLambertMaterial({ color: TRUSS, flatShading: true });
  const wood = new THREE.MeshLambertMaterial({ color: 0x6b4e2e, flatShading: true });
  const mats = { dark, rim: grey.color, speaker: new THREE.MeshLambertMaterial({ color: SPEAKER, flatShading: true }) };
  posts(still, stone);
  deck(still, wood, dark);
  for (const side of [-1, 1]) pa(still, mats, side);
  bridge(still, grey, dark);
  ceiling(still, dark);
  drape(still, grey, dark);
  backline(still, dark);
};

/* How far the platform's side stands out at `y` over the shelf, against its edge at the floor: its sixteen corners there are the
   floor's (corner) scaled by this, from 1 at the floor to FOOT_R / FLOOR_R at its foot. */
const lean = (y) => (FLOOR_R + ((FOOT_R - FLOOR_R) * (FLOOR - y)) / (FLOOR - FOOT)) / FLOOR_R;
/* The platform's corner k at the floor, counted from straight ahead (+z) round toward +x, as three's cylinder makes them. */
const corner = (k) => [FLOOR_R * Math.sin((k * Math.PI) / 8), FLOOR_R * Math.cos((k * Math.PI) / 8)];
/* The line through two points [x, z], as { n, c }: the points p with n · p = c, n a unit square to it. */
function lineOf([x0, z0], [x1, z1]) {
  const k = Math.hypot(z1 - z0, x0 - x1), n = [(z1 - z0) / k, (x0 - x1) / k];
  return { n, c: n[0] * x0 + n[1] * z0 };
}
/* Where two lines meet. */
function meet(a, b) {
  const det = a.n[0] * b.n[1] - a.n[1] * b.n[0];
  return [(a.c * b.n[1] - b.c * a.n[1]) / det, (a.n[0] * b.c - b.n[0] * a.c) / det];
}
/* A solid between its outline at `yTop` and at `yBottom` (lists of [x, z], corner for corner, each in order round it), its sides the
   quads between them, its faces looking out. */
function solid(mat, top, bottom, yTop, yBottom) {
  const n = top.length, at = [...top.map(([x, z]) => [x, yTop, z]), ...bottom.map(([x, z]) => [x, yBottom, z])].flat(), index = [];
  // Seen from over it, the outline's order: its top faces up when its signed area this way is less than nothing.
  const up = top.reduce((sum, [x, z], i) => sum + x * top[(i + 1) % n][1] - top[(i + 1) % n][0] * z, 0) < 0;
  const tri = (a, b, c) => index.push(...(up ? [a, b, c] : [a, c, b]));
  for (let i = 1; i + 1 < n; i++) { tri(0, i, i + 1); tri(n, n + i + 1, n + i); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(i, n + i, n + j); tri(i, n + j, j); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  geo.setIndex(index);
  return new THREE.Mesh(geo, mat);
}
/* A cloth hung in folds, from `y0` up to `y1`: along a run `length` m long whose back is at place(u, y) ([x, z]) a share u of the way
   along it at a height y, each fold FOLD m or so along it, its two sides from the back at its ends to a ridge `depth` m out at its
   middle, out the way `out` ([x, z], level) says; or `count` folds along it, where it is given. Its faces look out. */
function folds(mat, place, out, y0, y1, length, depth, count = Math.max(1, Math.round(length / FOLD))) {
  const at = [], index = [];
  for (let i = 0; i <= 2 * count; i++) for (const y of [y0, y1]) {
    const [x, z] = place(i / (2 * count), y), proud = i % 2 ? depth : 0;
    at.push(x + out[0] * proud, y, z + out[1] * proud);
  }
  // The way the run goes, and so whether a quad wound along it looks out.
  const [a, b] = [place(0, y0), place(1, y0)], looks = (b[1] - a[1]) * -out[0] + (b[0] - a[0]) * out[1] > 0;
  for (let i = 0; i < 2 * count; i++) {
    const p = 2 * i, q = p + 2;
    index.push(...(looks ? [p, q, q + 1, p, q + 1, p + 1] : [p, q + 1, q, p, p + 1, q + 1]));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  geo.setIndex(index);
  return new THREE.Mesh(geo, mat);
}

/* The deck's wings, its edge and its skirt (EDGE and the rest). */
function deck(still, wood, dark) {
  const low = FLOOR - EDGE, v = corner;
  // The line from the stage's middle out through the platform's corner 5, where it meets the cut corner's line; and the platform's side
  // from its corner 5 to 6, where it meets the wing's back.
  const cut = meet(lineOf([0, 0], v(5)), lineOf([DECK_X, -DECK_FRONT], DECK_CORNER)), back = meet(lineOf(v(5), v(6)), lineOf([0, DECK_BACK], [1, DECK_BACK]));
  /* A wing's pieces, each its corners at the floor's height in order round it, each with what the edge from it to the next is: the
     platform's side, which leans out under the floor, the front, where the skirt hangs in folds FASCIA behind the edge, or neither. */
  const PIECES = [
    [[v(3), "front"], [[DECK_X, DECK_FRONT], ""], [[DECK_X, 0], ""], [v(4), "platform"]],
    [[v(4), ""], [[DECK_X, 0], ""], [[DECK_X, -DECK_FRONT], ""], [cut, ""], [v(5), "platform"]],
    [[v(5), ""], [cut, ""], [DECK_CORNER, ""], [back, "platform"]],
  ];
  for (const side of [-1, 1]) {
    for (const piece of PIECES) {
      const at = piece.map(([[x, z]]) => [side * x, z]), n = at.length, mid = at.reduce(([x, z], p) => [x + p[0] / n, z + p[1] / n], [0, 0]);
      // Its edges' lines, each turned to face out of it; at a height y, the platform's leaning out, and the front's moved in by `inset`.
      const outline = (y, inset) => {
        const lines = at.map((p, i) => {
          let l = lineOf(p, at[(i + 1) % n]);
          if (l.n[0] * mid[0] + l.n[1] * mid[1] > l.c) l = { n: [-l.n[0], -l.n[1]], c: -l.c };
          const kind = piece[i][1];
          return { n: l.n, c: kind === "platform" ? l.c * lean(y) : kind === "front" ? l.c - inset : l.c };
        });
        return lines.map((l, i) => meet(lines[(i + n - 1) % n], l));
      };
      still.add(solid(wood, outline(FLOOR, 0), outline(low, 0), FLOOR, low), solid(dark, outline(low, FASCIA), outline(SKIRT_FOOT, FASCIA), low, SKIRT_FOOT));
    }
    /* The skirt's folds at the wing's front: on the platform's side from its corner 3, which leans out in front of the wing's skirt,
       to where at each height it meets the skirt's front (meets, a share of the side); and from there along the wing's front, FASCIA
       behind its edge, to its end. */
    const a = v(3), b = v(4), front = DECK_FRONT - FASCIA, out = [Math.sin((3.5 * Math.PI) / 8), Math.cos((3.5 * Math.PI) / 8)];
    const meets = (y) => 1 - front / (a[1] * lean(y)), w = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const side34 = (u, y) => [side * (a[0] + (b[0] - a[0]) * u * meets(y)) * lean(y), (a[1] + (b[1] - a[1]) * u * meets(y)) * lean(y)];
    still.add(folds(dark, side34, [side * out[0], out[1]], SKIRT_FOOT, low, meets(SKIRT_FOOT) * w, FOLD_D));
    const along = (u, y) => { const x = Math.abs(side34(1, y)[0]); return [side * (x + (DECK_X - x) * u), front]; };
    still.add(folds(dark, along, [0, 1], SKIRT_FOOT, low, DECK_X - Math.abs(side34(1, SKIRT_FOOT)[0]), FOLD_D));
  }
  // The platform's front between the wings, its sides from its corner -3 to 3: on each, the edge, a board from the side to FASCIA_P
  // out, its ends at the corners on the lines out from the stage's middle, so that two boards meet there; and under it on the side,
  // which leans out, the skirt's folds; both but where a post stands in the side, which they leave a gap round.
  for (let k = -3; k < 3; k++) {
    const a = v(k), b = v(k + 1), w = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / w, (b[1] - a[1]) / w];
    const n = [-t[1], t[0]].map((c) => c * Math.sign(-t[1] * (a[0] + b[0]) + t[0] * (a[1] + b[1])));
    const on = (u, y) => [(a[0] + (b[0] - a[0]) * u) * lean(y), (a[1] + (b[1] - a[1]) * u) * lean(y)];
    // The shares of the side, at its top and its foot, that each post's corners stand over, with 3 cm either way.
    const gaps = [-8, 8].map((x) => {
      const us = [low, SKIRT_FOOT].flatMap((y) => [-0.3, 0.3].flatMap((dx) => [-0.3, 0.3].map((dz) => {
        const o = on(0, y);
        return ((x + dx - o[0]) * t[0] + (4 + dz - o[1]) * t[1]) / (w * lean(y));
      })));
      return [Math.min(...us) - 0.03 / w, Math.max(...us) + 0.03 / w];
    }).filter(([u0, u1]) => u1 > 0 && u0 < 1);
    let runs = [[0, 1]];
    for (const [g0, g1] of gaps) runs = runs.flatMap(([r0, r1]) => (g1 <= r0 || g0 >= r1 ? [[r0, r1]] : [[r0, g0], [g1, r1]].filter(([p, q]) => q - p > 1e-6)));
    const inner = (y) => { const l = lineOf(a, b), s = Math.sign(l.n[0] * n[0] + l.n[1] * n[1]); return { n: [s * l.n[0], s * l.n[1]], c: s * l.c * lean(y) }; };
    const outer = { n, c: n[0] * a[0] + n[1] * a[1] + FASCIA_P };
    for (const [u0, u1] of runs) {
      const end = (u) => (u <= 0 ? lineOf([0, 0], a) : u >= 1 ? lineOf([0, 0], b) : lineOf(on(u, FLOOR), [on(u, FLOOR)[0] + n[0], on(u, FLOOR)[1] + n[1]]));
      const board = (y) => { const l = [end(u0), inner(y), end(u1), outer]; return l.map((m, i) => meet(l[(i + 3) % 4], m)); };
      still.add(solid(wood, board(FLOOR), board(low), FLOOR, low));
      still.add(folds(dark, (u, y) => on(u0 + (u1 - u0) * u, y), n, SKIRT_FOOT, low, (u1 - u0) * w, FOLD_D));
    }
  }
}

/* The PA at `side` (BIN and the rest). */
function pa(still, mats, side) {
  const x = (k) => side * (PA_X + (k + 0.5) * BIN[0]), y = FLOOR + 2 * BIN[1];
  for (const k of [0, 1]) column(still, mats, [x(k), PA_Z], 0, FLOOR, BIN, 2, [[0, 0, BIN_R, BIN_SIDES]]);
  column(still, mats, [x(0), PA_Z], 0, y, MID, MID_ROWS, [-1, 1].flatMap((i) => [-1, 1].map((j) => [i / 4, j / 4, MID_R, DISC_SIDES])));
  column(still, mats, [x(0), PA_Z], 0, y + MID_ROWS * MID[1], HORN_BOX, 1, [], MOUTH);
  column(still, mats, [x(1), VOX_Z], -side * VOX_TURN, y, VOX, VOX_ROWS, [-1, 1].map((j) => [0, j / 4, VOX_R, DISC_SIDES]));
}

/* A column of `rows` cabinets of one kind, each [w, h, d], from `y` up, its front's middle at [x, z] and facing `turn` rad round from
   the crowd: one box of the dark, FACE m short of its front; on it each cabinet's face (framed), as the Wall's, shading from `rim` at
   its edges to the dark BEVEL m in; and on each face its speakers, PROUD m proud of it: each of `speakers` [u, v, r, sides] a disc of
   radius r (rimmed), u of the face's width across and v of its height up from its middle, and a horn's mouth `mouth` ([w, h]) at its
   middle, in the speakers' shade. */
function column(still, { dark, rim, speaker }, [x, z], turn, y, [w, h, d], rows, speakers, mouth = null) {
  const sin = Math.sin(turn), cos = Math.cos(turn);
  const put = (m, across, up, out) => {
    m.position.set(x + across * cos + out * sin, up, z - across * sin + out * cos);
    m.rotation.y = turn;
    return m;
  };
  still.add(put(new THREE.Mesh(new THREE.BoxGeometry(w, rows * h, d - FACE), dark), 0, y + (rows * h) / 2, -(d + FACE) / 2));
  const faced = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  for (let k = 0; k < rows; k++) {
    const up = y + h * (k + 0.5);
    still.add(put(new THREE.Mesh(framed(w, h, BEVEL, rim, dark.color), faced), 0, up, 0));
    for (const [u, v, r, sides] of speakers) still.add(put(new THREE.Mesh(rimmed(r, sides, speaker.color, rim), faced), u * w, up + v * h, PROUD));
    if (mouth) still.add(put(new THREE.Mesh(new THREE.PlaneGeometry(...mouth), speaker), 0, up, PROUD));
  }
}

/* A speaker, a disc of radius `r` and `sides` sides facing +z: the speakers' shade at its middle, shading out to `rim` at its edge, as a
   cone's surround shows round its dark middle (mergeStill keeps a part's own colours). As many triangles as a plain disc. */
function rimmed(r, sides, middle, rim) {
  const geo = new THREE.CircleGeometry(r, sides), n = geo.getAttribute("position").count;
  geo.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => (i ? rim : middle).toArray()).flat(), 3));
  return geo;
}

/* The bridge (BRIDGE and the rest): the Wall's, the roof's front 2.5 m, its face PIPE m behind the roof's front edge; the valance on
   it, its folds between the pipes, whose fronts are the roof's front; and a clamp over each lamp, its head in the bridge. */
function bridge(still, grey, dark) {
  const front = 4.5, face = front - PIPE, back = front - BRIDGE;
  still.add(mesh(new THREE.BoxGeometry(18, ROOF_TOP - ROOF_UNDER, face - back), dark, 0, (ROOF_UNDER + ROOF_TOP) / 2, (face + back) / 2));
  for (const y of [ROOF_UNDER + PIPE / 2, ROOF_TOP - PIPE / 2]) still.add(mesh(new THREE.BoxGeometry(18, PIPE, PIPE), grey, 0, y, front - PIPE / 2));
  still.add(folds(dark, (u) => [-9 + 18 * u, face], [0, 1], ROOF_UNDER + PIPE, ROOF_TOP - PIPE, 18, PIPE));
  const under = ROOF_UNDER - CLAMP[2] + CHORD / 2;
  for (let i = 0; i < BEAMS; i++) still.add(mesh(new THREE.BoxGeometry(CLAMP[0], CHORD, CLAMP[1]), grey, lampOf(i).x, under, lampOf(i).z));
}

/* The ceiling (CEILING_BACK): the roof's stage's slab, behind the bridge, from the bridge's back to 1 cm in front of the drape's folds,
   so that over the band the stage light warms its underside as it warms the roof's. */
function ceiling(still, dark) {
  const front = 4.5 - BRIDGE;
  still.add(mesh(new THREE.BoxGeometry(18, ROOF_TOP - ROOF_UNDER, front - CEILING_BACK), dark, 0, (ROOF_UNDER + ROOF_TOP) / 2, (front + CEILING_BACK) / 2));
}

/* The drape (BACK_TOP and the rest): the panel's backing, the back wall to BACK_TOP; the folds on it beside the panel, 2 cm clear of
   its ends, and over it to DRAPE_TOP; and its frame, the pipe along its head, whose ends stand in the uprights 3 cm past its ends. */
function drape(still, grey, dark) {
  still.add(mesh(new THREE.BoxGeometry(18, BACK_TOP - FLOOR, 0.4), dark, 0, (BACK_TOP + FLOOR) / 2, DRAPE_Z - 0.2));
  const run = (x0, x1) => (u) => [x0 + (x1 - x0) * u, DRAPE_Z], end = PANEL.w / 2 + 0.02;
  still.add(folds(dark, run(-9, 9), [0, 1], BACK_TOP, DRAPE_TOP, 18, FOLD_D));
  for (const side of [-1, 1]) still.add(folds(dark, run(side * end, side * 9), [0, 1], FLOOR, BACK_TOP, 9 - end, FOLD_D));
  const z = DRAPE_Z + PIPE / 2, x = 9 + 0.03 + PIPE / 2;
  still.add(mesh(new THREE.BoxGeometry(2 * x + PIPE, PIPE, PIPE), grey, 0, DRAPE_TOP + PIPE / 2, z));
  for (const side of [-1, 1]) still.add(mesh(new THREE.BoxGeometry(PIPE, DRAPE_TOP + PIPE - FLOOR, PIPE), grey, side * x, (DRAPE_TOP + PIPE + FLOOR) / 2, z));
}

/* ---------- the late sixties ---------- */

/* The ballroom's stage, in the stage's own frame: a rock stage of the late sixties, of the ballrooms, the free shows in the parks and
   the first festivals, read from the front by its proscenium, its curtains and its backline, and from the hill by the arch and the
   PA at its sides. The column the walk and the camera keep out of (ground.js STAGE_COLUMN) holds it, 10.95 m round and its top the
   roof's.

   - The proscenium (arch): the roof's stage's posts, its slab over the band, WIDE m to each side, and its back wall, so that from
     every camera it shows the panel as the roof's stage does and the stage light warms the slab's underside over the band as it warms
     the roof's. The posts and the header are one arch of the posts' stone: on each post's front a pilaster, its face framed in the
     truss's grey (PILASTER), under a capital (CAPITAL); over each post and out to the slab's end the header's face; across the top
     the cornice (CORNICE), a block standing out over the header, over a reveal of the dark REVEAL m high along the header's head, so
     that where the cornice's shadow falls the shadow map's edge falls on the dark; and between the posts, on the header's face
     there, which is the dark and the roof's front, under the reveal, the pelmet,
     a cloth of the curtains' wine in folds (PELMET), its hem PELMET.lift m over the slab's underside, so that its folds, which stand
     out in front of the roof's front edge, hide no more of the panel from the hill than that edge does, and its back PELMET.off m
     clear of the header's face. Under the slab's front, straight over each of the rig's lamps (rig.js lampOf),
     the arena's clamp. Nothing of the arch hangs under the slab between the posts: from the hill the panel's top shows under it as it
     does under the roof's front, and from among the crowd (ground.js AMONG_POSE) a sliver of the panel's end shows past a post's
     outer edge.
   - The curtains (curtain), drawn back: at each side, beside the post and outboard of it, from the slab down into the ground, a cloth
     of wine in CURTAIN.folds folds, wide at its head and its foot and gathered at its tie-back, a band of the posts' stone, so that
     it hangs in the shape of a curtain tied back to the arch's side. CURTAIN.rows are its run's inner and outer edges across the
     stage, from its head down; CURTAIN.z is its back. Each fold's sides stand CURTAIN.slope out for each metre across, so a fold is
     as deep as its run is wide there, and no side is turned edge on to the band's camera. The folds' sides turned toward the stage's
     middle face the stage light and catch it.
   - The backline (BACKLINE): on the floor at each wing, beside the players and never behind them, for behind them stands the light
     panel: a stack, cabinets of the tolex (the dark), each face a grille of the grilles' shade or the truss's grey in a frame of the
     tolex with a piping of the posts' stone between them (AMP_FACE), hard edged (bands), under a head, its face a panel of the stone
     in a frame of the tolex, with a handle on top; a combo, one cabinet with its panel over its grille and a handle; and, at the back of the crowd's left wing, beside the organ of the seven of 1968 to 1970, the organ's rotary
     speaker (rotary), a cabinet of the platform's wood with a louvre over its horn and one over its drum, each a slot of the tolex
     behind slats of the wood. Each faces the crowd turned in toward the band by its `turn`, so that its face takes the stage light.
     Where a camera sees the panel's end past the wing, an amplifier stays under that line: the right wing's are low.
   - The PA (horns): at each side, on the ground before the curtain, two bass horns (PA.bin) one on the other, each a cabinet of the
     platform's wood, its face framed in the truss's grey with the horn's mouth on it, the grey shading in to the speakers' shade as
     a horn's walls narrow to its throat; and on them a horn (PA.horn), a flare from its mouth back to its throat, its walls the grey
     at the mouth shading in to the speakers' shade at the throat inside and the wood outside, its vanes fanning out across it, its
     mouth's rim the grey, and its driver behind it on a block; turned PA.turn rad in toward the crowd's middle. The ground there
     rises outward, so the PA's foot is at the lowest of the ground under its corners.
   - The apron (apron): on the platform's front between the posts, panels of the platform's wood framed in a paler wood (TRIM),
     APRON.proud m proud of its sides, from just under the floor's edge down into the ground, two to a side, and on the side a post
     stands in one, clear of the post; and over them the nosing, a lip of the paler wood along the floor's edge, its top to the stage
     light.

   No part of it passes through another but where they are joined: a post's foot in the platform and its head in the slab, as on the
   roof's stage, the back wall's head in the slab, a clamp's head in the slab, and a curtain in its tie-back (stage.test.ts). Every part
   is in the stage's own shades, the dark, the platform's wood, the posts' stone, the truss's grey, the grilles', and the PA's
   speakers, and two of the ballroom's own, the curtains' wine and the apron's paler wood: each a colour, lit as the rest by the
   stage's lights and no brighter than the posts' stone. */
const WIDE = 9.8, ARCH_FACE = 0.01, POST_IN = 7.7;
const CORNICE = [{ y: [8.28, 8.45], proud: 0.1, past: 0.05 }], REVEAL = 0.03;
const PELMET = { folds: 44, depth: 0.04, lift: 0.04, off: 0.002 };
const CAPITAL = { h: 0.3, proud: 0.12, in: 0.02 }, PILASTER = { rim: 0.07 };
const WINE = 0x7a2432, TOLEX = 0x1a1816, STONE = 0x8e8a82, TRIM = 0x8e6c44;
/* The curtain's rows, from its head down: [y, inner, outer], its run's edges across the stage. */
const CURTAIN = {
  z: 3.95, folds: 6, slope: 0.9, tie: { at: 3, h: 0.09, d: 0.22 },
  rows: [[ROOF_UNDER, 8.38, 9.72], [6.6, 8.38, 9.6], [5.2, 8.39, 9.38], [4.1, 8.4, 9.12], [3.2, 8.42, 8.92], [2.5, 8.43, 9.12], [1.4, 8.44, 9.4],
    [-0.15, 8.52, 9.62]],
};
/* The backline, from the crowd's left, each { kind, at: [x, z], turn, w, h, d, ...}: `at` is its face's middle at its foot, `turn` how
   far it is turned in from facing the crowd, rad, `cabs` a stack's cabinets and `head` its head's height. */
const BACKLINE = [
  { kind: "rotary", at: [-8.0, -2.3], turn: 1.2, w: 0.62, h: 1.0, d: 0.44 },
  { kind: "stack", at: [-8.15, -1.3], turn: 0.95, w: 0.72, h: 0.72, d: 0.36, cabs: 2, head: 0.26, grille: GRILLE },
  { kind: "stack", at: [-8.25, 0.0], turn: 1.0, w: 0.72, h: 0.72, d: 0.36, cabs: 2, head: 0.26, grille: GRILLE },
  { kind: "combo", at: [-8.2, 1.15], turn: 1.0, w: 0.66, h: 0.5, d: 0.26, grille: TRUSS },
  { kind: "combo", at: [8.05, -2.05], turn: 0.8, w: 0.66, h: 0.5, d: 0.26, grille: TRUSS },
  { kind: "stack", at: [8.22, -0.85], turn: 1.05, w: 0.64, h: 0.68, d: 0.34, cabs: 1, head: 0.24, grille: GRILLE },
  { kind: "stack", at: [8.2, 0.45], turn: 1.0, w: 0.66, h: 0.56, d: 0.3, cabs: 1, head: 0.22, grille: TRUSS },
];
const PA = { at: [9.05, 4.9], turn: 0.15, bin: [1.0, 0.9, 0.7], mouth: [0.82, 0.62, 0.13], horn: { mouth: [0.96, 0.44], throat: [0.14, 0.1], long: 0.5, rim: 0.03, vanes: 3 }, driver: [0.22, 0.2, 0.24] };
const AMP_FACE = { tolex: 0.07, piping: 0.018, panel: 0.15 };
const APRON = { foot: -0.25, rim: 0.09, gap: 0.03, inset: 0.02, proud: 0.01, under: 0.005, nosing: { w: 0.06, h: 0.03, over: 0.02 } };

/* The ballroom's stage (WIDE and the rest): the arch; the curtains; the backline; the PA; and the apron. */
STILL.ballroom = function ballroom(still, group, { dark, stone }) {
  const lambert = (hex) => new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
  const mats = { dark, stone, grey: lambert(TRUSS), wood: lambert(0x6b4e2e), speaker: lambert(SPEAKER), wine: lambert(WINE) };
  posts(still, stone);
  arch(still, mats);
  for (const side of [-1, 1]) curtain(still, mats, side);
  for (const amp of BACKLINE) amp60(still, mats, amp);
  for (const side of [-1, 1]) horns(still, group, mats, side);
  apron(still);
};

/* The arch (WIDE and the rest): the slab, the back wall and the clamps; the header's face over the posts and out to the slab's ends,
   and between the posts its face in the dark, the roof's front, and the pelmet on it; the reveal and the cornice over them; and on each post its capital and its pilaster's face. */
function arch(still, { dark, stone, grey, wine }) {
  const front = 4.5, top = CORNICE[0].y[0];
  still.add(mesh(new THREE.BoxGeometry(2 * WIDE, ROOF_TOP - ROOF_UNDER, 9 - ARCH_FACE), dark, 0, (ROOF_UNDER + ROOF_TOP) / 2, -ARCH_FACE / 2));
  still.add(mesh(new THREE.BoxGeometry(18, 7, 0.4), dark, 0, 4.7, -4.3));
  const clamp = ROOF_UNDER - CLAMP[2] + CHORD / 2;
  for (let i = 0; i < BEAMS; i++) still.add(mesh(new THREE.BoxGeometry(CLAMP[0], CHORD, CLAMP[1]), grey, lampOf(i).x, clamp, lampOf(i).z));
  const under = top - REVEAL;
  for (const side of [-1, 1]) {
    still.add(mesh(new THREE.BoxGeometry(WIDE - POST_IN, under - ROOF_UNDER, ARCH_FACE), stone, (side * (WIDE + POST_IN)) / 2, (ROOF_UNDER + under) / 2, front - ARCH_FACE / 2));
    still.add(mesh(new THREE.BoxGeometry(WIDE - POST_IN, REVEAL, ARCH_FACE), dark, (side * (WIDE + POST_IN)) / 2, (under + top) / 2, front - ARCH_FACE / 2));
  }
  still.add(mesh(new THREE.BoxGeometry(2 * POST_IN, top - ROOF_UNDER, ARCH_FACE), dark, 0, (ROOF_UNDER + top) / 2, front - ARCH_FACE / 2));
  still.add(folds(wine, (u) => [-POST_IN + 2 * POST_IN * u, front + PELMET.off], [0, 1], ROOF_UNDER + PELMET.lift, under, 2 * POST_IN, PELMET.depth, PELMET.folds));
  for (const { y: [y0, y1], proud, past } of CORNICE) {
    const d = ARCH_FACE + proud;
    still.add(mesh(new THREE.BoxGeometry(2 * (WIDE + past), y1 - y0, d), stone, 0, (y0 + y1) / 2, front - ARCH_FACE + d / 2));
  }
  const rim = new THREE.Color(TRUSS), from = FLOOR + 0.01, to = ROOF_UNDER - CAPITAL.h;
  for (const side of [-1, 1]) {
    const w = 0.6 - CAPITAL.in, x = side * (8 + CAPITAL.in / 2);
    still.add(mesh(new THREE.BoxGeometry(w, CAPITAL.h, CAPITAL.proud), stone, x, ROOF_UNDER - CAPITAL.h / 2, 4.3 + CAPITAL.proud / 2));
    still.add(face(framed(w, to - from, PILASTER.rim, rim, stone.color), x, (from + to) / 2, 4.3 + FACE));
  }
}

/* The curtain at `side` (CURTAIN): its folds row by row from its head to its foot, its faces looking out, and its tie-back round it. */
function curtain(still, { wine, stone }, side) {
  const { z, folds: count, slope, rows, tie } = CURTAIN, n = 2 * count + 1, at = [], index = [];
  for (const [y, a, b] of rows) for (let i = 0; i < n; i++) at.push(side * (a + ((b - a) * i) / (n - 1)), y, z + (i % 2 ? (slope * (b - a)) / (n - 1) : 0));
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < n; i++) {
    const p = r * n + i, q = p + 1, s = p + n, t = q + n;
    index.push(...(side > 0 ? [p, s, q, q, s, t] : [p, q, s, q, t, s]));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  geo.setIndex(index);
  still.add(new THREE.Mesh(geo, wine));
  // The tie-back: a band round the curtain where it is gathered, across its run there and its folds.
  const [, a, b] = rows.find(([y]) => y <= tie.at + 0.21), w = b - a + 0.06;
  still.add(mesh(new THREE.BoxGeometry(w, tie.h, tie.d), stone, side * (a + b) / 2, tie.at + 0.2, z + 0.05));
}

/* A face, `w` by `h`, as a mesh in `group` at (x, y, z), facing +z: framed (framed), from `edge` at its rim to `middle` `b` m in. */
const framedAt = (group, w, h, b, edge, middle, x, y, z) => group.add(face(framed(w, h, b, new THREE.Color(edge), new THREE.Color(middle)), x, y, z));

/* A face, `w` by `h`, facing +z, in bands of hard edges: each of `rings` ([b, colour]) a frame b m wide inside the one before it, and
   inside them the middle in `middle`, or nothing where `middle` is null. Eight triangles a ring and two for the middle. */
function bands(w, h, rings, middle) {
  const at = [], color = [], index = [];
  const put = (corners, hex) => {
    const o = at.length / 3, c = new THREE.Color(hex).toArray();
    for (const [u, v] of corners) at.push(u, v, 0), color.push(...c);
    return o;
  };
  let X = w / 2, Y = h / 2;
  for (const [b, hex] of rings) {
    const x = X - b, y = Y - b, o = put([[-X, -Y], [X, -Y], [X, Y], [-X, Y], [-x, -y], [x, -y], [x, y], [-x, y]], hex);
    index.push(...[0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7].map((i) => o + i));
    [X, Y] = [x, y];
  }
  if (middle !== null) {
    const o = put([[-X, -Y], [X, -Y], [X, Y], [-X, Y]], middle);
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  return geo;
}

/* An amplifier of the backline (BACKLINE), on the floor, facing the crowd and turned `turn` rad in to its middle. */
function amp60(still, { dark, wood }, { kind, at: [x, z], turn, w, h, d, cabs = 1, head = 0, grille = GRILLE }) {
  const amp = new THREE.Group(), side = Math.sign(x);
  amp.position.set(x, FLOOR, z);
  amp.rotation.y = -side * turn;
  const handle = (y, depth) => amp.add(mesh(new THREE.BoxGeometry(0.26, 0.04, 0.05), dark, 0, y + 0.02, -depth / 2));
  if (kind === "rotary") {
    // The cabinet, its lid a little over it; on its face a louvre over the horn and one over the drum, each a slot of the dark framed
    // in the wood, behind three slats of the wood.
    amp.add(mesh(new THREE.BoxGeometry(w, h, d), wood, 0, h / 2, -d / 2), mesh(new THREE.BoxGeometry(w + 0.04, 0.04, d + 0.04), wood, 0, h + 0.02, -d / 2));
    for (const [y0, y1] of [[0.62, 0.86], [0.16, 0.46]]) {
      framedAt(amp, w - 0.1, y1 - y0, 0.025, 0x6b4e2e, TOLEX, 0, y0 + (y1 - y0) / 2, FACE);
      for (let k = 0; k < 3; k++) amp.add(mesh(new THREE.BoxGeometry(w - 0.1, 0.03, 0.015), wood, 0, y0 + ((k + 0.5) * (y1 - y0)) / 3, FACE + 0.0075 + 0.001));
    }
  } else {
    // A stack's cabinets, each a box of the tolex, its face a grille in a frame of the tolex (AMP_FACE.tolex) with a piping of the
    // posts' stone round it (AMP_FACE.piping), under its head, whose face is a panel of the stone in a frame of the tolex; or a combo's
    // one cabinet, its face a grille under a panel; and a handle on the top.
    const panel = kind === "combo" ? AMP_FACE.panel : 0, { tolex, piping } = AMP_FACE;
    for (let k = 0; k < cabs; k++) {
      const y = k * h;
      amp.add(mesh(new THREE.BoxGeometry(w, h, d - FACE), dark, 0, y + h / 2, -(d + FACE) / 2));
      amp.add(face(bands(w, h - panel, [[tolex, TOLEX], [piping, STONE]], grille), 0, y + (h - panel) / 2, 0));
      if (panel) amp.add(face(bands(w, panel, [[tolex / 2, TOLEX]], STONE), 0, y + h - panel / 2, 0));
    }
    if (head) {
      const y = cabs * h, back = 0.06;
      amp.add(mesh(new THREE.BoxGeometry(w, head, d - back - FACE), dark, 0, y + head / 2, -(d + back + FACE) / 2));
      amp.add(face(bands(w, head, [[tolex, TOLEX]], STONE), 0, y + head / 2, -back));
      handle(y + head, d + back);
    } else handle(cabs * h, d);
  }
  bake(still, amp);
}

/* The PA at `side` (PA): on the ground, the two bass horns, one on the other, each a box FACE m short of its face, its face framed in
   the grey and on it, PROUD m proud, the horn's mouth; and on them the horn, its four walls from the mouth to the throat, each the
   grey on both its sides, and its driver behind the throat on its block; turned PA.turn rad in to the crowd's middle about the bass
   horns' faces' middle. */
function horns(still, group, { wood, grey, speaker }, side) {
  const { at: [x, z], turn, bin: [w, h, d], mouth: [mw, mh, mb], horn, driver: [dw, dh, dd] } = PA;
  const pa = new THREE.Group();
  pa.position.set(side * x, 0, z);
  pa.rotation.y = -side * turn;
  pa.updateMatrix();
  const foot = Math.min(...[-w / 2, w / 2].flatMap((u) => [-FACE, -d].map((v) => {
    const p = new THREE.Vector3(u, 0, v).applyMatrix4(pa.matrix);
    return groundAt(group, p.x, p.z);
  })));
  for (let k = 0; k < 2; k++) {
    const y = foot + (k + 0.5) * h;
    pa.add(mesh(new THREE.BoxGeometry(w, h, d - FACE), wood, 0, y, -(d + FACE) / 2));
    pa.add(face(framed(w, h, BEVEL, grey.color, wood.color), 0, y, 0));
    pa.add(face(framed(mw, mh, mb, grey.color, speaker.color), 0, y, PROUD));
  }
  const y0 = foot + 2 * h + horn.rim, [MW, MH] = horn.mouth, [tw, th] = horn.throat, yc = y0 + MH / 2;
  const mouth = [[-MW / 2, y0], [MW / 2, y0], [MW / 2, y0 + MH], [-MW / 2, y0 + MH]].map(([u, v]) => [u, v, 0]);
  const throat = [[-tw / 2, yc - th / 2], [tw / 2, yc - th / 2], [tw / 2, yc + th / 2], [-tw / 2, yc + th / 2]].map(([u, v]) => [u, v, -horn.long]);
  // A quad from the mouth's edge a-b back to the throat's c-d: inside, the grey at the mouth shading in to the speakers' shade at the
  // throat; outside, where `outside` is given, the wood.
  const wall = (a, b, c, d, outside) => {
    const geo = new THREE.BufferGeometry(), g = grey.color.toArray(), k = speaker.color.toArray(), o = outside && outside.color.toArray();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, d, a, b, c, d].flat(), 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute([g, g, k, k, ...(o ? [o, o, o, o] : [g, g, k, k])].flat(), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
    pa.add(face(geo, 0, 0, 0));
  };
  for (let k = 0; k < 4; k++) wall(mouth[k], mouth[(k + 1) % 4], throat[(k + 1) % 4], throat[k], wood);
  // The horn's vanes, upright, fanning out from its throat to its mouth; and the mouth's rim, the grey, round its edge.
  for (let v = 1; v <= horn.vanes; v++) {
    const u = v / (horn.vanes + 1) - 0.5;
    wall([u * MW, y0, 0], [u * MW, y0 + MH, 0], [u * tw, yc + th / 2, -horn.long], [u * tw, yc - th / 2, -horn.long], null);
  }
  pa.add(face(bands(MW + 2 * horn.rim, MH + 2 * horn.rim, [[horn.rim, TRUSS]], null), 0, yc, 0));
  pa.add(mesh(new THREE.BoxGeometry(dw, dh, dd), speaker, 0, yc, -horn.long - dd / 2));
  const bin = foot + 2 * h;
  pa.add(mesh(new THREE.BoxGeometry(dw, yc - dh / 2 - bin, dd), grey, 0, (bin + yc - dh / 2) / 2, -horn.long - dd / 2));
  bake(still, pa);
}

/* The apron (APRON): on each of the platform's sides between the posts, panels a side's length or half of it long, from the floor's
   edge down to APRON.foot, each APRON.proud m out from the side, which leans out under the floor, and its frame APRON.rim m wide in
   the paler wood shading in to the platform's wood; their ends APRON.inset m short of the platform's corners, and on a side a post
   stands in, APRON.gap m clear of the post. */
function apron(still) {
  const trim = new THREE.Color(TRIM), board = new THREE.Color(0x6b4e2e), mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const { foot, rim, gap, inset, proud, under } = APRON, head = FLOOR - under, high = head - foot;
  for (let k = -3; k < 3; k++) {
    const a = corner(k), b = corner(k + 1), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // The side at a share u of the way along it and a height y, and the way it faces, out and a little up, as it leans.
    const on = (u, y) => [(a[0] + (b[0] - a[0]) * u) * lean(y), y, (a[1] + (b[1] - a[1]) * u) * lean(y)];
    const mid = (k + 0.5) * Math.PI / 8, slope = (FOOT_R - FLOOR_R) / (FLOOR - FOOT);
    const out = new THREE.Vector3(Math.sin(mid), slope * Math.cos(Math.PI / 16), Math.cos(mid)).normalize();
    // Where a post stands in the side: its inner face's share of the side at the foot, where the side stands furthest out.
    const post = k === 2 ? (POST_IN - gap - a[0] * lean(foot)) / ((b[0] - a[0]) * lean(foot)) : k === -3 ? (-POST_IN + gap - a[0] * lean(foot)) / ((b[0] - a[0]) * lean(foot)) : null;
    const runs = post === null ? [[0, 0.5], [0.5, 1]] : k === 2 ? [[0, post]] : [[post, 1]];
    for (const [u0, u1] of runs) {
      const du = inset / len, s0 = u0 === 0 ? du : u0 === post ? u0 : u0 + du / 2, s1 = u1 === 1 ? 1 - du : u1 === post ? u1 : u1 - du / 2;
      const iu = rim / len, iv = rim / high, put = (u, v) => { const p = on(u, head - v * high); return [p[0] + out.x * proud, p[1] + out.y * proud, p[2] + out.z * proud]; };
      const at = [put(s0, 1), put(s1, 1), put(s1, 0), put(s0, 0), put(s0 + iu, 1 - iv), put(s1 - iu, 1 - iv), put(s1 - iu, iv), put(s0 + iu, iv)];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(at.flat(), 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(at.flatMap((_, i) => (i < 4 ? trim : board).toArray()), 3));
      geo.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7]);
      still.add(new THREE.Mesh(geo, mat));
    }
  }
  nosing(still);
}

/* The apron's nosing (APRON.nosing): a lip of the paler wood on the floor along its edge between the posts, `w` m wide on the floor and
   `over` m out over the apron, whose head is APRON.under m under the floor, and `h` m high, its top facing up to the stage light; from
   APRON.gap m short of one post's inner face round the front to as short of the other's. */
function nosing(still) {
  const { w: inside, h, over } = APRON.nosing, w = inside + over, end = POST_IN - APRON.gap, cos = Math.cos(Math.PI / 16);
  // The edge's points, each with the way in from it: the ends, on the sides the posts stand in, and the corners between.
  const sideAt = (k, x) => { const a = corner(k), b = corner(k + 1), u = (x - a[0]) / (b[0] - a[0]); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  const inward = (k) => { const m = (k + 0.5) * Math.PI / 8; return [-Math.sin(m), -Math.cos(m)]; };
  const edge = [[sideAt(-3, -end), inward(-3)]];
  for (let k = -2; k <= 2; k++) { const c = corner(k), r = Math.hypot(...c); edge.push([c, [-c[0] / r / cos, -c[1] / r / cos]]); }
  edge.push([sideAt(2, end), inward(2)]);
  for (const e of edge) e[0] = [e[0][0] - e[1][0] * over, e[0][1] - e[1][1] * over];
  const at = [], index = [], top = FLOOR + h, quad = (a, b, c, d) => { const o = at.length / 3; at.push(...a, ...b, ...c, ...d); index.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let i = 0; i + 1 < edge.length; i++) {
    const [[ax, az], [anx, anz]] = edge[i], [[bx, bz], [bnx, bnz]] = edge[i + 1];
    quad([ax, top, az], [bx, top, bz], [bx + bnx * w, top, bz + bnz * w], [ax + anx * w, top, az + anz * w]);
    quad([ax, FLOOR, az], [bx, FLOOR, bz], [bx, top, bz], [ax, top, az]);
  }
  for (const [i, s] of [[0, 1], [edge.length - 1, -1]]) {
    const [[x, z], [nx, nz]] = edge[i], p = [[x, FLOOR, z], [x + nx * w, FLOOR, z + nz * w], [x + nx * w, top, z + nz * w], [x, top, z]];
    if (s > 0) quad(p[3], p[2], p[1], p[0]);
    else quad(...p);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  geo.setIndex(index);
  still.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: TRIM, flatShading: true })));
}

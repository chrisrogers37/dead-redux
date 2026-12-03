import { readFileSync } from "fs";
import { expect, vi } from "vitest";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import {
  buildCrowd, CYCLE, DROP, FOLD, FOOT, FORMS, formOfMark, formsOf, LEG, MOVES, PART, partingOptions, people, PROPS, dressOn, HAIRS, SKIN,
  PATTERN, PATTERNS, seedOf, RIM, RIM_LEAST, RIM_TINT, RIM_TO, LIT, HOUSE, LAMP_HALF, LAMP_TO, COVER, APART, stageTurn, apartOf, dressPick, drawnOf,
  DRAWN_VIEWS, ENDS, CLOSE, wholeOf, sourceOf, SOURCES, pieces, lightOf, topLight, TINT, SEAT, wardrobe, SHOULDER_X, SHOULDER_Y, SITS, SPLAY, TALL,
  TINTS, tone, wearing, 
} from "../../../public/world/crowd.js";
import { SLOW, swing } from "../../../public/world/band.js";
import { buildStage, FLOOR } from "../../../public/world/stage.js";
import { DAYBREAK, DEEP, FIRST_LIGHT, lookAt, newLook } from "../../../public/world/night.js";
import { FACING, height, SHELF_Y, STAGE, TEST_POSES } from "../../../public/world/ground.js";
import { makeBuilders } from "../../../public/world/landmarks.js";
import { landColour, POOL, POOL_END, POOL_HALF, POOL_UP, surfaceOf, WEAR, WORN } from "../../../public/world/island.js";
import { buildPath, buildWalkLine, layout, placeLandmarks } from "../../../public/world/path.js";
import { PERSON, seats as seatsOf } from "../../../public/world/seats.js";

// buildCrowd builds the crowd here from the world's own modules and three, on the world's path and the bears' line 7 m to its left as
// main.js lays them, with two landmarks of the test's own in the front rows, at every seat on the hill. seats.js runs as it is, and
// pass-through mocks keep what buildCrowd hands seats() and parting().

export type Around = { path: number[][]; line: number[][]; landmarks: number[][] };
export type Seat = { x: number; z: number; r: number; sit: boolean; face: number; blanket: number; group: number };
const held = vi.hoisted(() => ({ around: [] as Around[], options: [] as Record<string, unknown>[], placed: [] as Seat[][], idle: false }));
export const kept = held;

vi.mock("../../../public/world/seats.js", async (original) => {
  const seats = await original<{
    seats: (around: Around, seed?: number, count?: number) => Seat[];
    parting: (placed: Seat[], options: Record<string, unknown>) => unknown;
  }>();
  return {
    ...seats,
    seats: (around: Around, seed?: number, count?: number) => {
      held.around.push(around);
      return seats.seats(around, seed, count);
    },
    parting: (placed: Seat[], options: Record<string, unknown>) => {
      held.options.push(options);
      held.placed.push(placed);
      // While `idle` is set, a parting that says each step that something changed, and changes nothing.
      const made = seats.parting(placed, options) as object;
      return held.idle ? Object.assign(Object.create(made), { step: () => true }) : made;
    },
  };
});

// Out from the stage's centre along its axis, and across it.
export const ux = Math.sin(FACING), uz = Math.cos(FACING), nx = uz, nz = -ux;

// Landmarks: 6 m cubes standing on the hill, each [metres out from the stage's centre, metres to the side of its axis].
export const SIDE = 6;
export const cubes = (where: number[][]) => where.map(([out, across]) => {
  const x = STAGE[0] + out * ux + across * nx, z = STAGE[1] + out * uz + across * nz;
  const cube = new THREE.Mesh(new THREE.BoxGeometry(SIDE, SIDE, SIDE));
  cube.position.set(x, height(x, z) + SIDE / 2, z);
  return cube;
});
// The first crowd's: 24 m out, 7 m to either side of the axis.
export const landmarkAt = [-7, 7].map((b) => [STAGE[0] + 24 * ux + b * nx, STAGE[1] + 24 * uz + b * nz]);
export const landmarks = cubes([[24, -7], [24, 7]]);

export const path = buildPath(), line = buildWalkLine(path, 7);
export const scene = new THREE.Scene();
export const crowd = buildCrowd(scene, { count: Infinity, path, line, landmarks });
// A phone's crowd on the same hill: its tier's 150 figures, built plain. And a desktop's on other hills, with no landmark near the
// crowd and with three of them elsewhere among it, since the landmarks, which differ by show, decide which seats are taken.
export const phone = buildCrowd(new THREE.Scene(), { count: 150, path, line, landmarks, plain: true });
export const hills = [crowd, buildCrowd(new THREE.Scene(), { count: Infinity, path, line, landmarks: [] }),
  buildCrowd(new THREE.Scene(), { count: Infinity, path, line, landmarks: cubes([[18, 10], [33, -16], [46, 5]]) })];
// Each crowd's seats, as buildCrowd handed them to parting(), and its people.
export const placedOf = new Map([crowd, phone, hills[1], hills[2]].map((c, k) => [c, kept.placed[k]])), dateOf = new WeakMap<typeof crowd, string>();
// Three shows' own hills, each named by its date (a place in a list moves as shows are added): the landmarks its songs raise, placed as
// main.js places them, and the crowd among them as a desktop draws it and as a phone does. The fixed day's second set opens at track
// 7; the maps do not say where another show's does, so it is taken to open partway, as trees.test.ts takes it.
export const MAPS = new URL("../../../public/maps/", import.meta.url), FIXED = "1986-07-04";
// The landmarks are raised from `from`'s map: the show's own, or, for a day whose show has none, the one the site takes (the
// nearest show's of its era).
export function crowdOf(date: string, small = false, count = small ? 150 : 350, seed = 0, from = date,
  tier?: { grid: number; phone: boolean; set2Start: number | null }): typeof crowd {
  const map = JSON.parse(readFileSync(new URL(`${from}.json`, MAPS), "utf8")) as { tracks: { title: string; playingDuration: number }[] };
  const tracks = map.tracks.map((t) => ({ title: t.title, duration: t.playingDuration }));
  const surface = surfaceOf(tier?.grid ?? (small ? 52 : 80));
  const set2Start = tier ? tier.set2Start : from === FIXED ? 7 : Math.floor(tracks.length * 0.45);
  const raised = placeLandmarks(new THREE.Scene(), path, tracks, true, makeBuilders(tier?.phone ?? small), layout(tracks, set2Start, path), line, surface);
  const c = buildCrowd(new THREE.Scene(), { count, path, line, landmarks: raised, plain: small, date, seed, surface: tier ? surface : undefined });
  placedOf.set(c, kept.placed[kept.placed.length - 1]);
  dateOf.set(c, date);
  return c;
}
export const SHOWS = [FIXED, "1970-08-30", "1990-12-09"].map((date) => ({ date, desktop: crowdOf(date), phone: crowdOf(date, true) }));
// The people a crowd is built of: as people() deals them, in what the era wears on its head and besides (wardrobe), for the crowd's date
// where it has one.
// people() deals the same people for the same seats and day, so they are dealt once a crowd.
export const dealtFor = new WeakMap<typeof crowd, ReturnType<typeof wardrobe>>();
export const peopleOf = (c: typeof crowd) => {
  const known = dealtFor.get(c);
  if (known) return known;
  const date = dateOf.get(c) ?? null, who = wardrobe(people(placedOf.get(c)!, date), date);
  dealtFor.set(c, who);
  return who;
};
// Mixes of people the crowd's bounds are to hold for, whatever people() deals (buildCrowd's mix), each of the kind a review's mix
// had more of: every standing figure that holds nothing turning on the spot; every figure stout, or as broad as any may be;
// every standing one but a child holding a flag or a balloon; every standing one free-armed, so friends; every seated one in a
// poncho, a shawl or a shirt in turn, with nothing, a pack, a bedroll or both on its back; every seated one with its hair, its
// head and its hands as lie back, so as many lie back as may; and every seated one but a child broad and holding a flag or a
// balloon.
export type Person = Record<string, unknown>;
export const MIXES: Record<string, (who: Person[], placed: { sit: boolean }[]) => Person[]> = {
  turning: (who, placed) => who.map((p, i) => (!placed[i].sit && p.prop === "none" ? { ...p, move: "spin" } : p)),
  stout: (who) => who.map((p, i) => ({ ...p, build: "stout", girth: 1.32 + 0.28 * ((i * 0.618) % 1) })),
  widest: (who) => who.map((p) => ({ ...p, build: "stout", girth: 1.6, wide: 1.04 })),
  widestTurning: (who, placed) => MIXES.turning(MIXES.widest(who, placed), placed),
  holding: (who, placed) => who.map((p, i) => (!placed[i].sit && p.stature !== "child" ? { ...p, prop: i % 2 ? "flag" : "balloon", move: i % 4 < 2 ? "sway" : "watch" } : p)),
  free: (who, placed) => who.map((p, i) => (!placed[i].sit ? { ...p, prop: "none", move: ["watch", "sway", "nod", "shift"][i % 4], stature: p.stature === "child" ? "mid" : p.stature } : p)),
  covered: (who, placed) => who.map((p, i) => (placed[i].sit ? { ...p, top: ["poncho", "shawl", "shirt"][i % 3], back: ["none", "pack", "roll", "both"][Math.floor(i / 3) % 4] } : p)),
  lying: (who, placed) => who.map((p, i) => (placed[i].sit ? { ...p, hair: ["crop", "tail", "braids", "bald"][i % 4], head: ["none", "wreath", "band", "bandana"][Math.floor(i / 4) % 4], prop: "none", back: "none" } : p)),
  seatedHolding: (who, placed) => who.map((p, i) => (placed[i].sit && p.stature !== "child" ? { ...p, prop: i % 2 ? "flag" : "balloon", build: "stout", girth: 1.32 + 0.28 * ((i * 0.618) % 1), wide: 1.04 } : p)),
};
// A day's crowd of the free-armed, so of friends: on any mix, some to look at. It is built when it is first looked at, after the
// tests that look at the fixed day's own gathering, since gathering() keeps only the last day's.
export let freeArmed: typeof crowd | undefined;
export const befriended = () => (freeArmed ??= buildCrowd(new THREE.Scene(), { count: Infinity, path, line, landmarks: [], seed: 600, mix: MIXES.free }));

// Each figure's seat and scale, as its matrix places and scales it. buildCrowd stands its figures at the scale that makes the
// standard figure PERSON tall.
export const matrix = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3();
export const seats: [number, number][] = [], scales: number[] = [];
for (let i = 0; i < crowd.count; i++) {
  matrix.fromArray(crowd.each.matrix, 16 * i);
  at.setFromMatrixPosition(matrix);
  seats.push([at.x, at.z]);
  scales.push(size.setFromMatrixScale(matrix).y);
}
export const scale = PERSON / TALL, BIG = scale * 1.08;
// The figure wearing() is asked for when a test makes one up: in jeans and a shirt, carrying nothing, bobbing.
export const BASE_FIGURE = { stature: "mid", build: "average", legs: "jeans", top: "shirt", hair: "crop", head: "none", back: "none", prop: "none", move: "bob", akimbo: false };
export const own: Record<string, number> = partingOptions(scale);
// Where the parting has stepped each figure from its seat, [dx, dy, dz, stillness] each.
export const offset: Float32Array = crowd.each.offset;

// Walks the visitor `frames` frames from `[x, z]` along `[wx, wz]`, a unit vector, at 12 m/s: 0.2 m a frame of 1/60 s, held as main.js
// holds the walker (the crowd's hold before the step, its part after it), their bear's head 0.8 m ahead of its feet (avatar.js). After
// each frame, `each(i)` for each figure. Through the first crowd, or through `among`.
export function walk([x, z]: number[], [wx, wz]: number[], frames: number, each: (i: number) => void, among: typeof crowd = crowd) {
  const walker = { x, z, heading: Math.atan2(-wx, -wz) };
  const visitor = () => {
    const fx = -Math.sin(walker.heading), fz = -Math.cos(walker.heading);
    return { feet: { x: walker.x, z: walker.z }, head: { x: walker.x + 0.8 * fx, z: walker.z + 0.8 * fz } };
  };
  among.part(0, visitor().feet, visitor().head, false);
  for (let f = 0; f < frames; f++) {
    walker.x -= Math.sin(walker.heading) * 0.2;
    walker.z -= Math.cos(walker.heading) * 0.2;
    among.hold(walker);
    const v = visitor();
    among.part(1 / 60, v.feet, v.head, false);
    for (let i = 0; i < among.count; i++) each(i);
  }
}

// ---------- the shader, run here ----------

// The crowd's vertex shader is written with plain numbers alone, so its own text runs here as JavaScript once `float` and `bool` read
// `let`: what the tests below measure is what the shader does, and no copy of it. `dance` is what it adds after begin_vertex, which
// moves a vertex, and `tones` what it adds after color_vertex, which colours one.
export type Vec = { x: number; y: number; z: number; w: number };
export type Xyz = { x: number; y: number; z: number };
export type Rgb = { r: number; g: number; b: number };
export const compiled = { uniforms: {} as Record<string, { value: number }>, vertexShader: THREE.ShaderLib.lambert.vertexShader as string, fragmentShader: THREE.ShaderLib.lambert.fragmentShader as string };
crowd.mesh.material.onBeforeCompile(compiled);
export const added = (after: string) => compiled.vertexShader.split(after)[1].split("#include <")[0];
export const dance = added("#include <begin_vertex>"), tones = added("#include <color_vertex>");
export const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
export const GLSL: Record<string, (...v: number[]) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs, sqrt: Math.sqrt, floor: Math.floor, min: Math.min, max: Math.max, clamp,
  mod: (a, b) => a - b * Math.floor(a / b),
  fract: (v) => v - Math.floor(v),
  mix: (a, b, t) => a + (b - a) * t,
  smoothstep: (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); },
  atan: (y, x) => (x === undefined ? Math.atan(y) : Math.atan2(y, x)),
};
export const READS = ["transformed", "vColor", "aMark", "aFig", "aPart", "aRise", "aBody", "aWear", "aCut", "aTone", "uBeat", "uDance", "uRise", "uSit", "aPlace", "aSize", "vDress", "vSecond",
  "objectNormal"];
// The GLSL functions are handed over once, as the made function's own names, and never with each of its millions of calls. What the
// tones hand the fragment shader of a top's pattern (vDress.w, vSecond) is written to objects of their own where a call passes none,
// and so is the normal the dance turns. Made with `turning: false`, the dance keeps that normal to itself, where no call can read
// it, so the engine need not work it out.
export const asJs = (glsl: string, { turning = true } = {}) =>
  new Function(...Object.keys(GLSL), `return function (${READS.filter((name) => turning || name !== "objectNormal").map((name) => (name === "objectNormal" ? `${name} = { x: 0, y: 1, z: 0 }` : name.startsWith("v") && name !== "vColor" ? `${name} = {}` : name)).join(", ")}) {${turning ? "" : "const objectNormal = { x: 0, y: 1, z: 0 };\n"}${glsl.replace(/\b(?:float|bool)\s+/g, "let ")}\n};`)(...Object.values(GLSL)) as (...reads: unknown[]) => void;
// The dance without the block that lights a skirt from its rings (SKIRT_RINGS in crowd.js): that block places four more points for
// each corner of a skirt or a coat's tail, and moves no corner. It is found by its opening comment, and must write no place.
export const unlit = (glsl: string) => {
  const opens = glsl.lastIndexOf("if (skirtRig) {", glsl.indexOf("/* A skirt is lit from its rings"));
  let end = -1;
  for (let k = glsl.indexOf("{", opens), depth = 0; opens >= 0 && k < glsl.length; k++) {
    depth += glsl[k] === "{" ? 1 : glsl[k] === "}" ? -1 : 0;
    if (depth === 0) { end = k + 1; break; }
  }
  const block = glsl.slice(opens, end);
  if (opens < 0 || end < 0 || /(?:\b[xyz]|transformed\.[xyz])\s*[-+*/]?=(?!=)/.test(block)) throw new Error("the dance's skirt light is not where the port looks for it");
  return glsl.slice(0, opens) + glsl.slice(end);
};
// The dance as the GPU runs it, and as a call runs it that asks only where a corner goes: put's, handed no normal (crowd-build checks
// that the two place every corner alike).
export const runDance = asJs(dance), runPlace = asJs(unlit(dance), { turning: false }), runTones = asJs(tones);
// The fragment shader is three's own with the crowd's lines added (crowd.js): its uniforms and varyings after common, a top's pattern
// after color_fragment, three's lights but for the point lights, the sky's light without the music's share after lights_fragment_end,
// and before opaque_fragment its own lights and the rim. The line that weighs the rim is plain numbers, and runs here too, given the
// three dot products the line before it takes.
export const STOCK = THREE.ShaderLib.lambert.fragmentShader as string;
export const declared = compiled.fragmentShader.split("#include <common>\n")[1].split("\n#include <")[0];
export const dressLines = compiled.fragmentShader.split("#include <color_fragment>")[1].split("\n\t#include <")[0];
export const ownLights = compiled.fragmentShader.split("#include <envmap_fragment>")[1].split("#include <opaque_fragment>")[0];
export const rimLines = ownLights.slice(ownLights.indexOf("vec3 toEye"));
// The bound on how far a face's normal leans from the face's own way, after normal_fragment_begin; and its line that weighs how far
// it pulls the normal to that way, run here given how far the two agree (a cosine).
export const faceBound = compiled.fragmentShader.split("#include <normal_fragment_begin>")[1].split("\n\t#include <")[0];
export const pullLine = faceBound.split("\n").find((line) => line.startsWith("float pulled")) ?? "";
export const runPull = new Function(...Object.keys(GLSL), `return function (agrees) {${pullLine.replace(/\bfloat\s+/g, "let ")}\nreturn pulled;\n};`)(...Object.values(GLSL)) as (agrees: number) => number;
// A normal `n` as the bound leaves it on a face whose own way is `own`, both of unit length.
export const bounded = (n: number[], own: number[]) => { const k = runPull(dot3(n, own)); return unit3(n.map((v, j) => v + k * own[j])); };
export const lampLines = ownLights.slice(0, ownLights.indexOf("vec3 toEye"));
export const rimWeight = rimLines.split("\n").find((line) => line.startsWith("float rimLit")) ?? "";
export const runRim = new Function(...Object.keys(GLSL), "pow", `return function (uRim, facing, stageward, behind) {${rimWeight.replace(/\bfloat\s+/g, "let ")}\nreturn rimLit;\n};`)(
  ...Object.values(GLSL), Math.pow) as (uRim: number, facing: number, stageward: number, behind: number) => number;
// So is the line that weighs the crowd's own lights, given how squarely the face turns to the stage and up, and how far the stage is
// in LAMP_HALFs.
export const lampWeight = lampLines.split("\n").find((line) => line.startsWith("float lampLit")) ?? "";
export const runLamp = new Function(...Object.keys(GLSL), `return function (uLit, uHouse, lampFacing, lampFar, houseUp) {${lampWeight.replace(/\bfloat\s+/g, "let ")}\nreturn [lampLit, houseLit];\n};`)(
  ...Object.values(GLSL)) as (uLit: number, uHouse: number, lampFacing: number, lampFar: number, houseUp: number) => [number, number];
// And the line that adds them to the light the face sends out, a channel at a time (0 red, 1 green, 2 blue): given the face's
// colour in that channel and the two weights, what it adds there.
export const lampSum = lampLines.split("\n").find((line) => line.startsWith("outgoingLight += diffuseColor.rgb")) ?? "";
export const lampAdds = [0, 1, 2].map((j) => new Function(`return function (colour, lampLit, houseLit) { return ${lampSum.replace(/^outgoingLight \+= /, "").replace(/;\s*$/, "")
  .replace("diffuseColor.rgb", "colour").replace(/vec3\(([^)]*)\)/g, (_: string, args: string) => args.split(",")[j].trim())}; };`)()) as ((colour: number, lampLit: number, houseLit: number) => number)[];
// The stage light, where stage.js hangs it, as bright and as far as it reaches: the crowd's own light from the stage comes from there.
export const hung = buildStage(new THREE.Scene(), null, false, new THREE.MeshBasicMaterial(), { uC0: { value: null }, uC1: { value: null } }, FIXED).light;
export const hungAt: number[] = hung.getWorldPosition(new THREE.Vector3()).toArray();
// And so is a top's pattern, but for its first line, which takes where on the figure the face lies and how far a pixel spans there
// along each way (the shader's one derivative), and its last, which mixes the top's two colours: given those, the pattern and the
// seed (vDress.w, vSecond.w), it runs to how much of the second colour the face shows, and how fine its bands are there.
export const dressRun = dressLines.split("\n").filter((line) => !line.trim().startsWith("vec3 ")).join("\n")
  .replace(/diffuseColor\.rgb = mix\(vColor\.rgb, vSecond\.rgb, (.*)\);/, "return [$1, fine];");
export const runDress = new Function(...Object.keys(GLSL), `return function (vDress, vSecond, at, pixel) {${dressRun.replace(/\bfloat\s+/g, "let ")}\n};`)(
  ...Object.values(GLSL)) as (vDress: { w: number }, vSecond: { w: number }, at: Xyz, pixel: Xyz) => [number, number] | undefined;
// The rim a face takes, its normal `n`, with the eye and the stage each a unit way `toEye` and `toStage` from it, as the shader weighs
// it in the view's space: the three dot products are the same in any frame.
export const dot3 = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const rimOf = (n: number[], toEye: number[], toStage: number[], uRim = RIM) => runRim(uRim, dot3(n, toEye), dot3(n, toStage), -dot3(toEye, toStage));

// A vertex of the figure, with its marks; a figure, with the numbers its corners carry and its scale across and up, in metres a
// unit, and the ground's rise across it (aPlace.w, flat where it is not given); and a pose: the phase in beats, how far the crowd dances, the build-up and the sit as main.js gives them, how still the
// parting holds the figure (aPart.w) and how far it lets its arms rise (aRise).
export type Vertex = { x: number; y: number; z: number; mark: Vec };
export type Figure = { i: number; across: number; up: number; fig: Vec; body: Vec; wear: Vec; cut: Vec; tone: Vec; top: Rgb; place?: Vec; size?: Vec; forms?: Record<number, number> };
export type Pose = { beat: number; dance: number; rise?: number; sit?: number; still?: number; rising?: number };
export const vec = (attribute: { getX(i: number): number; getY(i: number): number; getZ(i: number): number; getW(i: number): number }, i: number): Vec =>
  ({ x: attribute.getX(i), y: attribute.getY(i), z: attribute.getZ(i), w: attribute.getW(i) });
// The geometry's vertices, each once, however many triangles share it.
export function verticesOf(geo: { getAttribute(name: string): { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number; getW(i: number): number } }) {
  const position = geo.getAttribute("position"), mark = geo.getAttribute("aMark"), seen = new Map<string, Vertex>();
  for (let k = 0; k < position.count; k++) {
    const v = { x: position.getX(k), y: position.getY(k), z: position.getZ(k), mark: vec(mark, k) };
    seen.set([v.x, v.y, v.z, v.mark.x, v.mark.y, v.mark.w, formOfMark(v.mark.z)].join(), v);
  }
  return [...seen.values()];
}
// A figure's row of four in one of the crowd's own arrays (`each`), a figure to a row.
export const row = (array: Float32Array, i: number): Vec => ({ x: array[4 * i], y: array[4 * i + 1], z: array[4 * i + 2], w: array[4 * i + 3] });
export function figuresOf(c: typeof crowd): Figure[] {
  const e = c.each;
  return Array.from({ length: c.count }, (_, i) => {
    size.setFromMatrixScale(matrix.fromArray(e.matrix, 16 * i));
    return { i, across: size.x, up: size.y, fig: row(e.aFig, i), body: row(e.aBody, i), wear: row(e.aWear, i), cut: row(e.aCut, i), tone: row(e.aTone, i), place: row(e.aPlace, i), size: row(e.aSize, i),
      top: { r: e.dress[3 * i], g: e.dress[3 * i + 1], b: e.dress[3 * i + 2] }, forms: e.forms[i] };
  });
}
// A figure wears a vertex of its body, and of each part it wears in the form it wears it (FORMS).
export const carries = (f: Figure, bit: number, form = 0) => Math.floor(f.wear.x / bit) % 2 === 1 && (f.forms?.[bit] ?? 0) === form;
export const wears = (f: Figure, v: Vertex) => v.mark.y === 0 || carries(f, v.mark.y, formOfMark(v.mark.z));
// Where the shader puts a vertex of a figure in a pose, in the figure's own units. The pose's build-up and sit are the figure's own:
// the uniforms are set so that this figure has risen `rise` and sat `sit`, whatever its row and its turn. Given the vertex's normal,
// it turns that too, as the shader does (`turned`, not of unit length: three's normalises it); not given one, it runs the dance that
// turns none (runPlace), and leaves `turned` as it was.
export const moved = { x: 0, y: 0, z: 0 }, part: Vec = { x: 0, y: 0, z: 0, w: 0 }, flat: Vec = { x: 0, y: 0, z: 0, w: 0 }, turned = { x: 0, y: 1, z: 0 };
export function put(f: Figure, v: Vertex, pose: Pose, normal?: ArrayLike<number>) {
  moved.x = v.x; moved.y = v.y; moved.z = v.z;
  if (normal) { turned.x = normal[0]; turned.y = normal[1]; turned.z = normal[2]; }
  part.w = pose.still ?? 0;
  const rise = pose.rise ?? 0, sit = pose.sit ?? 0;
  (normal ? runDance : runPlace)(moved, null, v.mark, f.fig, part, pose.rising ?? 1, f.body, f.wear, f.cut, f.tone, pose.beat, pose.dance,
    rise > 0 ? 0.3 + 0.6 * f.fig.z + 0.1 * rise : 0, sit > 0 ? (sit + 0.5 * f.fig.y) / 1.5 : 0, f.place ?? flat, f.size ?? flat, undefined, undefined, turned);
  return moved;
}
// The beats a figure is looked at through a cycle: 16 across it, and those where each of its moves' waves stands at its ends.
export function beatsOf(f: Figure) {
  const beats = Array.from({ length: 16 }, (_, k) => (k * CYCLE) / 16 + 0.13);
  for (let k = 0; k < CYCLE; k++) beats.push(k - 0.12 * f.fig.y, k + 0.5 - 0.12 * f.fig.y);
  for (const k of [0.5, 1.5]) beats.push(k - f.fig.y);
  for (const k of [1, 3]) beats.push(k - 4 * f.fig.y);
  for (const k of [0, 2, 4, 6]) beats.push(k - 8 * f.fig.y);
  return beats.map((b) => ((b % CYCLE) + CYCLE) % CYCLE);
}
export const rich = verticesOf(crowd.figure), plain = verticesOf(phone.figure);
export const figures = figuresOf(crowd), phones = figuresOf(phone);
export const moveOf = (f: Figure) => MOVES[f.wear.y % 8];
// Relative luminance of a linear colour.
export const light = ({ r, g, b }: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// How far each figure of a crowd stands apart from what is seen past it, the land or the sky (the separation test below says how):
// for each of `views` and each of `hours`, the least by which any figure does, and where. The crowd's light (crowd.js STAGE_LIGHT,
// RIM_LIGHT, and three's Lambert but for the point lights), on each face of a figure standing at rest: its colour times the sky's
// light (the hemisphere's sky and ground colours by the hour, mixed by how far the face turns up) and the key light's, over pi; and
// its own lights as the night gives them, the stage's (LAMP_TO) by how squarely the face turns to it and how far it is, and the house
// lights by how far the face turns up; and the rim, as the shader's own line weighs it. A patterned top is taken at its colour on the
// whole (COVER). What is seen past the figure is the land where the line from the eye through the figure's middle meets it beyond,
// or the sky's horizon where it meets none: the land in its colour (island.js landColour) and as the crowd may have worn it (WEAR of
// the way to WORN), each lit as the island is, by the sky's light, the key light, the stage's glow (POOL) and the stage light, which
// the music swings from 0.4 of its own to twice it (audio.js mappings). The sky's light leaves out the tint the panel's liquid light
// lends it, which falls on figure and land alike, and the shadows. Each figure is seen as a small depth-tested raster draws it, each
// corner it wears worked out once, its faces turned to the eye. A figure stands apart by the more of its lightest tenth over what is
// past it at its brightest, worn or not and the stage light at its highest, and of that at its darkest over its darkest tenth.
export const SEEN_SHARE = 0.1, SEEN_N = 40;
// How near drawnOf draws each figure to the shader (its test): the share of figures' sides on which its verdict on the figure's fifths
// (ENDS) standing APART is not the shader's, how far its shares are off on the whole and on seated figures alone, and how far any one
// colour's share leans, more or less than the shader's, on the whole, standing and seated or seated alone.
export const DRAWN_AGREE = { differ: 0.005, mean: 0.025, seated: 0.0225, lean: 0.02 };
// The hours each figure is seen at: the show's start, its first half, the deep of the night, the first light and daybreak.
export const HOURS = [0, 0.25, 0.5, 0.75, DEEP, 1.25, 1.4, FIRST_LIGHT, 1.85, DAYBREAK], SEPARATE = 1.3, SEVENTIES = "1977-02-27";
// A show of each era of the crowd's clothes (DRESS): the eighties' fixed day, the sixties', the nineties' and the seventies'; and the
// seeds of the days' gatherings the test of other days stands each in.
export const ERA_SHOWS = ["1986-07-04", "1970-08-30", "1990-12-09", SEVENTIES], SEEDED = [2, 10, 12, 15, 21, 27, 31, 387, 879, 510, 895, 606, 392, 661, 104];
// The crowds a coat is fitted on: the three shows', and on a phone the seventies' too, which wear more coats (WARDROBE), so that
// some twenty are fitted on each tier.
export let seventiesPhone: typeof crowd | undefined;
export const coatedOn = (of: "desktop" | "phone") => [...SHOWS.map((show) => show[of]), ...(of === "phone" ? [(seventiesPhone ??= crowdOf(SEVENTIES, true))] : [])];
// What the tests keep of a day's gathering on a show, as a desktop builds it, so that each is built once: its figures' numbers, its
// seats and its people (the test of other days keeps those of SEEDED in each era's clothes as it builds them). None of a crowd's
// corners is kept. A test that reads SEEDED's in every era is given the time to build them itself, some 45 s, so that it passes
// run alone as well as after that test.
export type Day = { figures: Figure[]; size: Float32Array; body: Float32Array; placed: Seat[]; who: ReturnType<typeof wardrobe> };
export const days = new Map<string, Day>();
export function keepDay(seed: number, date: string, c: typeof crowd): Day {
  const day = { figures: figuresOf(c), size: c.each.aSize.slice(), body: c.each.aBody.slice(), placed: placedOf.get(c)! as Seat[], who: peopleOf(c) };
  days.set(`${seed} ${date}`, day);
  return day;
}
export function dayOf(seed: number, date: string): Day {
  const known = days.get(`${seed} ${date}`);
  if (known) return known;
  const c = crowdOf(date, false, 350, seed), day = keepDay(seed, date, c);
  placedOf.delete(c);
  return day;
}
// The gatherings of the first sixty days and of day 198 as people() deals them for no show, dealt once for the tests that look at them.
export const plainDays = new Map<number, { placed: Seat[]; who: Person[] }>();
export function plainDay(seed: number) {
  let day = plainDays.get(seed);
  if (!day) {
    const placed = seatsOf({ path: [], line: [], landmarks: [] }, seed) as Seat[];
    day = { placed, who: people(placed) as Person[] };
    plainDays.set(seed, day);
  }
  return day;
}
export const unit3 = (a: number[]) => { const l = Math.hypot(...a); return a.map((q) => q / l); };
export const cross3 = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sub = (a: number[], b: number[]) => a.map((q, j) => q - b[j]);
// Whether a point in a plane, [across, up], stands inside a loop of others there: a line from it crosses the loop an odd number of times.
export const inLoop = ([u, w]: number[], loop: number[][]) =>
  loop.filter((q, j) => { const r = loop[(j + 1) % loop.length]; return q[1] > w !== r[1] > w && u < q[0] + ((w - q[1]) * (r[0] - q[0])) / (r[1] - q[1]); }).length % 2 === 1;
export const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), lin = (rgb: ArrayLike<number>) => [linear(rgb[0]), linear(rgb[1]), linear(rgb[2])];
export const lumOf3 = (rgb: number[]) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
export const [hillX, hillZ] = [TEST_POSES.crowd.x, TEST_POSES.crowd.z];
export const EYES = { hill: [hillX, height(hillX, hillZ) + 3.2, hillZ], stage: [STAGE[0], SHELF_Y + FLOOR + 1.7, STAGE[1]] };
export const lightAt = (look: ReturnType<typeof newLook>) => ({
  sky: lin(look.ambient), ground: lin(look.ground), key: lin(look.key), hemi: 1.1 * Math.PI * look.ambientGain, keyGain: 0.5 * Math.PI * look.keyGain, to: Array.from(look.keyTo) as number[],
  lit: LIT * look.dark, house: HOUSE * look.dark, rim: RIM * (RIM_LEAST + (1 - RIM_LEAST) * look.dark), pool: POOL.toArray().map((q: number) => q * look.shine), lift: look.stageLift,
  horizon: lumOf3(lin(look.horizon)),
});
export type Light = ReturnType<typeof lightAt>;
// The luminance a face of colour `c` sends to `eye`, its unit normal `n`, at `at`: for the faces seen from one eye at one place,
// what those two make of the sum taken once.
export const facesFrom = (at: number[], eye: number[]) => {
  const toLamp = LAMP_TO.map((q: number, j: number) => q - at[j]), lampWay = unit3(toLamp), lampFar = Math.hypot(...toLamp) / LAMP_HALF;
  const eyeWay = unit3(eye.map((q, j) => q - at[j])), rimWay = unit3(RIM_TO.map((q: number, j: number) => q - at[j])), across = -dot3(eyeWay, rimWay);
  return (L: Light, c: number[], n: number[]) => {
    const up = 0.5 + 0.5 * n[1], key = Math.max(dot3(n, L.to), 0);
    const [lamp, house] = runLamp(L.lit, L.house, dot3(n, lampWay), lampFar, n[1]);
    const rim = runRim(L.rim, dot3(n, eyeWay), dot3(n, rimWay), across);
    return lumOf3(c.map((q, j) => q * (((L.ground[j] + (L.sky[j] - L.ground[j]) * up) * L.hemi + L.key[j] * L.keyGain * key) / Math.PI) + lampAdds[j](q, lamp, house) + rim * RIM_TINT[j]));
  };
};
// The luminance land of colour `g` at `at` sends out, its unit normal `n`, the stage light at `share` of its own.
export const stageLight = [hung.color.r, hung.color.g, hung.color.b], poolFrom = [STAGE[0], SHELF_Y + POOL_UP, STAGE[1]];
export const onLand = (L: Light, g: number[], n: number[], at: number[], share: number) => {
  const toPool = poolFrom.map((q, j) => q - at[j]), poolFar = Math.hypot(...toPool) / POOL_HALF;
  const pool = (Math.max(dot3(n, unit3(toPool)), 0) * (1 - THREE.MathUtils.smoothstep(poolFar, (0.6 * POOL_END) / POOL_HALF, POOL_END / POOL_HALF))) / (1 + poolFar * poolFar);
  const toStage = hungAt.map((q, j) => q - at[j]), d = Math.hypot(...toStage), falls = (d < hung.distance ? (1 - (d / hung.distance) ** 4) ** 2 : 0) / (d * d);
  const stageOn = hung.intensity * (share + L.lift) * falls * Math.max(dot3(n, unit3(toStage)), 0), up = 0.5 + 0.5 * n[1];
  return lumOf3(g.map((q, j) => q * (((L.ground[j] + (L.sky[j] - L.ground[j]) * up) * L.hemi + L.key[j] * L.keyGain * Math.max(dot3(n, L.to), 0) + stageLight[j] * stageOn) / Math.PI + L.pool[j] * pool)));
};
// What the eye sees past a figure, from `eye` through `through`: the land, fresh and worn, where the line first meets it, or none.
export const past = (eye: number[], through: number[], recipe?: Parameters<typeof landColour>[5]) => {
  const way = unit3(through.map((q, j) => q - eye[j])), from = Math.hypot(...through.map((q, j) => q - eye[j])) + 1;
  for (let t = from; t < from + 400; t += 0.25) {
    const x = eye[0] + t * way[0], y = eye[1] + t * way[1], z = eye[2] + t * way[2];
    if (y > height(x, z)) continue;
    const e = 0.25, n = unit3([height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)]), land = landColour(x, height(x, z), z, n[1], new THREE.Color(), recipe);
    const worn = land.clone().lerp(new THREE.Color(WORN), WEAR);
    return { at: [x, height(x, z), z], n, colours: [[land.r, land.g, land.b], [worn.r, worn.g, worn.b]] };
  }
  return null;
};
// The pieces of a crowd's figure geometry, each its corners once and its faces (pieces), by `${bit} ${form}`.
export const kitOf = (c: typeof crowd) => new Map([[0, 0], ...Object.values(PART as Record<string, number>).flatMap((bit) => (FORMS[Object.keys(PART).find((k) => (PART as Record<string, number>)[k] === bit) as keyof typeof FORMS] ?? [0]).map((_, form) => [bit, form]))]
  .map(([bit, form]) => [`${bit} ${form}`, pieces(c.figure, bit, form)] as const).filter(([, piece]) => piece.index.length > 0));
// The ends of the builds a figure is dealt, as [girth, shoulders]: the standard's (null), the stoutest's, the pear's, the slightest's and
// the broadest's.
export const BUILD_ENDS = [null, [1.6, 0.95], [1.4, 0.8], [0.82, 0.8], [1.12, 1.04]] as const;
// Solids, for how far one part of a figure stands in another: a piece's corners as the shader stands a figure in a pose (posed),
// its faces as triangles (trisOf), and how far a point stands inside a closed solid of them (depth).
export type Tri = { a: number[]; b: number[]; c: number[]; n: number[]; lo: number[]; hi: number[] };
export type Piece = { position: Float32Array; mark: Float32Array; normal?: Float32Array; index: number[] };
export const posed = (f: Figure, piece: Piece, pose: Pose, keep: (k: number) => boolean = () => true) => piece.index.length && Array.from({ length: piece.position.length / 3 }, (_, k) => {
  if (!keep(k)) return [NaN, NaN, NaN];
  const m = piece.mark, q = put(f, { x: piece.position[3 * k], y: piece.position[3 * k + 1], z: piece.position[3 * k + 2], mark: { x: m[4 * k], y: m[4 * k + 1], z: m[4 * k + 2], w: m[4 * k + 3] } }, pose);
  return [q.x, q.y, q.z];
});
export const trisOf = (corners: number[][], index: number[], take: (t: number) => boolean = () => true) => {
  const list: Tri[] = [];
  for (let t = 0; t < index.length; t += 3) {
    if (!take(t)) continue;
    const a = corners[index[t]], b = corners[index[t + 1]], c = corners[index[t + 2]], n = unit3(cross3(sub(b, a), sub(c, a)));
    if (n.every(Number.isFinite)) list.push({ a, b, c, n, lo: [0, 1, 2].map((j) => Math.min(a[j], b[j], c[j])), hi: [0, 1, 2].map((j) => Math.max(a[j], b[j], c[j])) });
  }
  return list;
};
// The nearest point to p of a triangle, and how far p stands inside a closed solid of them by its nearest face (inside > 0), or
// null where none is within 8 cm.
export const nearest = (p: number[], { a, b, c }: Tri) => {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot3(ab, ap), d2 = dot3(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot3(ab, bp), d4 = dot3(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return a.map((q, j) => q + v * ab[j]); }
  const cp = sub(p, c), d5 = dot3(ab, cp), d6 = dot3(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return a.map((q, j) => q + w * ac[j]); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return b.map((q, j) => q + w * (c[j] - q)); }
  const denom = 1 / (va + vb + vc), v = vb * denom, w = vc * denom;
  return a.map((q, j) => q + ab[j] * v + ac[j] * w);
};
export const depth = (p: number[], tris: Tri[], reach = 0.08) => {
  let best = Infinity, ways: number[][] = [], at: number[] = [];
  for (const t of tris) {
    if (p[0] < t.lo[0] - reach || p[0] > t.hi[0] + reach || p[1] < t.lo[1] - reach || p[1] > t.hi[1] + reach || p[2] < t.lo[2] - reach || p[2] > t.hi[2] + reach) continue;
    const q = nearest(p, t), d = Math.hypot(...sub(p, q));
    if (d < best - 1e-7) { best = d; ways = [t.n]; at = q; } else if (d < best + 1e-7) ways.push(t.n);
  }
  if (best > reach) return null;
  const n = unit3(ways.reduce((sum, w) => sum.map((v, j) => v + w[j]), [0, 0, 0]));
  return dot3(sub(p, at), n) < 0 ? best : -best;
};
export type Seen = { by: number; i: number; view: string; hour: number; pixels: number; tenths: number[]; back: number[]; shares: number[] };
// Or, given `eyesOf`, from the eyes it gives each figure, by its middle, named `drawn 0` on; and with no hours, only its shares.
// Each figure is drawn `n` pixels across its widest, and without the parts `without` names; and only those `only` names, if it does.
export function seenApart(c: typeof crowd, views: (keyof typeof EYES)[], hours: number[], eyesOf?: (f: Figure, middle: number[]) => number[][], { without = 0, n = SEEN_N, only = null as number[] | null, recipe = undefined as Parameters<typeof landColour>[5] } = {}) {
  const kit = kitOf(c), lights = hours.map((hour) => lightAt(lookAt(hour, newLook()))), least: Record<string, Seen> = {}, each: Seen[] = [];
  for (const f of figuresOf(c)) {
    if (only && !only.includes(f.i)) continue;
    const s = f.size!, p = f.place!, middle = [p.x, p.y + 0.5 * TALL * s.y, p.z];
    const toWorld = (q: Xyz) => { const cc = Math.cos(s.z), ss = Math.sin(s.z), wide = q.x * s.x, deep = q.z * s.x; return [cc * wide + ss * deep, s.y * q.y, -ss * wide + cc * deep]; };
    // Each face it wears, but what it holds up, a flag's or a banner's dyed cloth, which is no part of the figure: its corners where
    // the figure stands them at rest, its normal and its colour.
    const faces: { at: number[][]; n: number[]; colour: number[]; whose: number }[] = [], cut = Math.floor(f.wear.y / 64) % 256;
    for (const [key, piece] of kit) {
      const [bit, form] = key.split(" ").map(Number);
      if (bit !== 0 && (!carries(f, bit, form) || (bit & without) !== 0)) continue;
      const at: number[][] = [];
      for (let k = 0; k < piece.position.length / 3; k++) {
        const mark = { x: piece.mark[4 * k], y: piece.mark[4 * k + 1], z: piece.mark[4 * k + 2], w: piece.mark[4 * k + 3] };
        at.push(toWorld({ ...put(f, { x: piece.position[3 * k], y: piece.position[3 * k + 1], z: piece.position[3 * k + 2], mark }, { beat: 0, dance: 0 }) }));
      }
      const tones = new Map<string, number[]>();
      for (let t = 0; t < piece.index.length; t += 3) {
        const k0 = piece.index[t], mark = { x: piece.mark[4 * k0], y: piece.mark[4 * k0 + 1], z: piece.mark[4 * k0 + 2], w: piece.mark[4 * k0 + 3] };
        if (mark.z % TINTS >= TINT.CLOTH) continue;
        const tri = [0, 1, 2].map((j) => at[piece.index[t + j]]);
        const n = cross3(tri[1].map((q, j) => q - tri[0][j]), tri[2].map((q, j) => q - tri[0][j])), length = Math.hypot(...n);
        if (length < 1e-12) continue;
        const toned = `${mark.x} ${mark.z}`;
        if (!tones.has(toned)) {
          const colour = { r: f.top.r, g: f.top.g, b: f.top.b }, dress: Vec = { x: 0, y: 0, z: 0, w: 0 }, second: Vec = { x: 0, y: 0, z: 0, w: 0 };
          runTones(null, colour, mark, f.fig, null, 1, f.body, f.wear, f.cut, f.tone, 0, 0, 0, 0, f.place, f.size, dress, second);
          const cover = dress.w < 0.5 ? 0 : COVER[dress.w as keyof typeof COVER];
          tones.set(toned, [colour.r + (second.x - colour.r) * cover, colour.g + (second.y - colour.g) * cover, colour.b + (second.z - colour.b) * cover]);
        }
        faces.push({ at: tri, n: n.map((q) => q / length), colour: tones.get(toned)!, whose: sourceOf(mark.z % TINTS, cut) });
      }
    }
    const eyes: [string, number[]][] = eyesOf ? eyesOf(f, middle).map((eye, k) => [`drawn ${k}`, eye]) : views.map((view) => [view, EYES[view]]);
    for (const [view, eye] of eyes) {
      const toEye = unit3(eye.map((q, j) => q - middle[j]));
      const ahead = toEye.map((q) => -q), across = unit3(cross3(ahead, [0, 1, 0])), over = cross3(across, ahead);
      const facing = faces.filter((t) => dot3(t.n, toEye) > 0).map((t) => ({ ...t, on: t.at.map((q) => [dot3(q, across), dot3(q, over), dot3(q, ahead)]) }));
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const t of facing) for (const q of t.on) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
      const px = n / (Math.max(x1 - x0, y1 - y0) * 1.02), N = n;
      const depth = new Float64Array(N * N).fill(Infinity), which = new Int32Array(N * N).fill(-1);
      // Each pixel's middle is the face's nearest whose triangle holds it, by each corner's share of it (as the parallelogram each two
      // corners make with the middle).
      facing.forEach((t, m) => {
        const [[a0, a1, az], [b0, b1, bz], [c0, c1, cz]] = t.on.map((q) => [(q[0] - x0) * px, (q[1] - y0) * px, q[2]]);
        const whole = (b0 - a0) * (c1 - a1) - (b1 - a1) * (c0 - a0);
        if (Math.abs(whole) < 1e-12) return;
        const bx0 = Math.max(0, Math.floor(Math.min(a0, b0, c0))), bx1 = Math.min(N - 1, Math.ceil(Math.max(a0, b0, c0)));
        const by0 = Math.max(0, Math.floor(Math.min(a1, b1, c1))), by1 = Math.min(N - 1, Math.ceil(Math.max(a1, b1, c1)));
        for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
          const X = x + 0.5, Y = y + 0.5, w0 = ((c0 - b0) * (Y - b1) - (c1 - b1) * (X - b0)) / whole;
          if (w0 < 0) continue;
          const w1 = ((a0 - c0) * (Y - c1) - (a1 - c1) * (X - c0)) / whole;
          if (w1 < 0) continue;
          const w2 = ((b0 - a0) * (Y - a1) - (b1 - a1) * (X - a0)) / whole;
          if (w2 < 0) continue;
          const d = w0 * az + w1 * bz + w2 * cz;
          if (d < depth[y * N + x]) { depth[y * N + x] = d; which[y * N + x] = m; }
        }
      });
      const seen = [...which].filter((m) => m >= 0), shown = [...new Set(seen)], behind = hours.length ? past(eye, middle, recipe) : null, shares = SOURCES.map(() => 0);
      const many = new Map<number, number>(), lumFor = facesFrom(middle, eye);
      for (const m of seen) { shares[facing[m].whose] += 1 / seen.length; many.set(m, (many.get(m) ?? 0) + 1); }
      // The lightness the k-th of the seen pixels has, sorted by it: of the faces seen, sorted, the one whose pixels pass k.
      const nth = (sorted: [number, number][], k: number) => { let passed = 0; for (const [lum, count] of sorted) { passed += count; if (passed > k) return lum; } return NaN; };
      let worst: Seen | null = null;
      lights.forEach((L, h) => {
        const sorted = shown.map((m): [number, number] => [lumFor(L, facing[m].colour, facing[m].n), many.get(m)!]).sort((a, b) => a[0] - b[0]);
        const darkest = nth(sorted, Math.floor(SEEN_SHARE * seen.length)), lightest = nth(sorted, Math.floor((1 - SEEN_SHARE) * seen.length));
        const back = behind ? behind.colours.flatMap((g) => [0.4, 2].map((share) => onLand(L, g, behind.n, behind.at, share))) : [L.horizon];
        const by = Math.max(lightest / Math.max(...back), Math.min(...back) / darkest), key = `${view} ${hours[h]}`;
        const one = { by, i: f.i, view, hour: hours[h], pixels: seen.length, tenths: [darkest, lightest], back: [Math.min(...back), Math.max(...back)], shares };
        if (!least[key] || by < least[key].by) least[key] = one;
        if (!worst || by < worst.by) worst = one;
      });
      each.push(worst ?? { by: Infinity, i: f.i, view, hour: NaN, pixels: seen.length, tenths: [], back: [], shares });
    }
  }
  return { least, each };
}
// The numbers drawnOf takes of a figure, as the figure carries them: what it wears, in which forms, how it is cut (its style's
// CUT, aWear.y), its shape and its body (aCut, aBody), seated, the way it sits (its style's stance), and the stage's bearing round
// it, from where it stands and its turn (aPlace, aSize.z).
export const figureNumbers = (f: Figure) => ({ parts: f.wear.x, forms: f.forms ?? {}, cut: Math.floor(f.wear.y / 64) % 256, shape: [f.cut.x, f.cut.y, f.cut.z, f.cut.w],
  body: [f.body.x, f.body.y, f.body.z, f.body.w], seat: f.fig.x > 0.5 ? SITS[Math.floor(Math.floor(f.wear.y / 16384) / 16)] : null,
  stage: stageTurn(f.place!.x, f.place!.z, f.size!.z) });
// The view drawnOf takes of figure `f` from `eye` (DRAWN_VIEWS): the turn round it from the stage's bearing, and how far down it looks,
// to its middle, as seenApart looks at it.
export const viewFrom = (f: Figure, eye: number[]) => {
  const p = f.place!, middle = [p.x, p.y + 0.5 * TALL * f.size!.y, p.z], dx = eye[0] - middle[0], dz = eye[2] - middle[2], c = Math.cos(f.size!.z), s = Math.sin(f.size!.z);
  return [Math.atan2(c * dx - s * dz, s * dx + c * dz) - stageTurn(p.x, p.z, f.size!.z), Math.atan2(eye[1] - middle[1], Math.hypot(dx, dz))];
};
// Dresses figure `i` of crowd `c` in `to` of palette `d` where it wore `from`, as buildCrowd sets its top's colours and tones: its top
// and its pattern's seed, its legs' tone, and its things' with the dye it holds up kept.
export function redress(c: typeof crowd, i: number, d: Palette, from: Chosen, to: Chosen) {
  const [shirt, pattern, second] = d.top[to.top];
  c.each.dress.set([tone(shirt), second === undefined ? 0 : tone(second), pattern + PATTERNS * seedOf(i)], 3 * i);
  c.each.aTone[4 * i] = tone(d.legs[to.legs]);
  c.each.aTone[4 * i + 3] += tone(d.thing[to.thing]) - tone(d.thing[from.thing]);
}
// The rule dressFor keeps, written out here on its own, for a figure dealt `colour` that the eye sees as `drawn` shows it (drawnOf's
// shares from each of DRAWN_VIEWS), on palette `d`; `worn` the tops those close by wear in the same top, `taken` the colours those
// dressed before it wear whole (each as wholeOf counts it) and `pick` its own draw (dressPick). Every choice is the colours
// it was dealt with none, one or two of those that show (its legs, its things and its top) moved, each to another of its era's. How
// far a choice is from what was dealt (AWAY): a step for its legs and one for its things moved, and for its top a step and a half in
// its own pattern, two and a half in another pattern, three and a half from plain to patterned or back, and four more in a colour
// one close by wears in that top. At the quarter (ENDS), the colours it was dealt where those stand apart from every side; else,
// of those that do, nearest first and in the order the rule lists them (as dealt, each giver alone, each two, each the nearest on
// from its own first), the first that no one before it wears whole of those no more than a step further than the nearest, or else
// the nearest. Below it, at the fifth and then the tenth, of all that stand apart from every side, those that bring the end above
// apart from as many sides as the best does and stand as far apart at their own end, from the side they do least from, as 0.8
// of the best (MARGIN, written out here so that the rule does not follow it): of those the colours it was dealt where they are among them; else the nearest of those no more than a step further
// than the nearest that no one before it wears whole, or the nearest where there are none, and of those the one its draw picks.
// Returns the choice and the end it stands apart at, or none where no colours of its era bring its tenth apart.
export type Rule = { chosen: Chosen; ends: number; kind: string } | undefined;
export function ruleFor(d: Palette, colour: Record<string, number>, drawn: number[][], worn: Set<number>, taken: Set<number>, pick: number): Rule {
  const dealt: Chosen = { top: colour.top, legs: colour.legs, thing: colour.thing };
  const lightsOf = (one: Chosen) => [topLight(d.top[one.top]), lightOf(d.legs[one.legs]), lightOf(HAIRS[colour.hair]), lightOf(SKIN[colour.self]), lightOf(d.thing[one.thing]), 0.02];
  const everySide = (one: Chosen, ends: number) => drawn.every((shares) => apartOf(shares, lightsOf(one), ends) >= APART);
  const givers = GIVES.filter((name) => drawn.some((shares) => shares[SOURCES.indexOf(name)] > 0));
  const others = (name: (typeof GIVES)[number]) => d[name].map((_, step) => (dealt[name] + step) % d[name].length).slice(1);
  const listed: Chosen[] = [dealt, ...givers.flatMap((name) => others(name).map((k) => ({ ...dealt, [name]: k }))),
    ...givers.flatMap((a, j) => givers.slice(j + 1).flatMap((b) => others(a).flatMap((k) => others(b).map((q) => ({ ...dealt, [a]: k, [b]: q })))))];
  const pattern = (k: number) => d.top[k][1] as number, own = pattern(dealt.top);
  const away = (one: Chosen) => (one.legs !== dealt.legs ? 1 : 0) + (one.thing !== dealt.thing ? 1 : 0)
    + (one.top === dealt.top ? 0 : (pattern(one.top) === own ? 1.5 : pattern(one.top) !== PATTERN.PLAIN && own !== PATTERN.PLAIN ? 2.5 : 3.5) + (worn.has(one.top) ? 4 : 0));
  const order = listed.map((one, seq) => ({ one, seq, far: away(one) })).sort((p, q) => p.far - q.far || p.seq - q.seq).map(({ one }) => one);
  const whole = (one: Chosen) => wholeOf(d, one);
  const nearestOf = (list: Chosen[]) => list.filter((one) => away(one) === away(list[0]));
  const moved = (one: Chosen) => GIVES.filter((name) => one[name] !== dealt[name]).length;
  const quarter = order.filter((one) => everySide(one, ENDS[0])), free = (one: Chosen) => !taken.has(whole(one));
  if (quarter.length) {
    const chosen = quarter[0] === dealt ? dealt : quarter.filter((one) => away(one) <= away(quarter[0]) + 1).find(free) ?? quarter[0];
    return { chosen, ends: ENDS[0], kind: ["dealt", "one", "two"][moved(chosen)] };
  }
  for (let k = 1; k < ENDS.length; k++) {
    const passing = order.filter((one) => everySide(one, ENDS[k])).map((one) => {
      const lights = lightsOf(one);
      return { one, sides: drawn.filter((shares) => apartOf(shares, lights, ENDS[k - 1]) >= APART).length, least: Math.min(...drawn.map((shares) => apartOf(shares, lights, ENDS[k]))) };
    });
    if (!passing.length) continue;
    const sides = Math.max(...passing.map((p) => p.sides)), least = Math.max(...passing.filter((p) => p.sides === sides).map((p) => p.least));
    const near = passing.filter((p) => p.sides >= sides && p.least >= 0.8 * least).map(({ one }) => one);
    const open = near.filter((one) => away(one) <= away(near[0]) + 1 && free(one)), from = near[0] === dealt ? [dealt] : nearestOf(open.length ? open : near);
    return { chosen: from[Math.min(from.length - 1, Math.floor(pick * from.length))], ends: ENDS[k], kind: "near" };
  }
  return undefined;
}
// What a figure of a crowd went by when it was dressed: the tops those within CLOSE m of it in the same top wore by then, those
// dressed before it as they were dressed and those after as they were dealt (`worn`), and the colours those before it wore whole.
export function dressedBy(c: typeof crowd, who: Person[], i: number, d: Palette) {
  const placed = placedOf.get(c)!, p = placed[i], mine = who[i] as { top: string };
  const worn = new Set(placed.flatMap((q, j) => (j !== i && (who[j] as { top: string }).top === mine.top && Math.hypot(q.x - p.x, q.z - p.z) < CLOSE
    ? [j < i ? (c.each.colours[j] as Chosen).top : (who[j] as { colour: Record<string, number> }).colour.top] : [])));
  const taken = new Set(Array.from({ length: i }, (_, j) => wholeOf(d, c.each.colours[j] as Chosen)));
  return { worn, taken };
}
// Each figure of crowd `c` of a show on `date` wears the colours dressFor chose (each.colours), as the shader colours them, and those
// are the colours the rule (ruleFor) gives it, from what drawnOf draws of it from every side (DRAWN_VIEWS), from its tier's own
// figure and its own numbers, in the tones the shader gives the tints that show them (a patterned top's on the whole, topLight).
// Counts in `counted` how many wear their colours as dealt, how many moved one and how many two at the quarter, how many the nearest
// within MARGIN of the best at the fifth and the tenth, and how many no colours of its era bring apart from every side at any:
// `short` where in the colours it wears it stands apart from every side under STEEP, and `short under` where not; and returns each
// figure's, by its index.
export type Chosen = { top: number; legs: number; thing: number };
export type Palette = { top: number[][]; legs: number[]; thing: number[] };
export const GIVES = ["legs", "thing", "top"] as const;
// The views of DRAWN_VIEWS that look down on a figure more steeply than the hill does, at most 0.62 rad (drawnOf): from there one in a
// hat and a poncho, which are one colour, shows little else, so that no colours of its era bring it apart from every side.
export const STEEP = 0.8;
export const underSteep = (k: number) => (DRAWN_VIEWS[k] as number[])[1] < STEEP;
export function dressedApart(c: typeof crowd, date: string, counted: Record<string, number>) {
  const kit = kitOf(c), who = peopleOf(c), d = dressOn(date) as Palette, out: Rgb = { r: 0, g: 0, b: 0 }, kinds: string[] = [];
  const whose: Record<string, number> = { legs: TINT.LEGS, hair: TINT.HAIR, self: TINT.SELF, thing: TINT.THING };
  for (const f of figuresOf(c)) {
    const p = who[f.i] as { colour: Record<string, number> }, chosen = c.each.colours[f.i] as Chosen, drawn = drawnOf(kit, figureNumbers(f)) as number[][];
    const shader = (name: string) => {
      out.r = f.top.r; out.g = f.top.g; out.b = f.top.b;
      runTones(null, out, { x: 0, y: 0, z: whose[name], w: 0 }, f.fig, null, 1, f.body, f.wear, f.cut, f.tone, 0, 0, 0, 0, f.place, f.size);
      return light(out);
    };
    // Each colour as the shader shows it on the figure: its legs' and its things' are those the palette holds.
    const shown = [topLight(d.top[chosen.top]), shader("legs"), shader("hair"), shader("self"), shader("thing"), 0.02];
    expect([date, f.i, shown[1], shown[4]].map((q) => (typeof q === "number" ? +q.toFixed(6) : q))).toEqual([date, f.i, +lightOf(d.legs[chosen.legs]).toFixed(6), +lightOf(d.thing[chosen.thing]).toFixed(6)]);
    const { worn, taken } = dressedBy(c, who, f.i, d), rule = ruleFor(d, p.colour, drawn, worn, taken, dressPick(f.i));
    const under = () => drawn.every((shares, k) => !underSteep(k) || apartOf(shares, shown, ENDS[ENDS.length - 1]) >= APART * (1 - 1e-9));
    const kind = rule ? `${rule.kind} ${rule.ends}` : under() ? "short" : "short under";
    counted[kind] = (counted[kind] ?? 0) + 1;
    kinds[f.i] = kind;
    if (!rule) continue;
    expect([date, f.i, kind, chosen, drawn.every((shares) => apartOf(shares, shown, rule.ends) >= APART * (1 - 1e-9))]).toEqual([date, f.i, kind, rule.chosen, true]);
  }
  return kinds;
}


// A plain figure of the standard build that bobs, wearing nothing, and main's shader for it, at 359fd84, from before the crowd's
// people differed: every figure moved this way.
export const standard = (fig: Vec): Figure => ({ i: 0, across: scale, up: scale, fig, body: { x: 1, y: 1, z: 1, w: 1 }, wear: { x: 0, y: MOVES.indexOf("bob"), z: 0, w: 1 },
  cut: { x: 1, y: 0.093, z: 1, w: 1 }, tone: { x: 0, y: 0, z: 0, w: 0 }, top: { r: 0, g: 0, b: 0 } });
export function before(v: Vertex, fig: Vec, pose: Pose, sways = true) {
  const rot = (a: number, b: number, angle: number) => [Math.cos(angle) * a - Math.sin(angle) * b, Math.sin(angle) * a + Math.cos(angle) * b];
  let { x, y, z } = v;
  const leg = v.mark.x === 1 ? 1 : v.mark.x === 2 ? 2 : 0, arm = v.mark.x === 3 ? -1 : v.mark.x === 4 ? 1 : 0;
  const danced = pose.dance * (1 - (pose.still ?? 0));
  const rise = (pose.rise ?? 0) * (pose.rising ?? 1), sit = Math.max(fig.x, pose.sit ?? 0) * (1 - rise);
  // Main's bob came and went on every beat, and its arms and sway in two: now each comes and goes as the band's moves do (band.js
  // swing), once in SLOW counts on the figure's own of four, over a quarter of them, held between.
  const step = swing(pose.beat + 0.12 * fig.y - Math.floor(4 * ((5.3 * fig.y) % 1)), SLOW, SLOW / 4), bounce = 0.5 + 0.5 * step;
  if (arm !== 0) {
    // Main's arms swung out and back on every beat, 0.5 rad at the most (1 - bounce), seated too. They swing with the sway now,
    // once in two beats, each out as the figure leans its way, and hang while it sits.
    const out = 0.5 + 0.5 * arm * step;
    const swing = rise * 2.7 + (1 - rise) * danced * 0.5 * out * (1 - sit);
    [x, y] = rot(x - arm * SHOULDER_X, y - SHOULDER_Y, arm * swing);
    x += arm * SHOULDER_X; y += SHOULDER_Y;
  }
  const bob = (1 - sit) * danced * (1 + rise) * 0.12 * bounce, lower = LEG * (1 - FOLD) * bob + (LEG - SEAT) * sit;
  if (leg > 0) {
    const fall = clamp(fig.w, DROP[0], DROP[1]), hip = [0, LEG - lower];
    let foot = [sit * FOOT[0], sit * (FOOT[1] - fall)];
    const span = Math.max(Math.hypot(foot[0] - hip[0], foot[1] - hip[1]), 1e-4), along = [(foot[0] - hip[0]) / span, (foot[1] - hip[1]) / span];
    // Seated, the knee falls out to its side, SPLAY rad about the line from the hip to the foot (new).
    const half = 0.5 * Math.min(span, LEG - 1e-3), ahead = [-along[1], along[0]], bowAll = Math.sqrt(Math.max((LEG / 2) ** 2 - half * half, 0));
    const bow = bowAll * Math.cos(SPLAY * sit), wide = bowAll * Math.sin(SPLAY * sit);
    const knee = [hip[0] + along[0] * half + ahead[0] * bow, hip[1] + along[1] * half + ahead[1] * bow];
    foot = [hip[0] + along[0] * Math.min(span, LEG), hip[1] + along[1] * Math.min(span, LEG)];
    if (leg === 2) {
      const [fz, fy] = rot(z, y, -sit * Math.atan2(fall, FOOT[0]));
      z = foot[0] + fz; y = foot[1] + fy;
    } else {
      const t = clamp(y / LEG, 0, 1), unit = (a: number[], b: number[]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const thigh = unit(hip, knee), shin = unit(knee, foot), overThigh = [-thigh[1], thigh[0]], overShin = [-shin[1], shin[0]];
      const both = [overThigh[0] + overShin[0], overThigh[1] + overShin[1]], cut = Math.max(overThigh[0] * both[0] + overThigh[1] * both[1], 0.4);
      const over = t > 0.51 ? overThigh : t < 0.49 ? overShin : [both[0] / cut, both[1] / cut];
      const base = t > 0.5 ? [knee[0] + (hip[0] - knee[0]) * (2 * t - 1), knee[1] + (hip[1] - knee[1]) * (2 * t - 1)] : [foot[0] + (knee[0] - foot[0]) * 2 * t, foot[1] + (knee[1] - foot[1]) * 2 * t];
      [z, y] = [base[0] + z * over[0], base[1] + z * over[1]];
      x += Math.sign(v.x) * wide * (t > 0.5 ? 2 - 2 * t : 2 * t);
    }
  } else y -= lower;
  if (sways) [x, y] = rot(x, y, danced * 0.08 * step);
  // Standing, the legs lean with the ground's fall ahead of the seat, all of it at the foot and none at the hip (new).
  y -= (leg === 2 ? 1 : leg === 1 ? 1 - clamp(v.y / LEG, 0, 1) : 0) * (1 - sit) * (clamp(fig.w, DROP[0], DROP[1]) * z) / FOOT[0];
  // Main let a seated figure's lap and a tipped heel pass a little under the ground. As far as a figure sits, nothing of it does now.
  y = Math.max(y, (-clamp(fig.w, DROP[0], DROP[1]) / FOOT[0]) * z - 0.4 * (1 - sit));
  return { x, y, z };
}


// A plain standard figure at the front, its phase 0, moving one way; a vertex where it stands in a pose; and how many times a
// series of numbers turns, rising then falling or falling then rising, by more than a thousandth.
export const figureOf = (move: string, more = 0, parts = 0): Figure => ({ ...standard({ x: 0, y: 0, z: 0, w: 0 }), wear: { x: parts, y: MOVES.indexOf(move) + more, z: 0, w: 1 } });
export const at2 = (f: Figure, v: Vertex, pose: Pose) => ({ ...put(f, v, pose) });
export const lowest = (a: Vertex, b: Vertex) => (b.y < a.y ? b : a), bodyOf = (r: number) => rich.filter((v) => v.mark.x === r && v.mark.y === 0);
export function turns(series: number[]) {
  let count = 0, way = 0, from = series[0];
  for (const v of series) {
    if (way >= 0 && v < from - 1e-3) { if (way > 0) count += 1; way = -1; from = v; }
    else if (way <= 0 && v > from + 1e-3) { if (way < 0) count += 1; way = 1; from = v; }
    else if ((way > 0 && v > from) || (way < 0 && v < from)) from = v;
  }
  return count;
}

// The middle of a list of a figure's vertices in a pose. An arm's angle from hanging: the angle between its own line, from the middle
// of its top ring to the middle of its hand, and the body's, from the neck down to the hips, the same however the figure leans or
// turns.
export const mean = (f: Figure, list: Vertex[], pose: Pose) => {
  const sum = { x: 0, y: 0, z: 0 };
  for (const v of list) { const p = put(f, v, pose); sum.x += p.x / list.length; sum.y += p.y / list.length; sum.z += p.z / list.length; }
  return sum;
};
// An arm's top ring, and its hand under the wrist: the lower half of the mitten, a ball 0.05 round drawn in to 0.6 of it across
// and to 0.95 of it ahead, and not the thumb.
export const mitten = (v: Vertex, side: number) => Math.abs(Math.hypot((v.x - side * SHOULDER_X) / 0.6, v.y - (SHOULDER_Y - 0.565), v.z / 0.95) - 0.05) < 1e-4;
export const arms2 = [3, 4].map((r, k) => ({ top: bodyOf(r).filter((v) => Math.abs(v.y - SHOULDER_Y) < 1e-6), hand: bodyOf(r).filter((v) => v.y < SHOULDER_Y - 0.5401 && mitten(v, 2 * k - 1)) }));
export const core = rich.filter((v) => v.mark.x === 0 && v.mark.y === 0), neck = core.filter((v) => Math.abs(v.y - 1.62) < 1e-4), seat = core.filter((v) => Math.abs(v.y - 0.845) < 1e-4);
export function armAngle(f: Figure, k: number, pose: Pose) {
  const a = mean(f, arms2[k].top, pose), h = mean(f, arms2[k].hand, pose), n = mean(f, neck, pose), q = mean(f, seat, pose);
  const arm = [h.x - a.x, h.y - a.y, h.z - a.z], down = [q.x - n.x, q.y - n.y, q.z - n.z];
  return Math.acos(Math.min(1, (arm[0] * down[0] + arm[1] * down[1] + arm[2] * down[2]) / (Math.hypot(...arm) * Math.hypot(...down))));
}
// How many times a point goes back on its way round a cycle of beats (the last one the first again): where, having moved more than a
// thousandth, it next moves more than a thousandth against that. What sweeps once passes each place once; an angle from hanging
// turns where an arm swings across its hanging line, and counted that as two.
export const dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
export function backs(points: number[][]) {
  const one = points.slice(0, -1), back = (series: number[][]) => {
    let count = 0, from = series[0], way: number[] | null = null;
    for (const p of series) {
      const d = [p[0] - from[0], p[1] - from[1], p[2] - from[2]];
      if (Math.hypot(...d) <= 1e-3) continue;
      if (way && dot(d, way) < 0) count += 1;
      way = d; from = p;
    }
    return count;
  };
  return back([...one, ...one]) - back(one);
}
// The body's own frame in a pose, from its neck: across its shoulders, down its line to its hips, and ahead; and a way in it.
export const unit = (p: number[]) => { const l = Math.hypot(...p); return p.map((c) => c / l); };
export function bodyFrame(f: Figure, at: Pose) {
  const n = mean(f, neck, at), q = mean(f, seat, at), l = mean(f, arms2[0].top, at), r = mean(f, arms2[1].top, at), down = unit([q.x - n.x, q.y - n.y, q.z - n.z]);
  const across0 = [r.x - l.x, r.y - l.y, r.z - l.z], across = unit(across0.map((c, i) => c - dot(across0, down) * down[i]));
  const ahead = [down[1] * across[2] - down[2] * across[1], down[2] * across[0] - down[0] * across[2], down[0] * across[1] - down[1] * across[0]];
  return { from: n, in: (d: number[]) => [dot(d, across), dot(d, down), dot(d, ahead)] };
}
// And an arm's turns back: its line from its shoulder to its hand in the body's frame, a thousandth of a radian being a thousandth
// along it.
export function armTurns(f: Figure, k: number, pose: Omit<Pose, "beat">, beats: number[]) {
  return backs(beats.map((beat) => {
    const at = { ...pose, beat }, a = mean(f, arms2[k].top, at), h = mean(f, arms2[k].hand, at);
    return bodyFrame(f, at).in(unit([h.x - a.x, h.y - a.y, h.z - a.z]));
  }));
}
// And how many times each corner of an arm turns back along the line it mostly moves on round the cycle, as the figure's own units
// have it, its lean and all but its turn on the spot, which is a move of its own (above). A bob's arm swung out against its lean
// once ended past it, and came back 2.7 mm across as the lean held: 8 turns in CYCLE, where the arm's line turned 4. A part that
// swings or leans goes round an arc, which passes each place once: up and down, a lean's arc dips at either end and so turns
// within each move, but along its own line it does not.
export function cornerTurns(f: Figure, k: number, pose: Omit<Pose, "beat">, beats: number[]) {
  const corners = bodyOf(k === 0 ? 3 : 4), paths = corners.map(() => [] as number[][]);
  for (const beat of beats.slice(0, -1)) {
    const at = { ...pose, beat }, l = mean(f, arms2[0].top, at), r = mean(f, arms2[1].top, at), a = Math.atan2(r.z - l.z, r.x - l.x), c = Math.cos(a), s = Math.sin(a);
    corners.forEach((v, j) => { const p = put(f, v, at); paths[j].push([c * p.x + s * p.z, p.y, c * p.z - s * p.x]); });
  }
  return paths.map((path) => {
    // The line it mostly moves on: the widest way of its spread about its middle.
    const mid = [0, 1, 2].map((i) => path.reduce((sum, p) => sum + p[i], 0) / path.length), off = path.map((p) => p.map((c2, i) => c2 - mid[i]));
    let way = [1, 0.5, 0.25];
    for (let n = 0; n < 40; n++) {
      const next = [0, 1, 2].map((i) => off.reduce((sum, d) => sum + d[i] * dot(d, way), 0)), length = Math.hypot(...next);
      if (length < 1e-12) return 0;
      way = next.map((c2) => c2 / length);
    }
    const along = off.map((d) => dot(d, way));
    return turns([...along, ...along]) - turns(along);
  });
}
// And how many times its knees bend and straighten round the cycle: its hips' distance from its feet, which its lean and its turn
// leave as it is, turning by more than a thousandth.
export const soles = rich.filter((v) => v.mark.x === 2);
export function kneeTurns(f: Figure, pose: Omit<Pose, "beat">, beats: number[]) {
  const reach = beats.slice(0, -1).map((beat) => { const q = mean(f, seat, { ...pose, beat }), t = mean(f, soles, { ...pose, beat }); return Math.hypot(q.x - t.x, q.y - t.y, q.z - t.z); });
  return turns([...reach, ...reach]) - turns(reach);
}
// Every thing carried with every way of moving, as wearing() packs them on the standard figure, whether or not a crowd pairs them;
// and the states a figure is drawn in: dancing, at the dance's most, seated, as the build-up lifts it and at its peak, and held
// still by the parting, standing and seated.
export const CARRIED = ["none", ...new Set(PROPS as string[])];
// What is held up on a pole, in its forms' order (FORMS.FLAG), and on a string; each held in the right hand.
export const POLED = ["flag", "swallowtail", "pennant", "streamer", "star", "moon", "parasol", "puppet"], HELD_UP = [...POLED, "balloon", "bunch"];
export const BASE = BASE_FIGURE;
export const carrying = (prop: string, move: string, more: Record<string, unknown> = {}): Figure => {
  const worn = wearing({ ...BASE, prop, move, ...more });
  return { ...standard({ x: 0, y: 0, z: 0, w: 0 }), wear: { x: worn.parts, y: worn.style, z: 0, w: 1 }, forms: formsOf({ ...BASE, prop, move, ...more }) as Record<number, number> };
};
export const STATES: [string, Omit<Pose, "beat">][] = [["dancing", { dance: 1.2 }], ["dancing hard", { dance: 1.6 }], ["seated", { dance: 1.2, sit: 1 }], ["rising", { dance: 1.3, rise: 0.5 }],
  ["risen", { dance: 1.6, rise: 1 }], ["held still", { dance: 1.6, still: 1, rising: 0 }], ["seated and held still", { dance: 1.6, sit: 1, still: 1, rising: 0 }]];
export const through = Array.from({ length: 161 }, (_, k) => 0.2 + (k * CYCLE) / 160);


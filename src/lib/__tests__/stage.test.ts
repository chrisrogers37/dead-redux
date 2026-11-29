import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import showCatalog from "../../../data/shows.json";
import pickSchedule from "../../../data/pick-schedule.json";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import { FACING, height, SHELF_Y, STAGE, STAGE_COLUMN } from "../../../public/world/ground.js";
import { eraOn, LINEUPS, lineupOn } from "../../../public/world/lineup.js";
import { SIX, STAGING } from "../../../public/world/band.js";
import { buildStage, STAGES, stageOn } from "../../../public/world/stage.js";
import { CAMERAS, FLASH_CAMERAS, STAGE_PANEL, stageFrom, stagesOf } from "./band-outline";

// public/world/stage.js builds the stage of the show's era (STAGES), as band.js stands the band of its line-up (lineup.js): to 1970
// the late sixties' stage, the ballroom's; from 1971 the early seventies' stage, the hall's; in 1974 the Wall of Sound; from 1975 to
// 1989 the arena's stage; and from 1990 to 1995 the stadium's. A show with no date stands on the roof on its two posts, the back
// wall and the PA stacks, which every date stood on before the table.

type Row = [string, string, string];
const rows = STAGES as Row[];
const catalog = showCatalog.map((show) => show.date);
const picks = [...Object.values(pickSchedule.openingPicks), ...pickSchedule.rotation, ...pickSchedule.skipped.map((s) => s.show)];

type Obj = { type: string; isMesh?: boolean; isInstancedMesh?: boolean; isLight?: boolean; visible: boolean; material?: { type: string; vertexColors?: boolean; emissive?: { getHex(): number } }; geometry?: Geo; matrixWorld: unknown; children: Obj[]; traverse(f: (o: Obj) => void): void };
type Geo = { getAttribute(name: string): { count: number; array: Float32Array; getX(i: number): number; getY(i: number): number; getZ(i: number): number }; parameters?: unknown };

// The still parts of the stage last built, as stage.js made them before landmarks.js merged them into the one still mesh (mergeStill):
// each its own mesh, in the stage's frame.
type Part = { geometry: Geo & { type: string; index: { array: ArrayLike<number> } | null }; material: { color?: { getHex(): number } }; matrix: THREE.Matrix4; updateMatrix(): void };
const unmerged = vi.hoisted(() => ({ parts: [] as Part[] }));
vi.mock("../../../public/world/landmarks.js", async (original) => {
  const landmarks = await original<{ mergeStill: (group: { children: Part[] }, keep?: unknown[]) => void }>();
  return { ...landmarks, mergeStill: (group: { children: Part[] }, keep?: unknown[]) => { unmerged.parts = [...group.children]; landmarks.mergeStill(group, keep); } };
});

// The stage as main.js builds it for a show on `date` (none: as for a show with no date), in a scene of its own.
function stageFor(date?: string) {
  const scene = new THREE.Scene();
  const built = buildStage(scene, null, false, new THREE.MeshBasicMaterial(), { uC0: { value: null }, uC1: { value: null } }, date);
  scene.updateMatrixWorld(true);
  const stills: Obj[] = [];
  // The stage's still mesh is the one in its corners' colours that is not the band's (band.js draws in its own).
  built.group.traverse((o: Obj) => { if (o.isMesh && o.material?.vertexColors && o.material !== built.band.material) stills.push(o); });
  return { built, scene, stills, still: stills[0] };
}
// The still mesh's geometry as a digest: each corner's place, normal and colour, to five places.
function digest(date?: string) {
  const hash = createHash("sha256");
  for (const m of stageFor(date).stills) for (const name of ["position", "normal", "color"]) hash.update(Array.from(m.geometry!.getAttribute(name).array, (v) => v.toFixed(5)).join(",") + ";");
  return hash.digest("hex");
}
// The still mesh's corners in the stage's own frame (+z toward the crowd, y over the shelf).
function corners(still: Obj) {
  const at = still.geometry!.getAttribute("position"), v = new THREE.Vector3(), out: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < at.count; i++) {
    v.set(at.getX(i), at.getY(i), at.getZ(i)).applyMatrix4(still.matrixWorld);
    const dx = v.x - STAGE[0], dz = v.z - STAGE[1];
    out.push({ x: dx * Math.cos(FACING) - dz * Math.sin(FACING), y: v.y - SHELF_Y, z: dx * Math.sin(FACING) + dz * Math.cos(FACING) });
  }
  return out;
}

// main's still mesh at 8a30778, before the table: the roof's stage, whatever the date; and now with no date.
const MAIN = "5f33a5ee18e6c0285f63f0e45af9d885fbc1a145b73c79677a99a72eec7744c2";
// A day of the Wall: 1974-07-19, Selland Arena, Fresno, the show of the shoot's 1974 day (.github/screenshots/stage.mjs).
const WALL_DAY = "1974-07-19";
// The Wall's still mesh as main built it at 5eb6b7b, on every day of the Wall.
const WALL = "0fd19df30e9b4913bbeb11f200e8ce316da8f55ee7f49722b7c9ff070dba3361";
// A day of the arena's stage: 1986-07-04, Rich Stadium, the shoot's fixed day (.github/screenshots), whose stills of the stage, the
// band and the crowd show it.
const ARENA_DAY = "1986-07-04";
// The arena's still mesh as main built it at 1561f60, on every day of the arena's stage.
const ARENA = "ddf088a4b63c41bb0ff7287e775d528da3521251928154df0bad39c1d6cad2af";
// A day of the stadium's stage: 1993-03-24, at the Dean Smith Center, Chapel Hill, of the six of 1992 to 1995.
const STADIUM_DAY = "1993-03-24";
// The stadium's still mesh as main built it at 27901ad, on every day of the stadium's stage.
const STADIUM = "47aad6a4e50bb988e1bb50dfde9a97fac75c6f9caa5f44d2e5ce1ed1f757b673";
// A day of the hall's stage: 1973-03-30, at the Community War Memorial, Rochester, of the six of 1972 to 1974: the show of the site's
// day 2026-11-27, which the shoot stills from the front of the crowd (.github/screenshots/band.mjs).
const HALL_DAY = "1973-03-30";
// The hall's still mesh as main built it at 727a52e, on every day of the hall's stage.
const HALL = "0a3d5b161baa58d19960d79471314eb565b4cc4207a6c6281e7667e88e51185a";
// A day of the ballroom's stage: 1969-04-17, at the Quadrangle, Washington University, St. Louis, of the seven of 1968 to 1970: the
// show of the site's day 2026-11-24, which the shoot stills from the front of the crowd (.github/screenshots/band.mjs).
const BALLROOM_DAY = "1969-04-17";

describe("the stage, by the show's date", () => {
  it("is the table, row by row: the ballroom's stage to the end of 1970, the hall's to the Wall's debut, the Wall of Sound to its last show, the arena's stage to the end of 1989, and the stadium's stage to the band's last show", () => {
    expect(rows).toEqual([
      ["1965-06-01", "1970-12-31", "ballroom"],
      ["1971-01-01", "1974-03-22", "hall"],
      ["1974-03-23", "1974-10-20", "wall"],
      ["1974-10-21", "1989-12-31", "arena"],
      ["1990-01-01", "1995-07-09", "stadium"],
    ]);
  });

  it("runs from the line-up table's first day to the band's last show, each row starting the day after the one before it ends", () => {
    const next = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    expect([rows[0][0], rows.at(-1)![1]]).toEqual([LINEUPS[0][0], LINEUPS.at(-1)![1]]);
    for (let k = 1; k < rows.length; k++) expect([rows[k][0], rows[k][0] <= rows[k][1]]).toEqual([next(rows[k - 1][1]), true]);
  });

  it("reads a date as the line-up does, by one rule (lineup.js eraOn): every date of the catalog and the schedule takes the last row that starts on or before it, a date before them all the first, and one of unknown day its first day", () => {
    const rule = (table: unknown[][], date: string) => {
      const day = date.replace(/^(\d{4})-XX/, "$1-01").replace(/^(\d{4}-\d{2})-XX/, "$1-01");
      return [...table].reverse().find((row) => String(row[0]) <= day) ?? table[0];
    };
    for (const date of [...new Set([...catalog, ...picks]), "1950-01-01", "2026-11-26", "1974-XX-XX", "1974-03-XX"]) {
      expect([date, stageOn(date)]).toEqual([date, { from: rule(rows, date)[0], to: rule(rows, date)[1], stage: rule(rows, date)[2] }]);
      expect([date, eraOn(LINEUPS, date)]).toEqual([date, rule(LINEUPS, date)]);
      expect([date, lineupOn(date).roles]).toEqual([date, eraOn(LINEUPS, date)[2]]);
    }
  });

  it("stands the Wall of Sound on the catalog's shows from its debut to its last, the 37 from the Cow Palace on 1974-03-23 to Winterland on 1974-10-20, and the ballroom's stage, the hall's, the arena's or the stadium's on every other, and none on the roof's stage, which a page with no show stands on", () => {
    const wall = catalog.filter((date) => stageOn(date).stage === "wall").sort();
    expect([wall.length, wall[0], wall.at(-1)]).toEqual([37, "1974-03-23", "1974-10-20"]);
    const venue = (date: string) => showCatalog.find((show) => show.date === date)!.venue;
    expect([venue("1974-03-23"), venue("1974-10-20")]).toEqual(["Cow Palace", "Winterland Arena"]);
    expect(catalog.filter((date) => stageOn(date).stage !== "wall").every((date) => ["ballroom", "hall", "arena", "stadium"].includes(stageOn(date).stage))).toBe(true);
    expect([...catalog, ...picks].filter((date) => stageOn(date).stage === "roof")).toEqual([]);
    // The catalog's dates either side: the Mars Hotel outtakes and the last show before, and a studio date after.
    const sorted = [...catalog].sort(), first = sorted.indexOf("1974-03-23"), last = sorted.indexOf("1974-10-20");
    expect([sorted[first - 1], sorted[first - 2], sorted[last + 1]]).toEqual(["1974-03-01", "1974-02-24", "1974-12-01"]);
    expect([venue("1974-03-01"), venue("1974-12-01")]).toEqual(["Mars Hotel Outtakes", "Studio"]);
  });

  // Nothing else moved: main's stage, corner for corner, on a date of each era but the ballroom's: the roof's stage with no date,
  // main's hall on the hall's days, main's Wall on the Wall's days, main's arena on the arena's and main's stadium on the stadium's.
  it("builds every other date's stage as main built it: the still mesh's places, normals and colours, the roof's with no date, the hall's on its first day, 1972, the shoot's day of it and its last, the Wall on its first day, the shoot's 1974 day and its last, the arena's on its first day, the shoot's 1977 and fixed days and its last, and the stadium's on its first day, the shoot's 1990s day, 1993 and its last", () => {
    expect(digest()).toBe(MAIN);
    for (const date of ["1971-01-21", "1972-05-03", HALL_DAY, "1974-02-24"]) expect([date, digest(date)]).toEqual([date, HALL]);
    for (const date of ["1974-03-23", WALL_DAY, "1974-10-20"]) expect([date, digest(date)]).toEqual([date, WALL]);
    for (const date of ["1974-12-01", "1977-05-08", ARENA_DAY, "1989-12-31"]) expect([date, digest(date)]).toEqual([date, ARENA]);
    for (const date of ["1990-02-25", "1992-06-29", STADIUM_DAY, "1995-07-09"]) expect([date, digest(date)]).toEqual([date, STADIUM]);
    // And the ballroom's stage, on its first show, on a show of each of its line-ups, on the shoot's day of it and on its last show, is
    // none of them, and the same on each.
    const days = ["1965-11-01", "1966-02-25", "1968-01-17", BALLROOM_DAY, "1970-08-05", "1970-12-31"];
    expect(new Set(days.map((date) => lineupOn(date).from)).size).toBe(4);
    const ballroom = days.map((date) => digest(date));
    expect(ballroom.map((d) => [MAIN, HALL, WALL, ARENA, STADIUM].includes(d))).toEqual(days.map(() => false));
    expect(new Set(ballroom).size).toBe(1);
  });

  it("stands the band of the show's line-up on the Wall: the six of 1972 to 1974 on its shows to 1974-10-19, and the seven of 1974 to 1979 on its last; and each of those line-ups stood on another stage too, the six on the hall's and the seven on the arena's; and the six of 1979 to 1990 on the arena's and the stadium's, and the seven of 1990 to 1992 on the stadium's alone (band-outline.ts stagesOf)", () => {
    const roles = (date: string) => stageFor(date).built.band.players.map((p: { role: string }) => p.role).sort();
    expect(roles(WALL_DAY)).toEqual([...(lineupOn("1974-10-19").roles as string[])].sort());
    expect(roles("1974-10-20")).toEqual([...(lineupOn("1977-05-08").roles as string[])].sort());
    expect(stagesOf(lineupOn(WALL_DAY).roles as string[])).toEqual([
      { stage: "hall", day: "1972-06-18", from: "1971-01-01", to: "1974-03-22" },
      { stage: "wall", day: "1974-03-23", from: "1974-03-23", to: "1974-10-20" },
    ]);
    expect(stagesOf(lineupOn("1977-05-08").roles as string[])).toEqual([
      { stage: "wall", day: "1974-10-20", from: "1974-03-23", to: "1974-10-20" },
      { stage: "arena", day: "1974-10-21", from: "1974-10-21", to: "1989-12-31" },
    ]);
    // The six of 1979 to 1990 stood on the arena's stage and then the stadium's, as the six of 1992 to 1995, who play the same parts,
    // did; the seven of 1990 to 1992, with two keyboards, on the stadium's alone.
    for (const date of [ARENA_DAY, STADIUM_DAY]) {
      expect(stagesOf(lineupOn(date).roles as string[])).toEqual([
        { stage: "arena", day: "1979-04-22", from: "1974-10-21", to: "1989-12-31" },
        { stage: "stadium", day: "1990-01-01", from: "1990-01-01", to: "1995-07-09" },
      ]);
    }
    expect(stagesOf(lineupOn("1991-06-01").roles as string[])).toEqual([{ stage: "stadium", day: "1990-09-07", from: "1990-01-01", to: "1995-07-09" }]);
  });
});

describe("the stage main.js builds", () => {
  // main.test.ts runs main.js on a stand-in for the stage, which plays the parts of it main.js reads. Each is the real stage's: the
  // names main.js reads of what buildStage returns are the stand-in's and are all in the real one, and the band's own (its move, its
  // fit and its light, `lightBand`) are the band's.
  it("hands main.js every part of it main.js reads, as main.test.ts's stand-in plays them: the light, the rig, the walk's reach, and the band's move, fit and light", () => {
    const main = readFileSync(new URL("../../../public/world/main.js", import.meta.url), "utf8");
    const name = main.match(/const (\w+) = buildStage\(/)![1];
    // (Its file's name, stage.js, is no part of it.)
    const reads = [...new Set([...main.matchAll(new RegExp(`\\b${name}\\.(?!js\\b)(\\w+)`, "g"))].map((m) => m[1]))].sort();
    expect(reads).toEqual(["fit", "light", "lightBand", "move", "reach", "rig"]);
    const standIn = readFileSync(new URL("./main.test.ts", import.meta.url), "utf8").match(/\n  type Stage = \{\n([\s\S]*?)\n  \};/)![1];
    expect([...standIn.matchAll(/^ {4}(\w+):/gm)].map((m) => m[1]).sort()).toEqual(reads);
    const built: Record<string, unknown> & { band: Record<string, unknown> } = stageFor().built;
    for (const read of reads) expect([read, built[read] !== undefined]).toEqual([read, true]);
    for (const [read, its] of [["move", "move"], ["fit", "fit"], ["lightBand", "light"]]) expect([read, built[read] === built.band[its]]).toEqual([read, true]);
  });
});

describe("the Wall of Sound", () => {
  it("stands inside the stage's column, which the walk, the camera and the crowd keep out of (ground.js STAGE_COLUMN): its furthest corner 10.85 m from the stage's centre, under the 10.95 the PA stacks' 10.91 took, and its top the roof's", () => {
    const at = corners(stageFor(WALL_DAY).still);
    const far = Math.max(...at.map((p) => Math.hypot(p.x, p.z))), top = Math.max(...at.map((p) => p.y));
    expect([far < STAGE_COLUMN.r, Math.round(far * 100) / 100]).toEqual([true, 10.85]);
    // The geometry is in 32-bit floats.
    expect([top <= STAGE_COLUMN.top - SHELF_Y + 1e-6, top]).toEqual([true, expect.closeTo(STAGE_COLUMN.top - SHELF_Y, 5)]);
    // The roof's stage, as main has it: the stacks' outer corners and the roof's top.
    const roof = corners(stageFor().still);
    expect([Math.round(Math.max(...roof.map((p) => Math.hypot(p.x, p.z))) * 100) / 100, Math.max(...roof.map((p) => p.y))]).toEqual([10.91, expect.closeTo(STAGE_COLUMN.top - SHELF_Y, 5)]);
  });

  it("stands behind the band, with no PA stack at either side and no roof behind the rig's bridge: nothing under the roof's height outside the platform's foot stands forward of 2.5 m behind its middle, and nothing over the band but the bridge, the roof's front 2.5 m", () => {
    const at = corners(stageFor(WALL_DAY).still);
    // The platform's foot is 9.5 m out (stage.js), its corners there to the float's last place. Over it at the roof's height, 7.95 m up
    // and more, the bridge's ends reach out as the roof's corners do.
    expect(at.filter((p) => Math.hypot(p.x, p.z) > 9.5 + 1e-6 && p.z > -2.5 && p.y < 7.9)).toEqual([]);
    // Over the band, where the roof stood, the sky: looking straight down on the floor between the bridge and the wall, the first thing
    // met is the floor, where on the roof's stage it is the roof; over the bridge's 2.5 m, it is the bridge's top, the roof's height.
    const down = (date: string | undefined, x: number, z: number) => {
      const { built, still } = stageFor(date), ray = new THREE.Raycaster();
      ray.set(new THREE.Vector3(x, 30, z).applyMatrix4(built.group.matrixWorld), new THREE.Vector3(0, -1, 0));
      return 30 - ray.intersectObject(still)[0].distance;
    };
    for (let x = -7; x <= 7; x += 1) for (let z = -3.5; z <= 3.5; z += 1) {
      expect([x, z, down(WALL_DAY, x, z)]).toEqual([x, z, expect.closeTo(z < 2 ? 1.2 : 8.45, 5)]);
      expect([x, z, down(undefined, x, z)]).toEqual([x, z, expect.closeTo(8.45, 5)]);
    }
    // The roof's stage has its stacks, as main has.
    const roof = corners(stageFor().still);
    expect(roof.filter((p) => Math.hypot(p.x, p.z) > 9.5 + 1e-6 && p.z > -2.5 && p.y < 7.9).length).toBeGreaterThan(0);
  }, 60_000);

  it("hangs every lamp of the rig under the roof's front edge, as the roof's stage does: straight over each, within 0.1 m, is the underside of the still mesh", () => {
    for (const date of [undefined, WALL_DAY]) {
      const { built, still } = stageFor(date), rig = built.rig.mesh, m = new THREE.Matrix4(), ray = new THREE.Raycaster();
      const lamps = Array.from({ length: rig.count }, (_, k) => { rig.getMatrixAt(k, m); return new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(built.group.matrixWorld); });
      expect(lamps).toHaveLength(8);
      for (const lamp of lamps) {
        ray.set(lamp, new THREE.Vector3(0, 1, 0));
        const hit = ray.intersectObject(still)[0];
        expect([date, hit !== undefined && hit.distance < 0.1]).toEqual([date, true]);
      }
    }
  });

  // The panel's light show and the band's outlines against it are what the flash bar and the outlines' gates were measured on: the Wall
  // stands round the panel, and no part of it in front of what the roof's stage shows of it.
  it("shows exactly the light panel that the roof's stage shows, from every camera of the shoot: the rig's bridge, the roof's front, hides the panel's top from the hill as the roof does, so no strip of it shows over the bridge, and no corner of it past the bridge's end", () => {
    for (const cam of [...CAMERAS, ...FLASH_CAMERAS]) {
      const roof = stageFrom(cam).shows, wall = stageFrom(cam, WALL_DAY).shows;
      let hidden = 0, roofs = 0, more = 0;
      for (let o = 0; o < roof.length; o++) {
        if (roof[o] === STAGE_PANEL) roofs++;
        if (roof[o] === STAGE_PANEL && wall[o] !== STAGE_PANEL) hidden++;
        if (wall[o] === STAGE_PANEL && roof[o] !== STAGE_PANEL) more++;
      }
      // Over a beam half a metre deep, 13 to 30 % more showed from the hill, as a strip along the panel's top; over a bridge 16.6 m wide,
      // a column of 6 pixels by the right tower from among the people, where the panel's top corner showed past the bridge's end.
      expect([cam.name, roofs > 0, hidden, more]).toEqual([cam.name, true, 0, 0]);
    }
  }, 60_000);

  // The Wall reads as the Wall by its skyline, stepped up to the middle, and by cabinets that can be counted: seams a shade lighter
  // between them and speakers a shade darker on their faces. Read here by rays toward the Wall, as the crowd faces it.
  it("stacks cabinets that can be counted, stepped up to a cluster in the middle: up each column's front a ray meets each cabinet's dark middle, framed by the seam's shade, and then the sky, and on each cabinet two speakers in the speaker's shade", () => {
    const { built, still } = stageFor(WALL_DAY), colour = still.geometry!.getAttribute("color"), ray = new THREE.Raycaster();
    const key = (r: number, g: number, b: number) => [r, g, b].map((v) => v.toFixed(5)).join(" ");
    const shade: Record<string, string> = {};
    for (const [name, hex] of [["dark", 0x1a1816], ["seam", 0x2e2a26], ["speaker", 0x0b0a09]] as const) { const c = new THREE.Color(hex); shade[key(c.r, c.g, c.b)] = name; }
    // What a ray from `back` m in front of the point (x, y, z) of the stage's frame, toward it along (dx, dz), meets first within
    // 0.1 m past it: from a centimetre out, a cabinet's face; from further, a speaker. A triangle is read by its first corner's colour:
    // the face's frame by its edge, the seam's shade, and its middle by the dark.
    const meets = (x: number, y: number, z: number, dx: number, dz: number, back = 0.01) => {
      const from = new THREE.Vector3(x + back * dx, y, z + back * dz).applyMatrix4(built.group.matrixWorld);
      ray.set(from, new THREE.Vector3(-dx, 0, -dz).transformDirection(built.group.matrixWorld));
      ray.far = back + 0.1;
      const hit = ray.intersectObject(still)[0] as unknown as { face: { a: number } } | undefined;
      return hit ? shade[key(colour.getX(hit.face.a), colour.getY(hit.face.a), colour.getZ(hit.face.a))] ?? "other" : "sky";
    };
    // Up a column's front from y0, 1 cm a step: the runs of what the rays meet, as [what, from, to].
    const runs = (x: number, z: number, dx: number, dz: number, y0: number) => {
      const out: [string, number, number][] = [];
      for (let y = y0 + 0.005; y < 9.5; y += 0.01) {
        const what = meets(x, y, z, dx, dz);
        if (out.at(-1)?.[0] === what) out.at(-1)![2] = y; else out.push([what, y, y]);
      }
      return out;
    };
    // A column read: its cabinets, each a run of the dark framed by the seam's shade, one run of it between each two, then the sky; and
    // its top.
    const read = (r: [string, number, number][]) => {
      expect(r.at(-1)![0]).toBe("sky");
      const body = r.slice(0, -1);
      body.forEach(([what], k) => expect(what).toBe(k % 2 === 0 ? "seam" : "dark"));
      expect(body.length % 2).toBe(1);
      return { cabinets: (body.length - 1) / 2, top: Math.round(body.at(-1)![2] * 100) / 100 };
    };
    // Above the panel: the twenty columns, 0.805 m apart, their fronts 4.1 m behind the stage's middle (stage.js TOP_ROWS and the rest),
    // read up their middles from just over the panel's top.
    const top = Array.from({ length: 20 }, (_, c) => read(runs(0.805 * (c - 9.5), -4.1 - 0.001, 0, 1, 6.25)));
    expect(top.map((t) => t.cabinets)).toEqual([2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2]);
    // The skyline steps up from each side to the middle, by four heights, and the middle reaches the stage column's top.
    const tops = top.map((t) => t.top);
    expect([...new Set(tops)].length).toBe(4);
    expect(tops).toEqual([...tops].reverse());
    for (let c = 1; c < 10; c++) expect(tops[c]).toBeGreaterThanOrEqual(tops[c - 1]);
    expect(Math.max(...tops)).toBeCloseTo(STAGE_COLUMN.top - SHELF_Y, 1);
    // On each cabinet's front, a quarter of its width either side of its middle and at its half height, a speaker.
    top.forEach((t, c) => { for (let k = 0; k < t.cabinets; k++) for (const i of [-1, 1]) expect([c, k, i, meets(0.805 * (c - 9.5) + (i * 0.805) / 4, 6.25 + 0.44 * (k + 0.5), -4.1, 0, 1, 0.5)]).toEqual([c, k, i, "speaker"]); });
    // At each end, the bass's two columns, 1.1 m wide, from the panel's edge 8.05 m out, turned 0.61 rad toward the crowd: the inner as
    // high as the top's outer columns and the outer a cabinet lower, so the skyline steps down at the ends too.
    for (const side of [-1, 1]) {
      const turn = -side * 0.61, dx = Math.sin(turn), dz = Math.cos(turn);
      const ends = [0, 1].map((c) => {
        const along = side * 1.1 * (c + 0.5);
        return read(runs(side * 8.05 + along * Math.cos(turn), -4.1 - along * Math.sin(turn), dx, dz, 0));
      });
      expect([side, ends.map((e) => e.cabinets)]).toEqual([side, [9, 8]]);
      expect([ends[0].top, ends[1].top < ends[0].top - 0.5]).toEqual([expect.closeTo(tops[0], 1), true]);
    }
  }, 60_000);

  // A speaker is a disc on its cabinet's face. One that spilled past the face's edge, or over the face's other speaker, would read
  // as a smear and not as two speakers to a cabinet. Read from the still mesh's own triangles, by their shades.
  it("sets two speakers on every cabinet's face, each inside the face's edges, and no two speakers overlapping", () => {
    const { still } = stageFor(WALL_DAY), at = corners(still), place = still.geometry!.getAttribute("position"), colour = still.geometry!.getAttribute("color");
    const shade = (hex: number) => {
      const c = new THREE.Color(hex);
      return (i: number) => Math.abs(colour.getX(i) - c.r) + Math.abs(colour.getY(i) - c.g) + Math.abs(colour.getZ(i) - c.b) < 1e-5;
    };
    const speaker = shade(0x0b0a09), seam = shade(0x2e2a26);
    const P = (i: number) => new THREE.Vector3(at[i].x, at[i].y, at[i].z);
    // A corner's place as the mesh holds it, so that the corners two triangles share have one key.
    const key = (i: number) => [place.getX(i), place.getY(i), place.getZ(i)].join(" ");
    // Triangles (by their first corner's index) joined into groups by the corners they share, of those that `shares` picks.
    const groups = (tris: number[], shares: (i: number) => boolean) => {
      const parent = new Map(tris.map((t) => [t, t])), seen = new Map<string, number>();
      const root = (t: number): number => (parent.get(t) === t ? t : root(parent.get(t)!));
      for (const t of tris) for (const i of [t, t + 1, t + 2]) if (shares(i)) {
        const k = key(i);
        if (seen.has(k)) parent.set(root(t), root(seen.get(k)!)); else seen.set(k, t);
      }
      const out = new Map<number, number[]>();
      for (const t of tris) out.set(root(t), [...(out.get(root(t)) ?? []), t]);
      return [...out.values()];
    };
    const triangles = Array.from({ length: place.count / 3 }, (_, k) => 3 * k), corner = (tris: number[]) => tris.flatMap((t) => [t, t + 1, t + 2]);
    // The speakers: their triangles all in the speaker's shade, each disc's sharing its middle and its rim.
    const discs = groups(triangles.filter((t) => [t, t + 1, t + 2].every(speaker)), () => true).map((tris) => {
      const counts = new Map<string, number>();
      for (const i of corner(tris)) counts.set(key(i), (counts.get(key(i)) ?? 0) + 1);
      const middle = P(corner(tris).find((i) => counts.get(key(i)) === tris.length)!);
      const rim = corner(tris).map(P).filter((p) => p.distanceTo(middle) > 1e-6);
      const [a, b, c] = [tris[0], tris[0] + 1, tris[0] + 2].map(P);
      return { middle, rim, r: Math.max(...rim.map((p) => p.distanceTo(middle))), normal: b.clone().sub(a).cross(c.clone().sub(a)).normalize() };
    });
    // The faces: their frames' triangles, each with a corner in the seam's shade at the face's edge and one in the dark inside it,
    // joined by the inner corners, which no two faces share. A face is the rectangle of its four edge corners.
    const faces = groups(triangles.filter((t) => [t, t + 1, t + 2].some(seam) && ![t, t + 1, t + 2].every(seam)), (i) => !seam(i)).map((tris) => {
      const edge = [...new Map(corner(tris).filter(seam).map((i) => [key(i), P(i)])).values()];
      const middle = edge.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(edge.length);
      const low = edge.filter((p) => Math.abs(p.y - Math.min(...edge.map((q) => q.y))) < 1e-6);
      const across = low[1].clone().sub(low[0]).setY(0), up = new THREE.Vector3(0, 1, 0);
      return { edge, middle, across: across.clone().normalize(), up, normal: across.clone().cross(up).normalize(), w: across.length() / 2, h: (Math.max(...edge.map((q) => q.y)) - Math.min(...edge.map((q) => q.y))) / 2 };
    });
    expect([faces.length, faces.every((f) => f.edge.length === 4), discs.length]).toEqual([100, true, 200]);
    const inside = (f: (typeof faces)[number], p: THREE.Vector3) => Math.abs(p.clone().sub(f.middle).dot(f.across)) <= f.w + 1e-6 && Math.abs(p.clone().sub(f.middle).dot(f.up)) <= f.h + 1e-6;
    const on = new Map<number, number>();
    for (const [d, disc] of discs.entries()) {
      // Its face: parallel to it, just behind it, and round its middle.
      const its = faces.flatMap((f, k) => {
        const off = Math.abs(disc.middle.clone().sub(f.middle).dot(f.normal));
        return Math.abs(disc.normal.dot(f.normal)) > 0.9999 && off > 0.001 && off < 0.05 && inside(f, disc.middle) ? [k] : [];
      });
      expect([d, its.length]).toEqual([d, 1]);
      on.set(its[0], (on.get(its[0]) ?? 0) + 1);
      expect([d, disc.rim.every((p) => inside(faces[its[0]], p))]).toEqual([d, true]);
    }
    expect([on.size, [...on.values()].every((n) => n === 2)]).toEqual([100, true]);
    for (let a = 0; a < discs.length; a++) for (let b = a + 1; b < discs.length; b++) {
      expect([a, b, discs[a].middle.distanceTo(discs[b].middle) >= discs[a].r + discs[b].r]).toEqual([a, b, true]);
    }
  });

  // The rig's lamps hang under the bridge as under the roof's front edge, and the panel's top corners hide behind its ends as behind
  // the roof's: the bridge is the roof's front, as wide as the roof, read off the roof's stage itself.
  it("makes the rig's bridge the roof's front: the roof's width, 18 m, from the same edges, and 2.5 m of its depth from the same front edge", () => {
    // What stands at the roof's height over the platform's front, 1.5 m and more toward the crowd: its ends, its back and its front.
    const front = (date?: string) => {
      const at = corners(stageFor(date).still).filter((p) => p.y > 7.9 && p.z > 1.5), xs = at.map((p) => p.x), zs = at.map((p) => p.z);
      return { left: Math.min(...xs), right: Math.max(...xs), back: Math.min(...zs), edge: Math.max(...zs) };
    };
    const roof = front(), wall = front(WALL_DAY);
    expect(roof.right - roof.left).toBeCloseTo(18, 5);
    expect([wall.left, wall.right, wall.edge]).toEqual([expect.closeTo(roof.left, 5), expect.closeTo(roof.right, 5), expect.closeTo(roof.edge, 5)]);
    expect(wall.edge - wall.back).toBeCloseTo(2.5, 5);
  });

  // Nothing lit is new on the Wall: what is lit is the roof's stage's own, and the Wall is the stage's dark. What it changes is what
  // the lit parts are seen against, and the stage light no longer falls on a roof's underside; so its light was counted by render
  // (scripts/flash) against the roof's stage with the same band: in Drums its worst blocks read as the roof's, at the same place and frames.
  it("changes nothing lit: the panel, the stage light and the rig are the roof's stage's, and the Wall's still parts are the stage's own dark, wood and stone and two shades of the dark, the seams' a shade lighter and the speakers' a shade darker, all of them black to the outline gates, in the one still mesh, which glows nowhere", () => {
    // The roof's stage, with no date; and the hall's on the last show before the Wall, whose line-up is the Wall's day's, and whose
    // group is the roof's stage's, object for object (the hall's test below).
    const roof = stageFor(), wall = stageFor(WALL_DAY), hall = stageFor("1974-02-24");
    expect(lineupOn("1974-02-24").roles).toEqual(lineupOn(WALL_DAY).roles);
    for (const key of ["position", "rotation", "scale"] as const) {
      expect(wall.built.panel[key].toArray()).toEqual(roof.built.panel[key].toArray());
      expect(wall.built.light[key].toArray()).toEqual(roof.built.light[key].toArray());
      expect(wall.built.rig.mesh[key].toArray()).toEqual(roof.built.rig.mesh[key].toArray());
    }
    expect(wall.built.panel.geometry.parameters).toEqual(roof.built.panel.geometry.parameters);
    expect([wall.built.light.color.getHex(), wall.built.light.intensity, wall.built.light.distance, wall.built.light.decay]).toEqual([roof.built.light.color.getHex(), roof.built.light.intensity, roof.built.light.distance, roof.built.light.decay]);
    expect(Array.from(wall.built.rig.mesh.instanceMatrix.array)).toEqual(Array.from(roof.built.rig.mesh.instanceMatrix.array));
    expect([wall.built.rig.mesh.material.vertexShader, wall.built.rig.mesh.material.fragmentShader]).toEqual([roof.built.rig.mesh.material.vertexShader, roof.built.rig.mesh.material.fragmentShader]);
    // One still mesh each, Lambert and glowing nowhere, in the colours of the roof's stage's own still parts and two more: the seams
    // between cabinets a shade lighter than the stage's dark and the speakers a shade darker, each with no channel at 0.05 or over, so
    // that the outline gates draw them as the stage's black (band-outline.ts), as they draw the dark.
    const colours = (still: Obj) => {
      const c = still.geometry!.getAttribute("color"), out = new Set<string>();
      for (let i = 0; i < c.count; i++) out.add([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(5)).join(" "));
      return out;
    };
    expect([wall.stills.length, roof.stills.length]).toEqual([1, 1]);
    expect([wall.still.material!.type, wall.still.material!.emissive!.getHex()]).toEqual(["MeshLambertMaterial", 0]);
    const key = (c: THREE.Color) => [c.r, c.g, c.b].map((v) => v.toFixed(5)).join(" ");
    const [dark, seam, speaker] = [0x1a1816, 0x2e2a26, 0x0b0a09].map((hex) => new THREE.Color(hex));
    const roofs = colours(roof.still);
    expect(roofs.has(key(dark))).toBe(true);
    expect([...colours(wall.still)].filter((c) => !roofs.has(c)).sort()).toEqual([key(seam), key(speaker)].sort());
    expect([Math.max(seam.r, seam.g, seam.b) < 0.05, seam.r > dark.r, speaker.r < dark.r]).toEqual([true, true, true]);
    // And nothing else of the stage's group is new: the same objects, of every kind, each with the same material, in the same order.
    expect(objects(wall.built)).toEqual(objects(hall.built));
  });

  // The stage's draw calls are those of the roof's stage (the still mesh is one, merged by landmarks.js mergeStill): what it adds is
  // triangles, on every tier alike, the stage being built the same on each.
  it("costs no draw call, and 2,864 triangles more than the roof's stage: the still mesh is one, of 3,000 triangles to the roof's 136, of which 1,600 are the speakers' discs and 1,000 the cabinets' faces, of 100 cabinets", () => {
    const triangles = (date?: string) => stageFor(date).still.geometry!.getAttribute("position").count / 3;
    expect([triangles(), triangles(WALL_DAY)]).toEqual([136, 3000]);
  });
});

// Every object in a stage's group, in order: its kind, as three names it (a group, a mesh, an instanced mesh, a line, points, a sprite,
// a light and the rest), and its material's where it has one; so that nothing of any kind, drawn, lit or neither, joins a stage unseen.
function objects(built: { group: Obj }) {
  const out: string[] = [];
  built.group.traverse((o: Obj) => out.push(o.material ? `${o.type} ${o.material.type}` : o.type));
  return out;
}
// The stage's own objects in its group, as objects() lists them, with the band's left out: its players' frames, its still mesh and its
// limbs' mesh, which band.js adds to the group as the line-up stands (buildBand), whatever the stage.
function stageObjects(built: { group: Obj; band: { players: { g: Obj }[]; still: Obj; limbs: Obj } }) {
  const band = new Set<Obj>([...built.band.players.map((p) => p.g), built.band.still, built.band.limbs]), out: string[] = [];
  for (const child of built.group.children) if (!band.has(child)) child.traverse((o: Obj) => out.push(o.material ? `${o.type} ${o.material.type}` : o.type));
  return out;
}

// The arena's stage's and the stadium's: each hangs the rig's lamps from its truss, shows the light panel as the roof's stage does,
// stands the backline at the wings and lights nothing new (the tests of each below).

function clampsOverLamps(date: string) {
  const { built, still } = stageFor(date), roof = stageFor(), rig = built.rig.mesh, m = new THREE.Matrix4(), ray = new THREE.Raycaster();
  expect(Array.from(rig.instanceMatrix.array)).toEqual(Array.from(roof.built.rig.mesh.instanceMatrix.array));
  const colour = still.geometry!.getAttribute("color"), grey = new THREE.Color(0x6a665f);
  const isGrey = (a: number) => Math.abs(colour.getX(a) - grey.r) + Math.abs(colour.getY(a) - grey.g) + Math.abs(colour.getZ(a) - grey.b) < 1e-5;
  // The lamps in the stage's own frame, and a ray up from a point of that frame: the distance and the first corner of what it meets.
  const lamps = Array.from({ length: rig.count }, (_, k) => { rig.getMatrixAt(k, m); return new THREE.Vector3().setFromMatrixPosition(m); });
  expect(lamps).toHaveLength(8);
  const up = (p: THREE.Vector3) => {
    ray.set(p.clone().applyMatrix4(built.group.matrixWorld), new THREE.Vector3(0, 1, 0));
    return ray.intersectObject(still)[0] as unknown as { distance: number; face: { a: number } } | undefined;
  };
  const clamp = (lamp: THREE.Vector3, along: THREE.Vector3) => {
    const on: number[] = [];
    for (let k = -75; k <= 75; k++) {
      const hit = up(lamp.clone().addScaledVector(along, k * 0.002));
      if (hit && Math.abs(hit.distance - 0.03) < 1e-4 && isGrey(hit.face.a)) on.push(k * 0.002);
    }
    return { from: Math.min(...on), to: Math.max(...on), runs: on.every((d, i) => i === 0 || Math.abs(d - on[i - 1] - 0.002) < 1e-9) };
  };
  for (const [k, lamp] of lamps.entries()) {
    for (const [axis, along, size] of [["x", new THREE.Vector3(1, 0, 0), 0.14], ["z", new THREE.Vector3(0, 0, 1), 0.2]] as const) {
      const { from, to, runs } = clamp(lamp, along);
      expect([k, axis, runs, Math.abs((from + to) / 2) <= 0.002, Math.abs(to - from - size) <= 0.004]).toEqual([k, axis, true, true, true]);
    }
    ray.set(lamp.clone().applyMatrix4(built.group.matrixWorld), new THREE.Vector3(0, -1, 0));
    ray.far = 7.9 - 1.2 - 0.01;
    expect([k, ray.intersectObject(still).length]).toEqual([k, 0]);
    ray.far = Infinity;
  }
}

function panelAsRoofs(date: string) {
  for (const cam of [...CAMERAS, ...FLASH_CAMERAS]) {
    const roof = stageFrom(cam).shows, other = stageFrom(cam, date).shows;
    let hidden = 0, roofs = 0, more = 0;
    for (let o = 0; o < roof.length; o++) {
      if (roof[o] === STAGE_PANEL) roofs++;
      if (roof[o] === STAGE_PANEL && other[o] !== STAGE_PANEL) hidden++;
      if (other[o] === STAGE_PANEL && roof[o] !== STAGE_PANEL) more++;
    }
    expect([cam.name, roofs > 0, hidden, more]).toEqual([cam.name, true, 0, 0]);
  }
}

function backlineAtWings(date: string) {
  const { still } = stageFor(date), at = corners(still), colour = still.geometry!.getAttribute("color");
  const grille = new THREE.Color(0x635c53);
  const tris = Array.from({ length: at.length / 3 }, (_, k) => 3 * k).filter((t) => [t, t + 1, t + 2].some((i) => Math.abs(colour.getX(i) - grille.r) + Math.abs(colour.getY(i) - grille.g) + Math.abs(colour.getZ(i) - grille.b) < 1e-5));
  // Each grille is the middle of one face, eight triangles of its frame and two of its middle; the faces stand apart.
  const middles: THREE.Vector3[] = [];
  for (let k = 0; k < tris.length; k += 10) {
    const ps = tris.slice(k, k + 10).flatMap((t) => [t, t + 1, t + 2]).map((i) => new THREE.Vector3(at[i].x, at[i].y, at[i].z));
    const [a, b, c] = ps, normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), middle = ps.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(ps.length);
    middles.push(middle);
    const side = Math.sign(middle.x);
    expect([k, normal.x * side < -0.8, normal.z > 0.2, Math.abs(normal.y) < 1e-5, Math.min(...ps.map((p) => p.y)) > 1.2]).toEqual([k, true, true, true, true]);
  }
  expect([tris.length, middles.filter((m) => m.x < -7).length, middles.filter((m) => m.x > 7).length]).toEqual([30, 2, 1]);
  // Behind the front line of the players who play through them, at the wings: the guitars' and the bass's places are 5.98 and 3.76 m
  // and 3.7 m out from the middle (band.js STAGING).
  expect(middles.every((m) => Math.abs(m.x) > 7.5 && m.z < 1)).toBe(true);
}

function nothingLit(date: string, day?: string, shades = [0x1a1816, 0x6b4e2e, 0x8e8a82, 0x6a665f, 0x635c53, 0x2e2a26, 0x0b0a09]) {
  // The roof's stage, with no date, whose band is the six of 1979 to 1990 (band.js SIX); and, where `date`'s line-up is another, a
  // day `day` of another stage whose line-up is `date`'s, against which the whole group is held, the band's objects with the rest.
  const roof = stageFor(), other = stageFor(date), same = day ? stageFor(day) : roof;
  expect([day === undefined || stageOn(day).stage !== stageOn(date).stage, lineupOn(date).roles]).toEqual([true, day ? lineupOn(day).roles : SIX]);
  for (const key of ["position", "rotation", "scale"] as const) {
    expect(other.built.panel[key].toArray()).toEqual(roof.built.panel[key].toArray());
    expect(other.built.light[key].toArray()).toEqual(roof.built.light[key].toArray());
    expect(other.built.rig.mesh[key].toArray()).toEqual(roof.built.rig.mesh[key].toArray());
  }
  expect(other.built.panel.geometry.parameters).toEqual(roof.built.panel.geometry.parameters);
  expect([other.built.light.color.getHex(), other.built.light.intensity, other.built.light.distance, other.built.light.decay]).toEqual([roof.built.light.color.getHex(), roof.built.light.intensity, roof.built.light.distance, roof.built.light.decay]);
  expect([other.built.rig.mesh.material.vertexShader, other.built.rig.mesh.material.fragmentShader]).toEqual([roof.built.rig.mesh.material.vertexShader, roof.built.rig.mesh.material.fragmentShader]);
  const colours = (still: Obj) => {
    const c = still.geometry!.getAttribute("color"), out = new Set<string>();
    for (let i = 0; i < c.count; i++) out.add([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(5)).join(" "));
    return out;
  };
  expect([other.stills.length, roof.stills.length]).toEqual([1, 1]);
  expect([other.still.material!.type, other.still.material!.emissive!.getHex()]).toEqual(["MeshLambertMaterial", 0]);
  const key = (hex: number) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b].map((v) => v.toFixed(5)).join(" "); };
  const roofs = colours(roof.still), others = colours(other.still);
  expect([...roofs].sort()).toEqual([0x1a1816, 0x6b4e2e, 0x8e8a82].map(key).sort());
  expect([...others].sort()).toEqual(shades.map(key).sort());
  // The stage's own objects are the roof's stage's, of every kind, each with the same material, in the same order; and the whole
  // group's are those of the other stage with the same line-up.
  expect(stageObjects(other.built)).toEqual(stageObjects(roof.built));
  expect(objects(other.built)).toEqual(objects(same.built));
}

// A stage's PA, read from the still mesh's own triangles by their shades: the cabinets' faces, each framed by the seams' shade (or
// `frame`'s), and the speakers on them, each in the speakers' shade at least at its middle.
function paOf(still: Obj, frame = 0x2e2a26) {
  const at = corners(still), place = still.geometry!.getAttribute("position"), colour = still.geometry!.getAttribute("color");
  const shade = (hex: number) => {
    const c = new THREE.Color(hex);
    return (i: number) => Math.abs(colour.getX(i) - c.r) + Math.abs(colour.getY(i) - c.g) + Math.abs(colour.getZ(i) - c.b) < 1e-5;
  };
  const speaker = shade(0x0b0a09), seam = shade(frame);
  const P = (i: number) => new THREE.Vector3(at[i].x, at[i].y, at[i].z);
  const key = (i: number) => [place.getX(i), place.getY(i), place.getZ(i)].join(" ");
  const groups = (tris: number[], shares: (i: number) => boolean) => {
    const parent = new Map(tris.map((t) => [t, t])), seen = new Map<string, number>();
    const root = (t: number): number => (parent.get(t) === t ? t : root(parent.get(t)!));
    for (const t of tris) for (const i of [t, t + 1, t + 2]) if (shares(i)) {
      const k = key(i);
      if (seen.has(k)) parent.set(root(t), root(seen.get(k)!)); else seen.set(k, t);
    }
    const out = new Map<number, number[]>();
    for (const t of tris) out.set(root(t), [...(out.get(root(t)) ?? []), t]);
    return [...out.values()];
  };
  const triangles = Array.from({ length: place.count / 3 }, (_, k) => 3 * k), corner = (tris: number[]) => tris.flatMap((t) => [t, t + 1, t + 2]);
  const unique = (tris: number[]) => [...new Map(corner(tris).map((i) => [key(i), P(i)])).values()];
  const mean = (ps: THREE.Vector3[]) => ps.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(ps.length);
  // The faces: their frames' triangles, joined by their inner corners, each with its normal (the way its triangles wind), its axes,
  // across (level) and up, and its half width and height.
  const faces = groups(triangles.filter((t) => [t, t + 1, t + 2].some(seam) && ![t, t + 1, t + 2].every(seam) && ![t, t + 1, t + 2].some(speaker)), (i) => !seam(i)).map((tris) => {
    const edge = [...new Map(corner(tris).filter(seam).map((i) => [key(i), P(i)])).values()], middle = mean(edge);
    const [a, b, c] = [tris[0], tris[0] + 1, tris[0] + 2].map(P), normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const across = new THREE.Vector3(0, 1, 0).cross(normal).normalize(), up = normal.clone().cross(across).normalize();
    const w = Math.max(...edge.map((p) => Math.abs(p.clone().sub(middle).dot(across)))), h = Math.max(...edge.map((p) => Math.abs(p.clone().sub(middle).dot(up))));
    const inner = [...new Map(corner(tris).filter((i) => !seam(i)).map((i) => [key(i), P(i)])).values()];
    const framed = inner.every((p) => Math.abs(p.clone().sub(middle).dot(across)) < w - 1e-6 && Math.abs(p.clone().sub(middle).dot(up)) < h - 1e-6);
    return { edge, middle, normal, across, up, w, h, framed };
  }).filter((f) => f.framed);
  const speakers = groups(triangles.filter((t) => [t, t + 1, t + 2].some(speaker)), () => true).map((tris) => ({ n: tris.length, middle: mean(unique(tris)), rim: unique(tris), corners: corner(tris) }));
  const inside = (f: (typeof faces)[number], p: THREE.Vector3) => Math.abs(p.clone().sub(f.middle).dot(f.across)) <= f.w + 1e-6 && Math.abs(p.clone().sub(f.middle).dot(f.up)) <= f.h + 1e-6;
  return { faces, speakers, inside };
}

// A still part as a solid, convex as each of the stage's is, in the stage's frame: its corners; the ways a plane may face that parts it
// from another solid, its faces' normals and, a flat part's, its edges' in its plane; its edges' ways; its bounds; what it is, read
// from its shape and its shade; and of a box, whether a point is in it. A tube is a box of the truss's grey whose two lesser sides are
// equal and its length more than twice them (a standard, a ledger, a brace, a chord or a web of the truss): its ends are the middles
// of its end faces. A clamp is a box of the truss's grey 0.14 by 0.08 by 0.2 m; a post, the posts' stone 0.6 by 8 by 0.6 m (stage.js
// posts); a core, any other box of the posts' stone; the rig's bridge, a box of the dark 18 m long and 0.5 m high; the truss's floor,
// a box of the dark 19.8 m long and 4 cm high; the roof, a box of the dark 19.8 m long and more than 40 cm high (its slab); the back
// wall, one 18 m long and 7 m high; and the platform, the one cylinder.
type Solid = { name: string; kind: string; corners: THREE.Vector3[]; normals: THREE.Vector3[]; edges: THREE.Vector3[]; bounds: THREE.Box3; ends: THREE.Vector3[]; upright: boolean; holds: (p: THREE.Vector3) => boolean };
function solidOf(part: Part): Solid {
  part.updateMatrix();
  const geo = part.geometry, at = geo.getAttribute("position"), M = part.matrix, inverse = M.clone().invert();
  const P = (i: number) => new THREE.Vector3(at.getX(i), at.getY(i), at.getZ(i)).applyMatrix4(M);
  const corners = [...new Map(Array.from({ length: at.count }, (_, i) => P(i)).map((p) => [p.toArray().map((v: number) => v.toFixed(6)).join(" "), p])).values()];
  const ways = (list: THREE.Vector3[], v: THREE.Vector3) => {
    if (v.lengthSq() < 1e-12) return;
    v.normalize();
    if (!list.some((u) => Math.abs(Math.abs(u.dot(v)) - 1) < 1e-9)) list.push(v);
  };
  const index = geo.index ? Array.from(geo.index.array) : Array.from({ length: at.count }, (_, i) => i), normals: THREE.Vector3[] = [], edges: THREE.Vector3[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]].map(P);
    ways(normals, b.clone().sub(a).cross(c.clone().sub(a)));
    for (const [p, q] of [[a, b], [b, c], [c, a]]) ways(edges, q.clone().sub(p));
  }
  if (normals.length === 1) for (const e of edges) ways(normals, normals[0].clone().cross(e));
  const box = geo.type === "BoxGeometry", { width = 0, height = 0, depth = 0 } = (geo.parameters ?? {}) as Record<string, number>;
  const size = [width, height, depth], [s0, s1, s2] = [...size].sort((a, b) => a - b), hex = part.material.color?.getHex();
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  const kind = geo.type === "CylinderGeometry" ? "platform"
    : !box ? "part"
    : hex === 0x6a665f && near(s0, s1) && s2 > 2 * s1 ? "tube"
    : hex === 0x6a665f && near(width, 0.14) && near(height, 0.08) && near(depth, 0.2) ? "clamp"
    : hex === 0x8e8a82 && near(width, 0.6) && near(height, 8) && near(depth, 0.6) ? "post"
    : hex === 0x8e8a82 ? "core"
    : hex === 0x1a1816 && near(width, 18) && near(height, 0.5) ? "bridge"
    : hex === 0x1a1816 && near(width, 19.6) && near(height, 0.5) ? "slab"
    : hex === 0x1a1816 && near(width, 19.8) && near(height, 0.04) ? "truss floor"
    : hex === 0x1a1816 && near(width, 19.8) && height > 0.4 ? "roof"
    : hex === 0x1a1816 && near(width, 18) && near(height, 7) ? "back wall"
    : "part";
  const middle = new THREE.Vector3().setFromMatrixPosition(M), long = size.indexOf(s2), axis = new THREE.Vector3().setFromMatrixColumn(M, long).normalize();
  const ends = kind === "tube" ? [-1, 1].map((k) => middle.clone().addScaledVector(axis, (k * s2) / 2)) : [];
  const holds = (p: THREE.Vector3) => { const q = p.clone().applyMatrix4(inverse); return box && Math.abs(q.x) <= width / 2 + 1e-6 && Math.abs(q.y) <= height / 2 + 1e-6 && Math.abs(q.z) <= depth / 2 + 1e-6; };
  const name = `${kind === "part" ? geo.type.replace("Geometry", "").toLowerCase() : kind}${box ? ` ${size.map((v) => v.toFixed(2)).join(" × ")}` : ""} at (${middle.toArray().map((v: number) => v.toFixed(2)).join(", ")})`;
  return { name, kind, corners, normals, edges, bounds: new THREE.Box3().setFromPoints(corners), ends, upright: kind === "tube" && Math.abs(axis.y) > 1 - 1e-9, holds };
}
// How far two solids pass into each other: the least of their overlaps along each way a plane between them could face (each one's
// faces' normals and the ways across an edge of each); 0 or less where they touch or stand apart.
function overlap(a: Solid, b: Solid) {
  const ways = [...a.normals, ...b.normals];
  for (const e of a.edges) for (const f of b.edges) { const n = e.clone().cross(f); if (n.lengthSq() > 1e-10) ways.push(n.normalize()); }
  const span = (ps: THREE.Vector3[], n: THREE.Vector3) => { const d = ps.map((p) => p.dot(n)); return [Math.min(...d), Math.max(...d)]; };
  let least = Infinity;
  for (const n of ways) {
    const [a0, a1] = span(a.corners, n), [b0, b1] = span(b.corners, n);
    least = Math.min(least, Math.min(a1, b1) - Math.max(a0, b0));
    if (least <= 0) break;
  }
  return least;
}
// How far a part may stand into another and only touch it: a tenth of a millimetre. A part that rests on another shares a plane with
// it, a cabinet on a cabinet, an amplifier on the floor or a standard's top under the roof, and overlaps it by no more than the
// float's error.
const SEATED = 1e-4;
// The joints the stadium's parts are built to meet at, each part standing into the other: each named, and found of the two parts
// either way round.
const JOINTS: [string, (a: Solid, b: Solid, all: Solid[]) => boolean][] = [
  ["a tube's end in the tube it meets, where a clamp holds it: a ledger's or a brace's in its standard, a brace's in the ledger it leaves, a web's in its chord", (a, b) => a.kind === "tube" && b.kind === "tube" && a.ends.some(b.holds)],
  ["two tubes' ends in one standard, each clamped to it beside the other: a leg's ledgers and braces at its corners", (a, b, all) => a.kind === "tube" && b.kind === "tube" && all.some((c) => c.upright && c !== a && c !== b && a.ends.some(c.holds) && b.ends.some(c.holds))],
  ["a leg's tubes round its core, the posts' stone, which fills the post's place between them", (a, b) => a.kind === "core" && b.kind === "tube" && b.ends.every((p) => Math.abs(p.x - a.bounds.getCenter(new THREE.Vector3()).x) <= 0.3 + 1e-6 && Math.abs(p.z - a.bounds.getCenter(new THREE.Vector3()).z) <= 0.3 + 1e-6)],
  ["a clamp on the truss, through the floor between its bottom chords", (a, b) => a.kind === "clamp" && b.kind === "truss floor"],
  ["the platform's edge round the scaffold under its floor: round the legs, in the posts' places, as round the posts, and round the wings' standards, ledgers and braces at its side", (a, b) => a.kind === "platform" && (b.kind === "tube" || b.kind === "core")],
  ["the back wall's head in the roof, as on the roof's stage", (a, b) => a.kind === "back wall" && b.kind === "roof"],
];
// The joints the hall's parts are built to meet at, each part standing into the other, as the roof's stage's and the Wall's posts do and
// the arena's clamps.
const HALL_JOINTS: [string, (a: Solid, b: Solid, all: Solid[]) => boolean][] = [
  ["a post's foot in the platform's edge, as on the roof's stage", (a, b) => a.kind === "platform" && b.kind === "post"],
  ["a post's head in the rig's bridge, as on the Wall", (a, b) => a.kind === "bridge" && b.kind === "post"],
  ["a clamp's head in the rig's bridge, over each of the rig's lamps", (a, b) => a.kind === "clamp" && b.kind === "bridge"],
  ["the drape's head pipe's ends in its frame's uprights", (a, b) => a.kind === "tube" && b.kind === "tube" && b.upright && a.ends.some(b.holds)],
];
// What of a stage's still parts passes through what: every two parts that pass into each other by more than SEATED, as the joint
// they meet at (the stadium's JOINTS, or the stage's own), or, where they meet at none, named.
function throughOf(date: string, joints = JOINTS) {
  stageFor(date);
  const parts = unmerged.parts.map(solidOf), met = new Map(joints.map(([name]) => [name, 0])), loose: string[] = [];
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const [a, b] = [parts[i], parts[j]];
    if (!a.bounds.intersectsBox(b.bounds)) continue;
    const depth = overlap(a, b);
    if (depth <= SEATED) continue;
    const joint = joints.find(([, meets]) => meets(a, b, parts) || meets(b, a, parts));
    if (joint) met.set(joint[0], met.get(joint[0])! + 1);
    else loose.push(`${a.name} and ${b.name}, ${(depth * 100).toFixed(1)} cm`);
  }
  return { parts, met, loose };
}

describe("the arena's stage", () => {
  // The arena's edges are the Wall's last show and the year's turn (stage.js STAGES), and both fall between two shows of the catalog.
  it("stands on the catalog's 1,052 shows from the first after the Wall's last to Oakland on 1989-12-31, and the stadium's stage on the next, at the same hall", () => {
    const arena = catalog.filter((date) => stageOn(date).stage === "arena").sort();
    expect([arena.length, arena[0], arena.at(-1)]).toEqual([1052, "1974-12-01", "1989-12-31"]);
    const sorted = [...catalog].sort(), last = sorted.indexOf("1989-12-31"), venue = (date: string) => showCatalog.find((show) => show.date === date)!.venue;
    expect([sorted[last + 1], stageOn(sorted[last + 1]).stage, venue(sorted[last]), venue(sorted[last + 1])]).toEqual(["1990-02-25", "stadium", "Oakland-Alameda County Coliseum", "Oakland-Alameda County Coliseum"]);
    expect(sorted[sorted.indexOf("1974-12-01") - 1]).toBe("1974-10-20");
    // The line-ups of its years, the seven of 1974 to 1979 and the six of 1979 to 1990, each stand on it.
    expect([...new Set(arena.map((date) => lineupOn(date).roles.join(" ")))].sort()).toEqual(["lead rhythm bass drums drums keys", "lead rhythm bass drums drums piano voice"]);
  });

  it("stands inside the stage's column, which the walk, the camera and the crowd keep out of (ground.js STAGE_COLUMN): its furthest corner, the truss's end, 10.88 m from the stage's centre, under the 10.95 the PA stacks' 10.91 took, and its top the roof's", () => {
    const at = corners(stageFor(ARENA_DAY).still);
    const far = Math.max(...at.map((p) => Math.hypot(p.x, p.z))), top = Math.max(...at.map((p) => p.y));
    expect([far < STAGE_COLUMN.r, Math.round(far * 100) / 100]).toEqual([true, 10.88]);
    expect([top <= STAGE_COLUMN.top - SHELF_Y + 1e-6, top]).toEqual([true, expect.closeTo(STAGE_COLUMN.top - SHELF_Y, 5)]);
  });

  // The side-fills and the backline stand on the platform's floor, 1.2 m over the shelf and 9 m out to the corners of its sixteen
  // sides (stage.js FLOOR), and nothing new stands at the front of the platform where the PA stacks stood on the ground: what is new
  // under the flown PA, but for the towers in the posts' place, stands on the floor. And each of its parts rests on what is under it:
  // straight down from the middle of each of their faces that faces down, from a millimetre inside it, the first thing a ray meets
  // is within 2 mm of where it starts, the floor or the part under it (a cabinet under a cabinet, an amplifier under its head), so
  // that none floats over the floor or another part by as much as a millimetre.
  it("stands its side-fills and its backline on the platform's floor, each part resting on what is under it to the millimetre, and nothing new on the ground: every new corner under 5 m but the towers' is on or over the floor and inside its edge", () => {
    const key = (p: { x: number; y: number; z: number }) => [p.x, p.y, p.z].map((v) => v.toFixed(4)).join(" ");
    const roofs = new Set(corners(stageFor().still).map(key));
    const tower = (p: { x: number; z: number }) => Math.abs(Math.abs(p.x) - 8) <= 0.3 + 1e-6 && Math.abs(p.z - 4) <= 0.3 + 1e-6;
    const { built, still } = stageFor(ARENA_DAY), at = corners(still);
    const low = at.filter((p) => p.y < 5 && !roofs.has(key(p)) && !tower(p));
    // The floor's edge: the sixteen sides of the platform's top, their corners FLOOR_R m out at every sixteenth of a turn from +z.
    const reach = (p: { x: number; z: number }) => Math.max(...Array.from({ length: 16 }, (_, k) => { const a = ((k + 0.5) / 16) * 2 * Math.PI; return p.x * Math.sin(a) + p.z * Math.cos(a); }));
    expect(low.length).toBeGreaterThan(0);
    expect(low.filter((p) => p.y < 1.2 - 1e-6 || reach(p) > 9 * Math.cos(Math.PI / 16) + 1e-6)).toEqual([]);
    // Both wings have them.
    expect([low.some((p) => p.x < -7), low.some((p) => p.x > 7)]).toEqual([true, true]);
    // The new triangles under 5 m that face down, but the towers', which stand in the platform as the posts did.
    const P = (i: number) => new THREE.Vector3(at[i].x, at[i].y, at[i].z), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    const feet = Array.from({ length: at.length / 3 }, (_, k) => 3 * k).filter((t) => {
      const ps = [t, t + 1, t + 2].map((i) => at[i]);
      if (ps.some((p) => p.y >= 5 || tower(p)) || ps.every((p) => roofs.has(key(p)))) return false;
      const [a, b, c] = [t, t + 1, t + 2].map(P);
      return b.clone().sub(a).cross(c.clone().sub(a)).normalize().y < -0.999;
    });
    // Two to a face: a side-fill's four cabinets and an amplifier's cabinet and head, at each wing.
    expect([feet.length, feet.filter((t) => at[t].x < 0).length]).toEqual([2 * (2 * 4 + 3 * 2), 2 * (4 + 2 * 2)]);
    for (const t of feet) {
      const middle = P(t).add(P(t + 1)).add(P(t + 2)).divideScalar(3);
      ray.set(middle.clone().setY(middle.y + 0.001).applyMatrix4(built.group.matrixWorld), down);
      const hit = ray.intersectObject(still)[0];
      expect([t, middle.y.toFixed(3), hit !== undefined && hit.distance <= 0.002]).toEqual([t, middle.y.toFixed(3), true]);
    }
  });

  // The clamps, read by rays straight up from the lamps' height every 2 mm across each lamp, along the stage's x and its z: a ray
  // that meets the truss's grey 3 cm up meets a clamp. Each clamp's middle is its lamp's, to the step, and it is 14 cm wide and 20 cm
  // deep (stage.js CLAMP).
  it("hangs every lamp of the rig where the roof's stage hangs it, with a clamp of the truss's grey 3 cm straight over it, the lamp at the clamp's middle, and nothing under any lamp", () => {
    clampsOverLamps(ARENA_DAY);
  });

  // As the Wall's: the panel's light show and the band's outlines against it are what the flash bar and the outlines' gates were
  // measured on, so the arena's stage stands round the panel and nothing of it in front of what the roof's stage shows of it.
  it("shows exactly the light panel that the roof's stage shows, from every camera of the shoot and of the flash counter: the truss hides the panel's top from the hill as the roof's front does, the towers its sides as the posts do, and no side-fill, amplifier or cluster stands in front of it", () => {
    panelAsRoofs(ARENA_DAY);
  }, 60_000);

  // The PA reads as PA by its cabinets, which can be counted: each face framed by the seams' shade, and on it a horn's mouth over a
  // woofer, in the speakers' shade. Read from the still mesh's own triangles, by their shades.
  it("hangs a cluster of six PA cabinets at each side, outboard of the towers, turned down to the crowd and in to its middle, and stands four on the floor at each wing, facing across the stage to the band; and on every one's face a horn over a woofer, clear of it and inside its edges", () => {
    const { faces, speakers, inside } = paOf(stageFor(ARENA_DAY).still);
    expect([faces.length, faces.every((f) => f.edge.length === 4)]).toEqual([20, true]);
    const flown = faces.filter((f) => f.middle.y > 4), fills = faces.filter((f) => f.middle.y < 4);
    for (const side of [-1, 1]) {
      const hung = flown.filter((f) => Math.sign(f.middle.x) === side), fill = fills.filter((f) => Math.sign(f.middle.x) === side);
      expect([side, hung.length, fill.length]).toEqual([side, 6, 4]);
      // Turned down to the crowd by 0.12 rad and in by 0.15, and outboard of the tower, whose outer face is 8.3 m out.
      for (const f of hung) {
        expect([side, f.normal.x, f.normal.y, f.normal.z]).toEqual([side, expect.closeTo(-side * Math.sin(0.15) * Math.cos(0.12), 5), expect.closeTo(-Math.sin(0.12), 5), expect.closeTo(Math.cos(0.15) * Math.cos(0.12), 5)]);
        expect([side, Math.min(...f.edge.map((p) => side * p.x)) > 8.3]).toEqual([side, true]);
      }
      // Two columns of three, one under the other.
      expect([side, new Set(hung.map((f) => f.middle.y.toFixed(2))).size]).toEqual([side, 3]);
      for (const f of fill) expect([side, f.normal.x, f.normal.y, f.normal.z]).toEqual([side, expect.closeTo(-side, 5), expect.closeTo(0, 5), expect.closeTo(0, 5)]);
    }
    // The speakers, in their shade and joined by the corners they share: a horn's mouth of two triangles and a woofer of twelve.
    expect([speakers.filter((s) => s.n === 2).length, speakers.filter((s) => s.n === 12).length, speakers.length]).toEqual([20, 20, 40]);
    for (const [k, f] of faces.entries()) {
      // Its speakers: just in front of it and inside its edges.
      const on = speakers.filter((s) => { const off = s.middle.clone().sub(f.middle).dot(f.normal); return off > 0.001 && off < 0.05 && s.rim.every((p) => inside(f, p)); });
      expect([k, on.map((s) => s.n).sort((a, b) => a - b)]).toEqual([k, [2, 12]]);
      const [horn, woofer] = [on.find((s) => s.n === 2)!, on.find((s) => s.n === 12)!];
      // The horn over the woofer, clear of it.
      const up = (p: THREE.Vector3) => p.clone().sub(f.middle).dot(f.up);
      expect([k, Math.min(...horn.rim.map(up)) > Math.max(...woofer.rim.map(up)) + 0.01]).toEqual([k, true]);
    }
  });

  it("stands the backline at the wings: the lead guitar's and the bass's amplifiers at the crowd's left, where they stand, and the rhythm guitar's at its right, each a grille under a head, facing across the stage and turned to the crowd, and none in front of the band", () => {
    backlineAtWings(ARENA_DAY);
  });

  // Nothing lit is new on the arena's stage: what is lit is the roof's stage's own, and its new parts are the stage's dark, the posts'
  // stone (the towers' cores) and four shades that the stage light and the sun light as they light the rest: the truss's grey, the
  // grilles, the seams and the speakers. What changes is what the lit parts are seen against, the truss's open webs in place of the roof's front.
  it("changes nothing lit: the panel, the stage light and the rig are the roof's stage's, and the arena's still parts are the stage's own dark, wood and stone (the towers' cores, the posts' stone), the truss's grey, the grilles' and the PA's seams and speakers, in the one still mesh, which glows nowhere; and nothing else of the stage's group is new", () => {
    nothingLit(ARENA_DAY);
  });

  // The outline gates draw a still part with no channel at 0.05 or over as the stage's black, and hold the band two pixels clear of it
  // (band-outline.ts). A shade just over that line would pass the gates while it read as dark as the black: so every shade of each
  // stage is under the line or at least twice it. On the arena's stage the band stands within two pixels of the towers' stone and
  // the truss's grey (the seven of 1974 to 1979's pianist, from among the crowd, as of the post on the Wall).
  it("keeps every shade of each stage's still mesh clear of the outline gates' line for the stage's black: under 0.05 in linear light, or 0.1 and over", () => {
    for (const date of [undefined, BALLROOM_DAY, HALL_DAY, WALL_DAY, ARENA_DAY, STADIUM_DAY]) {
      const c = stageFor(date).still.geometry!.getAttribute("color"), shades = new Map<string, number>();
      for (let i = 0; i < c.count; i++) shades.set([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(5)).join(" "), Math.max(c.getX(i), c.getY(i), c.getZ(i)));
      for (const [shade, most] of shades) expect([date, shade, most < 0.05 || most >= 0.1]).toEqual([date, shade, true]);
    }
  });

  // As the Wall's: the still mesh is one (landmarks.js mergeStill), so what the arena's stage adds is triangles, on every tier alike.
  it("costs no draw call, and 3,648 triangles more than the roof's stage: the still mesh is one, of 3,784 triangles to the roof's 136", () => {
    const triangles = (date?: string) => stageFor(date).still.geometry!.getAttribute("position").count / 3;
    expect([triangles(), triangles(ARENA_DAY), triangles("1977-05-08")]).toEqual([136, 3784, 3784]);
  });
});

describe("the stadium's stage", () => {
  // The stadium's edges are the year's turn and the band's last show (stage.js STAGES): its first show of the catalog is the first after
  // the arena's last, and its last the catalog's last.
  it("stands on the catalog's 430 shows from Oakland on 1990-02-25, the first after the arena's last, to Soldier Field on 1995-07-09, the band's last, under the line-ups of its years: the six of 1979 to 1990, the seven of 1990 to 1992 and the six of 1992 to 1995", () => {
    const stadium = catalog.filter((date) => stageOn(date).stage === "stadium").sort(), sorted = [...catalog].sort();
    expect([stadium.length, stadium[0], stadium.at(-1), sorted.at(-1)]).toEqual([430, "1990-02-25", "1995-07-09", "1995-07-09"]);
    const venue = (date: string) => showCatalog.find((show) => show.date === date)!.venue;
    expect([sorted[sorted.indexOf("1990-02-25") - 1], venue("1990-02-25"), venue("1995-07-09")]).toEqual(["1989-12-31", "Oakland-Alameda County Coliseum", "Soldier Field"]);
    expect([...new Set(stadium.map((date) => lineupOn(date).from))]).toEqual(["1979-04-22", "1990-09-07", "1992-03-25"]);
    expect([...new Set(stadium.map((date) => lineupOn(date).roles.join(" ")))].sort()).toEqual(["lead rhythm bass drums drums keys", "lead rhythm bass drums drums keys piano"]);
  });

  // The column's top is the roof's stage's top already, so the roof can be broader but no higher: the scaffold reaches out to the sides.
  it("stands inside the stage's column, which the walk, the camera and the crowd keep out of (ground.js STAGE_COLUMN): its furthest corner, the outer front corner of a wing's outer front standard, 10.89 m from the stage's centre, under the 10.95, and its top the roof's stage's, which is the column's", () => {
    const at = corners(stageFor(STADIUM_DAY).still), roof = corners(stageFor().still);
    const far = Math.max(...at.map((p) => Math.hypot(p.x, p.z))), top = Math.max(...at.map((p) => p.y));
    expect([far < STAGE_COLUMN.r, Math.round(far * 100) / 100]).toEqual([true, 10.89]);
    expect([top <= STAGE_COLUMN.top - SHELF_Y + 1e-6, top, Math.max(...roof.map((p) => p.y))]).toEqual([true, expect.closeTo(STAGE_COLUMN.top - SHELF_Y, 5), expect.closeTo(STAGE_COLUMN.top - SHELF_Y, 5)]);
  });

  // The shoot's cameras and the flash counter's stand outside the column, and what the stadium adds stands beside and behind what the
  // roof's stage had: none of it is nearer any of them than the roof's stage is.
  it("comes no nearer any camera of the shoot or of the flash counter than the roof's stage does, each camera standing outside the column", () => {
    const at = corners(stageFor(STADIUM_DAY).still), roof = corners(stageFor().still);
    for (const cam of [...CAMERAS, ...FLASH_CAMERAS]) {
      const dx = cam.at[0] - STAGE[0], dz = cam.at[2] - STAGE[1];
      const c = { x: dx * Math.cos(FACING) - dz * Math.sin(FACING), y: cam.at[1] - SHELF_Y, z: dx * Math.sin(FACING) + dz * Math.cos(FACING) };
      const near = (ps: { x: number; y: number; z: number }[]) => Math.min(...ps.map((p) => Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z)));
      expect([cam.name, Math.hypot(c.x, c.z) > STAGE_COLUMN.r, near(at) >= near(roof) - 1e-6]).toEqual([cam.name, true, true]);
    }
  });

  // The wings and the subwoofers stand beside the platform, on the ground, which there is 2 to 11 cm over the shelf and rises outward;
  // the side-fills and the backline stand on the floor, as the arena's do. Each standard's foot is on the ground: every corner of the
  // truss's grey under 25 cm, but the legs', is within a centimetre of the ground under it, which rises by up to 6 mm across a
  // standard's 12 cm. And each other part rests on what is under it: straight down from the middle of each of its faces that faces
  // down, from a millimetre inside it, the first thing a ray meets is within 2 mm, the floor or the part under it; or nothing is, and
  // the face is on the ground, its corners in it or on it to 2 mm and one within 2 mm of it.
  it("stands its wings and its subwoofers on the ground and its side-fills and its backline on the floor, each part resting on what is under it, to the millimetre over the floor and on or in the ground", () => {
    const { built, still } = stageFor(STADIUM_DAY), at = corners(still), colour = still.geometry!.getAttribute("color");
    const ground = (x: number, z: number) => { const p = built.group.localToWorld(new THREE.Vector3(x, 0, z)); return height(p.x, p.z) - SHELF_Y; };
    const grey = new THREE.Color(0x6a665f), isGrey = (i: number) => Math.abs(colour.getX(i) - grey.r) + Math.abs(colour.getY(i) - grey.g) + Math.abs(colour.getZ(i) - grey.b) < 1e-5;
    const leg = (p: { x: number; z: number }) => Math.abs(Math.abs(p.x) - 8) <= 0.3 + 1e-6 && Math.abs(p.z - 4) <= 0.3 + 1e-6;
    const feet = at.filter((p, i) => isGrey(i) && p.y < 0.25 && !leg(p));
    // Twelve standards to a wing, each foot's corners its foot's two triangles' and its four sides' lower ones: 18.
    expect([feet.filter((p) => p.x < 0).length, feet.filter((p) => p.x > 0).length]).toEqual([12 * 18, 12 * 18]);
    for (const p of feet) expect([p.x.toFixed(3), p.z.toFixed(3), Math.abs(p.y - ground(p.x, p.z)) < 0.01]).toEqual([p.x.toFixed(3), p.z.toFixed(3), true]);
    // The faces under 3.5 m that face down, of the parts that are not the roof's stage's, the tubes or the legs (the flown PA's foot
    // is 3.7 m up).
    const key = (p: { x: number; y: number; z: number }) => [p.x, p.y, p.z].map((v) => v.toFixed(4)).join(" ");
    const roofs = new Set(corners(stageFor().still).map(key));
    const P = (i: number) => new THREE.Vector3(at[i].x, at[i].y, at[i].z), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    const bottoms = Array.from({ length: at.length / 3 }, (_, k) => 3 * k).filter((t) => {
      const ps = [t, t + 1, t + 2].map((i) => at[i]);
      if (ps.some((p) => p.y >= 3.5 || leg(p)) || isGrey(t) || ps.every((p) => roofs.has(key(p)))) return false;
      const [a, b, c] = [t, t + 1, t + 2].map(P);
      return b.clone().sub(a).cross(c.clone().sub(a)).normalize().y < -0.999;
    });
    // Two to a face: at each side the subwoofers' four cabinets and the side-fill's four, and the amplifiers' cabinets and heads.
    expect([bottoms.length, bottoms.filter((t) => at[t].x < 0).length]).toEqual([2 * (2 * 4 + 2 * 4 + 3 * 2), 2 * (4 + 4 + 2 * 2)]);
    const onGround: number[] = [];
    for (const t of bottoms) {
      const middle = P(t).add(P(t + 1)).add(P(t + 2)).divideScalar(3);
      ray.set(middle.clone().setY(middle.y + 0.001).applyMatrix4(built.group.matrixWorld), down);
      // What it meets over the ground: under the ground, the platform's skirt reaches out under the subwoofers.
      const hit = ray.intersectObject(still).find((h: { point: THREE.Vector3 }) => { const p = h.point.clone().applyMatrix4(built.group.matrixWorld.clone().invert()); return p.y > ground(p.x, p.z) - 1e-6; });
      if (hit) expect([t, middle.y.toFixed(3), hit.distance <= 0.002]).toEqual([t, middle.y.toFixed(3), true]);
      else onGround.push(t);
    }
    // On the ground, the subwoofers' lower row at each side, two cabinets: each foot's two triangles, one after the other in the mesh.
    expect(onGround.length).toBe(2 * 2 * 2);
    for (let k = 0; k < onGround.length; k += 2) {
      const [t, u] = [onGround[k], onGround[k + 1]], gaps = [t, t + 1, t + 2, u, u + 1, u + 2].map((i) => at[i].y - ground(at[i].x, at[i].z));
      expect([t, u - t, Math.max(...gaps) <= 0.002, Math.min(...gaps.map(Math.abs)) <= 0.002]).toEqual([t, 3, true, true]);
    }
  });

  // As the arena's: the rig's lamps hang from the truss across the roof's front, each under a clamp, and the legs stand beside them.
  it("hangs every lamp of the rig where the roof's stage hangs it, from the arena's truss across the roof's front, with a clamp of the truss's grey 3 cm straight over it, the lamp at the clamp's middle, and nothing under any lamp", () => {
    clampsOverLamps(STADIUM_DAY);
  });

  // As the Wall's and the arena's: the panel's light show and the band's outlines against it are what the flash bar and the outlines'
  // gates were measured on, so the stadium's stage stands round the panel and nothing of it in front of what the roof's stage shows.
  it("shows exactly the light panel that the roof's stage shows, from every camera of the shoot and of the flash counter: the truss hides the panel's top from the hill as the roof's front does, the legs' stone its sides as the posts' does, and no wing, flown PA, subwoofer, side-fill or amplifier stands in front of it", () => {
    panelAsRoofs(STADIUM_DAY);
  }, 60_000);

  // The scaffold reads as a scaffold by its tubes, read here by rays toward each of a wing's faces, square to it, from 2 m out: the grey
  // a ray meets where it crosses the face's plane. A wing's standards stand 8.5, 9.35 and 10.2 m out from the middle and 3 m behind
  // it, and 0.8, 1.4 and 3.6 m behind and in front (stage.js WING_X, WING_Z), and its lifts are 0.35, 2.05, 3.75, 5.45 and 7.15 m up
  // (LIFT); the roof's underside is 7.95 m up, its top 8.45, and its end 9.9 m out, and under it the top bay's braces end at 7.9 m, where
  // the legs' top ledgers are.
  it("stands a wing of scaffold at each side, from the ground to the roof, an open lattice: its twelve standards each a tube from the ground to the roof's underside and the outer ones, past the roof's end, to its top; along each bay of its four faces a ledger at each lift; across each bay between them a brace, the way it leans alternating from bay to bay and lift to lift; and the bay open either side of the brace", () => {
    const { built, still } = stageFor(STADIUM_DAY), colour = still.geometry!.getAttribute("color"), ray = new THREE.Raycaster();
    const grey = new THREE.Color(0x6a665f), isGrey = (i: number) => Math.abs(colour.getX(i) - grey.r) + Math.abs(colour.getY(i) - grey.g) + Math.abs(colour.getZ(i) - grey.b) < 1e-5;
    const ground = (x: number, z: number) => { const p = built.group.localToWorld(new THREE.Vector3(x, 0, z)); return height(p.x, p.z) - SHELF_Y; };
    // Whether a ray toward (x, y, z) along -(dx, 0, dz), from 2 m out, meets the grey within 7 cm of it, as a tube 12 cm or less across
    // whose middle is there.
    const tube = (x: number, y: number, z: number, dx: number, dz: number) => {
      ray.set(new THREE.Vector3(x + 2 * dx, y, z + 2 * dz).applyMatrix4(built.group.matrixWorld), new THREE.Vector3(-dx, 0, -dz).transformDirection(built.group.matrixWorld));
      return ray.intersectObject(still).some((hit: { distance: number; face: { a: number } }) => Math.abs(hit.distance - 2) <= 0.07 && isGrey(hit.face.a));
    };
    const XS = [8.5, 9.35, 10.2], ZS = [-3, -0.8, 1.4, 3.6], LIFTS = [0.35, 2.05, 3.75, 5.45, 7.15];
    for (const side of [-1, 1]) {
      // The standards, every 10 cm from just over the ground to just under their tops, read across the stage.
      for (const x of XS) for (const z of ZS) {
        const top = x > 9.9 ? 8.45 : 7.95;
        for (let y = ground(side * x, z) + 0.02; y < top - 0.02; y += 0.1) expect([side, x, z, y.toFixed(2), tube(side * x, y, z, side, 0)]).toEqual([side, x, z, y.toFixed(2), true]);
        expect([side, x, z, tube(side * x, top + 0.03, z, side, 0)]).toEqual([side, x, z, x > 9.9 ? false : tube(side * x, top + 0.03, z, side, 0)]);
      }
      // The faces' bays: the front's and the back's between the standards across, read from in front and from behind, and the inner
      // side's and the outer's between the standards along, read from the stage and from outside; each as [its middle, the face's
      // line, and the way to read it from].
      const bays = [
        ...[ZS[0], ZS.at(-1)!].flatMap((z) => XS.slice(1).map((x, i) => ({ u: (XS[i] + x) / 2, at: (y: number, along: number) => tube(side * along, y, z, 0, Math.sign(z)), w: x - XS[i], outer: XS[i] > 9.9 }))),
        ...[XS[0], XS.at(-1)!].flatMap((x) => ZS.slice(1).map((z, i) => ({ u: (ZS[i] + z) / 2, at: (y: number, along: number) => tube(side * x, y, along, x === XS[0] ? -side : side, 0), w: z - ZS[i], outer: x > 9.9 }))),
      ];
      expect(bays).toHaveLength(10);
      for (const [n, bay] of bays.entries()) {
        for (const [k, y0] of LIFTS.entries()) {
          // The ledger at the lift, along the bay's middle.
          expect([side, n, y0, "ledger", bay.at(y0, bay.u)]).toEqual([side, n, y0, "ledger", true]);
          // The brace across the bay, through its middle; and either side of it, a fifth of the way from the lift's ledger and from
          // the next's, nothing: the bay is open there.
          const y1 = LIFTS[k + 1] ?? (bay.outer ? 8.4 : 7.9), mid = (y0 + y1) / 2, off = 0.35 * (y1 - y0);
          expect([side, n, y0, "brace", bay.at(mid, bay.u), bay.at(mid - off, bay.u), bay.at(mid + off, bay.u)]).toEqual([side, n, y0, "brace", true, false, false]);
          // The way it leans: up from the bay's first standard (the one nearer the stage's middle across, or further back along), a
          // quarter of the way up the bay a quarter of its width from that standard; or down from it, the other way. It alternates
          // along the wing's faces, one bay after another, and from lift to lift (stage.js wing).
          const up = bay.at(y0 + 0.25 * (y1 - y0), bay.u - 0.25 * bay.w), down = bay.at(y0 + 0.25 * (y1 - y0), bay.u + 0.25 * bay.w);
          expect([side, n, y0, "leans up", up, down]).toEqual([side, n, y0, "leans up", (n + k) % 2 === 0, (n + k) % 2 !== 0]);
        }
      }
    }
  }, 60_000);

  // The PA reads as PA by its cabinets, as the arena's does: each face framed by the seams' shade, and on it a horn's mouth over a
  // woofer; a subwoofer's face has one woofer.
  it("hangs ten PA cabinets at each side under the truss's end, outboard of the legs, two columns of five, turned in to the crowd's middle and curved, the top row aimed up the hill and each row under it further down; stands four subwoofers on the ground under each, facing the crowd, and four side-fills on the floor at each wing, facing across the stage; and on every face its speakers, inside its edges", () => {
    const { faces, speakers, inside } = paOf(stageFor(STADIUM_DAY).still);
    expect([faces.length, faces.every((f) => f.edge.length === 4)]).toEqual([2 * (10 + 4 + 4), true]);
    for (const side of [-1, 1]) {
      const mine = faces.filter((f) => Math.sign(f.middle.x) === side);
      const hung = mine.filter((f) => f.middle.y > 3.5), fill = mine.filter((f) => f.middle.y > 1.2 && f.middle.y < 3.5), sub = mine.filter((f) => f.middle.y < 1.2);
      expect([side, hung.length, fill.length, sub.length]).toEqual([side, 10, 4, 4]);
      // Its rows from the top, two cabinets to each: each turned in by 0.2 rad, and down by -0.06 rad on the top row, which aims it up,
      // and 0.045 rad more on each row under it; each outboard of the leg, whose outer face is 8.3 m out, and inside the truss's end,
      // 9.9 m out.
      const rows = [...new Set(hung.map((f) => f.middle.y.toFixed(2)))].sort((a, b) => Number(b) - Number(a));
      expect([side, rows.length]).toEqual([side, 5]);
      for (const f of hung) {
        const r = rows.indexOf(f.middle.y.toFixed(2)), t = -0.06 + 0.045 * r;
        expect([side, r, f.normal.x, f.normal.y, f.normal.z]).toEqual([side, r, expect.closeTo(-side * Math.sin(0.2) * Math.cos(t), 5), expect.closeTo(-Math.sin(t), 5), expect.closeTo(Math.cos(0.2) * Math.cos(t), 5)]);
        expect([side, r, Math.min(...f.edge.map((p) => side * p.x)) > 8.3, Math.max(...f.edge.map((p) => side * p.x)) < 9.9]).toEqual([side, r, true, true]);
      }
      for (const f of fill) expect([side, f.normal.x, f.normal.y, f.normal.z]).toEqual([side, expect.closeTo(-side, 5), expect.closeTo(0, 5), expect.closeTo(0, 5)]);
      for (const f of sub) expect([side, f.normal.x, f.normal.y, f.normal.z]).toEqual([side, expect.closeTo(0, 5), expect.closeTo(0, 5), expect.closeTo(1, 5)]);
      expect([side, Math.min(...sub.flatMap((f) => f.edge.map((p) => p.y))) < 0.15]).toEqual([side, true]);
    }
    expect([speakers.filter((s) => s.n === 2).length, speakers.filter((s) => s.n === 12).length, speakers.length]).toEqual([2 * 14, 2 * 18, 2 * 32]);
    for (const [k, f] of faces.entries()) {
      const on = speakers.filter((s) => { const off = s.middle.clone().sub(f.middle).dot(f.normal); return off > 0.001 && off < 0.05 && s.rim.every((p) => inside(f, p)); });
      expect([k, on.map((s) => s.n).sort((a, b) => a - b)]).toEqual([k, f.middle.y < 1.2 ? [12] : [2, 12]]);
    }
  });

  it("stands the arena's amplifiers at the wings, inside the wings' inner standards: the lead guitar's and the bass's at the crowd's left and the rhythm guitar's at its right, each a grille under a head, facing across the stage and turned to the crowd, and none in front of the band", () => {
    backlineAtWings(STADIUM_DAY);
  });

  // Each still part, read from its own mesh before the merge, is a solid, and two pass through each other where they overlap by more
  // than SEATED along every way that could part them; what rests on another only touches it. Of every part of the stadium's stage,
  // the wings' standards, ledgers and braces, the legs and their cores, the truss, its floor and its clamps, the roof and its frame,
  // the back wall, the flown PA, its bumpers and chains, the subwoofers, the side-fills, the amplifiers, every face and speaker on
  // them, and the platform: every two that pass through each other meet at a joint the stage is built with (JOINTS), and each joint
  // is met as often as the stage has it.
  it("passes no part through another but where they are joined: a tube's end in the tube it meets, two tubes' ends in one standard, a leg's tubes round its core and a clamp on the truss; and, as on the roof's stage, the platform's edge round what stands in it and the back wall's head in the roof", () => {
    const { parts, met, loose } = throughOf(STADIUM_DAY);
    expect(loose).toEqual([]);
    // Of 686 parts: the legs' 48 tubes each round its core, and a clamp over each of the rig's 8 lamps.
    expect([parts.length, ...met.values()]).toEqual([686, 1612, 164, 2 * 48, 8, 47, 1]);
  });

  // Over the band the roof, as the roof's stage's, at the same height, which is the column's top, but broader: from end to end the
  // arena's truss's width, as far as the column lets its front corners reach. On its top, in its plane, its frame, which the hill and
  // the crowd look down on. Read by rays straight down from over the stage.
  it("roofs the stage 19.8 m wide to the roof's stage's 18, at its height: straight down from over it, the first thing met from end to end and from its back to the truss is its top, 8.45 m up; and on its top a frame in the truss's grey, girders across it 0.25 m wide and purlins along it, with the dark between", () => {
    const stadium = stageFor(STADIUM_DAY), roof = stageFor(), ray = new THREE.Raycaster();
    const down = ({ built, still }: ReturnType<typeof stageFor>, x: number, z: number) => {
      ray.set(new THREE.Vector3(x, 30, z).applyMatrix4(built.group.matrixWorld), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(still)[0] as unknown as { distance: number; face: { a: number } } | undefined;
      if (!hit) return { y: -Infinity, shade: "" };
      const c = still.geometry!.getAttribute("color");
      return { y: 30 - hit.distance, shade: [c.getX(hit.face.a), c.getY(hit.face.a), c.getZ(hit.face.a)].map((v) => v.toFixed(5)).join(" ") };
    };
    const key = (hex: number) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b].map((v) => v.toFixed(5)).join(" "); };
    const [grey, dark] = [key(0x6a665f), key(0x1a1816)];
    for (let x = -9.85; x <= 9.85 + 1e-9; x += 0.25) for (let z = -4.45; z <= 3.85 + 1e-9; z += 0.25) {
      expect([x.toFixed(2), z.toFixed(2), down(stadium, x, z).y]).toEqual([x.toFixed(2), z.toFixed(2), expect.closeTo(8.45, 4)]);
      if (Math.abs(x) > 9.05) expect([x.toFixed(2), z.toFixed(2), down(roof, x, z).y < 8]).toEqual([x.toFixed(2), z.toFixed(2), true]);
      if (Math.abs(x) < 8.95) expect([x.toFixed(2), z.toFixed(2), down(roof, x, z).y]).toEqual([x.toFixed(2), z.toFixed(2), expect.closeTo(8.45, 4)]);
    }
    // The girders, 0.25 m wide across the roof, read between two purlins; the purlins and the ends along it, read between two girders;
    // and the dark between, at a bay's middle.
    const GIRDERS = [-3.1, -1.7, -0.3, 1.1, 2.5], PURLINS = [-9.825, -8.5, -6, -3, 0, 3, 6, 8.5, 9.825];
    for (const g of GIRDERS) {
      for (const dz of [-0.12, 0, 0.12]) expect([g, dz, down(stadium, 1.5, g + dz).shade]).toEqual([g, dz, grey]);
      for (const dz of [-0.13, 0.13]) expect([g, dz, down(stadium, 1.5, g + dz).shade]).toEqual([g, dz, dark]);
    }
    for (const x of PURLINS) for (const z of [-3.8, -2.4, -1, 0.4, 1.8, 3.2]) expect([x, z, down(stadium, x, z).shade]).toEqual([x, z, grey]);
    for (let i = 1; i < PURLINS.length; i++) for (const z of [-2.4, -1, 0.4, 1.8]) expect([PURLINS[i], z, down(stadium, (PURLINS[i - 1] + PURLINS[i]) / 2, z).shade]).toEqual([PURLINS[i], z, dark]);
  }, 10_000);

  // Nothing lit is new on the stadium's stage: what is lit is the roof's stage's own, and its new parts are in the arena's shades: the
  // stage's dark and the posts' stone (the legs' cores), the truss's grey, the grilles' and the PA's seams and speakers. What changes is
  // what the lit parts are seen against: the truss's webs where the roof's front was, the roof's frame and its broader ends.
  it("changes nothing lit: the panel, the stage light and the rig are the roof's stage's, and the stadium's still parts are the arena's shades, in the one still mesh, which glows nowhere; and nothing else of the stage's group is new", () => {
    nothingLit(STADIUM_DAY);
  });

  // As the arena's: the still mesh is one (landmarks.js mergeStill), so what the stadium's stage adds is triangles, on every tier alike.
  it("costs no draw call, and 6,704 triangles more than the roof's stage: the still mesh is one, of 6,840 triangles to the roof's 136, on every day of it", () => {
    const triangles = (date?: string) => stageFor(date).still.geometry!.getAttribute("position").count / 3;
    expect([triangles(), triangles("1990-02-25"), triangles("1991-06-01"), triangles(STADIUM_DAY), triangles("1995-07-09")]).toEqual([136, 6840, 6840, 6840, 6840]);
  });
});

describe("the hall's stage", () => {
  // The hall's edges are the year's turn and the day before the Wall's debut (stage.js STAGES), and both fall between two of the
  // catalog's shows: the ballroom's last and the hall's first, and the hall's last, a studio date, and the Wall's first.
  it("stands on the catalog's 249 shows from Freeborn Hall on 1971-01-21, the first after the ballroom's last at Winterland on 1970-12-31, to Winterland on 1974-02-24, the last on a stage before the Wall, and the Mars Hotel outtakes after it, under the eight line-ups of its years", () => {
    // The catalog's dated shows in order (a show of unknown day, 1970-XX-XX, reads as its year's first day and stands on its stage).
    const hall = catalog.filter((date) => stageOn(date).stage === "hall").sort(), sorted = catalog.filter((date) => !date.includes("X")).sort();
    expect([hall.length, hall[0], hall.at(-2), hall.at(-1)]).toEqual([249, "1971-01-21", "1974-02-24", "1974-03-01"]);
    const venue = (date: string) => showCatalog.find((show) => show.date === date)!.venue;
    expect([sorted[sorted.indexOf("1971-01-21") - 1], stageOn("1970-12-31").stage, sorted[sorted.indexOf("1974-03-01") + 1], stageOn("1974-03-23").stage]).toEqual(["1970-12-31", "ballroom", "1974-03-23", "wall"]);
    expect(["1970-12-31", "1971-01-21", "1974-02-24", "1974-03-01"].map(venue)).toEqual(["Winterland Arena", "Freeborn Hall, U. of California", "Winterland Arena", "Mars Hotel Outtakes"]);
    // The six of 1970 to 1971 on its first weeks, then the five, six and seven of 1971 to 1974.
    expect([...new Set(hall.map((date) => lineupOn(date).from))]).toEqual(["1970-01-31", "1971-02-19", "1971-09-01", "1971-12-01", "1971-12-31", "1972-06-18", "1973-11-01", "1974-01-01"]);
  });

  it("stands inside the stage's column, which the walk, the camera and the crowd keep out of (ground.js STAGE_COLUMN): its furthest corner, a wing's outer corner where its back is cut, 10.81 m from the stage's centre, under the 10.95, and its top the roof's stage's, which is the column's", () => {
    const at = corners(stageFor(HALL_DAY).still);
    const far = Math.max(...at.map((p) => Math.hypot(p.x, p.z))), top = Math.max(...at.map((p) => p.y));
    expect([far < STAGE_COLUMN.r, Math.round(far * 100) / 100]).toEqual([true, 10.81]);
    expect([top <= STAGE_COLUMN.top - SHELF_Y + 1e-6, top]).toEqual([true, expect.closeTo(STAGE_COLUMN.top - SHELF_Y, 5)]);
  });

  // As the stadium's: the shoot's cameras and the flash counter's stand outside the column, and what the hall adds stands beside and
  // behind what the roof's stage had, but its deck's edge, 10 cm proud of the platform's front.
  it("comes no nearer any camera of the shoot or of the flash counter than the roof's stage does but by its deck's edge, 10 cm proud of the platform's front, each camera standing outside the column", () => {
    const at = corners(stageFor(HALL_DAY).still), roof = corners(stageFor().still);
    for (const cam of [...CAMERAS, ...FLASH_CAMERAS]) {
      const dx = cam.at[0] - STAGE[0], dz = cam.at[2] - STAGE[1];
      const c = { x: dx * Math.cos(FACING) - dz * Math.sin(FACING), y: cam.at[1] - SHELF_Y, z: dx * Math.sin(FACING) + dz * Math.cos(FACING) };
      const near = (ps: { x: number; y: number; z: number }[]) => Math.min(...ps.map((p) => Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z)));
      expect([cam.name, Math.hypot(c.x, c.z) > STAGE_COLUMN.r, near(at) >= near(roof) - 0.1 - 1e-6]).toEqual([cam.name, true, true]);
    }
  });

  // The deck: at each side a wing as high as the platform's floor, and along its front, the platform's and the wings', an edge of the
  // platform's wood over a skirt of the stage's dark, which hangs in folds from the edge down into the ground. Read by rays: straight
  // down on the wings from just over the floor, and straight back from the front at the edge's height and the skirt's.
  it("builds its deck out past the platform at each side, as high as its floor, to 10.25 m out and from the platform's front corner back to 4.5 m behind its middle; and along its front an edge of the platform's wood 12 cm deep, over a skirt of the stage's dark that hangs in folds 7 cm deep, a fold every 30 cm, down into the ground", () => {
    const { built, still } = stageFor(HALL_DAY), ray = new THREE.Raycaster(), colour = still.geometry!.getAttribute("color");
    const local = built.group.matrixWorld.clone().invert();
    const cast = (from: THREE.Vector3, way: THREE.Vector3) => {
      ray.set(from.clone().applyMatrix4(built.group.matrixWorld), way.clone().transformDirection(built.group.matrixWorld));
      const hit = ray.intersectObject(still)[0] as unknown as { distance: number; point: THREE.Vector3; face: { a: number } } | undefined;
      if (!hit) return null;
      const c = new THREE.Color(colour.getX(hit.face.a), colour.getY(hit.face.a), colour.getZ(hit.face.a)).getHex();
      return { at: hit.point.clone().applyMatrix4(local), shade: c };
    };
    const [wood, dark] = [0x6b4e2e, 0x1a1816].map((hex) => new THREE.Color(hex).getHex());
    // The wings: from 5 cm over the floor, the floor is 5 cm down everywhere over them; and 5 cm past their outer edge, nothing is.
    for (const side of [-1, 1]) {
      for (let x = 9.2; x <= 10.2 + 1e-9; x += 0.2) for (let z = -4.4; z <= 3.4 + 1e-9; z += 0.4) {
        // Past its back corner's cut, from 3.44 m behind the middle at its end to 9.8 m out at its back.
        if (z < -3.444 && x > 10.25 - (0.45 * (-3.444 - z)) / 1.056 - 0.02) continue;
        const hit = cast(new THREE.Vector3(side * x, 1.25, z), new THREE.Vector3(0, -1, 0));
        expect([side, x.toFixed(1), z.toFixed(1), hit && hit.at.y]).toEqual([side, x.toFixed(1), z.toFixed(1), expect.closeTo(1.2, 5)]);
      }
      for (let z = -3.4; z <= 3.4 + 1e-9; z += 0.4) expect([side, z.toFixed(1), cast(new THREE.Vector3(side * 10.3, 1.25, z), new THREE.Vector3(0, -1, 0))]).toEqual([side, z.toFixed(1), null]);
    }
    // From the front: at the edge's height its wood, and under it the skirt's dark, down to the ground, which there is up to 8 cm over
    // the shelf, all along the front but at the posts, from wing to wing.
    const back = new THREE.Vector3(0, 0, -1);
    for (let x = -10.2; x <= 10.2 + 1e-9; x += 0.1) {
      if (Math.abs(Math.abs(x) - 8) < 0.4) continue;
      expect([x.toFixed(1), cast(new THREE.Vector3(x, 1.14, 20), back)?.shade, cast(new THREE.Vector3(x, 0.5, 20), back)?.shade, cast(new THREE.Vector3(x, 0.15, 20), back)?.shade]).toEqual([x.toFixed(1), wood, dark, dark]);
    }
    // The folds, along a wing's front, from the platform's corner to its end: the skirt comes and goes by 7 cm, six folds of 30 cm.
    for (const side of [-1, 1]) {
      const zs: number[] = [];
      for (let x = 8.56; x <= 10.24 + 1e-9; x += 0.01) zs.push(cast(new THREE.Vector3(side * x, 0.5, 20), back)!.at.z);
      const front = 9 * Math.cos((3 * Math.PI) / 8) - 0.08;
      expect([side, Math.min(...zs) - front, Math.max(...zs) - front]).toEqual([side, expect.closeTo(0, 2), expect.closeTo(0.07, 2)]);
      const ridges = zs.filter((z, i) => i > 0 && i + 1 < zs.length && z > zs[i - 1] && z >= zs[i + 1]).length;
      expect([side, ridges]).toEqual([side, 6]);
    }
  });

  // The skirt reaches 25 cm under the shelf, into the ground, which round the stage is a few centimetres over it, so that no gap opens
  // under it; and what stands on the deck rests on it, or on what is under it, as the arena's side-fills and backline do.
  it("hangs its skirt into the ground all along the deck's edge, and stands its PA, its drape and its drape's frame and its backline on the deck, each part resting on what is under it to the millimetre", () => {
    const { built, still } = stageFor(HALL_DAY), at = corners(still), colour = still.geometry!.getAttribute("color");
    const ground = (x: number, z: number) => { const p = built.group.localToWorld(new THREE.Vector3(x, 0, z)); return height(p.x, p.z) - SHELF_Y; };
    const dark = new THREE.Color(0x1a1816), isDark = (i: number) => Math.abs(colour.getX(i) - dark.r) + Math.abs(colour.getY(i) - dark.g) + Math.abs(colour.getZ(i) - dark.b) < 1e-5;
    const feet = at.filter((p, i) => isDark(i) && Math.abs(p.y + 0.25) < 1e-6);
    expect(feet.length).toBeGreaterThan(0);
    expect([feet.length, Math.min(...feet.map((p) => ground(p.x, p.z) - p.y)) > 0.15]).toEqual([feet.length, true]);
    // The faces that face down between the floor and the rig's lamps, of the parts that are not the roof's stage's or the posts.
    const key = (p: { x: number; y: number; z: number }) => [p.x, p.y, p.z].map((v) => v.toFixed(4)).join(" ");
    const roofs = new Set(corners(stageFor().still).map(key));
    const post = (p: { x: number; z: number }) => Math.abs(Math.abs(p.x) - 8) <= 0.3 + 1e-6 && Math.abs(p.z - 4) <= 0.3 + 1e-6;
    const P = (i: number) => new THREE.Vector3(at[i].x, at[i].y, at[i].z), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    const bottoms = Array.from({ length: at.length / 3 }, (_, k) => 3 * k).filter((t) => {
      const ps = [t, t + 1, t + 2].map((i) => at[i]);
      if (ps.some((p) => p.y < 1.2 - 1e-6 || p.y > 7.9 || post(p)) || ps.every((p) => roofs.has(key(p)))) return false;
      const [a, b, c] = [t, t + 1, t + 2].map(P);
      return b.clone().sub(a).cross(c.clone().sub(a)).normalize().y < -0.999;
    });
    // Two to a face: at each side the bass cabinets' two columns, the mids', the horn's, the vocal column and the drape's upright; and
    // the amplifiers' cabinets and heads. (The panel's backing stands on the floor where the back wall does, its foot the wall's.)
    expect([bottoms.length, bottoms.filter((t) => at[t].x < -1).length]).toEqual([2 * (2 * 6 + 3 * 2), 2 * (6 + 2 * 2)]);
    for (const t of bottoms) {
      const middle = P(t).add(P(t + 1)).add(P(t + 2)).divideScalar(3);
      ray.set(middle.clone().setY(middle.y + 0.001).applyMatrix4(built.group.matrixWorld), down);
      const hit = ray.intersectObject(still)[0];
      expect([t, middle.y.toFixed(3), hit !== undefined && hit.distance <= 0.002]).toEqual([t, middle.y.toFixed(3), true]);
    }
  });

  // As the arena's: each lamp hangs where the roof's stage hangs it, here from the rig's bridge, with a clamp over it.
  it("hangs every lamp of the rig where the roof's stage hangs it, under the rig's bridge, with a clamp of the truss's grey 3 cm straight over it, the lamp at the clamp's middle, and nothing under any lamp", () => {
    clampsOverLamps(HALL_DAY);
  });

  // As the Wall's: the bridge, the roof's front 2.5 m, its valance's pipes along the roof's front edge and its top, hides the panel's
  // top from the hill as the roof does; the posts its sides; and the PA stands outboard of the line the crowd sees the panel's end
  // along, past the post, from among the crowd.
  it("shows exactly the light panel that the roof's stage shows, from every camera of the shoot and of the flash counter: the rig's bridge hides the panel's top from the hill as the roof's front does, the posts its sides, and no PA cabinet, drape or amplifier stands in front of it", () => {
    panelAsRoofs(HALL_DAY);
  }, 60_000);

  // The PA reads as PA by cabinets that can be counted, of a few kinds: each face framed as the Wall's, but in the truss's grey, and on
  // it its speakers, each the speakers' shade at its middle shading out to the grey at its rim, and the horn's mouth in the speakers'
  // shade. Read from the still mesh's own triangles, by their shades. At night the faces, which turn away from the stage light, take
  // only the night's light, and the grey shows them where the seams' shade did not.
  it("stacks the PA in columns at each side on the deck, outboard of the posts, of cabinets that can be counted, each face framed in the truss's grey: two columns of two bass cabinets, each face one woofer; on the inner, three of the mids, each face four speakers, and a horn's cabinet, its face a horn's mouth; and on the outer a vocal column of seven, each face two speakers one over the other, turned in to the crowd's middle, up to the roof's height; every speaker rimmed with the grey, inside its face's edges, and none overlapping another", () => {
    const { still } = stageFor(HALL_DAY), { faces, speakers, inside } = paOf(still, 0x6a665f);
    expect([faces.length, faces.every((f) => f.edge.length === 4)]).toEqual([30, true]);
    const size = (f: (typeof faces)[number]) => `${(2 * f.w).toFixed(2)} by ${(2 * f.h).toFixed(2)}`;
    for (const side of [-1, 1]) {
      const its = faces.filter((f) => Math.sign(f.middle.x) === side), count = (s: string) => its.filter((f) => size(f) === s);
      expect([side, ...["0.90 by 0.90", "0.90 by 0.62", "0.90 by 0.42", "0.56 by 0.75"].map((s) => count(s).length)]).toEqual([side, 4, 3, 1, 7]);
      // Outboard of the post, whose outer face is 8.3 m out; the bass cabinets, the mids and the horn facing the crowd, and the vocal
      // column turned 0.3 rad in, its top 8.25 m up, under the bridge's top and past its end.
      expect([side, Math.min(...its.flatMap((f) => f.edge.map((p) => side * p.x))) >= 8.45 - 1e-6]).toEqual([side, true]);
      for (const f of its.filter((f) => size(f) !== "0.56 by 0.75")) expect([side, size(f), f.normal.x, f.normal.y, f.normal.z]).toEqual([side, size(f), expect.closeTo(0, 5), expect.closeTo(0, 5), expect.closeTo(1, 5)]);
      const vox = count("0.56 by 0.75");
      for (const f of vox) expect([side, f.normal.x, f.normal.y, f.normal.z]).toEqual([side, expect.closeTo(-side * Math.sin(0.3), 5), expect.closeTo(0, 5), expect.closeTo(Math.cos(0.3), 5)]);
      expect([side, Math.max(...vox.flatMap((f) => f.edge.map((p) => p.y))), Math.min(...vox.flatMap((f) => f.edge.map((p) => side * p.x))) > 9]).toEqual([side, expect.closeTo(8.25, 5), true]);
      // Two columns of bass cabinets side by side, two high.
      const bass = count("0.90 by 0.90");
      expect([side, new Set(bass.map((f) => f.middle.x.toFixed(2))).size, new Set(bass.map((f) => f.middle.y.toFixed(2))).size]).toEqual([side, 2, 2]);
    }
    // The speakers, in their shade and joined by the corners they share: a woofer of sixteen triangles, a speaker of ten and a horn's
    // mouth of two.
    expect([speakers.filter((s) => s.n === 16).length, speakers.filter((s) => s.n === 10).length, speakers.filter((s) => s.n === 2).length, speakers.length]).toEqual([8, 52, 2, 62]);
    // Each disc the speakers' shade at its middle and the grey at every corner of its rim; each mouth the speakers' shade.
    const colour = still.geometry!.getAttribute("color"), at = corners(still), hex = (i: number) => new THREE.Color(colour.getX(i), colour.getY(i), colour.getZ(i)).getHex();
    const [speaker, grey] = [0x0b0a09, 0x6a665f].map((h) => new THREE.Color(h).getHex());
    for (const s of speakers) {
      const shades = s.corners.map((i) => [Math.hypot(at[i].x - s.middle.x, at[i].y - s.middle.y, at[i].z - s.middle.z) < 1e-6 ? "middle" : "rim", hex(i)].join(" "));
      expect([s.n, [...new Set(shades)].sort()]).toEqual([s.n, s.n === 2 ? [`rim ${speaker}`] : [`middle ${speaker}`, `rim ${grey}`]]);
    }
    const wants: Record<string, number[]> = { "0.90 by 0.90": [16], "0.90 by 0.62": [10, 10, 10, 10], "0.90 by 0.42": [2], "0.56 by 0.75": [10, 10] };
    for (const [k, f] of faces.entries()) {
      const on = speakers.filter((s) => { const off = s.middle.clone().sub(f.middle).dot(f.normal); return off > 0.001 && off < 0.05 && s.rim.every((p) => inside(f, p)); });
      expect([k, size(f), on.map((s) => s.n).sort((a, b) => b - a)]).toEqual([k, size(f), wants[size(f)]]);
      const reach = (s: (typeof on)[number]) => Math.max(...s.rim.map((p) => p.distanceTo(s.middle)));
      for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) expect([k, i, j, on[i].middle.distanceTo(on[j].middle) > reach(on[i]) + reach(on[j])]).toEqual([k, i, j, true]);
    }
  });

  it("stands the backline at the wings: the lead guitar's and the bass's amplifiers at the crowd's left, where they stand, and the rhythm guitar's at its right, each a grille under a head, facing across the stage and turned to the crowd, and none in front of the band", () => {
    backlineAtWings(HALL_DAY);
  });

  // Over the band, behind the rig's bridge, the ceiling: the roof's stage's slab, from the bridge's back to 1 cm in front of the
  // drape's folds. Over the band its underside is the roof's, where the stage light warms the roof's: straight up from the floor, the
  // first thing met is the dark at the roof's underside, as on the roof's stage, from the drape to under the bridge's front.
  it("roofs the band behind the rig's bridge with the roof's stage's slab, its top the roof's and its underside the roof's over the band, in the stage's dark, from the bridge back to 1 cm in front of the drape's folds", () => {
    const hall = stageFor(HALL_DAY), roof = stageFor(), ray = new THREE.Raycaster();
    const cast = ({ built, still }: ReturnType<typeof stageFor>, from: THREE.Vector3, way: THREE.Vector3) => {
      const colour = still.geometry!.getAttribute("color");
      ray.set(from.clone().applyMatrix4(built.group.matrixWorld), way.clone().transformDirection(built.group.matrixWorld));
      const hit = ray.intersectObject(still)[0] as unknown as { point: THREE.Vector3; face: { a: number } };
      return { y: Number(hit.point.clone().applyMatrix4(built.group.matrixWorld.clone().invert()).y.toFixed(5)), shade: new THREE.Color(colour.getX(hit.face.a), colour.getY(hit.face.a), colour.getZ(hit.face.a)).getHex() };
    };
    const dark = new THREE.Color(0x1a1816).getHex(), up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0);
    for (let x = -7.5; x <= 7.5 + 1e-9; x += 0.5) for (let z = -4; z <= 4 + 1e-9; z += 0.5) {
      const from = new THREE.Vector3(x, 1.3, z), seen = cast(hall, from, up);
      expect([x, z, seen]).toEqual([x, z, cast(roof, from, up)]);
      expect([x, z, seen]).toEqual([x, z, { y: 7.95, shade: dark }]);
      expect([x, z, cast(hall, new THREE.Vector3(x, 30, z), down)]).toEqual([x, z, { y: 8.45, shade: dark }]);
    }
    // Two slabs of the dark 18 m long and 50 cm high, the roof's: the ceiling, from 1 cm in front of the drape's folds, whose ridges
    // stand 4.03 m behind the stage's middle, to the bridge's back, and the bridge on from there to its valance.
    stageFor(HALL_DAY);
    const slabs = unmerged.parts.map(solidOf).filter((p) => p.kind === "bridge").map((p) => [...p.bounds.min.toArray(), ...p.bounds.max.toArray()].map((v) => Number(v.toFixed(4))));
    expect(slabs.sort((a, b) => a[2] - b[2])).toEqual([[-9, 7.95, -4.02, 9, 8.45, 2], [-9, 7.95, 2, 9, 8.45, 4.44]]);
  });

  // Behind the band a drape, the stage's dark in folds, on a frame of the truss's grey, its head behind the ceiling. Read by rays
  // straight down from over the stage and straight back.
  it("hangs a drape in folds behind the band, the stage's dark, over the panel up to its frame's head 8.33 m up and beside the panel down to the floor, from a pipe of the truss's grey on an upright at each end", () => {
    const { built, still } = stageFor(HALL_DAY), ray = new THREE.Raycaster(), colour = still.geometry!.getAttribute("color");
    const local = built.group.matrixWorld.clone().invert();
    const cast = (from: THREE.Vector3, way: THREE.Vector3) => {
      ray.set(from.clone().applyMatrix4(built.group.matrixWorld), way.clone().transformDirection(built.group.matrixWorld));
      const hit = ray.intersectObject(still)[0] as unknown as { point: THREE.Vector3; face: { a: number } };
      return { at: hit.point.clone().applyMatrix4(local), shade: new THREE.Color(colour.getX(hit.face.a), colour.getY(hit.face.a), colour.getZ(hit.face.a)).getHex() };
    };
    const [dark, grey] = [0x1a1816, 0x6a665f].map((hex) => new THREE.Color(hex).getHex()), down = new THREE.Vector3(0, -1, 0), back = new THREE.Vector3(0, 0, -1);
    // The drape over the panel, from the front under the bridge; and beside it, from behind the band.
    for (let x = -7.5; x <= 7.5 + 1e-9; x += 0.5) for (const y of [6.4, 7, 7.6]) {
      const hit = cast(new THREE.Vector3(x, y, 20), back);
      expect([x, y, hit.shade, hit.at.z >= -4.1 - 1e-6 && hit.at.z <= -4.03 + 1e-6]).toEqual([x, y, dark, true]);
    }
    for (const x of [-8.8, -8.5, -8.2, 8.2, 8.5, 8.8]) for (const y of [1.5, 3.5, 5.5]) {
      const hit = cast(new THREE.Vector3(x, y, -3), back);
      expect([x, y, hit.shade, hit.at.z >= -4.1 - 1e-6 && hit.at.z <= -4.03 + 1e-6]).toEqual([x, y, dark, true]);
    }
    // Its folds come and go by 7 cm.
    const zs = Array.from({ length: 300 }, (_, k) => cast(new THREE.Vector3(-3 + k * 0.02, 7, 20), back).at.z);
    expect([Math.min(...zs), Math.max(...zs)]).toEqual([expect.closeTo(-4.1, 2), expect.closeTo(-4.03, 2)]);
    // Its frame's head, straight down on it: the grey pipe, 6 cm over the drape, from end to end and past it to its uprights.
    for (let x = -9.05; x <= 9.05 + 1e-9; x += 0.1) expect([x.toFixed(2), cast(new THREE.Vector3(x, 30, -4.07), down)]).toEqual([x.toFixed(2), { at: expect.objectContaining({ y: expect.closeTo(8.39, 5) }), shade: grey }]);
  });

  // The hall's still parts stand into one another only where they are built to (HALL_JOINTS).
  it("passes no part through another but where they are joined: a post's foot in the platform's edge and its head in the rig's bridge, a clamp's head in the bridge, and the drape's head pipe's ends in its uprights", () => {
    const { parts, met, loose } = throughOf(HALL_DAY, HALL_JOINTS);
    expect(loose).toEqual([]);
    // Of 169 parts: the two posts, a clamp over each of the rig's 8 lamps, and the pipe's two ends.
    expect([parts.length, ...met.values()]).toEqual([169, 2, 2, 8, 2]);
  });

  // The band and its furniture are band.js's, as on every stage: the six of 1970 to 1971, who stood on the ballroom's stage and then
  // the hall's, stand where they stood.
  it("stands the band where it stands on the ballroom's stage: the six of 1970 to 1971, on the ballroom's last show and the hall's first, each player in the same place, facing the same way", () => {
    expect(lineupOn("1971-01-21").roles).toEqual(lineupOn("1970-12-31").roles);
    const places = (date: string) => stageFor(date).built.band.players.map((p: { role: string; g: THREE.Object3D }) => [p.role, ...p.g.position.toArray(), ...p.g.quaternion.toArray()]);
    expect(places("1971-01-21")).toEqual(places("1970-12-31"));
  });

  // Nothing lit is new on the hall's stage: what is lit is the roof's stage's own, and its new parts are in the arena's shades. Its
  // group is held whole against the ballroom's on 1970-12-31, the same line-up.
  it("changes nothing lit: the panel, the stage light and the rig are the roof's stage's, and the hall's still parts are the stage's own dark, wood and stone, the truss's grey, the grilles' and the PA's speakers', in the one still mesh, which glows nowhere; and nothing else of the stage's group is new", () => {
    nothingLit("1971-01-21", "1970-12-31", [0x1a1816, 0x6b4e2e, 0x8e8a82, 0x6a665f, 0x635c53, 0x0b0a09]);
  });

  // As the Wall's: the still mesh is one (landmarks.js mergeStill), so what the hall's stage adds is triangles, on every tier alike.
  it("costs no draw call, and 2,428 triangles more than the roof's stage: the still mesh is one, of 2,564 triangles to the roof's 136, on every day of it", () => {
    const triangles = (date?: string) => stageFor(date).still.geometry!.getAttribute("position").count / 3;
    expect([triangles(), triangles("1971-01-21"), triangles("1972-05-03"), triangles(HALL_DAY), triangles("1974-02-24")]).toEqual([136, 2564, 2564, 2564, 2564]);
  });
});

// The ballroom's still parts as stage.js built them, before they were merged, each as a solid (solidOf) with its shade and its shape's
// name: the stage's own boxes, the faces in their corners' colours (stage.js framed and bands, the horn's walls), its rim's colour
// (its first corner's) and its middle's (its last's), and the cloths in folds.
function ballroomParts() {
  stageFor(BALLROOM_DAY);
  return unmerged.parts.map((part) => {
    const solid = solidOf(part), colour = part.geometry.getAttribute("color"), at = (i: number) => new THREE.Color(colour.getX(i), colour.getY(i), colour.getZ(i)).getHex();
    return { ...solid, part, type: part.geometry.type, hex: colour ? null : part.material.color!.getHex(), rim: colour ? at(0) : null, middle: colour ? at(colour.count - 1) : null };
  });
}
// The ballroom's shades (stage.js): the stage's own, and two of its own, the curtains' wine and the apron's paler wood.
const SHADES = { dark: 0x1a1816, wood: 0x6b4e2e, stone: 0x8e8a82, grey: 0x6a665f, grille: 0x635c53, speaker: 0x0b0a09, wine: 0x7a2432, trim: 0x8e6c44 };
// A ray at the ballroom's still from a point of the stage's frame, the way `way` goes: where it first meets it, in that frame, and the
// shade there (its face's first corner's), or null.
function ballroomCast() {
  const { built, still } = stageFor(BALLROOM_DAY), ray = new THREE.Raycaster(), colour = still.geometry!.getAttribute("color"), local = built.group.matrixWorld.clone().invert();
  return (from: THREE.Vector3, way: THREE.Vector3) => {
    ray.set(from.clone().applyMatrix4(built.group.matrixWorld), way.clone().transformDirection(built.group.matrixWorld));
    const hit = ray.intersectObject(still)[0] as unknown as { point: THREE.Vector3; face: { a: number } } | undefined;
    return hit ? { at: hit.point.clone().applyMatrix4(local), shade: new THREE.Color(colour.getX(hit.face.a), colour.getY(hit.face.a), colour.getZ(hit.face.a)).getHex() } : null;
  };
}
// The way a flat part faces, in the stage's frame.
const facing = (p: { corners: THREE.Vector3[]; normals: THREE.Vector3[]; part: Part }) => {
  const at = p.part.geometry.getAttribute("position"), index = p.part.geometry.index ? Array.from(p.part.geometry.index.array) : [0, 1, 2];
  const [a, b, c] = index.slice(0, 3).map((i) => new THREE.Vector3(at.getX(i), at.getY(i), at.getZ(i)).applyMatrix4(p.part.matrix));
  return b.clone().sub(a).cross(c.clone().sub(a)).normalize();
};
// The joints the ballroom's parts are built to meet at, each part standing into the other, as the roof's stage's do: its posts, its
// slab (a box of the dark 19.6 m long and 0.5 m high) and its back wall; the arena's clamps; and each curtain, a cloth from 15 cm
// under the shelf up to the slab, in its tie-back, a band of the posts' stone 9 cm high.
const curtainOf = (s: Solid) => s.kind === "part" && Math.abs(s.bounds.min.y + 0.15) < 1e-6 && Math.abs(s.bounds.max.y - 7.95) < 1e-6;
const BALLROOM_JOINTS: [string, (a: Solid, b: Solid, all: Solid[]) => boolean][] = [
  ["a post's foot in the platform, as on the roof's stage", (a, b) => a.kind === "platform" && b.kind === "post"],
  ["a post's head in the slab, as on the roof's stage", (a, b) => a.kind === "slab" && b.kind === "post"],
  ["a clamp's head in the slab, over each of the rig's lamps", (a, b) => a.kind === "clamp" && b.kind === "slab"],
  ["the back wall's head in the slab, as on the roof's stage", (a, b) => a.kind === "back wall" && b.kind === "slab"],
  ["a curtain in its tie-back", (a, b) => curtainOf(a) && b.name.startsWith("core 0.56 × 0.09 × 0.22")],
];
// The floor's reach from the stage's middle: the platform's 16 sides, 9 m to each corner (stage.js FLOOR_R).
const FLOOR_REACH = 9 * Math.cos(Math.PI / 16);
// Each line-up's players as band.js stands them (STAGING): role, x, z and the way they face.
const PLACES = STAGING as unknown as Record<string, { players: [string, number, number, number][] }>;

describe("the ballroom's stage", () => {
  // The ballroom's edges are the line-up table's first day and the year's turn (stage.js STAGES): its first show is the catalog's first,
  // and its last and the hall's first fall either side of the turn.
  it("stands on the catalog's 311 shows from its first, in San Francisco on 1965-11-01, to Winterland on 1970-12-31, with two of 1970 of unknown day, and the hall's stage on the next, at Freeborn Hall on 1971-01-21, under the four line-ups of its years", () => {
    const ballroom = catalog.filter((date) => stageOn(date).stage === "ballroom").sort(), sorted = catalog.filter((date) => !date.includes("X")).sort();
    expect([ballroom.length, ballroom[0], ...ballroom.slice(-3), sorted[0]]).toEqual([311, "1965-11-01", "1970-12-31", "1970-12-XX", "1970-XX-XX", "1965-11-01"]);
    expect([sorted[sorted.indexOf("1970-12-31") + 1], stageOn("1971-01-21").stage, stageOn("1965-06-01").stage]).toEqual(["1971-01-21", "hall", "ballroom"]);
    const venue = (date: string) => showCatalog.find((show) => show.date === date)!.venue;
    const place = (date: string) => showCatalog.find((show) => show.date === date)!.location;
    expect([venue("1965-11-01"), place("1965-11-01"), ...["1970-12-31", "1970-12-XX", "1970-XX-XX", "1971-01-21"].map(venue)]).toEqual(["various", "San Francisco, CA", "Winterland Arena", "Radio Apology Ad", "Studio", "Freeborn Hall, U. of California"]);
    // The five of 1965 to 1967, the six of 1967 to 1968 with the second drummer, the seven of 1968 to 1970 with the second keyboard,
    // and the six again from 1970.
    expect([...new Set(ballroom.map((date) => lineupOn(date).from))]).toEqual(["1965-06-01", "1967-09-29", "1968-11-23", "1970-01-31"]);
  });

  // The outline gates hold each line-up to every stage it stood on (band-outline.ts outlineChecks): so each of the ballroom's years'
  // line-ups is held to it.
  it("stands each line-up of its years, and the outline gates hold each to it: the five of 1965 to 1967, then on the hall's stage as the five of 1971; the six of 1967 to 1968 and of 1970 to 1971, then on the hall's; and the seven of 1968 to 1970 on it alone (band-outline.ts stagesOf)", () => {
    const of = (date: string) => stagesOf(lineupOn(date).roles as string[]).map((s) => `${s.stage} ${s.day}`);
    expect(of("1966-06-01")).toEqual(["ballroom 1965-06-01", "hall 1971-02-19"]);
    expect(of("1968-03-01")).toEqual(["ballroom 1967-09-29", "hall 1971-01-01"]);
    expect(of(BALLROOM_DAY)).toEqual(["ballroom 1968-11-23"]);
  });

  it("stands inside the stage's column, which the walk, the camera and the crowd keep out of (ground.js STAGE_COLUMN): its furthest corner, the cornice's outer front corner, 10.87 m from the stage's centre, under the 10.95, and its top the roof's stage's, which is the column's", () => {
    const at = corners(stageFor(BALLROOM_DAY).still);
    const far = Math.max(...at.map((p) => Math.hypot(p.x, p.z))), top = Math.max(...at.map((p) => p.y));
    expect([far < STAGE_COLUMN.r, Math.round(far * 100) / 100]).toEqual([true, 10.87]);
    expect([top <= STAGE_COLUMN.top - SHELF_Y + 1e-6, top]).toEqual([true, expect.closeTo(STAGE_COLUMN.top - SHELF_Y, 5)]);
  });

  // The ballroom stands inside what the roof's stage had, its PA stacks with the rest, from every camera, but for its cornice, which
  // stands out over the roof's front edge.
  it("comes no nearer any camera of the shoot or of the flash counter than the roof's stage does but by its cornice, which stands 10 cm out in front of the roof's front edge, each camera standing outside the column", () => {
    const at = corners(stageFor(BALLROOM_DAY).still), roof = corners(stageFor().still);
    for (const cam of [...CAMERAS, ...FLASH_CAMERAS]) {
      const dx = cam.at[0] - STAGE[0], dz = cam.at[2] - STAGE[1];
      const c = { x: dx * Math.cos(FACING) - dz * Math.sin(FACING), y: cam.at[1] - SHELF_Y, z: dx * Math.sin(FACING) + dz * Math.cos(FACING) };
      const near = (ps: { x: number; y: number; z: number }[]) => Math.min(...ps.map((p) => Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z)));
      expect([cam.name, Math.hypot(c.x, c.z) > STAGE_COLUMN.r, near(at) >= near(roof) - 0.1 - 1e-6]).toEqual([cam.name, true, true]);
    }
  });

  it("hangs every lamp of the rig where the roof's stage hangs it, under the slab's front, with a clamp of the truss's grey 3 cm straight over it, the lamp at the clamp's middle, and nothing under any lamp", () => {
    clampsOverLamps(BALLROOM_DAY);
  });

  // As the hall's: the slab, the roof's, hides the panel's top from the hill as the roof does, and the posts its sides; the pelmet's
  // hem stands over the roof's front edge, and the backline and the PA stand outboard of the lines the cameras see the panel's ends
  // along.
  it("shows exactly the light panel that the roof's stage shows, from every camera of the shoot and of the flash counter: the slab hides the panel's top from the hill as the roof does, the posts its sides, and no pelmet, curtain, amplifier or PA stands in front of it", () => {
    panelAsRoofs(BALLROOM_DAY);
  }, 120_000);

  // Over the band, the roof's slab: its underside is the roof's, where the stage light warms the roof's (the halo), and its top the
  // roof's. On its front the arch's header, read by rays straight back from the front and down from over it.
  it("roofs the band with the roof's stage's slab, its underside the roof's over the band, where the stage light warms it, and its top the roof's, in the stage's dark; and on its front the arch: the header, the posts' stone over the posts and out to the slab's ends and the dark between them, which is the roof's front, with the pelmet on it, 44 folds of the curtains' wine 4 cm deep, its hem 4 cm over the slab's underside; over them the cornice, a block of the stone 10 cm out over a reveal of the dark 3 cm high; and on each post's front a pilaster's face, framed in the truss's grey, under a capital", () => {
    const ballroom = stageFor(BALLROOM_DAY), roof = stageFor(), cast = ballroomCast();
    const roofCast = (from: THREE.Vector3, way: THREE.Vector3) => {
      const ray = new THREE.Raycaster(), colour = roof.still.geometry!.getAttribute("color");
      ray.set(from.clone().applyMatrix4(roof.built.group.matrixWorld), way.clone().transformDirection(roof.built.group.matrixWorld));
      const hit = ray.intersectObject(roof.still)[0] as unknown as { point: THREE.Vector3; face: { a: number } };
      const p = hit.point.clone().applyMatrix4(roof.built.group.matrixWorld.clone().invert());
      return { y: Number(p.y.toFixed(5)), shade: new THREE.Color(colour.getX(hit.face.a), colour.getY(hit.face.a), colour.getZ(hit.face.a)).getHex() };
    };
    expect(ballroom.still).toBeDefined();
    const up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0), back = new THREE.Vector3(0, 0, -1);
    for (let x = -7.5; x <= 7.5 + 1e-9; x += 0.5) for (let z = -4; z <= 4 + 1e-9; z += 0.5) {
      const from = new THREE.Vector3(x, 1.3, z), seen = cast(from, up)!;
      expect([x, z, { y: Number(seen.at.y.toFixed(5)), shade: seen.shade }]).toEqual([x, z, roofCast(from, up)]);
      expect([x, z, Number(seen.at.y.toFixed(5)), seen.shade]).toEqual([x, z, 7.95, SHADES.dark]);
      expect([x, z, Number(cast(new THREE.Vector3(x, 30, z), down)!.at.y.toFixed(5))]).toEqual([x, z, 8.45]);
    }
    // The header from the front: between the posts the pelmet, over its hem's 4 cm of the dark; over the posts and out to the slab's
    // ends, the stone; over them all the reveal, the dark, and the cornice over it.
    const front = (x: number, y: number) => { const hit = cast(new THREE.Vector3(x, y, 20), back)!; return [Number(hit.at.z.toFixed(4)), hit.shade]; };
    for (let x = 0.05; x <= 9.75 + 1e-9; x += 0.1) for (const side of [-1, 1]) {
      const X = Number((side * x).toFixed(2));
      if (x < 7.7) {
        expect([X, front(X, 7.97)]).toEqual([X, [4.5, SHADES.dark]]);
        for (const y of [8.05, 8.2]) {
          const [z, shade] = front(X, y);
          expect([X, y, shade, (z as number) >= 4.502 - 1e-4 && (z as number) <= 4.542 + 1e-4]).toEqual([X, y, SHADES.wine, true]);
        }
      } else if (x > 7.72) for (const y of [7.97, 8.1, 8.2]) expect([X, y, front(X, y)]).toEqual([X, y, [4.5, SHADES.stone]]);
      expect([X, front(X, 8.265), front(X, 8.31), front(X, 8.42)]).toEqual([X, [4.5, SHADES.dark], [4.6, SHADES.stone], [4.6, SHADES.stone]]);
      for (const z of [4.495, 4.55, 4.595]) expect([X, z, Number(cast(new THREE.Vector3(X, 30, z), down)!.at.y.toFixed(5)), cast(new THREE.Vector3(X, 30, z), down)!.shade]).toEqual([X, z, 8.45, SHADES.stone]);
    }
    // The pelmet's folds, straight across it: 44 ridges, 4 cm proud.
    const zs: number[] = [];
    for (let x = -7.69; x <= 7.69; x += 0.002) zs.push(cast(new THREE.Vector3(x, 8.1, 20), back)!.at.z);
    const ridges = zs.filter((z, i) => i > 0 && i + 1 < zs.length && z > zs[i - 1] && z >= zs[i + 1]).length;
    expect([ridges, Math.max(...zs) - Math.min(...zs)]).toEqual([44, expect.closeTo(0.04, 3)]);
    // The slab, the dark, the roof's from its back edge to 1 cm short of its front and WIDE m to each side; the header's faces, the
    // stone's and the dark's; the reveal; the cornice; the pelmet; the capitals; and the pilasters' faces, their middles the stone and
    // their rims the grey.
    const parts = ballroomParts(), box = (p: Solid) => [...p.bounds.min.toArray(), ...p.bounds.max.toArray()].map((v) => Number(v.toFixed(4)));
    const byX = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1];
    expect(parts.filter((p) => p.kind === "slab").map(box)).toEqual([[-9.8, 7.95, -4.5, 9.8, 8.45, 4.49]]);
    const stone = parts.filter((p) => p.kind === "core" && p.bounds.min.y >= 7.6).map(box).sort(byX);
    expect(stone).toEqual([
      [-9.85, 8.28, 4.49, 9.85, 8.45, 4.6],
      [-9.8, 7.95, 4.49, -7.7, 8.25, 4.5], [-8.3, 7.65, 4.3, -7.72, 7.95, 4.42], [7.7, 7.95, 4.49, 9.8, 8.25, 4.5], [7.72, 7.65, 4.3, 8.3, 7.95, 4.42],
    ].sort(byX));
    expect(parts.filter((p) => p.hex === SHADES.dark && p.bounds.min.z > 4.4).map(box).sort(byX)).toEqual([[-9.8, 8.25, 4.49, -7.7, 8.28, 4.5], [-7.7, 7.95, 4.49, 7.7, 8.28, 4.5], [7.7, 8.25, 4.49, 9.8, 8.28, 4.5]]);
    expect(parts.filter((p) => p.hex === SHADES.wine && p.bounds.max.y > 8).map(box)).toEqual([[-7.7, 7.99, 4.502, 7.7, 8.25, 4.542]]);
    const pilasters = parts.filter((p) => p.middle === SHADES.stone && p.bounds.max.y - p.bounds.min.y > 6);
    expect(pilasters.map(box).sort(byX)).toEqual([[-8.3, 1.21, 4.31, -7.72, 7.65, 4.31], [7.72, 1.21, 4.31, 8.3, 7.65, 4.31]]);
    for (const p of pilasters) expect([p.rim, facing(p).toArray().map((v: number) => Number(v.toFixed(5)) + 0)]).toEqual([SHADES.grey, [0, 0, 1]]);
  });

  // The curtains, drawn back: read by rays straight back from just before them (the PA stands in front of their feet), between the
  // run's inner edge and its outer at each of its rows (stage.js CURTAIN), and straight across it at its rows for its folds.
  it("draws a curtain back at each side, outboard of the post, from the slab down into the ground: the curtains' wine in six folds, each as deep as 0.9 of a twelfth of the run's width there, gathered 3.2 m up in a tie-back of the posts' stone, where the run is 50 cm across, to 134 at its head and 110 at its foot; no side of a fold turned more than 45° from the crowd", () => {
    const { built, still } = stageFor(BALLROOM_DAY), cast = ballroomCast(), back = new THREE.Vector3(0, 0, -1);
    const rows = [[7.95, 8.38, 9.72], [6.6, 8.38, 9.6], [5.2, 8.39, 9.38], [4.1, 8.4, 9.12], [3.2, 8.42, 8.92], [2.5, 8.43, 9.12], [1.4, 8.44, 9.4], [-0.15, 8.52, 9.62]];
    const depth = (a: number, b: number) => (0.9 * (b - a)) / 12;
    for (const side of [-1, 1]) for (const [y, a, b] of rows.slice(1, -1).filter(([y]) => y !== 3.2)) {
      for (let x = a + 0.01; x <= b - 0.01; x += 0.01) {
        const hit = cast(new THREE.Vector3(side * x, y, 4.12), back)!;
        expect([side, y, x.toFixed(2), hit.shade, hit.at.z >= 3.95 - 1e-4 && hit.at.z <= 3.95 + depth(a, b) + 1e-4]).toEqual([side, y, x.toFixed(2), SHADES.wine, true]);
      }
      // Inboard of the run, and outboard of the post, whose outer face is 8.3 m out: no curtain.
      expect([side, y, (cast(new THREE.Vector3(side * (a - 0.03), y, 4.12), back)?.at.z ?? -Infinity) < 3.9]).toEqual([side, y, true]);
      // Its folds: six ridges, as deep as the row says.
      const zs: number[] = [];
      for (let x = a + 0.001; x <= b - 0.001; x += 0.001) zs.push(cast(new THREE.Vector3(side * x, y, 4.12), back)!.at.z);
      const ridges = zs.filter((z, i) => i > 0 && i + 1 < zs.length && z > zs[i - 1] && z >= zs[i + 1]).length;
      expect([side, y, ridges, Math.max(...zs) - Math.min(...zs)]).toEqual([side, y, 6, expect.closeTo(depth(a, b), 2)]);
    }
    // The curtains themselves: each one cloth of the wine, its every face looking out and turned no more than 45° from the crowd; and
    // its tie-back, a band of the stone round its row 3.2 m up, 3 cm past it at each end and 6 cm before and behind its back.
    const parts = ballroomParts(), curtains = parts.filter((p) => p.hex === SHADES.wine && p.bounds.max.y - p.bounds.min.y > 8);
    expect(curtains.length).toBe(2);
    for (const c of curtains) {
      const at = c.part.geometry.getAttribute("position"), index = Array.from(c.part.geometry.index!.array);
      let most = 0;
      for (let t = 0; t < index.length; t += 3) {
        const [p, q, r] = [index[t], index[t + 1], index[t + 2]].map((i) => new THREE.Vector3(at.getX(i), at.getY(i), at.getZ(i)));
        const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize();
        expect(n.z > 0).toBe(true);
        most = Math.max(most, (Math.acos(n.z) * 180) / Math.PI);
      }
      expect(most < 45).toBe(true);
      const side = Math.sign(c.bounds.min.x + c.bounds.max.x), tie = parts.find((p) => p.kind === "core" && Math.abs(p.bounds.min.y - 3.155) < 1e-6 && Math.sign(p.bounds.min.x) === side)!;
      const box = [...tie.bounds.min.toArray(), ...tie.bounds.max.toArray()].map((v) => Number(v.toFixed(4)));
      expect(box).toEqual(side < 0 ? [-8.95, 3.155, 3.89, -8.39, 3.245, 4.11] : [8.39, 3.155, 3.89, 8.95, 3.245, 4.11]);
      const gathered = c.corners.filter((p) => Math.abs(p.y - 3.2) < 1e-6);
      expect([gathered.length, gathered.every((p) => tie.holds(p))]).toEqual([13, true]);
    }
    // Its foot under the ground, all along it.
    const foot = corners(still).filter((p) => Math.abs(p.y + 0.15) < 1e-6);
    const ground = (x: number, z: number) => { const p = built.group.localToWorld(new THREE.Vector3(x, 0, z)); return height(p.x, p.z) - SHELF_Y; };
    expect([foot.length > 0, foot.every((p) => ground(p.x, p.z) > p.y)]).toEqual([true, true]);
  });

  // The backline: seven amplifiers on the floor of the wings, each read by its faces, which look the way the amplifier is turned, in
  // from facing the crowd to the band.
  it("stands the backline on the floor at the wings, outboard of every player: at the crowd's left the organ's rotary speaker, two stacks of two cabinets under a head and a combo; at its right a combo and two stacks of one cabinet under a head, none of them over 96 cm; each turned in to the band, each grille and panel framed hard edged in the tolex with a piping of the stone round each grille, and a handle on each top", () => {
    const parts = ballroomParts(), wing = parts.filter((p) => p.kind !== "post" && p.kind !== "platform" && (p.type !== "BufferGeometry" || p.middle !== null));
    const backline = wing.filter((p) => p.bounds.max.y < 4 && p.bounds.min.y > 1 && p.bounds.max.z < 2 && Math.abs(p.bounds.getCenter(new THREE.Vector3()).x) < 8.9 && Math.abs(p.bounds.getCenter(new THREE.Vector3()).x) > 7.5);
    const all = backline.flatMap((p) => p.corners);
    // On the floor and inside its edge, 1.2 m up, the lowest of each wing's corners on it; outboard of every player's place.
    expect([Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => Math.hypot(p.x, p.z))) <= FLOOR_REACH + 1e-6]).toEqual([expect.closeTo(1.2, 6), true]);
    // Every player of the line-ups of its years (band.js STAGING) stands at least 1.4 m in from them.
    const players = [...new Set(LINEUPS.filter((row) => row[0] <= "1970-12-31").map((row) => (row[2] as string[]).join(" ")))].flatMap((roles) => PLACES[roles].players);
    const inner = Math.min(...all.map((p) => Math.abs(p.x)));
    expect([Number(inner.toFixed(2)), inner - Math.max(...players.map((p) => Math.abs(p[1]))) > 1.4]).toEqual([7.82, true]);
    // The faces, by side and by turn, and their middles' shades.
    const turn = (p: (typeof parts)[number]) => { const n = facing(p), side = Math.sign(p.bounds.getCenter(new THREE.Vector3()).x); return [side, Number(Math.asin(-side * n.x).toFixed(5)), Number(n.y.toFixed(5)) + 0]; };
    const faces = backline.filter((p) => p.middle !== null).map((p) => [...turn(p), p.middle!]);
    const { dark, stone, grey, grille } = SHADES, order = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[3] - b[3];
    expect(faces.sort(order)).toEqual([
      // The rotary speaker's two louvres; each stack's two grilles and its head; the combo's grille and its panel.
      [-1, 1.2, 0, dark], [-1, 1.2, 0, dark], [-1, 0.95, 0, grille], [-1, 0.95, 0, grille], [-1, 0.95, 0, stone], [-1, 1, 0, grille], [-1, 1, 0, grille], [-1, 1, 0, stone], [-1, 1, 0, grey], [-1, 1, 0, stone],
      // The combo at the back, its grille and its panel; the stack's grille and head; the stack at the front, its grille and head.
      [1, 0.8, 0, grey], [1, 0.8, 0, stone], [1, 1.05, 0, grille], [1, 1.05, 0, stone], [1, 1, 0, grey], [1, 1, 0, stone],
    ].sort(order));
    // Each grille hard edged in its bands: the tolex 7 cm in, the stone's piping 1.8 cm in from that, and the grille; each panel and
    // head the stone, in a frame of the tolex.
    for (const p of backline.filter((p) => p.middle === grille || (p.middle === grey && p.part.geometry.getAttribute("color").count === 20))) {
      const at = p.part.geometry.getAttribute("position"), colour = p.part.geometry.getAttribute("color");
      const shade = (i: number) => new THREE.Color(colour.getX(i), colour.getY(i), colour.getZ(i)).getHex();
      expect([p.name, colour.count, [0, 7, 8, 15, 16, 19].map(shade), Number((at.getX(4) - at.getX(0)).toFixed(5)), Number((at.getX(12) - at.getX(8)).toFixed(5))]).toEqual([p.name, 20, [dark, dark, stone, stone, p.middle, p.middle], 0.07, 0.018]);
    }
    expect(backline.filter((p) => p.middle === stone).every((p) => p.part.geometry.getAttribute("color").count === 12)).toBe(true);
    // The tallest, a stack of two at the crowd's left, 1.74 m over the floor to its handle's top; at the right none over 0.96.
    const top = (side: number) => Math.max(...backline.filter((p) => Math.sign(p.bounds.min.x) === side).map((p) => p.bounds.max.y)) - 1.2;
    expect([top(-1), top(1)]).toEqual([expect.closeTo(1.74, 5), expect.closeTo(0.96, 5)]);
    // A handle on the top of each but the rotary speaker.
    const handles = backline.filter((p) => p.type === "BoxGeometry" && p.name.includes("0.26 × 0.04 × 0.05"));
    expect(handles.length).toBe(6);
    // Each box rests, the lowest at the floor and every other on what is under it, read by a ray down from just over its foot; but the
    // rotary speaker's slats, three across each louvre, each 1 mm proud of it: straight back from a slat's middle, the louvre's slot.
    const { built, still } = stageFor(BALLROOM_DAY), ray = new THREE.Raycaster(), colour = still.geometry!.getAttribute("color");
    const slat = (p: (typeof parts)[number]) => (p.part.geometry.parameters as { depth?: number } | undefined)?.depth === 0.015;
    for (const p of backline.filter((p) => p.type === "BoxGeometry" && !slat(p))) {
      const foot = p.bounds.getCenter(new THREE.Vector3()).setY(p.bounds.min.y + 0.001);
      ray.set(foot.applyMatrix4(built.group.matrixWorld), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(still)[0];
      expect([p.name, hit !== undefined && hit.distance <= 0.002]).toEqual([p.name, true]);
    }
    const slats = backline.filter(slat);
    expect(slats.length).toBe(6);
    for (const p of slats) {
      const middle = p.bounds.getCenter(new THREE.Vector3()), back = new THREE.Vector3().setFromMatrixColumn(p.part.matrix, 2).normalize().negate();
      ray.set(middle.applyMatrix4(built.group.matrixWorld), back.transformDirection(built.group.matrixWorld));
      const hit = ray.intersectObject(still)[0] as unknown as { distance: number; face: { a: number } };
      expect([p.name, hit.distance, new THREE.Color(colour.getX(hit.face.a), colour.getY(hit.face.a), colour.getZ(hit.face.a)).getHex()]).toEqual([p.name, expect.closeTo(0.0085, 5), dark]);
    }
  });

  // The PA, read from its parts: at each side, before the curtain, two bass horns of the platform's wood, one on the other on the
  // ground, and on them a horn.
  it("stands the PA on the ground at each side, before the curtain: two bass horns one on the other, each face its mouth, and on them a horn, its mouth 96 by 44 cm, its walls flaring 50 cm from its throat, the grey inside shading to the speakers' shade at the throat and the wood outside, three vanes across it and a rim of the grey round its mouth, its driver behind it on a block; all of it turned 0.15 rad in to the crowd's middle, its foot at the lowest of the ground under it and each part on the one under it", () => {
    const parts = ballroomParts(), { built } = stageFor(BALLROOM_DAY), { wood, grey, speaker } = SHADES;
    const ground = (x: number, z: number) => { const p = built.group.localToWorld(new THREE.Vector3(x, 0, z)); return height(p.x, p.z) - SHELF_Y; };
    for (const side of [-1, 1]) {
      const pa = parts.filter((p) => Math.min(side * p.bounds.min.x, side * p.bounds.max.x) > 8.5 && p.bounds.min.z > 4.1 && p.bounds.max.y < 3);
      const label = (p: (typeof pa)[number]) => `${p.type} ${(p.hex ?? p.middle)!.toString(16)}`;
      expect([side, pa.map(label).sort()]).toEqual([side, [
        ...Array(2).fill(`BoxGeometry ${wood.toString(16)}`), `BoxGeometry ${speaker.toString(16)}`, `BoxGeometry ${grey.toString(16)}`,
        ...Array(6).fill(`BufferGeometry ${wood.toString(16)}`), ...Array(5).fill(`BufferGeometry ${speaker.toString(16)}`), `BufferGeometry ${grey.toString(16)}`,
      ].sort()]);
      // Every face turned in: the bass horns' faces and their mouths, and the horn's rim.
      const n = new THREE.Vector3(-side * Math.sin(0.15), 0, Math.cos(0.15));
      const flat = pa.filter((p) => p.type === "BufferGeometry" && Math.max(...p.corners.map((c) => c.dot(n))) - Math.min(...p.corners.map((c) => c.dot(n))) < 1e-6);
      expect([side, flat.length]).toEqual([side, 5]);
      for (const p of flat) expect([side, p.name, facing(p).toArray().map((v: number) => Number(v.toFixed(5)) + 0)]).toEqual([side, p.name, n.toArray().map((v: number) => Number(v.toFixed(5)) + 0)]);
      // The column, from the ground up: the bass horns, the lowest on or in the ground at every corner of its foot, and on it at the
      // lowest; the horn's rim and the driver's block on the upper; the driver on its block.
      const boxes = pa.filter((p) => p.type === "BoxGeometry").sort((a, b) => a.bounds.min.y - b.bounds.min.y || b.bounds.max.y - a.bounds.max.y);
      const bins = boxes.filter((b) => b.hex === wood), foot = bins[0].corners.filter((c) => Math.abs(c.y - bins[0].bounds.min.y) < 1e-6);
      expect([side, foot.length, Math.min(...foot.map((c) => ground(c.x, c.z) - c.y))]).toEqual([side, 4, expect.closeTo(0, 6)]);
      expect([side, bins.map((b) => Number((b.bounds.max.y - b.bounds.min.y).toFixed(5)))]).toEqual([side, [0.9, 0.9]]);
      const bin = bins[1].bounds.max.y, block = boxes.find((b) => b.hex === grey)!, driver = boxes.find((b) => b.hex === speaker)!;
      const rim = pa.find((p) => p.middle === grey)!;
      expect([side, bins[1].bounds.min.y - bins[0].bounds.max.y, block.bounds.min.y - bin, driver.bounds.min.y - block.bounds.max.y, rim.bounds.min.y - bin]).toEqual([side, ...Array(4).fill(expect.closeTo(0, 6))]);
      // The horn: its four walls' corners, in the PA's own frame, the mouth's on its face and the throat's 50 cm behind it; inside, the
      // grey at the mouth and the speakers' shade at the throat, and outside the wood; and its three vanes, upright, from the mouth to
      // the throat, the grey shading to the speakers' shade on both sides.
      const t = side * 0.15, local = (p: THREE.Vector3) => {
        const q = p.clone().sub(new THREE.Vector3(side * 9.05, 0, 4.9));
        return [q.x * Math.cos(t) + q.z * Math.sin(t), q.y, -q.x * Math.sin(t) + q.z * Math.cos(t)].map((v) => Number(v.toFixed(4)) + 0);
      };
      const shades = (p: (typeof pa)[number]) => { const c = p.part.geometry.getAttribute("color"); return Array.from({ length: c.count }, (_, i) => new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHex()); };
      const walls = pa.filter((p) => p.middle === wood && !flat.includes(p));
      expect([side, walls.length, walls.every((w) => shades(w).join() === [grey, grey, speaker, speaker, wood, wood, wood, wood].join())]).toEqual([side, 4, true]);
      const y0 = bin + 0.03, at = [...new Set(walls.flatMap((w) => w.corners.map((c) => local(c).join(" "))))].sort();
      expect([side, at]).toEqual([side, [
        [-0.48, y0, 0], [0.48, y0, 0], [0.48, y0 + 0.44, 0], [-0.48, y0 + 0.44, 0],
        [-0.07, y0 + 0.17, -0.5], [0.07, y0 + 0.17, -0.5], [0.07, y0 + 0.27, -0.5], [-0.07, y0 + 0.27, -0.5],
      ].map((p) => p.map((v) => Number(v.toFixed(4)) + 0).join(" ")).sort()]);
      const vanes = pa.filter((p) => p.middle === speaker && !flat.includes(p));
      expect([side, vanes.length, vanes.every((v) => shades(v).join() === [grey, grey, speaker, speaker, grey, grey, speaker, speaker].join())]).toEqual([side, 3, true]);
      const across = vanes.map((v) => v.corners.map(local)).map((cs) => [...new Set(cs.filter((c) => c[2] === 0).map((c) => c[0]))].concat([...new Set(cs.filter((c) => c[2] === -0.5).map((c) => c[0]))]));
      expect([side, across.sort((a, b) => a[0] - b[0])]).toEqual([side, [[-0.24, -0.035], [0, 0], [0.24, 0.035]]]);
    }
  });

  // The apron and its nosing, read from their parts and by rays down at the floor's edge.
  it("faces the platform's front between the posts with an apron: ten panels of the platform's wood framed in the paler wood, 1 cm out from the platform's side, from 5 mm under the floor's edge down into the ground, two to a side and one on each side a post stands in, 2 cm clear of the post; and over them the nosing, a lip of the paler wood 3 cm high along the floor's edge, 6 cm in over the floor and 2 cm out over the apron, its top to the stage light", () => {
    const parts = ballroomParts(), { built } = stageFor(BALLROOM_DAY), cast = ballroomCast();
    const ground = (x: number, z: number) => { const p = built.group.localToWorld(new THREE.Vector3(x, 0, z)); return height(p.x, p.z) - SHELF_Y; };
    const panels = parts.filter((p) => p.middle === SHADES.wood && p.rim === SHADES.trim);
    expect(panels.length).toBe(10);
    const corner = (k: number) => new THREE.Vector3(9 * Math.sin((k * Math.PI) / 8), 1.2, 9 * Math.cos((k * Math.PI) / 8));
    const slope = (9.5 - 9) / (1.2 + 1.5);
    const sides: Record<number, number> = {};
    for (const p of panels) {
      // Its side: the one whose middle's way it faces; and every corner 1 cm out from that side.
      const n = facing(p), k = Math.round((Math.atan2(n.x, n.z) * 8) / Math.PI - 0.5), mid = ((k + 0.5) * Math.PI) / 8;
      const out = new THREE.Vector3(Math.sin(mid), slope * Math.cos(Math.PI / 16), Math.cos(mid)).normalize();
      sides[k] = (sides[k] ?? 0) + 1;
      expect([p.name, ...n.toArray()]).toEqual([p.name, ...out.toArray().map((v: number) => expect.closeTo(v, 4))]);
      for (const c of p.corners) expect([p.name, c.clone().sub(corner(k)).dot(out)]).toEqual([p.name, expect.closeTo(0.01, 5)]);
      expect([p.name, p.bounds.max.y, p.bounds.min.y]).toEqual([p.name, expect.closeTo(1.195 + 0.01 * out.y, 5), expect.closeTo(-0.25 + 0.01 * out.y, 5)]);
      const low = p.corners.filter((c) => c.y < p.bounds.min.y + 1e-4);
      expect([p.name, low.length, low.every((c) => ground(c.x, c.z) > c.y)]).toEqual([p.name, 2, true]);
    }
    expect(sides).toEqual({ [-3]: 1, [-2]: 2, [-1]: 2, 0: 2, 1: 2, 2: 1 });
    // Clear of the posts, whose inner faces are 7.7 m out.
    expect(Math.max(...panels.flatMap((p) => p.corners.map((c) => Math.abs(c.x)))) < 7.7 - 0.02).toBe(true);
    // The nosing, along each side's middle: 1.5 cm out over the apron and 5 cm in over the floor its top, 3 cm over the floor, the
    // paler wood; 7 cm in, the floor.
    const down = new THREE.Vector3(0, -1, 0);
    for (let k = -3; k <= 2; k++) {
      const mid = ((k + 0.5) * Math.PI) / 8, edge = corner(k).add(corner(k + 1)).multiplyScalar(0.5), way = new THREE.Vector3(Math.sin(mid), 0, Math.cos(mid));
      const at = (d: number) => { const hit = cast(edge.clone().addScaledVector(way, d).setY(5), down)!; return [Number(hit.at.y.toFixed(5)), hit.shade]; };
      expect([k, at(0.015), at(-0.05), at(-0.07)]).toEqual([k, [1.23, SHADES.trim], [1.23, SHADES.trim], [1.2, SHADES.wood]]);
    }
    const nosing = parts.find((p) => p.hex === SHADES.trim)!;
    expect([nosing.bounds.min.y, nosing.bounds.max.y, Math.max(...nosing.corners.map((c) => Math.abs(c.x))) < 7.7 - 0.01]).toEqual([expect.closeTo(1.2, 6), expect.closeTo(1.23, 6), true]);
  });

  // The ballroom's still parts stand into one another only where they are built to (BALLROOM_JOINTS).
  it("passes no part through another but where they are joined: a post's foot in the platform and its head in the slab, as on the roof's stage, a clamp's head in the slab, the back wall's head in the slab, and each curtain in its tie-back", () => {
    const { parts, met, loose } = throughOf(BALLROOM_DAY, BALLROOM_JOINTS);
    expect(loose).toEqual([]);
    // Of PARTS parts: the two posts' feet and heads, a clamp over each of the rig's 8 lamps, the back wall, and the two curtains.
    expect([parts.length, ...met.values()]).toEqual([113, 2, 2, 8, 1, 2]);
  });

  // The band and its furniture are band.js's (STAGING), as on every stage: each line-up of the ballroom's years stands where band.js
  // stands it, which is where it stood on the roof's stage.
  it("stands the band where it stands: each line-up of its years, each player in band.js's place for them, facing band.js's way", () => {
    for (const date of ["1966-02-25", "1968-01-17", BALLROOM_DAY, "1970-08-05"]) {
      const roles = (lineupOn(date).roles as string[]).join(" "), want = PLACES[roles].players;
      const places = stageFor(date).built.band.players.map((p: { role: string; g: THREE.Object3D }) => [p.role, Number(p.g.position.x.toFixed(6)), Number(p.g.position.z.toFixed(6)), Number(p.g.rotation.y.toFixed(6))]);
      expect([date, places]).toEqual([date, want.map(([role, x, z, turn]) => [role, x, z, turn])]);
    }
  });

  // Nothing lit is new on the ballroom's stage: what is lit is the roof's stage's own, and its new parts are in the stage's own shades.
  // Its group is held whole against the hall's on 1971-01-21, the same line-up.
  it("changes nothing lit: the panel, the stage light and the rig are the roof's stage's, and the ballroom's still parts are the stage's own dark, wood and stone, the truss's grey, the grilles' and the PA's speakers', and two colours of its own, the curtains' wine and the apron's paler wood, in the one still mesh, which glows nowhere; and nothing else of the stage's group is new", () => {
    nothingLit("1970-12-31", "1971-01-21", Object.values(SHADES));
  });

  // As the Wall's: the still mesh is one (landmarks.js mergeStill), so what the ballroom's stage adds is triangles, on every tier alike.
  it("costs no draw call, and 1,636 triangles more than the roof's stage: the still mesh is one, of 1,772 triangles to the roof's 136, on every day of it", () => {
    const triangles = (date?: string) => stageFor(date).still.geometry!.getAttribute("position").count / 3;
    expect([triangles(), triangles("1965-11-01"), triangles("1968-01-17"), triangles(BALLROOM_DAY), triangles("1970-12-31")]).toEqual([136, 1772, 1772, 1772, 1772]);
  });
});

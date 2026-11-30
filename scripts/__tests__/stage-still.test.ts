import { spawnSync } from "child_process";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
// @ts-expect-error -- three ships no types; here it loads from the three devDependency, as the world's modules load it
import { Group, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import pickSchedule from "../../data/pick-schedule.json";
import showCatalog from "../../data/shows.json";
import { BAND_DAYS, BAND_POSE_PHONE, bandPose } from "../../.github/screenshots/band.mjs";
import { FIXED_DAY, STONE_TITLES } from "../../.github/screenshots/near.mjs";
import { STAGE_DAYS, STAGE_POSE_PHONE, STAGE_WHOLE_ALONG, stagePages, stageWholePages, stageWholePath, WALL_DAYS } from "../../.github/screenshots/stage.mjs";
import { partingOptions, TALL, TOP } from "../../public/world/crowd.js";
import { BOUND, FACING, FIRST_EYE, height, SHELF_Y, STAGE, STAGE_COLUMN, STAGE_POSE, STAGE_REACH } from "../../public/world/ground.js";
import { makeBuilders } from "../../public/world/landmarks.js";
import { lineupOn } from "../../public/world/lineup.js";
import { buildPath, outline } from "../../public/world/path.js";
import { budgetFor } from "../../public/world/quality.js";
import { across, gathering, intoAisle, offAxis, onCrowdGround, PERSON } from "../../public/world/seats.js";
import { buildStage, FLOOR, STAGES, stageOn } from "../../public/world/stage.js";
import { CROWD_ROOM, CROWN_R_MAX, STAGE_ROOM } from "../../public/world/trees.js";
import { worldData } from "../../src/components/world/data";
import { showDateFor } from "../../src/lib/pick-schedule";

// The stage's stills (.github/screenshots/stage.mjs). On a day of the Wall of Sound: the day's show must stand on the Wall, and the shoot
// must take them, or the screenshot review reads 1974's stage nowhere. On a phone, each era's stage whole: each day's show must stand
// on its era's stage, and from the pose the phone's view must take in the stage at both sides, with nothing between: no figure of the
// day's crowd, no tree and no landmark. Else the review reads a stage cut at its sides, as #234's did on a phone, or one behind a head.

const ROOT = join(__dirname, "..", "..");
const venue = (show: string) => showCatalog.find((s) => s.date === show)!;
const dayAfter = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

// The whole shoot's plan as SHOOT_PLAN=1 prints it (shards.mjs planFiles): each page's device, path and stills, in the order shot.
type Planned = { device: string; path: string; stills: string[] };
let planned: Planned[] | null = null;
function plan(): Planned[] {
  if (planned) return planned;
  const env: NodeJS.ProcessEnv = { ...process.env, SHOOT_PLAN: "1" };
  for (const name of ["SHARD", "SITE_URL"]) delete env[name];
  const run = spawnSync(process.execPath, [".github/screenshots/shoot.mjs"], { cwd: ROOT, env, encoding: "utf8" });
  expect(run.status, run.stderr).toBe(0);
  planned = (JSON.parse(run.stdout) as { pages: Planned[] }).pages;
  return planned;
}

describe("the Wall of Sound's stills", () => {
  it("is taken on 2027-06-13, whose show, 1974-07-19 at Selland Arena in Fresno, stands on the Wall with the six of 1972 to 1974", () => {
    expect(WALL_DAYS).toEqual([{ day: "2027-06-13", show: "1974-07-19", shot: "1974-07-19-wall" }]);
    for (const { day, show } of WALL_DAYS) {
      expect([day, showDateFor(pickSchedule, day)]).toEqual([day, show]);
      expect([show, stageOn(show).stage, venue(show).venue]).toEqual([show, "wall", "Selland Arena"]);
    }
    expect(lineupOn("1974-07-19").roles).toEqual(["lead", "rhythm", "bass", "drums", "piano", "voice"]);
  });

  it("is the schedule's first day from its rotation's start whose show stands on the Wall in North America: the one before it is of the European tour", () => {
    const wall: string[] = [];
    for (let day = pickSchedule.rotationStart; day <= "2027-06-13"; day = dayAfter(day)) if (stageOn(showDateFor(pickSchedule, day)).stage === "wall") wall.push(day);
    expect(wall.map((day) => [day, venue(showDateFor(pickSchedule, day)).location])).toEqual([
      ["2027-02-16", "Dijon, France"],
      ["2027-06-13", "Fresno, CA, USA"],
    ]);
  });

  it("shoots the stage from the back of the crowd, from among it and from the front, where the band's stills stand, on a desktop and on a phone, and the shoot's plan takes each", () => {
    expect(stagePages()).toEqual([
      { path: "/2027-06-13?pose=crowd", devices: ["desktop", "phone"], shots: ["1974-07-19-wall-crowd"] },
      { path: "/2027-06-13?pose=among", devices: ["desktop", "phone"], shots: ["1974-07-19-wall-among"] },
      ...["desktop", "phone"].map((device) => {
        const { x, z, heading, pitch } = bandPose(device);
        return { path: `/2027-06-13?pose=${x},${z},${heading},${pitch}`, devices: [device], whole: true, shots: ["1974-07-19-wall-front"] };
      }),
    ]);
    const stills = plan().flatMap((page) => page.stills);
    for (const device of ["desktop", "phone"]) for (const shot of ["crowd", "among", "front"]) {
      expect(stills.filter((still) => still === `${device}-1974-07-19-wall-${shot}.png`)).toHaveLength(1);
    }
    // And the Wall whole on a phone (below), which is the only other still of the Wall.
    expect(stills.filter((still) => still.includes("-wall-")).sort()).toEqual([
      ...["desktop", "phone"].flatMap((device) => ["crowd", "among", "front"].map((shot) => `${device}-1974-07-19-wall-${shot}.png`)),
      ...["dusk", "start", "night"].map((shot) => `phone-1974-07-19-wall-whole-${shot}.png`),
    ].sort());
    expect(readFileSync(join(ROOT, ".github/screenshots/shoot.mjs"), "utf8")).toContain("...stagePages(),");
  });
});

// The phone's pose, as main.js places the walk's first-person eye: FIRST_EYE over the ground, along the heading, tilted by the pitch.
type Vec = { x: number; y: number; z: number };
type Pose = { x: number; z: number; heading: number; pitch: number };
const eyeAt = (pose: Pose) => new Vector3(pose.x, height(pose.x, pose.z) + FIRST_EYE, pose.z) as Vec;
// Out from the stage's centre along its axis, toward the hill, and how far a place lies along it and to its side.
const out = { x: Math.sin(FACING), z: Math.cos(FACING) };
const alongOf = (pose: { x: number; z: number }) => (pose.x - STAGE[0]) * out.x + (pose.z - STAGE[1]) * out.z;
// The phone's view from the pose: three's own camera, with the phone tier's field of view (quality.js) in the phone's frame (shoot.mjs).
function phoneView(pose: Pose) {
  const camera = new PerspectiveCamera(budgetFor("phone").fov, 390 / 844, 0.5, 900), eye = eyeAt(pose), level = Math.cos(pose.pitch);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(eye.x - Math.sin(pose.heading) * level, eye.y + Math.sin(pose.pitch), eye.z - Math.cos(pose.heading) * level);
  camera.updateMatrixWorld(true);
  // A point of the world in the frame: x and y from -1 to 1 across it and up it, and whether it lies ahead.
  return (at: Vec) => {
    const seen = new Vector3(at.x, at.y, at.z).project(camera);
    return { x: seen.x as number, y: seen.y as number, ahead: seen.z < 1 };
  };
}
// The column every era's stage stands in (ground.js STAGE_COLUMN), as points round its rim at the ground under it and at its top.
const COLUMN: Vec[] = Array.from({ length: 360 }, (_, k) => {
  const x = STAGE_COLUMN.x + STAGE_COLUMN.r * Math.cos((k * Math.PI) / 180), z = STAGE_COLUMN.z + STAGE_COLUMN.r * Math.sin((k * Math.PI) / 180);
  return [{ x, y: height(x, z), z }, { x, y: STAGE_COLUMN.top, z }];
}).flat();
// The world's seed for a day (src/components/world/data.ts), which deals its crowd (seats.js gathering).
const seedOf = (day: string) => worldData(day, { date: "", venue: "", location: "", avgRating: 0, sourceCount: 0, hasSoundboard: false }, null, [], { set2Start: null, encoreStart: null }).seed;

// Every corner of a built stage (stage.js buildStage) as it stands in the world: its still parts, the light panel and the band at rest,
// but not the rig's beams, which are light that reaches out over the crowd.
function corners(showDate: string): Vec[] {
  const built = buildStage(new Scene(), null, false, new MeshBasicMaterial(), { uC0: { value: null }, uC1: { value: null } }, showDate);
  built.group.updateMatrixWorld(true);
  const all: Vec[] = [];
  const v = new Vector3(), m = new Group().matrix.clone();
  built.group.traverse((o: { isMesh?: boolean; isInstancedMesh?: boolean; count: number; geometry: { getAttribute(n: string): { count: number } }; matrixWorld: unknown; getMatrixAt(i: number, to: unknown): void }) => {
    if (!o.isMesh || o === built.rig.mesh) return;
    const pos = o.geometry.getAttribute("position");
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      if (o.isInstancedMesh) o.getMatrixAt(k, m);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        if (o.isInstancedMesh) v.applyMatrix4(m);
        v.applyMatrix4(o.matrixWorld);
        all.push({ x: v.x, y: v.y, z: v.z });
      }
    }
  });
  return all;
}

beforeAll(() => {
  vi.stubGlobal("window", { devicePixelRatio: 1 });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

describe("each era's stage, whole on a phone", () => {
  it("is taken on one day of the shoot for each era of the stage table, in its order, each day's show standing on that era's stage", () => {
    expect(STAGE_DAYS.map(({ stage }: { stage: string }) => stage)).toEqual(STAGES.map((row: string[]) => row[2]));
    for (const { day, show, stage } of STAGE_DAYS) {
      expect([day, showDateFor(pickSchedule, day)]).toEqual([day, show]);
      expect([show, stageOn(show).stage]).toEqual([show, stage]);
    }
    // Days the shoot loads already: the fixed day, the band's, the Wall's, and 2026-03-01, which its own stills show where the walk
    // starts. The stills' names are each day's own.
    const others = plan().filter((page) => !page.stills.some((still) => still.includes("-whole-"))).map((page) => new URL(page.path, "https://example.test").pathname.slice(1));
    for (const { day } of STAGE_DAYS) expect([day, others.includes(day)]).toEqual([day, true]);
    expect(STAGE_DAYS.map(({ day }: { day: string }) => day)).toEqual(["2026-11-24", "2026-11-27", WALL_DAYS[0].day, FIXED_DAY, "2026-03-01"]);
    expect(STAGE_DAYS.slice(0, 2).map(({ day }: { day: string }) => day)).toEqual(BAND_DAYS.slice(1).map(({ day }: { day: string }) => day));
    expect(new Set(STAGE_DAYS.map(({ shot }: { shot: string }) => shot)).size).toBe(STAGE_DAYS.length);
  });

  it("joins each show at the deepest of its night with the map driving the world, in the song it names, with a minute of it left when the night is shot", () => {
    // How long after the join the night's still may come: some 12 s on CI (the play step's wait for the player, the start still, and
    // the later still's 8 s and its wait for the night's hour), and well inside this on a slow runner.
    const LATE = 30;
    for (const stage of STAGE_DAYS) {
      const url = new URL(stageWholePath(stage), "https://example.test");
      expect(url.pathname).toBe(`/${stage.day}`);
      expect([url.searchParams.get("drive"), url.searchParams.get("at"), url.searchParams.get("t")]).toEqual(["map", String(stage.index), String(stage.seconds)]);
      // The song at the index: where the show has a map, the map's, which the Maps job writes from the tracks the page plays
      // (scripts/analyse-show.mjs, from /api/playing: Relisten's title and listed length) and which is the judge; else the row's own
      // reading of the page's tracks. A map that lands for a show with none today so judges its row by itself, and passes where it is
      // a map of the recording the row was read from.
      const file = join(ROOT, `public/maps/${stage.show}.json`);
      const song = existsSync(file)
        ? ((map) => ({ title: map.tracks[stage.index]?.title, length: map.tracks[stage.index]?.playingDuration }))(JSON.parse(readFileSync(file, "utf8")) as { tracks: { title: string; playingDuration: number }[] })
        : { title: stage.title, length: stage.length };
      expect([stage.show, song.title, (song.length ?? 0) - stage.seconds >= LATE + 60]).toEqual([stage.show, stage.title, true]);
    }
  });

  it("shoots each day on a phone, whole, at dusk as the page opens and at night once K has started the show, before the fixed day's end, and the shoot's plan takes each", () => {
    const pages = stageWholePages(45_000);
    expect(pages).toHaveLength(STAGE_DAYS.length);
    for (const [k, page] of pages.entries()) {
      const { shot } = STAGE_DAYS[k];
      expect(page).toMatchObject({ path: stageWholePath(STAGE_DAYS[k]), devices: ["phone"], whole: true, shots: [`${shot}-dusk`] });
      expect(page.steps).toEqual([expect.objectContaining({ press: "KeyK", waitMs: 45_000, player: true, shot: `${shot}-start`, later: { ms: 8000, shot: `${shot}-night`, night: true } })]);
    }
    const whole = plan().filter((page) => page.stills.some((still) => still.includes("-whole-"))).map(({ device, path, stills }) => ({ device, path, stills }));
    expect(whole).toEqual(STAGE_DAYS.map((stage: (typeof STAGE_DAYS)[number]) => ({ device: "phone", path: stageWholePath(stage), stills: ["dusk", "start", "night"].map((still) => `phone-${stage.shot}-${still}.png`) })));
    expect(readFileSync(join(ROOT, ".github/screenshots/shoot.mjs"), "utf8")).toContain("...stageWholePages(PLAY_WAIT_MS),");
    // Each stands before the fixed day's end on a phone, which plays its show out and forgets the point the fixed day's page saves
    // (Player.tsx finish), so no later step that joins the fixed day's show without naming its place resumes from it.
    const stills = plan().flatMap((page) => page.stills);
    const end = stills.findIndex((still) => still.startsWith("phone-fixed-end"));
    expect(end).toBeGreaterThan(0);
    expect(stills.filter((still) => still.includes("-whole-")).every((still) => stills.indexOf(still) < end)).toBe(true);
  });

  it("is taken from a pose main.js takes, on the stage's axis further up the aisle than the band's phone and ?pose=stage, inside the island and clear of the stage", () => {
    const four = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(new URL(stageWholePath(STAGE_DAYS[0]), "https://example.test").searchParams.get("pose") ?? "");
    expect(four?.slice(1).map(Number)).toEqual([STAGE_POSE_PHONE.x, STAGE_POSE_PHONE.z, STAGE_POSE_PHONE.heading, STAGE_POSE_PHONE.pitch]);
    expect(Math.abs(STAGE_POSE_PHONE.pitch)).toBeLessThanOrEqual(0.8);
    expect(Math.abs(across(STAGE_POSE_PHONE.x, STAGE_POSE_PHONE.z))).toBeLessThan(0.01);
    expect(alongOf(STAGE_POSE_PHONE)).toBeCloseTo(STAGE_WHOLE_ALONG, 1);
    expect(alongOf(STAGE_POSE_PHONE)).toBeGreaterThan(alongOf(BAND_POSE_PHONE) + 10);
    expect(alongOf(STAGE_POSE_PHONE)).toBeGreaterThan(alongOf(STAGE_POSE));
    expect(alongOf(STAGE_POSE_PHONE)).toBeGreaterThan(STAGE_REACH + 1);
    expect(Math.hypot(STAGE_POSE_PHONE.x, STAGE_POSE_PHONE.z)).toBeLessThan(BOUND - 1);
    // It faces the stage: its centre lies within a degree of straight ahead.
    const to = { x: STAGE[0] - STAGE_POSE_PHONE.x, z: STAGE[1] - STAGE_POSE_PHONE.z }, far = Math.hypot(to.x, to.z);
    expect((-Math.sin(STAGE_POSE_PHONE.heading) * to.x - Math.cos(STAGE_POSE_PHONE.heading) * to.z) / far).toBeGreaterThan(Math.cos(Math.PI / 180));
  });

  it("takes in the stage's whole column in the phone's view, with a tenth of the frame to spare at either side and no more than a sixth, and every corner of each era's stage", () => {
    const seen = phoneView(STAGE_POSE_PHONE);
    const column = COLUMN.map(seen);
    expect(column.every((at) => at.ahead)).toBe(true);
    // Its sides: inside 0.9 of the way from the frame's middle to either edge, and past 5/6 of it, so the stage stands as wide as it may.
    const left = Math.min(...column.map((at) => at.x)), right = Math.max(...column.map((at) => at.x));
    expect([left > -0.9, right < 0.9, left < -5 / 6, right > 5 / 6]).toEqual([true, true, true, true]);
    // From its foot to its top, with as much to spare.
    expect(column.every((at) => Math.abs(at.y) < 0.9)).toBe(true);
    // Each era's stage, built as main.js builds it for the day's show: its posts, its wings, its PA, the panel and the band.
    for (const { show, stage } of STAGE_DAYS) {
      const all = corners(show).map(seen);
      expect([stage, all.length > 10_000, all.filter((at) => !at.ahead || Math.abs(at.x) > 0.9 || Math.abs(at.y) > 0.9).length]).toEqual([stage, true, 0]);
    }
  });

  it("stands where no figure of each day's crowd, at the tallest a figure stands, hides any of the stage higher than a player's head on the deck", () => {
    // The tallest figure's head, its size the largest the parting is reckoned for (crowd.js partingOptions: `top` is TOP of that size),
    // and how near the visitor the crowd lets anyone stand: one nearer steps out to `keep`, away from them.
    const { top, keep } = partingOptions(PERSON / TALL), tallest = (top / TOP) * TALL;
    expect(tallest).toBeCloseTo(PERSON * 1.08, 6);
    const eye = eyeAt(STAGE_POSE_PHONE), seen = phoneView(STAGE_POSE_PHONE);
    // How high up the stage's column a figure's head at (x, y, z) hides it: where the line from the eye over the head comes down to the
    // column, over the stage's shelf; or nothing where the line misses the column.
    const hides = (x: number, y: number, z: number) => {
      const dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d;
      const cx = STAGE_COLUMN.x - eye.x, cz = STAGE_COLUMN.z - eye.z, b = cx * ux + cz * uz, c = cx * cx + cz * cz - STAGE_COLUMN.r ** 2;
      if (b <= d || b * b < c) return -Infinity;
      return eye.y + ((y - eye.y) * (b - Math.sqrt(b * b - c))) / d - SHELF_Y;
    };
    // A player's head on the deck: everything of the stage over it, the posts, the wings' tops, the PA's upper half, the roof and the
    // panel, is seen whole; under it the front rows, at the stage's foot, hide as much as a crowd's front does at a stage.
    const limit = FLOOR + PERSON;
    let most = -Infinity;
    for (const { day } of STAGE_DAYS) {
      const crowd = gathering(seedOf(day));
      // The visitor stands in the day's aisle, which no seat stands in.
      const { along } = offAxis(STAGE_POSE_PHONE.x, STAGE_POSE_PHONE.z);
      expect([day, intoAisle(crowd.aisle, along, across(STAGE_POSE_PHONE.x, STAGE_POSE_PHONE.z)) > 0.5]).toEqual([day, true]);
      // Every seat of the day's gathering, of which a phone seats the first; each where it stands once the crowd has parted for the
      // visitor, on a phone's ground, which lies up to half a metre over the island's own height (crowd.js buildCrowd).
      let worst = -Infinity;
      for (const seat of crowd.seats as { x: number; z: number }[]) {
        const d = Math.hypot(seat.x - eye.x, seat.z - eye.z), push = Math.max(1, keep / d);
        const x = eye.x + (seat.x - eye.x) * push, z = eye.z + (seat.z - eye.z) * push, y = height(x, z) + 0.5 + tallest;
        // One the crowd moves stands out of the frame, beside or behind the visitor.
        if (push > 1) expect([day, Math.abs(seen({ x, y, z }).x) > 1 || !seen({ x, y, z }).ahead]).toEqual([day, true]);
        worst = Math.max(worst, hides(x, y, z));
      }
      expect([day, worst < limit]).toEqual([day, true]);
      most = Math.max(most, worst);
    }
    // The front rows do hide the stage's foot, over the deck: up to 3 m over the shelf, 1.8 m over the deck.
    expect(most).toBeGreaterThan(FLOOR + 1);
  });

  it("sees the stage past every tree: what it sees of the stage lies where no tree's crown can reach, on the crowd's ground or near the stage", () => {
    // No tree's foot stands within STAGE_ROOM of the stage's centre or within CROWD_ROOM of the crowd's ground, and no crown reaches
    // further than CROWN_R_MAX from its foot (trees.js RULES): so none reaches a point on the crowd's ground, or nearer the stage than
    // STAGE_ROOM less that reach.
    expect(CROWN_R_MAX).toBeLessThan(CROWD_ROOM - 2);
    const eye = eyeAt(STAGE_POSE_PHONE), off: [number, number][] = [];
    // The ground under every line from the eye to the stage's column: from the eye to each point round its rim, and the column inside.
    for (let k = 0; k < 360; k += 2) for (let s = 0; s <= 1; s += 0.01) for (const r of [STAGE_COLUMN.r, STAGE_COLUMN.r / 2]) {
      const a = (k * Math.PI) / 180, tx = STAGE_COLUMN.x + r * Math.cos(a), tz = STAGE_COLUMN.z + r * Math.sin(a);
      const x = eye.x + (tx - eye.x) * s, z = eye.z + (tz - eye.z) * s;
      if (Math.hypot(x - STAGE[0], z - STAGE[1]) >= STAGE_ROOM - CROWN_R_MAX && !onCrowdGround(x, z)) off.push([x, z]);
    }
    expect(off).toEqual([]);
  });

  it("sees the stage past every landmark: the path keeps further from what it sees of the stage than any landmark stands from its song's point", () => {
    // A landmark stands at its song's point on the path or, where the bears' line passes too near, at the nearest spot clear of it, no
    // further than 20 m off (collide.js standClear, which placeLandmarks leaves at its default), and it reaches no further from its
    // middle than the widest of the builders' table's kinds and the standing stones' (path.js outline), as a phone builds them.
    const { BUILDERS, standingStone, moving } = makeBuilders(true) as unknown as { BUILDERS: [unknown, (g: unknown) => void][]; standingStone: (g: unknown, title: string) => void; moving: unknown[] };
    const reachOf = (build: (g: unknown) => void) => {
      const g = new Group();
      build(g);
      return Math.max(0, ...(outline(g, moving) as [number, number][]).map(([x, z]) => Math.hypot(x, z)));
    };
    const widest = Math.max(...BUILDERS.map(([, build]) => reachOf(build)), ...(STONE_TITLES as [number, string][]).map(([, title]) => reachOf((g) => standingStone(g, title))));
    expect(widest).toBeGreaterThan(5);
    const eye = eyeAt(STAGE_POSE_PHONE), path = buildPath();
    // How near a point comes to the lines from the eye to the column's rim, or 0 inside the column.
    const rim = Array.from({ length: 180 }, (_, k) => [STAGE_COLUMN.x + STAGE_COLUMN.r * Math.cos((k * Math.PI) / 90), STAGE_COLUMN.z + STAGE_COLUMN.r * Math.sin((k * Math.PI) / 90)]);
    const fromSight = (px: number, pz: number) => {
      if (Math.hypot(px - STAGE_COLUMN.x, pz - STAGE_COLUMN.z) < STAGE_COLUMN.r) return 0;
      return Math.min(...rim.map(([tx, tz]) => {
        const dx = tx - eye.x, dz = tz - eye.z, t = Math.max(0, Math.min(1, ((px - eye.x) * dx + (pz - eye.z) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(px - eye.x - t * dx, pz - eye.z - t * dz);
      }));
    };
    let nearest = Infinity;
    for (let i = 0; i < 2000; i++) {
      const p = path.at(i / 2000);
      nearest = Math.min(nearest, fromSight(p.x, p.z));
    }
    expect(nearest).toBeGreaterThan(20 + widest);
  });
});

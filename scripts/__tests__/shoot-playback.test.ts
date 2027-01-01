import { execFileSync } from "child_process";
import { join } from "path";
import { afterEach, expect, it, vi } from "vitest";
import { afterShowReady, nightReady, playbackChecks } from "../../.github/screenshots/playback.mjs";
import { fileFailures } from "../../.github/screenshots/ride.mjs";
import { DAYBREAK, FIRST_LIGHT, followHour } from "../../public/world/night.js";

// The real plan stops before loading Playwright, opening a site or fetching any assets.
const env: NodeJS.ProcessEnv = { ...process.env, SHOOT_PLAN: "1" };
delete env.SHARD;
delete env.SITE_URL;
const { pages, playback } = JSON.parse(execFileSync(process.execPath, [join(__dirname, "../../.github/screenshots/shoot.mjs")], { env, encoding: "utf8" })) as {
  pages: { path: string; stills: string[] }[];
  playback: { playing: string[]; transitions: string[]; deliberate: string[] };
};

it("requires playback from Play or K through later stills, until the show ends, the day turns or the timer expires", () => {
  expect(playback.playing).toEqual(expect.arrayContaining([
    "phone-playing.png", "phone-ride-settled.png", "desktop-fixed-path-night-start.png", "desktop-fixed-path-night.png",
    "desktop-fixed-crowd-moon.png", "phone-fixed-band-start.png", "phone-fixed-band.png", "phone-fixed-arena-whole-night.png",
    "desktop-fixed-end-start.png", "desktop-fixed-turn-start.png", "desktop-fixed-sleep-30.png",
    "desktop-fixed-newday-ride-woken.png", "desktop-2026-03-01-seek-playing.png",
  ]));
  for (const file of ["desktop-2026-03-01-seek-before-join", "desktop-fixed-end", "desktop-fixed-turned",
    "desktop-fixed-slept", "desktop-fixed-cursor-back", "phone-fixed-newday-tapped"]) {
    expect(playback.playing).not.toContain(`${file}.png`);
    expect(playback.transitions).toContain(`${file}.png`);
  }
});

// Run the shoot's own page reads against a synthetic <main>. Change its mark while the still is being taken.
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
function shoot() {
  const failures: string[] = [], saved: string[] = [];
  const checks = playbackChecks(playback, fileFailures(failures));
  async function take(file: string, before?: string, after = before, audio: object[] = []) {
    const main = { dataset: { state: before } };
    vi.stubGlobal("document", { querySelector: (selector: string) => selector === "main" ? main : null, querySelectorAll: () => audio });
    await checks.take({
      evaluate: async (read: () => unknown) => read(),
      screenshot: async ({ path }: { path: string }) => {
        saved.push(path);
        main.dataset.state = after;
      },
    }, file, { path: file });
    checks.logged(file, after);
  }
  return { failures, saved, take, summary: checks.summary };
}

it("leaves the end and day-turn start stills time to finish before playback ends or navigation starts", async () => {
  const run = shoot();
  for (const file of ["desktop-fixed-end-start.png", "desktop-fixed-turn-start.png", "phone-fixed-end-start.png"]) {
    const page = pages.find(({ stills }) => stills.includes(file))!;
    const params = new URL(page.path, "https://example.test").searchParams;
    expect(params.get("at")).toBe("18");
    expect(params.get("t")).toMatch(/^\d+$/);
    expect(params.has("day")).toBe(file.includes("turn"));
    // In the failed desktop run the first state read was 6 s into the excerpt. Allow the full 30 s capture timeout too.
    const remaining = 287 - Number(params.get("t"));
    await run.take(file, remaining > 6 ? "playing" : "idle", remaining > 6 + 30 ? "playing" : "idle");
  }
  expect(run.failures).toEqual([]);
});

it("waits for the past offer or the new day's player, including a browser that pauses on arrival", () => {
  const main = { dataset: { state: "playing" } };
  const world = { dataset: { world: "ready" } };
  const location = { pathname: "/2026-10-20" };
  const nodes = new Map<string, object>([["main", main], ["#world", world]]);
  vi.stubGlobal("location", location);
  vi.stubGlobal("document", { querySelector: (selector: string) => nodes.get(selector) });
  expect(afterShowReady("day")).toBe(false);
  main.dataset.state = "idle";
  expect(afterShowReady("past")).toBe(false);
  nodes.set("[data-next='past']", {});
  expect(afterShowReady("past")).toBe(true);
  location.pathname = "/";
  main.dataset.state = "loading";
  expect(afterShowReady("day")).toBe(false);
  world.dataset.world = "loading";
  main.dataset.state = "playing";
  expect(afterShowReady("day")).toBe(false);
  world.dataset.world = "ready";
  for (const state of ["playing", "paused", "error", "stalled"]) {
    main.dataset.state = state;
    expect(afterShowReady("day")).toBe(true); // Capture the bad states immediately so the guard sees them.
  }
});

it.each(["crowd", "path"])("can shoot desktop daybreak from the %s before the show ends on a slow renderer", (pose) => {
  const page = pages.find(({ stills }) => stills.includes(`desktop-fixed-${pose}-daybreak.png`))!;
  const params = new URL(page.path, "https://example.test").searchParams;
  expect(params.get("pose")).toBe(pose);
  expect(params.get("at")).toBe("18");
  expect(params.get("t")).toMatch(/^\d+$/);
  // Run 53041254560 drew these views in 1.13–1.22 s per frame. Each advances at most 50 ms of world time.
  for (const frame of [0.25, 1.1333, 1.2166, 1.25]) {
    const night = { show: FIRST_LIGHT, hour: 0 };
    vi.stubGlobal("window", { __hill: { night } });
    let position = Number(params.get("t"));
    while (position < 287) {
      position += frame;
      night.show = FIRST_LIGHT + (DAYBREAK - FIRST_LIGHT) * position / 287;
      night.hour = followHour(night.hour, night.show, Math.min(0.05, frame));
      if (nightReady(true)) break;
    }
    expect(night.hour).toBeGreaterThanOrEqual(1.94);
    expect(night.show).toBeGreaterThanOrEqual(1.95);
    expect(position + 30, `frame time ${frame}s plus a full screenshot timeout`).toBeLessThan(287);
  }
});

it("reports the three observed stalls and distinguishes media readiness without logging sources", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const run = shoot();
  const audio = [{ readyState: 2, networkState: 2, currentTime: 2, paused: false, src: "private" }];
  await run.take("phone-ride.png", "playing", "stalled", audio);
  await run.take("phone-ride-settled.png", "playing");
  await run.take("phone-fixed-shelf-frame-back.png", "stalled", "stalled", audio);
  await run.take("desktop-reduced-ride-settled.png", "stalled", "stalled", [{ ...audio[0], readyState: 4 }]);
  expect(run.failures).toEqual([
    "phone-ride.png: player state playing → stalled, expected playing",
    "phone-fixed-shelf-frame-back.png: player state stalled",
    "desktop-reduced-ride-settled.png: player state stalled, expected playing",
  ]);
  const lines = log.mock.calls.flat().join("\n");
  expect(lines).toMatch(/phone-ride\.png.*after.*"readyState":2/);
  expect(lines).toMatch(/desktop-reduced-ride-settled\.png.*before.*"readyState":4/);
  expect(lines).not.toContain("private");
});

it("keeps the stills, fails for either bad reading and names each spoiled file once, including a later shot", async () => {
  const run = shoot();
  await run.take("phone-playing.png", "error", "playing");
  await run.take("desktop-fixed-path-night-start.png", "playing");
  await run.take("desktop-fixed-path-night.png", "playing", "stalled");
  await run.take("desktop-fixed-end.png", "error");
  expect(run.saved).toEqual(["phone-playing.png", "desktop-fixed-path-night-start.png", "desktop-fixed-path-night.png", "desktop-fixed-end.png"]);
  expect(run.failures).toEqual([
    "phone-playing.png: player state error → playing, expected playing",
    "desktop-fixed-path-night.png: player state playing → stalled, expected playing",
    "desktop-fixed-end.png: player state error",
  ]);
  expect(run.summary()).toContain("Unexpected error or stall: 3\n- `phone-playing.png` (`error → playing`)\n- `desktop-fixed-path-night.png` (`playing → stalled`)\n- `desktop-fixed-end.png` (`error`)");
});

it.each(["idle", "loading", "paused", undefined])("rejects %s when playback is required", async (state) => {
  const run = shoot();
  await run.take("phone-fixed-band.png", state);
  expect(run.failures).toEqual([`phone-fixed-band.png: player state ${state ?? "missing"}, expected playing`]);
  expect(run.summary()).toContain("Other stills missing playback: 1");
});

it.each(["capture", "second read"])("keeps the first stall and the original exception when the %s fails", async (at) => {
  const file = "desktop-fixed-turn-start.png";
  const failures: string[] = [];
  const checks = playbackChecks(playback, fileFailures(failures));
  const error = new Error(at);
  let saved = false;
  const page = {
    evaluate: async () => {
      if (saved) throw error;
      return { state: "stalled" };
    },
    screenshot: async () => {
      if (at === "capture") throw error;
      saved = true;
    },
  };
  await expect(checks.take(page, file, { path: file })).rejects.toBe(error);
  const report = checks.summary();
  expect(report).toContain("Unexpected error or stall: " + (saved ? 1 : 0));
  if (!saved) expect(report).toContain("Failed captures (state before capture): 1");
  expect(report).toContain("- `desktop-fixed-turn-start.png` (`stalled`)");
  expect(report.split(file)).toHaveLength(2);
});

it("allows a ride to start while loading but catches a stall that clears before the page log", async () => {
  const run = shoot();
  await run.take("phone-fixed-ride-key.png", "loading");
  await run.take("phone-fixed-shelf-frame-ride.png", "stalled", "playing");
  await run.take("desktop-fixed-turned.png", "error", "paused");
  expect(run.failures).toEqual([
    "phone-fixed-shelf-frame-ride.png: player state stalled → playing",
    "desktop-fixed-turned.png: player state error → paused",
  ]);
});

it("keeps deliberate errors and retries separate, and allows the expected pauses, end and pre-join seek", async () => {
  const run = shoot();
  await run.take("desktop-fixed-lookup-failed-ride.png", "error");
  await run.take("phone-fixed-no-recording.png", "error");
  await run.take("phone-fixed-track-failed.png", "error");
  await run.take("phone-fixed-track-retry.png", "stalled");
  await run.take("desktop-fixed-slept.png", "paused");
  await run.take("desktop-fixed-end.png", "idle");
  await run.take("phone-fixed-newday-tapped.png", "paused");
  await run.take("desktop-2026-03-01-seek-before-join.png", "idle");
  expect(run.failures).toEqual([]);
  expect(run.summary()).toContain("Unexpected error or stall: 0");
  expect(run.summary()).toContain("Deliberate failures: 4");
  expect(run.summary()).toContain("`phone-fixed-track-retry.png` (`stalled`)");
});

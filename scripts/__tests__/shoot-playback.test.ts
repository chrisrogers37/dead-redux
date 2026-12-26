import { execFileSync } from "child_process";
import { join } from "path";
import { afterEach, expect, it, vi } from "vitest";
import { playbackChecks } from "../../.github/screenshots/playback.mjs";
import { fileFailures } from "../../.github/screenshots/ride.mjs";

// The real plan stops before loading Playwright, opening a site or fetching any assets.
const env: NodeJS.ProcessEnv = { ...process.env, SHOOT_PLAN: "1" };
delete env.SHARD;
delete env.SITE_URL;
const { playback } = JSON.parse(execFileSync(process.execPath, [join(__dirname, "../../.github/screenshots/shoot.mjs")], { env, encoding: "utf8" })) as {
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
afterEach(() => vi.unstubAllGlobals());
function shoot() {
  const failures: string[] = [], saved: string[] = [];
  const checks = playbackChecks(playback, fileFailures(failures));
  async function take(file: string, before?: string, after = before) {
    const main = { dataset: { state: before } };
    vi.stubGlobal("document", { querySelector: (selector: string) => selector === "main" ? main : null });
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

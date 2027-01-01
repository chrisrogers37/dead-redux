import { logText, summaryText } from "../../scripts/job-text.mjs";
import { evaluateAcrossNavigation } from "./assets.mjs";
import { stillFiles } from "./shards.mjs";

// Run in the page. The dated page is already playing before the day turns, so check that navigation finished too.
export function afterShowReady(next) {
  const state = document.querySelector("main")?.dataset.state;
  if (next === "past") return state === "idle" && !!document.querySelector("[data-next='past']");
  if (next !== "day" || location.pathname !== "/") return false;
  const world = document.querySelector("#world")?.dataset.world;
  // As on Play, capture a stall or error so the still fails instead of waiting for recovery.
  return (world === "ready" || world === "fallback") && ["playing", "paused", "stalled", "error"].includes(state);
}

// A slow desktop joins earlier for daybreak. Matching the two clocks alone can then give a first-light still.
// At hour 1.94 the sun's edge is on the horizon and the beams are at about half strength (night.js).
export function nightReady(daybreak) {
  const n = window.__hill?.night;
  return !!n && Math.abs(n.hour - n.show) < 0.05 && (!daybreak || (n.hour >= 1.94 && n.show >= 1.95));
}

// Play and K start a run of playing stills on one page, including later shots and the ride.
// A step or its later shot can end that requirement, e.g. when the sleep timer expires.
export function playbackPlan({ pages }) {
  const playing = [], transitions = [], deliberate = [];
  for (const [device, list] of pages) for (const page of list) {
    const lookup = new URLSearchParams(page.path.split("?")[1]).get("lookup");
    if (page.failAudio || lookup === "failed" || lookup === "missing") {
      deliberate.push(...stillFiles(device, page));
      continue;
    }
    let needed = false;
    for (const step of page.steps ?? []) {
      for (const still of step.later ? [step, step.later] : [step]) {
        needed = still.playing ?? needed;
        const file = `${device}-${still.shot}.png`;
        if (needed) playing.push(file);
        // A ride can start while the show loads. Check for stalls and errors there and during pauses and navigation too.
        else if (still.ride || still.player || still.playing === false) transitions.push(file);
      }
    }
  }
  return { playing, transitions, deliberate };
}

// Keep the evidence even on failure. A recovery after the screenshot cannot clear a bad reading before it.
export function playbackChecks({ playing, transitions, deliberate }, perFile) {
  const sampled = new Set([...playing, ...transitions]);
  const stalledOrFailed = new Map(), other = new Map(), expected = new Map(), failedCaptures = new Map();
  async function stateNow(page, file, when) {
    const { state, audio } = await evaluateAcrossNavigation(page, () => {
      const state = document.querySelector("main")?.dataset.state ?? null;
      // Keep the media evidence from this same instant, before a recovery or reload. Never log media URLs.
      const audio = state === "stalled" || state === "error"
        ? Array.from(document.querySelectorAll("audio"), (el) => ({
            paused: el.paused, readyState: el.readyState, networkState: el.networkState, currentTime: el.currentTime, error: el.error?.code,
          }))
        : null;
      return { state, audio };
    });
    if (audio?.length) console.log(logText(`media ${file} ${when} ${state} ${JSON.stringify(audio)}`));
    return state;
  }
  function observe(file, ...states) {
    const interrupted = states.some((state) => state === "error" || state === "stalled");
    const required = playing.includes(file);
    if (!interrupted && (!required || states.every((state) => state === "playing"))) return;
    const seen = [...new Set(states.map((state) => state ?? "missing"))].join(" → ");
    if (deliberate.includes(file)) {
      expected.set(file, seen);
      return;
    }
    (interrupted ? stalledOrFailed : other).set(file, seen);
    perFile.fail(file, logText(`player state ${seen}${required ? ", expected playing" : ""}`));
  }
  return {
    async take(page, file, options) {
      if (!sampled.has(file)) return page.screenshot(options);
      const before = await stateNow(page, file, "before");
      // Count a saved still even if its second read fails. A failed capture has no confirmed still to count.
      let saved = false, after;
      try {
        await page.screenshot(options);
        saved = true;
        after = await stateNow(page, file, "after");
      } catch (error) {
        if (saved) observe(file, before);
        else failedCaptures.set(file, before ?? "missing");
        throw error;
      }
      observe(file, before, after);
    },
    // Other stills already have a state reading in the page log. A pause or an ended show is fine there.
    logged(file, state) {
      if (!sampled.has(file)) observe(file, state);
    },
    summary() {
      const lines = ["### Playback"];
      const groups = [["Unexpected error or stall", stalledOrFailed], ["Other stills missing playback", other], ["Deliberate failures", expected]];
      if (failedCaptures.size) groups.push(["Failed captures (state before capture)", failedCaptures]);
      for (const [label, files] of groups) {
        lines.push("", `${label}: ${files.size}`);
        for (const [file, state] of files) lines.push(`- ${summaryText(file)} (${summaryText(state)})`);
      }
      return lines.join("\n") + "\n";
    },
  };
}

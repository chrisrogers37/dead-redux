/* eslint-disable */
import * as THREE from "three";
import { BAND_GLOW, buildIsland, surfaceOf } from "./island.js";
import { FIRST_EYE, height as islandHeight, stageColumn, TEST_POSES } from "./ground.js";
import { bandMask, buildPath, layout, nearStand, outline, placeLandmarks, buildWalkLine } from "./path.js";
import { makeBuilders, mergeLandmarks } from "./landmarks.js";
import { buildBears, drawLegs, stride } from "./bears.js";
import { buildAvatar } from "./avatar.js";
import { buildSky, skyPair } from "./sky.js";
import { bindInput } from "./input.js";
import { BEAR_GAP, confine, DESCENT_S, enterMode, keepSpot, modeRules, slotAt, slotDistance, walkLimits } from "./modes.js";
import { cranePose, DESCENT_FROM, postPose as poseOver, ridePose, RIG_EASE_S } from "./pose.js";
import { cueClock } from "./clock.js";
import { analyse, analysisStats, listen, mappings, onsetAt, soundStats, startSound } from "./audio.js";
import { buildUp, loadMap, mapDrive, passesPeak } from "./maps.js";
import { beatStep, FIGURES_BPM, figuresTempo } from "./beat.js";
import { buildStage, STAGE_SOUND } from "./stage.js";
import { buildCrowd } from "./crowd.js";
import { crowdPlan, isBetweenSongs, isDrums, isSpace } from "./seats.js";
import { budgetFor, frameSampler, pickTier, stepDown } from "./quality.js";
import { followHour, lookAt, newLook, nightPlan } from "./night.js";
import { buildTrees, cameraWays, placeTrees, TARGET, TREE_REACH, TRUNK_ROOM } from "./trees.js";
import { worldScene } from "./scenes.js";

/* The island is the mark: a hill with two caves, a ring road and a lightning path, under a sky of liquid light.
   The setlist is the path; each song is a landmark; five bears walk it ahead of the listener. */

const container = document.getElementById("world");
const main = document.querySelector("main");
/* The test hooks' query, on preview deployments only: there the server marks <main data-test-hooks="1">. */
const hooks = main.dataset.testHooks === "1" ? new URLSearchParams(location.search) : null;
const data = JSON.parse(document.getElementById("world-data").textContent);
const recipe = worldScene(data.scene);
const layouts = new Map([
  ["garden", () => import("./garden-world.js")],
  ["winterland", () => import("./winterland-world.js")],
  ["red-rocks", () => import("./red-rocks-world.js")],
  ["oakland", () => import("./oakland-world.js")],
  ["coliseum", () => import("./coliseum-world.js")],
  ["shoreline", () => import("./shoreline-world.js")],
]);
const openLayout = layouts.get(recipe?.interior ?? recipe?.terrain);
const venueWorld = openLayout ? await openLayout() : null;
const frameVenueCrane = venueWorld?.frameCrane;
const height = venueWorld?.ground ?? islandHeight;
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const tier = pickTier();
const budget = budgetFor(tier);
const phone = tier === "phone";
const hasShow = data.tracks.length > 0;
/* Without a recording the clock still sums over one stand-in track; it never shapes the path or places a landmark. */
const tracks = hasShow ? data.tracks : [{ title: "Set", duration: 600 }];
const N = tracks.length;
/* The test hook ?as=K:Title, given as often as wanted: song K's landmark is built as a song of that title would have it, so one
   show's page can show every kind of landmark. Only the landmark changes: the song keeps its place, its length and its name. */
const builtAs = new Map((hooks?.getAll("as") ?? []).map((value) => /^(\d+):(.+)$/s.exec(value)).filter(Boolean).map(([, k, title]) => [Number(k), title]));
const landmarkTitle = (k) => builtAs.get(k) ?? tracks[k].title;
/* Where set 2 and the encore begin, from the notes; null where they do not say. */
const set2Start = hasShow ? data.set2Start ?? null : null, encoreStart = hasShow ? data.encoreStart ?? null : null;
/* Where each track starts in the show, in seconds, and the show's length. */
const starts = [];
let total = 0;
for (const t of tracks) { starts.push(total); total += t.duration; }
/* What the crowd does through each track: dances, sits, or both (seats.js). */
const crowdAt = crowdPlan(tracks, set2Start);
/* What each track's title says it holds (seats.js): Drums, Space, or the band tuning or the crowd's noise between songs. */
const heldAt = tracks.map(({ title }) => ({ drums: isDrums(title), space: isSpace(title), between: isBetweenSongs(title) }));
/* The night the show carries the island through, by the show clock (night.js): the last light as set 1 opens, the deepest dark through
   Drums and Space, first light at the encore. */
/* A day without a recording has no night to pass through: it stays in the last light. */
const night = nightPlan(hasShow ? tracks : [], set2Start, encoreStart);

const canvas = document.createElement("canvas");
/* If the page gave up waiting for this module, the still stays and nothing starts. */
if (container.dataset.world !== "fallback") {
  /* Smoothed edges are asked for here or never: the tier says whether (quality.js). */
  const gl = canvas.getContext("webgl2", { antialias: budget.antialias, powerPreference: "low-power", alpha: false });
  if (!gl) {
    container.dataset.world = "fallback";
  } else {
    container.appendChild(canvas);
    start(gl);
  }
}

function start(gl) {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: budget.antialias, powerPreference: "low-power" });
  renderer.setPixelRatio(budget.pixelRatio);
  /* What the world renders at now: the tier's rung 0, until a slow device steps it down. */
  let quality = {
    scale: budget.scale, shadows: budget.shadows, octaves: budget.octaves, bears: budget.bears, stageLight: true, fullCrowd: true, rig: true,
  };
  let rung = 0;
  /* The loop: each frame queues the next. Under reduced motion it runs on only while a control that acts over time is held, and
     each input or state change wakes it for a frame, always at rung 0. A hidden tab's loop sleeps until the tab shows again. */
  let last = performance.now(), raf = 0;
  function wake() {
    if (raf || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x141418, 80, 320);
  const camera = new THREE.PerspectiveCamera(budget.fov, 1, 0.5, 900);
  /* The frame's height, and the now-plate's top edge in it (px from the top; 0.62 of the height without a player), or the top of what
     is left at the frame's foot while the plate is away: on a phone the camera keeps the visitor's bear above it. Measured on a resize
     and when the plate moves (the join, a ride as it settles and wakes, its shelf). */
  let frameH = 1, plateTop = 0;
  function measurePlate() {
    const frameTop = container.getBoundingClientRect().top;
    const plate = document.querySelector("[data-action='play']")?.closest(".plate");
    if (!plate?.closest("[data-shelf='in']")) {
      plateTop = plate ? plate.getBoundingClientRect().top - frameTop : 0.62 * frameH;
      return;
    }
    /* A now-plate put away on its shelf (the page marks the shelf) covers nothing: the bear then stands above what is left at the foot
       of the frame, the stick and, until the first move, the hint, whichever stands higher. One with no box is not on the screen: the
       page hides the stick on a screen 640 px wide or wider, where a phone on its side still has the phone's tier, and the hint goes
       with the first move. With neither, nothing covers the foot of the frame, and the bear may stand anywhere in its height. */
    const tops = ["[data-stick]", "[data-hint]"].map((s) => document.querySelector(s)?.getBoundingClientRect())
      .filter((box) => box && box.height > 0).map((box) => box.top - frameTop);
    plateTop = tops.length ? Math.min(...tops) : frameH;
  }

  /* Fits what of the world is drawn to the canvas's size, once the stage is built: the band's thin parts (band.js `fit`). */
  let fitToCanvas = () => {};
  function resize() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    frameH = h;
    measurePlate();
    renderer.setSize(Math.round(w * quality.scale), Math.round(h * quality.scale), false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fitToCanvas();
    wake();
  }
  resize();
  new ResizeObserver(resize).observe(container);

  /* ---------- the path and the landmarks ---------- */
  /* The setlist's path first, then its landmarks. */
  const path = buildPath(venueWorld?.pathOptions);
  const { at, tangentAt } = path;
  // The island and its trees share the path sampled every 2 m.
  const loop = venueWorld ? null : Array.from({ length: Math.ceil(path.curveLength / 2) || 0 }, (_, k) => { const p = at((2 * k) / path.curveLength); return [p.x, p.z]; });
  const landmarkU = layout(tracks, set2Start, path);
  /* The bears follow the path indoors and walk their own line 7 m to its left on the island (path.js). */
  const line = venueWorld ? buildWalkLine(path, 0, 4.5, 0) : buildWalkLine(path, 7);
  const builders = venueWorld ? null : makeBuilders(phone);
  const moving = builders?.moving ?? [];
  const placeStart = performance.now();
  /* The ground as this tier's island draws it, which the landmarks and the crowd stand on (island.js surfaceOf). */
  const surface = venueWorld?.ground ?? surfaceOf(budget.grid);
  const landmarkTracks = builtAs.size ? tracks.map((t, k) => ({ ...t, title: landmarkTitle(k) })) : tracks;
  const markers = venueWorld?.buildMarkers(scene, path, landmarkU, hasShow ? landmarkTracks : []);
  const landmarks = markers?.landmarks ?? placeLandmarks(scene, path, landmarkTracks, hasShow, builders, landmarkU, line, surface);
  /* How long the landmarks took to place, most of it their search for room beside the bears' line; the stats report it. */
  (window.__hill ??= {}).placeMs = Math.round((performance.now() - placeStart) * 10) / 10;

  /* ---------- the trees and the island ---------- */
  /* Where the trees stand (trees.js): clear of the path, the bears' line, each landmark's outline, read before the landmarks merge,
     and the ways of this tier's cameras, with each number of bears it can show, its own and each the downgrade leaves (quality.js):
     among them the view of each landmark from the path (path.js nearStand) and from where the bears stand as its song begins,
     with nothing behind it, and the sight of every landmark in the frame of a camera the visitor rides. */
  const treeStart = performance.now();
  let placed;
  if (!venueWorld) {
    const bearCounts = [];
    for (let q = quality; q; q = stepDown(q)) if (!bearCounts.includes(q.bears)) bearCounts.push(q.bears);
    const marks = landmarks.map((g, k) => {
      const s = nearStand(path, landmarkU, landmarks, k);
      return { x: g.position.x, z: g.position.z, rot: g.rotation.y, poly: outline(g, moving), d: line.dOf(landmarkU[k]), stand: s ? { x: s.x, z: s.z } : null };
    });
    placed = placeTrees({
      count: TARGET[tier], loop,
      line: Array.from({ length: Math.ceil(line.length) }, (_, d) => { const p = line.at(d); return [p.x, p.z]; }),
      landmarks: marks,
      groves: recipe?.groves,
      ...cameraWays({ line, height, phone, bears: bearCounts, marks }),
    });
  }
  /* How long the trees took to place, the cameras' ways among it; the stats report it beside the landmarks'. */
  window.__hill.treesMs = Math.round((performance.now() - treeStart) * 10) / 10;
  /* The lit bands that join a song to the one it runs into, for the ground to wear: the mask its shader draws them from, of the path
     and the songs' points as the landmarks have them (path.js bandMask), a phone's 256 texels a side and any other tier's 512, and
     their own glow, which the night dims. bandMask itself answers null where no song runs into the next, and so for a day with no
     recording, whose one stand-in track runs into nothing: no show needs telling apart here. */
  const mask = venueWorld ? null : bandMask(path, tracks, landmarkU, phone ? 256 : 512);
  const bands = mask ? { map: { value: mask }, glow: { value: BAND_GLOW } } : null;

  /* ---------- the crowd ---------- */
  /* The day's gathering (seats.js), before the ground, which wears it: the grass its people tread and the blankets they sit on. */
  const crowd = buildCrowd(scene, { count: budget.crowd, path, line, landmarks, plain: tier !== "desktop", seed: data.seed, surface, date: data.showDate, groundFits: venueWorld?.crowdFloor, placeCrowd: venueWorld?.placeCrowd });

  /* Nothing grows or lies within TRUNK_ROOM of a trunk. */
  const room = venueWorld?.buildRoom(scene, { phone, tier, showDate: data.showDate });
  const { caves, shade, flora, lit } = room
    ? { caves: [], shade: room.shade }
    : buildIsland(scene, budget.grid, phone, loop, (x, z) => placed.near(x, z, TRUNK_ROOM), bands, crowd.ground, recipe);
  const trees = placed ? buildTrees(scene, placed.spots, { lit, phone }) : null;

  /* ---------- the bears ---------- */
  const bears = buildBears(scene, budget.bears);

  /* ---------- the visitor's bear ---------- */
  /* The walk's camera keeps out of the landmarks and the stage's column, climbs over the crowd, and among the trees slides round a
     trunk and dips under a crown (trees.js). The stage's column follows the walk's reach round the era's stage, which is built
     after the sky (ground.js stageColumn): it goes in `columns` there, before the first frame. */
  const columns = [];
  const avatar = buildAvatar(scene, landmarks, { phone, reduced, columns, over: crowd.over, ahead: crowd.ahead, slide: venueWorld?.keepCameraInRoom ?? trees?.slide, ceiling: venueWorld?.ceiling ?? trees?.ceiling, height, cameraGround: venueWorld?.cameraGround });
  /* Every bear's legs, the visitor's too, as one mesh (bears.js). */
  drawLegs(scene, [...bears, avatar]);
  /* The landmarks' still parts become one mesh across the path, once the camera's keep-out boxes and the crowd's are read from them. */
  if (!venueWorld) mergeLandmarks(scene, landmarks, moving.map((m) => m.obj));

  /* ---------- the sky ---------- */
  const { skyMat, hemi, sun, panelMat, grade } = buildSky(scene, budget.octaves, data.seed, venueWorld?.stageOptions.indoor === true);

  /* ---------- the stage ---------- */
  const stage = buildStage(scene, sun, quality.shadows, panelMat, skyMat.uniforms, data.showDate, venueWorld?.stageOptions);
  columns.push(stageColumn(stage.reach));
  /* The canvas's pixel, in rad of the view's height at its middle, which the band's thin parts are fitted to (band.js `fit`): the crashes'
     poles, the microphones' stands, the keyboard players' lifted forearms and hands, and the tips of the guitars' and the bass's necks
     hold together from the back of the crowd as the render scale falls (stepDown). */
  fitToCanvas = () => stage.fit((2 * Math.tan((camera.fov * Math.PI) / 360)) / (Math.round(frameH * quality.scale) * budget.pixelRatio));
  fitToCanvas();
  /* The rig's beams draw after the rest of the world's solid things, adding their light to what lies behind them, and the crowd draws
     after the beams, so a figure covers whatever light they added where it stands: seen from anywhere, a beam in front of the figures
     leaves them dark. */
  stage.rig.mesh.renderOrder = 1;
  crowd.mesh.renderOrder = 2;
  /* The lights' own intensities, which the night and layer 2 scale. */
  const lightBase = { hemi: hemi.intensity, stage: stage.light.intensity };
  /* The night's hour as the world shows it, null until its first frame, and its look at that hour (night.js). */
  let hour = null;
  const look = newLook();
  /* The desktop's one shadow map, the stage's, is drawn once: nothing that casts a shadow moves. */
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  /* ---------- the beam ---------- */
  /* The song that plays stands in a soft column of light, so the show's progress reads from anywhere on the island. Both its faces draw
     in one pass: added light sums the same in either order, so the back-then-front passes of a transparent double-sided material
     would only cost a second draw call. */
  const beam = venueWorld ? null : new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 36, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xe8b04b, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true }));
  if (beam) { beam.visible = hasShow; scene.add(beam); }
  /* Its own opacity, which the build-up before a peak scales. */
  const beamBase = beam?.material.opacity;

  /* ---------- the show clock ---------- */
  /* The audio element owns the clock: the world keeps the player's last report (sent on each timeupdate, on play and on pause)
     and runs on from it while the show plays. */
  let playing = false, showPos = 0, index = 0, frac = 0, trackPos = 0;
  let clock = { index: 0, position: 0, duration: tracks[0].duration, at: performance.now() };
  document.addEventListener("player:now", (e) => { clock = e.detail; });
  /* A cue reaches the world at once, before its audio plays, so the world shows where the show is while it loads: the bears wait
     at the cued point (clock.js). */
  document.addEventListener("player:track", (e) => {
    clock = cueClock(e.detail, tracks, performance.now());
    wake();
  });
  function locate(now) {
    const i = Math.max(0, Math.min(N - 1, clock.index));
    const d = clock.duration > 0 ? clock.duration : tracks[i].duration;
    const pos = Math.min(d, clock.position + (playing ? (now - clock.at) / 1000 : 0));
    index = i; frac = d > 0 ? pos / d : 0; showPos = starts[i] + pos; trackPos = pos;
  }
  /* The show sounds from the stage, through the graph the first move makes (audio.js). */
  startSound(STAGE_SOUND, phone);
  const energyOf = (i) => {
    const held = heldAt[i];
    if (held.between) return 0.2; if (held.drums) return 0.9; if (held.space) return 0.3;
    if (encoreStart !== null && i >= encoreStart) return 0.8;
    if (set2Start !== null) return i >= set2Start ? 0.7 : 0.5;
    /* One list: the last song as the encore and the break at about a third. */
    if (i === N - 1) return 0.8; return i < Math.floor(N * 0.37) ? 0.5 : 0.7;
  };
  let energy = 0.5;
  /* Layer 2: this frame's drive from the music, the live sound's or, where the analyser cannot hear the show, its map's (null while
     neither gives one, and always under reduced motion), the last drive heard, and how far the world follows it, easing over 0.8 s each
     way so it never snaps to or from the music. */
  let drive = null, heard = null, weight = 0;
  /* How quiet the music is, from 1, silence, to 0, its loudest, eased over seconds: the fireflies' cue (flora.js). */
  let calm = 1;
  /* What the music does to the world this frame (audio.js mappings). */
  let layer2 = mappings(null, 0);
  /* The bears' leg phase, which the music's loudness speeds; it accumulates, so a change of rate never jumps the legs. */
  let gait = 0;
  /* Layer 3: the show's map (maps.js), null until it has loaded and on a day without one. Where the analyser cannot hear the show, the
     map drives the world in the live sound's place; and from it come the build-up before each of a song's peaks, which follows the map's
     at most 1.25 a second either way, so a seek or a peak's passing never snaps, and the figures' tempo (null where it gives none). */
  let map = null, build = 0, tempo = null;
  /* The figures' beat (beat.js), and the time of the last onset it has seen. */
  let figures = { beats: 0, pull: 0, locks: 0 }, seenOnset = null;
  /* The band's count (band.js `move`), which the crowd dances to: the figures' beat, or half of it when that is fast, so never over
     HALF_OVER a second, and never back. */
  let count = 0;
  /* How far the crowd dances and how far it sits, each 0-1, following the track that plays (crowdAt): the dance eases over 0.8 s as the
     players' does, and only while the show plays; the sit over SIT_S, at once under reduced motion, where the crowd never dances. */
  let dancing = 0, sitting = 0;
  const SIT_S = 1.5;
  /* The seconds the rig's beams take to open again once the music has passed a peak. The build-up gathers them as it rises, and its
     gather falls no faster than 1 / RIG_OPEN_S a second, so the fan sweeps across the frame slowly as it opens. */
  const RIG_OPEN_S = 8;
  /* The last frame's song and place in it, which tell when the music passes a peak. */
  let lastIndex = -1, lastPos = 0;
  /* `value` moved toward `target` by at most `step`. */
  const toward = (value, target, step) => value + Math.max(-step, Math.min(step, target - value));
  let rnd = (() => { let s = data.seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; })();
  let nextDrop = 40 + rnd() * 20, dropAt = -99;
  /* The sky's drop: a ring that spreads from a point of the sky, from `dropAt`; the next falls 40-60 s on. */
  function drop() {
    dropAt = elapsed;
    skyMat.uniforms.uDrop.value.set(0.2 + rnd() * 0.6, 0.3 + rnd() * 0.5, 0);
    nextDrop = elapsed + 40 + rnd() * 20;
  }

  /* ---------- the camera: walker, descent, attract, and the ride's two rigs ---------- */
  /* The walker is the visitor, seen from behind as their own bear (third person, the default) or through its eyes (first person). The
     page mirrors the setting on <main>; changing it cuts the camera. */
  const trailhead = at(0);
  const walker = { x: trailhead.x, z: trailhead.z, heading: 0, pitch: 0 };
  const t0 = tangentAt(0); walker.heading = Math.atan2(-t0.x, -t0.z);
  if (venueWorld) Object.assign(walker, venueWorld.entry);
  let third = true, cut = Boolean(venueWorld);
  /* The test hooks ?pose=stage, ?pose=slope, ?pose=path, ?pose=crowd and ?pose=among, on preview deployments only (the server marks
     <main data-test-hooks="1">): the walk starts with the visitor on the slope in front of the stage, higher up it, on the path where it
     shows the stage, or behind the crowd or among it (ground.js), with no descent. ?pose=sweep is the same walk from the trailhead, for the
     CI shoot's draw-call sweep: a `world:pose` event (x, z, heading, pitch) puts the visitor anywhere with the camera cut, the world
     holds rung 0, and it draws at a twentieth of the frame's size, which changes no draw call: three culls against the camera, whose
     aspect stays the frame's. ?pose=snout stands the walker in front of the lead bear's snout looking a little down, and ?pose=pass
     behind the last bear, a little to its side, facing its way; both start inside the bear's reach and are taken again when the view
     changes, so the walk's keep-out sets each view's distance. ?pose=near-K stands the visitor on the path 14 m short of song K's
     landmark, or closer where another landmark would stand in the view, facing it and looking a little way up it (path.js nearStand);
     a `world:near` event ({ index }) stands it by another's, so the CI shoot sees every landmark of a show from one page. */
  const hook = hooks?.get("pose") ?? null;
  /* The flash counter's test hooks (scripts/flash), three more: this pose, and ?still=1 and ?rung=N below.
     ?pose=X,Z,HEADING,PITCH, four plain numbers: the visitor stands there, as a named pose has them. A pitch past the 0.8 rad the
     look allows, or anything else, is no pose. */
  const four = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(hook ?? "");
  const numberPose = four && Math.abs(Number(four[4])) <= 0.8
    ? { x: Number(four[1]), z: Number(four[2]), heading: Number(four[3]), pitch: Number(four[4]) } : null;
  const poses = venueWorld?.poses ?? TEST_POSES;
  const testPose = hook && Object.hasOwn(poses, hook) ? poses[hook] : numberPose;
  const sweep = hook === "sweep";
  /* ?still=1: the figures are stilled, and nothing else. The bears are hidden, though they walk their line as ever and keep the
     visitor out of their reach; the band is not moved; and the crowd is posed standing still (it still sits where the track seats it,
     and parts for the visitor). All else moves as it does: the rig and the lights, the sky and its drops, the sea, the tufts in the
     wind, the fireflies and the landmarks' moving parts, unless ?hold=1, below, holds those; and the visitor's own bear stands
     where it is posed. The flash counter calls this pass the light alone (scripts/flash/README.md). */
  const still = hooks?.get("still") === "1";
  if (still) for (const b of bears) b.g.visible = false;
  /* ?hold=1: the landmarks' moving parts are held as they were built, and nothing else. A wheel is not turned, a ball glows as it
     was made to and does not pulse, a miracle hangs where it was hung, and a flame keeps its own size and its light its own
     strength, whatever the time and the music. The shoot's near pages ask for it (.github/screenshots/near.mjs): the shoot does not
     hold the moment a still is taken at, so a still of a part that moved would differ from one run to the next. */
  const hold = hooks?.get("hold") === "1";
  /* ?rung=N, N from 1 to 99: the world starts N rungs down its quality ladder (fewer if the ladder ends) and holds there, as a slow
     device would after N slow seconds. The sweep and reduced motion, which hold rung 0, ignore it. */
  const rungAsked = Number(/^\d{1,2}$/.exec(hooks?.get("rung") ?? "")?.[0] ?? 0);
  const holdRung = rungAsked > 0 && !sweep && !reduced;
  const bearHook = hook === "snout" || hook === "pass" ? hook : null;
  let bearPose = bearHook;
  /* The test hook ?pose=landmark-K: from 30 m over song K's landmark, looking down with north up the screen, the bears standing where
     their line passes nearest it, the lead bear there, with no descent. */
  const overK = /^landmark-(\d+)$/.exec(hook ?? "");
  const over = overK ? landmarks[Number(overK[1])] ?? null : null;
  /* The test hook ?pose=near-K: the song whose landmark the visitor stands by, which a `world:near` event changes, and whether no
     other landmark stands in the view of it. Null without the hook, and where the show has no song K. */
  const nearK = /^near-(\d+)$/.exec(hook ?? "");
  let nearAt = nearK && landmarks[Number(nearK[1])] ? Number(nearK[1]) : null, nearClear = null;
  const posed = testPose !== null || sweep || bearPose !== null || nearAt !== null;
  /* The test hook ?drive=map: the show's map drives the world, as where the analyser cannot hear the show, while the sound is routed
     as ever. */
  const mapHook = hooks?.get("drive") === "map";
  /* This frame's drive, with `track` the map's for the song that plays (null without a map): the live sound's, else the map's while
     the show plays where the analyser cannot hear it, in plain stereo or before its sound is routed (the page mirrors how it sounds on
     <main>), or under ?drive=map. Never the map's where the analyser hears silence (a stall, the gap between tracks), so the two never
     take turns within a song. */
  function driveFor(now, track) {
    if (!mapHook) {
      const live = analyse(now);
      if (live || main.dataset.routing === "webaudio") return live;
    }
    return track && playing ? mapDrive(track, trackPos) : null;
  }
  let mode = over ? "attract" : venueWorld || reduced || posed ? "walk" : "descent";
  let elapsed = 0;
  /* The ride (modes.js). How far the visitor has turned its look from the lead bear, which is kept while the crane has the view;
     the walker's heading at which that turn is none, so the look turns by how far the heading has moved from it; and how far the
     camera has gone from the rig that walks with the bears, 0, to the crane, 1, as a share of the time that takes (pose.js). */
  let yaw = 0, followBase = 0, lean = 0;
  /* The bears walk their own line at a lively pace, five BEAR_GAP m apart by distance along it (modes.js), and pass the landmarks
     rather than walk through them (path.js). */
  const BEAR_SPEED = 2.5;
  /* What a walk keeps the walker to (modes.js): within the island's bound, out of the reach round the show's stage, which keeps every
     part of the visitor's bear out of its platform and its era's parts (stage.js reachRound), out of the trunk of each tree near it, and
     out of each bear's reach, whose spots `bearSpots` holds live: the downgrade drops a bear's spot with the bear. */
  const bearSpots = bears.map((b) => b.g.position);
  const limits = walkLimits(bearSpots, trees?.trunks, TREE_REACH, stage.reach, venueWorld?.boundary);
  /* How far the lead bear is along its line. Until the show first plays the bears stand where it is, from the world's first frame
     even if it is already playing; then they set off and keep their own pace while it plays. Under reduced motion they stand at the
     landmark of the song that plays. */
  let bearD = 0, bearsOff = false, bearsPlaced = false;
  /* How far along their line the bears pass nearest a landmark. */
  const passD = (landmark) => {
    let best = 0;
    for (let d = 0, near = Infinity; d < line.length; d += 0.25) {
      const p = line.at(d), h = Math.hypot(p.x - landmark.position.x, p.z - landmark.position.z);
      if (h < near) { near = h; best = d; }
    }
    return best;
  };
  /* Under ?pose=landmark-K and ?pose=near-K, how far along their line the lead bear stands (null under neither). Seen from over the
     landmark, that is where the line passes nearest it. Seen from the path (standNear, below), the last bear stands there and the
     others on ahead, so that no bear stands between the visitor and the landmark. */
  let bearsD = over ? passD(over) : null;
  /* The visitor's place in the line: a sixth bear, one gap behind the last bear shown, facing along the line. */
  const slotD = () => slotDistance(bearD, bears.length, BEAR_GAP);
  const slot = () => slotAt(line, slotD());
  /* Puts the walker in its place in the line, where every camera but the walk's and follow's keeps it, and where the walk reduced motion
     opens on. */
  function toSlot() {
    const s = slot();
    walker.x = s.x; walker.z = s.z; walker.heading = s.heading;
  }
  /* A walk starts where the visitor's bear last stood in a walk, or at the nearest spot where a walker may stand if it no longer may
     there, else in its place in the line, as the first walk after the descent does (modes.js). */
  const spot = keepSpot(walker, slot, limits);
  /* The camera that walks with the bears, in follow and attract, its eye above their heads; it looks at the lead bear, turned by `yaw`
     and tilted by `pitch` (pose.js). */
  function postPose(yaw, pitch) {
    return poseOver(depsNow(), yaw, pitch);
  }
  /* Where the visitor's feet stand on a phone: 24 px above the now-plate, as a share of the frame's height from -1 to 1. */
  const measuredPlateY = () => 1 - (2 * (plateTop - 24)) / frameH;
  let ridePlateY = null;
  const plateY = () => ridePlateY ?? measuredPlateY();
  /* How far a third-person view from `from` toward `look` turns down to keep the visitor's bear in the frame: on a phone until its feet
     stand above the now-plate, at most 0.45 rad, which still keeps the lead bear below the top plates; elsewhere until the top of its
     head stands 36 % up the frame, at most 0.3 rad. */
  const keepInView = (from, look) => phone ? avatar.turnDown(camera, from, look, avatar.feet, plateY(), 0.45) : avatar.turnDown(camera, from, look, avatar.top, -0.28);
  /* What the bears' cameras are reckoned from (pose.js's `deps`), as the world stands now: one object, made once. */
  const deps = { third, phone, bearD, count: bears.length, gap: BEAR_GAP, line, height, cameraGround: venueWorld?.cameraGround, keepInView, confineCamera: venueWorld?.confineCamera };
  function depsNow() {
    deps.third = third; deps.bearD = bearD; deps.count = bears.length;
    return deps;
  }
  const forward = () => new THREE.Vector3(-Math.sin(walker.heading), 0, -Math.cos(walker.heading));
  /* Changes the camera's mode and tells the page. A walk starts where the visitor's bear last stood in one (`spot`). Where that is away
     from its place in the line the camera cuts to it, since easing there would carry the view across the island without the bear in
     it. A ride entered from outside it frames the bears again, level, with the camera on the rig it enters; back from the crane the
     look is as the visitor left it, from the walker's heading as the crane left that. */
  function setMode(m) {
    const entry = enterMode(mode, m, spot);
    if (!entry.changed) return;
    if (entry.cut) cut = true;
    if (entry.rideEntered) { yaw = 0; walker.pitch = 0; lean = m === "drift" ? 1 : 0; }
    if (m === "follow") followBase = walker.heading - yaw;
    mode = m;
    document.dispatchEvent(new CustomEvent("world:mode", { detail: { mode } }));
  }
  /* What changes the mode (modes.js): the controls, the page's word on the ride and the frames. */
  const rules = modeRules(() => mode, setMode);
  /* A control wakes the world for a frame. */
  function userInput(action) {
    rules.input(action);
    wake();
  }
  const input = bindInput(container, walker, userInput);
  const { keys, stick } = input;
  /* Whether a control that acts over time is held: a key that walks, turns or looks, or a push on the stick. */
  const held = () => keys.fwd || keys.back || keys.left || keys.right || keys.strafeL || keys.strafeR || keys.lookUp || keys.lookDown ||
    stick.walk !== 0 || stick.turn !== 0;
  /* How far the controls walk or turn, from -1 to 1: a key at full, the stick as far as it is pushed (input.js). */
  const axis = (plus, minus, push) => Math.max(-1, Math.min(1, (plus ? 1 : 0) - (minus ? 1 : 0) + push));
  /* The ride, the player's state and the view live on <main>; read them now too, since the show may have started before the world
     loaded, and a visitor carried over from the day before arrives riding. The page marks a ride "awake" or "settled". The join, a
     ride as it settles and wakes, and the now-plate's shelf move the now-plate. */
  function syncMain() {
    const ride = main.dataset.ride;
    playing = main.dataset.state === "playing";
    const t = main.dataset.view !== "first";
    if (t !== third) { third = t; cut = true; bearPose = bearHook; }
    avatar.g.visible = third;
    measurePlate();
    rules.ride(ride === "awake" || ride === "settled", ride === "settled");
    wake();
  }
  new MutationObserver(syncMain).observe(main, { attributes: true, attributeFilter: ["data-ride", "data-state", "data-view", "data-joined", "data-shelves"] });
  syncMain();

  const lookTarget = new THREE.Vector3();
  /* Where the crane's pose is written, its look straight into `lookTarget`, and the camera's between the rigs: made once, so that a
     frame of the ride makes neither. The points the bears' line hands out are its own new ones each call (path.js), and so is
     postPose's answer, as in every frame of the opening. */
  const craneAt = { pos: new THREE.Vector3(), look: lookTarget }, onWay = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const easeOut = (x) => { const t = Math.max(0, Math.min(1, x)); return 1 - (1 - t) * (1 - t) * (1 - t); };

  function placeWalker() {
    const y = height(walker.x, walker.z) + FIRST_EYE;
    camera.position.set(walker.x, y, walker.z);
    const fw = forward(), c = Math.cos(walker.pitch);
    lookTarget.set(walker.x + fw.x * c, y + Math.sin(walker.pitch), walker.z + fw.z * c);
    camera.lookAt(lookTarget);
  }
  /* Points the camera at `look`. On a phone in third person the view first turns down until the visitor's bear stands above the
     now-plate, in every mode; the camera that walks with the bears (`post`) has done so in postPose, before the visitor's own turns. */
  function aim(look, post = false) {
    if (phone && third && !post) avatar.tilt(camera, look, avatar.feet, plateY());
    camera.lookAt(look);
  }

  /* The downgrade (quality.js): every WINDOW frames the median frame time decides, and over SLOW_MS the world steps down a rung. The
     world's first DESCENT_S seconds are its load, and a window that holds a frame of them decides nothing, even when input cuts the
     descent short or a test pose skips it. Under ?rung=N the windows are measured and step nothing down: the world holds the rung it
     was asked for. */
  const sampler = frameSampler();
  function sample(dtMs) {
    if (!sampler.add(dtMs, elapsed < DESCENT_S) || holdRung) return;
    const next = stepDown(quality);
    if (!next) return;
    quality = next;
    rung += 1;
    applyQuality();
  }
  function applyQuality() {
    resize();
    skyMat.uniforms.uOct.value = quality.octaves;
    /* The downgrade never steps back up, so the bears it drops leave the scene, and all that reads `bears` sees only the rest. */
    for (const b of bears.splice(quality.bears)) scene.remove(b.g);
    bearSpots.length = bears.length;
    sun.castShadow = quality.shadows;
    stage.light.visible = quality.stageLight;
    /* The seats come in the order the gathering thins, so half the crowd is the gathering thinned again, by whole groups (seats.js). */
    crowd.show(quality.fullCrowd ? crowd.count : Math.ceil(crowd.count / 2));
    /* The land's tufts and fireflies are the first thing a slow device loses half of: at the ladder's first rung, with the render scale. */
    flora?.thin(quality.scale < budget.scale);
  }
  const vertex = new THREE.Vector3();
  /* In first person, how near the view comes to a bear and how much of the frame's width one covers: the depth of the nearest bear
     vertex in front of the camera, in the view or within half of it past an edge (the near plane, 0.5 m, cuts any face with a vertex
     nearer than that), and the widest share of the frame's width that one bear spans. */
  function bearsInView() {
    camera.updateMatrixWorld();
    const ty = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), tx = ty * camera.aspect;
    let near = Infinity, cover = 0;
    for (const b of bears) {
      b.g.updateMatrixWorld();
      let lo = Infinity, hi = -Infinity;
      b.g.traverse((o) => {
        if (!o.isMesh) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          vertex.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
          const d = -vertex.z;
          if (d <= 0) continue;
          const x = vertex.x / (d * tx), y = vertex.y / (d * ty);
          if (Math.abs(x) <= 1.5 && Math.abs(y) <= 1.5 && d < near) near = d;
          if (d >= camera.near) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
        }
      });
      if (hi > lo) cover = Math.max(cover, (Math.min(hi, 1) - Math.max(lo, -1)) / 2);
    }
    const round = (v) => Math.round(v * 100) / 100;
    return { near: near === Infinity ? null : round(near), cover: round(cover) };
  }
  /* The stats the CI shoot script logs after every shot and every control a recording holds, and ?stats=1 shows, read live. They are
     defined on window.__hill, which the player also writes, so its fields stay. */
  const stat = (get) => ({ get, enumerable: true, configurable: true });
  const r3 = (v) => Math.round(v * 1000) / 1000;
  Object.defineProperties((window.__hill ??= {}), {
    tier: stat(() => tier), scale: stat(() => quality.scale), rung: stat(() => rung), trees: stat(() => trees?.count ?? 0),
    /* Whether ?still=1 was heard: the flash counter reads it, so a world from before the hook never passes for one with its figures
       stilled. */
    still: stat(() => still),
    /* Whether ?hold=1 was heard: the landmarks' moving parts are held as they were built. */
    hold: stat(() => hold),
    calls: stat(() => renderer.info.render.calls), triangles: stat(() => renderer.info.render.triangles),
    frameMs: stat(() => Math.round(sampler.frameMs * 10) / 10), frames: stat(() => renderer.info.render.frame), sound: stat(soundStats),
    mode: stat(() => mode),
    /* In a ride, how far the camera has gone from the rig that walks with the bears, 0, to the crane, 1, as a share of the time
       that takes, and how far the visitor has turned its look (rad); null out of one. */
    ride: stat(() => (mode === "follow" || mode === "drift" ? { lean: r3(lean), yaw: r3(yaw) } : null)),
    /* Where the visitor stands and how they look (x, z, heading, pitch). The flash counter holds a pose it asked for to this: the
       walk's limits move a visitor who is stood where no walker may stand. */
    walker: stat(() => ({ x: r3(walker.x), z: r3(walker.z), heading: r3(walker.heading), pitch: r3(walker.pitch) })),
    /* Under ?pose=near-K, the song whose landmark the visitor stands by, the title its landmark is built for, and whether no other
       landmark stands in the view of it. */
    near: stat(() => (nearAt === null ? null : { index: nearAt, title: landmarkTitle(nearAt), clear: nearClear })),
    /* The crowd: how many figures it draws (the tier's, or about half of them in whole groups once the downgrade halves it), how far it
       dances, the music's factor in, how far it sits, and how many figures stand off their seats for the visitor. */
    crowd: stat(() => ({ drawn: crowd.shown, dance: r3(dancing * layer2.dance), sit: r3(sitting), parted: crowd.parted })),
    /* The rig: how far it is lit; how far its beams are gathered, following the build-up as it rises and opening again over RIG_OPEN_S
       seconds past a peak; and how far Space has lifted them. They swing as far as the crowd dances. */
    rig: stat(() => ({ lit: r3(stage.rig.show[1]), gather: r3(stage.rig.show[3]), lift: r3(stage.rig.show[4]) })),
    /* The view, whether the visitor's bear is drawn, where its head stands to the centimetre (the sound's listener in third person),
       whether its feet land in the frame (and above the now-plate on a phone), and where its head lands, as fractions from the top-left. */
    avatar: stat(() => ({ view: third ? "third" : "first", shown: avatar.g.visible,
      head: avatar.head.toArray().map((v) => Math.round(v * 100) / 100),
      ...(third ? avatar.report(camera, phone ? plateTop / frameH : null) : { clear: false, screen: null }) })),
    /* In first person, the nearest bear vertex's depth in the view and the widest share of the frame's width one bear covers. */
    bears: stat(() => (third ? null : bearsInView())),
    analysis: stat(() => ({ source: drive?.source ?? null, weight: r3(weight), ...analysisStats() })),
    /* The night: the hour the world shows, the hour the show clock stands at, which it follows, and how dark the island is. */
    night: stat(() => ({ hour: r3(hour ?? 0), show: r3(reduced ? night.hourOf(index) : night.hourAt(showPos)), dark: r3(look.dark) })),
    /* The show's map once it has loaded, else null: its show and step; its loudness, low end and brightness where the show is, which
       drive the world where the analyser cannot hear the show; the build-up as it acts, with the music's weight, and the flame's scale
       and the panel's and the beam's factors with it; the figures' tempo (null where the map gives none); and how many onsets have
       pulled their beat. */
    map: stat(() => {
      if (!map) return null;
      const { loud, bass, bright } = mapDrive(map.tracks[index], trackPos);
      return { show: map.show, step: map.step, loud: r3(loud), bass: r3(bass), bright: r3(bright), build: r3(build * weight),
        swell: r3(layer2.swell), panel: r3(layer2.panel), beam: r3(layer2.beam), bpm: tempo, locks: figures.locks };
    }),
  });

  function frame(now) {
    raf = !reduced || held() ? requestAnimationFrame(frame) : 0;
    /* A frame's timestamp marks the frame's start, which can come before the clock reading of the wake that asked for it, so time never
       runs back: under reduced motion every frame follows a wake. */
    const dtMs = Math.max(0, now - last);
    const dt = Math.min(0.05, dtMs / 1000);
    last = now;
    elapsed += dt;
    /* A page under ?pose=near-K holds its rung too: the shoot takes many stills from one load, in a renderer that draws two frames a
       second, and the last must be drawn as the first was. */
    if (!reduced && !sweep && nearAt === null) sample(dtMs);

    /* The show. */
    locate(now);
    const targetEnergy = energyOf(index);
    /* State changes blend over about eight seconds; under reduced motion they land at once. */
    const blend = reduced ? 1 : Math.min(1, dt * 0.12);
    energy += (targetEnergy - energy) * blend;
    /* The map's track for the song that plays (null without a map). */
    const track = map?.tracks[index] ?? null;
    drive = reduced ? null : driveFor(now, track);
    if (drive) heard = drive;
    weight = toward(weight, drive ? 1 : 0, dt / 0.8);
    build = toward(build, track ? buildUp(track, trackPos) : 0, dt / 0.8);
    tempo = track ? figuresTempo(track, trackPos) : null;
    layer2 = mappings(heard, weight, build);
    const f = total > 0 ? showPos / total : 0;
    const [c0, c1] = skyPair(index, f, set2Start, encoreStart);
    skyMat.uniforms.uEnergy.value = energy * layer2.energy;
    skyMat.uniforms.uAmber.value = layer2.amber;
    skyMat.uniforms.uC0.value.lerp(c0, blend);
    skyMat.uniforms.uC1.value.lerp(c1, blend);
    skyMat.uniforms.uC2.value.copy(skyMat.uniforms.uC0.value).lerp(skyMat.uniforms.uPage.value, 0.7);
    /* The night. The world's hour follows the show's (night.js followHour): it keeps to it while the show plays, and after a seek, a
       skipped song or a join mid-show it passes through the hours between over a few seconds. The world's first frame opens on the
       show's hour, and under reduced motion the hour is the one halfway through the song, landing at once, so a still frame never
       drifts.
       The look draws on the sky, the lights and the fog (sky.js grade), which says when the key light has turned far enough for the
       stage's shadow to be drawn again, and on the island: the sea, and the stage's glow on the ground (island.js). */
    const showHour = reduced ? night.hourOf(index) : night.hourAt(showPos);
    hour = hour === null || reduced ? showHour : followHour(hour, showHour, dt);
    lookAt(hour, look);
    if (grade(look)) renderer.shadowMap.needsUpdate = true;
    hemi.intensity = lightBase.hemi * look.ambientGain * layer2.hemi;
    panelMat.uniforms.uGain.value[0] = layer2.panel;
    /* The night's share of the stage's light is steady: the music moves that light by as much as it does at dusk, on top. */
    stage.light.intensity = lightBase.stage * (layer2.stage + look.stageLift);
    /* The band has a light of its own, which takes the hour alone and nothing of the music, so it never swings on the beat (band.js). */
    stage.lightBand(look.dark);
    /* The lit bands glow a third as bright in the deep of the night, where their own glow at dusk would outshine the stage. */
    if (bands) bands.glow.value = BAND_GLOW * (1 - 0.68 * look.dark);
    /* The crowd's own lights, the stage's on it, the house lights and its rims, brighten as the night darkens, and are steady: the hour
       alone moves them, never the music, the beat or the stage light, which the downgrade may turn off; and the crowd takes the music's
       share back out of the sky's light (crowd.js light). */
    crowd.light(look.dark, layer2.hemi);
    /* Whether a song plays: the crowd dances and the rig lights for one. */
    const dances = playing && crowdAt[index].dance ? 1 : 0;
    if (!reduced) {
      skyMat.uniforms.uTime.value = elapsed;
      /* A drop falls every 40-60 s, and as the music plays past a peak of the song between one frame and the next, unless one fell in
         the last 5 s. */
      const peak = track && weight > 0 && index === lastIndex && passesPeak(track, lastPos, trackPos);
      if (elapsed >= nextDrop || (peak && elapsed - dropAt > 5)) drop();
      lastIndex = index; lastPos = trackPos;
      skyMat.uniforms.uDrop.value.z = elapsed - dropAt;
      if (!hold) for (const m of moving) {
        if (m.kind === "spin") m.obj.rotation.y += dt * 0.3;
        else if (m.kind === "pulse") m.obj.material.emissiveIntensity = 0.6 + 0.4 * Math.sin(elapsed * 3);
        else if (m.kind === "bob") m.obj.position.y = 4 + 0.5 * Math.sin(elapsed * 1.5);
        else if (m.kind === "flame") m.obj.intensity = m.base * layer2.flame;
        else if (m.kind === "swell") m.obj.scale.setScalar(layer2.swell);
      }
      /* The figures' beat (beat.js): the map's tempo where it gives one, onto whose beat the live sound's onsets pull them; else
         FIGURES_BPM, free-running. */
      const onset = onsetAt();
      figures = beatStep(figures, dt, tempo ?? FIGURES_BPM, tempo !== null && onset !== seenOnset ? (now - onset) / 1000 : null);
      seenOnset = onset;
      if (!still) count = stage.move(dt, elapsed, figures.beats, playing);
      dancing = toward(dancing, dances, dt / 0.8);
    } else {
      skyMat.uniforms.uTime.value = data.seed;
    }
    /* The island takes the look at the sky's own time, which stands still under reduced motion, so its water does too. Its fireflies
       come out as the music quietens, over a few seconds; under reduced motion they keep the calm of a quiet night. */
    calm = reduced ? 1 : toward(calm, 1 - weight * (heard?.loud ?? 0), dt / 2.5);
    shade(look, skyMat.uniforms.uTime.value, calm);

    /* Drums lights the left cave and Space the right, over eight seconds; under reduced motion at once. */
    for (const [k, c] of caves.entries()) {
      const target = hasShow && (k === 0 ? heldAt[index].drums : heldAt[index].space) ? 1 : 0;
      c.level = reduced ? target : target > c.level ? Math.min(target, c.level + dt / 8) : Math.max(target, c.level - dt / 8);
      c.disc.visible = c.level > 0;
      c.disc.material.opacity = 0.9 * c.level;
      c.disc.material.color.copy(c1);
      if (c.light) { c.light.intensity = 30 * c.level; c.light.color.copy(c1); }
    }

    /* The beam stands on the landmark of the song that plays. */
    if (beam) {
      const lp = landmarks[index]?.position ?? at(landmarkU[index]);
      beam.position.set(lp.x, lp.y + 18, lp.z);
      beam.material.opacity = beamBase * layer2.beam * (1 - 0.65 * look.dark);
    }
    markers?.cue(index);

    /* The bears. Before the show first plays they stand where it is, and a world that opens while it plays places them there in its
       first frame; in the frame it starts they walk on from where they stand, so nothing steps. */
    if (bearsD !== null) bearD = bearsD;
    else if (reduced) bearD = line.dOf(landmarkU[index]);
    else {
      if (!bearsOff && (!playing || !bearsPlaced)) bearD = line.dOf(landmarkU[index] + frac * (landmarkU[index + 1] - landmarkU[index]));
      if (playing) { bearsOff = true; bearD += BEAR_SPEED * dt; }
      bearsPlaced = true;
    }
    gait += layer2.rate * dt;
    for (let k = 0; k < bears.length; k++) {
      const b = bears[k];
      const db = bearD - k * BEAR_GAP;
      const p = line.at(db), tg = line.tangentAt(db);
      b.g.position.copy(p);
      b.g.rotation.y = Math.atan2(tg.x, tg.z);
      const swing = (playing && !reduced) ? Math.sin(gait + b.phase) * layer2.amp : 0;
      stride(b, swing);
    }

    /* A bear pose (the test hooks) lands once the bears stand where this frame puts them: the walker 2 m from the lead bear's centre,
       in front of its snout and facing it, or from the last bear's, behind it and 0.35 m across, facing its way. Either is inside any
       reach, so the keep-out below sets how near. */
    if (bearPose) {
      const lead = bearPose === "snout", g = bears[lead ? 0 : bears.length - 1].g, r = g.rotation.y;
      const along = lead ? 2 : -2, across = lead ? 0 : 0.35;
      walker.x = g.position.x + Math.sin(r) * along + Math.cos(r) * across;
      walker.z = g.position.z + Math.cos(r) * along - Math.sin(r) * across;
      walker.heading = lead ? r : r + Math.PI; walker.pitch = lead ? -0.25 : 0;
      bearPose = null; cut = true;
    }

    /* The venue's phone rider eases toward the new framing when the shelves change during a ride. */
    if (frameVenueCrane && phone && third && !reduced && (mode === "follow" || mode === "drift")) {
      const target = measuredPlateY();
      ridePlateY = toward(ridePlateY ?? target, target, 1.6 * dt);
    } else ridePlateY = null;

    /* The camera. T and G (or a vertical drag) look up and down, up to 0.8 rad either way, while walking or with the bears. */
    const tilt = (keys.lookUp ? 1 : 0) - (keys.lookDown ? 1 : 0);
    if (tilt && (mode === "walk" || mode === "follow")) walker.pitch = Math.max(-0.8, Math.min(0.8, walker.pitch + tilt * 1.2 * dt));
    if (mode === "walk") {
      const spd = axis(keys.fwd, keys.back, stick.walk);
      const turn = axis(keys.left, keys.right, stick.turn);
      const side = (keys.strafeR ? 1 : 0) - (keys.strafeL ? 1 : 0);
      const pace = 12 * (keys.run ? 1.6 : 1) * dt;
      walker.heading += turn * 1.6 * dt;
      const fw = forward();
      walker.x += (fw.x * spd - fw.z * side) * pace; walker.z += (fw.z * spd + fw.x * side) * pace;
      confine(walker, limits);
      /* A figure that could not get out of the way stops the visitor's bear (crowd.js); the limits still have the last word. */
      if (!cut) { crowd.hold(walker); confine(walker, limits); }
      avatar.step(walker.x, walker.z, walker.heading, dt);
      crowd.part(dt, avatar.feet, avatar.head, reduced);
      spot.stand();
      if (third) {
        const lookAt = avatar.boom(camera, walker, dt, cut);
        venueWorld?.confineCamera(camera.position);
        aim(lookTarget.copy(lookAt));
      }
      else {
        placeWalker();
        /* The eye bobs with the walk's pace: fully for a key, less for a gentle push on the stick. */
        if (!reduced) camera.position.y += 0.12 * Math.min(1, Math.abs(spd) + Math.abs(side)) * Math.sin(elapsed * 9);
      }
    } else {
      /* Every other camera keeps the visitor's bear in its place in the line, walking with the five, and the walker with it; but
         follow's turns keep their own heading. */
      const s = slot();
      if (mode !== "follow") toSlot();
      avatar.step(s.x, s.z, s.heading, dt);
      crowd.part(dt, avatar.feet, avatar.head, reduced);
      if (mode === "descent") {
        /* From above the summit, where the island reads as the mark, north up the screen, down to the camera that walks with the bears. */
        const k = easeOut(elapsed / DESCENT_S);
        const end = postPose(0, 0);
        camera.position.set(end.pos.x * k, DESCENT_FROM + (end.pos.y - DESCENT_FROM) * k, end.pos.z * k);
        aim(lookTarget.set(end.look.x * k, end.look.y * k, -3 + (end.look.z + 3) * k), true);
      } else if (!venueWorld && reduced && mode === "drift") {
        /* A settled ride under reduced motion: the trailhead from over the summit, which a frame draws once and nothing moves. */
        const p0 = at(0);
        lean = 1;
        camera.position.set(0, height(0, 0) + 8, 0);
        camera.lookAt(lookTarget.set(p0.x, p0.y, p0.z));
      } else {
        /* Attract, and the ride. In follow, turning adds an offset to the look. */
        if (mode === "follow") { walker.heading += axis(keys.left, keys.right, stick.turn) * 1.6 * dt; yaw = walker.heading - followBase; }
        /* The ride's camera eases between its rigs over RIG_EASE_S (pose.js), and stands on the one its mode names at once under
           reduced motion. Each rig is reckoned only while the camera is on it or on its way to or from it. */
        const to = mode === "drift" ? 1 : 0;
        lean = reduced ? to : toward(lean, to, dt / RIG_EASE_S);
        const post = lean < 1 ? (mode === "attract" ? postPose(0, 0) : postPose(yaw, walker.pitch)) : null;
        if (lean > 0) {
          /* A slow crane high above the bears, behind the visitor's bear along their line (pose.js). Its aim is its own: on a phone
             in third person turned down from where it hangs until the visitor's bear stands above the now-plate. */
          cranePose(depsNow(), elapsed, craneAt);
          camera.position.copy(craneAt.pos);
          if (third) {
            frameVenueCrane?.(camera, lookTarget, avatar.head);
            if (phone) avatar.tilt(camera, lookTarget, avatar.feet, plateY());
            else if (frameVenueCrane) avatar.tilt(camera, lookTarget, avatar.feet, -0.85, 0.45);
          }
          if (post) {
            ridePose(post, craneAt, lean, onWay);
            camera.position.copy(onWay.pos);
            venueWorld?.confineCamera(camera.position);
            lookTarget.copy(onWay.look);
          }
          camera.lookAt(lookTarget);
        } else {
          camera.position.copy(post.pos);
          aim(lookTarget.copy(post.look), true);
        }
      }
      avatar.settle(camera.position, lookTarget);
    }
    /* The mode the passing frames lead to (modes.js). */
    rules.frame(elapsed);
    if (over) {
      const o = over.position;
      camera.position.set(o.x, o.y + 30, o.z);
      venueWorld?.confineCamera(camera.position);
      camera.lookAt(o.x, o.y, o.z - 1);
    }
    cut = false;

    /* The crowd dances to the band's count as far as the music's loudness takes it, and rises with the build-up before a peak, as far
       as it dances; and it sits. It made room for the visitor's bear, or their eye in first person, as the bear took its place, before the
       camera looked. */
    const sits = crowdAt[index].sit ? 1 : 0;
    sitting = reduced ? sits : toward(sitting, sits, dt / SIT_S);
    if (still) crowd.pose(0, 0, 0, sitting);
    else crowd.pose(count, dancing * layer2.dance, dancing * layer2.rise, sitting);
    /* The rig's five numbers (rig.js): the figures' phase in eight beats; how far it is lit, as far as the crowd dances, so while a song
       plays, and under reduced motion at once while one plays, its beams still, and less as day breaks, when the sky's own light
       washes them out (night.js `beams`); how far its beams swing, as far as the crowd dances; the
       build-up, which gathers them, opening again over RIG_OPEN_S seconds past a peak; and how far the crowd sits, which in Space lifts
       them. A dark rig is not drawn.
       The swing eases toward the crowd's dance with a 0.8 s time constant, kept in the rig's own array so a frame boxes no number. So the
       music's loudness, which widens the dance, reaches the beams slowly: a step of it 63 % of the way in 0.8 s, and a rise and fall at
       the beat's rate at a seventh of its size at the figures' slowest tempo (80 a minute) and a thirteenth at their fastest. */
    const rig = stage.rig.show;
    rig[0] = figures.beats % 8;
    rig[1] = quality.rig ? (reduced ? dances : dancing) * look.beams : 0;
    rig[2] += (dancing * layer2.dance - rig[2]) * (reduced ? 1 : 1 - Math.exp(-dt / 0.8));
    rig[3] = Math.max(layer2.rise, rig[3] - dt / RIG_OPEN_S);
    rig[4] = sitting;
    stage.rig.mesh.visible = rig[1] > 0;
    /* The crowd is sent to be drawn only in a frame that has a figure of it in view (crowd.js). */
    crowd.cull(camera);

    renderer.render(scene, camera);
    /* The sound's listener is the visitor: their bear's head in third person, the camera in first (listenerAt); it faces where the
       camera looks. */
    listen(third, avatar.head, camera);
  }

  /* The page reads the tier beside the world's state. */
  container.dataset.tier = tier;
  container.dataset.world = "ready";
  /* The show's map, asked for once the world is ready, since the world runs without it: a day without one, and a map that fails, leave
     it on layers 1 and 2 (maps.js loadMap). Under reduced motion none of it would run, so it is not asked for. */
  if (!reduced) loadMap(data).then((m) => { map = m; });
  locate(performance.now());
  if (reduced && !venueWorld) { bearD = line.dOf(landmarkU[index]); toSlot(); }
  if (testPose) { Object.assign(walker, testPose); cut = true; }
  if (nearAt !== null) {
    /* Stands the visitor by song k's landmark, the last bear beside it and the others on ahead, with the camera cut. The frame's size
       and the flora stay as they are, and the world holds its rung (the frame loop, above): these frames are looked at. */
    const standNear = (k) => {
      const stand = Number.isInteger(k) ? nearStand(path, landmarkU, landmarks, k) : null;
      if (!stand) return;
      const { clear, ...pose } = stand;
      nearAt = k;
      nearClear = clear;
      bearsD = passD(landmarks[k]) + (bears.length - 1) * BEAR_GAP;
      Object.assign(walker, pose);
      cut = true;
      wake();
    };
    standNear(nearAt);
    document.addEventListener("world:near", ({ detail }) => standNear(detail?.index));
  }
  if (sweep) {
    /* The sweep's frames are counted, not looked at: they are drawn a twentieth of the size, and with a handful of the land's tufts,
       which are one draw call however many they are. In CI's software renderer the tufts' triangles were most of a sweep's time. */
    quality = { ...quality, scale: 0.05 };
    flora?.sparse();
    applyQuality();
    document.addEventListener("world:pose", ({ detail }) => { Object.assign(walker, detail); cut = true; wake(); });
  }
  if (holdRung) {
    /* ?rung=N: the ladder's own steps (quality.js stepDown), taken as the world starts; its frames then take no more (sample). */
    for (let k = 0; k < rungAsked; k++) {
      const next = stepDown(quality);
      if (!next) break;
      quality = next;
      rung += 1;
    }
    applyQuality();
  }
  placeWalker();
  wake();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else wake();
  });
}

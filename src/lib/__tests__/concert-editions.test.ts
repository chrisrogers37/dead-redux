import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import { buildAvatar } from "../../../public/world/avatar.js";
import { BOUND, FACING } from "../../../public/world/ground.js";
import { buildIsland } from "../../../public/world/island.js";
import { worldScene } from "../../../public/world/scenes.js";
import { placeTrees, TARGET } from "../../../public/world/trees.js";
import { getDailyShow } from "../daily-show";
import { CONCERT_EDITIONS, concertEdition } from "../concert-editions";

describe("concert editions", () => {
  it("keeps three distinct editions in concert order", () => {
    expect(CONCERT_EDITIONS.map(({ showDate }) => showDate)).toEqual(["1969-04-17", "1986-07-04", "1991-09-10"]);
    expect(new Set(CONCERT_EDITIONS.map(({ scene }) => scene)).size).toBe(3);
    expect(worldScene("constructor")).toBeUndefined();
    expect(worldScene("arena-arrival-v2")).toBeUndefined();
  });

  it.each(CONCERT_EDITIONS)("matches the schedule, recording and track for $showDate", (edition) => {
    const { featuredDate, showDate, venue, moment } = edition;
    expect(concertEdition(featuredDate, showDate)).toBe(edition);
    expect(getDailyShow(featuredDate)).toMatchObject({ date: showDate, venue });
    const map = JSON.parse(readFileSync(new URL(`../../../public/maps/${showDate}.json`, import.meta.url), "utf8"));
    expect(map.playing).toBe(moment.source);
    expect(map.tracks[moment.index]).toMatchObject({ title: moment.title, playingDuration: moment.duration });
    expect(moment.seconds).toBe(0);
  });

  it.each([52, 80])("draws distinct ground colours and reserves a single seating mesh for Rich Stadium on a %i grid", (grid) => {
    const scenes = [undefined, ...CONCERT_EDITIONS.map(({ scene }) => worldScene(scene))].map((recipe) => {
      const scene = new THREE.Scene();
      buildIsland(scene, grid, grid === 52, [], undefined, null, null, recipe);
      return scene;
    });
    const [neutral, ...editions] = scenes;
    const ground = neutral.children[0].geometry;
    const distance = (a: Float32Array, b: Float32Array) =>
      a.reduce((total, value, i) => total + Math.abs(value - b[i]), 0) / a.length;
    for (const [i, scene] of editions.entries()) {
      const edition = scene.children[0].geometry;
      const stadium = CONCERT_EDITIONS[i].scene === "summer-stadium-v1";
      const stands = scene.getObjectByName("stadium-stands");
      expect(Boolean(stands)).toBe(stadium);
      expect(scene.children.length).toBe(neutral.children.length + Number(stadium));
      if (stadium) {
        expect(stands.isMesh).toBe(true);
        expect(stands.material.vertexColors).toBe(true);
        expect(stands.geometry.groups).toHaveLength(0);
        // Back up to the walkable boundary with the camera trailing toward the stands.
        const angle = FACING + Math.PI + 0.34;
        const walker = { x: BOUND * Math.sin(angle), z: BOUND * Math.cos(angle), heading: angle, pitch: 0.35 };
        const avatar = buildAvatar(scene, [], { phone: grid === 52, reduced: true });
        avatar.step(walker.x, walker.z, walker.heading, 0);
        const eye = new THREE.PerspectiveCamera(grid === 52 ? 75 : 60, grid === 52 ? 0.46 : 1.6, 0.5, 900);
        avatar.boom(eye, walker, 0, true);
        expect(Math.hypot(eye.position.x, eye.position.z)).toBeLessThan(122);
      }
      expect(edition.attributes.position.array).toEqual(ground.attributes.position.array);
      expect(edition.index.array).toEqual(ground.index.array);
    }
    const colors = scenes.map((scene) => scene.children[0].geometry.attributes.color.array);
    for (const [i, a] of colors.entries()) {
      for (const b of colors.slice(i + 1)) expect(distance(a, b)).toBeGreaterThan(0.015);
    }
  });

  it.each(Object.values(TARGET))("changes the grove mix of %i trees while keeping their spatial envelopes", (count) => {
    const shapes = ({ spots }: ReturnType<typeof placeTrees>) => spots.map(({ x, y, z, base, top, reach }) => ({ x, y, z, base, top, reach }));
    const neutral = placeTrees({ count });
    const pines = CONCERT_EDITIONS.map(({ scene }) => {
      const trees = placeTrees({ count, groves: worldScene(scene)?.groves });
      expect(trees.spots).toHaveLength(count);
      expect(shapes(trees)).toEqual(shapes(neutral));
      return trees.spots.filter(({ kind }) => kind === "pine").length;
    });
    expect(pines[0]).toBeLessThan(pines[2]);
    expect(pines[2]).toBeLessThan(pines[1]);
  });
});

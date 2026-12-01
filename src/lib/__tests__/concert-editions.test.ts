import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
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

  it.each([52, 80])("draws distinct diffuse colours with the same ground and draw count on a %i grid", (grid) => {
    const scenes = [undefined, ...CONCERT_EDITIONS.map(({ scene }) => worldScene(scene))].map((recipe) => {
      const scene = new THREE.Scene();
      buildIsland(scene, grid, grid === 52, [], undefined, null, null, recipe);
      return scene;
    });
    const [neutral, ...editions] = scenes;
    const ground = neutral.children[0].geometry;
    const distance = (a: Float32Array, b: Float32Array) =>
      a.reduce((total, value, i) => total + Math.abs(value - b[i]), 0) / a.length;
    for (const scene of editions) {
      const edition = scene.children[0].geometry;
      expect(scene.children.length).toBe(neutral.children.length);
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

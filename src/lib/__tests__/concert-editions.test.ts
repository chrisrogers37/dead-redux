import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import { buildAvatar, eyeRoom, HEAD } from "../../../public/world/avatar.js";
import { charlotteColiseum } from "../../../public/world/charlotte.js";
import { collegeHall } from "../../../public/world/college-hall.js";
import { outside } from "../../../public/world/collide.js";
import { gardenArena } from "../../../public/world/garden.js";
import { BOUND, FACING, FIRST_EYE, STAGE, SHELF_Y, TEST_POSES, height } from "../../../public/world/ground.js";
import { buildIsland, surfaceOf } from "../../../public/world/island.js";
import { redRocks } from "../../../public/world/red-rocks.js";
import { stadiumStands } from "../../../public/world/stands.js";
import { worldScene } from "../../../public/world/scenes.js";
import { placeTrees, TARGET } from "../../../public/world/trees.js";
import { getDailyShow } from "../daily-show";
import { CONCERT_EDITIONS, concertEdition } from "../concert-editions";
import { venueScene } from "../venue-scenes";
import { worldData } from "../../components/world/data";

type Column = { x: number; z: number; r: number; top: number; poly?: number[][] };
const editionScenes = CONCERT_EDITIONS.map(({ featuredDate }) => venueScene(getDailyShow(featuredDate)));
const outsideScenes = ["quadrangle-v1", "summer-stadium-v1", "arena-arrival-v1"];

describe("concert editions", () => {
  it("keeps three distinct editions in concert order", () => {
    expect(CONCERT_EDITIONS.map(({ showDate }) => showDate)).toEqual(["1969-04-17", "1986-07-04", "1991-09-10"]);
    expect(editionScenes).toEqual(["quadrangle-v1", "summer-stadium-v1", "msg-interior-v1"]);
    expect(worldScene(editionScenes[2])?.interior).toBe("garden");
    expect(worldScene("constructor")).toBeUndefined();
    expect(worldScene("arena-arrival-v2")).toBeUndefined();
  });

  it("keeps each listening guide with its featured recording when the venue has other shows", () => {
    expect(concertEdition("2026-11-23", "1991-09-12")).toBeUndefined();
    expect(concertEdition("2026-11-30", "1991-09-10")).toBeUndefined();
    expect(concertEdition("2026-11-30", "1991-09-12")).toBeUndefined();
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

  it.each([
    ["2026-12-04", "1995-03-22", "Charlotte Coliseum", "charlotte-coliseum-v1", "charlotte-coliseum"],
  ])("builds the venue scenery for the featured show on %s", (day, date, venue, sceneId, meshName) => {
    const show = getDailyShow(day), sets = { set2Start: null, encoreStart: null };
    expect(show).toMatchObject({ date, venue });
    const data = worldData(day, show, null, [], sets);
    expect(data.scene).toBe(sceneId);
    expect(concertEdition(day, show.date)).toBeUndefined();

    const scene = new THREE.Scene();
    buildIsland(scene, 52, true, [], undefined, null, null, worldScene(data.scene));
    expect(scene.children.filter((part: { name: string }) => part.name === meshName)).toHaveLength(1);
  });

  it("matches the full Red Rocks world independently of authored listening guides", () => {
    const day = "2026-11-09", show = getDailyShow(day);
    expect(worldData(day, show, null, [], { set2Start: null, encoreStart: null }).scene).toBe("red-rocks-v2");
    expect(worldScene("red-rocks-v2")?.terrain).toBe("red-rocks");
    expect(concertEdition(day, show.date)).toBeUndefined();
  });

  it("grounds Charlotte's concourse beyond the walk and keeps it in one camera column and one batch", () => {
    const arena = charlotteColiseum();
    arena.updateMatrixWorld(true);
    expect(arena.children).toHaveLength(1);
    const building = arena.children[0], points = building.geometry.attributes.position;
    expect(building.material.vertexColors).toBe(true);
    expect(arena.userData.cameraColumns).toHaveLength(1);
    const { top, poly } = arena.userData.cameraColumns[0] as Column;
    expect(outside(poly!, 0, 0)).toBeGreaterThan(BOUND + 1);
    const point = new THREE.Vector3();
    for (let i = 0; i < points.count; i++) {
      const { x, y, z } = point.fromBufferAttribute(points, i).applyMatrix4(building.matrixWorld);
      expect(outside(poly!, x, z)).toBeLessThan(0.001);
      expect(y).toBeLessThanOrEqual(top + 0.001);
      if (y < 0) expect(y).toBeLessThan(height(x, z));
    }
  });

  it("frames the stage with two grounded outcrops outside the walk in one batch", () => {
    const rock = redRocks(), points = rock.geometry.attributes.position;
    const columns = rock.userData.cameraColumns as Column[];
    expect(columns).toHaveLength(2);
    expect(rock.material.vertexColors).toBe(true);
    expect(rock.geometry.groups).toHaveLength(0);
    expect(rock.geometry.index.count / 3).toBeLessThan(250);
    for (const { x, z, poly, top } of columns) {
      expect(outside(poly!, 0, 0)).toBeGreaterThan(BOUND + 1);
      const bottom = new THREE.Raycaster(new THREE.Vector3(x, -50, z), new THREE.Vector3(0, 1, 0)).intersectObject(rock)[0];
      expect(bottom?.point.y).toBeLessThan(height(x, z));
      const crown = new THREE.Raycaster(new THREE.Vector3(x, top + 1, z), new THREE.Vector3(0, -1, 0)).intersectObject(rock)[0];
      expect(crown?.point.y).toBeGreaterThan(0);
    }
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
      if (y < 0) expect(y).toBeLessThan(height(x, z));
      expect(columns.some((column) => y <= column.top + 0.001 && outside(column.poly!, x, z) < 0.001)).toBe(true);
    }
    expect(columns[0].top).toBeGreaterThan(columns[1].top + 8);
    const centre = new THREE.Vector3(STAGE[0], SHELF_Y + 4, STAGE[1]);
    for (const { x, z } of Object.values(TEST_POSES)) {
      const eye = new THREE.Vector3(x, height(x, z) + FIRST_EYE, z);
      const sightline = centre.clone().sub(eye);
      expect(new THREE.Raycaster(eye, sightline.normalize(), 0, centre.distanceTo(eye)).intersectObject(rock)).toHaveLength(0);
    }
  });

  it.each([52, 80])("draws distinct ground colours and gives each venue its own scenery on a %i grid", (grid) => {
    const scenes = [undefined, ...outsideScenes.map(worldScene)].map((recipe) => {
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
      const stadium = outsideScenes[i] === "summer-stadium-v1";
      const stands = scene.getObjectByName("stadium-stands");
      expect(Boolean(stands)).toBe(stadium);
      const campus = outsideScenes[i] === "quadrangle-v1";
      const hall = scene.getObjectByName("college-hall");
      expect(Boolean(hall)).toBe(campus);
      if (campus) {
        expect(hall.children).toHaveLength(1);
        expect(hall.children[0].isMesh).toBe(true);
        expect(hall.children[0].geometry.groups).toHaveLength(0);
      }
      const garden = outsideScenes[i] === "arena-arrival-v1";
      const arena = scene.getObjectByName("garden-arena");
      expect(Boolean(arena)).toBe(garden);
      if (garden) {
        expect(arena.children).toHaveLength(1);
        expect(arena.children[0].material.vertexColors).toBe(true);
        expect(arena.children[0].geometry.groups).toHaveLength(0);
      }
      expect(scene.children.length).toBe(neutral.children.length + 1);
      if (stadium) {
        expect(stands.isMesh).toBe(true);
        expect(stands.material.vertexColors).toBe(true);
        expect(stands.geometry.groups).toHaveLength(0);
      }
      expect(edition.attributes.position.array).toEqual(ground.attributes.position.array);
      expect(edition.index.array).toEqual(ground.index.array);
    }
    const colors = scenes.map((scene) => scene.children[0].geometry.attributes.color.array);
    for (const [i, a] of colors.entries()) {
      for (const b of colors.slice(i + 1)) expect(distance(a, b)).toBeGreaterThan(0.015);
    }
  });

  it("keeps the Garden outside the walk and connects its plaza to dry paving on every tier", () => {
    const arena = gardenArena();
    arena.updateMatrixWorld(true);
    const surfaces = [52, 64, 80].map(surfaceOf);
    const lowest = (x: number, z: number) => Math.min(...surfaces.map(at => at(x, z)));
    const points = arena.children[0].geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const p = arena.localToWorld(new THREE.Vector3().fromBufferAttribute(points, i));
      if (Math.hypot(p.x, p.z) < BOUND + 3.5) {
        expect(lowest(p.x, p.z)).toBeGreaterThan(p.y);
      }
      expect(arena.userData.cameraColumns.some((c: Column) =>
        p.y <= c.top + 0.001 && (c.poly ? outside(c.poly, p.x, p.z) < 0.001 : Math.hypot(p.x - c.x, p.z - c.z) < c.r + 0.001))).toBe(true);
    }
    const ray = new THREE.Raycaster();
    ray.ray.direction.set(0, -1, 0);
    function checkPlaza(x: number, z: number) {
      const p = arena.localToWorld(new THREE.Vector3(x, 22, z));
      ray.ray.origin.copy(p);
      const top = ray.intersectObject(arena)[0]?.point.y;
      expect(top).toBeGreaterThan(0);
      if (Math.hypot(p.x, p.z) < BOUND + 3.5) expect(top).toBeLessThan(lowest(p.x, p.z));
    }
    // The lowest ground inside the walk clearance can lie between slab vertices.
    checkPlaza(18.9, 33);
    for (let x = -29; x <= 29; x++) {
      const edge = arena.localToWorld(new THREE.Vector3(x, 22, 34.5));
      expect(lowest(edge.x, edge.z)).toBeGreaterThan(0.4);
      for (let z = 0; z <= 34.5; z += 0.5) {
        // Sample just inside the mesh perimeter to avoid round-off at a triangle edge.
        checkPlaza(x * 0.9999, z * 0.9999);
      }
    }
  });

  it("keeps the low phone camera above the Garden plaza at the walk boundary", () => {
    const arena = gardenArena(), scene = new THREE.Scene();
    scene.add(arena);
    scene.updateMatrixWorld(true);
    const avatar = buildAvatar(scene, [], { phone: true, reduced: true });
    const camera = new THREE.PerspectiveCamera(75, 390 / 844, 0.5, 900);
    const walker = { x: 85.58067, z: -79.78063, heading: 1.921134, pitch: 0.8 };
    const head = new THREE.Vector3(walker.x, height(walker.x, walker.z) + HEAD, walker.z);
    avatar.step(walker.x, walker.z, walker.heading, 0);
    avatar.boom(camera, walker, 0, true);
    const direction = camera.position.clone().sub(head);
    const far = direction.length() + eyeRoom(camera);
    expect(new THREE.Raycaster(head, direction.normalize(), 0, far).intersectObject(arena)).toHaveLength(0);
  });

  it("keeps the college hall beyond the walk and inside its camera clearance", () => {
    const hall = collegeHall();
    const masonry = hall.children[0].geometry.attributes.position;
    const protectedAt = (point: { x: number; y: number; z: number }) =>
      (Math.hypot(point.x, point.z) > BOUND + 3.5 || point.y < height(point.x, point.z)) &&
      hall.userData.cameraColumns.some((c: { top: number; poly: number[][] }) =>
        point.y <= c.top + 0.001 && outside(c.poly, point.x, point.z) < 0.001);
    // The roof faces span several clearance steps. Their corners alone miss gaps between steps.
    const point = new THREE.Vector3(), steps = 7;
    for (let i = 0; i < masonry.count; i += 3) {
      const [a, b, c] = [i, i + 1, i + 2].map(j => hall.localToWorld(new THREE.Vector3().fromBufferAttribute(masonry, j)));
      for (let u = 0; u <= steps; u++) for (let v = 0; v <= steps - u; v++) {
        point.copy(a).multiplyScalar((steps - u - v) / steps).addScaledVector(b, u / steps).addScaledVector(c, v / steps);
        if (!protectedAt(point)) throw new Error(`Masonry outside the hall clearance at ${point.toArray()}`);
      }
    }
  });

  it("joins the full front of the college hall to dry lawn on each terrain grid", () => {
    const hall = collegeHall();
    hall.updateMatrixWorld(true);
    const ground = [52, 64, 80].map(surfaceOf);
    const ray = new THREE.Raycaster();
    ray.ray.direction.set(0, -1, 0);
    for (let x = -22; x <= 22; x++) for (let z = 5.5; z <= 10.5; z += 0.5) {
      const p = hall.localToWorld(new THREE.Vector3(x, 22, z));
      if (ground.every(at => at(p.x, p.z) > 0)) continue;
      ray.ray.origin.copy(p);
      expect(ray.intersectObject(hall)[0]?.point.y).toBeGreaterThan(0);
    }
  });

  it.each([false, true])("keeps the walk camera out of low seats and lets it look over them (phone %s)", (phone) => {
    const seating = stadiumStands();
    function eyeAt(stands: boolean, radius: number, offset: number, pitch: number) {
      const scene = new THREE.Scene();
      if (stands) scene.add(seating);
      const avatar = buildAvatar(scene, [], { phone, reduced: true });
      const eye = new THREE.PerspectiveCamera(phone ? 75 : 60, phone ? 0.46 : 1.6, 0.5, 900);
      const heading = FACING + Math.PI + offset;
      const walker = { x: radius * Math.sin(heading), z: radius * Math.cos(heading), heading, pitch };
      avatar.step(walker.x, walker.z, heading, 0);
      avatar.boom(eye, walker, 0, true);
      return eye;
    }
    // Facing back toward the field, a level boom runs into the concrete at the boundary.
    const heading = FACING + Math.PI + 0.34;
    const x = BOUND * Math.sin(heading), z = BOUND * Math.cos(heading);
    const head = new THREE.Vector3(x, height(x, z) + HEAD, z);
    const hitsSeats = (withCollision: boolean) => {
      const eye = eyeAt(withCollision, BOUND, 0.34, 0.35);
      const direction = eye.position.clone().sub(head);
      const far = direction.length() + eyeRoom(eye);
      return new THREE.Raycaster(head, direction.normalize(), 0, far).intersectObject(seating).length > 0;
    };
    expect(hitsSeats(false)).toBe(true);
    expect(hitsSeats(true)).toBe(false);
    // These higher booms clear the drawn seats by over two metres along their whole length.
    const radius = phone ? 114 : BOUND, pitch = phone ? -0.3 : 0;
    expect(eyeAt(true, radius, 0.31, pitch).position.distanceTo(eyeAt(false, radius, 0.31, pitch).position)).toBeLessThan(0.001);
  });

  it.each(Object.values(TARGET))("changes the grove mix of %i trees while keeping their spatial envelopes", (count) => {
    const shapes = ({ spots }: ReturnType<typeof placeTrees>) => spots.map(({ x, y, z, base, top, reach }) => ({ x, y, z, base, top, reach }));
    const neutral = placeTrees({ count });
    const pines = outsideScenes.map((scene) => {
      const trees = placeTrees({ count, groves: worldScene(scene)?.groves });
      expect(trees.spots).toHaveLength(count);
      expect(shapes(trees)).toEqual(shapes(neutral));
      return trees.spots.filter(({ kind }) => kind === "pine").length;
    });
    expect(pines[0]).toBeLessThan(pines[2]);
    expect(pines[2]).toBeLessThan(pines[1]);
  });
});

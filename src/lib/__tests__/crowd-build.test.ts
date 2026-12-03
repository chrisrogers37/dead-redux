// The build and the draw calls: the one mesh, its attributes, its lights and its frame, the figure's geometry and the shader's plain numbers. The crowds these build, and the helpers they share, are in crowd-shared.ts, which
// every file here imports first: it holds the mock of seats.js that records what buildCrowd hands it.
import { describe, expect, it, vi } from "vitest";
import { Figure, GLSL, Pose, Rgb, SHOWS, SIDE, STOCK, Seat, Vec, Xyz, at, before, befriended, bounded, carries, faceBound, runPull, compiled, cross3, crowd, crowdOf, dance, declared, dot3, dressLines, figures, figuresOf, hills, hungAt, kept, lampAdds, lampLines, lampSum, lampWeight, landmarkAt, landmarks, line, matrix, nx, nz, offset, own, ownLights, path, phone, phones, placedOf, plain, put, rich, rimLines, row, runLamp, runTones, scale, scene, seats, standard, sub, tones, turned, unit3, ux, uz, vec, verticesOf, walk, wears } from "./crowd-shared";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import {
  BEND, buildCrowd, CYCLE, figureGeometry, FOLD, FOOT, FORMS, formOfMark, HANG, HIP_X, LEG, MOVES, PART, pieces, PLAIN_LEAVES_OUT, RIG, RIM, RIM_LEAST, RIM_TO, ROUND,
  LIT, HOUSE, HOUSE_LOW, HOUSE_TINT, LAMP_HALF, LAMP_TINT, LAMP_TO, SEAT, SHOULDER_X, SHOULDER_Y, SITS, STANDS, TALL, TINTS,
} from "../../../public/world/crowd.js";
import { DAYBREAK, DEEP, lookAt, newLook } from "../../../public/world/night.js";
import { height, STAGE, STAGE_COLUMN } from "../../../public/world/ground.js";
import { surfaceOf } from "../../../public/world/island.js";
import { budgetFor } from "../../../public/world/quality.js";
import { gathering, keepOuts, PERSON, wholeGroups } from "../../../public/world/seats.js";

describe("the crowd, as buildCrowd builds it", () => {
  it("parts its figures with the options for the standard figure's size, PERSON tall, and stands none taller than the largest those allow", () => {
    expect(kept.options.length).toBeGreaterThan(0);
    const options = kept.options[0];
    expect(Object.keys(options).sort()).toEqual([...Object.keys(own), "keeps", "ground", "tops"].sort());
    // The ground they stand on as they part is the one the crowd's figures stand on: the island's own height, unless main.js hands
    // buildCrowd the tier's (island.js surfaceOf).
    expect(options.ground).toBe(height);
    // Each figure's own top, which the camera keeps clear of over it, is its reach over its feet (each.top) and how far its feet
    // stand over the ground there, and none is higher than `top`.
    const tops = options.tops as number[];
    expect(tops.length).toBe(crowd.count);
    for (let i = 0; i < crowd.count; i++) expect(Math.abs(tops[i] - (crowd.each.aPlace[4 * i + 1] - height(crowd.each.aPlace[4 * i], crowd.each.aPlace[4 * i + 2]) + crowd.each.top[i]))).toBeLessThan(1e-4);
    expect(Math.max(...crowd.each.top)).toBeLessThanOrEqual(own.top);
    const off = Object.keys(own).filter((name) => !(Math.abs((options[name] as number) - own[name]) < 1e-5));
    expect(off.map((name) => `${name}: ${options[name]}, for ${own[name]}`)).toEqual([]);
    // A figure's head stands TALL over its feet and as much higher as its legs are longer; children stand a little over half PERSON.
    const heads = figures.map((f) => f.up * (TALL + LEG * (f.body.z - 1)));
    expect(Math.max(...heads)).toBeLessThanOrEqual(1.08 * PERSON + 1e-6);
    expect(Math.max(...heads)).toBeGreaterThan(1.05 * PERSON);
    expect(Math.min(...heads)).toBeGreaterThan(0.5 * PERSON);
    expect(Math.min(...heads)).toBeLessThan(0.7 * PERSON);
  });

  it("parts a tier's crowd on the ground that tier draws: a figure stepped off its seat stands where a phone's ground is, not the hill's own height", () => {
    // The parting lifts or lowers each figure it steps aside by its ground's rise from its seat (seats.js parting, `ground`). A
    // phone's ground lies the farthest off the hill's own height, up to half a metre (island.js surfaceOf, 52 cells a side): a phone's
    // crowd built on it, and the walk across the front rows the test below takes.
    const surface = surfaceOf(52), small = buildCrowd(new THREE.Scene(), { count: 150, path, line, landmarks, plain: true, surface });
    expect(kept.options[kept.options.length - 1].ground).toBe(surface);
    const placed = kept.placed[kept.placed.length - 1], step: Float32Array = small.each.offset;
    // Over the walk's frames, each figure off its seat, as the parting stepped it, against the ground under it and under its seat.
    let moved = 0, wrong = 0, apart = 0, most = 0;
    walk([STAGE[0] + 15 * ux - 20 * nx, STAGE[1] + 15 * uz - 20 * nz], [nx, nz], 200, (i) => {
      if (step[4 * i] === 0 && step[4 * i + 2] === 0) return;
      const { x, z } = placed[i], to = [x + step[4 * i], z + step[4 * i + 2]];
      const drawn = surface(to[0], to[1]) - surface(x, z), own = height(to[0], to[1]) - height(x, z);
      moved += 1;
      if (step[4 * i + 1] !== Math.fround(drawn)) wrong += 1;
      if (Math.abs(drawn - own) > 0.01) apart += 1;
      most = Math.max(most, Math.abs(drawn - own));
    }, small);
    // Each stands by just its ground's rise, as a 32-bit number holds it: 3,889 figures' frames. And that is no rise of the hill's own
    // height under it: by over a centimetre for 3,120 of them, by as much as 36 cm.
    expect(moved).toBeGreaterThan(2000);
    expect(wrong).toBe(0);
    expect(apart).toBeGreaterThan(moved / 2);
    expect(most).toBeGreaterThan(0.2);
  });

  it("keeps its figures' hands clear of the stage's solids as they make room for a walk across the front rows", () => {
    // Across the front rows, 15 m from the stage's centre at the nearest. No figure's hands reach farther than `wide` from its axis
    // (partingOptions, for figures its size), so each figure, at its seat or stepped aside, stands that far past the stage's solids
    // (STAGE_COLUMN) from the stage's centre.
    const clear = STAGE_COLUMN.r + own.wide;
    let stepped = 0, nearest = Infinity;
    walk([STAGE[0] + 15 * ux - 20 * nx, STAGE[1] + 15 * uz - 20 * nz], [nx, nz], 200, (i) => {
      if (offset[4 * i] !== 0 || offset[4 * i + 2] !== 0) stepped += 1;
      nearest = Math.min(nearest, Math.hypot(seats[i][0] + offset[4 * i] - STAGE[0], seats[i][1] + offset[4 * i + 2] - STAGE[1]));
    });
    expect(stepped).toBeGreaterThan(0);
    expect(nearest).toBeGreaterThanOrEqual(clear - 1e-3);
  });

  it("keeps its figures clear of what their seats keep clear of as they make room: the path, the bears' line and each landmark's circle", () => {
    // What the seats keep clear of (keepOuts, each [x, z, distance]): the points of the path and of the bears' line that buildCrowd
    // hands seats(), and a circle round each landmark's bounds, which for a cube runs through its corners.
    const { path: onPath, line: onLine } = kept.around[0];
    const keeps = {
      path: keepOuts({ path: onPath, line: [], landmarks: [] }),
      line: keepOuts({ path: [], line: onLine, landmarks: [] }),
      landmarks: keepOuts({ path: [], line: [], landmarks: landmarkAt.map(([x, z]) => [x, z, Math.hypot(SIDE, SIDE) / 2]) }),
    };
    // How far past each the figures stand at the nearest, at their seats or stepped aside.
    const past: Record<string, number> = { path: Infinity, line: Infinity, landmarks: Infinity };
    let stepped = 0;
    const check = (i: number) => {
      const x = seats[i][0] + offset[4 * i], z = seats[i][1] + offset[4 * i + 2];
      if (offset[4 * i] !== 0 || offset[4 * i + 2] !== 0) stepped += 1;
      for (const [name, list] of Object.entries(keeps))
        for (const [kx, kz, d] of list) past[name] = Math.min(past[name], Math.hypot(x - kx, z - kz) - d);
    };
    // Back across the front rows, 15 m from the stage's centre at the nearest, past the landmarks.
    walk([STAGE[0] + 15 * ux + 20 * nx, STAGE[1] + 15 * uz + 20 * nz], [-nx, -nz], 200, check);
    // Past the figure nearest the line's keep, 1 m from its seat on the side away from the line, square to the way from it to the line's
    // nearest kept point, with the line on the walker's left.
    let nearest = { gap: Infinity, i: 0, k: [0, 0, 0] };
    for (const k of keeps.line)
      seats.forEach(([x, z], i) => {
        const gap = Math.hypot(x - k[0], z - k[1]) - k[2];
        if (gap < nearest.gap) nearest = { gap, i, k };
      });
    const [sx, sz] = seats[nearest.i], to = Math.hypot(nearest.k[0] - sx, nearest.k[1] - sz);
    const dx = (nearest.k[0] - sx) / to, dz = (nearest.k[1] - sz) / to;
    walk([sx - dx + 20 * dz, sz - dz - 20 * dx], [-dz, dx], 200, check);
    expect(stepped).toBeGreaterThan(0);
    const inside = Object.entries(past).filter(([, d]) => d < -1e-3);
    expect(inside.map(([name, d]) => `${name}: ${(-d).toFixed(3)} m inside`)).toEqual([]);
  });

  it("is one mesh in one draw call, of one geometry in one piece on one material, that holds each figure's body and the parts it wears and nothing it does not", () => {
    // A second mesh, a second material or a group in the geometry would each be a draw call more a frame (CLAUDE.md, draw calls).
    expect(scene.children).toEqual([crowd.mesh]);
    expect([crowd.mesh.isMesh, crowd.mesh.isInstancedMesh ?? false]).toEqual([true, false]);
    expect(crowd.mesh.children).toEqual([]);
    expect(Array.isArray(crowd.mesh.material)).toBe(false);
    expect(crowd.mesh.geometry.groups).toEqual([]);
    // So on every tier, a desktop's, a TV's and a phone's, its stances and its cup with the rest: a scene with the crowd in it and nothing
    // else draws one thing.
    for (const [count, plain] of [[Infinity, false], [250, true], [150, true]] as const) {
      const own = new THREE.Scene(), c = buildCrowd(own, { count, path, line, landmarks, plain });
      expect([own.children.length, own.children[0] === c.mesh, c.mesh.children.length, Array.isArray(c.mesh.material), c.mesh.geometry.groups.length]).toEqual([1, true, 0, false, 0]);
      expect(c.figure.getAttribute("aMark").array.some((_: number, k: number) => k % 4 === 1 && c.figure.getAttribute("aMark").array[k] === PART.CUP)).toBe(true);
    }
    expect(crowd.count).toBe(placedOf.get(crowd)!.length);
    expect(phone.count).toBe(wholeGroups(placedOf.get(crowd)!, 150));
    expect(phone.count).toBeGreaterThan(144);
    // A frame's cost goes with the triangles sent to be drawn, so the mesh holds no part that its figure does not wear: an instance
    // of the whole figure sent 1,117 triangles to show 513 of them. Figure by figure, on a desktop and on a phone: its corners are
    // those of its body and of each part it wears, each once (a corner its own place, mark and normal), and every one of them carries the figure's own numbers; its faces are
    // those parts' faces, every one and no other, between its own corners; and what it wears is drawn before its body, so that a
    // renderer that tests depth first shades nothing of the body that its clothes cover.
    const key = (x: number, y: number, z: number, m: Vec, n: Xyz) => [x, y, z, m.x, m.y, m.z, m.w, n.x, n.y, n.z].join();
    const along = (attribute: { getX(i: number): number; getY(i: number): number; getZ(i: number): number }, k: number): Xyz => ({ x: attribute.getX(k), y: attribute.getY(k), z: attribute.getZ(k) });
    for (const [c, list] of [[crowd, figures], [phone, phones]] as const) {
      const geo = c.mesh.geometry, e = c.each, position = geo.getAttribute("position"), mark = geo.getAttribute("aMark"), normal = geo.getAttribute("normal"), index = geo.index;
      const own = c.figure.getAttribute("position"), marks = c.figure.getAttribute("aMark"), normals = c.figure.getAttribute("normal"), facesOf = new Map<string, string[]>();
      for (let t = 0; t < own.count; t += 3) {
        const face = [0, 1, 2].map((k) => key(own.getX(t + k), own.getY(t + k), own.getZ(t + k), vec(marks, t + k), along(normals, t + k))).join("|"), piece = `${marks.getY(t)} ${formOfMark(marks.getZ(t))}`;
        facesOf.set(piece, [...(facesOf.get(piece) ?? []), face]);
      }
      const wornBy = (f: Figure) => [...facesOf.keys()].filter((piece) => { const [bit, form] = piece.split(" ").map(Number); return bit === 0 || carries(f, bit, form); });
      expect([c.corners.length, c.faces.length, c.corners[0], c.faces[0]]).toEqual([c.count + 1, c.count + 1, 0, 0]);
      expect([position.count, index.count]).toEqual([c.corners[c.count], c.faces[c.count]]);
      const wrong = { corners: 0, numbers: 0, faces: 0, outside: 0, order: 0 };
      const rows: [string, Float32Array, number][] = [["aFig", e.aFig, 4], ["aBody", e.aBody, 4], ["aWear", e.aWear, 4], ["aCut", e.aCut, 4], ["aTone", e.aTone, 4], ["aSize", e.aSize, 4],
        ["aPlace", e.aPlace, 4], ["color", e.dress, 3], ["aPart", e.offset, 4], ["aRise", e.rising, 1]];
      for (const f of list) {
        const from = c.corners[f.i], to = c.corners[f.i + 1], seen = new Set<string>();
        for (let k = from; k < to; k++) {
          seen.add(key(position.getX(k), position.getY(k), position.getZ(k), vec(mark, k), along(normal, k)));
          for (const [name, array, size] of rows) for (let q = 0; q < size; q++) if (geo.getAttribute(name).array[size * k + q] !== array[size * f.i + q]) wrong.numbers += 1;
        }
        if (seen.size !== to - from) wrong.corners += 1;
        const worn = wornBy(f), drawn: string[] = [];
        let body = -1, last = -1;
        for (let t = c.faces[f.i]; t < c.faces[f.i + 1]; t += 3) {
          const ks = [0, 1, 2].map((q) => index.getX(t + q) as number);
          if (!ks.every((k) => k >= from && k < to)) wrong.outside += 1;
          drawn.push(ks.map((k) => key(position.getX(k), position.getY(k), position.getZ(k), vec(mark, k), along(normal, k))).join("|"));
          if (mark.getY(ks[0]) === 0) { if (body < 0) body = t; } else last = t;
        }
        if (drawn.sort().join(" ") !== worn.flatMap((piece) => facesOf.get(piece)!).sort().join(" ")) wrong.faces += 1;
        if (body < 0 || last > body) wrong.order += 1;
      }
      expect(wrong).toEqual({ corners: 0, numbers: 0, faces: 0, outside: 0, order: 0 });
      // So the mesh is the triangles its figures wear, and far fewer corners than three to a triangle: under 0.83, with a skirt's
      // corners at its hips and its knees held twice, once for each band (bandOf); a phone's are 0.82.
      const wornFaces = list.reduce((sum, f) => sum + wornBy(f).reduce((n, piece) => n + facesOf.get(piece)!.length, 0), 0);
      expect(index.count / 3).toBe(wornFaces);
      expect(position.count).toBeLessThan(0.83 * (index.count / 3));
    }
  }, 10000);

  it("stands each corner where its figure's matrix would, turned, sized and set at its seat, and stepped where the parting has stepped the figure", () => {
    // The mesh is not instanced, so no matrix places a figure: each corner carries its figure's seat, its breadth and height and its
    // turn, and the shader's own two lines put it there. They are run here against the matrix buildCrowd made of the same numbers.
    const placing = compiled.vertexShader.slice(compiled.vertexShader.indexOf("float turnC ="), compiled.vertexShader.indexOf("vec4 mvPosition"));
    expect(placing.split(";").length).toBe(4);
    expect(compiled.vertexShader).toContain("vec4 mvPosition = modelViewMatrix * vec4(putX, putY, putZ, 1.0);");
    expect(compiled.vertexShader).not.toContain("#include <project_vertex>");
    const placer = new Function("cos", "sin", "transformed", "aSize", "aPlace", "aPart", `${placing.replace(/\bfloat\s+/g, "let ")}\nreturn [putX, putY, putZ];`) as (...reads: unknown[]) => number[];
    const place = (...reads: unknown[]) => placer(Math.cos, Math.sin, ...reads);
    const e = crowd.each, want = new THREE.Vector3();
    let off = 0, looked = 0;
    for (const f of figures.filter((_, k) => k % 4 === 0)) for (const v of rich.filter((_, k) => k % 7 === 0)) for (const stepped of [{ x: 0, y: 0, z: 0, w: 0 }, { x: 0.7, y: -0.1, z: -0.4, w: 1 }]) {
      const got = place(v, row(e.aSize, f.i), row(e.aPlace, f.i), stepped);
      want.set(v.x, v.y, v.z).applyMatrix4(matrix.fromArray(e.matrix, 16 * f.i));
      off = Math.max(off, Math.abs(got[0] - want.x - stepped.x), Math.abs(got[1] - want.y - stepped.y), Math.abs(got[2] - want.z - stepped.z));
      looked += 1;
    }
    expect(looked).toBeGreaterThan(10000);
    // To a hundredth of a millimetre: the numbers are single floats of places some tens of metres from the island's middle.
    expect(off).toBeLessThan(1e-5);
  });

  it("turns each corner's normal as its figure's matrix turns its faces, by that matrix's inverse transpose, and hands three's lights a normal of unit length in the view's space", () => {
    // The shader's own lines run here: a corner's normal sized across and up as its figure is (aSize.xy) and turned with it (aSize.z),
    // then into the view's space (normalMatrix) and to unit length. As three turns a normal with a mesh's matrix: by its inverse
    // transpose, so that a figure drawn broader than it is tall keeps each normal square to its faces. Against the matrix buildCrowd
    // made of the same numbers, for two views.
    const from = compiled.vertexShader.indexOf("float normalX ="), lines = compiled.vertexShader.slice(from, compiled.vertexShader.indexOf("#endif", from));
    expect(lines.split(";").length).toBe(3);
    const js = lines.replace(/\bfloat\s+/g, "let ").replace(/normalMatrix \* (vec3\((?:[^()]|\([^()]*\))*\))/, "times(normalMatrix, $1)").replace("vNormal = ", "return ");
    const turnOf = new Function("vec3", "normalize", "times", "objectNormal", "aSize", "normalMatrix", "turnC", "turnS", js) as (...reads: unknown[]) => number[];
    const vec3 = (...v: number[]) => v, times = (m: number[], v: number[]) => [0, 1, 2].map((r) => m[r] * v[0] + m[3 + r] * v[1] + m[6 + r] * v[2]);
    const views = [new THREE.Matrix3(), new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.4, 2.2, 0.1)))];
    const e = crowd.each, normal = crowd.figure.getAttribute("normal"), want = new THREE.Vector3(), turn = new THREE.Matrix3();
    let off = 0, longest = 0, looked = 0;
    for (const f of figures.filter((_, k) => k % 4 === 0)) for (let k = 0; k < normal.count; k += 7) for (const view of views) {
      const n = { x: normal.getX(k), y: normal.getY(k), z: normal.getZ(k) }, size = row(e.aSize, f.i);
      const got = turnOf(vec3, unit3, times, n, size, view.elements, Math.cos(size.z), Math.sin(size.z));
      turn.getNormalMatrix(matrix.fromArray(e.matrix, 16 * f.i));
      want.set(n.x, n.y, n.z).applyMatrix3(turn).applyMatrix3(view).normalize();
      off = Math.max(off, Math.abs(got[0] - want.x), Math.abs(got[1] - want.y), Math.abs(got[2] - want.z));
      longest = Math.max(longest, Math.abs(Math.hypot(...got) - 1));
      looked += 1;
    }
    expect(looked).toBeGreaterThan(10000);
    expect(off).toBeLessThan(1e-5);
    expect(longest).toBeLessThan(1e-6);
  });

  it("turns each figure the way its seat faces, and hands the island the ground its figures stand: their seats, the blankets they sit on and the aisle", () => {
    // A figure faces +z in its own units: its matrix turns that to (sin, cos) of its seat's `face`, to friends, a ring's middle or away;
    // and its turn (aSize.z) is the same. Two friends with their arms round each other face the same way side by side, square to
    // the line between them, which turns each a little off its seat's way (the friends test below).
    let friends = 0, most = 0;
    const look = (c: typeof crowd) => {
      const placed = c === crowd || c === phone ? placedOf.get(c)! : null;
      for (let i = 0; i < c.count; i++) {
        matrix.fromArray(c.each.matrix, 16 * i);
        const turn = Math.atan2(c.each.matrix[16 * i + 8], c.each.matrix[16 * i + 10]), seat = c.ground.seats[i] as Seat, off = Math.abs(Math.atan2(Math.sin(turn - seat.face), Math.cos(turn - seat.face)));
        const stand = (STANDS as string[])[Math.floor(c.each.aWear[4 * i + 1] / 16384) % 16];
        expect(Math.abs(Math.atan2(Math.sin(turn - c.each.aSize[4 * i + 2]), Math.cos(turn - c.each.aSize[4 * i + 2])))).toBeLessThan(1e-5);
        if (stand.startsWith("round") || stand.startsWith("waist")) { friends += 1; most = Math.max(most, off); }
        else expect(off).toBeLessThan(1e-5);
        if (placed) expect(seat).toBe(placed[i]);
      }
    };
    for (const c of [crowd, phone, ...SHOWS.map((s) => s.desktop)]) look(c);
    // The fixed day's own gathering on a desktop, and on a phone, which seats whole groups of the first 150: the blankets any of them
    // sits on and no other, and the day's aisle.
    for (const c of [crowd, phone]) {
      const day = gathering(0) as { blankets: unknown[]; aisle: number[][] }, ground = c.ground as { seats: Seat[]; blankets: unknown[]; aisle: number[][] };
      expect(ground.seats.length).toBe(c.count);
      expect(ground.aisle).toBe(day.aisle);
      expect(ground.blankets).toEqual(day.blankets.filter((_, k) => ground.seats.some((s) => s.blanket === k)));
      expect(ground.blankets.length).toBeGreaterThan(0);
    }
    expect(phone.ground.blankets.length).toBeLessThan(crowd.ground.blankets.length);
    // Another day's (main.js gives buildCrowd the day's seed): its own gathering, its seats and its aisle.
    const other = buildCrowd(new THREE.Scene(), { count: 150, path, line, landmarks, plain: true, seed: 7 });
    expect(other.ground.aisle).toBe((gathering(7) as { aisle: number[][] }).aisle);
    expect(other.ground.aisle).not.toEqual(crowd.ground.aisle);
    expect(other.ground.seats).toEqual(kept.placed[kept.placed.length - 1]);
    expect((other.ground.seats as Seat[]).every((s) => (gathering(7) as { seats: Seat[] }).seats.some((t) => t.x === s.x && t.z === s.z))).toBe(true);
    // And the free-armed day's. 22 friends among them, 16 of them the free-armed day's, the furthest turned 0.31 rad: on any mix of
    // people, a pair at least.
    look(befriended());
    expect(friends).toBeGreaterThanOrEqual(2);
    expect(most).toBeLessThan(0.4);
  });

  it("draws whole groups of the gathering as it thins when asked for fewer figures, and is left out of a frame that has none of its figures in view", () => {
    // The seats come in the order the gathering thins, a group's together, so the quality ladder's half crowd (main.js) is the mesh's
    // first faces, up to the last of the last whole group in the half: never part of a group.
    const geo = crowd.mesh.geometry, placed = placedOf.get(crowd)!, half = Math.ceil(crowd.count / 2), whole = wholeGroups(placed, half) as number;
    expect([crowd.shown, geo.drawRange.start, geo.drawRange.count]).toEqual([crowd.count, 0, Infinity]);
    crowd.show(half);
    expect([crowd.shown, geo.drawRange.start, geo.drawRange.count]).toEqual([whole, 0, crowd.faces[whole]]);
    expect(whole).toBeGreaterThan(half - 6);
    expect(placed[whole].group).not.toBe(placed[whole - 1].group);
    expect(crowd.faces[half]).toBeGreaterThan(0.4 * crowd.faces[crowd.count]);
    expect(crowd.faces[half]).toBeLessThan(0.6 * crowd.faces[crowd.count]);
    // three culls a mesh by one sphere round all of it, which is about the crowd's own breadth across: a camera at its edge that
    // looks away from it, or one over it that looks up, has that sphere in view and no figure. Each figure has its own sphere here.
    const camera = new THREE.PerspectiveCamera(55, 1.6, 0.3, 600), middle = new THREE.Vector3();
    for (const [x, z] of seats) middle.add(at.set(x, height(x, z), z));
    middle.divideScalar(seats.length);
    const look = (from: number[], to: number[]) => { camera.position.set(from[0], from[1], from[2]); camera.lookAt(to[0], to[1], to[2]); return crowd.cull(camera) as boolean; };
    const out = Math.max(...seats.map(([x, z]) => (x - STAGE[0]) * ux + (z - STAGE[1]) * uz)) + 12;
    const sphere = geo.boundingSphere, behind = [STAGE[0] + out * ux, height(STAGE[0] + out * ux, STAGE[1] + out * uz) + 6, STAGE[1] + out * uz];
    expect(sphere.radius).toBeGreaterThan(15);
    expect(look(behind, [STAGE[0], 0, STAGE[1]])).toBe(true);
    expect(crowd.mesh.visible).toBe(true);
    // From the same place, turned round: the sphere round all the crowd is still within the view's sides or behind it, no figure is.
    expect(look(behind, [STAGE[0] + 200 * ux, 0, STAGE[1] + 200 * uz])).toBe(false);
    expect(crowd.mesh.visible).toBe(false);
    // From 12 m over the crowd's own middle looking straight up: inside that sphere, and no figure in view.
    expect(look([middle.x, middle.y + 12, middle.z], [middle.x + 0.01, middle.y + 60, middle.z])).toBe(false);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    expect(frustum.intersectsSphere(sphere)).toBe(true);
    // A figure's own sphere holds every corner it wears through every pose, with room: at the dance's most, its arms up at the
    // build-up's peak, and seated. And the mesh's sphere, which three culls it by, holds every figure's, and grows by as far as
    // the parting has stepped the farthest figure from its seat.
    const ball: Float32Array = crowd.each.ball, where = new THREE.Vector3();
    let out2 = -Infinity, loose = -Infinity, looked = 0;
    for (const f of figures.filter((_, k) => k % 3 === 0)) {
      matrix.fromArray(crowd.each.matrix, 16 * f.i);
      for (const v of rich.filter((v) => wears(f, v))) for (const pose of [{ beat: 0.5, dance: 1.6 }, { beat: 2.2, dance: 1.6, rise: 1 }, { beat: 1.1, dance: 1.6, sit: 1 }]) {
        const p = put(f, v, pose);
        where.set(p.x, p.y, p.z).applyMatrix4(matrix);
        out2 = Math.max(out2, Math.hypot(where.x - ball[4 * f.i], where.y - ball[4 * f.i + 1], where.z - ball[4 * f.i + 2]) - ball[4 * f.i + 3]);
        looked += 1;
      }
      loose = Math.max(loose, Math.hypot(ball[4 * f.i] - sphere.center.x, ball[4 * f.i + 1] - sphere.center.y, ball[4 * f.i + 2] - sphere.center.z) + ball[4 * f.i + 3] - sphere.radius);
    }
    expect(looked).toBeGreaterThan(70000);
    // The nearest any corner comes to its figure's sphere is 0.19 m inside it: a hand, up at the build-up's peak.
    expect(out2).toBeLessThan(-0.1);
    expect(out2).toBeGreaterThan(-0.5);
    expect(loose).toBeLessThanOrEqual(1e-9);
    // As it is built, before any step of the parting: a crowd nothing has walked through. Its sphere holds every figure's, and is
    // no larger than the farthest of them needs.
    const fresh = hills[2], round = fresh.mesh.geometry.boundingSphere, balls: Float32Array = fresh.each.ball;
    const reach = Array.from({ length: fresh.count }, (_, i) => Math.hypot(balls[4 * i] - round.center.x, balls[4 * i + 1] - round.center.y, balls[4 * i + 2] - round.center.z) + balls[4 * i + 3]);
    expect(fresh.count).toBeGreaterThan(200);
    expect(round.radius).toBeCloseTo(Math.max(...reach), 9);
    expect(round.radius).toBeGreaterThan(15);
    const farthest = () => Math.max(...figures.map((f) => Math.hypot(offset[4 * f.i], offset[4 * f.i + 1], offset[4 * f.i + 2])));
    const atRest = sphere.radius - farthest();
    walk([seats[0][0] + 3, seats[0][1]], [-1, 0], 20, () => {});
    expect(farthest()).toBeGreaterThan(1);
    expect(sphere.radius).toBeCloseTo(atRest + farthest(), 5);
    const walked = farthest();
    crowd.part(0, { x: 0, z: 0 }, { x: 0.8, z: 0 }, true);
    expect(farthest()).not.toBe(walked);
    expect(sphere.radius).toBeCloseTo(atRest + farthest(), 5);
    // Only the figures that are drawn count, each where the parting has stepped it. Asked for one figure it draws none, since the
    // first group is a ring of more. With the first group alone drawn: a camera 8 m behind its first figure sees it, and turned round
    // sees nothing that is drawn, though the rest of the crowd stands there.
    const first = placed.findIndex((s) => s.group !== placed[0].group);
    crowd.show(1);
    expect(crowd.shown).toBe(0);
    crowd.show(first);
    expect(crowd.shown).toBe(first);
    const [x0, z0] = seats[0], y0 = height(x0, z0) + 1.2, near = [x0 + 8 * ux, y0, z0 + 8 * uz], away = [x0 + 60 * ux, y0, z0 + 60 * uz];
    expect([look(near, [x0, y0, z0]), look(near, away)]).toEqual([true, false]);
    // Stepped 40 m to the side, it is seen there and not at its seats.
    const stepped = [x0 + 40 * nx, y0, z0 + 40 * nz], was = offset.slice(0, 4 * first);
    for (let i = 0; i < first; i++) { offset[4 * i] += 40 * nx; offset[4 * i + 2] += 40 * nz; }
    expect([look(near, [x0, y0, z0]), look([stepped[0] + 8 * ux, y0, stepped[2] + 8 * uz], stepped)]).toEqual([false, true]);
    offset.set(was, 0);
    crowd.show(0);
    expect([crowd.shown, look(behind, [STAGE[0], 0, STAGE[1]])]).toEqual([0, false]);
    crowd.show(crowd.count + 50);
    expect([crowd.shown, geo.drawRange.count, look(near, away)]).toEqual([crowd.count, crowd.faces[crowd.count], true]);
    crowd.cull(camera);
  });

  it("needs 13 of the 16 vertex attribute slots a WebGL program is sure of, and holds 184 bytes to a corner", () => {
    // WebGL promises a program 16 attribute slots and no more, and a program that asks for a 17th does not link: the crowd would not
    // draw at all on a device that gives only what is promised. What the crowd's own shader declares, a slot each:
    const declared = [...compiled.vertexShader.split("#include <common>")[1].split("#include <")[0].matchAll(/attribute (float|vec[234]|mat[234]) (\w+);/g)]
      .map(([, type, name]) => ({ name, slots: type.startsWith("mat") ? Number(type[3]) : 1 }));
    expect(declared.map((d) => d.name).sort()).toEqual(["aBody", "aCut", "aFig", "aMark", "aPart", "aPlace", "aRise", "aSize", "aTone", "aWear"]);
    // And three's own for a mesh with a colour to each corner: a corner's place, its normal and its colour. three's Lambert vertex
    // shader reads `normal` whatever the shading (beginnormal_vertex), so its slot was counted here while the crowd was flat-shaded
    // and its geometry carried none; smooth-shaded, the crowd lights each face by it, and the count is the same 13.
    expect(compiled.vertexShader).toContain("#include <beginnormal_vertex>");
    expect(THREE.ShaderChunk.beginnormal_vertex).toContain("vec3( normal )");
    const threes = { position: 1, normal: 1, color: 1 };
    const slots = declared.reduce((sum, d) => sum + d.slots, 0) + Object.values(threes).reduce((sum, n) => sum + n, 0);
    expect(slots).toBe(13);
    expect(slots).toBeLessThanOrEqual(16);
    // The geometry holds what the shader declares, each corner's place, its normal and its colour, and nothing else: no texture
    // coordinates. Every corner repeats its figure's numbers, which is what one mesh of what is worn costs: 46 numbers, 184 bytes,
    // among them the ground's rise across the figure (aPlace.w), which its legs lean with, and the normal's three, 12 bytes more than
    // the flat-shaded crowd's 172.
    for (const c of [crowd, phone]) {
      const attributes = c.mesh.geometry.attributes as Record<string, { itemSize: number; array: Float32Array; isInstancedBufferAttribute?: boolean }>;
      expect(Object.keys(attributes).sort()).toEqual([...declared.map((d) => d.name), "position", "normal", "color"].sort());
      expect(Object.values(attributes).every((a) => a.array instanceof Float32Array && !a.isInstancedBufferAttribute)).toBe(true);
      expect(Object.values(attributes).reduce((sum, a) => sum + 4 * a.itemSize, 0)).toBe(184);
    }
    // A phone's 150 figures fit a two-byte index, which a desktop's 292 do not.
    expect([phone.mesh.geometry.index.array.constructor.name, crowd.mesh.geometry.index.array.constructor.name]).toEqual(["Uint16Array", "Uint32Array"]);
    expect(phone.mesh.geometry.getAttribute("position").count).toBeLessThanOrEqual(65535);
    expect(Object.keys(figureGeometry().attributes).sort()).toEqual(["aMark", "normal", "position"]);
  });

  it("is lit by the sky, the key light and its own steady lights, by no point light and never by a beam, and hides nothing: a solid Lambert material that three's own fragment shader draws, the crowd's lines added", () => {
    // The rig's beams never light a figure because the crowd draws after them and covers them (draw-order.test.ts). A crowd that
    // glowed, or let the beams show through it, or wrote no depth, would undo that from inside.
    const material = crowd.mesh.material;
    expect(material.isMeshLambertMaterial).toBe(true);
    expect([material.transparent, material.opacity, material.depthWrite, material.depthTest, material.blending]).toEqual([false, 1, true, true, THREE.NormalBlending]);
    expect([material.emissive.getHex(), material.map, material.emissiveMap, material.lightMap, material.envMap, material.alphaMap]).toEqual([0, null, null, null, null, null]);
    // A corner's colour is its figure's numbers for its top, which the shader turns into a colour on every face (below); and the light
    // rounds over its faces from each corner's normal, smooth-shaded.
    expect([material.fog, material.flatShading, material.vertexColors, material.side]).toEqual([true, false, true, THREE.FrontSide]);
    // main.js sets the mesh's render order, after the rig's (main.test.ts); buildCrowd leaves it alone.
    expect(crowd.mesh.renderOrder).toBe(0);
    // The fragment shader is three's own but for the crowd's lines, each once: put back what each replaced and it is three's.
    const begin = THREE.ShaderChunk.lights_fragment_begin as string, points = "#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )";
    expect(begin.split(points)).toHaveLength(2);
    const lines = begin.split("\n"), from = lines.findIndex((line) => line.trim() === points);
    let depth = 0, to = from;
    for (; to < lines.length; to++) { depth += lines[to].trim().startsWith("#if") ? 1 : lines[to].trim() === "#endif" ? -1 : 0; if (depth === 0) break; }
    const unlit = [...lines.slice(0, from), ...lines.slice(to + 1)].join("\n"), sky = "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= uSky;";
    for (const part of [declared, dressLines, faceBound, unlit, sky, ownLights]) expect(compiled.fragmentShader.split(part)).toHaveLength(2);
    const gap = STOCK.split("#include <envmap_fragment>")[1].split("#include <opaque_fragment>")[0];
    expect(compiled.fragmentShader.replace(`#include <common>\n${declared}`, "#include <common>").replace(`#include <color_fragment>${dressLines}`, "#include <color_fragment>")
      .replace(`#include <normal_fragment_begin>${faceBound}`, "#include <normal_fragment_begin>").replace(unlit, "#include <lights_fragment_begin>").replace(sky, "#include <lights_fragment_end>").replace(ownLights, gap)).toBe(STOCK);
    // So no point light of the scene's lights a figure: not the stage light, which swings with the bass (audio.js mappings), nor the
    // flame. A three that wrote its point lights' loop otherwise would make the crowd refuse to build, not light it unseen.
    expect(begin).toContain("pointLights[");
    expect(compiled.fragmentShader).not.toContain("pointLights[");
    expect(compiled.fragmentShader).not.toContain("NUM_POINT_LIGHTS");
    // What the crowd's own lines read and write. Names a line declares are its own; the rest are read from outside.
    const ownNames = (lines: string) => new Set([...lines.matchAll(/\b(?:float|vec[234])\s+([^;]+);/g)].flatMap((m) => m[1].split(/,(?![^(]*\))/).map((d) => d.trim().split(/\s|=/)[0])));
    const language = ["abs", "atan", "clamp", "cross", "dFdx", "dFdy", "dot", "else", "float", "floor", "fract", "fwidth", "if", "length", "mat3", "max", "mix", "normalize", "pow", "sin", "smoothstep", "sqrt", "vec2", "vec3", "vec4"];
    const reads = (lines: string) => { const own = ownNames(lines); return [...new Set([...lines.replace(/\.[xyzwrgb]+\b/g, "").matchAll(/(?<![.\w])[A-Za-z_]\w*/g)].map((m) => m[0]))].filter((name) => !own.has(name) && !language.includes(name)).sort(); };
    const writes = (lines: string) => { const own = ownNames(lines); return [...new Set([...lines.matchAll(/(?:^|[;{}]\s*|\)\s+)([A-Za-z_]\w*)(?:\.[xyzwrgb]+)?\s*[-+*/]?=(?!=)/gm)].map((m) => m[1]).filter((name) => !own.has(name)))].sort(); };
    // The rim reads of the crowd's uniforms only its own two: no beat, no dance, no rise and no sit; of three's, the face's normal, the
    // way to the eye and the view's matrix, and so no light of the scene's. The stage's light and the house lights read their own
    // three, and the face's colour. Each only adds to the light the face sends out.
    expect(reads(rimLines)).toEqual(["normal", "outgoingLight", "uRim", "uStage", "vViewPosition", "viewMatrix"]);
    // The bound on each face's normal reads the normal and how the face's place changes across the pixels, and writes the normal
    // alone; three's lights and the crowd's own read it after.
    expect(reads(faceBound)).toEqual(["normal", "vViewPosition"]);
    expect(writes(faceBound)).toEqual(["normal"]);
    expect(faceBound).toContain("vec3 ownWay = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));");
    expect(faceBound).toContain("float agrees = dot(normal, ownWay);");
    expect(faceBound.trim().endsWith("normal = normalize(normal + pulled * ownWay);")).toBe(true);
    expect(writes(rimLines)).toEqual(["outgoingLight"]);
    expect(rimLines).toContain("outgoingLight += rimLit * vec3(");
    expect(reads(lampLines)).toEqual(["diffuseColor", "normal", "outgoingLight", "uHouse", "uLamp", "uLit", "vViewPosition", "viewMatrix"]);
    // The stage's light falls on a face as squarely as the face turns to the stage, on none turned away, and half as strong LAMP_HALF
    // off; the house lights as far as the face turns up, HOUSE_LOW of them on a face turned down.
    expect(lampWeight).not.toBe("");
    // The way to the stage and up that the line is handed, in the view's space, as the shader takes them (its vectors keep these tests
    // from running that line).
    expect(lampLines).toContain("vec3 toLamp = (viewMatrix * vec4(uLamp, 1.0)).xyz + vViewPosition;");
    expect(lampLines).toContain(`float lampFacing = dot(normal, normalize(toLamp)), lampFar = length(toLamp) / ${LAMP_HALF.toFixed(4)}, houseUp = dot(normal, normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0)));`);
    const [full, house] = runLamp(LIT, HOUSE, 1, 0, 1);
    expect([full, house]).toEqual([LIT, HOUSE]);
    expect(runLamp(LIT, HOUSE, -0.3, 0, -1)[0]).toBe(0);
    expect(runLamp(LIT, HOUSE, -0.3, 0, -1)[1]).toBeCloseTo(HOUSE * HOUSE_LOW, 12);
    expect(runLamp(LIT, HOUSE, 0.5, 1, 0)[0]).toBeCloseTo(0.25 * LIT, 12);
    expect(runLamp(LIT, HOUSE, 0.5, 1, 0)[1]).toBeCloseTo(HOUSE * (HOUSE_LOW + 0.5 * (1 - HOUSE_LOW)), 12);
    expect(writes(lampLines)).toEqual(["outgoingLight"]);
    expect(lampLines).toContain("outgoingLight += diffuseColor.rgb * (");
    // The line that adds them, run a channel at a time: a face takes the stage's light in LAMP_TINT and the house lights in
    // HOUSE_TINT, each as strong as its weight, and as much of each as its colour sends back. The tests below light figures by it.
    expect(lampSum).not.toBe("");
    for (const [colour, lampLit, houseLit] of [[1, 1, 0], [1, 0, 1], [0.5, 0.3, 0.05], [0.2, 0, 0], [0, 0.4, 0.07], [0.8, LIT, HOUSE]]) for (const j of [0, 1, 2]) {
      expect([colour, lampLit, houseLit, j, lampAdds[j](colour, lampLit, houseLit)]).toEqual([colour, lampLit, houseLit, j, expect.closeTo(colour * (lampLit * LAMP_TINT[j] + houseLit * HOUSE_TINT[j]), 12)]);
    }
    // And the stage's light comes from where stage.js hangs the stage light.
    for (let j = 0; j < 3; j++) expect(LAMP_TO[j]).toBeCloseTo(hungAt[j], 9);
    // A top's pattern reads what the vertex shader handed it and writes the face's colour, and nothing else: it lights nothing.
    expect(reads(dressLines)).toEqual(["diffuseColor", "vColor", "vDress", "vSecond"]);
    expect(writes(dressLines)).toEqual(["diffuseColor"]);
    // What the crowd adds to the vertex shader writes a vertex's place, its normal, its colour and what the fragment shader draws a
    // pattern from, and nothing else.
    const after = compiled.vertexShader.split("#include <fog_vertex>")[1].split("}")[0];
    expect(after.trim()).toBe("vDress.xyz = position;");
    const written = [...`${dance}\n${tones}`.matchAll(/(?:^|[;{}]\s*|\)\s+)([A-Za-z_]\w*)(?:\.[xyzwrgb]+)?\s*[-+*/]?=(?!=)/gm)].map((m) => m[1]);
    const names = new Set([...`${dance}\n${tones}`.matchAll(/\b(?:float|bool)\s+([^;]+);/g)].flatMap((m) => m[1].split(/,(?![^(]*\))/).map((d) => d.trim().split(/\s|=/)[0])));
    expect([...new Set(written.filter((name) => !names.has(name)))].sort()).toEqual(["objectNormal", "transformed", "vColor", "vDress", "vSecond"]);
  });

  it("tests, for each figure, a sphere that holds every corner it wears however it moves, and draws the crowd for a camera that has only a figure's edge in view", () => {
    // `cull` leaves the crowd out of a frame when no figure's sphere is in the camera's view. A sphere too small, or round the wrong
    // middle, would still pass a camera that looks at the crowd, and figures would come in late at a frame's edge.
    // First the spheres themselves (`each.ball`): the fixed day's crowd, a desktop's and a phone's, every figure moving each of the
    // seven ways in turn at the dance's most, standing, seated, rising and at a build-up's peak, 28 poses a figure, every corner
    // it wears, in the world.
    const states: Omit<Pose, "beat">[] = [{ dance: 1.6 }, { dance: 1.6, sit: 1 }, { dance: 1.6, rise: 0.5 }, { dance: 1.6, rise: 1 }];
    let least = Infinity, looked = 0;
    for (const [c, vertices] of [[SHOWS[0].desktop, rich], [SHOWS[0].phone, plain]] as const) {
      const ball: Float32Array = c.each.ball, placed: Float32Array = c.each.matrix;
      for (const own of figuresOf(c)) {
        const worn = vertices.filter((v) => wears(own, v)), m = 16 * own.i, b = 4 * own.i;
        let far = 0;
        (MOVES as string[]).forEach((_, k) => states.forEach((state, q) => {
          const f = { ...own, wear: { ...own.wear, y: own.wear.y - (own.wear.y % 8) + k } }, pose = { ...state, beat: (0.37 + 1.13 * k + 2.9 * q) % CYCLE };
          for (const v of worn) {
            const p = put(f, v, pose);
            const x = placed[m] * p.x + placed[m + 4] * p.y + placed[m + 8] * p.z + placed[m + 12] - ball[b];
            const y = placed[m + 1] * p.x + placed[m + 5] * p.y + placed[m + 9] * p.z + placed[m + 13] - ball[b + 1];
            const z = placed[m + 2] * p.x + placed[m + 6] * p.y + placed[m + 10] * p.z + placed[m + 14] - ball[b + 2];
            far = Math.max(far, x * x + y * y + z * z);
          }
          looked += worn.length;
        }));
        least = Math.min(least, ball[b + 3] - Math.sqrt(far));
      }
    }
    expect(looked).toBeGreaterThan(3.9e6);
    // The nearest any of those four million posed corners comes to its figure's sphere is 0.31 m inside it: a seated figure's feet
    // follow the ground's fall ahead of its seat, which differs with the way the gathering faces it, and its legs lean with the ground
    // across it (aPlace.w), which took that from 0.20 m to under the 0.15 m this test held before (#203); and the sphere stands a
    // tenth of a unit further out (PAST) since its arms dance bent and a spinner's out level, which came within 0.08 m of it. How
    // steeply the ground leans across under a seat differs by day and by the tier's ground. So the bound is a tenth of a metre, under
    // all of those, and not one fitted to this day's.
    expect(least).toBeGreaterThan(0.1);
    expect(least).toBeLessThan(0.4);
    // Then that `cull` tests those spheres and no others. One figure at a time, the rest stepped ten kilometres off (`cull` counts a
    // figure where the parting has stepped it): a view a centimetre across and deep is in the figure's sphere 3 cm inside its
    // edge, up, down and to each side, and out of it 3 cm outside.
    const c = SHOWS[0].desktop, list = figuresOf(c), ball: Float32Array = c.each.ball, step: Float32Array = c.each.offset, rested = step.slice();
    const alone = (j: number) => { for (const f of list) step[4 * f.i] = rested[4 * f.i] + (f.i === j ? 0 : 1e4); };
    const camera = new THREE.PerspectiveCamera(0.2, 1, 2.995, 3.005);
    const sees = (x: number, y: number, z: number) => { camera.position.set(x, y, z + 3); camera.lookAt(x, y, z); return c.cull(camera) as boolean; };
    const P = PART as Record<string, number>, carries = (f: Figure, bit: number) => Math.floor(f.wear.x / bit) % 2 === 1;
    const flagged = list.find((f) => carries(f, P.POLE))!, taper = list.find((f) => carries(f, P.STAND))!, child = list.find((f) => f.up < 0.7 * scale)!, sitter = list.find((f) => f.fig.x === 1)!;
    const some = [...new Set([list[0], list.at(-1)!, flagged, taper, child, sitter, ...list.filter((_, k) => k % 37 === 5)].map((f) => f.i))];
    expect(some.length).toBeGreaterThanOrEqual(12);
    const wrong: string[] = [];
    for (const j of some) {
      alone(j);
      const [x, y, z, r] = [ball[4 * j] + step[4 * j], ball[4 * j + 1] + step[4 * j + 1], ball[4 * j + 2] + step[4 * j + 2], ball[4 * j + 3]];
      for (const [ux, uy, uz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        if (!sees(x + ux * (r - 0.03), y + uy * (r - 0.03), z + uz * (r - 0.03))) wrong.push(`figure ${j}: not seen 3 cm inside its sphere, ${[ux, uy, uz]}`);
        if (sees(x + ux * (r + 0.03), y + uy * (r + 0.03), z + uz * (r + 0.03))) wrong.push(`figure ${j}: seen 3 cm outside its sphere, ${[ux, uy, uz]}`);
      }
    }
    expect(wrong).toEqual([]);
    // And a camera as a visitor has it, that takes in only the edge of one figure, draws the crowd: one that looks level past the
    // one who holds a flag, with the top 5 cm of the flag at the foot of its view and nothing else of the figure in it; and one with
    // the soles of the figure's shoes at the top of its view. Half a sphere would miss the shoes, and a sphere round the feet the flag.
    // The lens is a narrow one, 10 degrees tall, so that whichever way the figure is turned (its seat faces it), what lies a little
    // beyond the edge in depth stays out of the view: a figure turned away from the stage, its shoes' uppers 0.6 m past the soles in
    // depth, stood 17 cm into a 30 degree lens's view.
    alone(flagged.i);
    const where = new THREE.Vector3(), corners = rich.filter((v) => wears(flagged, v)).map((v) => {
      const p = put(flagged, v, { beat: 0, dance: 0 });
      return where.set(p.x, p.y, p.z).applyMatrix4(matrix.fromArray(c.each.matrix, 16 * flagged.i)).clone();
    });
    const top = corners.reduce((a, b2) => (b2.y > a.y ? b2 : a)), sole = corners.reduce((a, b2) => (b2.y < a.y ? b2 : a));
    const lens = new THREE.PerspectiveCamera(10, 1.6, 0.3, 600), frustum = new THREE.Frustum(), half = Math.tan((5 * Math.PI) / 180);
    const middle = new THREE.Vector3(ball[4 * flagged.i], ball[4 * flagged.i + 1], ball[4 * flagged.i + 2]);
    for (const [edge, lift] of [[top, 4 * half - 0.05], [sole, 0.05 - 4 * half]] as const) {
      lens.position.set(edge.x - 4, edge.y + lift, edge.z);
      lens.lookAt(edge.x, edge.y + lift, edge.z);
      const drawn = c.cull(lens) as boolean;
      frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
      const inView = corners.filter((p) => frustum.containsPoint(p));
      expect(inView.length).toBeGreaterThan(0);
      expect(Math.max(...inView.map((p) => Math.abs(p.y - edge.y)))).toBeLessThan(0.12);
      expect(frustum.containsPoint(middle)).toBe(false);
      expect(drawn).toBe(true);
    }
    expect(top.y - sole.y).toBeGreaterThan(1.9);
    step.set(rested);
    c.cull(lens);
  }, 30000);

  it("draws a frame from four numbers and the night's own lights, and sends up the parting's two attributes only in a frame where a figure moved, and only at that figure's corners", () => {
    const geo = crowd.mesh.geometry, fixed = ["aFig", "aBody", "aWear", "aCut", "aTone", "aMark", "position", "aPlace", "aSize", "color"], held = [...fixed, "aPart", "aRise"];
    const before = held.map((name) => geo.getAttribute(name)), arrays = before.map((a) => a.array), versions = () => [...held.map((name) => geo.getAttribute(name).version), geo.index.version];
    const uniforms = { ...compiled.uniforms }, aPart = geo.getAttribute("aPart"), aRise = geo.getAttribute("aRise");
    // The visitor stands far from the crowd: 60 frames of dancing move no figure, and nothing at all goes up.
    const far = { x: 0, z: 0 }, was = versions();
    crowd.part(0, far, { x: 0.8, z: 0 }, false);
    const settled = versions();
    for (let f = 0; f < 60; f++) { crowd.pose(f / 30, 1.2, 0.4, 0); crowd.part(1 / 60, far, { x: 0.8, z: 0 }, false); }
    expect(versions()).toEqual(settled);
    expect([...settled.slice(0, fixed.length), settled[held.length]]).toEqual([...was.slice(0, fixed.length), was[held.length]]);
    // The same attributes on the same arrays, each the very one it was.
    expect(held.map((name, k) => geo.getAttribute(name) === before[k] && geo.getAttribute(name).array === arrays[k])).toEqual(held.map(() => true));
    const ownUniforms = ["uBeat", "uDance", "uHouse", "uLamp", "uLit", "uRim", "uRise", "uSit", "uSky", "uStage"];
    for (const name of ownUniforms) expect(compiled.uniforms[name]).toBe(uniforms[name]);
    expect(Object.keys(compiled.uniforms).sort()).toEqual(ownUniforms);
    // The phase is kept to CYCLE beats, and the rest are passed as they come.
    crowd.light(0.25);
    crowd.pose(3 * CYCLE + 2.5, 1.2, 0.4, 0.7);
    expect(["uBeat", "uDance", "uRise", "uSit"].map((name) => compiled.uniforms[name].value)).toEqual([2.5, 1.2, 0.4, 0.7]);
    // The crowd's own lights are the night's alone: a pose leaves them as they were, and they leave the pose. The stage they come from
    // never moves.
    const lights = () => ["uRim", "uLit", "uHouse", "uSky"].map((name) => compiled.uniforms[name].value as number);
    expect(lights()[0]).toBeCloseTo(RIM * (RIM_LEAST + (1 - RIM_LEAST) * 0.25), 15);
    expect(lights().slice(1)).toEqual([LIT * 0.25, HOUSE * 0.25, 1]);
    crowd.light(1);
    expect(["uBeat", "uDance", "uRise", "uSit", "uRim", "uLit", "uHouse"].map((name) => compiled.uniforms[name].value)).toEqual([2.5, 1.2, 0.4, 0.7, RIM, LIT, HOUSE]);
    expect((compiled.uniforms.uStage.value as unknown as Xyz)).toMatchObject({ x: RIM_TO[0], y: RIM_TO[1], z: RIM_TO[2] });
    expect((compiled.uniforms.uLamp.value as unknown as Xyz)).toMatchObject({ x: LAMP_TO[0], y: LAMP_TO[1], z: LAMP_TO[2] });
    // The music's factor on the sky's light, as main.js passes it, is taken back out: the sky's light on the crowd is the hour's.
    crowd.light(1, 1.08);
    expect(compiled.uniforms.uSky.value * 1.08).toBeCloseTo(1, 15);
    expect(lights().slice(0, 3)).toEqual([RIM, LIT, HOUSE]);
    // audio.js gives it 0.9 to 1.1; were it ever to come to nothing, the crowd would take the sky's light at most twice, and not
    // without end.
    for (const music of [0.5, 0.2, 0, -1]) { crowd.light(1, music); expect([music, compiled.uniforms.uSky.value]).toEqual([music, 2]); }
    // As dark as the night gets, the whole rim; where it is not dark at all, RIM_LEAST of it; and in between, as the night is. The
    // stage's light and the house lights go as the night does, from none to the whole.
    const rimAt = (dark: number) => { crowd.light(dark); return compiled.uniforms.uRim.value as number; };
    expect(rimAt(0)).toBeCloseTo(RIM * RIM_LEAST, 15);
    expect(lights().slice(1)).toEqual([0, 0, 1]);
    expect(rimAt(0.5)).toBeCloseTo(RIM * (1 + RIM_LEAST) / 2, 15);
    // So through the night's looks (night.js): in the last light, the stage's lights on and the sky still bright, a figure alone in
    // the open keeps an edge, at least 0.4 of the deep's; at daybreak, the lightest, no more than 0.6 of it; and the deep has the whole.
    const at = (hour: number) => rimAt(lookAt(hour, newLook()).dark) / RIM;
    expect(at(DEEP)).toBeCloseTo(1, 12);
    expect(at(0)).toBeGreaterThan(0.4);
    expect(at(0)).toBeLessThan(0.6);
    expect(at(DAYBREAK)).toBeGreaterThan(0.4);
    expect(at(DAYBREAK)).toBeLessThan(0.6);
    crowd.light(0);
    // Among the crowd figures step aside, and only the parting's two go up: at the corners of the figures that moved or eased their
    // arms in that frame, and at no other corner of the hundred thousand. A renderer takes the ranges and forgets them; so here.
    // From every figure at its seat, whatever walks the tests before this one took, so what is counted here is the same run alone.
    // The count below was measured after the walk that the test on the crowd's sphere takes, so that walk is taken here too: run
    // alone, the test counts 16 figures, not 12.
    walk([seats[0][0] + 3, seats[0][1]], [-1, 0], 20, () => {});
    crowd.part(0, far, { x: 0.8, z: 0 }, true);
    const [x, z] = seats[0], rising: Float32Array = crowd.each.rising;
    const atSeat = new Set(figures.filter((g) => offset[4 * g.i] === 0 && offset[4 * g.i + 2] === 0).map((g) => g.i)), leftSeat = new Set<number>();
    let frames = 0;
    for (let f = 0; f < 12; f++) {
      aPart.clearUpdateRanges(); aRise.clearUpdateRanges();
      const stepped = versions(), had = [offset.slice(), rising.slice()];
      crowd.part(1 / 60, { x: x + 2.5 - 0.2 * f, z }, { x: x + 3.3 - 0.2 * f, z }, false);
      const after = versions(), movedNow = figures.filter((g) => [0, 1, 2, 3].some((q) => offset[4 * g.i + q] !== had[0][4 * g.i + q]) || rising[g.i] !== had[1][g.i]).map((g) => g.i);
      // The parting spreads as far as it did when this was measured, and no further: 38 figures move in a frame at the most, an eighth
      // of the crowd, and the farthest of them is one whose seat lies 15 m from the visitor's feet, stepped aside by an earlier walk.
      expect([f, movedNow.length <= 40]).toEqual([f, true]);
      expect([f, movedNow.every((i) => Math.hypot(seats[i][0] - (x + 2.5 - 0.2 * f), seats[i][1] - z) < 15.5)]).toEqual([f, true]);
      for (const i of movedNow) if (atSeat.has(i) && (offset[4 * i] !== 0 || offset[4 * i + 2] !== 0)) leftSeat.add(i);
      expect([...after.slice(0, fixed.length), after[held.length]]).toEqual([...stepped.slice(0, fixed.length), stepped[held.length]]);
      expect([after[fixed.length] > stepped[fixed.length], after[fixed.length + 1] > stepped[fixed.length + 1]]).toEqual([movedNow.length > 0, movedNow.length > 0]);
      const sent = (attribute: { updateRanges: { start: number; count: number }[] }, size: number) => attribute.updateRanges.map((r) => [r.start / size, r.count / size]).sort((a, b) => a[0] - b[0]);
      const want = movedNow.map((i) => [crowd.corners[i], crowd.corners[i + 1] - crowd.corners[i]]);
      expect(sent(aPart, 4)).toEqual(want);
      expect(sent(aRise, 1)).toEqual(want);
      if (movedNow.length > 0) frames += 1;
    }
    expect(frames).toBeGreaterThan(6);
    // And the room it makes, as it was measured: 12 figures that stood at their seats step off them over these frames. A room 0.15 m
    // wider all round (partingOptions' keep) steps 17 off theirs, and one 0.1 m narrower 11.
    expect(leftSeat.size).toBe(12);
    // And every corner of every figure holds its figure's step, moved or not.
    let stale = 0;
    for (const g of figures) for (let k = crowd.corners[g.i]; k < crowd.corners[g.i + 1]; k++) {
      if ([0, 1, 2, 3].some((q) => aPart.array[4 * k + q] !== offset[4 * g.i + q]) || aRise.array[k] !== rising[g.i]) stale += 1;
    }
    expect(stale).toBe(0);
    // Ranges that no frame takes, as when the crowd is not in view, do not pile up: past a crowd's worth of them, the next frame
    // that moves a figure sends the whole of each up instead, which is what no ranges means.
    for (let k = 0; k <= crowd.count; k++) { aPart.addUpdateRange(0, 4); aRise.addUpdateRange(0, 1); }
    const piled = versions()[fixed.length];
    for (let f = 0; f < 30 && versions()[fixed.length] === piled; f++) crowd.part(1 / 60, { x: x + (f % 2 ? 1.5 : -1.5), z }, { x: x + (f % 2 ? 2.3 : -0.7), z }, false);
    expect(versions()[fixed.length]).toBeGreaterThan(piled);
    expect([aPart.updateRanges.length, aRise.updateRanges.length]).toEqual([0, 0]);
    // And a step that says something changed while no figure's own numbers did sends nothing up: with no ranges, the whole of each
    // attribute would go.
    kept.idle = true;
    const idle = buildCrowd(new THREE.Scene(), { count: 40, path, line, landmarks: [] });
    kept.idle = false;
    const own = ["aPart", "aRise"].map((name) => idle.mesh.geometry.getAttribute(name)), made = own.map((a) => a.version);
    for (let f = 0; f < 3; f++) idle.part(1 / 60, far, { x: 0.8, z: 0 }, false);
    expect(own.map((a) => [a.version, a.updateRanges.length])).toEqual(made.map((v) => [v, 0]));
    crowd.part(0, far, { x: 0.8, z: 0 }, true);
  });
});

describe("the figure, as figureGeometry builds it", () => {
  const geo = figureGeometry();
  const position = geo.getAttribute("position"), n = position.count, mark = geo.getAttribute("aMark");
  const vertices = Array.from({ length: n }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)]);
  const marks = (k: number) => Array.from({ length: n }, (_, i) => mark.getComponent(i, k) as number);
  const rig = marks(0), bit = marks(1), tint = marks(2).map((z) => z % TINTS), form = marks(2).map(formOfMark);
  const body = vertices.filter((_, i) => bit[i] === 0);


  it("has a body that stands on the ground TALL to the top of its head, inside the plain figure it replaced: 0.35 to either side and 0.27 fore and aft", () => {
    const most = (f: (v: number[]) => number) => Math.max(...body.map(f));
    expect(Math.min(...body.map(([, y]) => y))).toBeCloseTo(0, 6);
    expect(most(([, y]) => y)).toBeCloseTo(TALL, 6);
    expect(most(([x]) => Math.abs(x))).toBeLessThanOrEqual(0.35);
    expect(most(([, , z]) => Math.abs(z))).toBeLessThanOrEqual(0.27);
  });

  it("keeps every part it can wear within its hanging arms' reach of its axis, HANG, and none through the ground", () => {
    // A part built wider than HANG would reach past where a figure standing still is let stand beside the visitor's bear, whatever
    // buildCrowd did to fit it.
    const far = Object.entries(PART).map(([name, b]) => [name, Math.max(...vertices.filter((_, i) => bit[i] === b).map(([x, , z]) => Math.hypot(x, z)))] as const);
    expect(far.filter(([, r]) => !(r <= HANG)).map(([name, r]) => `${name}: ${r.toFixed(3)}`)).toEqual([]);
    expect(Math.min(...vertices.map(([, y]) => y))).toBeCloseTo(0, 6);
  });

  it("keeps its arms within the plain figure's, 0.624 from the shoulder, so the reaches the parting keeps still bound it", () => {
    const side = rig.map((r, i) => (bit[i] !== 0 ? 0 : r === 3 ? -1 : r === 4 ? 1 : 0));
    const reach = vertices.map(([x, y, z], i) => (side[i] === 0 ? 0 : Math.hypot(x - side[i] * SHOULDER_X, y - SHOULDER_Y, z)));
    expect(side.filter((a) => a !== 0).length).toBeGreaterThan(0);
    expect(Math.max(...reach)).toBeLessThanOrEqual(0.624);
    // Each arm hangs from a ball of the body at its pivot: the arm's open top, where it turns, lies inside the ball, and the ball
    // runs into the torso, so an arm that swings or lifts stays joined and shows no hollow.
    for (const s of [-1, 1]) {
      const top = vertices.filter(([, y], i) => side[i] === s && Math.abs(y - SHOULDER_Y) < 1e-6);
      expect(top.length).toBeGreaterThan(0);
      const ball = vertices.filter(([x, y, z], i) => rig[i] === 0 && bit[i] === 0 && Math.abs(Math.hypot(x - s * SHOULDER_X, y - SHOULDER_Y, z) - 0.064) < 1e-4);
      expect(ball.length).toBe(60);
      for (const [x, , z] of top) expect(Math.hypot(x - s * SHOULDER_X, z)).toBeLessThan(0.064);
      // The torso's shoulders, at their widest, stand inside the ball's inner side.
      const torso = Math.max(...vertices.filter(([, y], i) => rig[i] === 0 && bit[i] === 0 && side[i] === 0 && Math.abs(y - 1.445) < 1e-6).map(([x]) => s * x));
      expect(s * Math.min(...ball.map(([x]) => s * x))).toBeLessThan(torso);
      // An arm's rings stand at the shoulder, a short sleeve's hem over the elbow, the elbow, 0.27 down it, and the wrist:
      // where the shader turns it, opens a short sleeve, and bends it, the elbow alone within a millimetre of the bend, where the
      // shader mitres it.
      const rings = [...new Set(vertices.filter((_, i) => side[i] === s && tint[i] !== 3).map(([, y]) => Math.round(y * 1e6) / 1e6))].sort((a, b) => b - a);
      expect(rings.map((y) => Math.round((SHOULDER_Y - y) * 1e6) / 1e6)).toEqual([0, 0.18, 0.27, 0.54]);
      expect(rings.filter((y) => Math.abs(SHOULDER_Y - y - 0.27) < 0.001)).toHaveLength(1);
    }
  });

  it("marks every vertex with how it hangs, its part's bit and whose colour it takes, each triangle one part of one colour, and carries nothing a texture would read", () => {
    expect([mark.itemSize, mark.count]).toEqual([4, n]);
    expect([...new Set(rig)].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([...new Set(tint)].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect([...new Set(bit)].sort((a, b) => a - b)).toEqual([0, ...Object.values(PART)]);
    for (let t = 0; t < n; t += 3) {
      expect([bit[t + 1], bit[t + 2], rig[t + 1], rig[t + 2], tint[t + 1], tint[t + 2], form[t + 1], form[t + 2]]).toEqual([bit[t], bit[t], rig[t], rig[t], tint[t], tint[t], form[t], form[t]]);
    }
    // A part's forms are its own (FORMS), each built: every part built in its first form, and those with more in each of theirs.
    const P = PART as Record<string, number>, F = FORMS as Record<string, string[]>;
    for (const name of Object.keys(P)) {
      const built = [...new Set(form.filter((_, i) => bit[i] === P[name]))].sort((a, b) => a - b);
      expect([name, built]).toEqual([name, (F[name] ?? ["one"]).map((_, k) => k)]);
    }
    expect(geo.getAttribute("uv")).toBeUndefined();
    // Each part's bit is a power of two of its own, and all of them together are a number a 32-bit float holds exactly.
    const bits = Object.values(PART) as number[];
    for (const b of bits) expect(Number.isInteger(Math.log2(b))).toBe(true);
    expect(new Set(bits).size).toBe(bits.length);
    expect(bits.reduce((sum, b) => sum + b, 0)).toBeLessThan(2 ** 24);
  });

  it("rounds the light over a figure from a normal of unit length at each corner: one at each place on its head, its arms, its legs and its body, and an edge only where a thing has one, at a hat's brim and a pack's corners", () => {
    const degrees = (a: ArrayLike<number>, b: ArrayLike<number>) => (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;
    const place = (piece: { position: Float32Array }, k: number) => [0, 1, 2].map((j) => Math.round(piece.position[3 * k + j] * 1e6)).join();
    const normalAt = (piece: { normal: Float32Array }, k: number) => piece.normal.subarray(3 * k, 3 * k + 3);
    for (const c of [crowd, phone]) {
      // Every corner carries a normal, a direction and nothing more: of unit length, in the figure and in the crowd's mesh.
      for (const normal of [c.figure.getAttribute("normal"), c.mesh.geometry.getAttribute("normal")]) {
        let most = 0;
        for (let k = 0; k < normal.count; k++) most = Math.max(most, Math.abs(Math.hypot(normal.getX(k), normal.getY(k), normal.getZ(k)) - 1));
        expect(most).toBeLessThan(1e-6);
      }
      // The head, each arm and its hand, each leg, and the torso with its shoulders are each round all over: at every place on one
      // of them, every face that meets there takes one normal, so the light rounds over it and shows no edge. The faces beside each
      // other on them turn from each other by less than a tube's crease (ROUND), and no corner's normal leans 90° from a face of its
      // own, which would light that face from behind.
      const body = pieces(c.figure, 0, 0), faces = body.index.length / 3;
      const own = Array.from({ length: faces }, (_, t) => unit3(cross3(sub(...[1, 0].map((d) => [0, 1, 2].map((j) => body.position[3 * body.index[3 * t + d] + j])) as [number[], number[]]),
        sub(...[2, 0].map((d) => [0, 1, 2].map((j) => body.position[3 * body.index[3 * t + d] + j])) as [number[], number[]]))));
      for (const rig of [RIG.HEAD, RIG.ARM_L, RIG.ARM_R, RIG.LEG, RIG.BODY]) {
        const normals = new Map<string, Set<string>>(), edges = new Map<string, number[]>();
        let leans = 0;
        for (let t = 0; t < faces; t++) {
          const corners = [0, 1, 2].map((d) => body.index[3 * t + d]);
          if (body.mark[4 * corners[0]] !== rig) continue;
          for (const [d, k] of corners.entries()) {
            const at = place(body, k);
            if (!normals.has(at)) normals.set(at, new Set());
            normals.get(at)!.add([...normalAt(body, k)].join());
            leans = Math.max(leans, degrees(normalAt(body, k), own[t]));
            const edge = [at, place(body, corners[(d + 1) % 3])].sort().join(" ");
            if (!edges.has(edge)) edges.set(edge, []);
            edges.get(edge)!.push(t);
          }
        }
        expect([c === crowd, rig, Math.max(...[...normals.values()].map((n) => n.size))]).toEqual([c === crowd, rig, 1]);
        const turns = [...edges.values()].filter((list) => list.length === 2).map(([s, t]) => degrees(own[s], own[t]));
        expect(turns.length).toBeGreaterThan(20);
        expect(Math.max(...turns)).toBeLessThan((ROUND * 180) / Math.PI);
        expect(leans).toBeLessThan(90);
      }
      // A hat's brim has an edge at its rim, flat or a cowboy hat's curled one (made by the crease, CREASE, for its faces are of no
      // group): at each place round its rim the faces of the brim and of the rim meet with a normal each, nearly square to each other,
      // as a rim's faces are. And a pack has an edge at each of its corners: three normals at each, square to each other.
      for (const form of [0, 1]) {
        const brim = pieces(c.figure, PART.BRIM, form), normals = new Map<string, number[][]>();
        const reach = Math.max(...Array.from({ length: brim.position.length / 3 }, (_, k) => Math.hypot(brim.position[3 * k], brim.position[3 * k + 2]) * (brim.position[3 * k + 2] > 0 ? 1 : 0)));
        for (let k = 0; k < brim.position.length / 3; k++) {
          const z = brim.position[3 * k + 2], x = brim.position[3 * k];
          if (z > 0 && Math.abs(x) < 1e-6 && Math.hypot(x, z) > reach - 1e-4) {
            const at = place(brim, k);
            if (!normals.has(at)) normals.set(at, []);
            if (!normals.get(at)!.some((n) => n.join() === [...normalAt(brim, k)].join())) normals.get(at)!.push([...normalAt(brim, k)]);
          }
        }
        expect(normals.size).toBe(2);
        for (const list of normals.values()) {
          expect(list).toHaveLength(2);
          expect(degrees(list[0], list[1])).toBeGreaterThan(75);
        }
      }
      // And on every piece of the figure, worn or carried, no corner's normal leans FACING or more from a face of its own: where the
      // crease joins faces round a bend whose mean would face away from one of them, that face leaves the surface (smoothed).
      const position = c.figure.getAttribute("position"), normals = c.figure.getAttribute("normal");
      let furthest = 0;
      for (let t = 0; t < position.count; t += 3) {
        const corner = (k: number) => [position.getX(k), position.getY(k), position.getZ(k)], way = cross3(sub(corner(t + 1), corner(t)), sub(corner(t + 2), corner(t)));
        if (!(Math.hypot(...way) > 1e-12)) continue;
        for (let k = t; k < t + 3; k++) furthest = Math.max(furthest, degrees([normals.getX(k), normals.getY(k), normals.getZ(k)], unit3(way)));
      }
      expect(furthest).toBeLessThan(80);
      const pack = pieces(c.figure, PART.PACK, 0), corners = new Map<string, number[][]>();
      for (let k = 0; k < pack.position.length / 3; k++) {
        const at = place(pack, k);
        if (!corners.has(at)) corners.set(at, []);
        if (!corners.get(at)!.some((n) => n.join() === [...normalAt(pack, k)].join())) corners.get(at)!.push([...normalAt(pack, k)]);
      }
      expect(corners.size).toBe(8);
      for (const list of corners.values()) {
        expect(list).toHaveLength(3);
        for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) expect(Math.abs(degrees(list[a], list[b]) - 90)).toBeLessThan(1e-3);
      }
    }
  });

  it("is 3,534 triangles on a desktop and 2,263 on a phone, a cup and every form of every part among them, whose figure leaves out five parts and keeps the rest, and a crowd draws of them only what its figures wear", () => {
    const lean = figureGeometry(true);
    expect([geo.index, lean.index]).toEqual([null, null]);
    expect([n / 3, lean.getAttribute("position").count / 3]).toEqual([3534, 2263]);
    // And those are the figures the crowds are built of: a desktop's whole, a phone's plain.
    expect([crowd.figure.getAttribute("position").count / 3, phone.figure.getAttribute("position").count / 3]).toEqual([3534, 2263]);
    const leanBits = new Set(Array.from({ length: lean.getAttribute("aMark").count }, (_, i) => lean.getAttribute("aMark").getY(i) as number));
    const left = Object.entries(PART).filter(([, b]) => !leanBits.has(b as number)).map(([name]) => name);
    expect(left.sort()).toEqual([...PLAIN_LEAVES_OUT].sort());
    // The body: 580 triangles on a desktop and 364 on a phone, where it was 372 on both as a stack of tubes. A phone's and a
    // television's leave out the rings at the neck's foot and the ribs, the shorts' hem, the calf, the sleeve's hem, the instep and
    // the thumb, and its hands have 8 faces, not 20 (TORSO, LEG_RINGS, ARM_RINGS, PLAIN_SHOE).
    const bodyOf = (g: typeof geo) => Array.from({ length: g.getAttribute("position").count }, (_, i) => i).filter((i) => g.getAttribute("aMark").getY(i) === 0).length / 3;
    expect([bodyOf(geo), bodyOf(lean)]).toEqual([580, 364]);
    // A frame's cost goes with the triangles sent to be drawn, and the figure every figure was before its people differed was 440
    // of them. A crowd sends only what its figures wear: on the hills of 1986-07-04, 1970-08-30 and 1990-12-09 under 780 a figure
    // on a desktop and under 500 on a TV and a phone, where every figure sent the whole figure's 1,117 and 729 when it was an
    // instance of it. (As a stack of tubes, before its body was shaped, it was under 540 and 485; before its people's hair and hats
    // were shaped as they are, with loose hair, bunches, a beanie, a cowboy hat, a beret and a bag,
    // under 750 and 480: the most now is 778 on a desktop, 499 on a TV and 497 on a phone, the nineties', where it was 777, 499 and 496
    // before a jester's points drooped, loose hair fell in locks and bunches were tied.) So a tier's whole crowd,
    // at the figures its budget seats (quality.js), is under 273,000 triangles on a desktop, 125,000 on a TV and 75,000 on a phone,
    // whose crowd was 66,000 before its people differed.
    vi.stubGlobal("window", { devicePixelRatio: 1 });
    const seated = Object.fromEntries(["desktop", "tv", "phone"].map((tier) => [tier, (budgetFor(tier) as { crowd: number }).crowd]));
    vi.unstubAllGlobals();
    expect(seated).toEqual({ desktop: 350, tv: 250, phone: 150 });
    for (const { date, desktop, phone: small } of SHOWS) {
      const each = (c: typeof crowd) => c.mesh.geometry.index.count / 3 / c.count, tv = crowdOf(date, true, seated.tv);
      expect([date, each(desktop) < 780, each(tv) < 500, each(small) < 500]).toEqual([date, true, true, true]);
      expect([date, each(desktop) > 745, each(tv) > 480, each(small) > 480]).toEqual([date, true, true, true]);
      expect([tv.count <= seated.tv, small.count <= seated.phone, desktop.count <= seated.desktop]).toEqual([true, true, true]);
    }
  }, 10000);

  it("has leg rings at the foot, the calf, the knee halfway up, where shorts end and inside the hips, the knee alone where the vertex shader bends it, and a skirt's rings there and at the waist", () => {
    const rings = (r: number) => [...new Set(vertices.filter((_, i) => rig[i] === r && form[i] === 0).map(([, y]) => Math.round(y * 1e6) / 1e6))].sort((a, b) => a - b);
    // The leg's top is closed, 4 cm over its pivot at LEG, inside the hips; a phone's and a television's leave out the calf and the
    // shorts' hem.
    expect(rings(1)).toEqual([0, 0.2, LEG / 2, 0.62, 0.9]);
    const lean = verticesOf(figureGeometry(true));
    expect([...new Set(lean.filter((v) => v.mark.x === 1 && formOfMark(v.mark.z) === 0).map((v) => Math.round(v.y * 1e6) / 1e6))].sort((a, b) => a - b)).toEqual([0, LEG / 2, 0.9]);
    expect(vertices.filter((_, i) => rig[i] === 1 && form[i] === 0).filter(([x, y, z]) => y === Math.fround(0.9) && Math.abs(Math.abs(x) - HIP_X) < 1e-6 && z === 0).length).toBe(2 * 6);
    // The shader takes a corner within a hundredth of the leg's length of halfway up it for the knee's, and mitres it.
    expect(rings(1).filter((y) => Math.abs(y / LEG - 0.5) < 0.01)).toEqual([LEG / 2]);
    // The feet stand on the ground under the shins' feet, where the shader lifts them from to set them down at a seated figure's foot.
    const feet = vertices.filter((_, i) => rig[i] === 2);
    expect(Math.min(...feet.map(([, y]) => y))).toBeCloseTo(0, 6);
    expect(Math.max(...feet.map(([, y]) => y))).toBeLessThan(0.1);
    // A skirt bends with the legs at its knee ring, and its waist ring rides the hips.
    const skirt = rings(5);
    expect(skirt).toHaveLength(4);
    expect(skirt[1]).toBeCloseTo(LEG / 2, 6);
    expect(skirt[2]).toBeCloseTo(LEG, 6);
    expect(skirt[0]).toBeLessThan(0.2);
    expect(skirt[3]).toBeGreaterThan(LEG);
  });

  it("builds a skirt, a poncho, hair and tails facing out, so the side toward the eye is the side that is drawn", () => {
    // These are built here ring by ring, and the material draws front faces alone: one wound the other way would show its far inside.
    const axes: Record<string, number[]> = { SKIRT: [0, 0], PONCHO: [0, 0], HAIR: [0, -0.085], TAIL: [0.09, -0.18], TAIL2: [-0.09, -0.18] };
    for (const [name, [cx, cz]] of Object.entries(axes)) {
      let sides = 0, inward = 0;
      for (let t = 0; t < n; t += 3) if (bit[t] === (PART as Record<string, number>)[name] && form[t] === 0) {
        const [a, b, c] = [vertices[t], vertices[t + 1], vertices[t + 2]];
        const normal = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
        const out = [(a[0] + b[0] + c[0]) / 3 - cx, (a[2] + b[2] + c[2]) / 3 - cz];
        // A lid faces up or down, and tells nothing here.
        if (Math.abs(normal[1]) > 3 * Math.hypot(normal[0], normal[2]) || Math.hypot(out[0], out[1]) < 1e-3) continue;
        sides += 1;
        if (normal[0] * out[0] + normal[2] * out[1] <= 0) inward += 1;
      }
      expect([name, sides > 10, inward]).toEqual([name, true, 0]);
    }
  });

  it("can sit: its seated foot stands nearer its hip than its leg is long, so the knee bends, and both are near the ground", () => {
    expect(Math.hypot(FOOT[0], FOOT[1] - SEAT)).toBeLessThan(LEG * 0.86);
    expect(SEAT).toBeLessThan(0.1);
    expect(FOOT[1]).toBeLessThan(0.07);
    expect(FOLD).toBeGreaterThan(0);
    expect(FOLD).toBeLessThan(1);
  });
});

describe("the crowd's shader", () => {
  it("turns each corner's normal as it moves the faces round it, on every part a figure wears, standing and seated, and lights no face from behind once each is bound to its own way", () => {
    // Where the dance moves a figure's faces, it turns the normal at each corner with them, and tips it as it stretches them (the
    // cofactor); a skirt's it takes from its rings as it moves them. Measured against the faces themselves as the dance moves them,
    // which owe nothing to the shader's normals: at each corner, the mean of their own normals at its place, each weighed by its angle
    // there, as figureGeometry weighs them, and across a skirt's ring only where the dance has not folded its bands apart past EDGE.
    // Every tenth figure of each tier, and of every form of every part, wearers that take in each way the crowds pose it (below),
    // dancing, risen, held still and seated, at two beats; a figure the gathering seats sits in all of them. A coat's tail, the
    // skirt's second form, is measured apart from a skirt. The sample took a coat's tail on one wearer of each tier, one the
    // gathering seats, until a review sat coat wearers who stand: then 8.6 % of a seated coat's area leaned over 30 degrees, where
    // its bound was 0.5 %. Widened, it takes in so many more crowns and coats that a crown raised the wrong way, and a coat cut
    // lower at the hips, no longer broke their bounds, until they were held closer (below).
    const degrees = (a: number[], b: number[]) => (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;
    // unit3 and sub, written out for three numbers, as the test takes them tens of millions of times.
    const unitOf = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }, minus = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const poses: Omit<Pose, "beat">[] = [{ dance: 1.6 }, { dance: 1.6, rise: 1 }, { dance: 1.6, still: 1, rising: 0 }, { dance: 1.2, sit: 1 }];
    // The build's edge (CREASE) and the bound to a face's own way (FACING), in degrees, written here apart from crowd.js.
    const EDGE = 80, BOUND = 80;
    const RIGS: Record<number, string> = { [RIG.HEAD]: "head", [RIG.ARM_L]: "arms", [RIG.ARM_R]: "arms", [RIG.BODY]: "body", [RIG.FOOT]: "feet", [RIG.LEG]: "legs" };
    const NAMES = Object.fromEntries(Object.entries(PART).map(([name, bit]) => [bit, name === "TAIL2" ? "TAIL" : name])) as Record<number, string>, COAT = (FORMS.SKIRT as string[]).indexOf("coat");
    type Tally = { area: number; over30: number; over60: number; inverted: number; askew: number; leans: number[]; behind: number; furthest: number };
    const tallies = new Map<string, Tally>(), knees: Record<string, number[]> = { standing: [], seated: [] }, misplaced = new Set<string>();
    const tally = (key: string) => { if (!tallies.has(key)) tallies.set(key, { area: 0, over30: 0, over60: 0, inverted: 0, askew: 0, leans: [], behind: 0, furthest: 0 }); return tallies.get(key)!; };
    for (const [c, list, tier] of [[crowd, figures, "desktop"], [phone, phones, "phone"]] as const) {
      const kit = new Map<string, ReturnType<typeof pieces> & { of: number[]; surfaces: number; corners: Parameters<typeof put>[1][]; normalOf: Float32Array[] }>();
      const pieceOf = (bit: number, form: number) => {
        const key = `${bit} ${form}`;
        if (!kit.has(key)) {
          const piece = pieces(c.figure, bit, form), surface = new Map<string, number>();
          const of = Array.from({ length: piece.position.length / 3 }, (_, k) => {
            const place = [...[0, 1, 2].map((j) => Math.round(piece.position[3 * k + j] * 1e6)), ...piece.normal.subarray(3 * k, 3 * k + 3)].join();
            if (!surface.has(place)) surface.set(place, surface.size);
            return surface.get(place) as number;
          });
          // And each corner as put takes it, with its normal, made once for every figure and pose.
          const m = piece.mark, corners = of.map((_, k) => ({ x: piece.position[3 * k], y: piece.position[3 * k + 1], z: piece.position[3 * k + 2], mark: { x: m[4 * k], y: m[4 * k + 1], z: m[4 * k + 2], w: m[4 * k + 3] } }));
          kit.set(key, { ...piece, of, surfaces: surface.size, corners, normalOf: of.map((_, k) => piece.normal.subarray(3 * k, 3 * k + 3)) });
        }
        return kit.get(key)!;
      };
      const wornBy = (f: Figure) => [[0, 0], ...Object.entries(FORMS).flatMap(([name, forms]) => forms.map((_, form) => [PART[name as keyof typeof PART], form])),
        ...Object.entries(PART).filter(([name]) => !(name in FORMS)).map(([, bit]) => [bit, 0])].filter(([bit, form]) => bit === 0 || carries(f, bit, form));
      // Every tenth figure of the tier's crowd, and, of every form of every part worn in it and in the three shows' crowds of the tier
      // (SHOWS), the wearers that take in each way the crowds pose it: one the gathering seats and one it does not, who sits only as
      // the crowd does; one of each way of sitting (SITS); and those on the ground that falls furthest and rises furthest ahead of
      // their seats (aFig.w) and across them (aPlace.w). Each form's wearers are counted across the crowds, and taken from the
      // tier's own crowd first. The shows' crowds are drawn with the tier's own figure.
      const looked = list.filter((_, i) => i % 10 === 0), pool = [...list], wearers = new Map<string, Figure[]>();
      for (const show of SHOWS) {
        const other = show[tier].figure.getAttribute("position").array as Float32Array, own = c.figure.getAttribute("position").array as Float32Array;
        expect(other.length === own.length && other.every((v, k) => v === own[k])).toBe(true);
        pool.push(...figuresOf(show[tier]));
      }
      for (const f of pool) for (const w of wornBy(f)) (wearers.get(w.join()) ?? wearers.set(w.join(), []).get(w.join())!).push(f);
      const kinds = (f: Figure) => [`seated ${f.fig.x > 0.5}`, `sits ${SITS[Math.floor(f.wear.y / 262144)]}`], take = (f?: Figure) => { if (f && !looked.includes(f)) looked.push(f); };
      for (const of of wearers.values()) {
        for (const kind of new Set(of.flatMap(kinds))) if (!of.some((f) => looked.includes(f) && kinds(f).includes(kind))) take(of.find((f) => kinds(f).includes(kind)));
        for (const by of [(f: Figure) => f.fig.w, (f: Figure) => f.place!.w]) {
          const sorted = [...of].sort((a, b) => by(a) - by(b));
          take(sorted[0]); take(sorted[sorted.length - 1]);
        }
      }
      for (const f of looked) for (const pose of poses) for (const beat of [0.3, 0.3 + CYCLE / 2]) for (const [bit, form] of wornBy(f)) {
        const piece = pieceOf(bit, form), n = piece.corners.length, at: number[][] = [], normals: number[][] = [], posed = { ...pose, beat };
        if (n === 0) continue;
        for (let k = 0; k < n; k++) {
          const q = put(f, piece.corners[k], posed, piece.normalOf[k]);
          at.push([q.x, q.y, q.z]); normals.push(unitOf([turned.x, turned.y, turned.z]));
          // And the dance that turns no normal, which put runs when handed none (runPlace), places the corner just there.
          const p = put(f, piece.corners[k], posed);
          if (p.x !== at[k][0] || p.y !== at[k][1] || p.z !== at[k][2]) misplaced.add(`${tier} ${f.i} ${bit} ${form}`);
        }
        // A skirt's faces and a coat's are each of a band of it (bandOf, aMark.w), and at a ring between two bands a corner is of its
        // own band's faces, and of the other's where the dance has not folded those from its own by EDGE or more: there the build would
        // keep an edge (CREASE).
        const bandOf = (k: number) => (piece.mark[4 * k] === RIG.SKIRT ? piece.mark[4 * k + 3] : 0);
        const faced = Array.from({ length: piece.surfaces }, () => new Map<number, number[]>()), ways: (number[] | null)[] = [], areas: number[] = [];
        for (let t = 0; t < piece.index.length; t += 3) {
          const k = [0, 1, 2].map((d) => piece.index[t + d]), normal = cross3(minus(at[k[1]], at[k[0]]), minus(at[k[2]], at[k[0]])), area = Math.hypot(normal[0], normal[1], normal[2]);
          ways.push(area > 1e-9 ? normal.map((v) => v / area) : null); areas.push(area / 2);
          if (!(area > 1e-9)) continue;
          for (let d = 0; d < 3; d++) {
            const u = unitOf(minus(at[k[(d + 1) % 3]], at[k[d]])), v = unitOf(minus(at[k[(d + 2) % 3]], at[k[d]])), angle = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
            const sums = faced[piece.of[k[d]]], band = bandOf(k[d]);
            if (!sums.has(band)) sums.set(band, [0, 0, 0]);
            for (let j = 0; j < 3; j++) sums.get(band)![j] += (angle * normal[j]) / area;
          }
        }
        const placeOf = (q: number) => {
          const sums = faced[piece.of[q]], own = sums.get(bandOf(q));
          if (!own || !(Math.hypot(...own) > 1e-9)) return null;
          const mean = [...own];
          for (const [band, sum] of sums) if (band !== bandOf(q) && Math.hypot(...sum) > 1e-9 && degrees(unit3(own), unit3(sum)) < EDGE) for (let j = 0; j < 3; j++) mean[j] += sum[j];
          return unit3(mean);
        };
        const places = Array.from({ length: n }, (_, q) => placeOf(q));
        const seated = f.fig.x > 0.5 || (pose.sit ?? 0) > 0 ? "seated" : "standing";
        for (let t = 0; t < ways.length; t++) {
          const way = ways[t];
          if (!way) continue;
          const k = [0, 1, 2].map((d) => piece.index[3 * t + d]), part = bit === 0 ? RIGS[piece.mark[4 * k[0]]] : bit === PART.SKIRT && form === COAT ? "COAT" : NAMES[bit], s = tally(`${part} ${seated}`), area = areas[t];
          s.area += area;
          for (const q of k) {
            const place = places[q], lean = place ? degrees(normals[q], place) : 0;
            s.leans.push(lean);
            if (part === "legs" && Math.abs(piece.position[3 * q + 1] - LEG / 2) < 1e-4) knees[seated].push(lean);
            if (lean > 30) s.over30 += area / 3;
            if (lean > 60) s.over60 += area / 3;
          }
          const mean = unitOf([0, 1, 2].map((j) => normals[k[0]][j] + normals[k[1]][j] + normals[k[2]][j]));
          if (dot3(way, mean) < 0) s.inverted += area;
          // And askew: the share of it whose corners' mean leans more than 60 degrees from the face itself, which the moved faces' own
          // normals, joined only where the build would join them (EDGE), give none of on any part.
          if (degrees(mean, way) > 60) s.askew += area;
          // And as the fragment shader bounds each to the face's own way (FACE_BOUND), at its corners and so all across it.
          const kept = k.map((q) => bounded(normals[q], way));
          if (dot3(way, unitOf([0, 1, 2].map((j) => kept[0][j] + kept[1][j] + kept[2][j]))) < 0) s.behind += area;
          s.furthest = Math.max(s.furthest, ...kept.map((v) => degrees(v, way)));
        }
      }
    }
    // Each part, standing and seated: the share of its faces' area whose corners lean more than 30 and more than 60 degrees from their
    // faces, the share of it whose corners' mean faces away from the face itself (lit from behind, as the shader hands them on), and
    // the lean of half its corners, of all but one in twenty and of all but one in a hundred. On every part but a seated figure's legs,
    // a skirt and a coat's tail, under 0.5 % leans 30 degrees, none leans 60 and none faces away; half lean under 4 degrees (the feet's
    // under 5, as the ground's lean shears them, and the hoop's under 8, as a shear tips it, or seated on sloping ground 10), all but
    // one in twenty under 20 and all but one in a hundred under 25. The head's, the body's, the poncho's and the crown's are held
    // closer, as their stretches tip them: an afro puffed from its hairline, broad or narrow shoulders, a shawl raised from its hem
    // and a crown raised from its foot (aCut.z), each by its cofactor. Here the head's one in a hundred leaned 15.9 degrees, the
    // body's 9.9, the poncho's one in twenty 8.6 and the crown's one in a hundred 7.4, or 17.7 seated; tipped the wrong way, or not
    // at all, they leaned 25.4, 14.7, 11.5, and 22.5 or 23.7. A coat's tail, seated, is 3.6 % over 30 degrees and 0.20 % over 60,
    // and leans 5.8 degrees at half its corners, 25.5 at all but one in twenty and 38.6 at all but one in a hundred, most of it where
    // its wearer sits cross-legged, on level ground or not; standing, 2.0, 23.5 and 25.1, and half its corners leaned 3.3 with its
    // ring at the hips cut 3 cm lower, into the thighs. A seated knee folds the back of a leg into itself, and a lap and a short
    // hem fold a skirt so (crowd.js FACE_BOUND), where the faces either side of a corner face apart:
    // there it is 8.8 % over 30 degrees, 2.7 % over 60 and 1.84 % lit from behind on the legs (9.5 and 48.0 degrees), 6.9, 1.77 and
    // 0.35 % on a seated skirt (6.3 and 38.4), and 0.62, 0.13 and 0.10 % on a standing one, whose hem a slope lifts over the ring at
    // the knee (1.9 and 11.6). At 324bf8e, before the shader kept an edge where the seat folds a skirt (BEND), a seated skirt was
    // 13.5, 2.1 and 1.24 % here (8.2 and 40.2) and a seated coat's tail 4.7, 0.51 and 1.64 % (5.9 and 28.1). On the sample this
    // test took before, of every tenth figure and the first to wear each form: before the shader took a skirt's normals from its
    // rings and the knee's from both its bones, 46.5, 16.6 and 11.9 % on a seated skirt or coat and 12.8, 3.0 and 4.6 % on seated
    // legs; and with the way round a ring found 0.05 to either side of a corner, not ASIDE, 9.0, 2.91 and 0.35 % (5.9 and 40.9) on a
    // seated skirt, where ASIDE gave 5.9, 1.85 and 0.35 %.
    const bound = (key: string) => ({
      "legs seated": [10, 3, 2.5, 11, 52, 135], "SKIRT seated": [7.5, 2.5, 0.4, 7, 40, 85], "SKIRT standing": [1, 0.5, 0.25, 3, 14, 70],
      "COAT seated": [4.5, 0.5, 0, 7, 28, 42], "COAT standing": [0.5, 0, 0, 3, 25, 28], "HOOP seated": [0.5, 0, 0, 10, 22, 25], "HOOP standing": [0.5, 0, 0, 8, 20, 25],
      "CROWN seated": [0.5, 0, 0, 4, 20, 20], "CROWN standing": [0.5, 0, 0, 4, 20, 12],
    })[key] ?? (key.startsWith("head") ? [0.5, 0, 0, 4, 20, 20] : key.startsWith("body") ? [0.5, 0, 0, 4, 20, 11] : key.startsWith("PONCHO") ? [0.5, 0, 0, 4, 10, 25]
      : [0.5, 0, 0, key.startsWith("feet") ? 5 : 4, 20, 25]);
    // How much of each is askew, its corners' mean more than 60 degrees from the face, which the moved faces give none of. A corner
    // shared across a fold the seat makes lights the faces either side of it as neither faces: at 324bf8e, before the shader kept an
    // edge there, 12.1 % of a seated skirt's area here was askew, 0.28 % of a standing one's and 6.0 % of a seated coat's tail, and a
    // lap, which faces up, was lit as if it faced forward and down, so that the thighs showing through it read as pale lines; now
    // 1.40, 0.11 and 0.08 %. A seated knee folds the back of a leg into itself (12.4 %). The hoop's few sides (2.5 %, standing) and
    // the rider's limbs (0.08 %) are askew where a face is a sliver across its piece's round. And a seated figure on sloping ground
    // tips with it, and some of what it holds and wears is askew there, and on level ground none of it but the rider's 0.08: a hoop
    // 10.1 %, a wreath 1.6, a finger 0.78, the rider 0.70 and a crown 0.09.
    const askew = (key: string) => ({
      "SKIRT seated": 2, "SKIRT standing": 0.25, "COAT seated": 0.25, "legs seated": 13, "HOOP seated": 11, "HOOP standing": 3, "WREATH seated": 2, "FINGER seated": 1,
      "RIDER seated": 1, "RIDER standing": 0.1, "CROWN seated": 0.15,
    })[key] ?? 0.05;
    const shares = (leans: number[]) => { const sorted = Float64Array.from(leans).sort(); return (p: number) => sorted[Math.floor(p * (sorted.length - 1))]; };
    for (const [key, s] of tallies) {
      const share = shares(s.leans), [over30, over60, inverted, half, most, nearly] = bound(key);
      expect([key, 100 * s.over30 / s.area <= over30, 100 * s.over60 / s.area <= over60, 100 * s.inverted / s.area <= inverted, share(0.5) < half, share(0.95) < most, share(0.99) < nearly,
        100 * s.askew / s.area <= askew(key)]).toEqual([key, true, true, true, true, true, true, true]);
      // And bound to its own way as the fragment shader bounds it, no face of any part is lit from behind, nor by a normal that
      // leans FACING from it.
      expect([key, s.behind, s.furthest < BOUND + 0.01]).toEqual([key, 0, true]);
    }
    // The knee's ring, cut on the mitre between the thigh and the shin: its normal turns by the mean of the two bones' frames, and
    // tips as the mitre stretches the ring along the leg (boneL), so a standing figure's knee is as round as the rest of its leg. Here
    // half its corners leaned 2.5 degrees, all but one in twenty 10.1 and all but one in a hundred 13.3; turned by the thigh's frame
    // alone they leaned 5.7, 29.3 and 44.3, and not tipped by the stretch 2.5, 11.1 and 17.7. Seated, the knee folds the leg into
    // itself behind it, and half its corners lean 16.5 degrees; by the thigh's frame alone, 39.1.
    const standingKnee = shares(knees.standing), seatedKnee = shares(knees.seated);
    expect(knees.standing.length).toBeGreaterThan(1000);
    expect(knees.seated.length).toBeGreaterThan(1000);
    expect([standingKnee(0.5) < 4, standingKnee(0.95) < 12, standingKnee(0.99) < 15, seatedKnee(0.5) < 20]).toEqual([true, true, true, true]);
    expect([...misplaced]).toEqual([]);
    // Every part a figure wears is among them, standing and seated: the crown and the beanie's cuff, the brim, the hair, the tails,
    // the skirt and the coat, the poncho and the hood, the pack and the bag, the rider and what is held up.
    for (const part of ["head", "arms", "body", "feet", "legs", "CROWN", "BRIM", "HAIR", "TAIL", "SKIRT", "COAT", "PONCHO", "HOOD", "PACK", "RIDER", "FLAG", "POLE", "BALLOON", "FINGER", "WREATH"])
      for (const seated of ["standing", "seated"]) expect(tallies.has(`${part} ${seated}`)).toBe(true);
  }, 120000);

  it("bounds each face's normal to within FACING of the face's own way, and leaves alone one that lies within it", () => {
    // The fragment shader's line that weighs how far it pulls the normal to the face's own way, run for every way the two can agree,
    // from opposite to the same: what it leaves leans less than FACING from the face, and where they agree within it, nothing moves.
    const least = Math.cos((80 * Math.PI) / 180), own = [0, 0, 1];
    let worst = 0;
    for (let k = 0; k <= 2000; k++) {
      const agree = -1 + k / 1000, n = [Math.sqrt(Math.max(1 - agree * agree, 0)), 0, agree], kept = bounded(n, own);
      worst = Math.max(worst, (Math.acos(Math.min(1, kept[2])) * 180) / Math.PI);
      if (agree >= least + 1e-4) expect(runPull(agree)).toBe(0);
      else expect(kept[2]).toBeGreaterThan(least - 2e-4);
    }
    expect(worst).toBeLessThan(80.01);
    expect(runPull(-1)).toBeGreaterThan(1);
  });

  it("lights a skirt's corner from both bands either side of its ring where they fold gently, from its own alone where they fold sharply, and as the dance turned it where its band has no breadth", () => {
    // The vertex shader's lines that weigh a skirt corner's two bands, each the band of cloth from its ring to the next, square to
    // the way round the ring (DANCE), run here on bands of the test's own: up, the band above the ring, and down, the one under it.
    // A corner of the band under the ring (aMark.w, its band) and one of the band above it each take both bands' light where they
    // fold no further than BEND's first, their own band's alone where they fold past its second, and between, ever less of the
    // other's; and where its own band has no breadth to be square to, nor the other any share, the corner keeps the normal the
    // dance turned it to, which it would otherwise lose for none.
    const lines = dance.split("\n"), from = lines.findIndex((line) => line.includes("float upX = bandUpX / bandUpL"));
    const to = lines.findIndex((line) => line.includes("if (bandX * bandX + bandY * bandY + bandZ * bandZ > 1e-6)"));
    expect([from > 0, to > from]).toEqual([true, true]);
    const run = new Function(...Object.keys(GLSL), `return function (bandUpX, bandUpY, bandUpZ, bandUpL, bandDownX, bandDownY, bandDownZ, bandDownL, ring, aMark, nX, nY, nZ) {\n${
      lines.slice(from, to + 1).join("\n").replace(/\b(float|bool)\s+/g, "let ")}\nreturn [nX, nY, nZ];\n};`)(...Object.values(GLSL)) as (...v: unknown[]) => number[];
    const lit = (up: number[], down: number[], ring: number, band: number, normal = [0, 0, 1], upL = 1, downL = 1) =>
      run(up[0] * upL, up[1] * upL, up[2] * upL, upL, down[0] * downL, down[1] * downL, down[2] * downL, downL, ring, { w: band }, ...normal);
    // Bands that lean every way, so that each of the three goes into the fold: up, and down turned from it by `deg` about a line
    // square to it.
    const up = unit3([0.3, 0.5, 0.81]), aside = unit3(cross3(up, [1, 0, 0]));
    const turn = (deg: number) => up.map((v, j) => Math.cos((deg * Math.PI) / 180) * v + Math.sin((deg * Math.PI) / 180) * aside[j]);
    const degrees = (a: number[], b: number[]) => (Math.acos(Math.min(1, dot3(unit3(a), unit3(b)))) * 180) / Math.PI;
    const [gentle, sharp] = BEND.map((a: number) => (a * 180) / Math.PI);
    expect([gentle, sharp].map((a) => Math.round(a * 1e9) / 1e9)).toEqual([60, 100]);
    for (const fold of [0, 30, 59, 70, 80, 90, 101, 140, 180]) {
      const down = turn(fold), mean = unit3(up.map((v, j) => v + down[j]));
      // Ring 1, between the band above it (0) and the band under it (1): a corner of band 0 lies under its band, one of band 1 over.
      const ofAbove = lit(up, down, 1, 0), ofUnder = lit(up, down, 1, 1);
      expect(ofAbove.every(Number.isFinite) && ofUnder.every(Number.isFinite) && Math.hypot(...ofAbove) > 0.9 && Math.hypot(...ofUnder) > 0.9).toBe(true);
      if (fold <= gentle) expect([fold, degrees(ofAbove, mean) < 1e-4, degrees(ofUnder, mean) < 1e-4]).toEqual([fold, true, true]);
      else if (fold >= sharp) expect([fold, degrees(ofAbove, up) < 1e-4, degrees(ofUnder, down) < 1e-4]).toEqual([fold, true, true]);
      else expect([fold, degrees(ofAbove, up) > 1, degrees(ofAbove, up) < degrees(mean, up) - 1, degrees(ofUnder, down) > 1, degrees(ofUnder, down) < degrees(mean, down) - 1]).toEqual([fold, true, true, true, true]);
    }
    // The waist's ring has no band above it, nor the hem's under it (their lengths, 1e9, leave none): their corners take their own.
    expect(degrees(lit([0, 0, 0], turn(40), 0, 0, [0, 0, 1], 1e9), turn(40))).toBeLessThan(1e-4);
    expect(degrees(lit(turn(-40), [0, 0, 0], 3, 2, [0, 0, 1], 1, 1e9), turn(-40))).toBeLessThan(1e-4);
    // A corner whose bands have no breadth (a ring that met the next: each length clamped, 1e-9, over nothing), at the hem or
    // between two rings, keeps the normal the dance turned it to.
    expect(lit([0, 0, 0], [0, 0, 0], 3, 2, [0.6, 0.8, 0], 1e-9, 1e9)).toEqual([0.6, 0.8, 0]);
    expect(lit([0, 0, 0], [0, 0, 0], 1, 0, [0.6, 0.8, 0], 1e-9, 1e-9)).toEqual([0.6, 0.8, 0]);
    // And the build holds each place of a skirt's ring, and of a coat's, once for each band it edges (bandOf): the hips' and the
    // knee's rings once for the band over them and once for the band under them, the waist's and the hem's once, so that at a sharp
    // fold each band's corners are its own to light.
    for (const c of [crowd, phone]) for (const form of [0, (FORMS.SKIRT as string[]).indexOf("coat")]) {
      const piece = pieces(c.figure, PART.SKIRT, form), places = new Map<string, Set<number>>(), wrong: string[] = [];
      for (let k = 0; k < piece.position.length / 3; k++) {
        const y = piece.position[3 * k + 1], place = [piece.position[3 * k].toFixed(5), y, piece.position[3 * k + 2].toFixed(5)].join();
        (places.get(place) ?? places.set(place, new Set()).get(place)!).add(piece.mark[4 * k + 3]);
      }
      for (const [place, bands] of places) {
        const y = Number(place.split(",")[1]), ring = y > 0.95 ? 0 : y > 0.6 ? 1 : y > 0.2 ? 2 : 3;
        if ([...bands].sort().join() !== [Math.max(ring - 1, 0), Math.min(ring, 2)].filter((b, j, all) => all.indexOf(b) === j).join()) wrong.push(`${place}: ${[...bands]}`);
      }
      expect([form, places.size > 20, wrong]).toEqual([form, true, []]);
    }
    // And the strip lights each from the rings the build made. It reads the heights of the two rings at the top of a skirt and of a
    // coat's tail, the waist or the ribs and the hips (skirtRingAt's Ly), and sets those under the hips at the figure's own knee and
    // hem. The two it reads are the build's two highest rings of that piece: read lower than built, a coat's top ring (by 5 cm)
    // turned its light up to 10.5 degrees and its hips' (by 3 cm) 6.2, with no corner moved.
    const ly = dance.match(/aboveLy = (\(coat \? [^;]*\));/);
    expect(ly).not.toBeNull();
    const heightOf = new Function("coat", "upRing", `return ${ly![1]};`) as (coat: boolean, ring: number) => number;
    for (const c of [crowd, phone]) for (const [form, coat] of [[0, false], [(FORMS.SKIRT as string[]).indexOf("coat"), true]] as const) {
      const piece = pieces(c.figure, PART.SKIRT, form), heights = [...new Set(Array.from({ length: piece.position.length / 3 }, (_, k) => Number(piece.position[3 * k + 1].toFixed(4))))];
      heights.sort((a, b) => b - a);
      expect([form, heights.length, heightOf(coat, 0), heightOf(coat, 1)]).toEqual([form, 4, heights[0], heights[1]]);
    }
  });

  it("is written in plain numbers, one to a name, so that it runs here as it stands: no vector, matrix, whole number or loop", () => {
    for (const text of [dance, tones]) expect(text.replace(/\/\*[\s\S]*?\*\//g, "").match(/\b(?:vec[234]|mat[234]|u?int|[iub]vec[234]|for|while|do|struct|void|const|return)\b/g)).toBeNull();
    // And it reads a part of what is passed in by one letter at a time, never two or more, which JavaScript has no word for.
    expect(`${dance}${tones}`.match(/\.[xyzwrgba]{2,}\b/g)).toBeNull();
    expect(dance.length).toBeGreaterThan(4000);
    expect(tones.length).toBeGreaterThan(500);
  });

  it("moves a plain figure that bobs, standing, as every figure moved before, but for its arms, which swing slower and bend at the elbow, its flat feet and its level hems: its bob, the rise and its sway, to a hundredth of a millimetre", () => {
    // The body's vertices, standing on rising and falling ground, through two beats, still and rising and at each end of the crowd;
    // where the shader's legs or sway went wrong, this figure would no longer dance as main's did. Five things differ, the first two
    // for the flash count: it bobs and sways once in four counts, held between, as the band moves (before); its arms swing with its
    // sway and not on every beat, and bend at the elbow as it dances, so they are left out here (the rules below hold them); its feet,
    // which tipped with the sway before, stay flat on the ground, so they are held to main's without the sway; its legs lean with the
    // ground's fall, so its feet lie on it; and a trouser's hem, the ring at the foot, stays level as the shin slants, and is left out
    // here. Seated, or as far as it sits, it sits as its stance sits it, on the ground the stance and ground tests below hold, and is
    // left out here.
    const bodyOnly = rich.filter((v) => v.mark.y === 0);
    let worst = 0, looked = 0, feet = 0;
    for (const fig of [{ x: 0, y: 0.37, z: 0, w: 0.11 }, { x: 0, y: 0.81, z: 1, w: -0.07 }, { x: 1, y: 0.15, z: 0.4, w: 0.25 }])
      for (const pose of [{ dance: 1.6 }, { dance: 0.4 }, { dance: 1.3, rise: 1 }, { dance: 1.3, rise: 0.45 }, { dance: 1, sit: 1 }, { dance: 1, sit: 0.5 }, { dance: 1.6, still: 0.6 }, { dance: 1.6, rise: 1, rising: 0.3 }])
        for (let beat = 0; beat < 2; beat += 0.19) for (const v of bodyOnly) {
          if (v.mark.x === 3 || v.mark.x === 4 || (v.mark.x === 1 && v.y < 0.01 * LEG)) continue;
          if (Math.max(fig.x, pose.sit ?? 0) * (1 - (pose.rise ?? 0) * (pose.rising ?? 1)) > 0) continue;
          // The elbow's ring and the forearm are new, and hang straight on this figure; the torso's middle ring is new too.
          const was = before(v, fig, { ...pose, beat }, v.mark.x !== 2), is = put(standard(fig), v, { ...pose, beat });
          worst = Math.max(worst, Math.hypot(is.x - was.x, is.y - was.y, is.z - was.z));
          looked += 1;
          if (v.mark.x === 2) feet += 1;
        }
    expect(looked).toBeGreaterThan(10000);
    expect(feet).toBeGreaterThan(500);
    expect(worst).toBeLessThan(1e-5);
  });

  it("leaves every face of every part its size as it stands, and gives each part its tone", () => {
    // Standing as built, no triangle of any part has lost its area: the three corners of each stand apart. (The shader no longer
    // folds a part away: the mesh holds no part its figure does not wear.)
    let flat = 0, looked = 0;
    for (const [list, c] of [[figures, crowd], [phones, phone]] as const) {
      const position = c.figure.getAttribute("position"), mark = c.figure.getAttribute("aMark");
      const f = list[0], pose = { beat: 0, dance: 0 };
      for (let t = 0; t < position.count; t += 3) {
        const [a, b, c2] = [0, 1, 2].map((k) => ({ ...put({ ...f, wear: { ...f.wear, x: 2 ** 23 - 1 } }, { x: position.getX(t + k), y: position.getY(t + k), z: position.getZ(t + k), mark: vec(mark, t + k) }, pose) }));
        const area = 0.5 * Math.hypot((b.y - a.y) * (c2.z - a.z) - (b.z - a.z) * (c2.y - a.y), (b.z - a.z) * (c2.x - a.x) - (b.x - a.x) * (c2.z - a.z), (b.x - a.x) * (c2.y - a.y) - (b.y - a.y) * (c2.x - a.x));
        looked += 1;
        if (!(area > 1e-7)) flat += 1;
      }
    }
    expect(looked).toBeGreaterThan(1700);
    expect(flat).toBe(0);
    // A pack's face takes its figure's tone for things, and not its top's colour.
    const pack = { x: 0, y: PART.PACK as number, z: 4, w: 0 }, out: Rgb = { r: 0, g: 0, b: 0 };
    let toned = 0, carriers = 0;
    for (const f of figures.filter((g) => wears(g, { x: 0, y: 0, z: 0, mark: pack }))) {
      out.r = f.top.r; out.g = f.top.g; out.b = f.top.b;
      runTones(null, out, pack, f.fig, null, 1, f.body, f.wear, f.cut, f.tone, 0, 0, 0, 0);
      carriers += 1;
      if (out.r !== f.top.r || out.g !== f.top.g || out.b !== f.top.b) toned += 1;
    }
    expect(carriers).toBeGreaterThan(50);
    expect(toned).toBe(carriers);
  });
});

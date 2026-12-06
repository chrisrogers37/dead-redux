# Red Rocks terrain implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development for independent terrain and scenery work. Run the venue-pass gates on the final integrated head.

**Goal**

Put the 20 Red Rocks performances between their sandstone flanks, with a true climb from the stage to the overlook.

**Architecture**

Retain the shared stage anchor, crowd, sky, player and controls. Describe the concert floor, stepped treads and aisle ramps in a venue-specific coordinate frame. Architecture, terrain, bears and cameras consume the same layout. Use the Winterland and Garden environment contract for integration.

**Spec**

`docs/superpowers/specs/2026-12-05-red-rocks-amphitheatre-design.md`

## Layout contract

Stage origin is `(0,0)` in the local frame. Positive depth points toward the audience and uphill along `FACING`, as on the other venues. `redRocksPoint(side, depth, out)` returns `{x,z}` and `redRocksCoordinates(x,z,out)` returns `{side,depth}`. Optional scratch outputs are returned to avoid per-frame allocations. `RED_ROCKS` has `{floorY:2.5, walkHalfWidth:39, walkFront:-6, walkBack:94, rowStart:17, rowDepth:1.9, rowCount:36, rowRise:0.85, treadHalfWidth:28, aisleInside:32}`. The stage apron has level ground across the low end. Rows climb about 31 world metres. Both side aisles are continuous ramps through the rise and connect to the upper and lower horizontal landings. Provide an explicit common surface function at all walked positions. Use a gentle incline at the riser strip and a flat tread elsewhere, with the same sample positions in the terrain mesh.

`public/world/red-rocks-layout.js` exports the two transforms, `RED_ROCKS`, `redRocksHeight(x,z)`, `redRocksWalks(x,z,margin=0)`, `confineRedRocks(p)`, `RED_ROCKS_ENTRY`, `RED_ROCKS_LOOP`, `RED_ROCKS_PINS` (set2, drums, space order). The closed spline starts in the upper terrace and crosses the low end at least 20 m in front of the stage. Its side legs are at about ±35 over the rise. Clearance from the outer edge and the center step transitions should be at least 2 m for the bears. Prefer a convex rectangular walk footprint with a generous stage apron to keep the camera constraints simple.

`public/world/red-rocks-terrain.js` exports `buildRedRocksTerrain(scene,{phone,tier})` returning `shade(look)`. Build the step treads, edge risers, aisle ramps and landings with `redRocksHeight` and layout constants. Taller Creation Rock at negative side and lower Ship Rock at positive side border the scene from the floor to the upper terraces. Their closest faces stay at |side| ≥41 across walkable depth. Place a small Stage Rock behind the deck, with safe clearance to contain later camera poses. Give the stage apron and top lookout a clear sightline. Use original low-poly sandstone, layered foothills, and small landscape fixtures. Target ≤7 scenery draws and keep under about 9,000 desktop and 6500 phone triangles. Add floor ray tests and shots from both dates after integration.

## Steps

- [ ] Establish layout invariants and tests before building. Capture both dated baselines during this step.
- [ ] Render the amphitheatre, aisle ramps, stone setting and colored formations. Verify sightlines and draw counts in a local playable scene.
- [ ] Integrate the venue and its map through the shared runtime, retaining the sky and band while replacing the island ground. Add the no-WebGL still and verify playback with the live source.
- [ ] Run the venue-pass workflow on the combined candidate, including native Sonnet `/simplify` and the independent reviews. Merge with the reviewed SHA only after all checks. Verify two shows and the fallback island in production.

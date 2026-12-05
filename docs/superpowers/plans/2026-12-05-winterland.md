# Winterland Arena implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development to implement the independent venue layout and freely explorable room. Apply the tracked venue-pass checks before merge.

**Goal**

Stage Winterland's 50 verified shows in its own small, walkable San Francisco concert hall.

**Architecture**

Keep the shared stage anchor, audio, controls, crowd engine, and mode changes. Give Winterland its own coordinate frame, walk surface, meshes, camera clearances, and song stops. Add the venue to the shared runtime after the Garden's changes land.

**Spec**

`docs/superpowers/specs/2026-12-05-winterland-interior-design.md`

## Layout contract

The stage's world position is local `(side=0, depth=0)`. Positive depth points into the audience along `FACING`. `winterlandPoint(side,depth)` returns `{x,z}` and `winterlandCoordinates(x,z)` returns `{side,depth}`. The hall has outer walls at side ±32, front depth -12 and rear depth 76. The audience is on ground y=2.5. The roof is at y=24 with low internal truss bottoms at y=21.5. Floor bounds include side ±29 from depth -6 to 43, narrowing to ±17 from depth 43 to 53 at the foot of rear seating. From depth 43 to 61, side aisles cover 20 to 29 and -29 to -20. Their surfaces climb linearly to y=11.3. The rear gallery connects at depth 61 and extends to depth 73 across side ±29. Keep the rise open on both sides and fit the spectator's camera below the roof and the balcony soffit. The lower tiers can form the risers immediately in front of the balcony.

`public/world/winterland-layout.js` exports `WINTERLAND` with `wallHalfWidth`, `wallFront`, `wallBack`, `floorY`, `galleryY`, `roofY`, `aisleStart`, `galleryStart`, `walkHalfWidth`, `walkFront`, `walkBack`, `floorBack`, `floorHalfWidth`, and `aisleInside`; the two transforms; `winterlandHeight(x,z)`; `winterlandWalks(x,z,margin=0)`; `confineWinterland(p)` mutating the input; `WINTERLAND_ENTRY`; `WINTERLAND_LOOP` world x,z pairs; `WINTERLAND_PINS` for Set 2, Drums, and Space. Start center floor facing the stage. The closed route climbs one aisle, crosses the gallery, descends the other, and returns through the floor. Keep the path length proportioning by concert track and at least 2 m clearance at sampled turns.

`public/world/winterland-interior.js` exports `buildWinterlandInterior(scene,{phone,tier})` returning `shade(look)` for the shared show clock. Model floor, balcony and roof in meters directly from the layout. Use the official archive for room scale, lighting, and period texture cues. Keep ramps, gallery, and the stage sightline open. Fit model scale to the site's original band, bear, and crowd. Batch materials to six to eight scenery draws per tier and keep on-camera geometry under about 10,000 desktop and 7,000 phone triangles.

The Winterland entry, marker positions, and boundary will feed the existing environment contract. The runtime activation matches only verified Winterland venue and location pairs through the closing show. Leave the 1979 anomaly and all other shows on their existing paths. The title and show date continue to come from the schedule.

## Checking the playable build

- [ ] Capture both dated schedule baselines and save repeatable desktop and phone views. Preserve default behavior and one map per show.
- [ ] Test coordinate round trips, both ramp joins, stage clearance, camera path, and movement from the entry through the gallery. Use ray probes against drawn geometry to check floor contact and the balcony sightline.
- [ ] Wire the Winterland map into main after the Garden. Record real walkthroughs and the ride with playback on October 22, 1967 and June 9, 1977. Verify its no-WebGL still, credit access, setlist and seek. Run the draw budgets on the three tiers and the usual hosted screenshot shards.
- [ ] Complete native Claude Code `/simplify` on Sonnet before independent code and blind visual review. Renew reviewed evidence and checks for every subsequent head; merge through GitHub with the head SHA pinned. Verify both dates in production and the island for an unmatched show.

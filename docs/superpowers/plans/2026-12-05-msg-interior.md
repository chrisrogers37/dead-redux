# Madison Square Garden interior implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal**

Ship a walkable, rideable indoor Garden selected for every matching Garden concert.

**Architecture**

Keep the current runtime and select a venue layout before creating the world. The layout owns spatial inputs and interior geometry, while the runtime owns the music clock, animation, and controls. Keep existing outside scenes on their current inputs.

**Tech Stack**

Next.js 16.4.5, pinned three.js 0.185.0 world modules, Vitest and the Playwright screenshot package.

**Spec**

`docs/superpowers/specs/2026-12-05-msg-interior-design.md`

## Global constraints

- Base `da8bfde`. Isolated branch `codex/msg-interior`. Keep current outside scenes and fallback selection for unknown scene IDs. Preserve the recording, setlist, dates, archive and the player contracts. Keep the three.js pin and Content-Security-Policy.
- Merge through GitHub at the reviewed SHA after the reviews and required checks. Admin merge is authorized when the approving review alone is outstanding.

## Review focus

- Same-name venue in another city, future matching catalog rows and existing stage eras.
- Route closure and ramp joins at walk speed, including a camera boom crossing a railing or seating section. Screen review must include both follow and drift paths.
- Playback errors and no-WebGL still, including a seek that switches set.
- Phone landscape and portrait, reduced-motion arrival and stepping down quality during a ride.
- Existing outdoor controls should render and move as on the baseline.

## Implementation

1. **Establish the room layout** in `public/world/garden-layout.js`, covered by `src/lib/__tests__/garden-layout.test.ts`. Export `GARDEN`, `gardenPoint(side, depth)`, `gardenCoordinates(x, z)`, `gardenHeight(x, z)`, `gardenWalks(x, z, margin)`, `confineGarden(p)`, `GARDEN_LOOP`, `GARDEN_PINS` and `GARDEN_ENTRY`. Use two continuous ramps from the floor to a rear concourse. Test the two directions of the transform, ramp joins, legal and illegal bounds, and the closed route at intermediate points. Center the floor 39 m short of the existing stage anchor, with local depth positive toward the stage. Floor radius 50, concourse inside 64, outside walk radius 72, outer wall interior 76, ceiling above the floor at absolute y=35, floor and concourse at y=2.5 and y=10.5, ramps centered at ±1.9 radians from the stage axis with half-width 0.36 radians. Keep the rear concourse between the ramp openings. Shared navigation can use the world coordinates that the layout exports.
2. **Build the room** in `public/world/garden-interior.js`. Implement `buildGardenInterior(scene, { phone, tier, path, landmarkU })` using the layout. Return `shade(look)`, `cue(index)`, and `landmarks` with world positions and small, consistent footprints for the existing progress and test hooks. Batch the floor, traffic markings, aisles, seating, portals, rails, lights, drape and radial cable ceiling. Keep the stage's far end open and the visitor corridors clear. Write a scene test using three.js that checks representative architecture and avoids runaway draw count. Settled view and low light should leave the route readable.
3. **Integrate the runtime** via `public/world/main.js`, `path.js`, `modes.js`, `avatar.js`, `pose.js`, `sky.js`, `stage.js` and `crowd.js` as needed. Retain default path points, landmark placement, lighting and collision inputs for other calls. Instantiate the Garden before the island builders. Give the Garden entry, arena path and shared height to both camera rigs. Confine the camera after interpolation as needed and use an indoor stage configuration with an era band. Hold fixed outdoor regression checks while changing shared helpers. Add Garden path sweep tests. Wire `src/lib/venue-scenes.ts` and `world-data.test.ts` for all New York Garden rows only. Update the Garden listening guide and provide a Garden fallback still via `WorldHome.tsx`, retaining the accessible player.
4. **Exercise both worlds.** Capture matched baseline and candidate desktop/phone frames plus walking and riding recordings for `/2026-11-30` and `/2026-12-07`. Keep `/2026-10-20` as the outdoor control. Add the Garden sweep poses to the existing screenshot runner and verify all three quality tiers, the reduced-motion frame, real no-WebGL playback and seeking, credits, setlist, archive, and a linked moment. Use the applicable flash harness windows for room and rig lighting. Read the whole screenshot run from the final head across its three shards.
5. **Finish the PR.** Run native Claude Code `/simplify` on Sonnet via the delegate skill before independent Sol code review and separate blind visual review. Run lint, TypeScript and Vitest, plus the hosted preview and screenshot jobs. Resolve findings, renew reviews for changes and merge with the reviewed head pinned. Verify origin/main and dated production routes.

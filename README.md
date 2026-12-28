# Dead Redux

A featured Grateful Dead concert every day, with an island shaped by its setlist and a stage shaped by its era.

https://dead-redux.vercel.app

## The daily pick

Each day features one show. Everyone who visits that day gets the same pick, and a past featured date keeps its show. The recording and setlist follow the source selected from Relisten and can change.

- The day turns over at midnight Eastern time (`src/lib/site-day.ts`).
- `data/pick-schedule.json` preserves the opening picks from 2026-02-16 to 2026-10-31. The rotation starts on 2026-11-01, runs through its scheduled shows once, saves returning opening shows for last, and then loops. The current first pass ends on 2032-07-09.
- `data/shows.json` holds 2,079 shows from 1965-11-01 to 1995-07-09. `npm run fetch-shows` refreshes the catalog. It can insert new shows before the first returning opening pick and shift future dates starting there. Once the schedule reaches that point, additions need manual placement (`src/lib/pick-schedule.ts`). [Relisten](https://relisten.net)
- The server looks up recordings through Relisten with a six-second lookup budget and a 24-hour fetch revalidation interval. It prefers labelled tracks, then soundboards, then weighted rating and review count. The chosen recording streams from the Live Music Archive. The page distinguishes a missing recording from a lookup failure (`src/lib/relisten.ts`).
- `/archive` lists past featured days from launch, grouped by month. `/<YYYY-MM-DD>` opens a day in the site's schedule. While the route also accepts dates outside that archive, the URL always means a site date. `/api/playing/<show-date>` uses the original concert date and returns the chosen recording and tracks for the Maps workflow.
- `/feed.xml` carries up to 30 recent daily picks, including today. `/sitemap.xml` lists the home, archive and discovery pages, and featured days from launch through today.

## Listening trails

- Open Archive to jump to a past featured date or use Surprise me. The draw skips today's concert and avoids repeats until the pool runs out when tab storage is available.
- On this day (`/archive/on-this-day`) lists concerts played on today's Eastern calendar date in past years. A concert with an eligible pick opens its featured day. Other concerts have a catalog page at `/archive/concert/<show-date>` with a venue search and no player.
- In the player, open Details for the previous or next featured day. On a phone, expand the player first. If the recording cannot load, the links appear at the bottom left instead. The links run from launch through today and skip repeats, incomplete dates and picks without a listed recording.
- Find a concert by venue or era across past picks. Song search uses the setlists in the recording maps currently shipped with the site. [Search past shows](https://dead-redux.vercel.app/archive/discover)
- Follow Lovelight through three concerts from 1969, 1986 and 1991. Each has an authored landscape and a short listening guide in the player's Details. The trail opens the song on the identified Archive recording when that file is available. [Lovelight trail](https://dead-redux.vercel.app/archive/lovelight)
- While listening, open Details to copy a link to the current passage. A shared moment starts with the usual playback controls. If its recording or track is unavailable, the page explains and offers the featured recording when available.

## The world

Home and the dated pages share the island's terrain, drawn in the browser with three.js. The stage on its north-east edge changes with the concert's era, from ballroom and hall to the Wall of Sound, arena and stadium. The featured date seeds the sky and crowd, and the original concert date sets the stage, band roles and crowd clothing. Authored concert editions give three featured nights their own ground and groves (`src/lib/concert-editions.ts`, `public/world/scenes.js`).

- **The setlist is the path.** Each song has a landmark on the island loop. The second set's opener goes on the summit, with the left cave for Drums and the right for Space. Five bears normally walk the loop on desktop and TV, and three on phone (`public/world/path.js`, `public/world/quality.js`).
- **The visitor is one more bear.** A walking key, the phone stick, or a tap or click on the world can start playback. Walk in third person or first, or ride with the bears along the setlist. After ten seconds without input, the ride quiets the HUD and the camera drifts into a slow crane shot. The seek bar, Sleep, Leave and the link to a new show still work. A press on the world wakes the HUD, and looking around brings the camera back.
- **A band plays on the stage.** Five to seven faceless, lit figures represent the roles for the show's era, with two guitars, a bass, one or two drummers, the era's keyboards and a singer for parts of the seventies. They sway, strum, tap and strike as the music plays (`public/world/lineup.js`, `public/world/band.js`).
- **A crowd fills the hill.** Faceless figures dance to the band's beat, rise as the music builds to a peak, sit at set break and in Space, and step aside as the visitor walks through (`public/world/crowd.js`, `seats.js`).
- **The show carries the island through a night.** Set 1 opens in the last light, Drums and Space play in deep night, and an encore brings first light. The world follows the set markers available to it. When a show ends in Space, it stays dark (`public/world/night.js`). Seeking or joining mid-show eases the light toward the new hour.
- **The music drives it in three layers** (`public/world/main.js`):
  1. The setlist: sets, segues, Drums and Space, the sky's colours for each set, and the night's hour.
  2. The live sound: where the browser routes the audio through the world, it plays from the stage, louder as you near it, and an analyser drives the sky, the lights, the flame, the crowd and the bears' stride (`audio.js`).
  3. The show's optional map: when it matches the selected recording and tracks, this analysis supplies tempo and peaks and can drive the scene where the audio plays without a live analyser (`public/world/maps.js`).
- **The world adapts to the browser.** Desktop, phone and TV use different quality tiers, and slow rendering can step quality down (`public/world/quality.js`). Reduced motion leaves the world still between inputs and state changes. A still image takes over when WebGL 2 is unavailable or the world fails to start in time. The player works independently of the 3D scene when a recording is available.

### Controls

| | |
|---|---|
| Walk and turn | Arrow keys or W A S D; Q and E step sideways; Shift runs |
| Look around | Drag, or T and G |
| Ride with the bears | B or F; Esc leaves it |
| First person | V |
| Play or pause | Space or K |
| Back or ahead 10 s | J or L |
| Previous or next song | P or N |
| On a phone | The stick walks and turns; a drag turns and looks |
| Put a panel away | The arrow tab beside the title, the buttons or the player; again to bring it back. The choice is kept in this browser, and in a cookie that names the panels put away and those brought back, so the page loads with them as they were |
| On a phone, at rest | The title and the buttons are away on their tabs, and the player is one line: play, the song and the time. The ⌃ at its end opens the whole player, and folds it again; the page keeps that too |

The letter keys can be switched off under Details (Single-key shortcuts). They still work while the world has focus.

## The stack

- Next.js 16, React 19, TypeScript and Tailwind CSS 4.
- The world is plain JavaScript modules in `public/world/`, outside the bundle: the page loads `/world/main.js` as a module script. three.js 0.185.0 comes from jsDelivr through an import map that pins each file's hash (`src/lib/import-map.ts`).
- Outside development, page responses get a Content-Security-Policy with a fresh nonce (`src/proxy.ts`).
- Vitest for tests, GitHub Actions for CI, and Vercel for hosting.

## Run and test

Node 24, as CI uses.

```sh
npm ci
npm run dev    # http://localhost:3000
```

The server uses Relisten for recording details. The browser loads three.js from jsDelivr and streams audio from archive.org. To check Content-Security-Policy locally, serve a production build with `npm start`.

| Command | What it does |
|---|---|
| `npm run build`, then `npm start` | A production build, served locally |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type-check |
| `npm run test:run` | Every test, once |
| `npm test` | Tests in watch mode |
| `npx vitest run src/lib/__tests__/quality.test.ts` | One test file |
| `npm run fetch-shows` | Refreshes `data/shows.json` from Relisten, and rewrites `data/pick-schedule.json` when it finds new shows (`scripts/refresh-catalog.ts`) |

Tests are in `src/lib/__tests__/` and `scripts/__tests__/`.

## Deploys

Vercel uses `main` for production and branch previews for review. `vercel.json` disables deploys from `maps`. Daily and archive pages render on request so the site can turn over at midnight Eastern time.

GitHub Actions run four workflows (`.github/workflows/`):

- **CI** runs Lint, Type-check and Unit tests on every pull request and push to `main`, plus Maps scope on pull requests. Unit tests passes when all four shards pass. The `main` ruleset requires a pull request, all four checks, and one approving review. Maps scope checks commits that the pull request shares with `maps` for single-parent commits that only add or update map files (`scripts/maps-scope.sh`).
- **Preview** records each preview's URL on its own commit, as a commit status named Preview, once Vercel says the preview is ready.
- **Screenshots** captures stills and recordings for same-repository pull requests after Preview records a URL on the head commit. It checks the planned artifacts, shader errors, sampled draw-call counts, reduced-motion stills, pinned CDN hashes and install behavior. A manual run can shoot production.
- **Maps** runs daily at 06:20 UTC. It looks ahead 14 featured days and selects up to two shows with full concert dates when a map is missing or names a different recording. The workflow streams the audio through its analyser and saves only the JSON. It writes to `maps` by default, then the maps reach `main` through a pull request.

## Recordings

The recordings stream from the [Live Music Archive](https://archive.org/details/GratefulDead) at archive.org, and show data comes from [Relisten](https://relisten.net). The site stores no audio.

## More

- [`PROJECT_MISSION.md`](PROJECT_MISSION.md): where Dead Redux is going.
- [`CLAUDE.md`](CLAUDE.md): the rules for working in this repo.
- The original roadmap describes the crowd and dusk-to-dawn cycle now in the world. [#121](https://github.com/chrisrogers37/dead-redux/issues/121)

# A playable Winterland Arena

## Outcome

Advance **Each night has a sense of place** with a full period-inspired Winterland. Open under a shallow balcony at the back of a crowded dance floor, with the raised end stage in view. Walk around the edge of the floor, follow the route up one of the side aisles, and look back through the balcony rail. The bears use a continuous loop through the same room. Add the period building details supported by reference photographs and use original art within the existing low-poly style.

The audience should recognize a compact San Francisco music hall through its scale, balcony, entrances, and room materials. The edges of the floor, balcony fascia, climb and ceiling are playable architecture. The opening should read at phone width and with the HUD tucked away. Keep the era-specific band lineup and let playback drive the room's lighting.

## Show identity

The catalog has 50 `Winterland Arena` rows with `San Francisco, CA, USA`, spanning March 18, 1967 to December 31, 1978. The alternate `San Francisco, CA` row dated December 29, 1979 falls after the venue's closing show. The band’s official archive dates the closing to December 31, 1978 and places its year-end 1979 shows in Oakland. Carry that upper bound in the Winterland match and leave the December 1979 row on the default island. Retain the catalog row and its schedule. [Closing show](https://www.dead.net/show/december-31-1978) · [1979 release notes](https://www.dead.net/road-trips/road-trips-volume-3-number-1)

Use `/2026-12-06` for October 22, 1967 and `/2027-01-07` for June 9, 1977 as early and late playable checks. Include the closing show on `/2030-06-21` when checking the venue date bounds. Keep other venues on their existing world selections. [1977 concert](https://www.dead.net/show/june-9-1977)

## Room and route

- Start in the back half of the room with the stage lit and the balcony edge in sight. Use a rectangular floor framed by side aisles, a rear balcony, and a ceiling that sits low enough to read as a single room. Reference the band’s archived photos for the balcony and stage. Treat exact aisle positions, seating counts, and stage dimensions as game layout choices. [Balcony reference](https://www.dead.net/archives/1978/photos/closing-winterland-0) · [Stage reference](https://www.dead.net/archives/1978/photos/stage-new-years-eve-winterland-1978)
- Put the standing crowd on the main floor with enough room to walk past it, plus seating and aisle cues on the balcony. Complete a loop from floor to balcony and back. Use a continuous walk surface at the two connections. Keep the audience and bear ride areas in the room and make the stage visible at the balcony stop. Set 2, Drums and Space have distinct stops when the recording has them. Use a small motif and the track's title on each marker and let the active marker brighten.
- Dress the stage to suit the recording’s era. Reuse the existing ballroom stage and band where they suit the room. Use verified arena profile inputs for later lineups and keep the PA, beams, and instruments inside the boundary. Mark the route with steady lamps and vary ambient light over the show while keeping exits and rail edges readable.

## Integration and validation

Build on the venue layout inputs introduced for the Garden after its merge. Give Winterland its own scenery, physical boundary, grounded route, stage profile, crowd footprint and camera constraints. Use one playback, input and mode implementation, and instantiate the chosen room only for the matching venue. Verify the default island and Garden as controls. Add a still from the Winterland scene for visitors without WebGL. Keep the daily pick, seek and share, credit access, setlist, archive, reduced-motion play and absent recording behavior intact. The October 1974 run keeps the existing Wall of Sound model on the Winterland deck. The shared stage-era table selects it. Check the final night on `/2029-01-27`. [October 20 show](https://www.dead.net/show/october-20-1974) · [Stage photo](https://www.dead.net/archives/1974/photos/wall-sound)

Hold the conversion at one area-prefixed PR with the usual venue-pass gates. Pair desktop and phone frames and recordings at matching show positions. Verify both ramps and the camera during walk, ride and reduced motion. Run the three repo checks and the hosted preview/shoot, including the original island sweep and a dated Winterland draw-call sweep on desktop, phone, and TV. Follow the native Sonnet `/simplify` gate with separate Sol code and blind visual reviews before merging the accepted head.

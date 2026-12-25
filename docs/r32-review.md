# R32 GT-R review

[Four-angle model review](r32-four-angle.png) · [In-game view](r32-in-game.png)

These are screenshots of the actual Three.js model, not an illustration or an image used as a vehicle sprite. The four-angle sheet uses the game's directional and hemisphere lighting; the driving image uses the live road, camera, and lights.

## Comparison with the references

- **Silhouette and stance:** Compared with the [stock gunmetal side profile and front/rear three-quarter photographs](https://classiccardb.com/nissan/364017-1991-nissan-skyline-gtr-76k-miles-gunmetal-grey-r32-coupe-rb26dett-rhd.html), the replacement has the long hood, short rear deck, sloped rear glass, flared arches and raised spoiler. The body is an existing detailed mesh instead of the former shared procedural coupe.
- **Dimensions:** The source model is normalized to the [1989 factory brochure](https://www.nengun.com/oem/nissan/skyline-gt-r-bnr32/skyline-gt-r-august-1989-brochure)'s 4,545 × 1,755 × 1,340 mm overall dimensions; the resulting modeled wheelbase is approximately 2,626 mm versus the published 2,615 mm. The source bounds include mirrors and spoiler, so this is a visual approximation rather than a factory-accurate CAD model.
- **Front:** The [reference front view](https://classiccardb.com/uploads/postfotos/1991-nissan-skyline-gtr-76k-miles-gunmetal-grey-r32-coupe-rb26dett-rhd-4.jpg) informed the flush lamps, orange corners, horizontal grille and intercooler. The lens and intercooler detail are painted onto the source geometry rather than made from protruding headlight blocks.
- **Rear:** The [rear three-quarter photograph](https://classiccardb.com/uploads/postfotos/1991-nissan-skyline-gtr-76k-miles-gunmetal-grey-r32-coupe-rb26dett-rhd-5.jpg) informed the four round red lamps, spoiler, plate and single exhaust. The lamps brighten with braking.
- **Finish:** The prior conversation's illustrated R32 concept guided the subdued gunmetal, dark glass, restrained highlights and simplified paint treatment. The game's current environmental lighting is brighter than the night-time driving reference.

The source model is still a simplified game mesh: the grille, lights and interior do not reproduce every factory detail. It is ready for a visual review before changing the other cars. Attribution and the asset license are recorded in [ASSETS.md](ASSETS.md).

For a live four-angle view, run `npm run dev` and open `/tools/r32-review.html` on the local development server.

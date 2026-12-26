# AE86 and FD visual review

These screenshots show the actual in-engine models under the game's lighting:

- AE86: [front, side, rear and three-quarter](ae86-four-angle.png) · [driving view](ae86-in-game.png)
- FD RX-7: [front, side, rear and three-quarter](fd-four-angle.png) · [driving view](fd-in-game.png)

The garage and driving scene use the same vehicle geometry. Both models have separate rolling wheels, front steering pivots and brake-reactive rear lamps. No driving physics were changed.

## Reference comparison

- **AE86:** [Toyota's factory specification](https://www.toyota-global.com/company/history_of_toyota/75years/vehicle_lineage/car/id60009032/index.html) and the [Toyota Automobile Museum](https://toyota-automobile-museum.jp/en/archives/car-database/detail.html?id=22744) establish the compact three-door hatchback proportions. This [photograph of a 1985 GT Apex](https://commons.wikimedia.org/wiki/File:Toyota_E-AE86_Sprinter_Trueno_3door_GT_APEX_Sports_Package_(24041411022).jpg) was used to compare the wheel openings, hatch and body trim. The replacement retains its modeled pop-up headlights and gains the requested dark hood, black lower body and dark glass. A new cockpit adds front and rear seats, dashboard instruments, center console, steering wheel, pedals, visors and a rear-view mirror, visible through translucent tinted windows.
- **FD:** [Mazda's rotary-vehicle history](https://filecache.mediaroom.com/mr5mr_mazdaca/210703/download/Mazda_Rotary%20Press_Information%202017.pdf) gives the third generation's dimensions, and this [yellow 1993 RX-7 exterior gallery](https://carsandbids.com/auctions/rJ2D84jE/exterior) shows its roofline, wheel arches and rear. The source mesh has a modified bumper, wheels and exhaust rather than a completely stock body. The finish is repainted yellow; raised lights were added, and the source model's pre-turned front wheels were straightened for the game's steering.
- **Finish and scale:** Both bodies are normalized approximately to the published dimensions before the same visual scale as the R32 is applied. Source bounding boxes include details such as mirrors or spoilers, so this is a visual fit rather than exact CAD. Dark glass, subdued reflections and restrained material changes follow the existing R32 treatment.

The FC still uses the earlier procedural mesh. A detailed, usable FC source could not be obtained and verified during this pass; it has not been represented as a completed replacement. The [Mazda history](https://filecache.mediaroom.com/mr5mr_mazdaca/210703/download/Mazda_Rotary%20Press_Information%202017.pdf) and [FC photo collection](https://commons.wikimedia.org/wiki/Category:Mazda_RX-7_(FC)) are reference starting points for that remaining work.

For live views, run `npm run dev` and open `/tools/car-review.html?car=ae86` or `/tools/car-review.html?car=fd`. Model credits, licenses and changes are listed in [ASSETS.md](ASSETS.md).

# Asset provenance

## Homepage key art

- **Final asset:** [`public/akina-key-art.png`](../public/akina-key-art.png)
- **Method:** built-in image_gen tool, original generated image. No reference images.
- **Use case:** stylized-concept.
- **Final prompt:**

> Use case: stylized-concept. Asset type: ultrawide website key art for an original anime mountain drifting browser game. Create a breathtaking original late-1990s Japanese hand-painted anime film still, cinematic 2.35:1 landscape composition. A white and black panda Toyota AE86 Trueno with raised pop-up headlights slides around a tight mountain asphalt hairpin on Mt Akina, seen from low front three-quarter angle, front facing toward the left and camera. The car dominates the center-right of the frame, thin ink outlines, beautifully observed realistic proportions with cel-shaded paint, golden reflections, visible dark alloy wheels, expressive hand-drawn white tire smoke curling behind and to the right. No people. A dramatic valley with receding forested blue-gray mountain ridges fills the background, Japanese guardrails and road curve recede off to the left. Dry sunlit asphalt with broad painted white stripes. Dusk, pale warm sage sky and hazy warm yellow horizon, dark forest green shadows, muted ochre and olive colors, tasteful film grain and finely detailed gouache anime background. Composition: leave upper left and leftmost 35 percent mostly atmospheric dark mountain scenery for separate website copy; keep the gorgeous car at x65% y65%. Mature art direction, energetic and nostalgic, restrained palette, high-end motorsport editorial campaign. Full bleed artwork, no frames, no border. No text, no logos, no lettering, no watermarks, no interface. The illustration itself only.

## Other assets

The original FC mesh, Mt. Akina-inspired road layout, environment, smoke, signs, and favicon are original procedural geometry or code-created graphics. The AE86, FD and R32 use the separately credited models below. Driving audio is nonmusical Web Audio synthesis. Icons are from Lucide. Barlow and Barlow Condensed fonts are distributed through Fontsource under the SIL Open Font License; their license files are included with the installed font packages.

## AE86 Trueno model

- **Original:** [Toyota AE86 Sprinter Trueno Zenki](https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9), by [Martin Trafas](https://sketchfab.com/TinoD2).
- **License:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
- **Original binary:** obtained from the [public Objaverse archive](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-136/a5737bf3cc9b4179a6e5ebe173ff70d9.glb); SHA-256 `35cdd3bf6f094f14ef34a60b37f454931bc50e2a60e5984542c2e0bf862a4e6a`.
- **Modified binary:** [`src/assets/ae86-martin-trafas.glb`](../src/assets/ae86-martin-trafas.glb). Geometry was simplified, the source interior was removed, and textures were resized and encoded as WebP for browser delivery. At runtime, the model is scaled, the glass and paint are adjusted, a dark hood is fitted to the original surface, and a detailed cockpit is rebuilt from geometry behind the tinted glass. Rear lamps are configured for braking, and the original wheels and calipers are attached to steering and rolling pivots.

## FD RX-7 model

- **Original:** [Mazda RX-7](https://sketchfab.com/3d-models/mazda-rx-7-45cb02e634ed477a9a04bb19813443f2), by [wallon](https://sketchfab.com/realwallon).
- **License:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
- **Original binary:** obtained from the [public Objaverse archive](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-122/45cb02e634ed477a9a04bb19813443f2.glb); SHA-256 `aef4c06fbd6b8442aa1745f890d635cbed92c3b453ae130b202f44a4db95ae00`.
- **Modified binary:** [`src/assets/fd-wallon.glb`](../src/assets/fd-wallon.glb). Geometry was simplified and textures were resized and encoded as WebP for browser delivery. At runtime, the model is scaled and repainted yellow, the glass and lights are adjusted, pop-up lights and plates are added, the rear lamps are configured for braking, the source's pre-steered front wheels are straightened, and all four wheels are attached to steering and rolling pivots.

## R32 GT-R model

- **Original:** [Nissan Skyline R32 GT-R](https://sketchfab.com/3d-models/nissan-skyline-r32-gt-r-d739b0650f6b49e7a3b80d46106ed749), by [David_Holiday](https://sketchfab.com/David_Holiday).
- **License:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/). Attribution and a description of the modifications are provided here.
- **Original binary:** `src/assets/r32-gtr-david-holiday.glb`, obtained from the [public Objaverse archive](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-064/d739b0650f6b49e7a3b80d46106ed749.glb). Its SHA-256 is `24ae4ec8eb21f0cddd3f40105dddaae8286c936db1c0c0931dd23789a005fbf6`.
- **Changes made at runtime:** scaled the source to the R32's published external dimensions, changed the orange paint to gunmetal, tuned the glass and wheel materials, added a painted reflection environment, added texture to the existing integrated headlight lenses and intercooler, adjusted the rear lamps, and added side-window trim and a rear plate. Wheel meshes are detached and rebased onto independent steering and rolling pivots. The original body geometry and normals are retained.

## Low-poly R32 and RX-7 models

- **Source files:** user-supplied `r32_low_poly.glb` and `rx7_low_poly.glb`, included as [`src/assets/r32-low-poly.glb`](../src/assets/r32-low-poly.glb) and [`src/assets/rx7-low-poly.glb`](../src/assets/rx7-low-poly.glb).
- **Runtime changes:** normalized to vehicle dimensions, turned to face the game's forward direction, adjusted paint and glass materials, and detached each of the four wheel assemblies onto steering and rolling pivots.
- **Attribution and license:** the supplied GLBs identify Trimesh as their exporter but contain no author or license details. Confirm the applicable license and attribution before redistributing these models.

## Painted asphalt

- **Final asset:** [`public/asphalt-painted.jpg`](../public/asphalt-painted.jpg), converted to JPEG from the generated PNG to reduce download size.
- **Method:** built-in image_gen tool, original generated image. No reference images.
- **Use case:** stylized-concept.
- **Prompt:** Use case: stylized-concept. Asset type: seamless tileable game material texture for a 3D mountain road. A square, top-down flat orthographic close-up of weathered Japanese mountain-pass asphalt, fine-grained dark charcoal blue-gray aggregate, subtle hand-painted cel animation background texture, realistic mineral flecks and restrained tonal variation, subtle dark tire wear integrated into surface. Even diffuse lighting, uniform overall value, extremely fine detail suitable for repeating across a large road. No perspective, no markings, no lines, no cracks, no curb, no shadows, no objects, no text, no border, no watermark. Make all four edges seamlessly tile.

# Initial Drift

A desktop browser arcade drifter: six Japanese rides, an original Akina-inspired mountain pass, and no clock to beat. Drive both directions, turn around at either end, and link clean slides to chase your own score.

## Run locally

Requires Node.js 22.12+ (developed with Node 24).

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The game requires WebGL2 and a physical keyboard. Menus adapt to mobile screens, but touch driving is outside this version.

```sh
npm run build       # Type-check and produce dist/
npm run preview     # Serve the production build
npm run typecheck
npm test            # Physics, complete-route driving, scoring and storage tests
npx playwright install chromium
npm run test:e2e    # Desktop and mobile browser checks
```

To use an installed Google Chrome instead of downloading Chromium:

```sh
PLAYWRIGHT_CHANNEL=chrome npm run test:e2e
```

Deploy the contents of `dist/` to a static web host. There is no backend, account setup, or API key. Online is explicitly a coming-soon screen.

## Driving

| Key | Action |
| --- | --- |
| W / ↑ | Throttle |
| S / ↓ | Brake; reverse near standstill |
| A, D / ←, → | Steer and countersteer |
| Q / E | Shift down / up |
| Space | Handbrake |
| R | Recover on the road, preserving travel direction |
| Esc | Pause / resume |

All six cars have five forward gears and forgiving, stall-free manual transmissions. The rev bar flashes when it's time to shift up. The AE86 is agile, the FCs are balanced, the FD is lively, and both R32s are stable. The low-poly R32 and FC3S add two alternate model styles. A short handbrake tap helps initiate a slide; release it and countersteer to catch the rear.

Controlled forward slides above 25 km/h and between 12° and 70° of slip earn drift points. Continuous drifting increases the multiplier every two seconds, up to 5×. Straighten up for two seconds to bank the combo. Wall contact or recovery cancels unbanked points. Session score and best combo records are saved per car, along with settings and the selected car, in this browser's local storage. Returning to the menu or garage banks the current combo. Audio pauses with gameplay, and leaving the tab automatically pauses the game.

## Project structure

- `src/App.tsx`, `src/components/`, `src/styles.css`: homepage, garage, settings, controls and driving HUD.
- `src/game/simulation.ts`: fixed-step arcade vehicle handling and drift scoring, independent of rendering and audio.
- `src/game/track.ts`, `world.ts`: road samples, turnarounds, terrain, vegetation and guardrails.
- `src/game/models.ts`, `detailed-cars.ts`, `low-poly-cars.ts`, `r32.ts`: vehicle models shared by garage previews and gameplay.
- `src/game/runtime.ts`, `audio.ts`: simulation loop, camera, input, particles, engine and tyre audio, and resource cleanup.
- `src/store.ts`: validated, versioned local save data with storage-unavailable fallback.

React + TypeScript, Three.js, Vite, Vitest and Playwright. Barlow and Barlow Condensed are bundled locally through Fontsource. The original FC model, road geometry, environment, UI, and nonmusical driving audio are created in code. The AE86, FD and detailed R32 use credited CC BY 4.0 models; the alternate low-poly R32 and FC3S use user-supplied models. See [asset provenance](docs/ASSETS.md) for model details and the generated illustration and asphalt texture with their prompts.

Graphics High enables soft shadows and a higher pixel ratio. Low reduces resolution, shadows and draw distance; starting a new drive on Low also uses fewer trees and terrain vertices. Camera shake can be disabled. UI motion follows the operating system's reduced-motion preference.

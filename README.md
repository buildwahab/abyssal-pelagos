# ABYSSAL

[Play ABYSSAL — Pelagos](https://abyssal-pelagos.vercel.app/) · [Watch or download the gameplay MP4 with sound](https://abyssal-pelagos.vercel.app/ABYSSAL-Gameplay-Sound.mp4)

**A short, playable expedition to the fictional Pelagos Trench.**

Pilot the civilian research submersible MERO, trace a bioluminescent signal, read the abandoned Oriel lab's log, and discover what lives in the green plume. The three survey records activate your recovery buoy. After extraction, choose **Free dive** to explore without objectives or **Dive again** for a fresh survey.

## Play the included build

The complete game is in `dist/index.html`. The document contains the artwork, shaders, code, Three.js and its license. It needs no CDN, network services, login or asset folder. Sound starts off. Press M during a dive or use the pause menu for optional underwater effects.

Use a recent desktop browser with hardware acceleration and WebGL 2. For reliable local playback, extract the ZIP, open a terminal in its ABYSSAL folder and use Node.js 20 or newer to serve the supplied file.

```sh
node tools/serve.mjs
```

Visit **http://127.0.0.1:3000/**. Stop the server with Ctrl+C. The server listens on loopback and serves only the entry document. You can select another port with `node tools/serve.mjs --port 8080`. You may also open the HTML directly where your browser permits local scripts.

## First dive

1. Select **Begin dive** or press Enter. Push W toward the crown medusa. To follow a signal, press G and continue holding W. The guide follows the bearing and adjusts depth while you supply thrust. Steering releases it.
2. When the marker turns amber, tap Space once and stay within range until the scan finishes. A pulse farther away tells you how much closer to move.
3. Keep the lamps on for the station's optical log. Scan the glass chimneys next. The guide steers around the maintenance deck. If you approach the lab from behind and the sub stops making headway, hold forward with guidance on and it will rise over the obstruction.
4. Follow the illuminated tether to the return buoy. The link engages automatically within 5.7 m.

There is no countdown. The sub coasts after thrust stops. Release thrust as you approach a subject or reverse gently to brake. You can explore and scan the three subjects in a different order if you find one by eye.

| Desktop control | Action |
| --- | --- |
| W / S or ↑ / ↓ | Thrust / reverse |
| A / D or ← / → | Turn |
| R / F | Rise / dive |
| Q / E | Move sideways |
| Shift | Increase thrust |
| Drag the water | Steer and adjust the view |
| G | Toggle bearing assistance |
| L | Toggle inspection lamps |
| M | Toggle water, motor, scanner and relay sounds |
| Space | Scan in range or send a locating pulse |
| H | Hide or restore instruments |
| Esc or P | Pause, controls, fullscreen and quality |
| V | Cycle Auto, Eco, High and Ultra |

**Touch** works in landscape or portrait. Use the left stick for thrust and steering. Hold either depth arrow with a second finger. You can also drag the water to look around. Tap Align for assistance, Lights for the lamps, and Scan to record a discovery. The circular survey marker is interactive.

**Performance** starts in Auto and adjusts resolution and mesh detail to the frame time. Eco keeps the same navigation and the same discoveries while using fewer triangles, fewer fog samples and a simpler rock shader. Ultra supersamples the image where the display resolution allows. The first launch compiles graphics programs. Software-only WebGL can be very slow. The desktop layout is the primary presentation. Touch tests use browser emulation.

## Rebuild from source

Use Node.js 20+ and npm. The lockfile pins Three.js 0.188.0, esbuild, Playwright Core and the PNG decoder used by the tests. Installing dependencies requires registry access. Playing the built game does not.

```sh
npm ci
npm run build
npm run serve
```

The build is deterministic with the pinned toolchain. `npm start` builds and serves. `npm run material` regenerates the included 512 × 512 RGBA mineral map from the seed and equations in `tools/mineral.mjs`.

## Verify

```sh
npm run verify
```

This builds and serves an isolated local copy, checks the regular entry in a fresh browser first, then tests desktop interaction, simultaneous touch, phone-sized rotation, the full mission and the timing of the recorded dive. The Chromium driver looks for installed Chrome, Chromium or Edge. Set `CHROME_PATH` to an explicit executable if needed. Browser checks default to software WebGL for headless machines. Set `HARDWARE=1` to try the browser's normal acceleration path.

Test screenshots and JSON go to `test-output/`. Individual browser checks use a running game at port 3000 unless `ABYSS_URL` is set to a local URL ending in a slash.

| Command | What it checks |
| --- | --- |
| `npm run test:entry` | Cold launch, exact entry bytes, first click, live thrust, lights, guide and pause |
| `npm test` | Range rejection, light requirement, three discoveries, extraction, free dive and reset |
| `npm run test:touch` | Simultaneous thrust and lift, guide, lamps, all three scans, extraction, rotation and restart |
| `npm run test:graphics` | Keyboard launch, mouse steering, instruments, sound metering and all four graphics settings |
| `npm run test:restore` | Recovery after a simulated loss of the WebGL context, if the browser exposes that test extension |
| `npm run test:compatibility` | Complete the survey using 8-bit color buffers and check that controls are reachable at six desktop window sizes |
| `npm run test:route` | Two survey orders, range and lamp interruptions, retries and recovery |
| `npm run test:tour` | Scripted pilot input, camera travel and sampled hull clearance |
| `npm run test:variants` | 120 guided timings, 16 unassisted runs at eight simulated refresh rates and 360 seeded detours |
| `npm run test:perf` | Startup and WebGL timings in the selected browser |

## Gameplay recording

The [24.7-second recording](dist/ABYSSAL-Gameplay-Sound.mp4) follows a scripted set of pilot inputs through all three discoveries and recovery. The 1920 × 1080 video contains 741 consecutive browser frames at 30 fps. The optional stereo effects come from the game's own Web Audio output, captured in a synchronized replay with M enabled. All 741 frame states matched across 20 checks per frame. The largest difference between a recorded cue and its visible event was 27.3 ms.

The MP4 is a separate download. The game never loads it. To check the download, compare its 43,905,036 bytes and SHA-256 digest with `6af3121cd01998b51b6a4b573f5f4b092142698a90fa004166c36ba4a894ca0e`.

## Record the same dive locally without audio

Install Chromium or Chrome and put FFmpeg with libx264 and ffprobe on PATH. Leave space for a few gigabytes of temporary frames. Run the following after building.

```sh
npm run capture -- --out capture --scale 2
npm run audit -- --out capture
```

The output is `capture/ABYSSAL-Gameplay.mp4`. It contains **741 real browser frames, 1920 × 1080 at 30 fps, 24.7 seconds**, silent H.264, BT.709 and yuv420p. The route uses deterministic, scripted **player input**. The recorder clicks Begin and presses the same keys available to the pilot. It advances the normal 60 Hz physics twice per output frame, then captures the actual WebGL canvas and HTML instruments together. It does not move the vehicle or camera directly, insert pictures, skip transitions or modify survey progress. Rendering wall time depends on the machine.

The input list is in `tools/tour.mjs`. The pilot starts the dive and engages thrust and lift 28 frames before recording. The take opens with a course correction. The first scan begins 1.37 seconds in, the bell responds at 2.9 seconds and the pilot turns toward Oriel. The recorder writes `run.json` with the settings and build hash, `timeline.json` with the observed game state, and the individual frames in `frames/`. Use a new output directory for a different build.

- Add `--software` for a CPU-only Chromium capture.
- The supplied take uses a 3840 × 2160 drawing buffer within the 1920 × 1080 browser viewport. The browser downsamples the water and vehicle, then draws the instruments at their native size. Use `--scale 1.25` for a lighter pass or omit the scale option for native resolution.
- Add `--resume` to continue an interrupted frame run with the same settings. The recorder compares the build hash and input sequence before reusing frames.
- Add `--frames-only` to capture without FFmpeg and `--encode-only` later for encoding.
- Use `npm run capture -- --out sample --width 960 --stride 30` to inspect one actual frame per second in a separate directory. Only full sequences are encoded.

The audit reads the pilot trace, inspects the actual video stream and packet timestamps, decodes every frame and writes `audit.json` with the build and video hashes, scan times, recovery time and bitrate. It rejects audio, duplicate images, timing errors and one-second bitrate peaks at or above 25 Mbps.

The ordinary player URL uses real time. The local test harness uses `?manual` for a fixed simulation clock or `?qa` for readouts during live play. The normal page exposes neither test interface.

For the full-resolution title still, run `node tools/look.mjs cover 1920 3.86 "manual&scale=2"` after building. This captures the browser at 3.86 seconds in the title scene and writes `test-output/cover-3.86.png`. The game and this tool use the same geometry and shaders.

## Artwork and implementation

All scene models, animations, labels, interface symbols, plant forms, lighting and texture generators were made for this project. There are no downloaded models, third-party artwork, recorded samples, music or remote fonts. Body copy uses local system fonts. The title is original vector lettering.

- `src/sub.js`, `livery.js`, `habitat.js`, `service-deck.js` and `recovery.js` build the research vehicle, lab and recovery equipment.
- `src/medusa.js`, `skate.js`, `shoal.js`, `spring.js`, `reef.js` and `life.js` generate the organisms, thermal plumes, propeller wash and drifting particles.
- `src/trench.js`, `collision.js`, `culling.js` and `occlusion.js` share the terrain geometry between the visible scene, navigation and skylight calculations.
- `src/render.js` implements the WebGL 2 material, water attenuation, beam scattering, ambient occlusion, bloom and final color passes.
- `src/dive.js` contains the vehicle response, camera, scanner and mission. `controls.js` and `hud.js` handle input and instruments.
- `src/effects.js` uses filtered noise to make nonmusical effects locally. The recorder leaves them off.

Three.js and its RoundedBoxGeometry and BufferGeometryUtils addons provide the rendering framework and geometric primitives under the MIT License. The notice is in `THREE-LICENSE.txt` and the built document. esbuild, Playwright Core and pngjs are development tools. The archive excludes installed dependencies and recorded frame caches.

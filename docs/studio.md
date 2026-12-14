# Maintaining the studio

The live entry point is `src/outer/v2/SpatialPortfolio.ts`. The original Blender door, GLBs and their baking notes document the earlier room. The new room uses procedural Three.js geometry in `src/outer/studio/`. Editing these sources updates both the live scene and the offline visibility pass.

## Where to make changes

- `shell.ts`, `garden.ts` and `collection.ts` build the architecture, window view, shelves and photo wall. The back wall is at z = −6.5 m. The window wall is at x = −2.65 m. Y is up.
- `workbench.ts`, `objects.ts`, `chair.ts` and `display.ts` build the furniture and desk objects. The work surface is at y = 0.92 m. Keep the screen dimensions and its centre in `display.ts` consistent with the bezel.
- `materials.ts` uses the linear walnut and limewash WebPs in `public/textures/studio/` as source maps. Red supplies relief and green modulates roughness. Metal and ceramic microtextures are generated from a fixed seed. `prepare.ts` maps the wood grain and batches static meshes. Preserve the hit targets and animated parts when batching.
- `EntryDoor.ts` draws the moving door and masks the opening. The native desktop is a single same-origin iframe behind the transparent WebGL screen. Its projection is updated in `monitor.ts`. Check both masks when changing the door or camera path. The fallback door and share image in `public/images/studio-*` are browser captures.
- `v2/framing.ts` defines the room and seven detail views. Check portrait and landscape poses together. Compact screens use the native viewport with safe-area insets. Return and expand live in the embedded OS toolbar. The room has no persistent controls. Keyboard equivalents in `RoomChrome.ts` appear only when focused.
- On compact screens, `moveMonitor` moves the camera until the glass covers the viewport. The wallpaper in `src/shared/wallpaper.css` covers the single iframe while its layout changes. Keep the 44% horizontal anchor in `Monitor.pose` aligned with the wallpaper and check both directions, including Back during the move.
- `studio.ts` and `atmosphere.ts` control day and night, the window shadows and suspended particles. The static shadow maps and prefiltered environment are reused. Changes to a shadow caster or light position require refreshing the shadow map.
- `hands.ts` captures the initial object on pointer-down and owns touch, rotary, orbit and pinch gestures. `prints.ts` moves mounted photographs into a temporary foreground. `photographs.ts`, `keepsake.ts` and `paper.ts` provide the image metadata, paper, frame and backs. Preserve the mount names when rebatching. `journal.ts` draws directly from the existing project records.
- `sound.ts` handles optional ambient and input sounds independently. `src/shared/cafe.ts` owns one media element and the album state. Before starting the iframe, the outer scene publishes that player as `window.jerryCafe`. The same-origin OS acquires it via `DesktopAudio.ts`. The standalone OS creates its own player. `radio.ts` and Music Disk control that same element, including track, playhead, pause, volume, mute and repeat.
- Closing Music Disk or shutting down the OS pauses the music and retains its playhead. Minimizing it or leaving the monitor keeps playing. Returning to the tuner respects a deliberate pause. The first physical radio gesture can start playback. The room never starts music on load.

## Keyboard and touch

Press Tab to cycle through objects. Enter opens the monitor or flips the held print. Keys 1–4 pick up photos. L changes the light and M toggles room effects. R approaches the radio, Space toggles music, and the arrow keys change songs and volume at the tuner. Escape returns to the previous view. With a pointer, tap outside a close-up or swipe down to step back. The browser Back action also dismisses a print or detail view.

## Rebuild contact shading

The generated outputs are versioned. A normal Vite build needs no compiler or Python. After moving furniture, changing mesh topology, or changing the walls or shelves, run the following from the project root with npm dependencies installed.

```sh
node scripts/bake-studio.mjs 1024
npm run test:room
npm run typecheck
npm run build
```

The baker was tested with Node 22, clang++ with C++17 support and Python 3 with Pillow and WebP support. Set `CXX` to select a different compiler. The script bundles the production mesh builders, runs the C++ ray tracer in a temporary directory and removes intermediate files on exit. Use fewer samples for previews and restore 1024 for release.

Commit both `public/textures/studio/occlusion.webp` and `src/outer/studio/contact.generated.json` with the geometry. The former packs 15 planar receivers into a 2048² atlas. The latter stores visibility at mesh vertices using up to 160 directions per vertex. If a receiver moves, adjust its plane, extent and padded rectangle in `occlusion.ts`. The framing test checks the contact layout hashes. Visually check the floor, desktop, shelf corners and object bases as well.

## Browser regression check

Run `npm run preview` after building. The optional browser test uses Playwright from the developer environment and a locally installed Chrome. To keep this dependency outside the project, install it into a separate tools prefix once.

```sh
npm install --prefix "$HOME/.local/room-tools" playwright
export NODE_PATH="$HOME/.local/room-tools/node_modules"
node scripts/test-studio-browser.mjs http://127.0.0.1:4173/
```

For WebKit, install the matching browser with the Playwright CLI and set `BROWSER=webkit`. The script opens the door, lifts and flips a photograph, opens the journal, toggles the lamp and uses the radio. It clicks the projected display and verifies media element identity, playhead continuity, automatic advance, muting, volume, rotation, minimizing, closing and returning to the radio. It checks for page, console, HTTP and WebGL errors. Pass the live URL as the argument to repeat after deployment.

Also check the seven detail views, orbit, day and night, `/os/`, app links, keyboard navigation, reduced motion and the static entry with WebGL disabled. Measure animation frames without screenshots or video recording. The settled room limits WebGL work to about 30 Hz. The still door and focused desktop can skip WebGL frames entirely.

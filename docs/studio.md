# Maintaining the studio

The live entry point is `src/outer/v2/SpatialPortfolio.ts`. The original Blender door, GLBs and their baking notes document the earlier room. The new room uses procedural Three.js geometry in `src/outer/studio/`. Editing these sources updates both the live scene and the offline visibility pass.

## Where to make changes

- `shell.ts`, `garden.ts` and `collection.ts` build the architecture, window view, shelves and photo wall. The back wall is at z = −6.5 m. The window wall is at x = −2.65 m. Y is up.
- `workbench.ts`, `objects.ts`, `chair.ts` and `display.ts` build the furniture and desk objects. The work surface is at y = 0.92 m. Keep the screen dimensions and its centre in `display.ts` consistent with the bezel.
- `foliage.ts` grows both pothos plants from seeded curves. Each blade has a shaped midrib and a curled edge. Its two shared texture maps store colour and vein relief. The PothosLeaf material receives filtered window light in `atmosphere.ts`. Rebake after editing stems, leaves or their placement.
- `materials.ts` uses the linear walnut and limewash WebPs in `public/textures/studio/` as source maps. Red supplies relief and green modulates roughness. Brushed metal, paint and ceramic glaze use small, shared tiles generated from fixed seeds. `prepare.ts` projects a continuous grain field through each walnut board before batching. Keep duplicate vertices on adjacent bevels at the same UV. The leather seat and desk pad share a single height and roughness tile from `workbench.ts`. Preserve the hit targets and animated parts when batching.
- `EntryDoor.ts` draws the moving door and masks the opening. The native desktop is a single same-origin iframe behind the transparent WebGL screen. Its projection is updated in `monitor.ts`. Check both masks when changing the door or camera path. The fallback door and share image in `public/images/studio-*` are browser captures.
- `v2/framing.ts` defines the room and seven detail views. The room has no persistent controls. Keyboard equivalents in `RoomChrome.ts` appear only when focused.
- `monitorFit` sets the bounds for both the camera and the live 16∶9 desktop. Compact screens keep the bezel visible in portrait and landscape. Approaching or leaving the monitor never replaces or resizes the iframe. Rotation updates its dimensions in place. Check both directions with normal and reduced motion.
- `monitor.ts` applies `html.in-monitor` only to the compact embedded OS. `src/os/monitor-shell.css` fits two rows of icons, the Dock and a shared window and system bar inside the display. Keep app-specific touch styles scoped to that class. The standalone `/os/` layout is independent. Keep the clock at the same right inset throughout camera travel. The left JianweiOS menu contains the room commands.
- `src/os/theme.css` defines the shared semantic colours for JianweiOS. The embedded desktop tracks the same day-to-evening value as the room lights through `--os-dusk`. Reapply the value when the iframe becomes ready so a night selected at the door stays dark. Standalone `/os/` follows the browser appearance. Reserve backdrop blur for the Dock and system bar. During entry, `html.through-door` suspends blur because Chromium can drop the wallpaper while the projected iframe is clipped by the moving door polygon. Restore blur after the mask is cleared. Both have solid fallbacks for reduced transparency and increased contrast. Keep focus and selection visible without relying on colour alone.
- Test the iframe at its projected size. At 390 × 844, the display is about 370 × 208 CSS pixels. A 45 pixel control allows for the fractional width of the bezel projection. Narrow cells switch to short captions while keeping full accessible names. With large text in a narrow display, scroll the two-column file list vertically and the Dock horizontally.
- In the room, `display.ts` projects a reflected sightline onto the west wall using the bay positions, arch and pane spacing from `shell.ts` and the canopy mask from `atmosphere.ts`. The optical tilt affects only the reflection. Keep the projected desktop aligned with the flat bezel. Fade the reflection with both camera distance and focus progress, since phones can stay far from the screen at full focus. Inside the live iframe, `src/os/monitor-glass.css` adds a recessed rim and faint daylight or lamplight at the edges. `syncWindowLight` coordinates both layers with camera distance and time of day. Keep the centre clear and suppress reflections when viewing a photo or PDF. Expanded reading mode and the standalone OS omit the glass layer.
- `studio.ts` and `atmosphere.ts` control day and night, the window shadows and suspended particles. The static shadow maps and prefiltered environment are reused. The window highlights follow the reflected sightline on polished surfaces. The sun filter uses a 5×5 kernel on desktop and 3×3 on compact screens. Keep its radius equal to the half-width in texels to avoid steps at the sample boundaries. Changes to a shadow caster or light position require refreshing the shadow map.
- `hands.ts` captures the initial object on pointer-down and owns touch, rotary, orbit and pinch gestures. `prints.ts` moves the room mesh with the foreground print while the two lighting setups blend. The vertex shader samples the original mounting position for the window pattern. Apply blur and paper bending only after the blend to keep edges aligned. Use the same aperture and trim from `photographs.ts` in both renderers. `photographs.ts`, `keepsake.ts` and `paper.ts` provide the image metadata, paper, frame and backs. Preserve the mount names when rebatching. `journal.ts` draws directly from the existing project records.
- `sound.ts` controls the room ambience, door and arrival chime. `src/os/components/os/useInputSounds.ts` handles mouse, keyboard and touch feedback inside the active desktop, including standalone `/os/`. The JianweiOS menu stores the input sound preference locally. Use `data-key-sound` on virtual keys for a single keystroke instead of a click.
- `src/shared/cafe.ts` owns one media element and the album state. Before starting the iframe, the outer scene publishes that player as `window.jerryCafe`. The same-origin OS acquires it via `DesktopAudio.ts`. The standalone OS creates its own player. `radio.ts` and Music Disk control that same element, including track, playhead, pause, volume, mute and repeat.
- Closing Music Disk or shutting down the OS pauses the music and retains its playhead. Minimizing it or leaving the monitor keeps playing. Returning to the tuner respects a deliberate pause. The first physical radio gesture can start playback. The room never starts music on load.

## Mouse, keyboard and touch

Hold the left mouse button and drag to look around. On release, the camera eases back to the desk over 820 ms and resumes following the pointer. You can start another drag or open an object during the return. With reduced motion enabled the return is immediate. Touch drags, pinch gestures and wheel zoom hold their view until you select the background or press Escape.

Press Tab to cycle through objects. Enter opens the monitor or flips the held print. Keys 1–4 pick up photos. L changes the light and M toggles room ambience. R approaches the radio, Space toggles music, and the arrow keys change songs and volume at the tuner. Escape returns to the previous view. With a pointer, tap outside a close-up or swipe down to step back. The browser Back action also dismisses a print or detail view. On the desktop, use Tab between controls and the arrow keys within the shortcuts, Dock, projects and open system menu. Escape returns focus to the menu button before leaving the monitor.

Click or tap anywhere outside the display, including the rim, or choose **Back to room** from the JianweiOS menu. On a computer the same menu has **Expand desktop** and **Fit to display**. Returning to the display restores the active app and its contents.

## Refresh the résumé preview

The touch reader loads two lossless page images on demand to support zoom and scrolling inside the monitor on WebKit. Open and Download still use the original PDF. After updating `public/resume.pdf`, regenerate both pages with Poppler and WebP tools and commit them with the PDF.

```sh
tmp=$(mktemp -d)
pdftoppm -r 180 -png public/resume.pdf "$tmp/resume"
for n in 1 2; do
  cwebp -quiet -z 6 "$tmp/resume-$n.png" -o "src/os/assets/resume/resume-$n.webp"
done
```

If the page count or dimensions change, update `ResumePdf` in `DesktopFiles.tsx` and the browser check.

## Rebuild contact shading

The generated outputs are versioned. A normal Vite build needs no compiler or Python. After moving furniture, changing mesh topology, or changing the walls or shelves, run the following from the project root with npm dependencies installed.

```sh
node scripts/bake-studio.mjs 1024
npm run test:room
npm run typecheck
npm run build
```

The baker was tested with Node 22, clang++ with C++17 support and Python 3 with Pillow and WebP support. Set `CXX` to select a different compiler. The script bundles the production mesh builders, runs the C++ ray tracer in a temporary directory and removes intermediate files on exit. Use fewer samples for previews and restore 1024 for release.

Commit both `public/textures/studio/occlusion.webp` and `src/outer/studio/contact.generated.json` with the geometry. The former packs 15 planar receivers into a 2048² atlas. The latter stores visibility at mesh vertices using up to 160 directions per vertex. If a receiver moves, adjust its plane, extent and padded rectangle in `occlusion.ts`. The framing test checks the contact layout hashes, the batched vertex attributes and the UV seams on the desk and monitor riser. Visually check the floor, desktop, shelf corners and object bases as well.

## Browser regression check

Run `npm run preview` after building. The browser tests use Playwright, pngjs and a locally installed Chrome. Install the optional dependencies in a separate tools prefix.

```sh
npm install --prefix "$HOME/.local/room-tools" playwright pngjs
export NODE_PATH="$HOME/.local/room-tools/node_modules"
node scripts/test-studio-browser.mjs http://127.0.0.1:4173/
node scripts/test-door-display.mjs http://127.0.0.1:4173/
```

The door test samples Chrome’s composited frames at the projected monitor centre on desktop and mobile. The studio test checks the theme with the browser preference opposite the room light, plus standalone appearance. To run the studio test in WebKit, install the matching browser with the Playwright CLI and set `BROWSER=webkit`. The script opens the door, samples WebGL alpha to track the window reflection across the monitor during a drag and checks that the camera returns to the desk and follows the pointer after release. It then checks the light transition as a photograph is lifted, flipped and returned, opens the journal, toggles the lamp and uses the radio. It clicks the projected display and verifies media element identity, playhead continuity, automatic advance, muting, volume, rotation, minimizing, closing and returning to the radio. It counts Web Audio starts for mouse presses, releases, typing, repeated keys and muted input. On mobile it also checks tap and virtual key sounds, all twelve apps, the résumé preview, the photo viewer, taps just outside the glass and project selection after re-entry. It checks for page, console, HTTP and WebGL errors. Pass the live URL as the argument to repeat after deployment.

Also check the seven detail views, orbit, day and night, `/os/`, app links, keyboard navigation, reduced motion and the static entry with WebGL disabled. Measure animation frames without screenshots or video recording. The settled room limits WebGL work to about 30 Hz. The still door and focused desktop can skip WebGL frames entirely.

# OpenVMap

Open-source video mapping / VJ tool. Map images, videos, text and live
[cables.gl](https://cables.gl) patches onto warped surfaces, and project the result
full-screen onto a second display.

![Projection mapping onto physical volumes](docs/banner.jpg)

Built with Tauri 2, React, TypeScript and PixiJS 8.

## Features

- **Media bin** — images (including SVG), video, audio and exported cables.gl patches; drag in from Finder or the OS file picker
- **Shapes** — rectangles and text blocks with 4-corner warp plus curved edge midpoints (Coons patch), ellipses, bezier polygons and colour line strokes
- **Per-shape source** — a media file or a solid colour, each with its own crop, opacity, blend mode and optional outline
- **Text** — font, size, alignment and colour, warped through the same corner-pin mesh so it maps onto a surface
- **Transform** — rotation and scale on any shape, by gizmo or by numeric field, without touching the underlying geometry
- **Effects** — per-shape glow, plus strobe, colour-slide, media-pan, rotation and ping-pong scale animations driven by the wall clock
- **Scenes** — build a set of scenes and crossfade between them live, with per-scene duration and easing
- **Audio** — per-scene audio tracks with volume and mute, played only on the output
- **Output window** — full-screen on any connected display, or a resizable external window

## Requirements

- Node.js 20+
- Rust stable (via [rustup](https://rustup.rs))
- Platform prerequisites listed in the [Tauri guide](https://tauri.app/start/prerequisites/)

## Development

```bash
npm install
npm run tauri dev
```

The app must run inside the Tauri shell. Opening the Vite dev server URL in a plain browser
will fail: the UI calls Tauri IPC (monitor enumeration, file drops, the asset protocol) that
only exists inside the app's webview.

## Other commands

```bash
npm test
```

```bash
npm run tauri build
```

## How it works

Shapes are stored in a fixed logical canvas (1920×1080 by default), not in screen pixels, so
the editor and the projector agree on geometry regardless of window size — each view
scale-to-fits that canvas and letterboxes the remainder.

The editor and the output are two separate Tauri windows with independent JavaScript
runtimes. The editor owns the state and broadcasts it over Tauri events; the output window
applies what it receives and renders without any chrome or handles. Editing a scene is
therefore decoupled from what is live: selecting a scene in the list only changes what you
are editing, and the "Go" button is what actually crossfades the projector to it.

Projects are saved as `.vmap`, plain indented JSON. Files written by older builds are
migrated forward on load, so missing fields get sensible defaults rather than crashing.

## Security note

Importing a cables.gl export runs that patch's JavaScript directly in the application page.
This is required in order to sample its canvas as a WebGL texture — an iframe's canvas cannot
be read cross-origin. Only import patches you trust.

## Licence

[MIT](LICENSE) © 2026 Nikos

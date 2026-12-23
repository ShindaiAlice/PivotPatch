# PivotPatch

**Line up a sprite animation by tracking one detail.** Box a belt buckle once, keep the scarf moving, and get a transparent sprite sheet, a before/after GIF or a runnable Godot 4 project.

[Open in your browser](https://shindaialice.github.io/PivotPatch/?lang=en) · [Download the offline HTML](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/PivotPatch.html) · [中文说明](README.zh-CN.md) · [Example Godot project](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/PivotPatch-demo.zip)

![Side by side, the original courier drifts while the corrected courier keeps both feet planted as the scarf and lantern move](docs/compare.gif)

A swinging lantern changes the full silhouette every frame. A small, distinctive patch on the body can stay still. PivotPatch uses the patch to measure translation and lets you correct individual frames by hand. The tool runs locally in one HTML file with no accounts, uploads or runtime dependencies.

## Try it in a minute

1. Open the editor. The demo starts aligned. **Undo** reveals the original drift.
2. Select frame **01**, choose **Track a detail**, and drag a small rectangle around the bright buckle on the right. Press **Play** to compare. For a jump, choose **Horizontal only** first.
3. Click a thumbnail to pause. Drag the sprite, set its pivot, or nudge with the arrow keys. Shift moves 8 pixels. Use the previous-frame overlay to check contact points.
4. **Export atlas** gives you a PNG, JSON, an animated PNG, a GIF or a ZIP for Godot. **Save project** stores editable positions and source pixels in a local `.pivot.json` file. Reopen it via **Import**. Save before closing the tab.

[Raw 8-column sheet](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/Moss.png) · [Corrected APNG](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/Moss-aligned.png) · [Full editor screenshot](docs/editor-en.png)

## Share a before/after GIF

The animation above came from **Export atlas → Compare GIF**. The two panels share a camera and a fixed horizon. The left uses the original positions and the right uses the edited pivots. It renders at 720 × 272 with the forest, independent of your zoom, onion skin and guides. Choose a row and a frame rate before exporting.

For just the corrected sprite, choose [Sprite GIF](https://github.com/ShindaiAlice/PivotPatch/releases/latest/download/Moss-aligned.gif). Each GIF uses one palette with up to 255 visible colors. Alpha below 128 becomes transparent and the remaining pixels become opaque. For partially transparent shadows or a richer palette, use **Animated PNG**. Both formats loop the selected animation locally. A single-frame selection still exports as a PNG atlas.

[View the comparison](docs/compare.gif) · [Watch the walkthrough in Chinese](https://github.com/ShindaiAlice/PivotPatch/releases/download/v0.2.0/PivotPatch-zh.mp4) · [GIF89a specification](https://www.w3.org/Graphics/GIF/spec-gif89a.txt)

## Bring your own art

- Drop a still PNG or WebP sheet. Set columns, rows, gap and outer margin. Cells must be equal whole-pixel rectangles. Separate image files are sorted numerically by name, so `run2` precedes `run10`.
- Keep **One animation per row** to edit each action separately. Choose a row in the timeline to restrict alignment and animated exports to that row. The atlas and Godot files always include all rows.
- The matcher samples up to 16 × 16 RGBA points, scoring translations within 72 pixels of the current estimate. Choose a detail that stays the same size, shape and color. It cannot estimate rotation, scaling or perspective. Repeats, low contrast and big changes may require manual work. Inspect every result.
- Uncertain frames retain their position and appear under **Review**. Transparent frames retain their place in the sequence. The output uses the union of all visible pixels and pivots, including faint edges.
- Up to 160 frames, 8,192 pixels per side, 16,777,216 pixels total for input and separately for the atlas, 128 MiB of input files. APNG export needs a browser with `CompressionStream`. Split animated inputs into stills before importing.

## Use the output

Unzip the download, import `project.godot` in Godot 4, and run the scene. To reuse the animations in an existing project, copy the `pivotpatch` folder into `res://`, assign `frames.tres` to an `AnimatedSprite2D`, disable **Centered** and set **Offset** to the negative pivot in the included instructions. Watch for an existing folder with the same name.

The JSON describes top-left pixel coordinates. `frames[i].x/y` locates the output cell, `drawOffset` places the original frame within it, and `pivot` is relative to the cell. Animation ranges are zero-based. Only the comparison GIF includes the forest. Guides and previous-frame overlays stay out of all exports.

## Develop and verify

Node.js 20+ is sufficient to build and run the unit tests.

```sh
node build.js
node --test
node build.js --check
```

For the browser smoke test, install `playwright-core` locally without saving it. Run `node scripts/smoke.cjs` with Edge installed or set `PP_BROWSER` to another installed Chromium channel. This writes sample outputs under `dist/`. To verify a ZIP, unpack it, copy `scripts/verify.gd` into that directory, and run these commands from there.

```sh
godot --headless --import
godot --headless --quit-after 8 --script res://verify.gd
```

Tested with Godot 4.5.1. A successful check prints `PASS` with the number of animations, frames and offset.

[MIT](LICENSE) covers the code and the original Moss demo artwork. Your imported art remains yours.

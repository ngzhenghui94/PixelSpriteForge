# Pixel Sprite Forge

Make pixel art game assets: characters, soldiers, vehicles, buildings, effects, tiles and item icons, with full animations.
Draw them by hand in the editor, or write a short sprite script and let `forge.js` turn it into sprite sheets, JSON, GIFs and an itch.io-ready pack.
No dependencies. Needs Node 20.15+ (it uses `zlib.crc32`).

## Quick start

```sh
node forge.js sprites/swordsman.js --out sprites/out    # a script in, sheets + GIFs + project file out
node server.js                                          # the editor, at http://127.0.0.1:8787
node test.js                                            # tests
```

## Three ways in

- **Editor** (`index.html`, `app.js`): layers, frames, tags, palettes, onion skin and a small test level that walks your sprite around. `node server.js` serves it on this computer only; `PORT` picks another port.
- **Sprite scripts** (`draw.js`): a JS file that exports `(kit, options) => sprite | sprite[]`. Free, repeatable, no AI image model. Examples in `sprites/` and `sprites/examples/`. The editor's **Generate** panel runs the ones listed in `presets.js` (`scripts`) with colour pickers and drop-downs for their options, and redraws as you change them.
- **Image models** (optional, costs money): `node forge.js --make "a knight" --out build` or the Generate panel's "Image model" tab. Needs `OPENROUTER_API_KEY`. The key stays on the server and never reaches the web page.

## Editor

**Generate → Hero Maker** starts with seven portraits. Use **Appearance**, **Gear** and **Colours** to change one part or shuffle a group. Choose **compact** for a tiny hero or **classic** for taller proportions. Pick a loop and drag the frame slider to hold a pose while you edit. Switch between the landscape and transparency grid with the button in the preview. Neither background is exported.

Click a pose in the preview strip or use the slider’s arrow keys to pause. **Open in editor** takes you straight to that frame with all 10 layers. Undo restores your previous sprite. Save the project to keep the layers, or export a flattened sprite sheet or GIF. Both builds use 64×64 frames.

**Generate → Samurai (Ronin)** draws a 120×84 fighter with a silver topknot and pleated hakama. Change the hair, robe, trousers, sash and skin colours independently.

**Generate → Chunky battle unit** draws an original 40×32 sprite locally. Mix a plume, hood, topknot or wizard hat with a sword, spear, bow, staff, axe, hammer, mace or trident. Use **Loop** to check idle, walk, attack, hurt or death before clicking the preview to edit all five animations.

```sh
node forge.js sprites/examples/chunky.js --set head=hood --set weapon=bow --out build
```

| | |
|---|---|
| Draw | Pencil (pixel-perfect: no doubled corners), eraser, fill (Shift recolours every pixel of that colour), shade (left lightens, right darkens), line, rectangle, ellipse; brush size, dither, mirror. Right-click uses the secondary colour, Alt-click picks one. |
| Select | Box, lasso and magic wand (Shift: every pixel of that colour), invert, move, cut/copy/paste, arrow keys nudge. Drawing, filling and shading stay inside the selection. |
| View | Pinch or Ctrl+wheel zooms at the pointer; hold Space, use the hand tool or the middle button to drag the view. Onion skin shows the frame before in red and the one after in blue. Tile repeats the preview 3 × 3 for seamless tiles. |
| Sprite menu | Canvas size with an anchor, trim, outline, replace a colour. Scale by whole numbers, rotate and flip work on the selection, or on the whole sprite when nothing is selected. |
| Palette menu | Shades of a colour, palette from the sprite, snap the sprite to the palette, reduce colours, load and save `.hex` (Lospec) and `.gpl` (GIMP) palettes. |
| Files | Opens projects, pictures, sprite sheets and animated GIFs. Exports PNG, sprite sheets (one row per tag, with JSON) and GIFs, or everything at once as a zip laid out like `forge.js --out`. Autosaves in the browser. |

Press `?` in the editor for every shortcut.

## forge.js

```sh
node forge.js <input> [outputs] [options]
node forge.js --pack DIR --title "Name"     # README, licence, cover picture and zip, ready to sell
```

Inputs: a sprite script (`.js`), an editor project (`.psf.json`), a text sprite (`.json`, or `-` for stdin), or `--make "words"`.
Outputs: `--out DIR` (everything), or one of `--sheet`, `--data`, `--gif`, `--project`, `--text`, `--look`.
Script options pass through `--set key=value`, e.g. `--set dirs=4`.

Run `node forge.js --help` for the full usage, including the text sprite format and the image model options.

## Drawing kit

| File | What it gives a script |
|------|------------------------|
| `draw.js` | Drawings, shapes, ramps, shading, outlines, palettes, sprites with tags |
| `rig.js` | A 3D skeleton posed once and drawn in 4 or 8 directions; built-in motions (walk, attack, death, shoot...) |
| `world.js` | Seamless textures, Wang tilesets, isometric blocks, parallax backgrounds |
| `ui.js` | Pixel font, panels, buttons in four states, bars, inventory slots |

`core.js` holds the pixel maths shared by the editor, the CLI and the tests. `presets.js` holds palettes (DB16, DB32, PICO-8, EDG32...) and generator presets.

## Packs

`packs/` holds finished asset packs. `packs-src/` holds the scripts that build them:

```sh
packs-src/wandering-blades/build.sh    # sprites into packs/wandering-blades, store pictures into packs/wandering-blades-store
```

## macOS app

```sh
./build-app.sh                         # build/Pixel Sprite Forge.app (needs Xcode command line tools)
NOTARIZE=1 ./build-app.sh              # Developer ID signing + notarization ("notary" Keychain profile)
ditto "build/Pixel Sprite Forge.app" "/Applications/Pixel Sprite Forge.app"
```

The app is a window around `server.js`, so Node must be installed.

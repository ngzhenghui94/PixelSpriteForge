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
- **Sprite scripts** (`draw.js`): a JS file that exports `(kit, options) => sprite | sprite[]`. Free, repeatable, no AI image model. Examples in `sprites/` and `sprites/examples/`.
- **Image models** (optional, costs money): `node forge.js --make "a knight" --out build` or the editor's Generate panel. Needs `OPENROUTER_API_KEY`. The key stays on the server and never reaches the web page.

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

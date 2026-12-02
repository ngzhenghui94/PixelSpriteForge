Tiny Battle Kit
===============

13 pixel art sprites.

EACH SPRITE HAS ITS OWN FOLDER
  <name>.png          sprite sheet: one row per animation, every frame the same size
  <name>.json         where each frame sits in the sheet, how long it shows (ms), and the animations ("tags", frames counted from 0)
  <name>.gif          all frames enlarged, to look at
  <name>-preview.png  the sheet enlarged
  strips/             one PNG strip per animation
  gifs/               one GIF per animation

THE ANCHOR
  "anchor" in the JSON is the point of a frame that stays put from frame to frame: the feet of a character,
  the middle of a vehicle or an effect. Put that point on the object's position in your game.
  Tags ending in a compass letter (walk_N, walk_SE, ...) are the same animation facing that way; S faces the viewer.

SPRITES
  archer        88x64 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  barracks      96x88 px, 2 frames: idle (2)
  explosion     48x48 px, 9 frames: explode (9)
  guard         88x64 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  items         24x24 px, 8 frames: potion (1), coin (1), sword (1), shield (1), key (1), gem (1), heart (1), chest (1)
  mage          88x64 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  rifleman      32x32 px, 112 frames: idle (2), walk (4), attack (3), death (5), each in 8 directions
  rocket-truck  72x60 px, 80 frames: idle (2), move (4), fire (4), each in 8 directions
  slime         88x64 px, 24 frames: idle (4), walk (6), attack (6), hurt (3), death (5)
  spearman      88x64 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  swordsman     88x64 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  tank          64x52 px, 64 frames: idle (1), move (3), fire (4), each in 8 directions
  terrain       32x32 px, 10 frames: grass (1), flowers (1), dirt (1), sand (1), stone (1), soil (1), water (4)

LICENCE
  See LICENSE.txt.

HOW THESE WERE MADE
  Drawn by sprite scripts with Pixel Sprite Forge. The scripts were written with the help of AI.

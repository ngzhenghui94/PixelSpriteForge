Wandering Blades
================

25 pixel art sprites.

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
  bandit            120x84 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  bat               88x72 px, 22 frames: idle (4), walk (4), attack (6), hurt (3), death (5)
  bg-ground         320x180 px, 1 frame
  bg-hills          320x180 px, 1 frame
  bg-sky            320x180 px, 1 frame
  ember-slime       88x64 px, 24 frames: idle (4), walk (6), attack (6), hurt (3), death (5)
  fx-arrow          32x9 px, 1 frame
  fx-bolt           48x24 px, 4 frames: fly (4)
  fx-dust           48x20 px, 5 frames: puff (5)
  fx-explosion      48x48 px, 9 frames: explode (9)
  fx-heal           40x56 px, 6 frames: heal (6)
  fx-hit            32x32 px, 4 frames: hit (4)
  fx-slash          64x64 px, 5 frames: slash (5)
  ghost             88x72 px, 22 frames: idle (4), walk (4), attack (6), hurt (3), death (5)
  golem             120x84 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  icons             24x24 px, 8 frames: potion (1), coin (1), sword (1), shield (1), key (1), gem (1), heart (1), chest (1)
  lancer            120x84 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  mushroom          88x64 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  ranger            120x84 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  ronin             120x84 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  sage              120x84 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  skeleton-archer   120x84 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  skeleton-warrior  120x84 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)
  slime             88x64 px, 24 frames: idle (4), walk (6), attack (6), hurt (3), death (5)
  twinblade         120x84 px, 25 frames: idle (4), walk (6), attack (6), hurt (3), death (6)

LICENCE
  See LICENSE.txt.

HOW THESE WERE MADE
  Drawn by sprite scripts with Pixel Sprite Forge. The scripts were written with the help of AI.

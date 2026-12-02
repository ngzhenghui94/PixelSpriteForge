'use strict';
// Presets for the generator and the palette picker, and the words they turn into. Loaded by index.html and by node (gen.js, test.js).
const Presets = {
  // The well-known palettes Aseprite offers under its palette "Presets" button. DB16 and DB32 are by Richard "DawnBringer" Fhager,
  // PICO-8 by Joseph White, EDG32 by ENDESGA Studios, ARNE16 by Arne Niklas Jansson, AAP-64 by Adigun A. Polack.
  palettes: {
    DB16: '#140c1c #442434 #30346d #4e4a4e #854c30 #346524 #d04648 #757161 #597dce #d27d2c #8595a1 #6daa2c #d2aa99 #6dc2ca #dad45e #deeed6'.split(' '),
    DB32: '#000000 #222034 #45283c #663931 #8f563b #df7126 #d9a066 #eec39a #fbf236 #99e550 #6abe30 #37946e #4b692f #524b24 #323c39 #3f3f74 #306082 #5b6ee1 #639bff #5fcde4 #cbdbfc #ffffff #9badb7 #847e87 #696a6a #595652 #76428a #ac3232 #d95763 #d77bba #8f974a #8a6f30'.split(' '),
    'PICO-8': '#000000 #1d2b53 #7e2553 #008751 #ab5236 #5f574f #c2c3c7 #fff1e8 #ff004d #ffa300 #ffec27 #00e436 #29adff #83769c #ff77a8 #ffccaa'.split(' '),
    EDG32: '#be4a2f #d87644 #ead4aa #e4a672 #b86f50 #743f39 #3f2832 #9e2835 #e43b44 #f77622 #feae34 #fee761 #63c74d #3e8948 #265c42 #193c3e #124e89 #0095e9 #2ce8f5 #ffffff #c0cbdc #8b9bb4 #5a6988 #3a4466 #262b44 #ff0044 #181425 #68386c #b55088 #f6757a #e8b796 #c28569'.split(' '),
    ARNE16: '#000000 #9d9d9d #ffffff #be2633 #e06f8b #493c2b #a46422 #eb8931 #f7e26b #2f484e #44891a #a3ce27 #1b2632 #005784 #31a2f2 #b2dcef'.split(' '),
    'AAP-64': '#060608 #141013 #3b1725 #73172d #b4202a #df3e23 #fa6a0a #f9a31b #ffd541 #fffc40 #d6f264 #9cdb43 #59c135 #14a02e #1a7a3e #24523b #122020 #143464 #285cc4 #249fde #20d6c7 #a6fcdb #ffffff #fef3c0 #fad6b8 #f5a097 #e86a73 #bc4a9b #793a80 #403353 #242234 #221c1a #322b28 #71413b #bb7547 #dba463 #f4d29c #dae0ea #b3b9d1 #8b93af #6d758d #4a5462 #333941 #422433 #5b3138 #8e5252 #ba756a #e9b5a3 #e3e6ff #b9bffb #849be4 #588dbe #477d85 #23674e #328464 #5daf8d #92dcba #cdf7e2 #e4d2aa #c7b08b #a08662 #796755 #5a4e44 #423934'.split(' '),
    'Game Boy': '#9bbc0f #8bac0f #306230 #0f380f'.split(' '),
    NES: '#000000 #797979 #a2a2a2 #305182 #4192c3 #61d3e3 #a2fff3 #306141 #49a269 #71e392 #a2ffcb #386d00 #49aa10 #71f341 #a2f3a2 #386900 #51a200 #9aeb00 #cbf382 #495900 #8a8a00 #ebd320 #fff392 #794100 #c37100 #ffa200 #ffdba2 #a23000 #e35100 #ff7930 #ffcbba #b21030 #db4161 #ff61b2 #ffbaeb #9a2079 #db41c3 #f361ff #e3b2ff #6110a2 #9241f3 #a271ff #c3b2ff #2800ba #4141ff #5182ff #a2baff #2000b2 #4161fb #61a2ff #92d3ff #b2b2b2 #ebebeb #ffffff'.split(' '),
  },
  // What to make. "prompt" goes to the image model with {what} swapped for the user's words, and "game" names the kind of game it should look like.
  // "size" (longest side in pixels), "view", "dirs" (how many directions) and "anims" are only the starting choices. "cut" removes the background and crops to the subject.
  // "anchor" is the point that stays put from frame to frame: the feet unless it says centre. "animated" subjects are drawn by the animation model in one go.
  subjects: {
    Character: { example: 'a wandering swordsman with a katana, weathered navy armour, a tattered crimson scarf and silver hair', size: 96, view: 'Three-quarter', cut: true, anims: 'idle walk attack hurt death', prompt: 'sprite of {what}, lean heroic proportions, battle-ready stance, whole body from head to feet' },
    Battler: { example: 'a spearman general in dark lamellar armour with a red cape and a plumed helmet', size: 64, view: 'Side', cut: true, anims: 'idle walk attack hurt death', game: 'side-view tactics battler', prompt: 'battle unit sprite of {what}, chibi proportions with a large head and a compact body, battle-ready stance, whole body from head to feet' },
    Creature: { example: 'a horned forest beast with mossy fur and glowing amber eyes', size: 48, view: 'Three-quarter', cut: true, anims: 'idle walk attack death', prompt: 'enemy creature sprite of {what}, whole body, ready to attack' },
    'Top-down hero': { example: 'a young farmer in a straw hat and blue overalls', size: 32, view: 'Overhead', dirs: 4, cut: true, anims: 'idle walk', game: 'farming and adventure RPG', prompt: 'map character sprite of {what}, compact proportions, standing upright, whole body from head to feet' },
    'RTS soldier': { example: 'a rifleman in a green helmet and camouflage uniform holding an assault rifle', size: 32, view: 'Overhead', dirs: 8, cut: true, anims: 'idle walk attack death', game: 'real-time strategy game', prompt: 'infantry unit sprite of {what}, a small whole-body figure from helmet to boots' },
    'RTS vehicle': { example: 'a battle tank with olive green armour, a long cannon and a red star marking', size: 64, view: 'Overhead', dirs: 8, cut: true, anchor: 'centre', anims: 'move fire', game: 'real-time strategy game', prompt: 'vehicle unit sprite of {what}' },
    'RTS building': { example: 'a military barracks with sandbags, a flag and a radio mast', size: 128, view: 'Overhead', cut: true, game: 'real-time strategy game', prompt: 'base building sprite of {what}' },
    Effect: { example: 'a fiery explosion: a bright flash, an expanding orange fireball, then dark smoke that thins out and vanishes', size: 64, view: 'Front', cut: true, anchor: 'centre', animated: { frames: 8, ms: 70 }, bg: 'black', tol: 48, prompt: 'visual effect of {what}' },
    Item: { example: 'a glowing blue health potion in a corked glass flask', size: 32, view: 'Front', cut: true, prompt: 'inventory item icon of {what}' },
    Prop: { example: 'a wooden treasure chest with iron bands', size: 48, view: 'Overhead', cut: true, prompt: 'scenery object sprite of {what}' },
    Building: { example: 'a small stone cottage with a thatched roof', size: 96, view: 'Overhead', cut: true, prompt: 'map building sprite of {what}' },
    Portrait: { example: 'an old wizard with a long white beard', size: 64, view: 'Front', cut: true, prompt: 'character portrait of {what}, head and shoulders only' },
    Tile: { example: 'grass with a few small flowers', size: 32, view: 'Top-down', cut: false, prompt: 'seamless ground texture tile of {what}, filling the whole picture from edge to edge' },
  },
  // The first choice in each list below is the default. Plain "flat, two-tone" wording came out looking cheap; the detailed wording is the look to beat.
  views: {
    'Three-quarter': 'Three-quarter view facing right',
    Side: 'Side view facing right',
    Front: 'Front view facing the camera',
    Overhead: 'Seen from above at an angle, as in a classic 16-bit RPG map',
    'Top-down': 'Seen straight from above',
  },
  shadings: {
    Detailed: 'Rich shading with 4 to 5 tones per material, hue-shifted shadows toward purple, warm rim light on one side, small dithered transitions, crisp specular highlights',
    Simple: 'Simple two-tone cel shading',
    Flat: 'Flat colours with no shading',
  },
  outlines: {
    'Coloured outline': 'dark selective outline instead of pure black',
    'Black outline': 'bold black outline around the subject',
    'No outline': 'no outline',
  },
  // Directions a sprite can face. Only the east half is drawn: W, NW and SW are E, NE and SE mirrored.
  // The first picture faces "first", because the others are turned from it and a three-quarter look shows the most of a design.
  directions: { 1: { all: [''], first: '' }, 4: { all: ['S', 'E', 'N', 'W'], first: 'S' }, 8: { all: ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], first: 'SE' } },
  facings: {
    S: 'facing the bottom of the picture, toward the viewer',
    SE: 'facing the bottom right corner of the picture',
    E: 'facing the right edge of the picture, seen side-on',
    NE: 'facing the top right corner of the picture, with its back partly showing',
    N: 'facing the top of the picture, away from the viewer, seen from behind',
  },
  // Animations. "about" goes to the animation model, "ms" is how long each frame shows. Anything else can be asked for as name=what happens.
  animations: {
    idle: { frames: 4, ms: 180, about: 'a calm looping idle: gentle breathing and small movements, staying in place' },
    walk: { frames: 6, ms: 110, about: 'a looping walk cycle, walking in place' },
    run: { frames: 6, ms: 80, about: 'a looping run cycle, running in place' },
    attack: { frames: 6, ms: 80, about: 'one fast attack with its weapon: wind up, strike, follow through, then back to the starting stance' },
    cast: { frames: 6, ms: 100, about: 'casting a spell: gathering power, releasing it forward, then back to the starting stance' },
    hurt: { frames: 4, ms: 90, about: 'taking a hit: flinching backward in pain, then recovering to the starting stance' },
    death: { frames: 6, ms: 130, about: 'defeated: staggering, falling down and ending lying still on the ground' },
    move: { frames: 4, ms: 90, about: 'a looping drive cycle: tracks or wheels turning and the body shaking slightly, staying in place' },
    fire: { frames: 4, ms: 70, about: 'firing its main weapon once: a muzzle flash, recoil, then back to rest' },
  },

  // ---- the words sent to the image models. o: { subject, what, size, view, shading, outline, colours (0 = any), cut, dirs, style } ----
  sharp: 'Every pixel sharp and grid-aligned, no blur, no anti-aliasing, no smooth gradients',
  alone(s) { return `Single subject, centred, whole subject in frame, plain solid ${s.bg || 'white'} background, no ground, no shadow, no text`; },
  prompt(o) { // the first picture of a sprite
    const s = this.subjects[o.subject], many = o.dirs > 1, view = many && !['Overhead', 'Top-down'].includes(o.view) ? 'Overhead' : o.view; // a sprite that turns needs a camera that does not
    const head = `High-detail pixel art ${s.animated ? 'animation: ' : ''}${s.prompt.replace('{what}', () => o.what)}, ${o.size}x${o.size} sprite scaled up, in the style of a polished 32-bit era ${s.game || 'action RPG'}`;
    const rest = s.animated ? [this.sharp, `The effect stays centred in the picture. Plain solid ${s.bg || 'white'} background, no ground, no text`]
      : [this.views[view] + (many ? `, with the subject ${this.facings[this.directions[o.dirs].first]}` : ''), `${this.shadings[o.shading]}, ${this.outlines[o.outline]}`,
        `Muted moody palette${o.colours ? ` of about ${o.colours} colours` : ''} with one strong accent colour`, this.sharp, o.cut ? this.alone(s) : 'No text'];
    return [head, ...rest, o.style, o.styled && 'Match the art style, palette and level of detail of the reference picture, but draw this new subject, not the one in the reference'].filter(Boolean).join('. ') + '.';
  },
  turn(o, dir) { // the same sprite facing another way, drawn from the first picture
    return `The exact same pixel art sprite as in the reference picture (${o.what}): same design, same colours, same proportions, same pixel art style and same size, seen from the same camera angle, but turned so that it is ${this.facings[dir]}. ${this.sharp}. ${this.alone(this.subjects[o.subject])}.`;
  },
  animate(o, about) { // the same sprite moving, drawn from its still picture
    const s = this.subjects[o.subject];
    return `Animate the exact pixel art sprite in the reference picture (${o.what}): ${about}. The first frame is the pose from the reference picture. Keep the same design, colours, proportions, size, facing direction and pixel art style in every frame. The subject stays in the same place in the picture${s.anchor ? '' : ', feet on the same line'}. Every pixel sharp, no blur. Plain solid ${s.bg || 'white'} background, no ground, no shadow, no text.`;
  },
};
if (typeof module !== 'undefined') module.exports = Presets;

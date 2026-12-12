'use strict';
// One character pixel per grid square, including the outline. The boots share a baseline in every pose.
module.exports = ({ sprite, mix }, o = {}) => {
  const { name = 'vanguard', head = 'plume', weapon = 'sword', skin = '#ffe3be', armour = '#5589a5', scarf = '#e44a3d', hair = '#493443' } = o;
  const ink = '#251d29', white = '#fff9e7', gold = '#ffca60', steel = '#94b6c5', wood = '#a36746';
  const colours = {
    k: ink, w: white, g: gold, o: '#bd7139', t: wood, m: steel,
    s: skin, b: mix(skin, '#b44932', 0.36), h: hair, H: mix(hair, '#e3a788', 0.32),
    a: armour, d: mix(armour, ink, 0.52), l: mix(armour, '#d9fffb', 0.55),
    r: scarf, f: mix(scarf, '#511635', 0.45), p: mix(scarf, '#fff3a5', 0.42),
  };
  // All hats meet the same brow line; a silhouette change doesn't move the eyes or the hands.
  const hats = {
    plume: [
      '..rrrpppr', '.rrrffffrr', '.rf....ogg', '......daaaaad', '....daalllaaaad',
      '...daallaaaaaaad', '...daaaaaaaalaad', '..ddaaaaaaaagaad', '..dddaaaaaagogad',
      '..doogggggggggggo', '..daddkkkkkkkkkk', '...daog',
    ],
    hood: [
      '...d..........d', '...ad........da', '...aldaaaaadlaa', '...arlalllaalra', '...daaaaaaaaaad',
      '..daaaaaaaaaaaad', '..daaaaaagaaaaad', '..daaaadgggdaaad', '..daadkkkokkkdad',
      '..dadkhhhkkhhkkd', '..dadkhh....h..d', '...daok........d',
    ],
    knot: [
      '...HHhh', '..HHhhhh', '..hhhhhh', '...googhhhhh', '....hhHHHHhhhh', '...hhHHHHhhhhhh',
      '..hhhHHhhhhhhhhh', '..hhhhhhhhhhhhhh', '..hhhhhhhkkhhhhh', '..hhhhhkk..khhkh',
      '..hhhhk.....k', '...hhhk',
    ],
    wizard: [
      '....dlaaaaa', '...dladaaaaa', '...da.daaaaaa', '...g.ddaaaaaa', '.....daaaaaaaa',
      '....ddaaaaaawa', '....drrrrrrgggr', '..daaooooooogaaa', '.dalllaaaaaaaaaaad',
      'ddaaaaaaaaaaaaddddd', '..ddkkkkkkkkkkkkk', '...dhhh',
    ],
  };
  const mace = ['...w', '.w.m.w', '..wmm', 'wmwgamw', '..mad', '.m.d.m', '...m'];
  const heavy = {
    axe: {
      raised: ['.....w', '....gmw', '.mmggmmw', '.ddogamw', '....aamw', '.....mw', '.....w'],
      swung: ['..mm', '..md', '.gggo', '.maaam', 'wmmmmmw', '.wwwww'],
    },
    hammer: {
      raised: ['ww...ww', 'wmwwwmm', 'wmagmad', 'wmaoadm', 'mmddddd', 'md...md'],
      swung: ['wwwww', 'wmmmd', '.mad', '.ggo', '.mad', 'wmmmd', 'mmddd'],
    },
    mace: { raised: mace, swung: mace },
  };
  const dropped = {
    sword: ['...g', 'ttogwwwwwwww', '...gmmmmmm'],
    bow: ['tmmmmmmmmmt', '.g.......g', '..ttogott'],
    staff: ['............pg', 'tttttttttttgrwp', '............fg'],
    spear: ['................w', 'tttttttttttttrgwwww', '.............fomm'],
    trident: ['..............ggggw', '.............go', 'ttttttttttttrgoggggw', '.............go', '..............oooom'],
  };
  if (!Object.hasOwn(hats, head)) throw new Error(`Unknown head: ${head}`);
  if (typeof weapon !== 'string' || !(Object.hasOwn(dropped, weapon) || Object.hasOwn(heavy, weapon))) throw new Error(`Unknown weapon: ${weapon}`);
  const club = heavy[weapon];
  const x0 = 17, floor = 28, s = sprite({ name, w: 40, h: 32, anchor: [x0, floor] });
  function figure(a, { dx = 0, bob = 0, step = 0, lift = 0, wind = 0, blink = false, strike = 0, down = false } = {}) {
    const x = x0 + dx, y = floor - 8 + bob, stamp = (rows, u, v) => a.stamp(rows, x + u, y + v, colours);
    const swing = strike === 2, hit = strike === 3 || strike === 4;
    // Trailing scarf, boots, tunic and far fist. Only the upper body follows the breathing cycle.
    stamp(wind ? ['..prrrrrr', 'rrrfffrrr', '.ff...ff'] : ['.....rrr', '..prrrff', '.rrff', 'ff'], -11 - wind, 1 - wind);
    if (!down) {
      a.stamp(['ddd', 'httt'], x0 + 1 + step, floor - 2 - Math.max(0, lift), colours);
      a.stamp(['ddd', 'httt'], x0 - 4 - step, floor - 2 + Math.min(0, lift), colours);
    }
    stamp(['..dddddd', '.daaaalaak', 'daallaaaaks', 'ddaaaaaaakb', '.dhhhgghh', '.daaadgad'], -5, 0);
    stamp(['....hhhhhhhh', '..hhhhhhhhhhhk', '.hhhhhhhhhhhhh', 'hhhhhhhhhhhhhh', 'hhhhhhhhhhhhhh', 'hhhhbbbbbbbbbb', 'hhhbssssssssss', 'hhbbssssssssss', '.hhbssssssssss', '.hhhbssssssssb', '..hhhbbbbbbbb'], -6, -11);
    stamp(hats[head], -9, -16);
    for (const u of [0, 5]) a.rect(x + u, y - 4, blink ? 2 : 1, blink ? 1 : 2, ink);
    stamp(['.frrrrrrrp', 'frppprrrr', '.fffffff'], -5, -1);

    // Poses are snapped to the grid: wind up, extend, follow through, recover.
    const hand = (u, v) => stamp(['.kk.', 'kssk', 'kbsk', '.kk.'], u - 1, v - 1);
    if (down) {
      hand(0, 3);
    } else if (weapon === 'bow') {
      const u = hit || swing ? 9 : 8, pull = swing ? -2 : hit ? 2 : 1;
      stamp(['t', '.g', '..t', '..t', '...o', '...g', '...o', '..t', '..t', '.g', 't'], u, -3);
      for (const v of [-3, 7]) a.line(x + u, y + v, x + pull, y + 2, steel);
      if (!hit) a.line(x + pull, y + 2, x + pull + 13, y + 2, wood).px(x + pull + 14, y + 2, white);
      stamp(['aaaaa', 'ddddd'], u - 4, 2);
      hand(u + 1, 2); hand(pull, 2);
    } else if (weapon === 'staff') {
      const u = hit ? 11 : swing ? 8 : 9;
      a.line(x + u - 4, y + 6, x + u, y - 4, wood);
      stamp(['..p', '.pwr', 'gprrg', 'ogfgo', '.ogo'], u - 2, -8);
      hand(u - 3, 2);
    } else if (weapon === 'spear' || weapon === 'trident') {
      const u = hit ? 6 : swing ? -2 : 2, v = hit ? 2 : swing ? 1 : -1;
      a.line(x + u - 10, y + 4, x + u + 7, y + v, wood);
      if (weapon === 'trident') stamp(['..ggggw', '.go', 'rgoggggw', '.oo', '..oooom'], u + (hit ? 4 : 7), v - 2);
      else stamp(['..w', 'rgwwww', 'foomm', '..m'], u + 6, v - 1);
      hand(u - 2, 3); hand(u + 3, hit ? 2 : 1);
    } else if (club) {
      const back = swing || strike === 1, grip = back ? -8 : 5;
      const u = hit ? 13 : back ? -10 : 12, v = hit ? strike - 1 : swing ? -7 : -4;
      a.line(x + grip, y + 2, x + u, y + v, wood, 2);
      if (hit) stamp(club.swung, u - (weapon === 'hammer' ? 2 : 3), v - 3);
      else stamp(club.raised, u - 3, v - 3);
      hand(grip, 2);
    } else {
      if (swing || strike === 1) {
        stamp(['..w', '..wm', '..wm', '..wm', '..wm', '..wm', '..wm', '.gggg', '..o'], -9, -7);
        hand(-7, 2);
      } else if (hit) {
        stamp(['.g', '.g', 'ogwwwwwwwww', '.gmmmmmmm', '.g'], 5, 0);
        hand(4, 2);
      } else {
        stamp(['..g', '.go', 'ogww', 'g.mmww', '....mmww', '......mmww', '........mmw'], 0, 0);
        hand(0, 2);
      }
    }
    stamp(['.lll', 'laaag', 'daaao', '.ddd'], -6, 1);
    return a;
  }
  function draw(a, pose = {}) {
    figure(a, pose).outline(ink);
    const i = pose.strike;
    if (i !== 3 && i !== 4) return;
    const x = x0 + pose.dx, y = floor - 6 + pose.bob;
    if (weapon === 'sword' || weapon === 'axe') {
      const arc = ['www', '..www', '...ggww', '.....ggw', '......ggw', '.......ggw', '........gw', '........ggw', '.........gw', '.........gw', '.........ww', '.........w', '........w'];
      a.stamp(i === 3 ? arc : arc.slice(7), x + 6, y - (i === 3 ? 10 : 3), colours);
    } else if (club) {
      a.stamp(i === 3 ? ['..w', '.g', '', '..ww', '', '.g', '..w'] : ['.g', '', '', '', '.w'], x + 15, y - 3, colours);
    } else if (weapon === 'staff') {
      a.stamp(['..w', '.pwp', 'wwwww', '.pwp', '..w'], x + (i === 3 ? 11 : 14), y - 10, colours);
    } else if (weapon === 'trident') {
      a.stamp(['.w', 'w', '', '', '', 'w', '.w'], x + (i === 3 ? 15 : 17), y - 3, colours);
    } else {
      a.stamp(['...w', 'wwwww', '...w'], x + (i === 3 ? 12 : 14), y - 1, colours);
    }
  }
  s.anim('idle', 4, [450, 160, 360, 90], (a, t, i) => draw(a, { bob: i === 1 || i === 2 ? 1 : 0, wind: i >> 1, blink: i === 3 }));
  s.anim('walk', 6, 100, (a, t, i) => draw(a, { step: [2, 1, -1, -2, -1, 1][i], lift: [0, 1, 2, 0, -1, -2][i], bob: i % 3 ? 0 : 1, wind: i % 2 }));
  s.anim('attack', 6, [90, 90, 130, 60, 80, 140], (a, t, i) => draw(a, { strike: i, dx: [0, -1, -2, 3, 2, 1][i], bob: [0, 1, 0, 1, 1, 0][i], step: [0, 0, 1, 2, 2, 1][i], wind: i >= 2 ? 1 : 0 }));
  s.anim('hurt', 3, [70, 100, 140], (a, t, i) => {
    draw(a, { dx: [-1, -3, -1][i], blink: true, bob: 1 });
    if (!i) a.recolour(c => c === ink ? ink : white);
  });
  s.anim('death', 5, [120, 160, 90, 100, 480], (a, t, i) => {
    if (!i) return draw(a, { dx: -1, blink: true });
    // Drop the prop before the fall, so the figure lands on the ground rather than balancing on the tip.
    const fallen = figure(a.blank(), { down: true, blink: true });
    const tipped = i === 1 ? fallen : fallen.turn(30 * (i - 1), x0, 16, 2 * (i - 1));
    const bottom = Math.floor(tipped.data.findLastIndex(c => c) / a.w);
    a.draw(tipped, 0, floor - 1 - bottom);
    if (club) a.line(4, floor - 4, 13, floor - 4, wood, 2).stamp(club.swung, 11, floor - club.swung.length, colours);
    else a.stamp(dropped[weapon], 4, floor - dropped[weapon].length, colours);
    a.outline(ink);
  });
  return s;
};

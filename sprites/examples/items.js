'use strict';
// A page of inventory icons: potion, coin, sword, shield, key, gem, heart and chest. Run: node forge.js sprites/examples/items.js --out build
module.exports = ({ sprite, ramp, tone }, o = {}) => {
  const { name = 'items', size = 24, palette } = o, s = sprite({ w: size, h: size, name, cols: 4, palette }), c = size / 2, GOLD = ramp('#feae34', 5), STEEL = ramp('#c0cbdc', 4), WOOD = ramp('#b86f50', 4);
  const icon = (tag, fn) => s.anim(tag, 1, 200, a => { fn(a); a.outline(); });
  icon('potion', a => {
    a.ball(c, c + 4, 6.5, 6, ramp('#c0cbdc', 3)).ball(c, c + 5, 5.5, 4.5, ramp('#e43b44', 5)); // glass, then the drink inside it
    a.rect(c - 2, c - 6, 4, 5, '#c0cbdc').rect(c - 3, c - 7, 6, 2, STEEL[3]).rect(c - 2, c - 10, 4, 3, WOOD[2]).px(c - 3, c + 2, '#ffffff').px(c - 4, c + 3, '#ffffff');
  });
  icon('coin', a => a.ball(c, c, 8, 8, GOLD).ball(c, c, 5.5, 5.5, [GOLD[1], GOLD[2], GOLD[3]]).rect(c - 1, c - 3, 2, 7, GOLD[4]).px(c - 4, c - 5, '#ffffff'));
  icon('sword', a => {
    a.line(c - 3, c + 3, c + 6, c - 6, STEEL[2], 3).line(c - 3, c + 2, c + 6, c - 7, STEEL[3]).px(c + 8, c - 8, STEEL[3]).px(c + 7, c - 7, STEEL[2]); // blade
    a.line(c - 6, c, c, c + 6, GOLD[2], 2).line(c - 4, c + 4, c - 8, c + 8, WOOD[1], 2).ball(c - 8.5, c + 8.5, 1.5, 1.5, GOLD); // guard, grip, pommel
  });
  icon('shield', a => {
    a.draw(a.blank().poly([[c - 8, c - 9], [c + 8, c - 9], [c + 8, c + 1], [c, c + 10], [c - 8, c + 1]], '#3a4466').bevel(tone('#3a4466', 2), tone('#3a4466', -2)));
    a.rect(c - 1, c - 8, 2, 16, GOLD[2]).rect(c - 7, c - 3, 14, 2, GOLD[2]).ball(c, c - 2, 2.5, 2.5, GOLD);
  });
  icon('key', a => a.ball(c - 4, c - 4, 4.5, 4.5, GOLD).ball(c - 4, c - 4, 1.8, 1.8, ['#262b44']).line(c - 1, c - 1, c + 7, c + 7, GOLD[2], 2).rect(c + 4, c + 7, 2, 3, GOLD[2]).rect(c + 7, c + 4, 3, 2, GOLD[1]));
  icon('gem', a => {
    const G = ramp('#2ce8f5', 5);
    a.poly([[c - 8, c - 3], [c - 4, c - 8], [c + 4, c - 8], [c + 8, c - 3], [c, c + 9]], G[2]).poly([[c - 8, c - 3], [c - 4, c - 8], [c, c - 3]], G[4]).poly([[c, c - 3], [c + 4, c - 8], [c + 8, c - 3]], G[3]).poly([[c, c - 3], [c + 8, c - 3], [c, c + 9]], G[1]);
    a.line(c - 8, c - 3, c + 8, c - 3, G[4]).px(c - 3, c - 6, '#ffffff');
  });
  icon('heart', a => { const R = ramp('#e43b44', 5); a.ball(c - 4, c - 3, 4.6, 4.6, R).ball(c + 4, c - 3, 4.6, 4.6, R).poly([[c - 8.5, c - 1], [c + 8.5, c - 1], [c, c + 9]], R[2]).line(c + 2, c + 6, c + 7, c, R[1]).px(c - 5, c - 5, '#ffffff').px(c - 6, c - 4, '#ffffff'); });
  icon('chest', a => {
    a.box(c - 9, c - 2, 18, 10, WOOD).box(c - 9, c - 8, 18, 7, [WOOD[1], WOOD[2], WOOD[3]]); // body and lid
    for (const x of [c - 6, c + 4]) a.rect(x, c - 8, 2, 16, STEEL[1]).rect(x, c - 8, 1, 16, STEEL[2]); // iron bands
    a.rect(c - 2, c - 3, 4, 5, GOLD[2]).px(c - 1, c - 1, '#262b44').px(c, c - 1, '#262b44').rect(c - 2, c - 3, 4, 1, GOLD[4]);
  });
  return s;
};

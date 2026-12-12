'use strict';
// Three-quarter view. The knot, collar and sash move with the shoulders; feet stay planted.
module.exports = ({ sprite, mix }, { name = 'ronin', hair = '#b4c7db', robe = '#374665', trousers = '#333942', sash = '#ad3930', skin = '#e6a474' } = {}) => {
  const ink = '#100f1c', white = '#f3f5ff', gold = '#edb455';
  const c = { k: ink, w: white, g: gold, o: '#97522e', r: sash, s: skin, b: mix(skin, '#6e2331', .55),
    h: hair, H: mix(hair, white, .65), m: mix(hair, ink, .43), d: mix(hair, ink, .72),
    a: robe, l: mix(robe, hair, .45), n: mix(robe, ink, .55), t: trousers, p: mix(trousers, hair, .24), f: mix(trousers, ink, .51) };
  const face = [
    '..HHH', '.Hwhhm', '.Hhhmm', '..mmd', '...rgo', '...mHHHHhh', '..mHwwHHhhh', '.mHHHhhhmHHh',
    '.hHhhmhmhhmhm', 'mhhmmhmmhhmmh', 'mhmmdmrrrmmmh', 'mhmdbbsssbmmd', 'dmmhkkbsskkmd',
    'dmmbswkkbskm', 'dmhbbssbssbm', 'dmmdbbssgsb', '.dmdkbskkb', '.d.dkbbsb', '....kkbbk',
  ];
  const coat = [
    '......allnkkknaaa', '....llaahhkkkhlaann', '..llaaaanmhkhlnaaaal', '.laallaaannhlnaaannal',
    '.aaanlaaaamlnnaananaa',     'laannnaaamlnnaannnaank', 'aananknaalnnaannnknank', 'anankknalnnnaalanknnnk',
    'naank.naannllaann.knnk', 'nnnk..nnalaaaann..knnk', '.kn...nnaaaaannn...kk', '......rrroggorrr',
    '.....oggggoggggoo', '.....nnnrrgnnnann', '....naannronnaaaann', '...naannnonnnaaannn',
  ];
  const s = sprite({ name, w: 120, h: 84, anchor: [50, 76] });
  function pose(a, { lean = 0, bob = 0, step = 9, lift = 0, drop = 0, hand = 0, angle = 0, wind = 0, arc = false } = {}) {
    const x = 50 + lean, y = 42 + bob + drop, hip = 56 + drop;
    for (const side of [1, -1]) {
      const u = 50 + side * step, v = 76 - Math.max(0, side * lift), h = 50 + side * 3;
      const edge = u + side * (5 + wind), hem = v - 5;
      a.stamp(['.dddk', '.kkkg', '.bksbs', 'koogook', 'kkkkkkk'], u - 2, v - 4, c);
      a.poly([[h - 5, hip - 3], [h + 5, hip - 3], [u + 6, hem - 3], [u + 5, hem], [u - 4, hem + 1], [u - 6, hem - 2]], c.f);
      a.poly([[h, hip], [edge, hem - 4], [edge, hem], [u, hem - 1]], c.t);
      for (const j of [-3, 1, 4]) a.line(h + j, hip, u + j - 1, hem - Math.abs(j), j === -3 ? c.p : ink, 2);
      a.line(h, hip + 1, u, hem - 5, c.p);
    }
    a.stamp(coat, x - 11, y - 1, c).stamp(face, x - 6, y - 18, c);
    a.line(x - 2, y + 11, x - 8 - wind, y + 15 + wind, c.r, 2).px(x - 8 - wind, y + 16 + wind, gold);
    const hx = x + 3 + hand, hy = y + 9 - Math.abs(hand) / 2;
    const tip = angle ? [hx + 22 * Math.cos(angle), hy + 22 * Math.sin(angle)] : [hx + 12, hy + 7];
    if (arc) a.stamp(['wwwwww', '...hhwwww', '......hhwww', '........hhwww', '..........hhww', '............hhw', '.............hhw', '..............hw', '...............hw', '................w'], hx + 6, hy - 12, c);
    a.line(hx, hy, ...tip, ink, 3).line(hx, hy, ...tip, angle === 0 ? c.n : white).px(...tip, gold);
    for (const side of [-1, 1]) {
      const elbow = x + side * 10, wrist = hx + side * 3;
      a.line(elbow, y + 7, wrist, hy, ink, 6).line(elbow, y + 6, wrist, hy - 1, c.a, 4);
      a.line(elbow, y + 5, elbow - side * 2, y + 5, c.l).stamp(['.gggo', 'ksssb', 'kbbbo', '.kkk'], wrist - 2, hy - 2, c);
    }
    a.stamp(['..g', 'kogo', 'ggrgg', '.og', '..o'], hx - 2, hy - 2, c);
    return a;
  }
  const draw = (a, p) => pose(a, p).outline(ink);
  s.anim('idle', 4, 190, (a, t, i) => draw(a, { bob: i >> 1, wind: i % 3 ? 1 : 0 }));
  s.anim('walk', 6, 105, (a, t, i) => draw(a, { lean: 2, step: [9, 5, -3, -9, -5, 3][i], lift: [0, -3, -2, 0, 3, 2][i], bob: i % 3 ? 0 : 1, wind: i % 3 }));
  s.anim('attack', 6, [130, 90, 45, 70, 110, 130], (a, t, i) => draw(a, { lean: [-2, -4, 5, 7, 4, 0][i], hand: [-4, -8, 7, 9, 5, 0][i], angle: [0, -2.1, -.65, .22, .6, 0][i], arc: i === 3, wind: 2, bob: 1 }));
  s.anim('hurt', 3, [70, 110, 110], (a, t, i) => { draw(a, { lean: [-4, -6, -2][i], bob: 2 }); if (!i) a.recolour(() => white); });
  s.anim('death', 6, [110, 150, 280, 110, 130, 600], (a, t, i) => {
    if (i < 3) return draw(a, { drop: i * 5, lean: i - 1, step: 9 - i * 2 });
    const fallen = pose(a.blank(), { drop: 10, step: 4, hand: -5 }).turn((i - 2) * 30, 50, 65);
    a.draw(fallen, 0, 76 - Math.floor(fallen.data.findLastIndex(Boolean) / a.w)).outline(ink);
  });
  return s;
};

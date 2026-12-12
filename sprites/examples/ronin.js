'use strict';
// Feet at (50, 76). The rear foot sits two pixels higher in the three-quarter view.
module.exports = ({ sprite, mix }, { name = 'ronin', hair = '#b4c7db', robe = '#374665', trousers = '#333942', sash = '#ad3930', skin = '#e6a474' } = {}) => {
  const ink = '#0b0a16', white = '#f1f7ff';
  const c = {
    k: ink, w: white, h: hair, H: mix(hair, white, .62), m: mix(hair, ink, .38), d: mix(hair, ink, .68),
    s: skin, S: mix(skin, '#ffe3b5', .55), b: mix(skin, '#842d16', .58), B: mix(skin, '#360f18', .76),
    r: sash, R: mix(sash, ink, .5), g: '#e8ad5e', o: '#945426',
    a: robe, l: mix(robe, hair, .31), n: mix(robe, ink, .45), N: mix(robe, ink, .72),
    t: trousers, p: mix(trousers, '#b4b89e', .22), f: mix(trousers, ink, .38), F: mix(trousers, ink, .68),
  };
  const head = [
    '.mHHh', 'mHwwhm', 'mhHHhm', 'dmhmm...hh', '.ddkkmhhHHhh', '..dmhHHHwwwHhm',
    '..mhhmmhHHHHhhm', '.dmmdhhhmhhmhhHm', '.ddmHHhmmdddhhHHm', '.RmhHHmdkkkdmhHHh',
    '.RdhhmRrrrrrRdhHh', '.kdhmdRRrrrrRdmhm', '.smmmdkkkbkkkdmh', '.bdhmdBwksbkwdmd',
    '..dmmdssSSSbsbm', '...dmbbssSssb.d', '...ddBbsbbBBb', '....d.Bbsssb', '......kBbbB',
  ];
  const jacket = [
    '.....anN.....Nal', '...laaanNBBBknalla', '..laaaalnbbbknalnaa', '.laannnalbsskallnnaa',
    '.aanNnnallbskalnnnaa', 'aanNNnaaalbkalnNnnaa', 'anNNNnnaaalalnnNnnna', 'nNNknnnnaallnNnNknnn',
    'NNk.NnnaaahnNnnN.kNN', 'Nk..NnnnaalNnnnN..kN', '....NnNnnaannnNN', '....NNNnannnnNNN',
    '....NNnnnnnNNNNN', '....NnnnnNNNNNNN', '....NNNNNNNNNNNN', '....kkkkkkkkkkkk',
  ];
  const belt = [
    '..naaaaaaalalannn', '.naaannnalmlnllnnn', '.nNNNNNnlaknalnNNn', 'lmNkkknlakkknaank',
    'lmn..nlak...knaln', 'md...ma.......nal', 'd....d.........n',
  ];
  const sleeve = [
    '......llaa', '....alllaaa', '...lhlannaan', '...Hhanknnan', '..ahankkNNnn', '..annNNkkNN',
    '.nlaankogk', '.alaankmdk', 'nalankndNk', 'naanNkBonk', 'nnnNNkBBk', '.nnNNnNk', '.nNNNNk', '..NNNk',
  ];
  const farSleeve = [
    'la', 'alha', 'naala', 'Nnaala', 'Nnnaaan', '.nnnlaan', '.naallla', '.nlaaaan',
    '.aannnnN', 'khmdkNNN', 'kmdnkkNN', 'ogNdk.NN', 'Bonk..N', 'ssbk', 'bsbB', 'bBBk',
  ];
  const nearLeg = [
    '.....ftttttttff', '....fttptttftfff', '....ftppfttfttff', '...fftpptfttpttF', '...fttptfftppftF',
    '...ftpptftppfftF', '..fftppfftpptftF', '..ftpppfttptfftF', '..ftppfftpptftfF', '.fftpffftptfftf',
    '.ftttfftttffftF', '.fttfffttffftfF', 'ffftfffttffftf', 'fftfffttffftfF', 'ffftffttffftf',
    '.ffftttffftfF', '..fftttffftf', '...ffftffff', '....ffffff', '.....FFff',
  ];
  const farLeg = [
    'ffttttttf', 'fttftttftf', 'fttffttptf', 'Ffttfttpttf', 'Ffttfttpptf', 'Ffttfftppptf',
    'Ffftftttppttf', 'Fffttfttttptf', 'Fffttffttttff', 'Ffffttffttfff', 'Ffffttfffftff', 'Ffffttfffftf',
    'fffttffffftf', 'fffttfffffff', '.ffftffffffF', '..fffffffFfF', '...FFfffffF', '....FFfffF',
  ];
  const s = sprite({ name, w: 120, h: 84, anchor: [50, 76] });
  function legs(a, step, lift, kneel) {
    if (kneel) {
      a.stamp(['.....ptttfttfftttff', '....ptttftptfffttpttf', '...ptttffpptffftttpttf', '..ttttffpptfffftttttttf',
        '.ttftfftttffffffttffftf', 'ftffftttfffftfffftfffff', 'ffftttffffftffffffttffff', 'ffffffffftffffFfffffffff',
        'FFffffffffffFFfffffffFF', '.FFFFFFFFFFF'], 38, 67, c);
      return;
    }
    // Move the hems with the feet, leaving the pleats pinned to the waist.
    function leg(rows, x, shift, up) {
      const height = rows.length - up;
      for (let i = 0; i < height; i++) {
        const row = rows[Math.round(i * (rows.length - 1) / (height - 1))];
        a.stamp([row], x + Math.round(shift * i / (height - 1)), 52 + i, c);
      }
    }
    const back = Math.max(0, -lift), front = Math.max(0, lift);
    a.stamp(['.kkNN', '.dnnN', '.NNkk', '.NBbsb', 'kBbgobb', '.kkkkkkk'], 56 + step, 69 - back, c);
    leg(farLeg, 49, step, back);
    a.stamp(['.NNNN', '.nNkk', 'kmNNk', 'kBssb', 'obgBsb', 'kkkkkk'], 39 - step, 71 - front, c);
    leg(nearLeg, 36, -step, front);
  }
  function pose(a, { bob = 0, lean = 0, step = 0, lift = 0, swing = 0, kneel = false, nod = 0 } = {}) {
    const x = 50 + lean, y = 20 + bob + (kneel ? 13 : 0);
    const stamp = (rows, u, v) => a.stamp(rows, x + u, y + v, c);
    legs(a, step, lift, kneel);
    stamp(jacket, -10, 16);
    stamp(head, -8 + nod, nod);
    stamp(belt, -10, 31);
    stamp(['..ogk', '...Bdn', '....kndn', '......knd', '........no', '.........B'], 6, 32);
    stamp(farSleeve, 6, 17);
    stamp(sleeve, -15, 17);
    if (!swing) {
      stamp(['..kk', '.ogdk', 'kBmhdk', 'k.dnNkk', '...kkogk', '.....kogk', '.......kgwk', '........khmk', '..........kk'], -9, 22);
      stamp(['.kSSbk', 'kbsSsb', '.Bbsbb', '..Bbbk', '..kBBk'], -5, 24);
      stamp(['.gk', 'owhk', '.ghmk', '..kmnkk', '....kBo', '.....kBB'], 1, 27);
      stamp(['.kbbo', 'kbsbb', 'kbbBR', '.BRR'], 6, 30);
    } else {
      const [u, v, tx, ty] = swing;
      const hx = x + u, hy = y + v;
      a.line(x - 9, y + 26, hx, hy, c.N, 6).line(x - 9, y + 25, hx, hy - 1, c.a, 4)
        .line(x - 9, y + 23, hx, hy - 3, c.l).line(hx, hy, x + tx, y + ty, c.m, 2).line(hx, hy, x + tx, y + ty, white);
      stamp(['...g', '.ssgo', 'bsbg', 'BB.o'], u - 2, v - 1);
    }
    return a;
  }
  const draw = (a, p) => pose(a, p).outline(ink);
  s.anim('idle', 4, [290, 120, 230, 120], (a, t, i) => draw(a, { bob: i === 2 ? 1 : 0, lean: i === 1 || i === 2 ? 1 : 0 }));
  s.anim('walk', 6, 105, (a, t, i) => draw(a, { lean: 1, step: [0, -4, -12, -17, -13, -5][i], lift: [0, 3, 2, 0, -3, -2][i], bob: i % 3 ? 0 : 1 }));
  s.anim('attack', 6, [130, 90, 45, 70, 110, 130], (a, t, i) => {
    draw(a, { lean: [-1, -2, 2, 4, 3, 0][i], bob: [1, 0, 0, 2, 1, 0][i], step: [0, 0, 2, 4, 3, 0][i],
      swing: [null, [-11, 16, -23, -5], [10, 18, 31, 2], [17, 26, 43, 29], [12, 31, 32, 46], null][i] });
    if (i === 2 || i === 3) {
      for (let j = 0; j <= 26; j++) {
        const r = (j - 26) / 26 + (i === 2 ? -.55 : .08);
        a.line(54 + Math.cos(r) * 40, 48 + Math.sin(r) * 40, 54 + Math.cos(r) * (40 + j / 8), 48 + Math.sin(r) * (40 + j / 8), j < 10 ? c.h : white, 2);
      }
    }
  });
  s.anim('hurt', 3, [70, 110, 110], (a, t, i) => { draw(a, { lean: [-2, -3, -1][i], bob: 2, nod: 1 }); if (!i) a.recolour(() => white); });
  s.anim('death', 6, [110, 150, 280, 110, 130, 600], (a, t, i) => {
    if (i < 3) return draw(a, { kneel: i > 0, lean: i - 1, nod: i });
    const fallen = pose(a.blank(), { kneel: true, nod: 2 }).turn((i - 2) * 30, 50, 65);
    a.draw(fallen, 0, 76 - Math.floor(fallen.data.findLastIndex(Boolean) / a.w)).outline(ink);
  });
  return s;
};

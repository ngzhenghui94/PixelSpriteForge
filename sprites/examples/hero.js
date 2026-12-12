'use strict';
// Each cel has the same origin. Keep the parts separate for the editor, including during the fall.
module.exports = ({ Art, mix }, set = {}) => {
  const { options } = require('../../presets.js').scripts['Hero Maker'];
  const hero = {};
  for (const [key, choices] of Object.entries(options)) {
    const list = Array.isArray(choices);
    const value = set[key] ?? (list ? choices[0] : choices);
    if (list ? !choices.includes(value) : key !== 'name' && !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`Invalid ${key}`);
    hero[key] = value;
  }
  const { name, skin, hair, eyes, cloth, armour, trim, back, shield, weapon } = hero;
  const k = '#181329', w = '#fff7e4';
  const c = {
    k, w, e: eyes, s: skin, b: mix(skin, '#882539', .48), B: mix(skin, '#41152a', .72), S: mix(skin, w, .42),
    h: hair, H: mix(hair, w, .54), j: mix(hair, '#662639', .46), J: mix(hair, k, .72),
    a: armour, l: mix(armour, '#dfffff', .52), d: mix(armour, k, .48), D: mix(armour, k, .75),
    r: cloth, R: mix(cloth, '#ffde99', .43), f: mix(cloth, k, .48), F: mix(cloth, k, .72),
    g: trim, o: mix(trim, '#732438', .55), t: '#975039', T: '#512b33', m: '#91a6c2', M: '#4a506f',
  };
  const outfits = {
    plate: ['..lllllllaa', '.laaaalllaaa', 'laalawlaaaaaa', 'daaaaalaaaaad', 'ddaaaagaaaadd', '.daaalglaaad', '.ddllagaaadd', '..daaaaaadd', '..ddaaaaddd'],
    leather: ['..ttttttttg', '.ttoottttgtt', 'ttttttttgtttt', 'TttttttgttttT', 'TTttttgttttTT', '.TtttgtttttT', '.TTtgtttttTT', '..TgtttttTT', '..gTTTTTTTT'],
    robes: ['..Rrrrrrrrg', '.Rrgrrrrgrrr', 'rrrRgrrgrrrrr', 'frrfrggrrrfrr', 'ffrfrgrrrrfrf', '.frrgrrrrfff', '.ffgrrrrfrff', '..grrrfffrr', '..offrrrrff'],
    scales: ['..ggggggggg', '.glaaalaaaag', 'laaddlaaddlaa', 'ddgdddagdddgd', 'alaaaldaalaaa', '.ddgdddagddd', '.laaaldalaaa', '..ddgdddagd', '..laaaldala'],
  };
  const styles = {
    swept: ['......hh..Hhh', '...hhhhHHHHhhh', '..hHHHHHhhHhhhhj', '.hHHhhhhhHhhhjhhj', 'hhhjjhhhhhjjhjhhhj', '.jhhhjhhjjj..j.hjh', 'jhhjjhjhj......jj', 'jjj.hjj.j.......j', '.j..jj', '....j'],
    braid: ['....hhHHHHhhh', '..hhHhHHhhhHHhj', '.hHHhhhhjhhhHhhj', 'hHhhjjjj.hhjjhhhj', 'hhjjj...j..j.jhhj', 'jhj..........jjhj', 'jj............jj', 'j..............j'],
    crest: ['......Hhhh', '....HHhhhhh', '...HhhHhhjjj', '..hhhHhhjhhhj', '...jhhhjjjhhh', '....jjj..jjhj', '...........j'],
    cropped: ['.....hhhhhhh', '...hHHHHhhhhh', '..HHhhhhhjjhhhj', '.hhhjjjhj..jjjj', '.jjj...j......j', '.jj'],
  };
  const hats = {
    circlet: ['g........g.......g', '.ogg....gwg....gg', '...ogggggegggggo', '........ogo'],
    helm: ['......lllgglaa', '....lllaaggaaaaa', '...llaaaaggaaaaad', '..llaaaaaggaaaaadd', '..laaddddggddddddd', '..dooggggwgggggggo', '..daadkkkookkkkkdd', '..ddd...........d', '...dd...........d', '...dd', '...do'],
    hood: ['......RRRrrr', '....RRrrrrrrrr', '...Rrrrrrrfrrrr', '..Rrrrrffkkffrrr', '.Rrrrfkk....kfrrr', '.rrrfk.......kfrr', 'rrrfk.........kfr', 'rrrfk..........kf', 'rrff...........kf', 'rffk............f', 'ffrk............f', 'fffk............f', '.ffrk..........f', '..ffrk........f', '...ffr', '....ff'],
    horns: ['w..................w', 'wm................mw', 'wm................mw', '.wm..............mw', '.wmm............mmw', '..mmgg........ggmm', '...Mgo........ogM'],
    wizard: ['....lllalaa', '...llaaadaaa', '..lalaad.aaaa', '..laad...aaaad', '..ad....alaaadd', '.......alaaaaadd', '......alaaaaaaadd', '.....alarrrrraadd', '....aarrrogggrrrdd', '...aaafrrgewgrrrrdd', '.lllaaaaaogoaaaaaaadd', 'lllaaaaaaaaaaaaaaaaadd', 'dddddddddddddddddddddd'],
  };
  const layers = ['Back', 'Body', 'Head', 'Weapon', 'Shield'].map(name => ({ name, visible: true, opacity: 1 }));
  const frames = [], tags = [], durations = [];
  function frame({ dx = 0, bob = 0, step = 4, lift = 0, air = 0, flow = 0, blink = false, hit = 0, guard = 0, fall = 0, flash = false }) {
    const x = 28 + dx, y = 32 + bob - air;
    const parts = layers.map(() => new Art(64, 64));
    const [rear, body, head, gear, arm] = parts;
    const put = (a, rows, u, v) => a.stamp(rows, x + u, y + v, c);
    if (back === 'cape') {
      const end = x - 15 - flow;
      rear.poly([[x - 5,y], [x + 3,y], [x + 1,y + 17], [end + 6,y + 20], [end + 7,y + 17], [end,y + 18], [end + 3,y + 12]], c.f)
        .poly([[x - 6,y], [x - 2,y + 3], [end + 6,y + 14], [end + 2,y + 16]], c.r).line(x - 6,y + 2,end + 3,y + 14,c.R);
    } else if (back === 'wings') {
      put(rear, ['w', 'ww', 'mwww', '.mwwww', '.mmhwwwww', 'w.mmhwwwwww', '.wwmmhhwwwwww', '..wwmmhhhwwwwww', '...mwwmmhhhwwwww', '..ww.mwwmmhhhhww', '...wwwwmwwmmhhhm', '.....mwwwmwwmmhm', '....ww..mmmmwmm', '.....wwwwwwmmm', '.......mmmmm', '........wwm', '.......wm'], -21, -9 - flow);
    } else if (back === 'quiver') {
      put(rear, ['rr..r', 'Rrr.Rr..r', '.ft.rr..Rr', '..t..t..rr', '...t.t..t', '....t.t.t', '...ggggggg', '...ooogggg', '....tttTTT', '....tttTTT', '.....tttTT', '.....tttTT', '......tttT', '......gggo'], -14, -6);
    }
    for (const side of [1, -1]) {
      const u = 28 + side * step, v = 55 - air - Math.max(0, side * lift);
      body.line(x + side * 2, y + 11, u, v - 4, side === 1 ? c.D : c.d, 5);
      body.stamp(['gggggo', 'taaddT', 'Tddddd', 'Ttttttt', 'TTTTTTTT'], u - 2, v - 4, c);
    }
    put(body, hero.outfit === 'robes' ? ['.rrrrrrrrrrr', '.rfrrrfrrrfr', 'rrfrrrfrrrfrr', 'rrfrrrfrrrfrr', 'rffrrffrrrffr', 'ffrrrffrrrfff', 'frrrrffrrrfff', 'ggggoggoggggo'] : ['.aaaadddaaaa', 'aaaddrrrddaaa', 'aaddrrrrrddaa', 'dddrfffffrddd', '..fff...fff'], -6, 10);
    put(body, outfits[hero.outfit], -6, 1);
    put(body, ['tttttgggtttt', 'TTTTTgkgTTTT', '.....ooo'], -6, 9);
    put(body, ['.RRrrrrrrrr', 'rrrRRrrrrrff', '.fffrrrrfff', '....ffff'], -6, -1);
    put(head, ['....bbbbbbbb', '..bbssssssssbb', '.bsssssssssssss', '.bssSSSSSSSSsss', 'bssSSSSSSSSSSsss', 'bssSSSSSSSSSSsss', 'bssSSSSSSSSSSsss', 'bbsSSSSSSSSSSsss', 'bbsSSSSSSSSSSsss', 'bbsSSSSSSSSSSsss', '.bbsSSSSSSSSSsss', '..bbsssssssssssb', '...bbsssssssssb', '.....bbbbbbbb'], -7, -14);
    if (hero.style && !['hood', 'helm'].includes(hero.crown)) put(head, styles[hero.style], -8, hero.style === 'crest' ? -19 : -16);
    if (hero.style === 'braid') put(head, ['.jjh', 'jhhj', 'jhj', 'jgj', 'hhj', 'jhj', '.gj', '.hj', '.jj'], -8, -9);
    if (hero.crown) put(head, hats[hero.crown], hero.crown === 'wizard' ? -11 : -9, { wizard: -21, circlet: -12, horns: -18 }[hero.crown] ?? -16);
    put(head, { human: ['ssb', 'bSb', '.bb'], elf: ['S', 'sSS', '.ssSS', '..bbsb', '...bbb'], fin: ['g...g', 'ag.ag', '.llaa', '..aaa', '.lgda', '...dd'] }[hero.ears], hero.ears === 'human' ? -7 : -10, hero.ears === 'human' ? -7 : -9);
    for (const u of [-1, 5]) put(head, blink ? ['kkk'] : ['kkk', 'wek', 'wek'], u, -8);
    put(head, ['BB'], 3, -4);
    if (hero.face === 'mask') put(head, ['ffrrrrrRRrr', '.ffrrrrrrrf', '..ffffrrff', '....fffff'], -2, -5);
    if (hero.face === 'beard') put(head, ['j........j', 'jhhjjjjjhh', 'jhhjBBjjhj', '.jhhhjhhj', '..jhhjhj', '...jjjj', '....jj'], -2, -5);
    if (hero.face === 'visor') put(head, ['lllaaaaaaaaa', 'ddkkkkkkkkkd', 'adkeekkkkeek', 'ddaaaaaaaaad', '.ddakaakakd', '..ddkaakdd'], -3, -9);
    const strike = hit === 3 || hit === 4, wind = hit === 2;
    const u = strike ? 12 : wind ? 6 : 9, v = wind ? 2 : strike ? 5 : 8;
    body.line(x + 5, y + 4, x + u, y + v, c.d, 4);
    if (weapon === 'bow') {
      put(gear, ['t', '.g', '..t', '...t', '....t', '....t', '.....g', '.....o', '.....g', '....t', '....t', '...t', '..t', '.g', 't'], u, v - 7);
      for (const end of [-7,7]) gear.line(x + u, y + v + end, x + u - (wind ? 7 : 2), y + v, c.m);
      if (strike) put(gear, ['.....w', 'ggggggw', '.....w'], 19 + hit - 3, v - 1);
    } else if (weapon === 'staff') {
      gear.line(x + u - 3,y + v + 9,x + u + 4,y + v - 12,c.t,2);
      put(gear, ['...w', '..wee', '.weeee', 'gweeeeg', 'ogeeego', '.ogego', '..ogo'], u + 1,v - 17);
      if (strike) put(gear, ['..e', '.ewe', 'ewwwe', '.ewe', '..e'], u + 8 + hit - 3,v - 17);
    } else if (weapon) {
      const spear = weapon === 'spear', sword = weapon === 'sword';
      const tx = x + u + (strike ? 13 : wind ? 4 : 8), ty = y + v + (strike ? hit - 3 : wind ? -14 : -11);
      gear.line(x + u - (spear ? 7 : 1), y + v + (spear && !strike ? 10 : 0), tx, ty, sword ? c.m : c.t, 2);
      if (sword) {
        gear.line(x + u,y + v,tx,ty,w);
        put(gear, strike ? ['g','g','o','g','g'] : ['g','.g','..o','...g','....g'], u,v - 4 + (strike ? 2 : 0));
      } else if (spear) put(gear, strike ? ['..w','rgwww','fomm'] : ['...w','..wm','.wmm','rgm','ff'], tx - x - 1,ty - y - (strike ? 1 : 3));
      else put(gear, ['.....w','..ggmww','mmggmmww','ddogdamw','..o.ammw','.....mw','.....w'], tx - x - 3,ty - y - 3);
    }
    put(body, ['.ggg', 'gSSsb', 'ossbb', '.bbb'], u - 2, v - 1);
    const left = guard ? 4 : -8, high = guard ? 4 : 9;
    body.line(x - 5,y + 3,x + left,y + high,c.d,5);
    put(body, ['..llla', '.llaaad', 'laaaaadd', 'gggggggo', '.dddddd'], -10, 1);
    put(body, { steel: ['llaaa','aaadd','ggggo'], wraps: ['wwmmm','mmwww','wwmmm'], gold: ['wgggg','ggogg','goooo'] }[hero.cuffs], left - 2, high - 2);
    put(body, ['sssb','bsbb','.bb'], left - 1, high + 1);
    if (shield === 'kite') put(arm, ['....g', '..ggwgg', 'ggllaaagg', 'glaaaaaag', 'gaaaRaaag', 'oaaRRRado', 'oaaRwrado', '.gaRrrdg', '.gadrddg', '..gdddg', '...gdo', '....o'], left - 5, high - 2);
    if (shield === 'round') put(arm, ['...ggggg','..gtttttg','.gttTttTtg','gttTgggTttg','gtTgwgggTtg','gtTggggoTtg','gtToggooTtg','gttToooTttg','.gttTttTtg','..ottttto','...ooooo'], left - 5,high - 2);
    for (const a of parts) a.outline(k);
    if (fall) {
      // Ground the figure independently of the prop so a long item cannot lift the body.
      const tipped = parts.map(a => a.turn(fall, 28, 36));
      const bottom = a => Math.floor(a.data.findLastIndex(Boolean) / 64);
      const ground = Math.max(bottom(tipped[1]), bottom(tipped[2]));
      tipped.forEach((a, i) => parts[i] = a.blank().draw(a, 0, 56 - Math.max(ground, bottom(a))));
    }
    if (flash) for (const a of parts) a.recolour(colour => colour === k ? k : w);
    frames.push(parts.map(a => a.data));
  }
  function anim(name, times, pose) {
    tags.push({ name, from: frames.length, to: frames.length + times.length - 1, direction: 'forward' });
    durations.push(...times);
    times.forEach((_, i) => frame(pose(i)));
  }
  anim('idle', [380, 150, 260, 85], i => ({ bob: i === 1 || i === 2 ? 1 : 0, flow: i >> 1, blink: i === 3 }));
  for (const run of [false, true]) anim(run ? 'run' : 'walk', Array(6).fill(run ? 70 : 105), i => ({
    dx: run ? 2 : 0, step: [5, 2, -3, -5, -2, 3][i] * (run ? 1.5 : 1), lift: [0, -3, -2, 0, 3, 2][i],
    air: run && i % 3 === 2 ? 2 : 0, bob: i % 3 ? 0 : 1, flow: i % 3 + (run ? 2 : 0),
  }));
  anim('jump', [100, 85, 150, 90, 100], i => ({ bob: [2, 0, 0, 0, 2][i], air: [0, 4, 7, 4, 0][i], lift: [0, 3, 4, 2, 0][i], flow: i }));
  anim('attack', [90, 90, 110, 55, 95, 140], i => ({ hit: i, dx: [0, -1, -2, 3, 2, 1][i], step: i === 3 ? 7 : 4, flow: i % 4 }));
  anim('block', [90, 280, 100], i => ({ guard: i !== 2, bob: i === 1 ? 2 : 0, dx: i === 1 ? -2 : 0 }));
  anim('hurt', [65, 100, 130], i => ({ blink: true, flash: i === 0, dx: [-1, -3, -1][i], bob: 1 }));
  anim('death', [100, 100, 110, 100, 500], i => ({ blink: true, step: 2, fall: [0, 18, 41, 68, 90][i] }));
  return { name, w: 64, h: 64, anchor: { x: 28, y: 56 }, layers, frames, tags, durations, palette: [...new Set(Object.values(c))] };
};

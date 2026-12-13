'use strict';
const Core = require('../../core.js');
// Each cel has the same origin. Keep the parts separate for the editor, including during the fall.
module.exports = ({ Art, mix }, set = {}, portrait = false) => {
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
  const compact = hero.build === 'compact', anchor = { x: compact ? 32 : 28, y: 56 };
  const layers = ['Back', 'Body', 'Outfit', 'Head', 'Hair', 'Headwear', 'Arms', 'Weapon', 'Shield', 'Effects'].map(name => ({ name, visible: true, opacity: 1 }));
  const frames = [], tags = [], durations = [];
  const doc = { name, w: 64, h: 64, anchor, layers, frames, tags, durations, palette: [...new Set(Object.values(c))] };
  // The small build is drawn at native resolution, not a downsample of the taller hero.
  function tiny(parts, { dx, bob, step, lift, air, flow, blink, hit, guard, stride, cast }) {
    const [rear, body, outfit, head, locks, hat, arms, gear, buckler, fx] = parts;
    const x = 32 + Math.round(dx / 2), y = 49 + Math.min(2, bob) - air;
    const put = (a, rows, u, v) => a.stamp(rows, x + u, y + v, c);
    if (back === 'cape') {
      put(rear, flow > 1
        ? ['.......Rr', '....RRrrrf', '..Rrrrrrff', 'Rrrfffffff', '.ff..fff', '.....f']
        : ['.....Rrr', '....Rrrf', '...Rrrff', '..Rrrrff', '.Rrffrf', 'rf..ff'], -9, 0);
    } else if (back === 'wings') {
      put(rear, ['w', 'ww', 'mwww', '.mwwww', 'wmhwwww', '.wwmhwww', '..mwwmmw', '.wwmmhmw', '...wwmm', '..wmm'], -12, -5 - (flow >> 1));
    } else if (back === 'quiver') {
      put(rear, ['r..r', 'Rr.Rr', '.t..t', '..t.t', '..gggg', '...ttT', '...TtT', '....oo'], -8, -5);
    }
    if (hero.kind === 'cat') put(body, ['h', 'Hh', '.h..j', '..jj'], -8, 2 - (flow >> 1));
    for (const side of [1, -1]) {
      const foot = 32 + side * Math.round(step / 2), ground = 55 - air - Math.max(0, Math.round(side * lift / 2));
      body.line(x + side, y + 2, foot, ground - 1, side === 1 ? c.D : c.d, 2);
      body.stamp(['gt', 'Ttt'], foot - 1, ground - 1, c);
    }
    put(body, ['.rrrr', 'ffrrrf', '.ffff'], -3, 0);
    put(outfit, {
      plate: ['Rrrrff', 'laalgad', 'daagdd', 'TtggoT', 'adrrda'],
      scales: ['Rrrrff', 'agdaagd', 'dagdag', 'TtggTT', 'gddrdg'],
      leather: ['Rrrrff', 'ottogT', 'TtgotT', 'TgTogT', 'tdrrdt'],
      robes: ['Rrrrff', 'frggrf', 'frgrrf', 'ffggrf', 'rfrrfr', 'gggogg'],
    }[hero.outfit], -3, 0);
    put(head, ['..bbbbbb', '.bsssssssb', 'bsSSSSSSss', 'bsSSSSSSss', 'bsSSSSSSss', 'bbsSSSSSss', '.bsssssssb', '..bsssssb', '...bbbbb'], -5, -9);
    put(head, { human: ['sb', '.b'], elf: ['S', 'ssb', '.bb'], fin: ['g.g', '.la', 'gad', '.dd'] }[hero.ears], -6, -5);
    for (const u of [-1, 2]) put(head, blink ? ['kk'] : ['kk','ek'], u, -5);
    put(head, ['.B'], 0, -2);
    if (hero.kind === 'cat') {
      put(locks, ['h.......h', 'hHh...hHh', 'hjhj.jhjh'], -5, -12);
      put(head, ['SBS'], 0, -3);
    }
    if (hero.kind === 'orc') put(head, ['w...w', 'wBBBw'], -1, -3);
    if (hero.kind === 'skeleton') put(head, ['kkk.kkk','kek.kek','..bkb','..sks'], -2, -5);
    if (hero.style) {
      const hairdo = {
        swept: ['....HH..h', '..hHHHhhhHh', '.HHhhhhHhhhj', 'hhjjhhjjhhj', 'jhjjhj..j.h', '.j.jj', '...j'],
        braid: ['...hhHHhh', '.hHHhhHHhh', 'hHhhjjjhhhh', 'hhjj...jjhj', 'jjj......jj', 'jh', '.g', 'hj', 'jh', 'g', 'j'],
        cropped: ['..hHHhhhh', '.HHhhhjhhh', '.hhjjj.jhj', '.jj.....j'],
        crest: ['.....HHh', '...HhhhHh', '...hhhhhjj', '....jhjhj', '.....j.j'],
      }[hero.style];
      put(locks, hairdo, -6, hero.style === 'crest' ? -12 : -10);
    }
    if (hero.crown) {
      const [u, v, rows] = {
        helm: [-6, -11, ['....lllg', '..lllaagaad', '.laaaaagaadd', '.laaddggddad', '.doggggwgggo', '.da', '.dd']],
        hood: [-6, -11, ['....RRrr', '..RRrrrrrf', '.Rrrrffrrrf', 'Rrrfk..kfrr', 'rrfk....kfr', 'rfk.......f', 'rfk.......f', 'ffk.......f', '.ff', '..f']],
        horns: [-6, -12, ['w..........w', 'wm........mw', '.mm......mm', '..og....go']],
        circlet: [-4, -9, ['g....g...g', '.ogggwggg', '.....o']],
        wizard: [-8, -14, ['...laaaa', '..laa.aaa', '..a..alaad', '....alaaaad', '....lrrrggad', '...aaafrgoad', '.laaaaaaaaaadd', 'ddddddddddddddd']],
      }[hero.crown];
      put(hat, rows, u, v);
    }
    if (hero.face) put(hat, {
      mask: ['rRrrrrr', '.ffrrff', '..fff'],
      beard: ['j.....j', 'jhhjjhj', '.jhjjj', '..jjj'],
      visor: ['llaaadda', 'deekkekd', 'dakakadd', '.ddddd'],
    }[hero.face], -2, hero.face === 'visor' ? -5 : -3);
    const strike = hit === 3 || hit === 4, wind = hit === 2;
    const u = strike ? 7 : wind ? 4 : 5 + Math.sign(stride), v = wind ? 0 : strike ? 2 : 3;
    arms.line(x + 2, y + 1, x + u, y + v, c.d, 2);
    put(arms, ['ss','bo'], u - 1, v);
    if (weapon === 'bow') {
      put(gear, ['t', '.g', '..t', '...t', '...g', '...t', '..t', '.g', 't'], u, v - 4);
      for (const end of [-4, 4]) gear.line(x + u, y + v + end, x + u - (wind ? 4 : 1), y + v, c.m);
      if (strike) put(fx, ['...w', 'ggggw', '...w'], u + hit + 1, v - 1);
    } else if (weapon === 'staff') {
      gear.line(x + u - 1, y + v + 3, x + u + 3, y + v - 6, c.t);
      put(gear, ['..w', '.wee', 'geweg', '.ogo', '..g'], u + 1, v - 10);
      if (strike) put(fx, ['.e','ewe','.e'], u + 6, v - 9);
    } else if (weapon) {
      const tx = u + (strike ? 8 : wind ? 2 : 5), ty = v + (strike ? hit - 3 : -6);
      gear.line(x + u, y + v, x + tx, y + ty, weapon === 'sword' ? w : c.t);
      if (weapon === 'sword') {
        gear.line(x + u + 1, y + v + 1, x + tx, y + ty + 1, c.m);
        put(gear, strike ? ['g','o','g'] : ['g','.o','..g'], u, v - 2);
      } else if (weapon === 'axe') put(gear, ['...w','mgmmw','doamw','...mw','...w'], tx - 1, ty - 2);
      else {
        gear.line(x + u, y + v, x + u - 4, y + v + (strike ? 0 : 4), c.t);
        put(gear, strike ? ['.w','gwww','.m'] : ['..w','.wm','gm'], tx, ty - (strike ? 1 : 2));
      }
    }
    const a = guard ? 2 : cast ? -7 : -4 - Math.sign(stride), b = guard ? 1 : cast ? -1 : 3;
    arms.line(x - 2, y + 1, x + a, y + b, c.d, 2);
    put(arms, ['lla', 'agd'], -4, 0);
    put(arms, { steel: ['la','ad'], gold: ['wg','go'], wraps: ['wm','mw'] }[hero.cuffs], a - 1, b - 1);
    put(arms, ['sb'], a - 1, b + 1);
    if (shield === 'kite') put(buckler, ['..g', 'glagg', 'gareg', 'orwro', '.grg', '..o'], a - 2, b - 2);
    if (shield === 'round') put(buckler, ['.ggg', 'gtTtg', 'gtwgg', 'otTto', '.ooo'], a - 3, b - 1);
  }
  function classic(parts, { dx, bob, step, lift, air, flow, blink, hit, guard, stride, cast }) {
    const x = 28 + dx, y = 32 + bob - air;
    const [rear, body, outfit, head, locks, hat, arms, gear, arm] = parts;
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
      const knee = Math.round((x + u) / 2) + 2 + Math.max(0, side * lift), shade = side === 1 ? c.D : c.d;
      body.line(x + side * 2, y + 11, knee, y + 16, shade, 5).line(knee, y + 16, u, v - 4, shade, 4);
      body.stamp(['gggggo', 'taaddT', 'Tddddd', 'Ttttttt', 'TTTTTTTT'], u - 2, v - 4, c);
    }
    body.rect(x - 4, y, 10, 12, c.f);
    put(outfit, hero.outfit === 'robes' ? ['.rrrrrrrrrrr', '.rfrrrfrrrfr', 'rrfrrrfrrrfrr', 'rrfrrrfrrrfrr', 'rffrrffrrrffr', 'ffrrrffrrrfff', 'frrrrffrrrfff', 'ggggoggoggggo'] : ['.aaaadddaaaa', 'aaaddrrrddaaa', 'aaddrrrrrddaa', 'dddrfffffrddd', '..fff...fff'], -6, 10);
    put(outfit, outfits[hero.outfit], -6, 1);
    put(outfit, ['tttttgggtttt', 'TTTTTgkgTTTT', '.....ooo'], -6, 9);
    put(outfit, ['.RRrrrrrrrr', 'rrrRRrrrrrff', '.fffrrrrfff', '....ffff'], -6, -1);
    put(head, ['....bbbbbbbb', '..bbssssssssbb', '.bsssssssssssss', '.bssSSSSSSSSsss', 'bssSSSSSSSSSSsss', 'bssSSSSSSSSSSsss', 'bssSSSSSSSSSSsss', 'bbsSSSSSSSSSSsss', 'bbsSSSSSSSSSSsss', 'bbsSSSSSSSSSSsss', '.bbsSSSSSSSSSsss', '..bbsssssssssssb', '...bbsssssssssb', '.....bbbbbbbb'], -7, -14);
    if (hero.style) put(locks, styles[hero.style], -8, hero.style === 'crest' ? -19 : -16);
    if (hero.style === 'braid') put(locks, ['.jjh', 'jhhj', 'jhj', 'jgj', 'hhj', 'jhj', '.gj', '.hj', '.jj'], -8, -9);
    if (hero.crown) put(hat, hats[hero.crown], hero.crown === 'wizard' ? -11 : -9, { wizard: -21, circlet: -12, horns: -18 }[hero.crown] ?? -16);
    put(head, { human: ['ssb', 'bSb', '.bb'], elf: ['S', 'sSS', '.ssSS', '..bbsb', '...bbb'], fin: ['g...g', 'ag.ag', '.llaa', '..aaa', '.lgda', '...dd'] }[hero.ears], hero.ears === 'human' ? -7 : -10, hero.ears === 'human' ? -7 : -9);
    for (const u of [-1, 5]) put(head, blink ? ['kkk'] : ['kkk', 'wek', 'wek'], u, -8);
    put(head, ['BB'], 3, -4);
    if (hero.kind === 'cat') {
      put(locks, ['h...........h', 'hHh.......hHh', 'hSjh.....hhSj', 'hjhhj...hhjhj', 'jjjj.....jjjj'], -6, -18);
      put(head, ['SSBSS', 'SbSbS'], 1, -5);
      put(body, ['.jj', 'jh', 'hh', 'Hh', '.hj...jj', '..hhhhj', '...jjj'], -13, 11 - flow);
    }
    if (hero.kind === 'orc') put(head, ['w......w','wSbbbbSw','bwwbbwwb','.bbbbbb'], 0, -5);
    if (hero.kind === 'skeleton') put(head, ['kkkk..kkkk','kekk..kekk','kkk.bb.kkk','..skkkss','..sksksk'], -2, -8);
    if (hero.face === 'mask') put(head, ['ffrrrrrRRrr', '.ffrrrrrrrf', '..ffffrrff', '....fffff'], -2, -5);
    if (hero.face === 'beard') put(head, ['j........j', 'jhhjjjjjhh', 'jhhjBBjjhj', '.jhhhjhhj', '..jhhjhj', '...jjjj', '....jj'], -2, -5);
    if (hero.face === 'visor') put(head, ['lllaaaaaaaaa', 'ddkkkkkkkkkd', 'adkeekkkkeek', 'ddaaaaaaaaad', '.ddakaakakd', '..ddkaakdd'], -3, -9);
    const strike = hit === 3 || hit === 4, wind = hit === 2;
    const u = strike ? 12 : wind ? 6 : 9 + stride, v = wind ? 2 : strike ? 5 : 8 - Math.abs(stride);
    arms.line(x + 5, y + 4, x + u, y + v, c.d, 4);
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
    put(arms, ['.ggg', 'gSSsb', 'ossbb', '.bbb'], u - 2, v - 1);
    const left = guard ? 4 : cast ? -12 : -8 - stride, high = guard ? 4 : cast ? -1 : 9 - Math.abs(stride);
    arms.line(x - 5,y + 3,x + left,y + high,c.d,5);
    put(arms, ['..llla', '.llaaad', 'laaaaadd', 'gggggggo', '.dddddd'], -10, 1);
    put(arms, { steel: ['llaaa','aaadd','ggggo'], wraps: ['wwmmm','mmwww','wwmmm'], gold: ['wgggg','ggogg','goooo'] }[hero.cuffs], left - 2, high - 2);
    put(arms, ['sssb','bsbb','.bb'], left - 1, high + 1);
    if (shield === 'kite') put(arm, ['....g', '..ggwgg', 'ggllaaagg', 'glaaaaaag', 'gaaaRaaag', 'oaaRRRado', 'oaaRwrado', '.gaRrrdg', '.gadrddg', '..gdddg', '...gdo', '....o'], left - 5, high - 2);
    if (shield === 'round') put(arm, ['...ggggg','..gtttttg','.gttTttTtg','gttTgggTttg','gtTgwgggTtg','gtTggggoTtg','gtToggooTtg','gttToooTttg','.gttTttTtg','..ottttto','...ooooo'], left - 5,high - 2);
  }
  function frame({ dx = 0, bob = 0, step = 4, lift = 0, air = 0, flow = 0, blink = false, hit = 0, guard = false, fall = 0, flash = false, stride = 0, roll = 0, cast = 0 }) {
    const parts = layers.map(() => new Art(64, 64));
    const pose = { dx, bob, step, lift, air, flow, blink, hit, guard, stride, cast };
    if (compact) tiny(parts, pose);
    else classic(parts, pose);
    const [rear, body, outfit, head, locks, hat, arms, gear, arm, fx] = parts;
    if (hero.crown === 'hood' || hero.crown === 'helm') {
      // Keep the chosen fringe, but tuck tall hair under fitted headwear.
      for (let i = 0; i < locks.data.length; i++) if (!head.data[i]) locks.data[i] = 0;
    }
    // At this scale, internal outlines would paint over the eyes, collar and belt.
    const ink = Core.hexToU32(k);
    for (const a of [rear, body, outfit, head, locks, hat, arms, gear, arm]) {
      if (!a.data.some(Boolean)) continue;
      const line = Core.outline(a.data, 64, 64, ink);
      if (compact && (a === locks || a === hat || a === arms || a === head)) {
        const under = a === locks || a === hat ? head : outfit;
        for (let i = 0; i < line.length; i++) if (under.data[i] && !a.data[i]) line[i] = 0;
      }
      a.data = line;
    }
    if (cast) {
      const cx = anchor.x + dx - (compact ? 7 : 12), cy = (compact ? 43 : 27) - cast * 2;
      fx.stamp(['..e', '.ewe', 'ewwwe', '.ewe', '..e'], cx - 2, cy - 2, c);
      fx.px(cx - cast, cy + 3, c.g).px(cx + cast, cy - 3, w);
    }
    if (fall || roll) {
      const angle = fall || roll, pivot = compact ? 46 : 34;
      const bottom = a => Math.floor(a.data.findLastIndex(Boolean) / 64);
      const tipped = parts.map(a => a.turn(angle, anchor.x, pivot, 0, 32 - pivot));
      const ground = Math.max(...tipped.slice(1, 7).map(bottom));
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
  if (portrait) { frame({}); return doc; }
  anim('idle', [380, 150, 260, 85], i => ({ bob: i === 1 || i === 2 ? 1 : 0, flow: i >> 1, blink: i === 3 }));
  for (const run of [false, true]) anim(run ? 'run' : 'walk', Array(6).fill(run ? 70 : 105), i => ({
    dx: run ? 2 : 0, step: [5, 2, -3, -5, -2, 3][i] * (run ? 1.5 : 1), lift: [0, -3, -2, 0, 3, 2][i],
    stride: [2, 1, -1, -2, -1, 1][i],
    air: run && i % 3 === 2 ? 2 : 0, bob: i % 3 ? 0 : 1, flow: i % 3 + (run ? 2 : 0),
  }));
  anim('jump', [100, 85, 150, 90, 100], i => ({ bob: [2, 0, 0, 0, 2][i], air: [0, 4, 7, 4, 0][i], lift: [0, 3, 4, 2, 0][i], flow: i }));
  anim('attack', [90, 90, 110, 55, 95, 140], i => ({ hit: i, dx: [0, -1, -2, 3, 2, 1][i], step: i === 3 ? 7 : 4, flow: i % 4 }));
  anim('block', [90, 280, 100], i => ({ guard: i !== 2, bob: i === 1 ? 2 : 0, dx: i === 1 ? -2 : 0 }));
  anim('crouch', [100, 280, 110], i => ({ bob: [2, 4, 2][i], step: 6, dx: 1 }));
  anim('roll', [90, 65, 60, 55, 60, 65, 90], i => ({ roll: i * 60, step: 1, bob: 2, blink: i > 0 && i < 6 }));
  anim('cast', [100, 110, 130, 95, 85, 120], i => ({ cast: [0, 1, 2, 4, 5, 0][i], bob: [1, 0, -1, -1, 0, 1][i], flow: i % 3 }));
  anim('hurt', [65, 100, 130], i => ({ blink: true, flash: i === 0, dx: [-1, -3, -1][i], bob: 1 }));
  anim('death', [100, 100, 110, 100, 500], i => ({ blink: true, step: 2, fall: [0, 18, 41, 68, 90][i] }));
  return doc;
};

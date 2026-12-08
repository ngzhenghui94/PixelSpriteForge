'use strict';
// A UI kit: buttons in four states, health/mana/stamina bars from full to empty, a window, inventory slots, an inventory and a title menu.
// Run: node forge.js sprites/examples/ui.js --out build
module.exports = ({ sprite, text, textWidth, panel, button, bar, slot }, o = {}) => {
  const { colour = '#3e8948', window = '#3a4466', frame = '#8b9bb4', ink = '#181425', title = '#fee761' } = o, STATES = ['normal', 'hover', 'pressed', 'disabled'];
  const heading = (a, label, w, y) => { // a centred title and a carved line under it
    text(a, label, Math.ceil((w - textWidth(label)) / 2), y, title, { shadow: ink });
    a.rect(5, y + 8, w - 10, 1, ink).rect(5, y + 9, w - 10, 1, '#5a6988');
  };

  const buttons = sprite({ w: 48, h: 16, name: 'buttons', cols: 4 });
  for (const [label, c] of [['PLAY', colour], ['QUIT', '#b4202a'], ['OPTIONS', '#124e89']])
    buttons.anim(label.toLowerCase(), 4, 200, (a, t, i) => button(a, 0, 0, 48, 16, label, { colour: c, state: STATES[i] })); // one frame per state, in STATES order

  const bars = sprite({ w: 52, h: 8, name: 'bars', cols: 11 });
  for (const [tag, c, segments] of [['health', '#e43b44', 10], ['mana', '#0095e9', 0], ['stamina', '#63c74d', 4]])
    bars.anim(tag, 11, 60, (a, t, i) => bar(a, 0, 0, 52, 8, 1 - i / 10, { colour: c, segments })); // full to empty in tenths: show frame round((1 - hp) * 10)

  const win = sprite({ w: 48, h: 40, name: 'window' }); // 9-slice it: keep the 4-pixel border and stretch the middle
  win.anim('window', 1, 200, a => panel(a, 0, 0, 48, 40, { colour: window, frame }));

  const slots = sprite({ w: 20, h: 20, name: 'slot', cols: 2 });
  slots.anim('empty', 1, 200, a => slot(a, 0, 0, 20)).anim('selected', 1, 200, a => slot(a, 0, 0, 20, { selected: true }));

  const inv = sprite({ w: 80, h: 64, name: 'inventory' }); // the window and slots put together, the second slot selected
  inv.anim('inventory', 1, 200, a => {
    panel(a, 0, 0, 80, 64, { colour: window, frame });
    heading(a, 'ITEMS', 80, 6);
    for (let i = 0; i < 8; i++) slot(a, 7 + (i % 4) * 17, 20 + Math.floor(i / 4) * 17, 15, { colour: window, selected: i === 1 });
    text(a, 'GOLD 120', 7, 55, '#feae34', { shadow: ink });
  });

  const menu = sprite({ w: 96, h: 96, name: 'title_menu' }); // with the middle button hovered and a pointer beside it
  menu.anim('menu', 1, 200, a => {
    panel(a, 0, 0, 96, 96, { colour: window, frame });
    text(a, 'FORGE', Math.ceil((96 - textWidth('FORGE', 2)) / 2), 9, title, { scale: 2, outline: ink, shadow: ink });
    ['NEW GAME', 'CONTINUE', 'QUIT'].forEach((label, i) => button(a, 16, 28 + i * 19, 64, 16, label, { colour: i === 2 ? '#b4202a' : colour, state: i === 1 ? 'hover' : 'normal' }));
    a.stamp(['kk...', 'kyk..', 'kyyk.', 'kyyyk', 'kyyk.', 'kyk..', 'kk...'], 9, 50, { k: ink, y: title }); // the pointer
    text(a, 'V1.0', 88 - textWidth('V1.0'), 86, '#8b9bb4');
  });
  return [buttons, bars, win, slots, inv, menu];
};

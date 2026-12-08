'use strict';
// A character built on the skeleton rig: every animation in every direction from one call, animations named in plain words.
// Run: node forge.js sprites/examples/rigged.js --out build
// Options (from another script, or the command line with --set): node forge.js sprites/examples/rigged.js --set weapon=spear --set dirs=4 --set view=iso
//   --set anims="idle,walk,attack=quick heavy slash,hurt,death"   each is motion words, or tag=words
module.exports = ({ rig }, o = {}) => {
  const { name = 'knight', height = 40, dirs = 8, view = 'top', anims = 'idle,walk,run,attack=heavy overhead slash,hurt,death', ...look } = o;
  const hero = rig({ height, skin: '#e8b796', hair: '#8f563b', shirt: '#3a4466', pants: '#5a4a3a', boots: '#3f2832', gloves: '#743f39', weapon: 'sword', ...look });
  return hero.sheet({ name, dirs, view, anims: String(anims).split(',') });
};

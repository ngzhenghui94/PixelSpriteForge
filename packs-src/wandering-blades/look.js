'use strict';
// The look every sprite of the pack shares. Change it here and the whole pack follows.
module.exports = {
  // every sprite is snapped to this one palette (AAP-64 by Adigun A. Polack), so colours match across the pack
  palette: 'AAP-64',
  cast: [
    { name: 'ronin', armour: '#1e3a6e' }, // the katana wanderer the template was drawn for
    { name: 'twinblade', dual: true, hair: '#3d3846', skin: '#dba882', armour: '#1f5a5a', trousers: '#3a3d49', scarf: '#f0a020', boots: '#2e2a33', gold: '#c0cbdc' },
    { name: 'lancer', weapon: 'spear', hat: 'kasa', hair: '#3d3846', armour: '#7a2e3a', trousers: '#3a3d49', scarf: '#e8d5a8', boots: '#3f2832' },
    { name: 'ranger', weapon: 'bow', hat: 'hood', hatColour: '#3e6b3a', hair: '#b86f50', armour: '#3e6b3a', trousers: '#6b5a3c', scarf: '#d9b36a', boots: '#5a3a2a', long: false },
    { name: 'sage', weapon: 'staff', hat: 'point', beard: true, hair: '#dfe6f0', armour: '#5b3a78', hatColour: '#5b3a78', trousers: '#3b2a52', scarf: '#2ce8f5', boots: '#3f2832', skin: '#e0ac8a' },
    { name: 'bandit', dual: true, hat: 'hood', hatColour: '#3a3d49', hair: '#3d3846', skin: '#c98f6b', armour: '#4a4038', trousers: '#2e2a33', scarf: '#8a2a2a', boots: '#2e2a33', long: false, gold: '#8b9bb4' },
    { name: 'skeleton-warrior', skull: true, skin: '#e3dcc8', armour: '#4a4038', trousers: '#3a3d49', scarf: '#5daf8d', boots: '#3a3d49', steel: '#b3b9d1', gold: '#8b9bb4' },
    { name: 'skeleton-archer', skull: true, weapon: 'bow', skin: '#e3dcc8', armour: '#3b2a52', trousers: '#3a3d49', scarf: '#bc4a9b', boots: '#3a3d49', wood: '#6d5a4a' },
  ],
  // the rules every unit follows, written once so new sprites can copy them
  idle: 190, walk: 105, hurt: [70, 110, 110],
};

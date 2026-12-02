'use strict';
// Several battlers from one template: the way to fill a game, or a pack, with units that belong together.
// Run: node forge.js sprites/examples/roster.js --out build
const battler = require('./battler.js');
module.exports = kit => [
  battler(kit, { name: 'spearman' }),
  battler(kit, { name: 'swordsman', weapon: 'sword', helmet: false, hair: '#c0cbdc', cloth: '#262b44', armour: '#3a4466', cape: '#e43b44', trim: '#feae34' }),
  battler(kit, { name: 'archer', weapon: 'bow', helmet: false, hair: '#b86f50', cloth: '#265c42', armour: '#3e8948', cape: null, trim: '#fee761' }),
  battler(kit, { name: 'mage', weapon: 'staff', helmet: false, hair: '#f6757a', cloth: '#68386c', armour: '#b55088', cape: '#262b44', trim: '#2ce8f5' }),
  battler(kit, { name: 'guard', helmet: true, hair: '#3f2832', cloth: '#743f39', armour: '#feae34', cape: '#124e89', trim: '#ffffff', skin: '#c28569' }),
];

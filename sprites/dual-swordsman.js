'use strict';
// A swordsman with a blade in each hand: black hair, dark teal armour and an amber scarf. Same template as swordsman.js, so the two belong together.
// Animations: idle, walk, attack (a downward cut, then a rising one that crosses it), hurt and death. Run: node forge.js sprites/dual-swordsman.js --out sprites/out
module.exports = kit => require('./swordsman.js')(kit, { name: 'dual-swordsman', dual: true, hair: '#3d3846', skin: '#dba882', armour: '#1f5a5a', trousers: '#3a3d49', scarf: '#f0a020', boots: '#2e2a33', gold: '#c0cbdc' });

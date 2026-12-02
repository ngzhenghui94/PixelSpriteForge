'use strict';
// The cast of the Wandering Blades pack. Every unit comes from the one template, so build, stance, cell size, anchor and animation timing are identical.
// Run: node forge.js packs-src/wandering-blades/heroes.js --out packs/wandering-blades
const hero = require('../../sprites/swordsman.js'), look = require('./look.js');
module.exports = kit => look.cast.map(unit => hero(kit, { ...unit, palette: look.palette }));

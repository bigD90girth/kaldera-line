// Wall-surf tests: the bow wave carries, charges ash, and lets go.
import assert from 'node:assert';
import { SORTIES, baseMods } from '../game/src/data.js';
import { newFlight } from '../game/src/flight.js';
import { SURF, frontX, stepSurf, surfDecisionCall, surfState } from '../game/src/surf.js';

const mods = baseMods();
const so = SORTIES[6]; // VENT RUNNER, wall 210s

// the face sweeps the caldera east to west over the countdown
let f = newFlight(so, mods);
f.wall = so.wall; assert.equal(frontX(f, so), 3600);
f.wall = 0; assert.equal(frontX(f, so), -3600);
f.wall = so.wall / 2; assert.equal(frontX(f, so), 0);

// zones: ahead of the face is surf, behind it is wall, far is clear
f.wall = 118; // front at +446
Object.assign(f, { x: 16, alt: 1520 });
let st = surfState(f, so);
assert.equal(st.zone, 'surf'); assert.equal(st.ahead, 430);
assert.ok(st.quality > 0.98, `peak quality mid-band, got ${st.quality}`);
assert.equal(st.lift, SURF.liftFpm);
f.x = 900; assert.equal(surfState(f, so).zone, 'wall');
f.x = -2000; assert.equal(surfState(f, so).zone, 'clear');
f.x = 16; f.alt = 120; assert.equal(surfState(f, so).zone, 'clear', 'skim altitude is not surf');
f.alt = 1520;

// surfing lifts, speeds, scores — and loads ash
f = newFlight(so, mods);
Object.assign(f, { x: 16, y: 0, alt: 1520, wall: 118, speed: 118, ash: 20, vspeed: 0, score: 0, mult: 2 });
let ev = stepSurf(f, so, mods, 1 / 60);
assert.equal(ev, 'entered');
for (let i = 0; i < 600; i++) { f.x = 16; f.wall = 118; stepSurf(f, so, mods, 1 / 60); }
assert.ok(f.vspeed > 300, `wave lift in vspeed, got ${f.vspeed}`);
assert.ok(f.speed > 126, `wave speed added, got ${f.speed}`);
assert.ok(f.ash > 20 + SURF.ashPerSec * 9, `crest ash loaded, got ${f.ash}`);
assert.ok(f.surfScore > 900, `ride scored, got ${f.surfScore}`);
assert.ok(f.surfBest > 9.9, `ride timed, got ${f.surfBest}`);

// a committed ride banks after commitSecs held in the band
f.surfCommit = SURF.commitSecs;
let banked = null;
for (let i = 0; i < 60 * 12 && !banked; i++) {
  f.x = 16; f.wall = 118;
  const e = stepSurf(f, so, mods, 1 / 60);
  if (e) banked = e;
}
assert.equal(banked, 'banked');

// breaking out of the band early breaks the ride; the face swallows
f.surfCommit = 5; f.surfRide = 4; f.x = -2000;
assert.equal(stepSurf(f, so, mods, 1 / 60), 'broke');
f.surfRide = 4; f.x = 900;
assert.equal(stepSurf(f, so, mods, 1 / 60), 'swallowed');
const ashBefore = f.ash;
for (let i = 0; i < 60; i++) { f.x = 900; f.wall = 118; stepSurf(f, so, mods, 1 / 60); }
assert.ok(f.ash > ashBefore + 6, 'face loads ash fast, no lift bargain');

// the call: two options, numbered consequences, surf-flagged
const call = surfDecisionCall(f, so, mods);
assert.equal(call.surf, true);
assert.equal(call.options.length, 2);
assert.ok(call.options[0].detail.includes(`${SURF.breakPay}cr`));
assert.ok(call.options[1].detail.includes(`${SURF.commitPay}cr`));
assert.ok(call.options[1].detail.includes(`hold ${SURF.commitSecs}s`));

console.log('surf.test.mjs: all assertions passed');

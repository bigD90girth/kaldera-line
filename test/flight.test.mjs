// Headless tests: fly the same flight model the player flies.
import assert from 'node:assert';
import { REFITS, FEATS, SORTIES, STAGES, FRONTS, baseMods } from '../game/src/data.js';
import { ZONES, applyEvent, canWaterLand, decisionCall, gradeLanding, newFlight, stallSpeed, stepFlight } from '../game/src/flight.js';

const mods = baseMods();
const so = SORTIES[4];

// counts in the title are real lists
assert.equal(SORTIES.length, 8); assert.equal(STAGES.length, 24);
assert.equal(FRONTS.length, 4); assert.equal(REFITS.length, 16);
assert.equal(FEATS.length, 20);
// difficulty ramp is monotonic in wind and ash
for (let i = 1; i < 8; i++) {
  assert.ok(SORTIES[i].wind > SORTIES[i - 1].wind, 'wind ramp');
  assert.ok(SORTIES[i].ash > SORTIES[i - 1].ash, 'ash ramp');
  assert.ok(SORTIES[i].wall < SORTIES[i - 1].wall, 'wall ramp');
}

// ash accretion raises the stall, visibly and by the printed amount
assert.equal(Math.round(stallSpeed(0, mods)), 58);
assert.equal(Math.round(stallSpeed(100, mods)), 84);
assert.equal(Math.round(stallSpeed(46, mods)), 70);
assert.ok(stallSpeed(46, mods, 1) < stallSpeed(46, mods), 'flaps buy stall back');

// flying through a column loads the wings; skimming washes them
let f = newFlight(so, mods);
Object.assign(f, { x: ZONES.columns[0].x, y: ZONES.columns[0].y, alt: 1500, ash: 10 });
for (let i = 0; i < 600; i++) { f.x = ZONES.columns[0].x; f.y = ZONES.columns[0].y; stepFlight(f, so, mods, { roll: 0, pitch: 0, throttle: 0 }, 1 / 60); }
assert.ok(f.ash > 48, `column should load ash, got ${f.ash}`);
const dirty = f.ash;
Object.assign(f, { x: -2000, y: 0, alt: 60, speed: 110 });
for (let i = 0; i < 600; i++) { f.alt = 60; f.speed = Math.max(f.speed, 100); stepFlight(f, so, mods, { roll: 0, pitch: 0, throttle: 0 }, 1 / 60); }
assert.ok(f.ash < dirty - 35, `skim should wash ash ${dirty} -> ${f.ash}`);
assert.ok(f.washed > 35, 'washed total tracked');

// squall washes too, thermal lifts at low throttle
f = newFlight(so, mods);
Object.assign(f, { x: ZONES.squall.x, y: ZONES.squall.y, alt: 900, ash: 60 });
for (let i = 0; i < 300; i++) stepFlight(f, so, mods, { roll: 0, pitch: 0, throttle: 0 }, 1 / 60);
assert.ok(f.ash < 30, `squall wash, got ${f.ash}`);
f = newFlight(so, mods);
Object.assign(f, { x: ZONES.thermals[0].x, y: ZONES.thermals[0].y, alt: 1200, throttle: 0.35, speed: 105 });
const alt0 = f.alt;
for (let i = 0; i < 600; i++) { f.x = ZONES.thermals[0].x; f.y = ZONES.thermals[0].y; stepFlight(f, so, mods, { roll: 0, pitch: 0, throttle: 0 }, 1 / 60); }
assert.ok(f.alt > alt0 + 40, `thermal should lift ${alt0} -> ${f.alt}`);

// dirty wings pull the roll with no input
f = newFlight(so, mods); f.ash = 90;
for (let i = 0; i < 300; i++) stepFlight(f, so, mods, { roll: 0, pitch: 0, throttle: 0 }, 1 / 60);
assert.ok(f.bank > 4, `ash roll pull, bank ${f.bank}`);

// stall: slow + dirty = sinking hard
f = newFlight(so, mods); Object.assign(f, { ash: 85, speed: 62, alt: 1500, throttle: 0.1 });
for (let i = 0; i < 180; i++) stepFlight(f, so, mods, { roll: 0, pitch: 0, throttle: 0 }, 1 / 60);
assert.ok(f.env.stalled && f.vspeed < -600, `stall sink ${f.vspeed}`);

// damage events change handling and close the lake
f = newFlight(so, mods);
const msg = applyEvent(f, 'bird');
assert.ok(msg.includes('LEFT FLOAT') && !canWaterLand(f), 'bird strike closes water landing');
const call = decisionCall(f, so, mods);
assert.equal(call.options.length, 2);
assert.ok(call.options[0].detail.includes('cr'), 'decision consequences numbered');
applyEvent(f, 'engine'); assert.ok(f.damage.engineR < 75);

// landing grade rewards slow, soft, centred — against the ash stall
const good = newFlight(so, mods); Object.assign(good, { ash: 20, speed: 70, vspeed: -120, flap: 1 });
const bad = newFlight(so, mods); Object.assign(bad, { ash: 20, speed: 118, vspeed: -640, flap: 0 });
assert.ok(gradeLanding(good, so, mods, 6).points > gradeLanding(bad, so, mods, 90).points + 300);
assert.equal(gradeLanding(good, so, mods, 6).word, 'GREASED');

// every refit changes a real modifier
for (const r of REFITS) {
  const m = baseMods(); const before = JSON.stringify(m); r.apply(m);
  assert.notEqual(JSON.stringify(m), before, `${r.id} must do something`);
}

// a full clean sortie profile stays flyable: speed holds, fuel burns
f = newFlight(SORTIES[0], mods);
for (let i = 0; i < 3600; i++) stepFlight(f, SORTIES[0], mods, { roll: 0.2, pitch: 0.1, throttle: 0 }, 1 / 60);
assert.ok(f.speed > 80 && f.fuel < SORTIES[0].fuel && f.wall < SORTIES[0].wall);

console.log('flight tests: all passed');

// Headless tests: fly the same flight model the player flies.
import assert from 'node:assert';
import { REFITS, FEATS, SORTIES, STAGES, FRONTS, baseMods, buyRefit, draftRefits } from '../game/src/data.js';
import { ZONES, applyEvent, bearingTo, canWaterLand, decisionCall, dispatchWingman, formationQuality, formationSlot, gradeLanding, newFlight, newWingman, radioCallout, squallAt, stallSpeed, stepFlight, stepWingman, weatherFor } from '../game/src/flight.js';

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
const sq0 = squallAt(so, 0);
Object.assign(f, { x: sq0.x, y: sq0.y, alt: 900, ash: 60 });
for (let i = 0; i < 300; i++) { const q = squallAt(so, f.time); f.x = q.x; f.y = q.y; stepFlight(f, so, mods, { roll: 0, pitch: 0, throttle: 0 }, 1 / 60); }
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


// --- R3: the squall drifts, deterministically, and guidance reads it
const sqA = squallAt(so, 0), sqB = squallAt(so, 120);
assert.ok(Math.hypot(sqB.x - sqA.x, sqB.y - sqA.y) > 300, 'squall must move');
assert.deepEqual(squallAt(so, 42), squallAt(so, 42), 'squall path deterministic');
assert.notDeepEqual(squallAt(SORTIES[0], 0), squallAt(so, 0), 'squall differs per sortie');
const wx = weatherFor(so, 0);
assert.ok(wx.gust > wx.wind && wx.label.includes('WX SQUALL DRIFTING'), 'weather label');
f = newFlight(so, mods); Object.assign(f, { x: -300, y: 100 });
const guide = bearingTo(f, sqA);
assert.equal(guide.point, 'SE'); assert.ok(guide.dist > 900 && guide.dist < 1400, `squall guidance ${guide.dist}`);
// wash only works at the moving position, not the old parked spot
f = newFlight(so, mods);
Object.assign(f, { x: ZONES.squall.x, y: ZONES.squall.y, alt: 900, ash: 60 });
for (let i = 0; i < 120; i++) stepFlight(f, so, mods, { roll: 0, pitch: 0, throttle: 0 }, 1 / 60);
assert.ok(f.ash > 55, `old squall spot must not wash, got ${f.ash}`);

// --- R3: Second Seven holds echelon, falls loose, takes work
f = newFlight(so, mods); Object.assign(f, { x: -300, y: 100, alt: 1520, heading: 84, bank: 10 });
let w = newWingman(f);
assert.equal(w.quality, 'tight');
assert.ok(formationQuality(w, f).dist < 5, 'starts on her slot');
for (let i = 0; i < 600; i++) stepWingman(w, f, so, 1 / 60);
assert.equal(w.quality, 'tight', 'steady flying keeps her tight');
// hard bank throws her loose and dispatch is refused with a reason
f.bank = 42; f.heading = 150;
for (let i = 0; i < 240; i++) { f.heading = (f.heading + 0.55) % 360; stepWingman(w, f, so, 1 / 60); }
assert.equal(w.quality, 'loose', `hard bank should loosen her, dist ${w.slotDist}`);
let res = dispatchWingman(w, f, { kind: 'pod', x: 650, y: -250 });
assert.ok(!res.ok && res.reason.includes('loose'), 'loose dispatch refused');
// settle down: she closes up, dispatch flies the leg and delivers
f.bank = 8;
for (let i = 0; i < 900 && w.quality !== 'tight'; i++) stepWingman(w, f, so, 1 / 60);
assert.equal(w.quality, 'tight', 'she rejoins when you fly steady');
res = dispatchWingman(w, f, { kind: 'pod', x: 650, y: -250, label: 'POD RING' });
assert.ok(res.ok && res.eta >= 6, 'tight dispatch accepted');
let delivered = false;
for (let i = 0; i < 60 * 60 && !delivered; i++) {
  stepWingman(w, f, so, 1 / 60);
  if (w.event === 'delivered') delivered = true;
}
assert.ok(delivered && w.delivered === 1 && w.mode === 'returning', 'she flies it and delivers');
assert.ok(!dispatchWingman(w, f, { kind: 'pickup', x: 0, y: 0 }).ok, 'no double dispatch');
for (let i = 0; i < 60 * 30 && w.mode !== 'formation'; i++) stepWingman(w, f, so, 1 / 60);
assert.equal(w.mode, 'formation', 'she comes back to the wing');
// her ash loads in a column like yours
w = newWingman(f); const slot = formationSlot(f);
Object.assign(w, { x: ZONES.columns[0].x, y: ZONES.columns[0].y, ash: 10 });
f.x = w.x - (slot.x - f.x); // keep slot near her so she stays in the column
for (let i = 0; i < 300; i++) { w.x = ZONES.columns[0].x; w.y = ZONES.columns[0].y; stepWingman(w, f, so, 1 / 60); }
assert.ok(w.ash > 22, `wingman ash loads, got ${w.ash}`);

// --- R3: radio callouts fire off thresholds, once, with numbers
f = newFlight(so, mods);
Object.assign(f, { ash: 46, fuel: 118, wall: 192, speed: 124, x: -300, y: 100 });
let fired = new Set();
w = { quality: 'tight', mode: 'formation', ash: 31 };
let rcall = radioCallout({ f, sortie: so, mods, wingman: w, fired });
assert.ok(rcall && rcall.id === 'squallnear' && rcall.who.includes('Second Seven'), `squall callout ${rcall?.id}`);
fired.add(rcall.id);
rcall = radioCallout({ f, sortie: so, mods, wingman: w, fired });
assert.ok(rcall && rcall.id === 'ashmid', 'next callout after firing squall');
f.wall = 45; fired = new Set();
rcall = radioCallout({ f, sortie: so, mods, wingman: w, fired });
assert.equal(rcall.id, 'wall60', 'wall beats everything');
f = newFlight(so, mods); Object.assign(f, { ash: 5, fuel: 200, wall: 290, speed: 130, x: -3000, y: 2000 });
assert.equal(radioCallout({ f, sortie: so, mods, wingman: { quality: 'tight', mode: 'formation' }, fired: new Set() }), null,
  'quiet sky, quiet radio');

// --- R3: refit draft deals 3 unowned, deterministic, buys honestly
const owned = new Set(['ashplow', 'washbar', 'bigfloats', 'tank', 'trimtab', 'wiper']);
const draft = draftRefits(owned, 5);
assert.equal(draft.length, 3);
assert.equal(new Set(draft.map((r) => r.id)).size, 3, 'three distinct cards');
assert.ok(draft.every((r) => !owned.has(r.id)), 'never deals a fitted refit');
assert.deepEqual(draftRefits(owned, 5).map((r) => r.id), draft.map((r) => r.id), 'same seed, same hand');
for (let seed = 1; seed <= 24; seed++) assert.equal(draftRefits(owned, seed).length, 3, `seed ${seed} deals 3`);
assert.equal(draftRefits(new Set(REFITS.map((r) => r.id)), 3).length, 0, 'empty bench, empty draft');
const m2 = baseMods(); const before = JSON.stringify(m2);
const buy = buyRefit(owned, m2, 2140, draft[0].id);
assert.ok(buy.ok && buy.credits === 2140 - draft[0].cost && owned.has(draft[0].id), 'draft buy lands');
assert.notEqual(JSON.stringify(m2), before, 'bought refit changes a real number');
assert.ok(!buyRefit(owned, m2, 9999, draft[0].id).ok, 'no buying twice');
assert.ok(!buyRefit(owned, m2, 10, draft[1].id).ok, 'no buying on empty pockets');

console.log('flight tests: all passed');

// --- FINAL: night instrument approach, flare path, glass closing
import { FLARE_PATH, approachState, gradeInstrument, isNight, nightDecisionCall, talkDown } from '../game/src/night.js';
import { glassRate } from '../game/src/flight.js';
const night8 = SORTIES[7];
assert.ok(isNight(night8) && !isNight(SORTIES[0]), 'only the finale is full dark');
assert.equal(SORTIES.filter((s) => s.night).length, 1, 'one night sortie');
// on the glide, on the centreline: needles crossed
f = newFlight(night8, mods);
Object.assign(f, { x: -888, y: 215, alt: 520, heading: 84 });
const lane = { x: 1500, y: -100, heading: 82 };
let app = approachState(f, lane);
assert.ok(app.dist > 2300 && app.dist < 2500, `approach dist ${app.dist}`);
assert.ok(app.centred && Math.abs(app.locDots) < 0.6, `centred needles loc ${app.loc} gs ${app.gs}`);
assert.ok(!app.decision, 'above decision height');
// wide and low: needles pinned, talk-down says the correction
Object.assign(f, { x: -888, y: 700, alt: 180 });
app = approachState(f, lane);
assert.ok(Math.abs(app.locDots) > 1 && app.gs < -100, `wide/low loc ${app.loc} gs ${app.gs}`);
assert.ok(app.decision, 'below decision height');
const td = talkDown(app);
assert.ok(td.who.includes('Maren') && td.line.includes('Decision height'), 'talk-down at decision');
// centred at decision: land her
Object.assign(f, { x: 1100, y: -60, alt: 150 });
app = approachState(f, lane);
assert.ok(talkDown(app).line.includes('flare') || talkDown(app).line.includes('Flares'), 'centred talk-down');
// instrument grade: crossed needles pay, wide in the dark costs
const crossed = gradeInstrument(approachState({ x: 1462, y: -96, alt: 40 }, lane));
assert.equal(crossed.word, 'NEEDLES CROSSED'); assert.equal(crossed.points, 320);
const wide = gradeInstrument(approachState({ x: 900, y: 500, alt: 40 }, lane));
assert.ok(wide.points < 0, `wide grade ${wide.points}`);
// night decision call: two numbered options, darkness priced
f = newFlight(night8, mods); Object.assign(f, { ash: 52, glass: 64, wall: 168 });
const ncall = nightDecisionCall(f, night8, mods);
assert.equal(ncall.options.length, 2);
assert.ok(ncall.options[0].label.includes('FLARE PATH') && ncall.options[1].detail.includes('22 kg'),
  'night call prices the go-around');
assert.ok(ncall.body.includes('64%'), 'night call reads the glass');
// glass closes at night even outside the columns, faster near the wall
f = newFlight(night8, mods); f.wall = night8.wall;
const earlyRate = glassRate(f, night8, false);
f.wall = 20;
assert.ok(glassRate(f, night8, false) > earlyRate && earlyRate > 0, 'night glass closes, faster late');
assert.equal(glassRate(f, SORTIES[0], false), 0, 'day glass only dusts in columns');
f = newFlight(night8, mods); Object.assign(f, { x: -3000, y: 2000, alt: 900, glass: 10 });
for (let i = 0; i < 600; i++) stepFlight(f, night8, mods, { roll: 0, pitch: 0, throttle: 0 }, 1 / 60);
assert.ok(f.glass > 20, `glass closes in dark air, got ${f.glass}`);
// wipe still buys it back (main.js key V subtracts 55)
assert.ok(FLARE_PATH.pairs >= 12 && FLARE_PATH.decisionFt === 220, 'flare path geometry real');

console.log('night tests: all passed');

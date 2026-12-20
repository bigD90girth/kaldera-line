// KALDERA LINE — campaign data. Eight evacuation sorties over a caldera
// lake, three stages each, four ash fronts closing the fields one by one.
// Every count in the title is a real list below: 8 sorties, 24 stages,
// 4 ash fronts, 16 refits, 20 feats. Difficulty climbs CALM to ERUPTING
// and the ramp is printed on the campaign screen, not hidden in code.

export const FRONTS = [
  { name: 'ASH FRONT I — THE GREY VEIL', wind: 9, wallSpeed: 1.0, note: 'Ash drifts over the north rim. The lake lanes stay open.' },
  { name: 'ASH FRONT II — SISTER COLUMN', wind: 15, wallSpeed: 1.25, note: 'A second column stands up over the vents. Shortcuts get dirty.' },
  { name: 'ASH FRONT III — THE LONG DUSK', wind: 21, wallSpeed: 1.55, note: 'Light goes early. Squalls are the only clean water left.' },
  { name: 'ASH FRONT IV — ERUPTION', wind: 28, wallSpeed: 1.9, note: 'The wall walks. Land on the lake or do not land at all.' },
];

// wind kt, wall seconds, ring radius, fuel kg, ash rate, damage event
export const SORTIES = [
  { id: 1, name: 'FIRST LIGHT OVER THE LAKE', place: 'Tarnwick Observatory', diff: 'CALM', front: 0, wind: 9, wall: 300, ring: 46, fuel: 210, ash: 0.55, evac: 4, pods: 2, event: null,
    brief: 'Lift four observers off Tarnwick pier before the veil reaches the lane. Easy air, clean wings, learn the skim.' },
  { id: 2, name: 'SENSOR PODS FOR THE VENTS', place: 'Sulphur Steps', diff: 'CALM', front: 0, wind: 11, wall: 285, ring: 42, fuel: 200, ash: 0.7, evac: 0, pods: 3, event: null,
    brief: 'Drop three sensor pods through the vent rings. The thermals will carry you if you let them.' },
  { id: 3, name: 'THE BIRD STRIKE RUN', place: 'Gullroost Buoys', diff: 'RESTLESS', front: 1, wind: 15, wall: 270, ring: 40, fuel: 195, ash: 0.9, evac: 6, pods: 2, event: 'bird',
    brief: 'Six souls at Gullroost and the gulls are up in a panic. Watch the left float on the way home.' },
  { id: 4, name: 'SQUALL TAXI', place: 'Rainhouse Clinic', diff: 'RESTLESS', front: 1, wind: 17, wall: 255, ring: 37, fuel: 185, ash: 1.1, evac: 5, pods: 2, event: 'flap',
    brief: 'A clinic run through the sister column. The rain squall is your wash rack — use it or stall slow.' },
  { id: 5, name: 'ASH ON THE WINGS', place: 'Cinderfall Post', diff: 'RESTLESS', front: 2, wind: 20, wall: 240, ring: 34, fuel: 175, ash: 1.35, evac: 7, pods: 3, event: 'engine',
    brief: 'Cinderfall is already grey. Every shortcut through the column costs stall margin you can read on the tape.' },
  { id: 6, name: 'THE LONG DUSK FERRY', place: 'Emberwick Village', diff: 'ERUPTING', front: 2, wind: 23, wall: 225, ring: 31, fuel: 165, ash: 1.55, evac: 8, pods: 2, event: 'aileron',
    brief: 'Eight villagers, one amphibian, light failing. Split flaps roll the aeroplane — plan the approach early.' },
  { id: 7, name: 'VENT RUNNER', place: 'The Boiling Shore', diff: 'ERUPTING', front: 3, wind: 26, wall: 210, ring: 28, fuel: 155, ash: 1.8, evac: 3, pods: 4, event: 'float',
    brief: 'Four pods into the boiling shore rings, three engineers out. The strongest lift lives inside the dirtiest air.' },
  { id: 8, name: 'LAST PLANE OUT OF KALDERA', place: 'Caldera Rim Station', diff: 'ERUPTING · NIGHT', front: 3, wind: 29, wall: 195, ring: 25, fuel: 145, ash: 2.1, evac: 9, pods: 3, event: 'engine', night: true,
    brief: 'Nine people on the rim station roof, full dark, the wall already walking. Home is a flare path, two needles and Maren talking you down. Nobody else is coming. It is you.' },
];

// Three stages per sortie: out, work, home. Objectives are checked live.
export const STAGES = SORTIES.flatMap((s) => [
  { sortie: s.id, n: 1, name: 'CLIMB OUT', goal: `Thread the departure ring over the lake, heading for ${s.place}.` },
  { sortie: s.id, n: 2, name: s.pods && s.evac ? 'PODS + PICKUP' : s.pods ? 'POD DROPS' : 'PICKUP', goal: s.pods ? `Drop ${s.pods} sensor pod${s.pods > 1 ? 's' : ''} through the glowing rings.` : `Touch down at ${s.place} and lift ${s.evac} people.` },
  { sortie: s.id, n: 3, name: s.night ? 'NIGHT INSTRUMENT APPROACH' : 'RUN FOR THE LANE',
    goal: s.night ? 'Full dark: fly the flare path on needles and radio, graded on the instruments at touchdown.'
      : 'Beat the ash wall home and put her on Lake Lane 4, graded on speed, centreline and sink.' },
]);

// Sixteen refits. Each one changes a number the flight model actually
// reads; the campaign screen shows the fitted ones by name.
export const REFITS = [
  { id: 'ashplow', name: 'ASH PLOW LEADING EDGES', cost: 300, desc: 'Ash accretes 35% slower.', apply: (m) => { m.ashRate *= 0.65; } },
  { id: 'washbar', name: 'SPRAY WASH BAR', cost: 260, desc: 'Lake skim washes ash twice as fast.', apply: (m) => { m.washRate *= 2; } },
  { id: 'bigfloats', name: 'ROUGH-WATER FLOATS', cost: 240, desc: 'Water landings forgive +6 kt and sink.', apply: (m) => { m.floatBonus += 6; } },
  { id: 'feather', name: 'AUTO-FEATHER PROPS', cost: 320, desc: 'A rough engine loses half the thrust.', apply: (m) => { m.engineLoss *= 0.5; } },
  { id: 'tank', name: 'FERRY TANK +40 KG', cost: 280, desc: 'Forty extra kilos of fuel every sortie.', apply: (m) => { m.fuelBonus += 40; } },
  { id: 'trimtab', name: 'ASH TRIM TAB', cost: 220, desc: 'Roll pull from dirty wings halved.', apply: (m) => { m.rollPull *= 0.5; } },
  { id: 'wiper', name: 'GLASS WIPER MOTOR', cost: 180, desc: 'Cockpit glass wipes itself, slowly.', apply: (m) => { m.autoWipe = true; } },
  { id: 'podrack', name: 'POD RACK, QUICK RELEASE', cost: 200, desc: 'Pod drops score +50% and reload faster.', apply: (m) => { m.podScore *= 1.5; } },
  { id: 'thermal', name: 'THERMAL SNIFFER', cost: 340, desc: 'Vent lift +40%, marked on the chart.', apply: (m) => { m.thermal *= 1.4; } },
  { id: 'stallhorn', name: 'STALL HORN + SHAKER', cost: 190, desc: 'Warning 8 kt earlier, streak kept.', apply: (m) => { m.stallWarn += 8; } },
  { id: 'lamp', name: 'LAKE LANE LAMPS', cost: 210, desc: 'Centreline window wider; night flare path burns brighter.', apply: (m) => { m.laneWindow *= 1.5; } },
  { id: 'radio', name: 'OBSERVATORY UPLINK', cost: 230, desc: 'Decision calls pay +25%.', apply: (m) => { m.decisionPay *= 1.25; } },
  { id: 'skin', name: 'CERAMIC ASH SKIN', cost: 380, desc: 'Stall penalty from ash load −30%.', apply: (m) => { m.stallAsh *= 0.7; } },
  { id: 'gust', name: 'GUST DAMPERS', cost: 270, desc: 'Turbulence in columns −45%.', apply: (m) => { m.turb *= 0.55; } },
  { id: 'seat', name: 'NINTH SEAT, FOLDING', cost: 250, desc: 'Evacuees pay +30% a head.', apply: (m) => { m.evacPay *= 1.3; } },
  { id: 'charm', name: 'RIM STATION CHARM', cost: 150, desc: 'Multiplier streak decays half as fast.', apply: (m) => { m.streakDecay *= 0.5; } },
];

export function baseMods() {
  return { ashRate: 1, washRate: 1, floatBonus: 0, engineLoss: 1, fuelBonus: 0, rollPull: 1,
    autoWipe: false, podScore: 1, thermal: 1, stallWarn: 0, laneWindow: 1, decisionPay: 1,
    stallAsh: 1, turb: 1, evacPay: 1, streakDecay: 1 };
}

// Twenty feats, each checked against live flight state.
export const FEATS = [
  { id: 'cleanwings', name: 'CLEAN WINGS', desc: 'Finish a sortie under 10% ash load.' },
  { id: 'dirtyshortcut', name: 'DIRTY SHORTCUT', desc: 'Cross an ash column and still land.' },
  { id: 'skimwash', name: 'SKIM WASH', desc: 'Wash 40 points of ash off on the lake.' },
  { id: 'squallbath', name: 'SQUALL BATH', desc: 'Wash ash in a rain squall.' },
  { id: 'thermalrider', name: 'THERMAL RIDER', desc: 'Gain 300 ft in a vent thermal, throttle low.' },
  { id: 'ringstreak', name: 'ON THE LINE', desc: 'Thread 3 rings in one sortie.' },
  { id: 'podace', name: 'POD ACE', desc: 'Drop every pod of a sortie through its ring.' },
  { id: 'greased', name: 'GREASED IT', desc: 'Land with sink under 120 fpm.' },
  { id: 'centreline', name: 'CENTRELINE', desc: 'Land within a boat-length of lane centre.' },
  { id: 'bingo', name: 'BINGO FUEL', desc: 'Land with under 15 kg in the tanks.' },
  { id: 'heavyash', name: 'HEAVY ASH', desc: 'Land carrying over 70% ash load.' },
  { id: 'onefloat', name: 'ONE FLOAT', desc: 'Land on the strip with a float damaged.' },
  { id: 'splitflap', name: 'SPLIT FLAPS', desc: 'Land with a jammed flap.' },
  { id: 'roughengine', name: 'ROUGH ENGINE', desc: 'Bring her home on a rough engine.' },
  { id: 'callmade', name: 'CALL MADE', desc: 'Answer 5 decision calls.' },
  { id: 'presson', name: 'PRESS ON', desc: 'Choose PRESS ON and still make the lane.' },
  { id: 'caldera8', name: 'CALDERA ×8', desc: 'Hold the ×8 multiplier for 10 seconds.' },
  { id: 'allout', name: 'ALL OUT', desc: 'Evacuate every soul in the campaign.' },
  { id: 'eightlanes', name: 'EIGHT LANES', desc: 'Finish all 8 sorties.' },
  { id: 'lastplane', name: 'LAST PLANE OUT', desc: 'Fly the night flare path home on sortie 8.' },
];

export const RADIO = [
  ['Maren · Rim Station', 'Ash wall is walking, Seven. Lane 4 lamps are lit, wind down the lake. Come home.'],
  ['Maren · Rim Station', 'Column over the vents is thick today. Through it is quick, and dirty. Your call.'],
  ['Tomas · Observatory', 'Pods are talking already. The mountain is clearing its throat, Seven.'],
  ['Maren · Rim Station', 'Squall line south of the island — free wash if you can reach it.'],
  ['Tomas · Observatory', 'Stall margin is on your tape, not in my voice. Watch the red band grow.'],
  ['Maren · Rim Station', 'People on the pier are waving. They can see your spray from here.'],
  ['Tomas · Observatory', 'Thermal over the boiling shore is strong. So is the ash inside it.'],
  ['Maren · Rim Station', 'Last plane out, Seven. Nobody else is coming. It is you.'],
  ['Maren · Rim Station', 'Flare path is lit on Lane 4, Seven. Two rows of fire on black water. Fly the needles to it.'],
  ['Ilya · Second Seven', 'I have your nav lights and nothing else, Seven. Stay on the glide and I stay on your wing.'],
];

export const MULTIPLIERS = [
  { name: 'STEADY', x: 1 }, { name: 'TRIMMED', x: 2 },
  { name: 'ON THE LINE', x: 4 }, { name: 'CALDERA', x: 8 },
];

// ------------------------------------------------------ refit draft
// Between sorties the hangar does not sell you the whole wall. You
// get three refits on the bench, you pick one, the other two go back
// on the shelf. The rotation is deterministic — seeded by the
// sortie you just flew — so the same campaign always deals the same
// hand, and fitted refits never come back into the pool.
export function draftRefits(owned, seed = 1) {
  const pool = REFITS.filter((r) => !owned.has(r.id));
  if (pool.length <= 3) return pool;
  const picks = [];
  // a stride coprime with the pool size walks the whole shelf
  // before it repeats — stride 5 on a pool of 10 would deal the
  // same two cards forever
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const stride = [5, 3, 7, 4, 9].find((s) => gcd(s, pool.length) === 1) ?? 1;
  let i = Math.abs(Math.floor(seed) * 5 + 2) % pool.length;
  while (picks.length < 3) {
    if (!picks.includes(pool[i])) picks.push(pool[i]);
    i = (i + stride) % pool.length;
  }
  return picks;
}

// Buy one drafted refit. Pure bookkeeping in, verdict out: the
// caller owns credits/owned/mods and only mutates on an ok.
export function buyRefit(owned, mods, credits, id) {
  const refit = REFITS.find((r) => r.id === id);
  if (!refit) return { ok: false, reason: 'No such refit on the bench.' };
  if (owned.has(id)) return { ok: false, reason: `${refit.name} is already fitted.` };
  if (credits < refit.cost)
    return { ok: false, reason: `${refit.name} costs ${refit.cost}cr — you hold ${credits}cr.` };
  owned.add(id); refit.apply(mods);
  return { ok: true, refit, credits: credits - refit.cost };
}

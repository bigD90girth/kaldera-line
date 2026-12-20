// KALDERA LINE — the flight model. Pure functions, no canvas, so the
// headless tests fly the same aeroplane the player does.
//
// The signature is ash accretion: flying through a volcanic ash column
// loads the wings, the stall speed creeps up (the red band on the speed
// tape), the dirtier wing pulls the roll, and climb dies a little.
// Skimming the lake or threading a rain squall washes it off. Vent
// thermals give free lift, and the strongest lift sits inside the
// dirtiest air — altitude, speed and cleanliness trade against each
// other on every sortie.

export const CLEAN_STALL = 58; // kt, clean wings, flaps up

export function stallSpeed(ashLoad, mods, flap = 0) {
  // 100% ash load adds 26 kt of stall before refits; flaps buy 9 back.
  return CLEAN_STALL + (ashLoad / 100) * 26 * (mods?.stallAsh ?? 1) - flap * 9;
}

export function newFlight(sortie, mods) {
  return {
    // position over the caldera lake, metres from lake centre
    x: -2600, y: 900, alt: 1450, // ft
    heading: 82, speed: 118, vspeed: 0, bank: 0, pitch: 0,
    throttle: 0.62, flap: 0,
    ash: 6, fuel: sortie.fuel + mods.fuelBonus, fuelUsed: 0,
    damage: { floatL: 100, floatR: 100, engineL: 100, engineR: 100, flap: 100, aileron: 100 },
    score: 0, streak: 0, streakTime: 0, mult: 0,
    rings: 0, podsDropped: 0, podsHit: 0, evacuees: 0,
    washed: 0, thermalGain: 0, calls: 0, pressedOn: false,
    glass: 0, // ash dusting on cockpit glass 0..100
    wall: sortie.wall, time: 0, landed: false, crashed: false,
    feedback: '', feedbackT: 0, cleanTime: 0,
    surf: null, surfTime: 0, surfBest: 0, surfScore: 0, surfRide: 0, surfCommit: 0, surfEntered: false,
  };
}

// World zones, metres from lake centre. Columns dirty you, thermals lift
// you, the squall washes you, the lane is where you put her down.
export const ZONES = {
  columns: [
    { x: 500, y: -300, r: 950, name: 'VENT COLUMN' },
    { x: 2100, y: 700, r: 750, name: 'SISTER COLUMN' },
    { x: -900, y: -1500, r: 650, name: 'NORTH VEIL' },
  ],
  thermals: [
    { x: 500, y: -300, r: 700, lift: 920 },
    { x: 2100, y: 700, r: 520, lift: 720 },
    { x: -1600, y: 300, r: 460, lift: 540 },
  ],
  squall: { x: 300, y: 1900, r: 850, name: 'RAIN SQUALL' },
  lane: { x: -2600, y: 900, heading: 82, name: 'LAKE LANE 4' },
  strip: { x: 2900, y: -1900, heading: 140, name: 'RIM STRIP 14' },
};

// The rain squall is not parked any more. It drifts on a wind-driven
// path that depends on the sortie, so the wash rack moves and the
// chart marker, the HUD guidance and the wash itself all read the
// same moving position. Deterministic: same sortie, same clock,
// same squall — the tests can chase it.
export function squallAt(sortie, time) {
  const id = sortie?.id ?? 1;
  return {
    x: 250 + 1000 * Math.sin(time * 0.012 + id * 1.35),
    y: 800 + 650 * Math.cos(time * 0.010 + id * 0.9),
    r: ZONES.squall.r, name: 'RAIN SQUALL',
  };
}

// Per-sortie weather, printed in the HUD. Gusts and the squall's
// drift direction come from the sortie's own wind and front.
export function weatherFor(sortie, time = 0) {
  const a = squallAt(sortie, time), b = squallAt(sortie, time + 30);
  const dx = b.x - a.x, dy = b.y - a.y;
  const drift = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'E' : 'W') : (dy < 0 ? 'N' : 'S');
  const gust = sortie.wind + 5 + sortie.front * 2;
  return { wind: sortie.wind, gust, drift,
    label: `WX SQUALL DRIFTING ${drift} · WIND ${sortie.wind} KT GUST ${gust}` };
}

// Compass bearing + distance from the aeroplane to a world point,
// for guidance lines like "SQUALL WASH 1.1 km NE".
export function bearingTo(f, p) {
  const dx = p.x - f.x, dy = p.y - f.y;
  const deg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return { deg: Math.round(deg), point: pts[Math.round(deg / 45) % 8],
    dist: Math.hypot(dx, dy) };
}

export function inZone(x, y, z) {
  const dx = x - z.x, dy = y - z.y;
  return dx * dx + dy * dy < z.r * z.r;
}
export function zoneStrength(x, y, z) {
  const d = Math.hypot(x - z.x, y - z.y);
  return Math.max(0, 1 - d / z.r);
}

// One physics step. input: {roll:-1..1, pitch:-1..1, throttle:-1..1}
export function stepFlight(f, sortie, mods, input, dt) {
  if (f.landed || f.crashed) return f;
  f.time += dt;
  f.wall = Math.max(0, f.wall - dt);

  const inColumn = ZONES.columns.some((z) => inZone(f.x, f.y, z));
  const thermal = ZONES.thermals.reduce((best, z) =>
    Math.max(best, zoneStrength(f.x, f.y, z) * z.lift), 0) * mods.thermal;
  const squall = squallAt(sortie, f.time);
  const inSquall = inZone(f.x, f.y, squall);
  const skimming = f.alt < 90 && f.speed > 72;

  // --- ash accretion and wash-off, the whole game in four lines
  if (inColumn) f.ash = Math.min(100, f.ash + sortie.ash * 3.1 * mods.ashRate * dt);
  if (skimming) {
    const washed = Math.min(f.ash, 14 * mods.washRate * dt);
    f.ash -= washed; f.washed += washed;
  }
  if (inSquall) {
    const washed = Math.min(f.ash, 9 * mods.washRate * dt);
    f.ash -= washed; f.washed += washed;
  }
  f.glass = Math.min(100, Math.max(0, f.glass
    + glassRate(f, sortie, inColumn) * dt - (inSquall ? 6 * dt : 0) - (mods.autoWipe ? 1.2 * dt : 0)));

  // --- controls, with damage and ash pulling at the airframe
  const ashPull = (f.ash / 100) * 7 * mods.rollPull; // deg of unwanted bank
  const aileronPull = f.damage.aileron < 70 ? 9 : 0;
  const flapPull = f.flap > 0 && f.damage.flap < 70 ? 11 : 0;
  const targetBank = input.roll * 42 + ashPull + aileronPull + flapPull;
  f.bank += (targetBank - f.bank) * Math.min(1, dt * 2.6);
  f.pitch += (input.pitch * 13 - f.pitch) * Math.min(1, dt * 2.2);
  f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0, 1);

  // --- thrust, drag, energy. A rough engine and dirty wings both bite.
  const engineHealth = (f.damage.engineL + f.damage.engineR) / 200;
  const thrust = f.throttle * 128 * (1 - (1 - engineHealth) * 0.55 * mods.engineLoss);
  const drag = 34 + f.ash * 0.16 + f.flap * 13 + Math.abs(f.bank) * 0.22;
  const climbCost = Math.max(0, f.pitch) * 1.15;
  const diveGain = Math.max(0, -f.pitch) * 1.5;
  f.speed = clamp(f.speed + (thrust - drag - climbCost + diveGain) * dt * 0.55, 34, 196);

  const stall = stallSpeed(f.ash, mods, f.flap);
  const stalled = f.speed < stall;
  const liftV = stalled ? -1150
    : f.pitch * 62 + thermal - (f.ash / 100) * 190 - (72 - Math.min(72, f.speed)) * 6;
  f.vspeed += (liftV - f.vspeed) * Math.min(1, dt * 1.8);
  if (thermal > 60 && f.throttle < 0.45 && f.vspeed > 0) f.thermalGain += f.vspeed * dt / 60;
  f.alt = Math.max(0, f.alt + f.vspeed * dt / 60);

  // --- heading and position; bank turns her, wind pushes her
  const turnRate = f.bank * 0.42 * (118 / Math.max(60, f.speed));
  f.heading = (f.heading + turnRate * dt + 360) % 360;
  const rad = (f.heading * Math.PI) / 180;
  const ms = f.speed * 0.514;
  f.x += Math.sin(rad) * ms * dt + sortie.wind * 0.14 * dt;
  f.y -= Math.cos(rad) * ms * dt;
  const r = Math.hypot(f.x, f.y);
  if (r > 4200) { f.x *= 4200 / r; f.y *= 4200 / r; } // caldera rim

  // --- fuel: throttle and climb burn it, thermals save it
  const burn = (0.16 + f.throttle * 0.62) * dt;
  f.fuel = Math.max(0, f.fuel - burn); f.fuelUsed += burn;
  if (f.fuel <= 0) f.throttle = 0;

  // --- clean-flying streak and the multiplier ladder
  const clean = !stalled && Math.abs(f.bank) < 34 && f.ash < 78;
  if (clean) { f.cleanTime += dt; f.streakTime += dt; }
  else { f.cleanTime = 0; f.streakTime = Math.max(0, f.streakTime - dt * 2 * mods.streakDecay); }
  f.mult = f.streakTime > 42 ? 3 : f.streakTime > 24 ? 2 : f.streakTime > 9 ? 1 : 0;

  f.env = { inColumn, inSquall, skimming, thermal, stall, stalled, squall };
  return f;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Ash on the cockpit glass, percent a second. By day only the
// columns dust it. On the night sortie the dark air itself is full
// of ash, so the glass closes the whole way in, faster as the wall
// nears — wipe it (V) or land on instruments alone.
export function glassRate(f, sortie, inColumn) {
  if (!sortie?.night) return inColumn ? 2.6 : 0;
  const wallNear = 1 - Math.min(1, Math.max(0, f.wall / Math.max(1, sortie.wall)));
  return 1.15 + wallNear * 1.5 + (inColumn ? 2.2 : 0);
}

// Landing grade: speed against the (ash-raised) stall, sink, centreline.
// A damaged float closes the lake; the strip stays open, further away.
export function gradeLanding(f, sortie, mods, laneOffsetM) {
  const stall = stallSpeed(f.ash, mods, f.flap);
  const over = f.speed - stall;
  const sink = Math.abs(Math.min(0, f.vspeed));
  const centre = Math.abs(laneOffsetM);
  let points = 1000;
  points -= Math.max(0, over - 14) * 16;
  points -= Math.max(0, sink - 160) * 1.1;
  points -= Math.max(0, centre - 18 * mods.laneWindow) * 2.4;
  points = Math.max(0, Math.round(points));
  const word = points >= 880 ? 'GREASED' : points >= 700 ? 'SMOOTH'
    : points >= 480 ? 'FIRM' : points >= 240 ? 'ROUGH' : 'ARRIVAL';
  return { points, word, over: Math.round(over), sink: Math.round(sink), centre: Math.round(centre), stall: Math.round(stall) };
}

export function canWaterLand(f) {
  return f.damage.floatL >= 55 && f.damage.floatR >= 55;
}

// The decision call: two options, numbered consequences, no free lunch.
export function decisionCall(f, sortie, mods) {
  const stall = Math.round(stallSpeed(f.ash, mods, f.flap));
  const wall = fmtClock(f.wall);
  if (!canWaterLand(f)) {
    return {
      title: `FLOAT DAMAGED — CALL`,
      body: `Left float ${Math.round(f.damage.floatL)}%. The lake will not take her like this.`,
      options: [
        { key: '1', label: 'RIM STRIP 14', detail: `dry strip, pay ${Math.round(420 * mods.decisionPay)}cr, wall ${wall}` },
        { key: '2', label: 'PRESS ON, LAKE ANYWAY', detail: `pay ${Math.round(700 * mods.decisionPay)}cr if she floats, stall ${stall}` },
      ],
    };
  }
  if (f.fuel < 55) {
    return {
      title: `BINGO FUEL — ${Math.round(f.fuel)} KG`,
      body: `Tanks are talking, Seven. Ash load ${Math.round(f.ash)}%, stall ${stall} kt.`,
      options: [
        { key: '1', label: 'STRAIGHT IN, LANE 4', detail: `pay ${Math.round(520 * mods.decisionPay)}cr, ${Math.round(f.fuel)} kg spare` },
        { key: '2', label: 'PRESS ON, ONE MORE POD', detail: `pay ${Math.round(860 * mods.decisionPay)}cr, fumes, ash +12%` },
      ],
    };
  }
  return {
    title: `ASH WALL ${wall} — YOUR CALL`,
    body: `The wall is walking over the rim. Ash load ${Math.round(f.ash)}%, stall ${stall} kt and climbing.`,
    options: [
      { key: '1', label: 'LAND ON LAKE LANE 4 NOW', detail: `pay ${Math.round(640 * mods.decisionPay)}cr, wings as they are` },
      { key: '2', label: 'ONE MORE POD DROP', detail: `pay ${Math.round(940 * mods.decisionPay)}cr, ash ${Math.min(100, Math.round(f.ash) + 18)}%, stall +5 kt` },
    ],
  };
}

export function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Damage events named in the sortie briefs; each changes handling.
export function applyEvent(f, event) {
  if (event === 'bird') { f.damage.floatL = 38; return 'BIRD STRIKE — LEFT FLOAT 38%, PULLS LEFT, NO WATER LANDING'; }
  if (event === 'flap') { f.damage.flap = 45; return 'L FLAP JAMMED — SPLIT FLAPS ROLL HER WHEN EXTENDED'; }
  if (event === 'engine') { f.damage.engineR = 62; return 'RIGHT ENGINE ROUGH — THRUST DOWN, WATCH THE YAW'; }
  if (event === 'aileron') { f.damage.aileron = 52; return 'L AILERON CABLE FRAYED — CONSTANT ROLL PULL'; }
  if (event === 'float') { f.damage.floatR = 44; return 'FLOAT STRUT CRACKED — RIGHT FLOAT 44%'; }
  return '';
}

// ------------------------------------------------------------- wingman
// Second Seven: Ilya's amphibian, flying echelon on your left. She
// is not scenery. Hold a tidy formation and she is close enough to
// take work off you — key G sends her for the pod ring or the pickup
// while you keep the wall clock. Bank hard and she falls back loose,
// and dispatch stays refused until you give her a steady aeroplane
// to form on again. Her wings load with ash on the same rules yours
// do; a dirty Second Seven is a slow Second Seven.
export function formationSlot(f) {
  const rad = (f.heading * Math.PI) / 180;
  const fwd = { x: Math.sin(rad), y: -Math.cos(rad) };
  const right = { x: Math.cos(rad), y: Math.sin(rad) };
  // left echelon, a touch ahead and above, where you can see her
  return {
    x: f.x + fwd.x * 190 - right.x * 470,
    y: f.y + fwd.y * 190 - right.y * 470,
    alt: f.alt + 140,
  };
}

export function newWingman(f) {
  const slot = formationSlot(f);
  return {
    name: 'Ilya · Second Seven',
    x: slot.x, y: slot.y, alt: slot.alt,
    heading: f.heading, bank: f.bank, speed: f.speed,
    ash: 18, mode: 'formation', // formation | dispatched | returning
    quality: 'tight', slotDist: 0, timer: 0, cargo: null,
    delivered: 0, event: null, targetLabel: '',
  };
}

export function formationQuality(w, f) {
  const slot = formationSlot(f);
  const d = Math.hypot(w.x - slot.x, w.y - slot.y, (w.alt - slot.alt) * 0.3);
  return { dist: Math.round(d), quality: d < 210 ? 'tight' : 'loose' };
}

export function stepWingman(w, f, sortie, dt) {
  w.event = null;
  // her ash obeys the same sky: columns load her, the squall washes her
  if (ZONES.columns.some((z) => inZone(w.x, w.y, z)))
    w.ash = Math.min(100, w.ash + sortie.ash * 2.4 * dt);
  if (inZone(w.x, w.y, squallAt(sortie, f.time)))
    w.ash = Math.max(0, w.ash - 8 * dt);

  if (w.mode === 'dispatched') {
    w.timer -= dt;
    // she actually flies the leg: toward the ring or the pier
    const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy) || 1;
    const step = Math.min(d, 95 * dt);
    w.x += (dx / d) * step; w.y += (dy / d) * step;
    w.alt += ((w.cargo === 'pickup' ? 240 : f.alt) - w.alt) * Math.min(1, dt * 0.5);
    w.bank += (18 - w.bank) * Math.min(1, dt * 1.6);
    if (w.timer <= 0) {
      w.mode = 'returning'; w.delivered++;
      w.event = 'delivered';
    }
    return w;
  }
  const slot = formationSlot(f);
  // Spring-and-lag following. A hard bank stretches the spring: she
  // cannot hold echelon through it and drops back loose, which is
  // the whole formation game — fly smooth, keep your wingman useful.
  const hardBank = Math.abs(f.bank) > 33;
  const k = hardBank ? 0.16 : 0.85;
  const lag = Math.min(1, dt * k);
  w.x += (slot.x - w.x) * lag;
  w.y += (slot.y - w.y) * lag;
  w.alt += (slot.alt - w.alt) * Math.min(1, dt * 0.7);
  w.bank += (f.bank * 0.88 - w.bank) * Math.min(1, dt * 1.9);
  let dh = ((f.heading - w.heading + 540) % 360) - 180;
  w.heading = (w.heading + dh * Math.min(1, dt * 1.4) + 360) % 360;
  w.speed = f.speed;
  const q = formationQuality(w, f);
  w.slotDist = q.dist; w.quality = q.quality;
  if (w.mode === 'returning' && q.quality === 'tight') {
    w.mode = 'formation'; w.event = 'rejoined'; w.cargo = null;
  }
  return w;
}

// Send Second Seven to do the current job. Refused, with the reason
// said out loud, when she is loose, already away, or too dirty to
// climb back — the refusal is information, not a dead key.
export function dispatchWingman(w, f, target) {
  if (!target || (target.kind !== 'pod' && target.kind !== 'pickup'))
    return { ok: false, reason: 'Nothing for her to take. Pods and pickups only.' };
  if (w.mode !== 'formation')
    return { ok: false, reason: 'Second Seven is already away, Seven.' };
  if (w.quality !== 'tight')
    return { ok: false, reason: 'She is loose on your wing. Ease the bank, let her close up.' };
  if (w.ash > 82)
    return { ok: false, reason: 'Her wings are caked, Seven. She needs a wash before work.' };
  const dist = Math.hypot(target.x - w.x, target.y - w.y);
  w.mode = 'dispatched'; w.cargo = target.kind; w.tx = target.x; w.ty = target.y;
  w.targetLabel = target.label || '';
  w.timer = Math.max(6, dist / 95); // her cruise, metres a second
  return { ok: true, eta: Math.round(w.timer), kind: target.kind };
}

// -------------------------------------------------------- radio calls
// Event-driven callouts, not a tape loop. Each trigger fires once
// per crossing (the caller keeps the fired set), highest priority
// first, and every line carries the number that caused it. Speakers
// are the people already in this sky: Maren, Tomas, and Ilya.
export function radioCallout(ctx) {
  const { f, sortie, mods, wingman, fired } = ctx;
  const stall = stallSpeed(f.ash, mods, f.flap);
  const margin = Math.round(f.speed - stall);
  const squall = squallAt(sortie, f.time);
  const sq = bearingTo(f, squall);
  const calls = [
    ['wall60', 90, f.wall < 60 && f.wall > 0, 'Maren · Rim Station',
      `Wall is a minute out, Seven. Lane 4 or the lake, pick one now.`],
    ['bingo', 80, f.fuel < 38, 'Maren · Rim Station',
      `Tanks are talking — ${Math.round(f.fuel)} kilos. That is the whole conversation.`],
    ['stallmargin', 70, margin < 14 && f.speed >= stall, 'Tomas · Observatory',
      `Stall margin is ${margin} knots and shrinking. Nose down or wash, Seven.`],
    ['ashheavy', 60, f.ash >= 65, 'Tomas · Observatory',
      `Ash load ${Math.round(f.ash)} percent. She is flying like a wet mattress, I can see it from here.`],
    ['wingloose', 55, wingman?.quality === 'loose' && wingman?.mode === 'formation',
      'Ilya · Second Seven', `You are throwing me off your wing, Seven. Steady her and I will close up.`],
    ['squallnear', 50, f.ash > 30 && sq.dist < 1500, 'Ilya · Second Seven',
      `Squall wash ${(sq.dist / 1000).toFixed(1)} klicks ${sq.point} and drifting. Rain is cheaper than stall speed.`],
    ['ashmid', 40, f.ash >= 38, 'Maren · Rim Station',
      `Wings are greying, Seven — ${Math.round(f.ash)} percent. Plan the wash before the wall plans you.`],
  ];
  for (const [id, , when, who, line] of calls) {
    if (when && !fired.has(id)) return { id, who, line };
  }
  return null;
}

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
  const inSquall = inZone(f.x, f.y, ZONES.squall);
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
    + (inColumn ? 2.6 * dt : 0) - (inSquall ? 6 * dt : 0) - (mods.autoWipe ? 1.2 * dt : 0)));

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

  f.env = { inColumn, inSquall, skimming, thermal, stall, stalled };
  return f;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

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

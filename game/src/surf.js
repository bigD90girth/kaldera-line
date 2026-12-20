// KALDERA LINE — wall surf. The ash wall does not arrive as a flat
// curtain; it walks in behind a bow wave of compressed air, the way
// a storm front shoves a gust shelf ahead of itself. That shelf is
// flyable. Hold station in the band just ahead of the face and the
// wave carries you — free lift, free speed, points ticking — while
// ash streams off the crest onto your wings and the air gets rough
// enough to fight. Drift back into the face and the bargain ends:
// heavy ash, hard turbulence, no lift. Break away clean and you keep
// your wings and lose the ride. Every sortie, the wall offers the
// same trade the columns do, at ten times the size: speed now,
// stall margin later, and a decision call when you first feel it.

import { clamp, fmtClock, stallSpeed } from './flight.js';

export const SURF = {
  bandM: 950,        // metres ahead of the face where the wave carries you
  peakM: 430,        // distance ahead where the lift is strongest
  minAlt: 260,       // ft — below this you are skimming, not surfing
  maxAlt: 2500,      // ft — above this you are over the crest, in clean air
  liftFpm: 780,      // peak free lift on the wave
  speedKt: 26,       // peak speed the wave adds, throttle untouched
  ashPerSec: 2.6,    // crest ash streaming onto the wings while surfing
  wallAshPerSec: 7.5,// inside the face itself
  pointsPerSec: 95,  // base score while holding the band, before multiplier
  commitSecs: 8,     // hold the ride this long after the call to bank it
  commitPay: 420,    // credits for a held ride
  breakPay: 180,     // credits for breaking away clean, no questions
};

// Where the wall's face stands, in world metres. It enters from the
// east rim (+3600) when the sortie starts and has crossed the whole
// caldera (-3600) when the countdown dies — the same progress the
// renderer draws the wall walking in from the right of the frame.
export function frontX(f, sortie) {
  const prog = clamp(1 - f.wall / Math.max(1, sortie.wall), 0, 1);
  return 3600 - prog * 7200;
}

// The surf state at the aeroplane right now. Pure: renderer, HUD,
// chart, radio and tests all read the same numbers.
export function surfState(f, sortie) {
  const fx = frontX(f, sortie);
  const ahead = fx - f.x; // + in front of the face, - inside it
  const inAlt = f.alt >= SURF.minAlt && f.alt <= SURF.maxAlt;
  let zone = 'clear';
  if (inAlt && ahead < 0) zone = 'wall';
  else if (inAlt && ahead <= SURF.bandM) zone = 'surf';
  // quality peaks mid-band and falls to nothing at both edges, so
  // holding station is a flying task, not a parking spot
  const quality = zone === 'surf'
    ? clamp(1 - Math.abs(ahead - SURF.peakM) / (SURF.bandM - SURF.peakM), 0, 1)
    : 0;
  return {
    frontX: Math.round(fx), ahead: Math.round(ahead), zone, quality,
    lift: Math.round(SURF.liftFpm * quality),
    speedBoost: Math.round(SURF.speedKt * quality),
    // 0 at the crest edge of the band, 1 at the outer edge — where
    // the HUD marker sits, and how close the face is behind you
    bandPos: clamp(ahead / SURF.bandM, 0, 1),
  };
}

// One surf step, applied after the flight model. Mutates the flight
// the way the wave would: lift into the vertical speed, speed into
// the airspeed, ash onto the wings, score while the ride holds.
// Returns an event string when something the player should hear
// about happens ('entered' | 'banked' | 'broke' | 'swallowed' | null).
export function stepSurf(f, sortie, mods, dt) {
  const st = surfState(f, sortie);
  f.surf = st;
  f.surfTime ??= 0; f.surfBest ??= 0; f.surfScore ??= 0; f.surfRide ??= 0;
  let event = null;

  if (st.zone === 'surf') {
    if (f.surfRide <= 0 && !f.surfEntered) { event = 'entered'; f.surfEntered = true; }
    f.surfRide += dt;
    f.surfTime += dt;
    f.surfBest = Math.max(f.surfBest, f.surfRide);
    f.vspeed += st.lift * dt * 1.6;
    f.speed = clamp(f.speed + SURF.speedKt * st.quality * dt * 0.55, 34, 212);
    f.ash = Math.min(100, f.ash + SURF.ashPerSec * mods.ashRate * dt);
    const pts = SURF.pointsPerSec * (0.4 + st.quality) * (1 + f.mult) * dt;
    f.score += pts; f.surfScore += pts;
    // rough air on the crest: a deterministic wobble the gust
    // dampers refit actually calms
    f.bank += Math.sin(f.time * 7.1) * 9 * st.quality * mods.turb * dt;
    if (f.surfCommit > 0) {
      f.surfCommit -= dt;
      if (f.surfCommit <= 0) event = 'banked';
    }
  } else if (st.zone === 'wall') {
    if (f.surfRide > 2) event = 'swallowed';
    f.surfRide = 0; f.surfCommit = 0;
    f.ash = Math.min(100, f.ash + SURF.wallAshPerSec * mods.ashRate * dt);
    f.bank += Math.sin(f.time * 9.3 + 1.7) * 26 * mods.turb * dt;
    f.vspeed -= 420 * dt; // the face is sinking air, not lift
  } else {
    if (f.surfRide > 2 && f.surfCommit > 0) event = 'broke';
    f.surfRide = 0; f.surfCommit = 0;
  }
  return event;
}

// The call the wave makes when you first feel it. Same shape as
// every decision in this game: two options, numbered consequences.
export function surfDecisionCall(f, sortie, mods) {
  const stall = Math.round(stallSpeed(f.ash, mods, f.flap));
  const wall = fmtClock(f.wall);
  return {
    title: 'BOW WAVE — YOUR CALL',
    body: `The wall is carrying you. Crest ash, stall ${stall} kt.`,
    surf: true,
    options: [
      { key: '1', label: 'BREAK AWAY CLEAN', detail: `pay ${Math.round(SURF.breakPay * mods.decisionPay)}cr · wings stay yours` },
      { key: '2', label: 'RIDE THE WALL', detail: `pay ${Math.round(SURF.commitPay * mods.decisionPay)}cr · hold ${SURF.commitSecs}s · ash +${Math.round(SURF.ashPerSec * SURF.commitSecs)}%` },
    ],
  };
}

// KALDERA LINE — the night instrument approach. Sortie 8 is flown
// in full dark: the ash wall has taken the dawn, the lake is black
// glass, and the only way home is a flare path Maren's people light
// on the water, the needles on the panel, and her voice talking you
// down. Ash keeps closing over the cockpit glass the whole way in —
// wipe it (V) or land on instruments alone. The landing is graded
// on how centred the needles were at touchdown, not on what you saw.

import { clamp, fmtClock, stallSpeed } from './flight.js';

// The flare path: two rows of burning flares on the lake, laid along
// Lake Lane 4's heading, converging to the touchdown point. Pure
// geometry, so the renderer, the chart and the tests agree.
export const FLARE_PATH = {
  pairs: 14,          // flare pairs from outer marker to threshold
  lengthM: 2600,      // metres of lit water
  halfWidthM: 95,     // metres either side of centreline at threshold
  glideDeg: 3.2,      // the glide slope Maren talks you down
  decisionFt: 220,    // below this, flares or go around — no third thing
};

export function isNight(sortie) { return !!sortie?.night; }

// Where the aeroplane sits against the instrument approach: distance
// to the lane, localizer deviation (metres off centreline, signed),
// glide deviation (feet above/below the 3.2° slope, signed), and
// both as needle dots the panel can draw. lane is the target point.
export function approachState(f, lane) {
  const dx = lane.x - f.x, dy = lane.y - f.y;
  const dist = Math.hypot(dx, dy);
  const rad = ((lane.heading ?? 82) * Math.PI) / 180;
  // cross-track error against the lane centreline through the target
  const loc = (f.x - lane.x) * Math.cos(rad) + (f.y - lane.y) * Math.sin(rad);
  const glideFt = Math.tan((FLARE_PATH.glideDeg * Math.PI) / 180) * dist * 3.281;
  const gs = f.alt - glideFt;
  return {
    dist: Math.round(dist),
    loc: Math.round(loc),            // + right of centreline
    gs: Math.round(gs),              // + above the glide
    locDots: clamp(loc / 55, -2.5, 2.5),
    gsDots: clamp(gs / 85, -2.5, 2.5),
    decision: f.alt <= FLARE_PATH.decisionFt,
    centred: Math.abs(loc) < 60 && Math.abs(gs) < 95,
  };
}

// Maren's talk-down. She reads the same needles you do and says the
// correction out loud, with the number in it — radio is a flight
// instrument on this sortie, not flavour.
export function talkDown(app) {
  if (!app) return null;
  const km = (app.dist / 1000).toFixed(1);
  if (app.decision && app.centred)
    return { who: 'Maren · Rim Station',
      line: `Decision height, Seven. Flares ahead, needles centred — land her on the lit water.` };
  if (app.decision)
    return { who: 'Maren · Rim Station',
      line: `Decision height and you are ${Math.abs(app.loc)} metres ${app.loc > 0 ? 'right' : 'left'} of the flares. Go around or commit, Seven — now.` };
  if (Math.abs(app.gsDots) >= 1)
    return { who: 'Maren · Rim Station',
      line: `${km} klicks. You are ${Math.abs(app.gs)} feet ${app.gs > 0 ? 'above' : 'below'} the glide. ${app.gs > 0 ? 'Ease her down, do not dive at the dark.' : 'Power, Seven. The lake is closer than it looks.'}` };
  if (Math.abs(app.locDots) >= 1)
    return { who: 'Maren · Rim Station',
      line: `${km} klicks. Drifting ${app.loc > 0 ? 'right' : 'left'} of centreline, ${Math.abs(app.loc)} metres. Small bank, back to the flares.` };
  return { who: 'Maren · Rim Station',
    line: `${km} klicks, on the glide, on the centreline. Keep the needles crossed, Seven. The flares will do the rest.` };
}

// The night decision call. Same shape as every call in this game —
// two options, numbered consequences — but the currency is darkness:
// burn fuel going around for a second look, or commit to the flares
// with the glass closing over.
export function nightDecisionCall(f, sortie, mods) {
  const stall = Math.round(stallSpeed(f.ash, mods, f.flap));
  const wall = fmtClock(f.wall);
  return {
    title: `DARK ON THE LAKE — CALL`,
    body: `Flare path lit on Lane 4. Glass ${Math.round(f.glass)}% closed, ash ${Math.round(f.ash)}%, stall ${stall} kt.`,
    options: [
      { key: '1', label: 'FLY THE FLARE PATH IN', detail: `pay ${Math.round(780 * mods.decisionPay)}cr · needles + flares · wall ${wall}` },
      { key: '2', label: 'GO AROUND, SECOND LOOK', detail: `pay ${Math.round(1080 * mods.decisionPay)}cr · burns 22 kg · glass closes` },
    ],
  };
}

// Instrument grade at touchdown: how crossed the needles were when
// the floats touched, folded into the landing points. Centred
// needles in the dark are worth more than a pretty daylight arrival;
// chasing them wide costs the same way sink does.
export function gradeInstrument(app) {
  if (!app) return { points: 0, word: 'NO APPROACH', loc: 0, gs: 0 };
  const locCost = Math.max(0, Math.abs(app.loc) - 35) * 1.6;
  const gsCost = Math.max(0, Math.abs(app.gs) - 60) * 0.55;
  const points = Math.round(clamp(320 - locCost - gsCost, -260, 320));
  const word = points >= 270 ? 'NEEDLES CROSSED' : points >= 150 ? 'ON THE GLIDE'
    : points >= 0 ? 'FOUND THE FLARES' : 'WIDE IN THE DARK';
  return { points, word, loc: app.loc, gs: app.gs };
}

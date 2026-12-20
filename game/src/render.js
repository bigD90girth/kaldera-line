// KALDERA LINE — renderer. One 1600x900 canvas, drawn every frame:
// dawn over a caldera lake, ash columns, the walking ash wall, a big
// twin-prop amphibian in chase view (or her cockpit, key C), and the
// four-sided HUD the genre is judged by — checklist and chart left,
// countdown and heading tape top, airframe / fuel / ASH LOAD / decision
// call right, seven lit analog gauges along the bottom, speed and
// altitude tapes with the ash-raised stall band creeping up the tape.
// Round 2 visual leap: the ash wall is three volumetric layers with a
// lit scalloped leading edge and drifting embers, vent thermals show
// as rising rings and spiral sparks over the lava, Emberwick village
// and Rim Strip 14 burn their lamps on the shore, and ash speckles
// the wings and sheds behind them in proportion to the real load.
// Round 3 systems leap: Ilya in Second Seven flies echelon on your
// left, in frame, ash on her own wings, dispatchable with G; the
// rain squall drifts and the chart/HUD track the moving wash rack;
// radio callouts fire off real thresholds; and between sorties a
// refit draft deals three cards off the bench, pick one.
// Final leap: sortie 8 is full dark — moon, eruption glow on the
// rim, a burning flare path converging on Lake Lane 4, landing
// light on the water, ILS needles in the HUD, ash closing over the
// cockpit glass. Night here is lit, not empty: flares, village and
// strip lamps, wingman nav lights and the moon path carry it.

import { FRONTS, MULTIPLIERS, RADIO, REFITS, FEATS, SORTIES } from './data.js';
import { ZONES, bearingTo, fmtClock, squallAt, stallSpeed, weatherFor } from './flight.js';
import { FLARE_PATH, isNight } from './night.js';
import { surfState } from './surf.js';

export const W = 1600, H = 900;
const INK = '#f4f1e8', DIM = '#b9c4d6', ORANGE = '#ff8a2a', RED = '#ff4b3e';
const TEAL = '#2ee6c8', GOLD = '#ffc94d', PANEL = 'rgba(10,16,34,0.78)';
const PANEL_LINE = 'rgba(140,180,230,0.35)';

function rr(c, x, y, w, h, r = 12) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r); c.closePath();
}
function panel(c, x, y, w, h) {
  rr(c, x, y, w, h); c.fillStyle = PANEL; c.fill();
  c.strokeStyle = PANEL_LINE; c.lineWidth = 1.5; c.stroke();
}
function text(c, s, x, y, size, color = INK, align = 'left', weight = 700) {
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  c.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  c.fillText(s, x, y);
}
// deterministic pseudo-random from an integer seed, for terrain detail
function rnd(n) { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

// ---------------------------------------------------------------- scene
function drawSky(c, s) {
  if (isNight(s.sortie)) return drawNightSky(c, s);
  const g = c.createLinearGradient(0, 0, 0, 620);
  g.addColorStop(0, '#1b2450'); g.addColorStop(0.42, '#4a3a72');
  g.addColorStop(0.72, '#d95f43'); g.addColorStop(1, '#ff9a4d');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // low dawn sun, left of the vent column
  const sunX = 470 - (s.f.heading - 82) * 2.2, sunY = 468;
  const sg = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
  sg.addColorStop(0, 'rgba(255,236,190,0.95)'); sg.addColorStop(0.18, 'rgba(255,190,110,0.55)');
  sg.addColorStop(1, 'rgba(255,150,80,0)');
  c.fillStyle = sg; c.fillRect(sunX - 280, sunY - 280, 560, 560);
  c.fillStyle = '#ffe9bd'; c.beginPath(); c.arc(sunX, sunY, 34, 0, 7); c.fill();
  const cg2 = c.createRadialGradient(800, 540, 30, 800, 540, 560);
  cg2.addColorStop(0, 'rgba(255,166,88,0.42)'); cg2.addColorStop(0.55, 'rgba(240,120,80,0.20)');
  cg2.addColorStop(1, 'rgba(230,110,80,0)');
  c.fillStyle = cg2; c.fillRect(220, 0, 1160, 900);
  // dawn stars fading up top
  c.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 70; i++) {
    const x = rnd(i) * W, y = rnd(i + 90) * 210;
    c.globalAlpha = 0.25 + rnd(i + 7) * 0.6 * (1 - y / 230);
    c.fillRect(x, y, 2, 2);
  }
  c.globalAlpha = 1;
}

// Full dark, but lit: a big moon with halo, dense stars, and the
// eruption glowing orange-purple behind the rim so the horizon
// burns instead of going black.
function drawNightSky(c, s) {
  const g = c.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, '#16205c'); g.addColorStop(0.45, '#2c3880');
  g.addColorStop(0.75, '#5c4484'); g.addColorStop(1, '#b0605c');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // stars, dense and bright up top, thinning into the glow
  for (let i = 0; i < 340; i++) {
    const x = rnd(i + 2000) * W, y = rnd(i + 2200) * 430;
    c.globalAlpha = (0.35 + rnd(i + 2400) * 0.65) * (1 - y / 520);
    c.fillStyle = rnd(i + 2600) > 0.82 ? '#ffe9bd' : '#eaf2ff';
    const r = rnd(i + 2800) > 0.93 ? 2.6 : 1.6;
    c.fillRect(x, y, r, r);
  }
  c.globalAlpha = 1;
  // moon, upper left of the vent column, halo wide
  const mx = 430 - (s.f.heading - 82) * 2.2, my = 196;
  const mg = c.createRadialGradient(mx, my, 10, mx, my, 330);
  mg.addColorStop(0, 'rgba(240,246,255,0.85)'); mg.addColorStop(0.16, 'rgba(190,210,255,0.38)');
  mg.addColorStop(1, 'rgba(150,180,255,0)');
  c.fillStyle = mg; c.fillRect(mx - 340, my - 340, 680, 680);
  c.fillStyle = '#f4f7ff'; c.beginPath(); c.arc(mx, my, 46, 0, 7); c.fill();
  c.fillStyle = 'rgba(178,192,224,0.55)';
  for (const [dx, dy, r] of [[-14, -8, 10], [12, 14, 8], [18, -16, 6], [-4, 22, 6], [-26, 12, 5]]) {
    c.beginPath(); c.arc(mx + dx, my + dy, r, 0, 7); c.fill();
  }
  // eruption glow: lava light thrown up behind the rim, centre-right
  const eg = c.createRadialGradient(880, 560, 20, 880, 560, 560);
  eg.addColorStop(0, 'rgba(255,145,60,0.85)'); eg.addColorStop(0.45, 'rgba(235,100,65,0.45)');
  eg.addColorStop(1, 'rgba(200,70,60,0)');
  c.fillStyle = eg; c.fillRect(300, 0, 1200, 640);
}

function ridge(c, baseY, amp, color, seed, shift, snow) {
  c.beginPath(); c.moveTo(-40, H);
  for (let x = -40; x <= W + 40; x += 46) {
    const i = Math.floor((x + shift) / 46);
    const y = baseY - (rnd(i + seed) * amp + Math.sin((x + shift) * 0.004 + seed) * amp * 0.45);
    c.lineTo(x, y);
    if (snow && rnd(i + seed + 3) > 0.55) {
      c.save(); c.fillStyle = 'rgba(238,230,240,0.85)';
      c.beginPath(); c.moveTo(x - 17, y + 22); c.lineTo(x, y); c.lineTo(x + 17, y + 22);
      c.lineTo(x + 6, y + 15); c.lineTo(x, y + 24); c.lineTo(x - 7, y + 14); c.closePath(); c.fill(); c.restore();
    }
  }
  c.lineTo(W + 40, H); c.closePath(); c.fillStyle = color; c.fill();
}

function drawTerrain(c, s) {
  const shift = (s.f.heading - 82) * 6;
  const night = isNight(s.sortie);
  ridge(c, 520, 190, night ? '#5a5296' : '#3d3468', 11, shift * 0.4, true);   // far caldera rim
  ridge(c, 585, 130, night ? '#453e78' : '#2c2a52', 47, shift * 0.7, false);  // near rim, ash-grey
  // lava vents glowing on the far shore
  for (const [vx, vy] of [[640, 545], [760, 558], [905, 540]]) {
    const x = vx - shift * 0.5;
    const g = c.createRadialGradient(x, vy, 2, x, vy, 90);
    g.addColorStop(0, 'rgba(255,120,40,0.9)'); g.addColorStop(1, 'rgba(255,80,20,0)');
    c.fillStyle = g; c.fillRect(x - 95, vy - 95, 190, 190);
    c.fillStyle = '#ffb35c'; c.beginPath(); c.ellipse(x, vy, 26, 6, 0, 0, 7); c.fill();
  }
  // the lake: turquoise, dawn-lit, filling the lower frame
  const lg = c.createLinearGradient(0, 560, 0, H);
  if (night) { lg.addColorStop(0, '#1a7494'); lg.addColorStop(0.35, '#1490a8'); lg.addColorStop(1, '#0a4d70'); }
  else { lg.addColorStop(0, '#1595a8'); lg.addColorStop(0.35, '#12b5b0'); lg.addColorStop(1, '#0a6d84'); }
  c.fillStyle = lg;
  c.beginPath(); c.moveTo(0, 592);
  c.quadraticCurveTo(W * 0.5, 548, W, 596); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
  // sun glitter path by day, moon path by night + wave flecks
  c.fillStyle = night ? 'rgba(220,235,255,0.75)' : 'rgba(255,205,140,0.5)';
  for (let i = 0; i < (night ? 210 : 130); i++) {
    const y = 600 + rnd(i + 300) * 280;
    const spread = 30 + (y - 600) * 0.55;
    const x = 470 - shift + (rnd(i + 500) - 0.5) * spread * 2;
    c.globalAlpha = 0.16 + rnd(i) * 0.5;
    c.fillRect(x, y, 8 + rnd(i + 9) * 30, 2.4);
  }
  c.globalAlpha = 1;
  c.strokeStyle = 'rgba(190,255,245,0.20)'; c.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = 615 + i * 11 + rnd(i + 800) * 6;
    c.beginPath();
    for (let x = 0; x <= W; x += 90) c.lineTo(x, y + Math.sin(x * 0.01 + i + s.t * 0.7) * 2.5);
    c.stroke();
  }
  // island with the observatory, village lights on both shores
  drawIsland(c, 1180 - shift * 0.8, 640, s);
  village(c, 150 - shift * 0.6, 612, 14, 21);
  village(c, 1330 - shift * 0.6, 606, 11, 77);
  // Emberwick on the near shore and Rim Strip 14, lamps lit, both
  // reflected in the lake — the places the sorties are flown for
  drawEmberwick(c, 352 - shift * 0.6, 650, s);
  drawStrip(c, 1074 - shift * 0.6, s);
  // Lake Lane 4: buoy line with lamps, the way home (at night the
  // flare path takes its place, drawn over the terrain)
  if (!night) drawLane(c, s);
  // foreground shore silhouettes, pines and lamps, for depth
  drawShoreCorner(c, 0, 1, s);
  drawShoreCorner(c, W, -1, s);
}

// Emberwick: a row of lit houses, a church tower, a pier with lamps.
// Windows burn warm, reflections streak down the water.
function drawEmberwick(c, x, y, s) {
  // shore shelf
  c.fillStyle = '#241f4a';
  c.beginPath(); c.moveTo(x - 26, y + 30); c.quadraticCurveTo(x + 96, y + 6, x + 224, y + 30);
  c.lineTo(x + 224, y + 44); c.lineTo(x - 26, y + 44); c.closePath(); c.fill();
  for (let i = 0; i < 7; i++) {
    const hx = x + i * 30 + rnd(i + 210) * 8, hw = 24 + rnd(i + 220) * 10;
    const hh = 20 + rnd(i + 230) * 14, hy = y + 26 - hh;
    c.fillStyle = i % 2 ? '#2e2858' : '#383064'; c.fillRect(hx, hy, hw, hh);
    c.fillStyle = '#1b1740';
    c.beginPath(); c.moveTo(hx - 3, hy); c.lineTo(hx + hw / 2, hy - 11); c.lineTo(hx + hw + 3, hy); c.closePath(); c.fill();
    // ash-grey dusting on the roofs, thicker toward the wall
    c.fillStyle = 'rgba(150,140,175,0.45)';
    c.beginPath(); c.moveTo(hx - 3, hy); c.lineTo(hx + hw / 2, hy - 11); c.lineTo(hx + hw + 3, hy);
    c.lineTo(hx + hw * 0.7, hy - 2); c.lineTo(hx + hw * 0.3, hy - 2); c.closePath(); c.fill();
    for (let wnd = 0; wnd < 3; wnd++) {
      if (rnd(i * 7 + wnd + 240) < 0.25) continue;
      const wx = hx + 4 + wnd * (hw - 10) / 2, wy = hy + 6 + (wnd % 2) * 9;
      c.fillStyle = rnd(i + wnd + 250) > 0.3 ? '#ffd98a' : '#aee6ff';
      c.fillRect(wx, wy, 5, 6);
      c.fillStyle = 'rgba(255,217,138,0.28)'; c.fillRect(wx + 1, y + 42, 3, 18 + rnd(i + wnd) * 22);
    }
  }
  // church tower with spire and a lit clock
  const tx = x + 196;
  c.fillStyle = '#332c60'; c.fillRect(tx, y - 44, 26, 70);
  c.fillStyle = '#1b1740';
  c.beginPath(); c.moveTo(tx - 4, y - 44); c.lineTo(tx + 13, y - 84); c.lineTo(tx + 30, y - 44); c.closePath(); c.fill();
  c.fillStyle = '#ffe9bd'; c.beginPath(); c.arc(tx + 13, y - 30, 8, 0, 7); c.fill();
  c.strokeStyle = '#332c60'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(tx + 13, y - 30); c.lineTo(tx + 13, y - 36); c.moveTo(tx + 13, y - 30); c.lineTo(tx + 18, y - 28); c.stroke();
  c.fillStyle = '#ffd98a'; c.fillRect(tx + 9, y - 8, 8, 12);
  // pier reaching into the lake, lamps along it
  c.fillStyle = '#241f4a'; c.fillRect(x + 58, y + 40, 92, 7);
  for (let i = 0; i < 4; i++) {
    const lx = x + 66 + i * 28, flick = 0.75 + Math.sin(s.t * 3 + i * 1.7) * 0.25;
    c.strokeStyle = '#171233'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(lx, y + 40); c.lineTo(lx, y + 22); c.stroke();
    const g = c.createRadialGradient(lx, y + 19, 1, lx, y + 19, 17);
    g.addColorStop(0, `rgba(255,220,150,${0.85 * flick})`); g.addColorStop(1, 'rgba(255,200,110,0)');
    c.fillStyle = g; c.beginPath(); c.arc(lx, y + 19, 17, 0, 7); c.fill();
    c.fillStyle = '#ffe9bd'; c.beginPath(); c.arc(lx, y + 19, 3.4, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,217,138,0.35)'; c.fillRect(lx - 1.5, y + 48, 3, 26);
  }
  text(c, 'EMBERWICK', x + 8, y - 16, 15, 'rgba(255,233,189,0.92)', 'left', 900);
}

// Rim Strip 14: the dry strip east, edge lamps and threshold lights
// burning through the dusk — the decision call's other answer, visible.
function drawStrip(c, cx, s) {
  const farY = 644, nearY = 704, farHalf = 40, nearHalf = 96;
  // cleared ground + asphalt in perspective
  c.fillStyle = '#2a2450';
  c.beginPath(); c.moveTo(cx - farHalf - 26, farY + 4); c.lineTo(cx + farHalf + 26, farY + 4);
  c.lineTo(cx + nearHalf + 34, nearY + 8); c.lineTo(cx - nearHalf - 34, nearY + 8); c.closePath(); c.fill();
  const ag = c.createLinearGradient(0, farY, 0, nearY);
  ag.addColorStop(0, '#3a3f5e'); ag.addColorStop(1, '#262b47');
  c.fillStyle = ag;
  c.beginPath(); c.moveTo(cx - farHalf, farY); c.lineTo(cx + farHalf, farY);
  c.lineTo(cx + nearHalf, nearY); c.lineTo(cx - nearHalf, nearY); c.closePath(); c.fill();
  // centreline dashes, widening toward the viewer
  c.fillStyle = 'rgba(244,241,232,0.9)';
  for (let i = 0; i < 6; i++) {
    const t = i / 6, y = farY + 8 + t * (nearY - farY - 18), w = 3 + t * 6, h = 7 + t * 10;
    c.fillRect(cx - w / 2, y, w, h);
  }
  // edge lamps, amber, with glow and water-side reflections
  for (let i = 0; i < 7; i++) {
    const t = i / 6, y = farY + 4 + t * (nearY - farY - 4);
    const half = farHalf + t * (nearHalf - farHalf);
    for (const side of [-1, 1]) {
      const lx = cx + side * (half + 9);
      const g = c.createRadialGradient(lx, y, 1, lx, y, 15);
      g.addColorStop(0, 'rgba(255,190,90,0.9)'); g.addColorStop(1, 'rgba(255,170,60,0)');
      c.fillStyle = g; c.beginPath(); c.arc(lx, y, 15, 0, 7); c.fill();
      c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(lx, y, 3.2 + t * 1.6, 0, 7); c.fill();
    }
  }
  // threshold greens far, end reds near, windsock by the threshold
  for (let i = -2; i <= 2; i++) {
    c.fillStyle = '#2ee66a'; c.beginPath(); c.arc(cx + i * 18, farY - 3, 3.6, 0, 7); c.fill();
    c.fillStyle = '#ff4b3e'; c.beginPath(); c.arc(cx + i * 40, nearY + 5, 4.4, 0, 7); c.fill();
  }
  const wx = cx + farHalf + 44;
  c.strokeStyle = '#171233'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(wx, farY + 16); c.lineTo(wx, farY - 26); c.stroke();
  c.fillStyle = ORANGE;
  c.beginPath(); c.moveTo(wx, farY - 26);
  c.quadraticCurveTo(wx + 26, farY - 30 + Math.sin(s.t * 2.2) * 3, wx + 40, farY - 20);
  c.quadraticCurveTo(wx + 22, farY - 16, wx, farY - 15); c.closePath(); c.fill();
  rr(c, cx - 86, nearY - 34, 172, 30, 15); c.fillStyle = 'rgba(10,16,34,0.78)'; c.fill();
  text(c, 'RIM STRIP 14', cx, nearY - 12, 17, '#ffe9bd', 'center', 900);
}

// Dark foreground shore in a bottom corner: pines, a lamp or two,
// the lake lapping at the edge. dir=+1 grows right from x=0.
function drawShoreCorner(c, x, dir, s) {
  c.fillStyle = '#191438';
  c.beginPath(); c.moveTo(x, H);
  c.quadraticCurveTo(x + dir * 210, 800, x + dir * 330, 856);
  c.lineTo(x + dir * 330, H); c.closePath(); c.fill();
  for (let i = 0; i < 16; i++) {
    const px = x + dir * (14 + rnd(i + (dir > 0 ? 400 : 460)) * 270);
    const py = 872 - rnd(i + 420) * 46, ph = 44 + rnd(i + 440) * 52;
    c.fillStyle = i % 3 ? '#12283e' : '#17334a';
    c.beginPath(); c.moveTo(px, py - ph); c.lineTo(px - ph * 0.30, py); c.lineTo(px + ph * 0.30, py); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(px, py - ph * 0.78); c.lineTo(px - ph * 0.22, py - ph * 0.28);
    c.lineTo(px + ph * 0.22, py - ph * 0.28); c.closePath(); c.fill();
  }
  for (let i = 0; i < 3; i++) {
    const lx = x + dir * (60 + i * 96), ly = 838 - i * 8;
    const g = c.createRadialGradient(lx, ly, 1, lx, ly, 22);
    g.addColorStop(0, 'rgba(255,220,150,0.85)'); g.addColorStop(1, 'rgba(255,200,110,0)');
    c.fillStyle = g; c.beginPath(); c.arc(lx, ly, 22, 0, 7); c.fill();
    c.fillStyle = '#ffe9bd'; c.beginPath(); c.arc(lx, ly, 3.6, 0, 7); c.fill();
  }
}

function village(c, x, y, n, seed) {
  for (let i = 0; i < n; i++) {
    const hx = x + rnd(i + seed) * 210, hy = y + rnd(i + seed + 5) * 26;
    c.fillStyle = '#232046'; c.fillRect(hx, hy, 20, 13);
    c.fillStyle = '#171233';
    c.beginPath(); c.moveTo(hx - 3, hy); c.lineTo(hx + 10, hy - 9); c.lineTo(hx + 23, hy); c.closePath(); c.fill();
    c.fillStyle = rnd(i + seed + 9) > 0.3 ? '#ffd98a' : '#8fd8ff';
    c.fillRect(hx + 4, hy + 4, 4, 4); c.fillRect(hx + 12, hy + 4, 4, 4);
    c.fillStyle = 'rgba(255,217,138,0.25)'; c.fillRect(hx + 3, hy + 16, 3, 9);
  }
}

function drawIsland(c, x, y, s) {
  c.fillStyle = '#2e5d4e';
  c.beginPath(); c.ellipse(x, y + 26, 190, 42, 0, 0, 7); c.fill();
  c.fillStyle = '#3a7a5c';
  c.beginPath(); c.ellipse(x - 20, y + 12, 130, 34, 0, 0, 7); c.fill();
  for (let i = 0; i < 22; i++) { // pines
    const px = x - 150 + rnd(i + 40) * 300, py = y + rnd(i + 60) * 26;
    c.fillStyle = '#1e4d3a';
    c.beginPath(); c.moveTo(px, py - 26); c.lineTo(px - 8, py + 4); c.lineTo(px + 8, py + 4); c.closePath(); c.fill();
  }
  // observatory dome + mast light
  c.fillStyle = '#e8e2d4'; c.fillRect(x + 28, y - 34, 44, 30);
  c.beginPath(); c.arc(x + 50, y - 34, 23, Math.PI, 0); c.fill();
  c.fillStyle = '#2a2a44'; c.fillRect(x + 46, y - 62, 8, 18);
  const blink = Math.sin(s.t * 2.4) > 0 ? 1 : 0.25;
  c.fillStyle = `rgba(255,75,62,${blink})`;
  c.beginPath(); c.arc(x + 50, y - 66, 5, 0, 7); c.fill();
  c.fillStyle = '#ffd98a'; c.fillRect(x + 36, y - 24, 7, 7); c.fillRect(x + 56, y - 24, 7, 7);
}

function drawLane(c, s) {
  // perspective buoy lane running away from lower centre
  const cx = 800 - (s.f.heading - 82) * 4;
  for (let i = 0; i < 9; i++) {
    const t = i / 8, y = 888 - t * 238, spread = 300 - t * 238;
    for (const side of [-1, 1]) {
      const x = cx + side * spread;
      c.fillStyle = i % 2 ? '#ff8a2a' : '#ffd98a';
      c.beginPath(); c.arc(x, y, 7 - t * 4, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,190,110,0.30)';
      c.fillRect(x - 2, y + 4, 4, 16 - t * 9);
    }
  }
  text(c, 'LAKE LANE 4', cx - 270, 618, 19, 'rgba(255,233,189,0.92)', 'center', 800);
}

function drawAsh(c, s) {
  // ash columns: layered purple-grey plumes over the vents
  const cols = [[760, 150], [1090, 210], [330, 260]];
  for (const [bx, top] of cols) {
    const x = bx - (s.f.heading - 82) * 5;
    for (let i = 0; i < 26; i++) {
      const t = i / 26, y = 560 - t * (560 - top);
      const wob = Math.sin(s.t * 0.5 + i * 0.8 + bx) * 16 * t;
      const r = 34 + t * 120;
      const g = c.createRadialGradient(x + wob + t * 90, y, 4, x + wob + t * 90, y, r);
      const a = 0.52 * (1 - t * 0.4);
      g.addColorStop(0, `rgba(96,84,128,${a})`); g.addColorStop(1, 'rgba(80,70,110,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x + wob + t * 90, y, r, 0, 7); c.fill();
    }
    // lightning flicker inside the big column
    if (bx === 760 && Math.sin(s.t * 7.3) > 0.93) {
      c.strokeStyle = 'rgba(200,220,255,0.9)'; c.lineWidth = 3;
      c.beginPath(); let lx = x + 30, ly = 300; c.moveTo(lx, ly);
      for (let k = 0; k < 5; k++) { lx += (rnd(k + Math.floor(s.t * 8)) - 0.5) * 46; ly += 34; c.lineTo(lx, ly); }
      c.stroke();
    }
  }
  // THE ASH WALL, walking in from the right, taller than the rim.
  // Three volumetric layers: a pale back sheet, a mid body, and a
  // dark front with a scalloped leading edge the dawn catches orange.
  // An anvil spreads over the top; embers drift out of the face and
  // an ash curtain falls from its foot onto the lake.
  const prog = Math.min(1, Math.max(0, 1 - s.f.wall / s.sortie.wall));
  const wallX = 1460 - prog * 650;
  const layers = [
    { off: 170, col: '122,108,162', a: 0.34, rMin: 170, rVar: 150, n: 16, seed: 4 },
    { off: 78, col: '84,72,122', a: 0.50, rMin: 140, rVar: 120, n: 20, seed: 40 },
    { off: 0, col: '52,44,82', a: 0.66, rMin: 115, rVar: 105, n: 24, seed: 80 },
  ];
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      const y = 40 + (i / (L.n - 1)) * 600;
      const r = L.rMin + rnd(i + L.seed) * L.rVar;
      const x = wallX + L.off + Math.sin(s.t * 0.35 + i * 1.3 + L.seed) * 26 + rnd(i + L.seed + 2) * 70;
      const g = c.createRadialGradient(x, y, 6, x, y, r);
      g.addColorStop(0, `rgba(${L.col},${L.a})`); g.addColorStop(0.7, `rgba(${L.col},${L.a * 0.55})`);
      g.addColorStop(1, `rgba(${L.col},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
  }
  // anvil top spreading left over the rim
  for (let i = 0; i < 10; i++) {
    const x = wallX - 60 - i * 62 + Math.sin(s.t * 0.3 + i) * 14, y = 66 + rnd(i + 130) * 46;
    const r = 96 + rnd(i + 140) * 80;
    const g = c.createRadialGradient(x, y, 6, x, y, r);
    g.addColorStop(0, 'rgba(70,60,108,0.55)'); g.addColorStop(1, 'rgba(70,60,108,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  // scalloped leading edge: billows rolling over each other, each
  // rim-lit orange on its dawn side, dark core behind
  for (let i = 0; i < 13; i++) {
    const y = 96 + i * 46, r = 54 + rnd(i + 160) * 40;
    const x = wallX - 96 + Math.sin(s.t * 0.55 + i * 1.7) * 18 - (i % 2) * 26;
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.2, 4, x, y, r);
    g.addColorStop(0, 'rgba(148,128,180,0.75)'); g.addColorStop(0.55, 'rgba(74,64,112,0.72)');
    g.addColorStop(1, 'rgba(52,44,82,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,150,70,0.55)'; c.lineWidth = 4;
    c.beginPath(); c.arc(x, y, r * 0.86, Math.PI * 0.62, Math.PI * 1.28); c.stroke();
  }
  // ash curtain falling from the foot of the wall
  c.strokeStyle = 'rgba(190,178,215,0.30)'; c.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const x = wallX - 150 + rnd(i + 200) * 300;
    const y = 520 + ((rnd(i + 230) * 170 + s.t * 95) % 170);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - 9, y + 30); c.stroke();
  }
  // darkening where the wall's shadow takes the lake
  const sh = c.createLinearGradient(wallX - 260, 0, W, 0);
  sh.addColorStop(0, 'rgba(30,24,58,0)'); sh.addColorStop(1, 'rgba(30,24,58,0.42)');
  c.fillStyle = sh; c.fillRect(wallX - 260, 560, W - wallX + 260, 340);
  // embers drifting out of the face, brighter as the wall nears
  for (let i = 0; i < 36; i++) {
    const ex = wallX - 120 - ((rnd(i + 260) * 340 + s.t * (26 + prog * 40)) % 340);
    const ey = 120 + rnd(i + 290) * 480 + Math.sin(s.t * 1.6 + i) * 12;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(s.t * 2.4 + i * 2.1));
    c.fillStyle = `rgba(255,${140 + Math.floor(rnd(i) * 70)},60,${0.75 * tw})`;
    c.beginPath(); c.arc(ex, ey, 1.8 + rnd(i + 5) * 2.4, 0, 7); c.fill();
  }
  // falling ash streaks across the whole frame
  c.strokeStyle = 'rgba(220,210,235,0.35)'; c.lineWidth = 1.6;
  for (let i = 0; i < 60; i++) {
    const x = (rnd(i + 900) * W + s.t * (40 + s.sortie.wind * 4)) % W;
    const y = (rnd(i + 950) * H + s.t * 130) % H;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - 7, y + 13); c.stroke();
  }
  // rain squall, south: grey curtain with streaks — the wash rack
  const qx = 250 - (s.f.heading - 82) * 3;
  const qg = c.createLinearGradient(qx - 150, 0, qx + 150, 0);
  qg.addColorStop(0, 'rgba(120,160,190,0)'); qg.addColorStop(0.5, 'rgba(120,170,200,0.34)');
  qg.addColorStop(1, 'rgba(120,160,190,0)');
  c.fillStyle = qg; c.fillRect(qx - 150, 300, 300, 330);
  c.strokeStyle = 'rgba(190,230,255,0.55)';
  for (let i = 0; i < 46; i++) {
    const x = qx - 130 + rnd(i + 1200) * 260;
    const y = 320 + ((rnd(i + 1250) * 300 + s.t * 420) % 300);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 22); c.stroke();
  }
}

// Vent thermals made visible: shimmering cones over the lava vents,
// rings of warm air rising and widening, sparks spiralling up inside.
// The strongest column stands in the ash — lift and dirt, same air.
function drawThermals(c, s) {
  const shift = (s.f.heading - 82) * 6;
  const vents = [[640, 548, 0.85], [760, 560, 1], [905, 542, 0.8]];
  for (const [vx, vy, strength] of vents) {
    const x = vx - shift * 0.5;
    // warm shimmer cone
    const cg = c.createLinearGradient(0, vy, 0, vy - 330);
    cg.addColorStop(0, `rgba(255,170,80,${0.20 * strength})`);
    cg.addColorStop(1, 'rgba(255,170,80,0)');
    c.fillStyle = cg;
    c.beginPath(); c.moveTo(x - 30, vy); c.lineTo(x + 30, vy);
    c.lineTo(x + 96, vy - 330); c.lineTo(x - 96, vy - 330); c.closePath(); c.fill();
    // rising rings, widening and fading as they climb
    for (let i = 0; i < 6; i++) {
      const ph = (s.t * 0.13 * strength + i / 6 + vx * 0.0007) % 1;
      const ry = vy - 14 - ph * 306, rx = (20 + ph * 72) * strength;
      c.strokeStyle = `rgba(255,${205 - Math.floor(ph * 40)},130,${(1 - ph) * 0.62})`;
      c.lineWidth = 3.4 - ph * 1.6;
      c.beginPath(); c.ellipse(x + Math.sin(s.t * 0.9 + i * 2 + ph * 5) * 9, ry, rx, rx * 0.30, 0, 0, 7); c.stroke();
    }
    // spiral sparks riding the column up
    for (let j = 0; j < 16; j++) {
      const ph = (s.t * 0.16 + j / 16 + vx * 0.001) % 1;
      const ang = s.t * 2.6 + j * 2.4 + ph * 7;
      const rad = (12 + ph * 58) * strength;
      const sx = x + Math.cos(ang) * rad, sy = vy - 10 - ph * 300;
      c.fillStyle = `rgba(255,214,140,${(1 - ph) * 0.9})`;
      c.beginPath(); c.arc(sx, sy, 2.6 - ph * 1.2, 0, 7); c.fill();
    }
  }
}

// The flare path: two rows of burning flares on black water,
// converging to the touchdown point under your nose, threshold
// greens across the near end, a PAPI pair judging your glide.
// This is the runway at night — Maren's people light it by hand.
function drawFlarePath(c, s, cockpit = false) {
  if (!isNight(s.sortie)) return;
  const cx = 800 - (s.f.heading - 82) * 4;
  const farY = cockpit ? 396 : 548, nearY = cockpit ? 548 : 716;
  // lit water between the rows: warm wash the flares throw
  const wg = c.createLinearGradient(0, farY, 0, nearY);
  wg.addColorStop(0, 'rgba(255,150,60,0.16)'); wg.addColorStop(1, 'rgba(255,140,50,0.42)');
  c.fillStyle = wg;
  c.beginPath(); c.moveTo(cx - 56, farY); c.lineTo(cx + 56, farY);
  c.lineTo(cx + 400, nearY); c.lineTo(cx - 400, nearY); c.closePath(); c.fill();
  // centreline dashes of reflected light
  for (let i = 0; i < 9; i++) {
    const t = i / 8, y = farY + 16 + t * (nearY - farY - 30);
    c.fillStyle = `rgba(255,220,170,${0.35 + t * 0.4})`;
    c.fillRect(cx - (2 + t * 5), y, 4 + t * 10, 6 + t * 16);
  }
  for (let i = 0; i < FLARE_PATH.pairs; i++) {
    const t = i / (FLARE_PATH.pairs - 1);          // 0 far, 1 near
    const y = farY + Math.pow(t, 1.35) * (nearY - farY);
    const spread = 56 + Math.pow(t, 1.35) * 344;
    const flick = 0.82 + Math.sin(s.t * 9 + i * 2.7) * 0.18;
    for (const side of [-1, 1]) {
      const x = cx + side * spread;
      const r = (5 + t * 15) * flick;
      const g = c.createRadialGradient(x, y, 1, x, y, r * 2.6);
      g.addColorStop(0, 'rgba(255,225,170,0.95)');
      g.addColorStop(0.35, 'rgba(255,150,60,0.55)');
      g.addColorStop(1, 'rgba(255,110,40,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.6, 0, 7); c.fill();
      c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(x, y, r * 0.42, 0, 7); c.fill();
      // reflection streak down the water
      c.fillStyle = `rgba(255,170,80,${0.30 + t * 0.3})`;
      c.fillRect(x - r * 0.16, y + r * 0.5, r * 0.32, 14 + t * 44);
    }
  }
  // threshold greens across the far end + PAPI glide lights
  for (let i = -3; i <= 3; i++) {
    const x = cx + i * 19;
    const g = c.createRadialGradient(x, farY - 6, 1, x, farY - 6, 20);
    g.addColorStop(0, 'rgba(120,255,170,0.9)'); g.addColorStop(1, 'rgba(60,230,120,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, farY - 6, 20, 0, 7); c.fill();
    c.fillStyle = '#b8ffd2'; c.beginPath(); c.arc(x, farY - 6, 4, 0, 7); c.fill();
  }
  const gsDots = s.approach?.gsDots ?? 0;
  for (let i = 0; i < 4; i++) {
    const x = cx - 128 + i * 17, y = farY + 26;
    const white = i < 2 - Math.round(gsDots);
    c.fillStyle = white ? '#ffffff' : '#ff4b3e';
    c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
    c.strokeStyle = 'rgba(10,16,34,0.8)'; c.lineWidth = 2; c.stroke();
  }
  text(c, 'PAPI', cx - 102, farY + 52, 14, DIM, 'center', 900);
  // label rides along the left row, clear of the aeroplane
  c.save(); c.translate(cx - 280, farY + 64); c.rotate(-0.62);
  rr(c, -122, -16, 244, 32, 16);
  c.fillStyle = 'rgba(10,16,34,0.82)'; c.fill();
  c.strokeStyle = 'rgba(255,170,80,0.7)'; c.lineWidth = 1.5; c.stroke();
  text(c, 'FLARE PATH · LANE 4', 0, 6, 17, '#ffd98a', 'center', 900);
  c.restore();
}

// ILS needles: localizer and glide bars with dot scales, distance,
// glass state and decision height — the instruments you land on.
function drawApproach(c, s, cockpit = false) {
  if (!isNight(s.sortie) || !s.approach) return;
  const a = s.approach, f = s.f;
  const x = 300, y = cockpit ? 506 : 660, w = 1000, h = 42;
  panel(c, x, y, w, h);
  c.strokeStyle = a.decision ? RED : 'rgba(255,170,80,0.8)'; c.lineWidth = 2.5;
  rr(c, x, y, w, h, 12); c.stroke();
  text(c, 'NIGHT APPROACH', x + 20, y + 29, 19, '#ffd98a', 'left', 900);
  const bar = (bx, dots, label, note) => {
    text(c, label, bx, y + 28, 15, DIM, 'left', 900);
    const x0 = bx + 44, x1 = bx + 184, mid = (x0 + x1) / 2;
    c.strokeStyle = 'rgba(185,196,214,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x0, y + 21); c.lineTo(x1, y + 21); c.stroke();
    for (let d = -2; d <= 2; d++) {
      c.fillStyle = d === 0 ? GOLD : DIM;
      c.beginPath(); c.arc(mid + d * 28, y + 21, d === 0 ? 4 : 2.8, 0, 7); c.fill();
    }
    const nx = mid + Math.max(-2.5, Math.min(2.5, dots)) * 28;
    c.fillStyle = Math.abs(dots) < 0.6 ? TEAL : Math.abs(dots) < 1.4 ? GOLD : RED;
    c.beginPath(); c.moveTo(nx, y + 8); c.lineTo(nx - 7, y + 30); c.lineTo(nx + 7, y + 30);
    c.closePath(); c.fill();
    text(c, note, bx + 196, y + 28, 15, INK, 'left', 800);
  };
  bar(x + 222, a.locDots, 'LOC', `${Math.abs(a.loc)} m ${a.loc > 0 ? 'R' : 'L'}`);
  bar(x + 512, -a.gsDots, 'GS', `${Math.abs(a.gs)} ft ${a.gs > 0 ? 'high' : 'low'}`);
  text(c, a.decision ? 'DECISION HEIGHT'
      : `${(a.dist / 1000).toFixed(1)} km · glass ${Math.round(f.glass)}% · V`,
    x + w - 20, y + 29, 16, a.decision ? RED : f.glass > 70 ? RED : DIM, 'right', 900);
}


// The bow wave: when the wall's face is near, its compressed-air
// shelf curls over the lake like a breaking wave — layered ash arcs
// rim-lit orange, crest billows rolling, ash streaming past the
// aeroplane at wave speed. This is the surf, drawn where it is flown.
function drawSurfWave(c, s) {
  const st = s.f.surf ?? surfState(s.f, s.sortie);
  if (st.ahead > 1700 || st.zone === 'clear' && st.ahead > 1400) return;
  const near = Math.max(0, Math.min(1, 1 - Math.max(0, st.ahead - 200) / 1300));
  const cx = 820, cy = 1030 - near * 40;
  const bands = [
    [716, 152, 'rgba(88,74,128,0.55)'], [620, 130, 'rgba(66,56,106,0.62)'],
    [532, 106, 'rgba(48,42,82,0.68)'], [456, 78, 'rgba(134,114,176,0.58)'],
  ];
  for (const [r, w, col] of bands) {
    c.strokeStyle = col; c.lineWidth = w;
    c.beginPath(); c.arc(cx, cy, r, Math.PI * 1.06, Math.PI * 1.94); c.stroke();
  }
  // orange rim where dawn catches the crest, rolling billows on it
  c.strokeStyle = 'rgba(255,150,70,0.85)'; c.lineWidth = 7;
  c.beginPath(); c.arc(cx, cy, 772, Math.PI * 1.10, Math.PI * 1.90); c.stroke();
  c.strokeStyle = 'rgba(255,205,140,0.55)'; c.lineWidth = 3;
  c.beginPath(); c.arc(cx, cy, 746, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (1.14 + i * 0.072) + Math.sin(s.t * 0.7 + i * 1.9) * 0.012;
    const r = 758 + Math.sin(s.t * 1.1 + i * 2.3) * 16;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    const br = 56 + rnd(i + 3100) * 46;
    const g = c.createRadialGradient(x - br * 0.3, y - br * 0.3, 4, x, y, br);
    g.addColorStop(0, 'rgba(168,148,196,0.80)'); g.addColorStop(0.6, 'rgba(82,70,122,0.72)');
    g.addColorStop(1, 'rgba(52,44,82,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, br, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,160,80,0.65)'; c.lineWidth = 3.5;
    c.beginPath(); c.arc(x, y, br * 0.84, Math.PI * 0.55, Math.PI * 1.25); c.stroke();
  }
  // ash streaming off the crest, past the aeroplane, at wave speed
  const stream = st.zone === 'surf' ? 0.35 + st.quality * 0.65 : near * 0.4;
  if (stream > 0.05) {
    for (let i = 0; i < 46; i++) {
      const speed = 620 + rnd(i + 3200) * 520;
      const x = W - ((rnd(i + 3300) * 1500 + s.t * speed) % 1500);
      const y = 270 + rnd(i + 3400) * 420 + Math.sin(s.t * 3 + i) * 7;
      const len = 46 + rnd(i + 3500) * 110;
      c.strokeStyle = `rgba(235,220,245,${0.34 * stream})`; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y - len * 0.10); c.stroke();
      if (i % 3 === 0) {
        c.fillStyle = `rgba(255,170,90,${0.8 * stream})`;
        c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill();
      }
    }
  }
}

// ---------------------------------------------------------------- plane
// Big twin-prop amphibian, chase view, banked with the flight model.
// Ash dusting on the wings follows the real ash load; spray flies when
// she skims. Drawn as one authored vector aeroplane, no image files.
function drawPlane(c, s, o = {}) {
  const f = s.f;
  const cx = o.x ?? 800, cy = o.y ?? (535 + Math.sin(s.t * 1.7) * 4);
  const bank = o.bank ?? f.bank, damage = o.damage ?? f.damage;
  c.save(); c.translate(cx, cy); c.scale(o.scale ?? 0.78, o.scale ?? 0.78);
  c.rotate((bank * Math.PI) / 180 * 0.82);
  const ashA = (o.ash ?? f.ash) / 100;
  // spray / wake when low over the lake
  if ((o.alt ?? f.alt) < 160) {
    c.strokeStyle = 'rgba(230,255,250,0.75)'; c.lineWidth = 5;
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(side * 88, 118);
      c.quadraticCurveTo(side * 210, 150, side * 330, 128 + Math.sin(s.t * 9) * 6); c.stroke();
      c.beginPath(); c.moveTo(side * 70, 126);
      c.quadraticCurveTo(side * 170, 168, side * 280, 156); c.stroke();
    }
  }
  // wings (behind fuselage), ash-grey creeping from the leading edge
  const wing = (side) => {
    const g = c.createLinearGradient(0, -30, 0, 40);
    g.addColorStop(0, '#f2e7d3'); g.addColorStop(1, '#c9b896');
    c.fillStyle = g; c.strokeStyle = '#5a4a38'; c.lineWidth = 3;
    c.beginPath();
    c.moveTo(side * 30, -34); c.lineTo(side * 392, -66); c.lineTo(side * 404, -34);
    c.lineTo(side * 120, 26); c.lineTo(side * 34, 30); c.closePath(); c.fill(); c.stroke();
    // orange tip + ash dusting
    c.fillStyle = ORANGE;
    c.beginPath(); c.moveTo(side * 340, -61); c.lineTo(side * 392, -66);
    c.lineTo(side * 404, -34); c.lineTo(side * 352, -28); c.closePath(); c.fill();
    if (ashA > 0.03) {
      c.fillStyle = `rgba(92,84,110,${0.25 + ashA * 0.6})`;
      c.beginPath();
      c.moveTo(side * 30, -34); c.lineTo(side * 392, -66);
      c.lineTo(side * 392, -66 + 8 + ashA * 40); c.lineTo(side * 34, -20 + ashA * 30);
      c.closePath(); c.fill();
      // ash particles caked on the wing, count and spread following
      // the real load: speckles thickest at the leading edge, streaks
      // dragged back toward the trailing edge by the airflow
      const n = Math.round(ashA * 120);
      for (let i = 0; i < n; i++) {
        const t = rnd(i * 3 + (side > 0 ? 700 : 900));
        const wx = side * (44 + t * 346);
        const topY = -36 - t * 28;
        const depth = ((1 - t) * 50 + 16) * (0.30 + ashA * 0.70);
        const wy = topY + rnd(i * 5 + 31) * depth;
        const r = 1.6 + rnd(i * 7 + 47) * (2.2 + ashA * 3.2);
        c.fillStyle = `rgba(${58 + Math.floor(rnd(i) * 30)},52,${78 + Math.floor(rnd(i + 9) * 26)},${0.55 + ashA * 0.4})`;
        c.beginPath(); c.arc(wx, wy, r, 0, 7); c.fill();
        if (i % 3 === 0) { // airflow streak behind the clump
          c.strokeStyle = `rgba(84,76,104,${0.35 + ashA * 0.35})`; c.lineWidth = r * 0.9;
          c.beginPath(); c.moveTo(wx, wy);
          c.lineTo(wx - side * (4 + ashA * 9), wy + 12 + ashA * 22); c.stroke();
        }
      }
    }
    // aileron line + registration
    c.strokeStyle = 'rgba(90,74,56,0.6)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(side * 150, -12); c.lineTo(side * 380, -40); c.stroke();
  };
  // ash shedding off the trailing edges, a grey wake that thickens
  // with the load — she carries the column with her, visibly
  if (ashA > 0.04) {
    const n = Math.round(ashA * 54);
    for (let i = 0; i < n; i++) {
      const px = (rnd(i * 11 + 1200) - 0.5) * 740;
      const fall = (rnd(i * 13 + 1300) * 180 + s.t * (46 + ashA * 60)) % 180;
      const py = 6 + fall;
      c.fillStyle = `rgba(120,110,145,${(1 - fall / 180) * (0.25 + ashA * 0.5)})`;
      c.beginPath(); c.arc(px + Math.sin(s.t * 2 + i) * 8, py, 2 + rnd(i) * 4.5, 0, 7); c.fill();
    }
  }
  wing(-1); wing(1);
  text(c, o.labelL ?? 'KALDERA-7', -196, -26, 25, '#7a3a20', 'center', 900);
  text(c, o.labelR ?? 'EVAC', 212, -26, 25, '#7a3a20', 'center', 900);
  // tailplane + fin
  c.fillStyle = '#e8dcc2'; c.strokeStyle = '#5a4a38'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-150, 96); c.lineTo(150, 96); c.lineTo(128, 122); c.lineTo(-128, 122); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = ORANGE;
  c.beginPath(); c.moveTo(-16, 108); c.lineTo(0, 18); c.lineTo(20, 108); c.closePath(); c.fill(); c.stroke();
  text(c, o.tail ?? '7', 2, 96, 30, '#fff', 'center', 900);
  // fuselage: boat hull, cream over teal, portholes lit
  const fg = c.createLinearGradient(-60, 0, 60, 0);
  fg.addColorStop(0, '#b8a888'); fg.addColorStop(0.5, '#f6ecd8'); fg.addColorStop(1, '#b8a888');
  c.fillStyle = fg;
  c.beginPath();
  c.moveTo(0, -128);
  c.bezierCurveTo(52, -110, 58, -30, 50, 46);
  c.bezierCurveTo(44, 104, 24, 132, 0, 138);
  c.bezierCurveTo(-24, 132, -44, 104, -50, 46);
  c.bezierCurveTo(-58, -30, -52, -110, 0, -128);
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#0f7d8c';
  c.beginPath(); c.moveTo(-50, 40); c.quadraticCurveTo(0, 62, 50, 40);
  c.lineTo(44, 96); c.quadraticCurveTo(0, 128, -44, 96); c.closePath(); c.fill();
  c.fillStyle = ORANGE; c.fillRect(-51, 28, 102, 10);
  // cockpit glass
  c.fillStyle = '#173a52';
  c.beginPath(); c.ellipse(0, -92, 34, 30, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(160,225,255,0.75)';
  c.beginPath(); c.ellipse(-11, -102, 15, 11, -0.5, 0, 7); c.fill();
  if (ashA > 0.1) { c.fillStyle = `rgba(100,92,120,${ashA * 0.45})`;
    c.beginPath(); c.ellipse(0, -92, 34, 30, 0, 0, 7); c.fill(); }
  // portholes, evacuees visible as lit dots
  for (let i = 0; i < 5; i++) {
    const y = -44 + i * 22;
    for (const side of [-1, 1]) {
      c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(side * 38, y, 7, 0, 7); c.fill();
      c.strokeStyle = '#5a4a38'; c.lineWidth = 2; c.stroke();
    }
  }
  // engine nacelles + spinning props (blur disc + blades)
  for (const side of [-1, 1]) {
    const ex = side * 168, ey = -18;
    c.fillStyle = '#e8dcc2'; c.strokeStyle = '#5a4a38'; c.lineWidth = 3;
    rr(c, ex - 30, ey - 26, 60, 96, 24); c.fill(); c.stroke();
    c.fillStyle = ORANGE; c.fillRect(ex - 30, ey + 34, 60, 12);
    c.fillStyle = 'rgba(30,30,44,0.30)';
    c.beginPath(); c.ellipse(ex, ey - 34, 66, 15, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(24,24,38,0.85)'; c.lineWidth = 7;
    const a = s.t * 46 + side;
    for (let b = 0; b < 3; b++) {
      const ang = a + (b * Math.PI * 2) / 3;
      c.beginPath(); c.moveTo(ex, ey - 34);
      c.lineTo(ex + Math.cos(ang) * 64, ey - 34 + Math.sin(ang) * 14); c.stroke();
    }
    c.fillStyle = '#33334a'; c.beginPath(); c.arc(ex, ey - 34, 10, 0, 7); c.fill();
    c.fillStyle = GOLD; c.beginPath(); c.arc(ex, ey - 34, 4.5, 0, 7); c.fill();
  }
  // floats on struts, damage shows as a list + patch
  for (const side of [-1, 1]) {
    const fx = side * 96, fy = 118;
    const dmg = side < 0 ? damage.floatL : damage.floatR;
    c.strokeStyle = '#4a4038'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(side * 40, 66); c.lineTo(fx, fy - 12); c.stroke();
    c.beginPath(); c.moveTo(side * 120, 6); c.lineTo(fx, fy - 12); c.stroke();
    c.save(); c.translate(fx, fy); c.rotate(side * (dmg < 55 ? 0.10 : 0.02));
    const gg = c.createLinearGradient(0, -16, 0, 18);
    gg.addColorStop(0, '#f2e7d3'); gg.addColorStop(1, '#0f7d8c');
    c.fillStyle = gg; c.strokeStyle = '#5a4a38'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-88, 2); c.quadraticCurveTo(-40, -18, 52, -14);
    c.quadraticCurveTo(96, -8, 88, 6); c.quadraticCurveTo(30, 20, -52, 16);
    c.quadraticCurveTo(-92, 12, -88, 2); c.closePath(); c.fill(); c.stroke();
    if (dmg < 70) { c.fillStyle = 'rgba(255,75,62,0.85)'; c.fillRect(-14, -13, 30, 15);
      text(c, `${Math.round(dmg)}%`, 1, 0, 15, '#fff', 'center', 900); }
    c.restore();
  }
  // landing light at night: a cone thrown ahead onto the water,
  // spray and ash lit inside it
  if (isNight(s.sortie) && !o.noLight) {
    const lg2 = c.createLinearGradient(0, -110, 0, -430);
    lg2.addColorStop(0, 'rgba(255,240,200,0.42)'); lg2.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = lg2;
    c.beginPath(); c.moveTo(-26, -104); c.lineTo(26, -104);
    c.lineTo(190, -430); c.lineTo(-190, -430); c.closePath(); c.fill();
    c.fillStyle = '#fff8e2'; c.beginPath(); c.arc(0, -112, 9, 0, 7); c.fill();
  }
  // nav lights
  const blink = Math.sin(s.t * 4) > 0;
  c.fillStyle = blink ? '#ff4b3e' : '#7a2018';
  c.beginPath(); c.arc(-402, -44, 7, 0, 7); c.fill();
  c.fillStyle = blink ? '#2ee66a' : '#14663a';
  c.beginPath(); c.arc(402, -44, 7, 0, 7); c.fill();
  c.restore();
}

// Second Seven in frame: her world offset from you, projected into
// the chase view — left echelon, a touch ahead and above, smaller
// with distance. When dispatched she flies off toward the work and
// shrinks toward the ring; the label rides with her either way.
function drawWingman(c, s) {
  const w = s.wingman, f = s.f;
  if (!w || !f) return;
  const rad = (f.heading * Math.PI) / 180;
  const dx = w.x - f.x, dy = w.y - f.y;
  const fwdC = dx * Math.sin(rad) - dy * Math.cos(rad);
  const rightC = dx * Math.cos(rad) + dy * Math.sin(rad);
  const dist = Math.max(180, Math.hypot(dx, dy));
  const x = 800 + rightC * 0.38;
  const y = 468 - fwdC * 0.20 - (w.alt - f.alt) * 0.30 + Math.sin(s.t * 1.9 + 2) * 3;
  if (x < 120 || x > W - 120 || y < 90 || y > 760) return;
  const scale = Math.max(0.14, Math.min(0.32, 160 / dist));
  drawPlane(c, s, { x, y, scale, bank: w.bank, ash: w.ash, alt: w.alt,
    damage: { floatL: 100, floatR: 100 }, labelL: 'SECOND-7', labelR: 'ILYA', tail: '7B' });
  const tag = w.mode === 'dispatched' ? 'SECOND SEVEN — AWAY'
    : w.mode === 'returning' ? 'SECOND SEVEN — RETURNING'
    : 'ILYA · SECOND SEVEN';
  s._wingTag = { x, y: y - 96, tag,
    tight: w.quality === 'tight' && w.mode === 'formation' };
}
function drawWingmanTag(c, s) {
  const t = s._wingTag;
  if (!t) return;
  const tw = t.tag.length * 11.4 + 36;
  if (s.camera === 'cockpit') t.x -= 170;
  rr(c, t.x - tw / 2, t.y, tw, 34, 17);
  c.fillStyle = 'rgba(8,26,30,0.88)'; c.fill();
  c.strokeStyle = t.tight ? 'rgba(46,230,200,0.75)' : 'rgba(255,138,42,0.85)';
  c.lineWidth = 2; c.stroke();
  text(c, t.tag, t.x, t.y + 24, 19, t.tight ? TEAL : ORANGE, 'center', 900);
}

// Target ring ahead of the nose, projected from heading/altitude error.
function drawRing(c, s) {
  if (!s.target) return;
  const f = s.f, t = s.target;
  let dh = ((Math.atan2(t.x - f.x, -(t.y - f.y)) * 180) / Math.PI - f.heading + 540) % 360 - 180;
  const dist = Math.hypot(t.x - f.x, t.y - f.y);
  const rx = 800 + dh * 13, ry = 438 - (t.alt - f.alt) * 0.16;
  const R = Math.max(52, Math.min(190, 90000 / Math.max(420, dist)));
  const pulse = 1 + Math.sin(s.t * 4) * 0.04;
  c.save(); c.translate(rx, ry); c.scale(pulse, pulse);
  c.strokeStyle = 'rgba(255,201,77,0.35)'; c.lineWidth = 22;
  c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
  c.strokeStyle = GOLD; c.lineWidth = 9;
  c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke();
  c.strokeStyle = '#fff3d6'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 0, R - 9, 0, 7); c.stroke();
  for (let i = 0; i < 8; i++) { // ring lamps
    const a = (i / 8) * Math.PI * 2 + s.t * 0.8;
    c.fillStyle = i % 2 ? ORANGE : '#fff3d6';
    c.beginPath(); c.arc(Math.cos(a) * R, Math.sin(a) * R, 7, 0, 7); c.fill();
  }
  c.restore();
  // label rides inside the top of the ring, clear of the HUD feedback
  const lw = Math.min(340, t.label.length * 12.4 + 28);
  rr(c, rx - lw / 2, ry - R + 12, lw, 36, 18);
  c.fillStyle = 'rgba(10,16,34,0.72)'; c.fill();
  c.strokeStyle = 'rgba(255,201,77,0.55)'; c.lineWidth = 1.5; c.stroke();
  text(c, t.label, rx, ry - R + 38, 20, GOLD, 'center', 900);
  text(c, `${Math.round(dist)} m`, rx, ry - R + 74, 20, INK, 'center', 800);
  // target box + leader line from the nose
  c.strokeStyle = 'rgba(255,201,77,0.65)'; c.lineWidth = 2; c.setLineDash([7, 7]);
  c.beginPath(); c.moveTo(800, 500); c.lineTo(rx, ry); c.stroke(); c.setLineDash([]);
}

// ------------------------------------------------------------------ HUD
function gauge(c, x, y, r, label, value, min, max, unit, danger) {
  c.fillStyle = '#101830'; c.strokeStyle = PANEL_LINE; c.lineWidth = 2;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    c.strokeStyle = i >= 8 && danger ? RED : DIM; c.lineWidth = i % 5 === 0 ? 3 : 1.6;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    c.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); c.stroke();
  }
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const a = Math.PI * 0.75 + t * Math.PI * 1.5;
  c.strokeStyle = ORANGE; c.lineWidth = 4;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12)); c.stroke();
  c.fillStyle = GOLD; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
  text(c, label, x, y + r + 17, 14, DIM, 'center', 800);
  text(c, `${Math.round(value)}${unit}`, x, y + r * 0.52, 17, INK, 'center', 900);
}

function tape(c, x, y, h, value, step, label, stall, warnAt) {
  panel(c, x, y, 86, h);
  text(c, label, x + 43, y + 22, 15, DIM, 'center', 900);
  c.save(); rr(c, x + 3, y + 28, 80, h - 34, 8); c.clip();
  if (stall != null) { // the red stall band, widening as ash loads
    const sy = y + h / 2 + (value - stall) * 2.2;
    c.fillStyle = 'rgba(255,75,62,0.55)'; c.fillRect(x + 3, sy, 80, h);
    text(c, 'STALL', x + 43, sy + 20, 14, '#ffd9d4', 'center', 900);
  }
  const base = Math.round(value / step) * step;
  for (let v = base - step * 5; v <= base + step * 5; v += step) {
    const vy = y + h / 2 + (value - v) * 2.2;
    if (vy < y + 30 || vy > y + h - 32) continue;
    c.strokeStyle = DIM; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + 10, vy); c.lineTo(x + 26, vy); c.stroke();
    text(c, String(v), x + 58, vy + 6, 17, INK, 'center', 800);
  }
  c.restore();
  const danger = warnAt != null && value < warnAt;
  rr(c, x + 6, y + h / 2 - 24, 74, 48, 8);
  c.fillStyle = danger ? RED : '#0d2b3a'; c.fill();
  c.strokeStyle = danger ? '#ffd9d4' : TEAL; c.lineWidth = 2.5; c.stroke();
  text(c, String(Math.round(value)), x + 43, y + h / 2 + 12, 34, '#fff', 'center', 900);
}

function drawHUD(c, s, cockpit = false) {
  const f = s.f, sortie = s.sortie, mods = s.mods;
  const stall = stallSpeed(f.ash, mods, f.flap);
  const surf = f.surf ?? surfState(f, sortie);

  // ---- top centre: ash wall countdown giant, heading tape, multiplier
  panel(c, 520, 14, 560, 118);
  text(c, isNight(sortie) ? 'ASH WALL CLOSES THE FIELDS · FULL DARK' : 'ASH WALL CLOSES THE FIELDS', 800, 42, 19, DIM, 'center', 900);
  const wallCol = f.wall < 75 ? RED : f.wall < 150 ? ORANGE : GOLD;
  text(c, fmtClock(f.wall), 800, 106, 66, wallCol, 'center', 900);
  // heading tape
  panel(c, 560, 140, 480, 52);
  c.save(); rr(c, 566, 146, 468, 40, 8); c.clip();
  for (let d = -60; d <= 60; d += 10) {
    const hd = ((Math.round(f.heading / 10) * 10 + d) % 360 + 360) % 360;
    const x = 800 + (d - (f.heading % 10)) * 3.4;
    c.strokeStyle = DIM; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x, 152); c.lineTo(x, 164); c.stroke();
    const lbl = hd === 0 ? 'N' : hd === 90 ? 'E' : hd === 180 ? 'S' : hd === 270 ? 'W' : String(hd / 10);
    text(c, lbl, x, 184, 17, INK, 'center', 800);
  }
  c.restore();
  c.fillStyle = ORANGE;
  c.beginPath(); c.moveTo(800, 140); c.lineTo(790, 156); c.lineTo(810, 156); c.closePath(); c.fill();
  text(c, `HDG ${String(Math.round(f.heading)).padStart(3, '0')}°`, 800, 216, 22, INK, 'center', 900);
  // formation + weather pills flanking the heading tape
  const w = s.wingman;
  if (w) {
    panel(c, 346, 140, 206, 54);
    const tight = w.quality === 'tight' && w.mode === 'formation';
    text(c, w.mode === 'dispatched' ? 'SECOND SEVEN AWAY'
      : w.mode === 'returning' ? 'SECOND SEVEN RTN'
      : `SECOND SEVEN · ${w.quality.toUpperCase()}`, 449, 164, 16,
      tight ? TEAL : ORANGE, 'center', 900);
    text(c, w.mode === 'formation'
      ? `${w.slotDist} m · ash ${Math.round(w.ash)}% · G send her`
      : `ash ${Math.round(w.ash)}% · ${w.cargo === 'pod' ? 'pod ring' : 'pickup'}`,
      449, 186, 13.5, DIM, 'center', 800);
  }
  const wx = weatherFor(sortie, f.time);
  panel(c, 1046, 140, 202, 54);
  text(c, `WX SQUALL DRIFT ${wx.drift}`, 1147, 164, 16, '#aee6ff', 'center', 900);
  text(c, `wind ${wx.wind} kt gust ${wx.gust}`, 1147, 186, 14.5, DIM, 'center', 800);
  const m = MULTIPLIERS[f.mult];
  rr(c, 690, 226, 220, 42, 21);
  c.fillStyle = f.mult >= 2 ? ORANGE : 'rgba(10,16,34,0.78)'; c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke();
  text(c, `${m.name} ×${m.x}`, 800, 256, 24, f.mult >= 2 ? '#1a1206' : GOLD, 'center', 900);
  if (f.feedbackT > 0) {
    const fw = Math.min(760, f.feedback.length * 14.8 + 44);
    rr(c, 800 - fw / 2, 276, fw, 40, 20);
    c.fillStyle = 'rgba(8,26,30,0.82)'; c.fill();
    c.strokeStyle = 'rgba(46,230,200,0.6)'; c.lineWidth = 1.5; c.stroke();
    text(c, f.feedback, 800, 304, 24, TEAL, 'center', 900);
  }
  if (f.env?.stalled) {
    rr(c, 660, 322, 280, 50, 10); c.fillStyle = RED; c.fill();
    text(c, 'STALL — NOSE DOWN', 800, 357, 27, '#fff', 'center', 900);
  } else if (f.speed < stall + 12 + mods.stallWarn) {
    text(c, `STALL MARGIN ${Math.round(f.speed - stall)} KT`, 800, 348, 24, ORANGE, 'center', 900);
  }

  // ---- left: checklist, chart, radio
  panel(c, 16, 14, 330, 300);
  text(c, `SORTIE ${sortie.id}/8 · STAGE ${s.stage}/3`, 34, 46, 21, GOLD, 'left', 900);
  text(c, sortie.name, 34, 72, 19, INK, 'left', 800);
  text(c, `${FRONTS[sortie.front].name} · ${sortie.diff}`, 34, 96, 15, DIM, 'left', 700);
  let oy = 128;
  for (const o of s.objectives) {
    text(c, o.done ? '✓' : o.active ? '▸' : '○', 36, oy, 21, o.done ? TEAL : o.active ? GOLD : DIM, 'left', 900);
    text(c, o.label, 64, oy, 15, o.done ? DIM : INK, 'left', 700);
    if (o.points) text(c, `+${o.points}`, 332, oy, 13, DIM, 'right', 700);
    oy += 30;
  }
  text(c, `SCORE ${Math.round(f.score).toLocaleString()}   ${s.credits}cr`, 34, oy + 8, 20, GOLD, 'left', 900);
  // chart: caldera lake, columns, squall, lane, you
  panel(c, 16, 326, 330, 252);
  text(c, 'CALDERA CHART', 34, 354, 17, DIM, 'left', 900);
  text(c, '▲ THERMAL', 332, 354, 13, GOLD, 'right', 900);
  const cx0 = 181, cy0 = 468, sc = 0.030;
  c.fillStyle = '#123a52'; c.beginPath(); c.ellipse(cx0, cy0, 148, 96, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(140,180,230,0.4)'; c.stroke();
  c.fillStyle = '#17a2a8'; c.beginPath(); c.ellipse(cx0, cy0, 118, 72, 0, 0, 7); c.fill();
  for (const z of ZONES.columns) {
    c.fillStyle = 'rgba(120,100,170,0.75)';
    c.beginPath(); c.arc(cx0 + z.x * sc, cy0 + z.y * sc, z.r * sc, 0, 7); c.fill();
  }
  const sqNow = squallAt(sortie, f.time);
  c.fillStyle = 'rgba(140,200,240,0.65)';
  c.beginPath(); c.arc(cx0 + sqNow.x * sc, cy0 + sqNow.y * sc, sqNow.r * sc, 0, 7); c.fill();
  c.strokeStyle = 'rgba(190,230,255,0.9)'; c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(cx0 + sqNow.x * sc, cy0 + sqNow.y * sc);
  const sqNext = squallAt(sortie, f.time + 60);
  c.lineTo(cx0 + sqNext.x * sc, cy0 + sqNext.y * sc); c.stroke();
  if (s.wingman) { // Second Seven on the chart, teal diamond
    const wxp = cx0 + s.wingman.x * sc, wyp = cy0 + s.wingman.y * sc;
    c.fillStyle = TEAL;
    c.beginPath(); c.moveTo(wxp, wyp - 9); c.lineTo(wxp + 7, wyp);
    c.lineTo(wxp, wyp + 9); c.lineTo(wxp - 7, wyp); c.closePath(); c.fill();
    text(c, '7B', wxp + 12, wyp + 5, 13, TEAL, 'left', 900);
  }
  // vent thermals: gold lift triangles, strongest inside the column
  for (const z of ZONES.thermals) {
    const zx = cx0 + z.x * sc, zy = cy0 + z.y * sc;
    c.fillStyle = 'rgba(255,201,77,0.9)';
    c.beginPath(); c.moveTo(zx, zy - 10); c.lineTo(zx - 8, zy + 7); c.lineTo(zx + 8, zy + 7); c.closePath(); c.fill();
  }
  // Rim Strip 14 and Emberwick, the two lit places on the chart
  c.fillStyle = '#ffd98a';
  c.fillRect(cx0 + ZONES.strip.x * sc - 11, cy0 + ZONES.strip.y * sc - 3, 22, 6);
  text(c, 'STRIP 14', cx0 + ZONES.strip.x * sc, cy0 + ZONES.strip.y * sc - 9, 12, '#ffd98a', 'center', 800);
  c.beginPath(); c.arc(cx0 - 1500 * sc, cy0 + 1300 * sc, 5, 0, 7); c.fill();
  c.fillStyle = GOLD;
  c.fillRect(cx0 + ZONES.lane.x * sc - 12, cy0 + ZONES.lane.y * sc - 3, 24, 6);
  text(c, 'LANE 4', cx0 + ZONES.lane.x * sc, cy0 + ZONES.lane.y * sc + 20, 13, GOLD, 'center', 800);
  if (s.target) {
    c.strokeStyle = GOLD; c.lineWidth = 3;
    c.beginPath(); c.arc(cx0 + s.target.x * sc, cy0 + s.target.y * sc, 10 + Math.sin(s.t * 4) * 2, 0, 7); c.stroke();
  }
  c.save(); c.translate(cx0 + f.x * sc, cy0 + f.y * sc);
  c.rotate((f.heading * Math.PI) / 180);
  c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(0, -13); c.lineTo(8, 10); c.lineTo(0, 4); c.lineTo(-8, 10); c.closePath(); c.fill();
  c.restore();
  const chartSurf = f.surf ?? surfState(f, sortie);
  const frontPx = cx0 + chartSurf.frontX * sc;
  c.fillStyle = 'rgba(255,138,42,0.30)';
  c.fillRect(frontPx - 950 * sc, cy0 - 96, 950 * sc, 192);
  c.strokeStyle = ORANGE; c.lineWidth = 3;
  c.beginPath(); c.moveTo(frontPx, cy0 - 96); c.lineTo(frontPx, cy0 + 96); c.stroke();
  text(c, 'WALL', frontPx + 4, cy0 + 90, 12, ORANGE, 'left', 900);
  text(c, 'ASH', cx0 + 500 * sc, cy0 - 300 * sc + 4, 13, '#d8ccff', 'center', 900);
  text(c, 'SQUALL →', cx0 + sqNow.x * sc, cy0 + sqNow.y * sc + 4, 13, '#dff2ff', 'center', 900);
  // radio
  panel(c, 16, 590, 330, 104);
  const [who, line] = s.radio ? [s.radio.who, s.radio.line]
    : RADIO[s.radioIdx % RADIO.length];
  text(c, who, 34, 620, 17, TEAL, 'left', 900);
  wrap(c, `“${line}”`, 34, 646, 296, 17, INK, 22);

  // ---- right: airframe, fuel, ASH LOAD, decision call
  panel(c, 1254, 14, 330, 316);
  text(c, 'AIRFRAME — KALDERA-7', 1272, 46, 19, GOLD, 'left', 900);
  drawAirframe(c, 1419, 118, f);
  const rows = [
    ['FLOAT L', f.damage.floatL, f.damage.floatL < 55 ? 'no water' : ''],
    ['FLOAT R', f.damage.floatR, ''], ['ENGINE L', f.damage.engineL, ''],
    ['ENGINE R', f.damage.engineR, f.damage.engineR < 75 ? 'weak' : ''],
    ['FLAP', f.damage.flap, f.damage.flap < 70 ? 'split' : ''],
    ['AILERON', f.damage.aileron, f.damage.aileron < 70 ? 'pull' : ''],
  ];
  let ry = 196;
  for (const [label, v, note] of rows) {
    text(c, label, 1272, ry, 16, DIM, 'left', 800);
    c.fillStyle = '#1c2745'; rr(c, 1358, ry - 13, 88, 13, 6); c.fill();
    c.fillStyle = v < 55 ? RED : v < 78 ? ORANGE : TEAL;
    rr(c, 1358, ry - 13, Math.max(6, 88 * v / 100), 13, 6); c.fill();
    text(c, `${Math.round(v)}%`, 1454, ry, 16, INK, 'left', 800);
    if (note) text(c, note, 1570, ry, 12.5, RED, 'right', 700);
    ry += 23;
  }
  // fuel + ash load, the two numbers that run the sortie
  panel(c, 1254, 342, 330, 248);
  text(c, 'FUEL', 1272, 372, 17, DIM, 'left', 900);
  text(c, `${Math.round(f.fuel)} kg`, 1568, 376, 30, f.fuel < 45 ? RED : INK, 'right', 900);
  c.fillStyle = '#1c2745'; rr(c, 1272, 386, 296, 16, 8); c.fill();
  c.fillStyle = f.fuel < 45 ? RED : GOLD;
  rr(c, 1272, 386, Math.max(6, 296 * Math.min(1, f.fuel / 260)), 16, 8); c.fill();
  text(c, `range ${Math.round(f.fuel * 2.1)} km · ${Math.round(f.fuel / 0.75)} min · wind ${sortie.wind} kt`, 1272, 426, 16, DIM, 'left', 700);
  text(c, 'ASH LOAD', 1272, 458, 17, DIM, 'left', 900);
  text(c, `${Math.round(f.ash)}%`, 1568, 462, 30, f.ash > 65 ? RED : f.ash > 38 ? ORANGE : INK, 'right', 900);
  c.fillStyle = '#1c2745'; rr(c, 1272, 472, 296, 18, 9); c.fill();
  const ag = c.createLinearGradient(1272, 0, 1568, 0);
  ag.addColorStop(0, TEAL); ag.addColorStop(0.55, ORANGE); ag.addColorStop(1, RED);
  c.fillStyle = ag; rr(c, 1272, 472, Math.max(8, 296 * f.ash / 100), 18, 9); c.fill();
  // tick marks at the thresholds where the call changes
  c.fillStyle = 'rgba(244,241,232,0.75)';
  for (const th of [38, 65]) c.fillRect(1272 + 296 * th / 100 - 1, 469, 2, 24);
  text(c, `stall ${Math.round(stall)} kt (+${Math.round(stall - 58 + f.flap * 9)} ash) · margin ${Math.round(f.speed - stall)} kt`, 1272, 518, 16, DIM, 'left', 700);
  const sqB = bearingTo(f, squallAt(sortie, f.time));
  text(c, `SQUALL WASH ${(sqB.dist / 1000).toFixed(1)} km ${sqB.point} · drifting ${wx.drift}`,
    1272, 542, 14, '#aee6ff', 'left', 800);
  if (surf.zone === 'surf') text(c, '▲ SURFING — CREST ASH LOADING', 1419, 574, 16.5, ORANGE, 'center', 900);
  else if (surf.zone === 'wall') text(c, '▲ IN THE FACE — GET OUT', 1419, 574, 19, RED, 'center', 900);
  else if (f.env?.inColumn) text(c, '▲ IN ASH COLUMN — LOADING', 1419, 574, 19, ORANGE, 'center', 900);
  else if (f.env?.skimming) text(c, '▼ SKIM WASH — ASH COMING OFF', 1419, 574, 19, TEAL, 'center', 900);
  else if (f.env?.inSquall) text(c, '▼ SQUALL WASH', 1419, 574, 19, TEAL, 'center', 900);
  else if (f.env?.thermal > 120) text(c, `▲ VENT THERMAL +${Math.round(f.env.thermal)} FPM`, 1419, 574, 19, GOLD, 'center', 900);
  else text(c, f.ash > 38 ? '▲ WINGS DIRTY — PLAN A WASH' : 'WINGS CLEAN — SHORTCUT IS OPEN', 1419, 574, 16.5,
    f.ash > 38 ? ORANGE : TEAL, 'center', 900);

  if (surf.zone === 'surf' && !cockpit) {
    panel(c, 512, 640, 576, 64);
    c.strokeStyle = ORANGE; c.lineWidth = 2.5; rr(c, 512, 640, 576, 64, 12); c.stroke();
    text(c, `SURFING THE BOW WAVE · +${surf.lift} FPM · +${surf.speedBoost} KT`,
      800, 664, 20, ORANGE, 'center', 900);
    // band gauge: face at left, clean air at right, you are the marker
    const gx0 = 548, gx1 = 1052, gy2 = 682;
    const bg = c.createLinearGradient(gx0, 0, gx1, 0);
    bg.addColorStop(0, RED); bg.addColorStop(0.45, ORANGE); bg.addColorStop(1, TEAL);
    c.fillStyle = '#1c2745'; rr(c, gx0, gy2 - 7, gx1 - gx0, 14, 7); c.fill();
    c.fillStyle = bg; rr(c, gx0, gy2 - 7, gx1 - gx0, 14, 7); c.globalAlpha = 0.75; c.fill(); c.globalAlpha = 1;
    const mx = gx0 + surf.bandPos * (gx1 - gx0);
    c.fillStyle = '#fff'; c.beginPath();
    c.moveTo(mx, gy2 - 16); c.lineTo(mx - 8, gy2 + 2); c.lineTo(mx + 8, gy2 + 2); c.closePath(); c.fill();
    text(c, 'FACE', gx0, gy2 + 18, 12, RED, 'left', 900);
    text(c, f.surfCommit > 0 ? `HOLD ${f.surfCommit.toFixed(1)}s` : `RIDE ${(f.surfRide ?? 0).toFixed(1)}s`,
      800, gy2 + 18, 13, GOLD, 'center', 900);
    text(c, 'CLEAN AIR', gx1, gy2 + 18, 12, TEAL, 'right', 900);
  }
  if (s.decision) drawDecision(c, s);
  drawApproach(c, s, cockpit);

  if (cockpit) {
    if (s.messageT > 0) {
      rr(c, 380, 624, 840, 68, 12); c.fillStyle = 'rgba(60,18,10,0.90)'; c.fill();
      c.strokeStyle = ORANGE; c.lineWidth = 2; c.stroke();
      wrap(c, s.message, 410, 652, 780, 19, '#ffe2c4', 24, 'center');
    }
    return;
  }
  // ---- speed / altitude tapes
  tape(c, 362, 300, 330, f.speed, 20, 'KT', stall, stall + 12);
  tape(c, 1152, 300, 330, f.alt, 200, 'FT', null, null);
  text(c, `VS ${f.vspeed >= 0 ? '+' : ''}${Math.round(f.vspeed)}`, 1195, 622, 17,
    f.vspeed < -700 ? RED : DIM, 'center', 900);

  // ---- bottom: seven analog gauges + throttle + keys
  panel(c, 300, 706, 1000, 180);
  const gy = 782, gr = 52;
  gauge(c, 392, gy, gr, 'AIRSPEED KT', f.speed, 0, 200, '', true);
  gauge(c, 528, gy, gr, 'ALTITUDE FT', f.alt, 0, 3000, '', false);
  gauge(c, 664, gy, gr, 'HEADING', f.heading, 0, 360, '°', false);
  gauge(c, 800, gy, gr, 'VERT SPEED', f.vspeed, -1500, 1500, '', true);
  gauge(c, 936, gy, gr, 'ASH LOAD %', f.ash, 0, 100, '%', true);
  gauge(c, 1072, gy, gr, 'FUEL KG', f.fuel, 0, 260, '', true);
  gauge(c, 1208, gy, gr, 'ENGINE %', (f.damage.engineL + f.damage.engineR) / 2, 0, 100, '%', true);
  // throttle lever
  c.fillStyle = '#1c2745'; rr(c, 1262, 726, 18, 118, 9); c.fill();
  c.fillStyle = ORANGE; rr(c, 1256, 726 + (1 - f.throttle) * 100, 30, 18, 6); c.fill();
  text(c, 'THR', 1271, 866, 14, DIM, 'center', 900);
  text(c, '←→ roll · ↑↓ pitch · Shift/Ctrl thr · F flaps · Space pod · G Second Seven · C cockpit · V wipe · 1/2 call · P pause · M mute',
    800, 876, 15.5, DIM, 'center', 700);
  if (s.messageT > 0) {
    rr(c, 380, 624, 840, 68, 12); c.fillStyle = 'rgba(60,18,10,0.90)'; c.fill();
    c.strokeStyle = ORANGE; c.lineWidth = 2; c.stroke();
    wrap(c, s.message, 410, 652, 780, 19, '#ffe2c4', 24, 'center');
  }
}

function drawAirframe(c, cx, cy, f) {
  c.save(); c.translate(cx, cy);
  c.strokeStyle = DIM; c.lineWidth = 3; c.fillStyle = 'rgba(140,180,230,0.14)';
  c.beginPath(); c.moveTo(-128, -6); c.lineTo(128, -6); c.lineTo(104, 12); c.lineTo(-104, 12); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(0, 8, 20, 52, 0, 0, 7); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-52, 52); c.lineTo(52, 52); c.stroke();
  const dot = (x, y, v) => {
    c.fillStyle = v < 55 ? RED : v < 78 ? ORANGE : TEAL;
    c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill();
    c.strokeStyle = '#0a1022'; c.lineWidth = 2; c.stroke();
  };
  dot(-62, -2, f.damage.engineL); dot(62, -2, f.damage.engineR);
  dot(-104, 4, f.damage.aileron); dot(104, 4, f.damage.flap);
  dot(-34, 34, f.damage.floatL); dot(34, 34, f.damage.floatR);
  c.restore();
}

function drawDecision(c, s) {
  const d = s.decision;
  panel(c, 846, 300, 300, 196);
  c.strokeStyle = ORANGE; c.lineWidth = 3; rr(c, 846, 300, 300, 196, 12); c.stroke();
  text(c, d.title, 996, 338, 20, ORANGE, 'center', 900);
  wrap(c, d.body, 866, 366, 260, 16, INK, 22, 'center');
  let y = 424;
  for (const o of d.options) {
    rr(c, 866, y - 26, 260, 34, 8);
    c.fillStyle = o.key === '2' ? 'rgba(255,138,42,0.22)' : 'rgba(46,230,200,0.16)'; c.fill();
    text(c, `${o.key}  ${o.label}`, 878, y, 17, INK, 'left', 900);
    y += 30;
    text(c, o.detail, 878, y - 4, 13.5, DIM, 'left', 700);
    y += 14;
  }
}

function wrap(c, s, x, y, maxW, size, color, lh, align = 'left') {
  c.font = `700 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (c.measureText(line + w).width > maxW && line) {
      text(c, line.trim(), align === 'center' ? x + maxW / 2 : x, yy, size, color, align, 700);
      line = ''; yy += lh;
    }
    line += w + ' ';
  }
  if (line) text(c, line.trim(), align === 'center' ? x + maxW / 2 : x, yy, size, color, align, 700);
  return yy;
}

// --------------------------------------------------------------- cockpit
// FPS view, key C: lit panel, yoke that moves with your inputs, and
// glass that dusts over with ash load until you wipe it (key V).
function drawCockpit(c, s) {
  const f = s.f;
  // window frame pillars
  c.fillStyle = '#141a30';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(300, 0); c.lineTo(430, 560); c.lineTo(0, 700); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(W, 0); c.lineTo(1300, 0); c.lineTo(1170, 560); c.lineTo(W, 700); c.closePath(); c.fill();
  c.fillRect(0, 0, W, 66);
  c.strokeStyle = 'rgba(140,180,230,0.35)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(430, 560); c.lineTo(300, 66); c.stroke();
  c.beginPath(); c.moveTo(1170, 560); c.lineTo(1300, 66); c.stroke();
  // ash dusting on the glass, wiped arc stays clear
  if (f.glass > 2) {
    c.save();
    c.beginPath(); c.moveTo(300, 66); c.lineTo(1300, 66); c.lineTo(1170, 560); c.lineTo(430, 560); c.closePath(); c.clip();
    c.fillStyle = `rgba(104,94,124,${Math.min(0.48, f.glass / 170)})`;
    c.fillRect(280, 60, 1040, 520);
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(70,62,92,${0.25 + rnd(i) * 0.4})`;
      c.beginPath(); c.arc(340 + rnd(i + 3) * 920, 90 + rnd(i + 8) * 450, 2 + rnd(i + 5) * 7, 0, 7); c.fill();
    }
    // wiper arc
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.moveTo(800, 580);
    c.arc(800, 580, 470, Math.PI * 1.18, Math.PI * 1.82); c.closePath();
    c.fillStyle = `rgba(0,0,0,${Math.max(0, 0.85 - f.glass / 90)})`; c.fill();
    c.restore();
  }
  // glareshield + panel
  const pg = c.createLinearGradient(0, 540, 0, H);
  pg.addColorStop(0, '#232c4e'); pg.addColorStop(1, '#111830');
  c.fillStyle = pg;
  c.beginPath(); c.moveTo(180, 900); c.lineTo(330, 560); c.lineTo(1270, 560); c.lineTo(1420, 900); c.closePath(); c.fill();
  c.strokeStyle = PANEL_LINE; c.lineWidth = 2; c.stroke();
  // six-pack + ash gauge, all lit
  const stall = stallSpeed(f.ash, s.mods, f.flap);
  gauge(c, 520, 680, 62, 'AIRSPEED KT', f.speed, 0, 200, '', true);
  gauge(c, 680, 680, 62, 'ATTITUDE', f.bank, -60, 60, '°', false);
  gauge(c, 840, 680, 62, 'ALTITUDE FT', f.alt, 0, 3000, '', false);
  gauge(c, 1000, 680, 62, 'ASH LOAD %', f.ash, 0, 100, '%', true);
  gauge(c, 600, 806, 44, 'HEADING', f.heading, 0, 360, '°', false);
  gauge(c, 760, 806, 44, 'VERT SPEED', f.vspeed, -1500, 1500, '', true);
  gauge(c, 920, 806, 44, 'FUEL KG', f.fuel, 0, 260, '', true);
  // attitude ball detail
  c.save(); c.beginPath(); c.arc(680, 680, 52, 0, 7); c.clip();
  c.translate(680, 680); c.rotate((-f.bank * Math.PI) / 180);
  c.fillStyle = '#2a6db0'; c.fillRect(-60, -60 + f.pitch * 2, 120, 60);
  c.fillStyle = '#7a5230'; c.fillRect(-60, f.pitch * 2, 120, 60);
  c.restore();
  c.strokeStyle = GOLD; c.lineWidth = 4;
  c.beginPath(); c.moveTo(648, 680); c.lineTo(670, 680); c.lineTo(680, 690); c.lineTo(690, 680); c.lineTo(712, 680); c.stroke();
  // annunciators
  const ann = isNight(s.sortie) ? [
    ['FLARE PATH LIT', false],
    ['GLASS ' + Math.round(f.glass) + '% · V WIPE', f.glass > 62],
    ['ASH LOAD ' + Math.round(f.ash) + '%', f.ash > 38],
    ['WALL ' + fmtClock(f.wall), f.wall < 150],
  ] : [
    ['ASH LOAD ' + Math.round(f.ash) + '%', f.ash > 38],
    ['STALL ' + Math.round(stall) + ' KT', f.speed < stall + 14],
    ['FLOAT L ' + Math.round(f.damage.floatL) + '%', f.damage.floatL < 70],
    ['WALL ' + fmtClock(f.wall), f.wall < 150],
  ];
  ann.forEach(([label, hot], i) => {
    const x = 1060, y = 616 + i * 52;
    rr(c, x, y, 210, 42, 8);
    c.fillStyle = hot ? 'rgba(255,75,62,0.85)' : 'rgba(28,39,69,0.9)'; c.fill();
    text(c, label, x + 105, y + 29, 20, hot ? '#fff' : DIM, 'center', 900);
  });
  // yoke, moving with bank
  c.save(); c.translate(800, 896); c.scale(0.82, 0.82); c.rotate((f.bank * Math.PI) / 180 * 0.7);
  c.strokeStyle = '#0c1122'; c.lineWidth = 20;
  c.beginPath(); c.arc(0, -30, 86, Math.PI * 0.12, Math.PI * 0.88, true); c.stroke();
  c.strokeStyle = '#39466e'; c.lineWidth = 8;
  c.beginPath(); c.arc(0, -30, 86, Math.PI * 0.12, Math.PI * 0.88, true); c.stroke();
  c.fillStyle = '#232c4e'; rr(c, -34, -52, 68, 44, 10); c.fill();
  text(c, '7', 0, -20, 30, GOLD, 'center', 900);
  c.restore();
  // throttle quadrant
  c.fillStyle = '#0c1122'; rr(c, 1130, 800, 130, 74, 10); c.fill();
  for (let i = 0; i < 2; i++) {
    const x = 1162 + i * 56, y = 856 - f.throttle * 42;
    c.strokeStyle = DIM; c.lineWidth = 5;
    c.beginPath(); c.moveTo(x, 862); c.lineTo(x, y); c.stroke();
    c.fillStyle = i ? ORANGE : GOLD; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill();
  }
  text(c, 'THROTTLE', 1195, 892, 14, DIM, 'center', 900);
}

// -------------------------------------------------------------- campaign
function drawCampaign(c, s) {
  drawSky(c, s); drawTerrain(c, s); drawAsh(c, s); drawThermals(c, s);
  c.fillStyle = 'rgba(8,12,28,0.72)'; c.fillRect(0, 0, W, H);
  text(c, 'KALDERA LINE', 800, 84, 64, INK, 'center', 900);
  text(c, '8 sorties · 24 stages · 4 ash fronts · 16 refits · 20 feats — evacuation flying, night flare-path finale',
    800, 122, 23, GOLD, 'center', 800);
  text(c, `credits ${s.credits}cr · feats ${s.feats.size}/20 · refits fitted ${s.owned.size}/16 · souls lifted ${s.souls}`,
    800, 154, 20, DIM, 'center', 800);
  SORTIES.forEach((so, i) => {
    const x = 70 + (i % 4) * 372, y = 186 + Math.floor(i / 4) * 252;
    const locked = so.id > s.unlocked, done = s.stars[so.id];
    panel(c, x, y, 348, 228);
    if (so.id === s.sortie.id) { c.strokeStyle = GOLD; c.lineWidth = 3.5; rr(c, x, y, 348, 228, 12); c.stroke(); }
    text(c, `SORTIE ${so.id} · ${so.diff}`, x + 20, y + 38, 19, locked ? DIM : ORANGE, 'left', 900);
    text(c, done ? '★★★'.slice(0, done) + '☆☆☆'.slice(0, 3 - done) : locked ? 'LOCKED' : 'OPEN',
      x + 328, y + 38, 19, GOLD, 'right', 900);
    wrap(c, so.name, x + 20, y + 72, 310, 24, locked ? DIM : INK, 28);
    text(c, so.place, x + 20, y + 128, 18, TEAL, 'left', 800);
    if (so.night) text(c, '☾ NIGHT — FLARE PATH + NEEDLES', x + 328, y + 128, 15, '#ffd98a', 'right', 900);
    text(c, `wind ${so.wind} kt · wall ${fmtClock(so.wall)} · ring ±${so.ring} m`, x + 20, y + 156, 17, DIM, 'left', 700);
    text(c, `fuel ${so.fuel} kg · ash ×${so.ash} · ${so.evac} souls · ${so.pods} pods`, x + 20, y + 182, 17, DIM, 'left', 700);
    text(c, FRONTS[so.front].name, x + 20, y + 208, 15, DIM, 'left', 700);
  });
  // refits + feats strips: the counts, named
  panel(c, 70, 682, 720, 172);
  text(c, 'REFITS — fitted in gold · R opens the draft, pick 1 of 3', 92, 712, 18, GOLD, 'left', 900);
  REFITS.forEach((r, i) => {
    const x = 92 + Math.floor(i / 8) * 362, y = 736 + (i % 8) * 14.5;
    text(c, `${s.owned.has(r.id) ? '▣' : '▢'} ${r.name} ${r.cost}cr`, x, y, 13,
      s.owned.has(r.id) ? GOLD : DIM, 'left', 700);
  });
  panel(c, 820, 682, 710, 172);
  text(c, 'FEATS — earned in gold', 842, 712, 18, GOLD, 'left', 900);
  FEATS.forEach((ft, i) => {
    const x = 842 + Math.floor(i / 10) * 348, y = 734 + (i % 10) * 12.2;
    text(c, `${s.feats.has(ft.id) ? '★' : '☆'} ${ft.name}`, x, y, 12.5,
      s.feats.has(ft.id) ? GOLD : DIM, 'left', 700);
  });
  text(c, 'Enter / click a card to fly · ←→ choose sortie · Esc title', 800, 884, 20, INK, 'center', 800);
}

// --------------------------------------------------------------- landing
function drawLanding(c, s) {
  drawSky(c, s); drawTerrain(c, s); drawAsh(c, s); drawThermals(c, s); drawPlane(c, s);
  c.fillStyle = 'rgba(8,12,28,0.45)'; c.fillRect(0, 0, W, H);
  const L = s.landing, f = s.f;
  panel(c, 430, 120, 740, L.instrument ? 632 : 560);
  c.strokeStyle = GOLD; c.lineWidth = 3; rr(c, 430, 120, 740, L.instrument ? 632 : 560, 12); c.stroke();
  text(c, `SORTIE ${s.sortie.id} — ${s.sortie.place.toUpperCase()}`, 800, 176, 24, DIM, 'center', 900);
  text(c, L.word + ' LANDING', 800, 248, 72, GOLD, 'center', 900);
  text(c, `${L.points} / ${L.max ?? 1000}`, 800, 306, 40, INK, 'center', 900);
  const rows = [
    ['touchdown', `${Math.round(f.speed)} kt · stall ${L.stall} kt (+${L.over} over)`],
    ['sink at contact', `${L.sink} fpm`],
    ['centreline', `${L.centre} m off lane centre`],
    ['ash load carried in', `${Math.round(f.ash)}%`],
    ['fuel remaining', `${Math.round(f.fuel)} kg`],
    ['ash wall to spare', fmtClock(f.wall)],
    ['rings threaded', `${f.rings} · pods ${f.podsHit}/${s.sortie.pods} · souls ${f.evacuees}`],
    ['sortie score', `${Math.round(f.score).toLocaleString()} · pay ${s.pay}cr`],
    ...(L.instrument ? [
      ['instrument approach', `${L.instrument.word} · ${L.instrument.points >= 0 ? '+' : ''}${L.instrument.points}`],
      ['needles', `loc ${Math.abs(L.instrument.loc)} m · glide ${Math.abs(L.instrument.gs)} ft · glass ${Math.round(f.glass)}% closed`],
    ] : []),
  ];
  let y = 356;
  for (const [k, v] of rows) {
    text(c, k, 500, y, 21, DIM, 'left', 700);
    text(c, v, 1100, y, 21, INK, 'right', 800);
    y += 36;
  }
  text(c, '★★★'.slice(0, L.stars) + '☆☆☆'.slice(0, 3 - L.stars), 800, y + 26, 44, GOLD, 'center', 900);
  text(c, 'Enter — campaign map · R — refit draft · Space — fly it again', 800, L.instrument ? 798 : 726, 22, INK, 'center', 800);
}

// Refit draft over the campaign map: the sortie cards and counts
// stay on screen, three bench cards deal across the lower half.
function drawDraft(c, s) {
  drawCampaign(c, s);
  c.fillStyle = 'rgba(6,9,22,0.62)'; c.fillRect(0, 428, W, H - 428);
  c.fillStyle = 'rgba(6,9,22,0.92)'; c.fillRect(0, 852, W, 48);
  panel(c, 110, 442, 1380, 404);
  c.strokeStyle = GOLD; c.lineWidth = 3; rr(c, 110, 442, 1380, 404, 12); c.stroke();
  text(c, 'REFIT DRAFT — PICK 1 OF 3', 800, 492, 34, GOLD, 'center', 900);
  text(c, `the other two go back on the shelf · you hold ${s.credits}cr · refits fitted ${s.owned.size}/16 · feats ${s.feats.size}/20`,
    800, 522, 19, DIM, 'center', 800);
  (s.draft || []).forEach((r, i) => {
    const x = 150 + i * 452, y = 500 + 40; // cards 500..762 click zone in main
    const afford = s.credits >= r.cost;
    panel(c, x, y, 420, 222);
    c.strokeStyle = afford ? TEAL : 'rgba(255,75,62,0.7)'; c.lineWidth = 2.5;
    rr(c, x, y, 420, 222, 12); c.stroke();
    rr(c, x + 18, y + 18, 46, 46, 10);
    c.fillStyle = afford ? TEAL : RED; c.fill();
    text(c, String(i + 1), x + 41, y + 53, 30, '#08141a', 'center', 900);
    text(c, `${r.cost}cr`, x + 402, y + 52, 30, afford ? GOLD : RED, 'right', 900);
    wrap(c, r.name, x + 20, y + 102, 380, 25, INK, 30);
    wrap(c, r.desc, x + 20, y + 168, 380, 20, DIM, 26);
    c.fillStyle = '#1c2745'; rr(c, x + 20, y + 182, 380, 12, 6); c.fill();
    c.fillStyle = afford ? GOLD : RED;
    rr(c, x + 20, y + 182, Math.max(8, 380 * Math.min(1, r.cost / Math.max(1, s.credits))), 12, 6); c.fill();
    text(c, afford ? `key ${i + 1} — fit it · ${s.credits - r.cost}cr left after` : 'not enough credits — fly, earn, come back',
      x + 20, y + 214, 15.5, afford ? TEAL : RED, 'left', 800);
  });
  text(c, '1 / 2 / 3 or click to fit · Esc — skip the draft, keep your credits', 800, 820, 20, INK, 'center', 800);
}

function drawTitle(c, s) {
  drawSky(c, s); drawTerrain(c, s); drawAsh(c, s); drawThermals(c, s); drawRing(c, s); drawWingman(c, s); drawPlane(c, s);
  c.fillStyle = 'rgba(8,12,28,0.30)'; c.fillRect(0, 0, W, 330);
  text(c, 'KALDERA LINE', 800, 128, 96, INK, 'center', 900);
  text(c, '8 sorties · 24 stages · 4 ash fronts · 16 refits · 20 feats', 800, 176, 30, GOLD, 'center', 900);
  wrap(c, 'Fly an amphibian evacuation line over a caldera lake before the ash wall closes the fields. ' +
    'Ash loads your wings and raises your stall — skim the lake to wash clean, and land the last sortie in full dark on a flare path and needles.',
    400, 222, 800, 23, INK, 30, 'center');
  rr(c, 590, 292, 420, 58, 29); c.fillStyle = ORANGE; c.fill();
  text(c, 'ENTER — FLY SORTIE ' + s.sortie.id, 800, 330, 27, '#1a1206', 'center', 900);
  text(c, '←→ roll · ↑↓ pitch · Shift/Ctrl throttle · F flaps · Space pod drop · C cockpit · V wipe · 1/2 decision call',
    800, 884, 19, INK, 'center', 800);
}

export function draw(c, s) {
  c.clearRect(0, 0, W, H);
  if (s.screen === 'draft') return drawDraft(c, s);
  if (s.screen === 'campaign') return drawCampaign(c, s);
  if (s.screen === 'landing') return drawLanding(c, s);
  if (s.screen === 'title') return drawTitle(c, s);
  drawSky(c, s); drawTerrain(c, s); drawAsh(c, s); drawThermals(c, s); drawSurfWave(c, s);
  drawFlarePath(c, s, s.camera === 'cockpit');
  if (!(isNight(s.sortie) && s.target?.kind === 'land')) drawRing(c, s);
  drawWingman(c, s);
  if (s.camera === 'cockpit') drawCockpit(c, s);
  else drawPlane(c, s, isNight(s.sortie) ? { y: 528 } : {});
  drawWingmanTag(c, s);
  drawHUD(c, s, s.camera === 'cockpit');
  if (s.paused && !s.shotMode) {
    c.fillStyle = 'rgba(8,12,28,0.55)'; c.fillRect(0, 0, W, H);
    text(c, 'PAUSED — P to fly', 800, 460, 54, INK, 'center', 900);
  }
}

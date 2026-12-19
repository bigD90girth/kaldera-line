// KALDERA LINE — renderer. One 1600x900 canvas, drawn every frame:
// dawn over a caldera lake, ash columns, the walking ash wall, a big
// twin-prop amphibian in chase view (or her cockpit, key C), and the
// four-sided HUD the genre is judged by — checklist and chart left,
// countdown and heading tape top, airframe / fuel / ASH LOAD / decision
// call right, seven lit analog gauges along the bottom, speed and
// altitude tapes with the ash-raised stall band creeping up the tape.

import { FRONTS, MULTIPLIERS, RADIO, REFITS, FEATS, SORTIES } from './data.js';
import { ZONES, fmtClock, stallSpeed } from './flight.js';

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
  const g = c.createLinearGradient(0, 0, 0, 620);
  g.addColorStop(0, '#1b2450'); g.addColorStop(0.42, '#4a3a72');
  g.addColorStop(0.72, '#c65a4e'); g.addColorStop(1, '#ffb35c');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // low dawn sun, left of the vent column
  const sunX = 470 - (s.f.heading - 82) * 2.2, sunY = 468;
  const sg = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
  sg.addColorStop(0, 'rgba(255,236,190,0.95)'); sg.addColorStop(0.18, 'rgba(255,190,110,0.55)');
  sg.addColorStop(1, 'rgba(255,150,80,0)');
  c.fillStyle = sg; c.fillRect(sunX - 280, sunY - 280, 560, 560);
  c.fillStyle = '#ffe9bd'; c.beginPath(); c.arc(sunX, sunY, 34, 0, 7); c.fill();
  // dawn stars fading up top
  c.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 70; i++) {
    const x = rnd(i) * W, y = rnd(i + 90) * 210;
    c.globalAlpha = 0.25 + rnd(i + 7) * 0.6 * (1 - y / 230);
    c.fillRect(x, y, 2, 2);
  }
  c.globalAlpha = 1;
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
  ridge(c, 520, 190, '#3d3468', 11, shift * 0.4, true);   // far caldera rim
  ridge(c, 585, 130, '#2c2a52', 47, shift * 0.7, false);  // near rim, ash-grey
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
  lg.addColorStop(0, '#1d7f8c'); lg.addColorStop(0.35, '#17a2a8');
  lg.addColorStop(1, '#0b5e74');
  c.fillStyle = lg;
  c.beginPath(); c.moveTo(0, 592);
  c.quadraticCurveTo(W * 0.5, 548, W, 596); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
  // sun glitter path + wave flecks
  c.fillStyle = 'rgba(255,205,140,0.5)';
  for (let i = 0; i < 130; i++) {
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
  // Lake Lane 4: buoy line with lamps, the way home
  drawLane(c, s);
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
  text(c, 'LAKE LANE 4', cx, 640, 21, 'rgba(255,233,189,0.92)', 'center', 800);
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
  // THE ASH WALL, walking in from the right, taller than the rim
  const wallX = 1560 - Math.min(1, 1 - s.f.wall / s.sortie.wall) * 240;
  for (let i = 0; i < 30; i++) {
    const y = 90 + i * 22, r = 120 + rnd(i + 4) * 110;
    const x = wallX + Math.sin(s.t * 0.4 + i) * 22 + rnd(i) * 90;
    const g = c.createRadialGradient(x, y, 6, x, y, r);
    g.addColorStop(0, 'rgba(58,50,86,0.62)'); g.addColorStop(1, 'rgba(58,50,86,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.fillStyle = 'rgba(255,138,42,0.08)';
  c.fillRect(wallX - 130, 60, 60, 560); // lit leading edge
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

// ---------------------------------------------------------------- plane
// Big twin-prop amphibian, chase view, banked with the flight model.
// Ash dusting on the wings follows the real ash load; spray flies when
// she skims. Drawn as one authored vector aeroplane, no image files.
function drawPlane(c, s) {
  const f = s.f;
  const cx = 800, cy = 588 + Math.sin(s.t * 1.7) * 4;
  c.save(); c.translate(cx, cy); c.scale(0.94, 0.94); c.rotate((f.bank * Math.PI) / 180 * 0.82);
  const ashA = f.ash / 100;
  // spray / wake when low over the lake
  if (f.alt < 160) {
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
    }
    // aileron line + registration
    c.strokeStyle = 'rgba(90,74,56,0.6)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(side * 150, -12); c.lineTo(side * 380, -40); c.stroke();
  };
  wing(-1); wing(1);
  text(c, 'KALDERA-7', -196, -26, 25, '#7a3a20', 'center', 900);
  text(c, 'EVAC', 212, -26, 25, '#7a3a20', 'center', 900);
  // tailplane + fin
  c.fillStyle = '#e8dcc2'; c.strokeStyle = '#5a4a38'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-150, 96); c.lineTo(150, 96); c.lineTo(128, 122); c.lineTo(-128, 122); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = ORANGE;
  c.beginPath(); c.moveTo(-16, 108); c.lineTo(0, 18); c.lineTo(20, 108); c.closePath(); c.fill(); c.stroke();
  text(c, '7', 2, 96, 30, '#fff', 'center', 900);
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
    const dmg = side < 0 ? f.damage.floatL : f.damage.floatR;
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
  // nav lights
  const blink = Math.sin(s.t * 4) > 0;
  c.fillStyle = blink ? '#ff4b3e' : '#7a2018';
  c.beginPath(); c.arc(-402, -44, 7, 0, 7); c.fill();
  c.fillStyle = blink ? '#2ee66a' : '#14663a';
  c.beginPath(); c.arc(402, -44, 7, 0, 7); c.fill();
  c.restore();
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
  text(c, t.label, rx, ry - R - 20, 24, GOLD, 'center', 900);
  text(c, `${Math.round(dist)} m`, rx, ry + R + 34, 21, INK, 'center', 800);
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

  // ---- top centre: ash wall countdown giant, heading tape, multiplier
  panel(c, 520, 14, 560, 118);
  text(c, 'ASH WALL CLOSES THE FIELDS', 800, 42, 19, DIM, 'center', 900);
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
  const m = MULTIPLIERS[f.mult];
  rr(c, 690, 226, 220, 42, 21);
  c.fillStyle = f.mult >= 2 ? ORANGE : 'rgba(10,16,34,0.78)'; c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke();
  text(c, `${m.name} ×${m.x}`, 800, 256, 24, f.mult >= 2 ? '#1a1206' : GOLD, 'center', 900);
  if (f.feedbackT > 0) text(c, f.feedback, 590, 284, 25, TEAL, 'center', 900);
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
    text(c, o.label, 64, oy, 16.5, o.done ? DIM : INK, 'left', 700);
    if (o.points) text(c, `+${o.points}`, 332, oy, 14, DIM, 'right', 700);
    oy += 30;
  }
  text(c, `SCORE ${Math.round(f.score).toLocaleString()}   ${s.credits}cr`, 34, oy + 8, 20, GOLD, 'left', 900);
  // chart: caldera lake, columns, squall, lane, you
  panel(c, 16, 326, 330, 252);
  text(c, 'CALDERA CHART', 34, 354, 17, DIM, 'left', 900);
  const cx0 = 181, cy0 = 468, sc = 0.030;
  c.fillStyle = '#123a52'; c.beginPath(); c.ellipse(cx0, cy0, 148, 96, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(140,180,230,0.4)'; c.stroke();
  c.fillStyle = '#17a2a8'; c.beginPath(); c.ellipse(cx0, cy0, 118, 72, 0, 0, 7); c.fill();
  for (const z of ZONES.columns) {
    c.fillStyle = 'rgba(120,100,170,0.75)';
    c.beginPath(); c.arc(cx0 + z.x * sc, cy0 + z.y * sc, z.r * sc, 0, 7); c.fill();
  }
  c.fillStyle = 'rgba(140,200,240,0.65)';
  c.beginPath(); c.arc(cx0 + ZONES.squall.x * sc, cy0 + ZONES.squall.y * sc, ZONES.squall.r * sc, 0, 7); c.fill();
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
  text(c, 'ASH', cx0 + 500 * sc, cy0 - 300 * sc + 4, 13, '#d8ccff', 'center', 900);
  text(c, 'SQUALL', cx0 + ZONES.squall.x * sc, cy0 + ZONES.squall.y * sc + 4, 13, '#dff2ff', 'center', 900);
  // radio
  panel(c, 16, 590, 330, 104);
  const [who, line] = RADIO[s.radioIdx % RADIO.length];
  text(c, who, 34, 620, 17, TEAL, 'left', 900);
  wrap(c, `“${line}”`, 34, 646, 296, 17, INK, 22);

  // ---- right: airframe, fuel, ASH LOAD, decision call
  panel(c, 1254, 14, 330, 316);
  text(c, 'AIRFRAME — KALDERA-7', 1272, 46, 19, GOLD, 'left', 900);
  drawAirframe(c, 1419, 118, f);
  const rows = [
    ['FLOAT L', f.damage.floatL, f.damage.floatL < 55 ? 'no water' : ''],
    ['FLOAT R', f.damage.floatR, ''], ['ENGINE L', f.damage.engineL, ''],
    ['ENGINE R', f.damage.engineR, f.damage.engineR < 75 ? 'thrust \u2193' : ''],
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
  c.fillStyle = '#1c2745'; rr(c, 1272, 520, 296, 18, 9); c.fill();
  const ag = c.createLinearGradient(1272, 0, 1568, 0);
  ag.addColorStop(0, TEAL); ag.addColorStop(0.55, ORANGE); ag.addColorStop(1, RED);
  c.fillStyle = ag; rr(c, 1272, 520, Math.max(8, 296 * f.ash / 100), 18, 9); c.fill();
  text(c, `stall ${Math.round(stall)} kt (+${Math.round(stall - 58 + f.flap * 9)} ash) · skim / squall to wash`, 1272, 566, 15.5, DIM, 'left', 700);
  if (f.env?.inColumn) text(c, '▲ IN ASH COLUMN — LOADING', 1419, 610, 19, ORANGE, 'center', 900);
  else if (f.env?.skimming) text(c, '▼ SKIM WASH — ASH COMING OFF', 1419, 610, 19, TEAL, 'center', 900);
  else if (f.env?.inSquall) text(c, '▼ SQUALL WASH', 1419, 610, 19, TEAL, 'center', 900);
  else if (f.env?.thermal > 120) text(c, `▲ VENT THERMAL +${Math.round(f.env.thermal)} FPM`, 1419, 610, 19, GOLD, 'center', 900);

  if (s.decision) drawDecision(c, s);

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
  text(c, '←→ roll · ↑↓ pitch · Shift/Ctrl throttle · F flaps · Space pod · C cockpit · V wipe glass · 1/2 call · P pause · M mute',
    800, 876, 16, DIM, 'center', 700);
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
    c.fillStyle = `rgba(104,94,124,${Math.min(0.62, f.glass / 130)})`;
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
  const ann = [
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
  drawSky(c, s); drawTerrain(c, s); drawAsh(c, s);
  c.fillStyle = 'rgba(8,12,28,0.72)'; c.fillRect(0, 0, W, H);
  text(c, 'KALDERA LINE', 800, 84, 64, INK, 'center', 900);
  text(c, '8 sorties · 24 stages · 4 ash fronts · 16 refits · 20 feats — evacuation flying over a caldera lake',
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
    text(c, `wind ${so.wind} kt · wall ${fmtClock(so.wall)} · ring ±${so.ring} m`, x + 20, y + 156, 17, DIM, 'left', 700);
    text(c, `fuel ${so.fuel} kg · ash ×${so.ash} · ${so.evac} souls · ${so.pods} pods`, x + 20, y + 182, 17, DIM, 'left', 700);
    text(c, FRONTS[so.front].name, x + 20, y + 208, 15, DIM, 'left', 700);
  });
  // refits + feats strips: the counts, named
  panel(c, 70, 682, 720, 172);
  text(c, 'REFITS — fitted in gold · R buys the next', 92, 712, 18, GOLD, 'left', 900);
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
  drawSky(c, s); drawTerrain(c, s); drawAsh(c, s); drawPlane(c, s);
  c.fillStyle = 'rgba(8,12,28,0.45)'; c.fillRect(0, 0, W, H);
  const L = s.landing, f = s.f;
  panel(c, 430, 120, 740, 560);
  c.strokeStyle = GOLD; c.lineWidth = 3; rr(c, 430, 120, 740, 560, 12); c.stroke();
  text(c, `SORTIE ${s.sortie.id} — ${s.sortie.place.toUpperCase()}`, 800, 176, 24, DIM, 'center', 900);
  text(c, L.word + ' LANDING', 800, 248, 72, GOLD, 'center', 900);
  text(c, `${L.points} / 1000`, 800, 306, 40, INK, 'center', 900);
  const rows = [
    ['touchdown', `${Math.round(f.speed)} kt · stall ${L.stall} kt (+${L.over} over)`],
    ['sink at contact', `${L.sink} fpm`],
    ['centreline', `${L.centre} m off lane centre`],
    ['ash load carried in', `${Math.round(f.ash)}%`],
    ['fuel remaining', `${Math.round(f.fuel)} kg`],
    ['ash wall to spare', fmtClock(f.wall)],
    ['rings threaded', `${f.rings} · pods ${f.podsHit}/${s.sortie.pods} · souls ${f.evacuees}`],
    ['sortie score', `${Math.round(f.score).toLocaleString()} · pay ${s.pay}cr`],
  ];
  let y = 356;
  for (const [k, v] of rows) {
    text(c, k, 500, y, 21, DIM, 'left', 700);
    text(c, v, 1100, y, 21, INK, 'right', 800);
    y += 36;
  }
  text(c, '★★★'.slice(0, L.stars) + '☆☆☆'.slice(0, 3 - L.stars), 800, y + 26, 44, GOLD, 'center', 900);
  text(c, 'Enter — campaign map · R — refit draft · Space — fly it again', 800, 726, 22, INK, 'center', 800);
}

function drawTitle(c, s) {
  drawSky(c, s); drawTerrain(c, s); drawAsh(c, s); drawRing(c, s); drawPlane(c, s);
  c.fillStyle = 'rgba(8,12,28,0.30)'; c.fillRect(0, 0, W, 330);
  text(c, 'KALDERA LINE', 800, 128, 96, INK, 'center', 900);
  text(c, '8 sorties · 24 stages · 4 ash fronts · 16 refits · 20 feats', 800, 176, 30, GOLD, 'center', 900);
  wrap(c, 'Fly an amphibian evacuation line over a caldera lake before the ash wall closes the fields. ' +
    'Ash loads your wings and raises your stall — skim the lake or thread a squall to wash it off.',
    400, 222, 800, 23, INK, 30, 'center');
  rr(c, 590, 292, 420, 58, 29); c.fillStyle = ORANGE; c.fill();
  text(c, 'ENTER — FLY SORTIE ' + s.sortie.id, 800, 330, 27, '#1a1206', 'center', 900);
  text(c, '←→ roll · ↑↓ pitch · Shift/Ctrl throttle · F flaps · Space pod drop · C cockpit · V wipe · 1/2 decision call',
    800, 884, 19, INK, 'center', 800);
}

export function draw(c, s) {
  c.clearRect(0, 0, W, H);
  if (s.screen === 'campaign') return drawCampaign(c, s);
  if (s.screen === 'landing') return drawLanding(c, s);
  if (s.screen === 'title') return drawTitle(c, s);
  drawSky(c, s); drawTerrain(c, s); drawAsh(c, s); drawRing(c, s);
  if (s.camera === 'cockpit') drawCockpit(c, s); else drawPlane(c, s);
  drawHUD(c, s, s.camera === 'cockpit');
  if (s.paused && !s.shotMode) {
    c.fillStyle = 'rgba(8,12,28,0.55)'; c.fillRect(0, 0, W, H);
    text(c, 'PAUSED — P to fly', 800, 460, 54, INK, 'center', 900);
  }
}

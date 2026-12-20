// KALDERA LINE — game loop and campaign logic.
//
// You fly Kaldera-7, a twin-prop amphibian, on evacuation sorties over
// a caldera lake while an ash wall walks in to close the fields. Ash
// columns are the shortcut and the trap: they load your wings, raise
// your stall speed on the tape, and pull your roll. Skim the lake or
// thread the rain squall to wash clean. Vent thermals lift you free —
// the strongest lift lives inside the dirtiest air.

import { FEATS, REFITS, SORTIES, baseMods, buyRefit, draftRefits } from './data.js';
import { ZONES, applyEvent, canWaterLand, decisionCall, dispatchWingman, gradeLanding, newFlight, newWingman, radioCallout, stallSpeed, stepFlight, stepWingman } from './flight.js';
import { approachState, gradeInstrument, isNight, nightDecisionCall, talkDown } from './night.js';
import { SURF, stepSurf, surfDecisionCall, surfState } from './surf.js';
import { draw } from './render.js';
import { initAudio, isMuted, setMuted, sfx, updateAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1600; canvas.height = 900;

const save = JSON.parse(localStorage.getItem('kaldera-line') || '{}');
const state = {
  screen: 'title', camera: 'chase', t: 0, paused: false,
  sortie: SORTIES[0], stage: 1, f: null, mods: baseMods(),
  owned: new Set(save.owned || []), feats: new Set(save.feats || []),
  credits: save.credits ?? 600, stars: save.stars || {},
  unlocked: save.unlocked ?? 1, souls: save.souls ?? 0,
  objectives: [], target: null, targets: [], decision: null,
  radioIdx: 0, message: '', messageT: 0, landing: null, pay: 0,
  wingman: null, radio: null, radioFired: new Set(), radioCooldown: 0, draft: null,
  approach: null, talkTimer: 0, glassWarned: false,
  eventFired: false, decisionFired: false, callBonus: 0, pressOnTarget: false, surfCallFired: false,
};
for (const r of REFITS) if (state.owned.has(r.id)) r.apply(state.mods);

function persist() {
  localStorage.setItem('kaldera-line', JSON.stringify({
    owned: [...state.owned], feats: [...state.feats], credits: state.credits,
    stars: state.stars, unlocked: state.unlocked, souls: state.souls,
  }));
}

function say(msg, secs = 4) { state.message = msg; state.messageT = secs; }
function feedback(msg) { state.f.feedback = msg; state.f.feedbackT = 3.2; }

function awardFeat(id) {
  if (state.feats.has(id)) return;
  state.feats.add(id);
  const f = FEATS.find((x) => x.id === id);
  say(`★ FEAT — ${f.name}: ${f.desc}`, 5); sfx.feat(); persist();
}

// Ring / pod / pickup / landing targets for a sortie, in flying order.
function buildTargets(so) {
  const list = [{ kind: 'ring', x: -900, y: 300, alt: 1500, label: 'DEPARTURE RING', points: 600 }];
  const podSpots = [[500, -300, 1650], [2100, 700, 1500], [-900, -1500, 1750], [1500, -1200, 1400]];
  for (let i = 0; i < so.pods; i++) {
    const [x, y, alt] = podSpots[i % podSpots.length];
    list.push({ kind: 'pod', x, y, alt, label: `POD RING ${i + 1}/${so.pods} — SPACE TO DROP`, points: 900 });
  }
  if (so.evac) list.push({ kind: 'pickup', x: 1180, y: 500, alt: 220, label: `${so.place.toUpperCase()} — LOW PASS TO LIFT ${so.evac}`, points: 800 });
  list.push({ kind: 'land', x: ZONES.lane.x, y: ZONES.lane.y, alt: 60, label: 'LAKE LANE 4 — LAND HER', points: 1000 });
  return list;
}

function startSortie(so) {
  state.sortie = so; state.stage = 1;
  state.f = newFlight(so, state.mods);
  state.targets = buildTargets(so);
  state.target = state.targets[0];
  state.decision = null; state.eventFired = false; state.decisionFired = false; state.surfCallFired = false;
  state.callBonus = 0; state.pressOnTarget = false; state.landing = null;
  state.radioIdx = so.id - 1; state.camera = 'chase'; state.paused = false;
  state.wingman = newWingman(state.f);
  state.radioFired = new Set(); state.radioCooldown = 0;
  state.approach = null; state.talkTimer = 0; state.glassWarned = false;
  if (isNight(so)) state.f.glass = 18; // the dark air is already on the glass
  state.radio = isNight(so)
    ? { who: 'Maren · Rim Station',
        line: 'Full dark, Seven. Flare path will be lit on Lane 4 when you turn for home — needles and my voice, that is the way in.' }
    : { who: 'Ilya · Second Seven',
        line: 'On your left, Seven, echelon tight. Send me for a pod or a pickup with G — or keep me close and fly smooth.' };
  state.objectives = [
    { label: 'Thread the departure ring', done: false, active: true, points: 600 },
    ...(so.pods ? [{ label: `Drop ${so.pods} sensor pods (Space)`, done: false, points: 900 * so.pods }] : []),
    ...(so.evac ? [{ label: `Lift ${so.evac} souls at ${so.place}`, done: false, points: 800 }] : []),
    { label: 'Bonus: wash ash on a skim', done: false, points: 500 },
    { label: isNight(so) ? 'Night approach: flare path + needles' : 'Land Lake Lane 4, graded', done: false, points: isNight(so) ? 1320 : 1000 },
  ];
  state.screen = 'fly';
  say(`SORTIE ${so.id} — ${so.name}. ${so.brief}`, 7);
}

function completeObjective(match) {
  const o = state.objectives.find((x) => !x.done && x.label.includes(match));
  if (o) { o.done = true; }
  const next = state.objectives.find((x) => !x.done);
  state.objectives.forEach((x) => { x.active = x === next; });
}

function advanceTarget() {
  state.targets.shift();
  state.target = state.targets[0] || null;
  state.stage = state.target?.kind === 'land' ? 3 : state.target?.kind === 'ring' ? 1 : 2;
  // the decision call lands when the run home begins
  if (state.target?.kind === 'land' && !state.decisionFired) {
    state.decisionFired = true;
    state.decision = isNight(state.sortie)
      ? nightDecisionCall(state.f, state.sortie, state.mods)
      : decisionCall(state.f, state.sortie, state.mods);
    sfx.call();
  }
}

function answerCall(key) {
  if (!state.decision) return;
  const f = state.f;
  f.calls++;
  if (f.calls >= 5) awardFeat('callmade');
  if (state.decision.surf) {
    // the wave's call: bank a held ride, or take the clean money
    if (key === '2') {
      f.surfCommit = SURF.commitSecs;
      say(`RIDING THE WALL. Hold the band ${SURF.commitSecs} seconds, Seven — crest ash is the fare.`, 5);
    } else {
      state.credits += Math.round(SURF.breakPay * state.mods.decisionPay);
      say('BREAKING AWAY. Clean wings, honest money, the wall can walk alone.', 5);
    }
    state.decision = null;
    return;
  }
  if (key === '2' && isNight(state.sortie)) {
    // go around in the dark: fuel and glass are the price of a second look
    f.pressedOn = true; state.pressOnTarget = true;
    state.callBonus = 380;
    f.fuel = Math.max(0, f.fuel - 22); f.glass = Math.min(100, f.glass + 18);
    state.targets.unshift({ kind: 'pod', x: 500, y: -300, alt: 1600, label: 'GO-AROUND CIRCUIT — VENT RING, THEN THE FLARES', points: 1200 });
    state.target = state.targets[0]; state.stage = 2;
    say('GOING AROUND. Twenty-two kilos gone, glass closing — one circuit, then the flare path, no third look.', 5);
  } else if (key === '2') {
    f.pressedOn = true; state.pressOnTarget = true;
    state.callBonus = 300;
    state.targets.unshift({ kind: 'pod', x: 500, y: -300, alt: 1600, label: 'ONE MORE POD — VENT RING', points: 1200 });
    state.target = state.targets[0]; state.stage = 2;
    say('PRESS ON. One more pod through the vent ring, then home heavy.', 5);
  } else if (isNight(state.sortie)) {
    state.callBonus = 0;
    say('COMMITTED. Flare path on Lane 4, needles crossed, Maren talking you down. Wipe the glass with V.', 5);
  } else {
    state.callBonus = 0;
    say(canWaterLand(f) ? 'STRAIGHT IN. Lane 4, lamps lit, bring her home.' : 'RIM STRIP 14 it is. Dry ground, longer leg.', 5);
    if (!canWaterLand(f)) {
      state.target = { kind: 'land', x: ZONES.strip.x, y: ZONES.strip.y, alt: 120, label: 'RIM STRIP 14 — LAND HER', points: 1000 };
      state.targets = [state.target];
    }
  }
  state.decision = null;
}

// Key G: hand the current pod/pickup to Second Seven. She flies it
// while you fly the wall clock; the credit lands when she does.
function dispatch() {
  const w = state.wingman, f = state.f;
  if (!w || state.screen !== 'fly') return;
  const res = dispatchWingman(w, f, state.target);
  if (!res.ok) {
    state.radio = { who: 'Ilya · Second Seven', line: res.reason };
    feedback('SECOND SEVEN CANNOT TAKE IT'); sfx.click(); return;
  }
  state.radio = { who: 'Ilya · Second Seven',
    line: res.kind === 'pod'
      ? `Taking the pod ring, Seven. Back on your wing in about ${res.eta} seconds — keep her steady for me.`
      : `Going down for the pickup, Seven. ${res.eta} seconds. Do not go and land without me.` };
  feedback(`SECOND SEVEN AWAY — ${res.kind === 'pod' ? 'POD RING' : 'PICKUP'} · ETA ${res.eta}s`);
  sfx.call();
}

function wingmanDelivered() {
  const f = state.f, so = state.sortie, w = state.wingman;
  if (w.cargo === 'pod' && state.target?.kind === 'pod') {
    f.podsHit++;
    const pts = Math.round(700 * state.mods.podScore * (1 + f.mult));
    f.score += pts;
    feedback(`SECOND SEVEN — POD THROUGH THE RING +${pts}`);
    state.radio = { who: 'Ilya · Second Seven', line: 'Pod is in the ring and talking. Coming back to your left.' };
    if (f.podsHit >= so.pods) { completeObjective('sensor pods'); awardFeat('podace'); }
    advanceTarget();
  } else if (w.cargo === 'pickup' && state.target?.kind === 'pickup') {
    f.evacuees = so.evac;
    const pts = Math.round(650 * (1 + f.mult));
    f.score += pts;
    feedback(`SECOND SEVEN — ${so.evac} SOULS ABOARD HER +${pts}`);
    state.radio = { who: 'Ilya · Second Seven', line: `Got them, Seven — ${so.evac} souls and one very relieved dog. Forming up.` };
    completeObjective('souls at'); advanceTarget();
  }
  sfx.ring();
}

// Between sorties: three refits on the bench, pick one (keys 1/2/3
// or click), the other two go back on the shelf. Esc skips.
function openDraft() {
  state.draft = draftRefits(state.owned, state.sortie.id + Object.keys(state.stars).length);
  if (!state.draft.length) { say('ALL 16 REFITS FITTED — nothing left on the bench', 4); state.screen = 'campaign'; return; }
  state.screen = 'draft';
}
function chooseDraft(i) {
  const refit = state.draft?.[i];
  if (!refit) return;
  const res = buyRefit(state.owned, state.mods, state.credits, refit.id);
  if (!res.ok) { say(res.reason, 4); sfx.click(); return; }
  state.credits = res.credits;
  say(`FITTED: ${refit.name} — ${refit.desc}`, 5); sfx.feat(); persist();
  state.draft = null; state.screen = 'campaign';
}

function dropPod() {
  const f = state.f, t = state.target;
  if (!t || t.kind !== 'pod') { feedback('NO POD RING IN RANGE'); return; }
  const dist = Math.hypot(t.x - f.x, t.y - f.y);
  f.podsDropped++;
  sfx.pod();
  if (dist < 700 + state.sortie.ring * 8 && Math.abs(f.alt - t.alt) < 650) {
    f.podsHit++;
    const pts = Math.round(t.points * state.mods.podScore * (1 + f.mult));
    f.score += pts;
    feedback(`POD AWAY — THROUGH THE RING +${pts}`);
    if (f.podsHit >= state.sortie.pods) { completeObjective('sensor pods'); awardFeat('podace'); }
    advanceTarget();
  } else {
    feedback(`POD AWAY — ${Math.round(dist)} m SHORT OF THE RING`);
  }
}

function finishLanding() {
  const f = state.f, so = state.sortie;
  const offset = Math.abs(f.y - state.target.y) * 0.4;
  const grade = gradeLanding(f, so, state.mods, offset);
  if (isNight(so)) {
    // the dark landing is graded on the needles at touchdown
    grade.instrument = gradeInstrument(approachState(f, { ...state.target, heading: ZONES.lane.heading }));
    grade.points = Math.max(0, grade.points + grade.instrument.points);
    grade.max = 1320;
  }
  grade.stars = grade.points >= 820 ? 3 : grade.points >= 580 ? 2 : 1;
  f.score += grade.points * (1 + f.mult) + state.callBonus;
  state.pay = Math.round((grade.points / 2 + f.evacuees * 60 * state.mods.evacPay + state.callBonus) * state.mods.decisionPay);
  state.credits += state.pay;
  state.souls += f.evacuees;
  state.stars[so.id] = Math.max(state.stars[so.id] || 0, grade.stars);
  state.unlocked = Math.min(8, Math.max(state.unlocked, so.id + 1));
  state.landing = grade;
  completeObjective('Land Lake Lane'); completeObjective('Night approach');
  // feats, checked against the flight just flown
  if (f.ash < 10) awardFeat('cleanwings');
  if (f.ash > 70) awardFeat('heavyash');
  if (f.washed >= 40) awardFeat('skimwash');
  if (f.thermalGain >= 300) awardFeat('thermalrider');
  if (f.rings >= 3) awardFeat('ringstreak');
  if (grade.sink < 120) awardFeat('greased');
  if (grade.centre < 25) awardFeat('centreline');
  if (f.fuel < 15) awardFeat('bingo');
  if (f.damage.floatL < 55 || f.damage.floatR < 55) awardFeat('onefloat');
  if (f.damage.flap < 70) awardFeat('splitflap');
  if (f.damage.engineR < 75) awardFeat('roughengine');
  if (f.pressedOn) awardFeat('presson');
  if (so.id === 8) awardFeat('lastplane');
  if (Object.keys(state.stars).length >= 8) awardFeat('eightlanes');
  persist();
  state.screen = 'landing';
  sfx.land();
}

// ------------------------------------------------------------- input
const keys = new Set();
let mouseSteer = null;
addEventListener('keydown', (e) => {
  initAudio();
  const k = e.key.toLowerCase();
  keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'c' && state.screen === 'fly') {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    say(state.camera === 'cockpit' ? 'COCKPIT — V wipes the ash off the glass' : 'CHASE VIEW', 2.5);
  }
  if (k === 'v' && state.f) { state.f.glass = Math.max(0, state.f.glass - 55); feedback('GLASS WIPED'); }
  if (k === 'f' && state.f) { state.f.flap = state.f.flap ? 0 : 1; feedback(state.f.flap ? 'FLAPS DOWN — STALL −9 KT' : 'FLAPS UP'); }
  if (k === 'p') state.paused = !state.paused;
  if (k === 'm') { setMuted(!isMuted()); say(isMuted() ? 'SOUND OFF' : 'SOUND ON', 2); }
  if ((k === '1' || k === '2') && state.decision) answerCall(k);
  if (k === 'g' && state.screen === 'fly') dispatch();
  if (state.screen === 'draft' && ['1', '2', '3'].includes(k)) chooseDraft(Number(k) - 1);
  if (k === ' ' && state.screen === 'fly') dropPod();
  if (k === 'enter') {
    if (state.screen === 'title' || state.screen === 'campaign') startSortie(state.sortie);
    else if (state.screen === 'landing') state.screen = 'campaign';
  }
  if (k === ' ' && state.screen === 'landing') startSortie(state.sortie);
  if (k === 'escape') state.screen = state.screen === 'draft' ? 'campaign' : state.screen === 'fly' ? 'campaign' : 'title';
  if (state.screen === 'campaign') {
    if (k === 'arrowright') state.sortie = SORTIES[Math.min(7, state.sortie.id)];
    if (k === 'arrowleft') state.sortie = SORTIES[Math.max(0, state.sortie.id - 2)];
    if (k === 'r') openDraft();
  }
  if (k === 'r' && state.screen === 'landing') openDraft();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * 1600 / r.width, y = (e.clientY - r.top) * 900 / r.height;
  if (state.screen === 'title') { startSortie(state.sortie); return; }
  if (state.screen === 'campaign') {
    SORTIES.forEach((so, i) => {
      const cx = 70 + (i % 4) * 372, cy = 186 + Math.floor(i / 4) * 252;
      if (x > cx && x < cx + 348 && y > cy && y < cy + 228 && so.id <= state.unlocked) {
        state.sortie = so; startSortie(so);
      }
    });
    return;
  }
  if (state.screen === 'draft') {
    for (let i = 0; i < (state.draft?.length || 0); i++) {
      const cx = 150 + i * 452;
      if (x > cx && x < cx + 420 && y > 540 && y < 762) { chooseDraft(i); return; }
    }
    return;
  }
  if (state.decision && x > 846 && x < 1146 && y > 300 && y < 496) {
    answerCall(y < 440 ? '1' : '2'); return;
  }
  mouseSteer = { x, y };
});
canvas.addEventListener('pointermove', (e) => {
  if (!mouseSteer) return;
  const r = canvas.getBoundingClientRect();
  mouseSteer = { x: (e.clientX - r.left) * 1600 / r.width, y: (e.clientY - r.top) * 900 / r.height };
});
addEventListener('pointerup', () => { mouseSteer = null; });

function readInput() {
  const input = { roll: 0, pitch: 0, throttle: 0 };
  if (keys.has('arrowleft') || keys.has('a')) input.roll -= 1;
  if (keys.has('arrowright') || keys.has('d')) input.roll += 1;
  if (keys.has('arrowup') || keys.has('w')) input.pitch += 1;
  if (keys.has('arrowdown') || keys.has('s')) input.pitch -= 1;
  if (keys.has('shift')) input.throttle += 1;
  if (keys.has('control')) input.throttle -= 1;
  if (mouseSteer) {
    input.roll = Math.max(-1, Math.min(1, (mouseSteer.x - 800) / 420));
    input.pitch = Math.max(-1, Math.min(1, (520 - mouseSteer.y) / 340));
  }
  return input;
}

// ---------------------------------------------------------- simulation
let last = performance.now(), stallBeep = 0, mult8Time = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  state.t += dt;
  if (state.messageT > 0) state.messageT -= dt;
  if (state.screen === 'fly' && !state.paused && state.f) {
    const f = state.f, so = state.sortie;
    const prevAsh = f.ash, prevWashed = f.washed;
    stepFlight(f, so, state.mods, readInput(), dt);
    const surfEvent = stepSurf(f, so, state.mods, dt);
    if (f.surfBest >= 12) awardFeat('wallrider');
    if (surfEvent === 'entered' && !state.surfCallFired && !state.decision) {
      state.surfCallFired = true;
      state.decision = surfDecisionCall(f, so, state.mods);
      sfx.call();
    } else if (surfEvent === 'banked') {
      const pay = Math.round(SURF.commitPay * state.mods.decisionPay);
      state.credits += pay;
      feedback(`WALL RIDE BANKED +${pay}cr · ASH ${Math.round(f.ash)}%`);
      state.radio = { who: 'Maren · Rim Station',
        line: `You rode the wall itself, Seven. ${pay} credits and grey wings — wash when you can.` };
      sfx.ring();
    } else if (surfEvent === 'broke') {
      feedback('RIDE BROKEN — THE WAVE KEEPS THE BONUS');
    } else if (surfEvent === 'swallowed') {
      feedback('IN THE FACE — NO LIFT IN HERE, GET OUT');
      state.radio = { who: 'Tomas · Observatory',
        line: 'You are inside the wall, Seven. That air only goes down. Out, now.' };
      sfx.damage();
    }
    if (state.wingman) {
      stepWingman(state.wingman, f, so, dt);
      if (state.wingman.event === 'delivered') wingmanDelivered();
      else if (state.wingman.event === 'rejoined') {
        state.radio = { who: 'Ilya · Second Seven', line: 'Back on your left, Seven. Tight again — send me or keep me.' };
        feedback('SECOND SEVEN REJOINED — FORMATION TIGHT');
      }
    }
    state.radioCooldown -= dt;
    if (state.radioCooldown <= 0) {
      const call = radioCallout({ f, sortie: so, mods: state.mods, wingman: state.wingman, fired: state.radioFired });
      if (call) { state.radioFired.add(call.id); state.radio = call; state.radioCooldown = 9; sfx.click(); }
      else state.radioCooldown = 0.6;
    }
    if (isNight(so) && state.target?.kind === 'land') {
      state.approach = approachState(f, { ...state.target, heading: ZONES.lane.heading });
      state.talkTimer -= dt;
      if (state.talkTimer <= 0) {
        const td = talkDown(state.approach);
        if (td) { state.radio = td; sfx.click(); }
        state.talkTimer = 11;
      }
      if (f.glass > 70 && !state.glassWarned) {
        state.glassWarned = true;
        feedback('GLASS CLOSING OVER — V TO WIPE, OR LAND ON NEEDLES');
      }
    } else state.approach = null;
    if (f.feedbackT > 0) f.feedbackT -= dt;
    if (f.mult === 3) { mult8Time += dt; if (mult8Time > 10) awardFeat('caldera8'); }
    else mult8Time = 0;
    if (f.env.inColumn && prevAsh < 30 && f.ash >= 30) feedback('ASH LOADING — STALL SPEED RISING ON THE TAPE');
    if (f.washed - prevWashed > 0 && f.ash < 12 && prevWashed < 40 && f.washed >= 40) {
      completeObjective('wash ash'); sfx.wash();
    }
    if (f.env.inSquall && f.washed > prevWashed) awardFeat('squallbath');
    if (f.env.stalled) { stallBeep -= dt; if (stallBeep <= 0) { sfx.stall(); stallBeep = 0.7; } }
    // damage event, mid-work stage, named in the brief
    if (!state.eventFired && so.event && state.stage === 2 && f.time > 26) {
      state.eventFired = true;
      say(applyEvent(f, so.event), 6); sfx.damage();
    }
    // targets
    const t = state.target;
    if (t) {
      const dist = Math.hypot(t.x - f.x, t.y - f.y);
      if (t.kind === 'ring' && dist < 620 && Math.abs(f.alt - t.alt) < 700) {
        f.rings++; const pts = t.points * (1 + f.mult); f.score += pts;
        feedback(`CLEAN THROUGH THE RING +${pts} · BALL CENTRED`); sfx.ring();
        completeObjective('departure ring'); advanceTarget();
      } else if (t.kind === 'pickup' && dist < 650 && f.alt < 420) {
        f.evacuees = so.evac; f.score += t.points * (1 + f.mult);
        feedback(`${so.evac} SOULS ABOARD — ${so.place.toUpperCase()} IS EMPTY`);
        completeObjective('souls at'); advanceTarget();
      } else if (t.kind === 'land' && dist < 900 && f.alt <= 46) {
        const stall = stallSpeed(f.ash, state.mods, f.flap);
        if (f.speed > stall + 58 || f.vspeed < -980) {
          say('TOO HOT — GO AROUND. Bleed speed, flaps down, skim to wash if she is heavy.', 5);
          f.alt = 240; f.vspeed = 420;
        } else if (!canWaterLand(f) && t.label.includes('LAKE') && state.callBonus === 0 && f.pressedOn) {
          say('SHE WILL NOT FLOAT ON THAT FLOAT — RIM STRIP 14, EAST SHORE.', 6);
          state.target = { kind: 'land', x: ZONES.strip.x, y: ZONES.strip.y, alt: 120, label: 'RIM STRIP 14 — LAND HER', points: 1000 };
          state.targets = [state.target]; f.alt = 260; f.vspeed = 400;
        } else {
          f.landed = true; finishLanding();
        }
      }
    }
    if (f.wall <= 0 && state.screen === 'fly') {
      say('THE ASH WALL HAS THE FIELDS. Lane 4 lamps are going out — land NOW, anywhere on the lake.', 6);
      f.wall = 20; // grace, then she must be down
      if (!state.target || state.target.kind !== 'land') {
        state.target = { kind: 'land', x: f.x, y: f.y, alt: 40, label: 'PUT HER ON THE LAKE — NOW', points: 600 };
        state.targets = [state.target]; state.stage = 3;
      }
    }
    if (f.alt <= 2 && f.vspeed < -1050) { f.crashed = true; say('HARD ARRIVAL. She floats, barely. Enter for the campaign map.', 8); state.screen = 'campaign'; }
    updateAudio(f, true);
  } else if (state.f) updateAudio(state.f, false);
  draw(ctx, state);
  requestAnimationFrame(tick);
}

// ------------------------------------------------------ screenshot poses
// ?shot=duel|cockpit|campaign|landing — deterministic poses of the real
// game for screenshots/, same code the player flies.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  // the final's poses are the night finale: sortie 8, full dark,
  // flare path lit, needles crossed, decision call open
  startSortie(SORTIES[7]);
  const f = state.f;
  Object.assign(f, {
    x: -888, y: 215, alt: 520, heading: 84, speed: 108, bank: 14, pitch: 1,
    throttle: 0.58, ash: 52, fuel: 74, score: 28450, streakTime: 31, mult: 2,
    wall: 168, rings: 2, podsHit: 3, evacuees: 9, glass: 64, flap: 1, vspeed: -420,
  });
  f.damage.floatL = 38; f.damage.engineR = 74;
  f.feedback = 'ON THE GLIDE  +616'; f.feedbackT = 99;
  state.stage = 3; state.radioIdx = 8;
  state.wingman = newWingman(f);
  state.wingman.ash = 41; state.wingman.slotDist = 84; state.wingman.quality = 'tight';
  state.radio = { who: 'Maren · Rim Station',
    line: 'On the glide, on the centreline, Seven. Flare path lit ahead — keep the needles crossed and she is yours.' };
  state.objectives = [
    { label: 'Thread the departure ring', done: true, points: 600 },
    { label: 'Drop 3 sensor pods (Space)', done: true, points: 2700 },
    { label: 'Lift 9 souls at Rim Station', done: true, points: 800 },
    { label: 'Bonus: wash ash on a skim', done: true, points: 500 },
    { label: 'Night approach: flares', done: false, active: true, points: 1320 },
  ];
  state.target = { kind: 'land', x: 1500, y: -100, alt: 60, label: 'LAKE LANE 4 — FLARE PATH LIT', points: 1320 };
  state.approach = approachState(f, { ...state.target, heading: ZONES.lane.heading });
  state.decision = nightDecisionCall(f, state.sortie, state.mods);
  state.credits = 2140; state.souls = 41; state.unlocked = 8;
  state.stars = { 1: 3, 2: 3, 3: 2, 4: 2, 5: 3, 6: 2, 7: 2 };
  ['ashplow', 'washbar', 'bigfloats', 'tank', 'trimtab', 'wiper'].forEach((id) => state.owned.add(id));
  ['cleanwings', 'skimwash', 'ringstreak', 'greased', 'callmade', 'squallbath'].forEach((id) => state.feats.add(id));
  if (shot === 'duel') {
    // the cover is the wall-surf moment on sortie 7, dusk: the bow
    // wave carrying her, ring ahead, the wave's call open
    startSortie(SORTIES[6]);
    const g = state.f;
    Object.assign(g, {
      x: 16, y: 0, alt: 1520, heading: 84, speed: 142, bank: 24, pitch: 2,
      throttle: 0.58, ash: 46, fuel: 96, score: 24180, streakTime: 31, mult: 2,
      wall: 118, rings: 2, podsHit: 2, evacuees: 0, glass: 20, flap: 0, vspeed: 640,
      surfRide: 6.4, surfCommit: 3.6, surfTime: 18, surfBest: 9.2, surfEntered: true,
    });
    g.damage.floatR = 44; g.damage.engineR = 74;
    g.feedback = 'ON THE WAVE  +616'; g.feedbackT = 99;
    g.surf = surfState(g, state.sortie);
    state.stage = 2; state.surfCallFired = true;
    state.wingman = newWingman(g);
    Object.assign(state.wingman, { x: 108, y: -605, alt: 1660, ash: 31, slotDist: 84, quality: 'tight', bank: 21 });
    state.radio = { who: 'Ilya · Second Seven',
      line: 'Surfing the wall itself, Seven. Hold the band — I have your left wing.' };
    state.objectives = [
      { label: 'Thread the departure ring', done: true, points: 600 },
      { label: 'Drop 4 sensor pods (Space)', done: false, active: true, points: 3600 },
      { label: 'Lift 3 souls at The Boiling Shore', done: false, points: 800 },
      { label: 'Bonus: wash ash on a skim', done: true, points: 500 },
      { label: 'Land Lake Lane 4, graded', done: false, points: 1000 },
    ];
    state.target = { kind: 'pod', x: 808, y: -212, alt: 1560, label: 'POD RING 3/4 · SPACE', points: 900 };
    state.approach = null;
    state.decision = surfDecisionCall(g, state.sortie, state.mods);
    state.credits = 2140; state.souls = 38; state.unlocked = 8;
    state.stars = { 1: 3, 2: 3, 3: 2, 4: 2, 5: 3, 6: 2 };
    ['ashplow', 'washbar', 'bigfloats', 'tank', 'trimtab', 'gust'].forEach((id) => state.owned.add(id));
    ['cleanwings', 'skimwash', 'ringstreak', 'greased', 'callmade', 'wallrider'].forEach((id) => state.feats.add(id));
  }
  if (shot === 'cockpit') { state.camera = 'cockpit'; state.decision = null; f.glass = 72; }
  if (shot === 'campaign') {
    state.decision = null;
    state.draft = draftRefits(state.owned, 5);
    state.screen = 'draft';
  }
  if (shot === 'landing') {
    state.decision = null; f.ash = 63; f.fuel = 31; f.speed = 86; f.vspeed = -140;
    f.evacuees = 9; f.podsHit = 3; f.wall = 74; f.score = 31200; state.callBonus = 300;
    f.x = 1462; f.y = -96; f.alt = 40; f.glass = 78;
    state.target = { kind: 'land', x: 1500, y: -100, alt: 40, label: 'LAKE LANE 4', points: 1320 };
    finishLanding();
  }
  state.t = 12.4;
  draw(ctx, state);
} else {
  state.f = newFlight(state.sortie, state.mods);
  Object.assign(state.f, { ash: 34, bank: 18, speed: 122, alt: 1500, wall: 252 });
  state.target = { kind: 'ring', x: 700, y: 100, alt: 1550, label: 'DEPARTURE RING', points: 600 };
  state.wingman = newWingman(state.f); state.wingman.ash = 22;
  requestAnimationFrame(tick);
}
if (shot) { state.paused = true; state.shotMode = true; state.messageT = 0; const drawOnly = () => { draw(ctx, state); requestAnimationFrame(drawOnly); }; requestAnimationFrame(drawOnly); }

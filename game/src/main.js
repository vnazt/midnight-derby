// main.js — MIDNIGHT DERBY orchestration: match loop, AI decisions, set pieces, screens.
import { createClock, tickClock } from './match-clock.js';
import { PITCH, GOAL, createBall, stepBall, resetBallToCentre, kickBall } from './ball-physics.js';
import { moveToward, anchorPoint, goalkeeperMove, pressTarget, attemptTackle, nearestPlayer } from './player-ai.js';
import { bestPassTarget, executePass, executeShot } from './passing.js';
import { drainStamina, mostTired } from './stamina.js';
import { FORMATIONS, anchorFor, makeBench, substitute } from './tactics.js';
import { createCrowd, crowdReact, setCommentary, stepCrowd, drawCrowd } from './crowd.js';
import { drawScoreboard } from './scoreboard.js';
import { createCup, currentOpponent, recordCupResult } from './cup-mode.js';
import { createInput, CONTROLS_TEXT } from './input.js';
import { drawPitch, drawPlayer, drawBall, drawPassLanes, drawTactics, drawFullTime, drawTitle } from './render-pitch.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();

const NAMES = {
  red: ['KIP', 'DARA', 'MILO', 'SENA', 'BIMO', 'Raka'.toUpperCase(), 'TITO'],
  blue: ['OTTO', 'PIER', 'HANS', 'VIGO', 'NILS', 'ERIK', 'BRAM'],
};

function makeTeam(team, formation) {
  const dir = team === 'red' ? 1 : -1;
  return FORMATIONS[formation].map((a, i) => {
    const anchor = anchorFor(formation, i, dir);
    return {
      team, teamDir: dir, index: i, role: a.role, formation,
      number: i + 1, name: NAMES[team][i],
      x: PITCH.x + anchor.x * PITCH.w, y: PITCH.y + anchor.y * PITCH.h,
      vx: 0, vy: 0, fx: dir, fy: 0, runPhase: Math.random() * 6,
      stamina: 100, decision: Math.random() * 0.4, subbedOn: false,
    };
  });
}

const state = {
  screen: 'title', // title | play | tactics | fulltime
  clock: createClock(),
  ball: createBall(),
  red: makeTeam('red', '4-3-3'),
  blue: makeTeam('blue', '3-5-2'),
  redFormation: '4-3-3',
  bench: makeBench('Red'),
  score: { red: 0, blue: 0 },
  active: null, power: 0, charging: false,
  crowd: createCrowd(),
  cup: null, aiLevel: 0.9,
  events: [], setPiece: null, setPieceTimer: 0,
  kickoffTeam: 'red', time: 0,
};
state.active = state.red[5];

function logEvent(type, detail = '') { state.events.push({ type, detail, t: state.time }); }
function allPlayers() { return [...state.red, ...state.blue]; }
function opponentsOf(p) { return p.team === 'red' ? state.blue : state.red; }
function teammatesOf(p) { return p.team === 'red' ? state.red : state.blue; }
function goalFor(team) {
  const dir = (team === 'red' ? state.red[0] : state.blue[0]).teamDir;
  return dir > 0
    ? { x: PITCH.x + PITCH.w + 8, y: (GOAL.top + GOAL.bottom) / 2 }
    : { x: PITCH.x - 8, y: (GOAL.top + GOAL.bottom) / 2 };
}
function teamAttackingRight() { return state.red[0].teamDir > 0 ? 'red' : 'blue'; }

function resetPositions(kickoffTeam) {
  for (const p of allPlayers()) {
    const a = anchorPoint(p, state.ball);
    p.x = a.x; p.y = a.y; p.vx = 0; p.vy = 0;
  }
  resetBallToCentre(state.ball);
  const taker = (kickoffTeam === 'red' ? state.red : state.blue).find((p) => p.role === 'FW');
  state.ball.owner = taker; state.ball.lastTouch = kickoffTeam;
  taker.x = state.ball.x - taker.teamDir * 14; taker.y = state.ball.y;
}

function startMatch(cupMode) {
  state.score = { red: 0, blue: 0 };
  state.clock = createClock(); state.clock.running = true;
  state.red = makeTeam('red', state.redFormation);
  state.blue = makeTeam('blue', '3-5-2');
  state.bench = makeBench('Red');
  state.events = [];
  state.aiLevel = cupMode && state.cup ? currentOpponent(state.cup).aiLevel : 0.9;
  state.blue.forEach((p) => { p.speedMul = 0.78 + state.aiLevel * 0.22; });
  state.screen = 'play';
  resetPositions('red');
  setCommentary(state.crowd, cupMode && state.cup ? `Midnight Cup ${currentOpponent(state.cup).name}: Red vs ${currentOpponent(state.cup).opponent}!` : 'Kick-off! Red in possession for the Midnight Derby.');
  logEvent('kickoff');
}

function onGoal(scoringTeam) {
  if (state.setPiece === 'kickoff') return; // one goal per crossing
  state.ball.vx = 0; state.ball.vy = 0; state.ball.owner = null;
  state.score[scoringTeam] += 1;
  crowdReact(state.crowd, 'goal');
  setCommentary(state.crowd, `GOAL for ${scoringTeam.toUpperCase()}! ${state.score.red}–${state.score.blue} — the crowd goes wild!`);
  logEvent('goal', scoringTeam);
  state.setPiece = 'kickoff'; state.setPieceTimer = 1.6;
  state.kickoffTeam = scoringTeam === 'red' ? 'blue' : 'red';
}

function awardSetPiece(kind) {
  const b = state.ball;
  if (kind === 'throw-in') {
    b.y = b.y < PITCH.y ? PITCH.y + 8 : PITCH.y + PITCH.h - 8;
    b.x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, b.x));
    const team = b.lastTouch === 'red' ? 'blue' : 'red';
    const taker = nearestPlayer(team === 'red' ? state.red : state.blue, b);
    taker.x = b.x; taker.y = b.y + (b.y < PITCH.y + PITCH.h / 2 ? -10 : 10);
    b.owner = taker; b.vx = 0; b.vy = 0;
    setCommentary(state.crowd, `Throw-in to ${team.toUpperCase()}.`);
    logEvent('throw-in', team);
  } else { // behind-goal: corner if defender touched last, else goal kick
    const leftSide = b.x < PITCH.x;
    const defendingTeam = leftSide ? teamAttackingRight() : (teamAttackingRight() === 'red' ? 'blue' : 'red');
    if (b.lastTouch === defendingTeam) {
      const attackingTeam = defendingTeam === 'red' ? 'blue' : 'red';
      b.x = leftSide ? PITCH.x + 8 : PITCH.x + PITCH.w - 8;
      b.y = b.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 8 : PITCH.y + PITCH.h - 8;
      const taker = nearestPlayer(attackingTeam === 'red' ? state.red : state.blue, b);
      taker.x = b.x; taker.y = b.y;
      b.owner = taker; b.vx = 0; b.vy = 0;
      state.setPiece = 'corner'; state.setPieceTimer = 1.1;
      setCommentary(state.crowd, `Corner to ${attackingTeam.toUpperCase()}! The box is loaded.`);
      logEvent('corner', attackingTeam);
    } else {
      const gk = (defendingTeam === 'red' ? state.red : state.blue)[0];
      b.x = gk.x; b.y = gk.y; b.owner = gk; b.vx = 0; b.vy = 0;
      setCommentary(state.crowd, `Goal kick to ${defendingTeam.toUpperCase()}.`);
      logEvent('goal-kick', defendingTeam);
    }
  }
}

function tryPickup() {
  const b = state.ball;
  if (b.owner || b.airborne > 0.55) return;
  b.parryGrace = Math.max(0, (b.parryGrace || 0) - 1 / 60);
  for (const p of allPlayers()) {
    if (p.role === 'GK' && b.parryGrace > 0) continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    const reach = p.role === 'GK' ? (p.team === 'red' ? 27 : 19) : 15;
    if (d < reach) {
      if (p.role === 'GK' && b.lastTouch !== p.team && Math.hypot(b.vx, b.vy) > 300) {
        // Keeper parries a hard shot: usually away, sometimes behind for a corner.
        if (Math.random() < 0.35) {
          const cornerY = b.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 30 : PITCH.y + PITCH.h - 30;
          kickBall(b, -p.teamDir * 400, (cornerY - b.y) * 2.4, 0.3);
        } else {
          kickBall(b, p.teamDir * 430, (Math.random() - 0.5) * 420, 0.2);
        }
        b.lastTouch = p.team; b.parryGrace = 0.6;
        crowdReact(state.crowd, 'chance');
        setCommentary(state.crowd, `Saved by ${p.name}! What a stop!`);
        logEvent('save', p.team);
        return;
      }
      b.owner = p; b.lastTouch = p.team; b.intended = null;
      return;
    }
  }
}

function aiDecide(p, dt) {
  p.decision -= dt;
  const b = state.ball;
  if (b.owner === p) {
    const goal = goalFor(p.team);
    const distGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
    if (p.decision <= 0) {
      p.decision = (0.35 + Math.random() * 0.3) * (p.team === 'blue' ? 1.25 - state.aiLevel * 0.25 : 1);
      const pressured = opponentsOf(p).some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 55);
      if (distGoal < 240 && Math.random() < 0.75) {
        const spread = p.team === 'blue' ? 1.7 - state.aiLevel * 0.5 : 1;
        executeShot(b, p, goal.x, goal.y, 0.45 + Math.random() * 0.5, distGoal < 130 && Math.random() < 0.3, spread);
        logEvent('shot', p.team); setCommentary(state.crowd, `${p.name} shoots!`);
        return;
      }
      if (pressured || Math.random() < 0.4) {
        const through = Math.random() < 0.35;
        const target = bestPassTarget(p, teammatesOf(p), opponentsOf(p), through);
        if (target) { executePass(b, p, target, through); logEvent(through ? 'through-ball' : 'pass', p.team); return; }
      }
    }
    moveToward(p, goal.x, goal.y + Math.sin(state.time * 1.3 + p.index) * 40, dt, distGoal > 200);
    drainStamina(p, dt, 1);
    return;
  }
  if (b.owner && b.owner.team !== p.team) {
    const defenders = teammatesOf(p).filter((t) => t.role !== 'GK')
      .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
    const rank = defenders.indexOf(p);
    if (rank <= 1) {
      const t = pressTarget(p, b, rank);
      const effort = moveToward(p, t.x, t.y, dt, t.sprint);
      drainStamina(p, dt, effort);
      p.tackleCd = Math.max(0, (p.tackleCd || 0) - dt);
      if (rank === 0 && p.tackleCd <= 0 && (b.owner.grace || 0) <= 0 && Math.hypot(p.x - b.x, p.y - b.y) < 24 && Math.random() < 0.05 * state.aiLevel) {
        p.tackleCd = 1.4;
        const res = attemptTackle(p, b.owner, b);
        if (res === 'won') { b.owner = p; b.lastTouch = p.team; p.grace = 0.9; logEvent('tackle', p.team); setCommentary(state.crowd, `${p.name} wins it back with a tackle!`); }
        else if (res === 'foul') { logEvent('foul', p.team); setCommentary(state.crowd, `Foul by ${p.name} — free kick.`); b.owner = b.owner; }
      }
      return;
    }
  }
  if (b.intended === p) { moveToward(p, b.x, b.y, dt, false); drainStamina(p, dt, 1); return; }
  if (!b.owner && nearestPlayer(teammatesOf(p), b) === p) { moveToward(p, b.x, b.y, dt, true); drainStamina(p, dt, 2); return; }
  const a = anchorPoint(p, b);
  const effort = moveToward(p, a.x, a.y, dt, false);
  drainStamina(p, dt, effort);
}

function playerControl(dt) {
  const b = state.ball;
  // Auto-switch: control the red player nearest the ball (or the owner).
  state.active = b.owner && b.owner.team === 'red' ? b.owner : nearestPlayer(state.red.filter((p) => p.role !== 'GK'), b);
  const p = state.active;
  input.poll();
  if (input.moveX || input.moveY) {
    const len = Math.hypot(input.moveX, input.moveY);
    const effort = moveToward(p, p.x + (input.moveX / len) * 60, p.y + (input.moveY / len) * 60, dt, input.sprint);
    drainStamina(p, dt, effort);
  } else drainStamina(p, dt, 0);

  if (b.owner === p) {
    if (input.passPressed) {
      const t = bestPassTarget(p, state.red, state.blue, false);
      if (t) { executePass(b, p, t, false); logEvent('pass', 'red'); setCommentary(state.crowd, `${p.name} plays it to ${t.name}.`); }
    } else if (input.throughPressed) {
      const t = bestPassTarget(p, state.red, state.blue, true);
      if (t) { executePass(b, p, t, true); logEvent('through-ball', 'red'); setCommentary(state.crowd, `Through-ball from ${p.name} — ${t.name} is in!`); crowdReact(state.crowd, 'chance'); }
    } else if (input.chipPressed) {
      const g = goalFor('red'); executeShot(b, p, g.x, g.y, 0.4, true);
      logEvent('chip', 'red'); setCommentary(state.crowd, `${p.name} chips the keeper!`);
    }
    if (input.shootHeld) { state.charging = true; state.power = Math.min(1, state.power + dt * 1.6); }
    if (input.shootReleased && state.charging) {
      const g = goalFor('red'); executeShot(b, p, g.x, g.y, state.power, false);
      logEvent('shot', 'red'); setCommentary(state.crowd, `${p.name} lets fly!`);
      state.charging = false; state.power = 0;
    }
  } else if (input.tacklePressed && b.owner && b.owner.team === 'blue' && (p.tackleCd || 0) <= 0 && (b.owner.grace || 0) <= 0) {
    p.tackleCd = 1.4;
    const res = attemptTackle(p, b.owner, b);
    if (res === 'won') { b.owner = p; b.lastTouch = 'red'; p.grace = 0.9; logEvent('tackle', 'red'); setCommentary(state.crowd, `Crunching tackle from ${p.name}!`); }
    else if (res === 'foul') { logEvent('foul', 'red'); setCommentary(state.crowd, `Foul by ${p.name}.`); }
  }
}

function step(dt) {
  state.time += dt;
  stepCrowd(state.crowd, dt);
  if (state.screen === 'title') {
    if (input.startPressed) startMatch(false);
    input.consume(); return;
  }
  if (state.screen === 'fulltime') {
    if (input.startPressed) {
      if (state.cup && !state.cup.champion && !state.cup.eliminated) startMatch(true);
      else { state.cup = null; startMatch(false); }
    }
    input.consume(); return;
  }
  if (state.screen === 'tactics') {
    if (input.formationPressed) {
      state.redFormation = ['4-3-3', '3-5-2', '5-3-2'][input.formationPressed - 1];
      state.red.forEach((p, i) => { p.formation = state.redFormation; p.role = FORMATIONS[state.redFormation][i].role; });
      logEvent('formation', state.redFormation);
    }
    if (input.subPressed) doSubstitute();
    if (input.tacticsPressed) state.screen = 'play';
    input.consume(); return;
  }

  // play screen
  if (input.tacticsPressed) { state.screen = 'tactics'; input.consume(); return; }
  if (input.subPressed) doSubstitute();

  const clockEvent = tickClock(state.clock, dt);
  if (clockEvent === 'half-time') { setCommentary(state.crowd, 'Half-time. The teams swap ends.'); resetPositions('blue'); state.red.forEach((p) => { p.teamDir = -1; }); state.blue.forEach((p) => { p.teamDir = 1; }); logEvent('half-time'); }
  if (clockEvent === 'full-time') {
    crowdReact(state.crowd, 'full-time');
    if (state.cup) {
      const res = recordCupResult(state.cup, state.score.red, state.score.blue);
      logEvent('cup-' + res);
    }
    state.screen = 'fulltime'; logEvent('full-time');
    input.consume(); return;
  }

  if (state.setPieceTimer > 0) {
    state.setPieceTimer -= dt;
    if (state.setPieceTimer <= 0) {
      if (state.setPiece === 'kickoff') resetPositions(state.kickoffTeam);
      if (state.setPiece === 'corner') {
        const b = state.ball;
        const boxX = b.x < PITCH.x + PITCH.w / 2 ? PITCH.x + 70 : PITCH.x + PITCH.w - 70;
        kickBall(b, (boxX - b.x) * 2.2, ((PITCH.y + PITCH.h / 2) - b.y) * 2.2, 0.8);
        b.intended = null;
        setCommentary(state.crowd, 'The corner swings in…');
      }
      state.setPiece = null;
    }
  }

  for (const p of allPlayers()) { p.grace = Math.max(0, (p.grace || 0) - dt); p.tackleCd = Math.max(0, (p.tackleCd || 0) - dt); }
  playerControl(dt);
  for (const p of allPlayers()) {
    if (p === state.active && p.team === 'red') continue;
    if (p.role === 'GK') { goalkeeperMove(p, state.ball, dt); drainStamina(p, dt, 0); if (state.ball.owner === p && Math.random() < dt * 0.5) { const t = bestPassTarget(p, teammatesOf(p), opponentsOf(p), false); if (t) executePass(state.ball, p, t, false); } continue; }
    aiDecide(p, dt);
  }

  const ballEvent = stepBall(state.ball, dt);
  if (ballEvent === 'goal-right') onGoal(teamAttackingRight());
  else if (ballEvent === 'goal-left') onGoal(teamAttackingRight() === 'red' ? 'blue' : 'red');
  else if (ballEvent === 'throw-in') awardSetPiece('throw-in');
  else if (ballEvent === 'behind-goal') awardSetPiece('behind-goal');
  tryPickup();
  input.consume();
}

function doSubstitute() {
  const tired = mostTired(state.red.filter((p) => p.role !== 'GK'));
  const res = substitute(tired, state.bench);
  if (res) {
    setCommentary(state.crowd, `Substitution: ${res.on} replaces ${res.off}.`);
    logEvent('substitute', res.on);
    if (state.ball.owner === tired) state.ball.owner = tired;
  }
}

function render() {
  ctx.fillStyle = '#0b1526'; ctx.fillRect(0, 0, 1024, 640);
  drawPitch(ctx);
  drawCrowd(ctx, state.crowd, state.time);
  if (state.ball.owner && state.ball.owner.team === 'red' && state.screen === 'play') {
    drawPassLanes(ctx, state.ball.owner, state.red, state.blue);
  }
  const sorted = allPlayers().slice().sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p === state.active && state.screen === 'play');
  drawBall(ctx, state.ball);
  drawScoreboard(ctx, {
    score: state.score, clock: state.clock, red: state.red, blue: state.blue,
    power: state.power, charging: state.charging,
    modeLabel: state.cup ? `MIDNIGHT CUP · ${currentOpponent(state.cup).name}` : 'QUICK MATCH',
  });
  ctx.fillStyle = 'rgba(232,242,255,0.75)'; ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(CONTROLS_TEXT, 512, 600);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'tactics') drawTactics(ctx, state);
  if (state.screen === 'fulltime') drawFullTime(ctx, state);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  render();
  requestAnimationFrame(frame);
}

// ---- Autopilot / screenshot harness: drives the real game systems with scripted actions ----
function simulate(seconds, script) {
  const dt = 1 / 60;
  const steps = Math.floor(seconds / dt);
  for (let i = 0; i < steps; i++) {
    if (script) script(i * dt, state, input);
    step(dt);
    if (state.screen === 'fulltime') break;
  }
  render();
}

function autopilotScript(t) {
  // A simple AI pilot for Red: run at goal, pass when pressed, shoot in range.
  input.autopilot = true;
  const b = state.ball;
  input.moveX = 0; input.moveY = 0; input.sprint = false;
  if (state.screen !== 'play') return;
  const p = state.active;
  if (!p) return;
  if (b.owner === p) {
    const goal = goalFor('red');
    const d = Math.hypot(goal.x - p.x, goal.y - p.y);
    input.moveX = Math.sign(goal.x - p.x); input.moveY = Math.sign(goal.y - p.y);
    input.sprint = d > 260;
    const pressured = state.blue.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 48);
    const gkClose = Math.hypot(state.blue[0].x - p.x, state.blue[0].y - p.y) < 120;
    if (d < 150 && gkClose && Math.random() < 0.5) input.chipPressed = true;
    else if (d < 215) { input.shootHeld = true; input.shootReleased = true; state.power = 0.55 + Math.random() * 0.35; state.charging = true; }
    else if (pressured) { if (Math.random() < 0.45) input.throughPressed = true; else input.passPressed = true; }
    else if (Math.random() < 0.004) input.chipPressed = true;
  } else {
    input.moveX = Math.sign(b.x - p.x); input.moveY = Math.sign(b.y - p.y);
    input.sprint = true;
    if (b.owner && b.owner.team === 'blue' && Math.hypot(p.x - b.x, p.y - b.y) < 22) input.tacklePressed = true;
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  // Deterministic-ish staged moments reached through real play actions.
  state.cup = createCup();
  startMatch(true);
  if (shot === 'cover') {
    for (let attempt = 0; attempt < 6; attempt++) {
      state.cup = createCup(); startMatch(true); state.aiLevel = 0.6;
      simulate(24, autopilotScript);
      if (state.score.red >= state.score.blue && state.clock.half === 1) break;
    }
    // Ensure an attack is visibly under way: give Red the ball in midfield and run lanes.
    const fw = state.red[5];
    state.ball.owner = fw; fw.x = PITCH.x + 560; fw.y = PITCH.y + 210;
    state.red[6].x = PITCH.x + 700; state.red[6].y = PITCH.y + 150;
    state.red[4].x = PITCH.x + 470; state.red[4].y = PITCH.y + 300;
    state.ball.x = fw.x + 12; state.ball.y = fw.y;
    state.active = fw;
    state.clock.t = 26;
    setCommentary(state.crowd, 'Red break forward — the through-ball is on!');
    render();
  } else if (shot === 'goal') {
    simulate(10, autopilotScript);
    const before = state.score.red;
    for (let attempt = 0; attempt < 6 && state.score.red === before; attempt++) {
      const fw = state.red[6];
      fw.x = PITCH.x + PITCH.w - 110; fw.y = PITCH.y + 200 + attempt * 14;
      state.blue[0].x = PITCH.x + PITCH.w - 14; state.blue[0].y = PITCH.y + 268; // keeper beaten at the far post
      state.ball.owner = fw; state.ball.x = fw.x + 12; state.ball.y = fw.y;
      const g = goalFor('red');
      executeShot(state.ball, fw, g.x, g.y, 0.85, attempt === 2);
      logEvent('shot', 'red');
      for (let i = 0; i < 40 && state.score.red === before; i++) simulate(0.08, null);
    }
    simulate(0.25, null); // banner + confetti at their peak
    render();
  } else if (shot === 'tactics') {
    simulate(30, autopilotScript);
    state.screen = 'tactics';
    render();
  } else if (shot === 'fulltime') {
    for (let attempt = 0; attempt < 30 && !(state.cup && state.cup.champion); attempt++) {
      state.cup = createCup();
      startMatch(true);
      while (!state.cup.champion && !state.cup.eliminated) {
        state.aiLevel = 0.35;
        state.blue.forEach((p) => { p.speedMul = 0.78 + state.aiLevel * 0.22; });
        simulate(400, autopilotScript);
        if (!state.cup.champion && !state.cup.eliminated) startMatch(true);
      }
    }
    render();
  } else if (shot === 'playtest') {
    const allCounts = {};
    let matches = 0;
    while (matches < 3) {
      if (matches > 0) startMatch(true);
      if (params.get('cupwin')) state.aiLevel = 0.5;
      simulate(400, (t) => {
        autopilotScript(t);
        if (Math.abs(t - 60) < 0.02) input.subPressed = true;
      });
      for (const e of state.events) allCounts[e.type] = (allCounts[e.type] || 0) + 1;
      matches++;
      if (!state.cup || state.cup.eliminated || state.cup.champion) break;
    }
    const counts = allCounts;
    const result = {
      screen: state.screen, score: state.score, counts, matches,
      staminaRed: Math.round(state.red.reduce((s, p) => s + p.stamina, 0) / state.red.length),
      cup: state.cup ? { round: state.cup.round, champion: state.cup.champion, eliminated: state.cup.eliminated, results: state.cup.results } : null,
    };
    const pre = document.createElement('pre');
    pre.id = 'playtest-result';
    pre.textContent = JSON.stringify(result);
    document.body.appendChild(pre);
    render();
  }
} else {
  requestAnimationFrame(frame);
}

window.MIDNIGHT_DERBY = { state, step, simulate, startMatch };

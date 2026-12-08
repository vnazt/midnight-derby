// render-pitch.js — broadcast-angle pitch, kits with numbers, ball, nets and overlays.
import { PITCH, GOAL } from './ball-physics.js';
import { passLanePoints } from './passing.js';
import { bracketLines } from './cup-mode.js';

export function drawPitch(ctx) {
  // Mow stripes: two greens, bright enough to read at thumbnail size.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2e9e4f' : '#37b558';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath(); ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y); ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, 6.29); ctx.fill();
  // Penalty boxes
  ctx.strokeRect(PITCH.x, PITCH.y + 102, 120, 240);
  ctx.strokeRect(PITCH.x + PITCH.w - 120, PITCH.y + 102, 120, 240);
  ctx.strokeRect(PITCH.x, PITCH.y + 162, 48, 120);
  ctx.strokeRect(PITCH.x + PITCH.w - 48, PITCH.y + 162, 48, 120);
  drawGoal(ctx, PITCH.x - GOAL.depth, GOAL.top, GOAL.depth, GOAL.bottom - GOAL.top);
  drawGoal(ctx, PITCH.x + PITCH.w, GOAL.top, GOAL.depth, GOAL.bottom - GOAL.top);
}

function drawGoal(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120,140,160,0.8)'; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + (w / 4) * i, y); ctx.lineTo(x + (w / 4) * i, y + h); ctx.stroke(); }
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x, y + (h / 6) * i); ctx.lineTo(x + w, y + (h / 6) * i); ctx.stroke(); }
}

export function drawPlayer(ctx, p, isActive) {
  const bob = Math.sin(p.runPhase) * 1.6;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 11, 4, 0, 0, 6.29); ctx.fill();
  // legs
  ctx.strokeStyle = '#1c2433'; ctx.lineWidth = 4;
  const legSwing = Math.sin(p.runPhase) * 6;
  ctx.beginPath(); ctx.moveTo(p.x, p.y + 4); ctx.lineTo(p.x - 4 + legSwing * 0.4, p.y + 13); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x, p.y + 4); ctx.lineTo(p.x + 4 - legSwing * 0.4, p.y + 13); ctx.stroke();
  // kit body: bright red vs bright blue, white trim
  ctx.fillStyle = p.team === 'red' ? '#e8362a' : '#1f6fe0';
  ctx.beginPath(); ctx.roundRect(p.x - 9, p.y - 8 + bob * 0.3, 18, 15, 5); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - 9, p.y + 3 + bob * 0.3, 18, 3);
  // head + number
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(p.x, p.y - 13 + bob * 0.3, 5.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 10px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(p.number), p.x, p.y + 2 + bob * 0.3);
  if (isActive) {
    ctx.strokeStyle = '#ffd83d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y + 2, 16, 0, 6.29); ctx.stroke();
  }
  // stamina pip
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(p.x - 10, p.y - 24, 20, 3);
  ctx.fillStyle = p.stamina > 45 ? '#37d67a' : '#ffb02e'; ctx.fillRect(p.x - 10, p.y - 24, 20 * p.stamina / 100, 3);
}

export function drawBall(ctx, ball) {
  const lift = ball.airborne * 14;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 5, 7, 2.6, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ball.x, ball.y - lift, 7, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#222'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#222';
  const a = ball.spin;
  ctx.beginPath(); ctx.arc(ball.x + Math.cos(a) * 3.4, ball.y - lift + Math.sin(a) * 3.4, 2.1, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x - Math.cos(a) * 3.4, ball.y - lift - Math.sin(a) * 3.4, 2.1, 0, 6.29); ctx.fill();
}

export function drawPassLanes(ctx, owner, teammates, opponents) {
  if (!owner) return;
  for (const lane of passLanePoints(owner, teammates, opponents)) {
    ctx.strokeStyle = `rgba(255,216,61,${0.35 + lane.score * 0.5})`;
    ctx.lineWidth = 2.5; ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(owner.x, owner.y); ctx.lineTo(lane.x, lane.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd83d'; ctx.beginPath(); ctx.arc(lane.x, lane.y, 4, 0, 6.29); ctx.fill();
  }
}

export function drawTactics(ctx, state) {
  ctx.fillStyle = 'rgba(5,9,20,0.92)'; ctx.fillRect(120, 70, 784, 500);
  ctx.strokeStyle = '#ffd83d'; ctx.lineWidth = 2; ctx.strokeRect(120, 70, 784, 500);
  ctx.fillStyle = '#ffd83d'; ctx.font = '900 26px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('TACTICS — RED', 512, 108);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`Formation: ${state.redFormation}   (1 = 4-3-3 · 2 = 3-5-2 · 3 = 5-3-2)`, 512, 138);
  // mini pitch with formation dots
  ctx.fillStyle = '#2e9e4f'; ctx.fillRect(180, 158, 330, 250);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(180, 158, 330, 250);
  ctx.beginPath(); ctx.moveTo(345, 158); ctx.lineTo(345, 408); ctx.stroke();
  for (const p of state.red) {
    const mx = 180 + ((p.x - PITCH.x) / PITCH.w) * 330;
    const my = 158 + ((p.y - PITCH.y) / PITCH.h) * 250;
    ctx.fillStyle = '#e8362a'; ctx.beginPath(); ctx.arc(mx, my, 9, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 9px system-ui, sans-serif'; ctx.fillText(String(p.number), mx, my + 3);
  }
  // squad stamina list
  ctx.textAlign = 'left'; ctx.font = '600 15px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText('SQUAD STAMINA', 545, 178);
  state.red.forEach((p, i) => {
    const y = 204 + i * 30;
    ctx.fillStyle = '#ffffff'; ctx.fillText(`#${p.number} ${p.role} ${p.name}`, 545, y);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(720, y - 11, 140, 10);
    ctx.fillStyle = p.stamina > 45 ? '#37d67a' : '#ffb02e'; ctx.fillRect(720, y - 11, 140 * p.stamina / 100, 10);
  });
  ctx.fillStyle = '#9fb8dd'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(`Bench: ${state.bench.filter((b) => !b.used).length} subs left — press T to substitute the most tired player`, 180, 452);
  ctx.fillText('Press Tab/P to return to the match', 180, 480);
  ctx.fillText(state.cup ? bracketLines(state.cup)[state.cup.round] || '' : 'Quick Match', 180, 508);
}

export function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(5,9,20,0.88)'; ctx.fillRect(170, 120, 684, 400);
  ctx.strokeStyle = '#ffd83d'; ctx.lineWidth = 3; ctx.strokeRect(170, 120, 684, 400);
  ctx.textAlign = 'center';
  ctx.font = '900 40px system-ui, sans-serif'; ctx.fillStyle = '#ffd83d';
  ctx.fillText('🏆 FULL-TIME', 512, 180);
  ctx.font = '900 34px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(`RED ${state.score.red} – ${state.score.blue} BLUE`, 512, 230);
  const verdict = state.score.red > state.score.blue ? 'RED WIN THE DERBY!' : state.score.red < state.score.blue ? 'BLUE TAKE THE DERBY' : 'A HARD-FOUGHT DRAW';
  ctx.font = '700 20px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText(verdict, 512, 268);
  if (state.cup) {
    ctx.font = '900 19px system-ui, sans-serif'; ctx.fillStyle = '#ffd83d';
    ctx.fillText('MIDNIGHT CUP BRACKET', 512, 312);
    ctx.font = '600 17px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
    bracketLines(state.cup).forEach((line, i) => ctx.fillText(line, 512, 346 + i * 30));
    if (state.cup.champion) { ctx.fillStyle = '#ffd83d'; ctx.font = '900 24px system-ui, sans-serif'; ctx.fillText('★ CUP CHAMPIONS ★', 512, 452); }
  }
  ctx.font = '600 15px system-ui, sans-serif'; ctx.fillStyle = '#9fb8dd';
  ctx.fillText('Press Enter for the next match', 512, 492);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(5,9,20,0.82)'; ctx.fillRect(170, 130, 684, 380);
  ctx.strokeStyle = '#ffd83d'; ctx.lineWidth = 3; ctx.strokeRect(170, 130, 684, 380);
  ctx.textAlign = 'center';
  ctx.font = '900 46px system-ui, sans-serif'; ctx.fillStyle = '#ffd83d';
  ctx.fillText('MIDNIGHT DERBY', 512, 205);
  ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('7-a-side soccer under the lights — two 90-second halves', 512, 242);
  ctx.font = '600 16px system-ui, sans-serif'; ctx.fillStyle = '#cfe3ff';
  ctx.fillText('Pass into lanes · through-balls · chip the keeper · press & tackle', 512, 282);
  ctx.fillText('Formations 4-3-3 / 3-5-2 / 5-3-2 · substitutions · Midnight Cup run', 512, 310);
  ctx.font = '900 21px system-ui, sans-serif'; ctx.fillStyle = '#37d67a';
  ctx.fillText('ENTER — Quick Match      C — Midnight Cup', 512, 362);
  ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#9fb8dd';
  ctx.fillText('Move WASD · X pass · C through · hold Space shoot · V chip · B tackle · Shift sprint', 512, 408);
  ctx.fillText('Tab tactics · 1/2/3 formation · T substitute', 512, 434);
}

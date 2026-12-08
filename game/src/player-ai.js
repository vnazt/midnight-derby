// player-ai.js — movement, pressing, tackling, goalkeeper and off-ball runs.
import { PITCH } from './ball-physics.js';
import { anchorFor } from './tactics.js';
import { speedFactor } from './stamina.js';

export const BASE_SPEED = 150;

export function moveToward(p, tx, ty, dt, sprint = false) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) { p.vx = 0; p.vy = 0; return 0; }
  const speed = BASE_SPEED * speedFactor(p) * (p.speedMul || 1) * (sprint ? 1.45 : 1);
  const step = Math.min(d, speed * dt);
  p.vx = (dx / d) * speed; p.vy = (dy / d) * speed;
  p.x += (dx / d) * step; p.y += (dy / d) * step;
  p.fx = dx / d; p.fy = dy / d;
  p.runPhase += dt * (sprint ? 13 : 9);
  return sprint ? 2 : 1;
}

export function anchorPoint(player, ball) {
  const a = anchorFor(player.formation, player.index, player.teamDir);
  // The whole shape shifts toward the ball: attacking teams push up, defending teams drop.
  const shift = ((ball.x - PITCH.x) / PITCH.w - 0.5) * 0.16 * player.teamDir;
  const fx = Math.max(0.02, Math.min(0.98, a.x + shift));
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + a.y * PITCH.h };
}

export function goalkeeperMove(gk, ball, dt) {
  const gx = gk.teamDir > 0 ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
  const gy = Math.max(PITCH.y + 176, Math.min(PITCH.y + 268, ball.y));
  return moveToward(gk, gx, gy, dt, false);
}

// Pressing: the closest defender hunts the ball, the second covers the lane.
export function pressTarget(defender, ball, rank) {
  if (rank === 0) return { x: ball.x, y: ball.y, sprint: true };
  const gx = defender.teamDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  return { x: ball.x + (gx - ball.x) * 0.22, y: ball.y, sprint: false };
}

// Tackle timing: wins the ball inside the window, fouls (free kick) if mistimed from behind.
export function attemptTackle(defender, ballOwner, ball) {
  const d = Math.hypot(defender.x - ball.x, defender.y - ball.y);
  if (d > 26) return 'miss';
  const fromBehind = (ballOwner.fx * (defender.x - ballOwner.x) + ballOwner.fy * (defender.y - ballOwner.y)) < -6;
  if (fromBehind && Math.random() < 0.35) return 'foul';
  return 'won';
}

export function nearestPlayer(players, ball) {
  let best = null, bd = 1e9;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// passing.js — passing lanes, through-balls and shooting (power meter + chip).
import { kickBall } from './ball-physics.js';

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

// Score a passing lane: open space ahead of the receiver beats a marked one.
export function laneScore(from, to, opponents) {
  let nearest = 999;
  for (const o of opponents) nearest = Math.min(nearest, dist(to, o));
  const openness = Math.min(1, nearest / 120);
  const forward = Math.max(0, (to.x - from.x) * from.teamDir) / 300;
  return openness * 0.7 + Math.min(0.3, forward);
}

export function bestPassTarget(passer, teammates, opponents, through = false) {
  let best = null, bestScore = -1;
  for (const t of teammates) {
    if (t === passer || t.role === 'GK') continue;
    let s = laneScore(passer, t, opponents);
    if (through) s += Math.max(0, (t.x - passer.x) * passer.teamDir) / 200; // through-ball favours runners ahead
    s -= dist(passer, t) / 900;
    if (s > bestScore) { bestScore = s; best = t; }
  }
  return best;
}

export function executePass(ball, passer, target, through = false) {
  const lead = through ? 46 : 10; // through-ball is played into space ahead of the runner
  const tx = target.x + target.teamDir * lead;
  const ty = target.y + (target.vy || 0) * 0.25;
  const d = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = Math.min(560, 200 + d * 1.5);
  kickBall(ball, ((tx - ball.x) / d) * speed, ((ty - ball.y) / d) * speed, 0);
  ball.lastTouch = passer.team;
  ball.intended = target;
  return { target, speed };
}

// Shot: power 0..1 from the meter; chip lifts the ball over the keeper.
export function executeShot(ball, shooter, goalX, goalY, power, chip, spreadMul = 1) {
  const aimY = goalY + (Math.random() - 0.5) * (chip ? 30 : 70) * (0.4 + power) * spreadMul;
  const dx = goalX - ball.x, dy = aimY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = chip ? 330 : 380 + power * 480;
  kickBall(ball, (dx / d) * speed, (dy / d) * speed, chip ? 1 : power * 0.25);
  ball.lastTouch = shooter.team;
  ball.intended = null;
  return { power, chip, speed };
}

export function passLanePoints(passer, teammates, opponents) {
  // For the on-screen lane indicator: lines to the two best options.
  const ranked = teammates
    .filter((t) => t !== passer && t.role !== 'GK')
    .map((t) => ({ t, s: laneScore(passer, t, opponents) }))
    .sort((a, b) => b.s - a.s);
  return ranked.slice(0, 2).map((r) => ({ x: r.t.x, y: r.t.y, score: r.s }));
}

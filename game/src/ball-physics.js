// ball-physics.js — ball position, velocity, grass friction, spin and goal/net detection.
export const PITCH = { x: 62, y: 96, w: 900, h: 444 };
export const GOAL = { depth: 16, top: PITCH.y + 172, bottom: PITCH.y + 272 };

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2,
    vx: 0, vy: 0, spin: 0, owner: null, lastTouch: null,
    airborne: 0, // chip height 0..1 (visual lift + shadow offset)
  };
}

export function kickBall(ball, vx, vy, chip = 0) {
  ball.vx = vx; ball.vy = vy; ball.owner = null;
  ball.airborne = chip;
}

export function stepBall(ball, dt) {
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.fx * 12; ball.y = o.y + o.fy * 12;
    ball.vx = o.vx; ball.vy = o.vy;
    ball.spin += dt * 6;
    return null;
  }
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  const friction = Math.pow(0.35, dt); // grass slows the ball
  ball.vx *= friction; ball.vy *= friction;
  ball.spin += (Math.abs(ball.vx) + Math.abs(ball.vy)) * dt * 0.04;
  if (ball.airborne > 0) ball.airborne = Math.max(0, ball.airborne - dt * 0.8);

  const inGoalMouth = ball.y > GOAL.top && ball.y < GOAL.bottom;
  if (ball.x < PITCH.x - 4 && inGoalMouth) return 'goal-left';
  if (ball.x > PITCH.x + PITCH.w + 4 && inGoalMouth) return 'goal-right';
  if (ball.y < PITCH.y - 6 || ball.y > PITCH.y + PITCH.h + 6) return 'throw-in';
  if (ball.x < PITCH.x - 6 || ball.x > PITCH.x + PITCH.w + 6) return 'behind-goal';
  return null;
}

export function resetBallToCentre(ball) {
  ball.x = PITCH.x + PITCH.w / 2; ball.y = PITCH.y + PITCH.h / 2;
  ball.vx = 0; ball.vy = 0; ball.owner = null; ball.airborne = 0;
}

// match-clock.js — two 90-second halves mapped to a 0–90 minute broadcast clock.
export const HALF_SECONDS = 90;

export function createClock() {
  return { half: 1, t: 0, running: false, finished: false };
}

export function tickClock(clock, dt) {
  if (!clock.running || clock.finished) return null;
  clock.t += dt;
  if (clock.t >= HALF_SECONDS) {
    if (clock.half === 1) {
      clock.half = 2; clock.t = 0;
      return 'half-time';
    }
    clock.finished = true; clock.running = false;
    return 'full-time';
  }
  return null;
}

export function clockLabel(clock) {
  const base = clock.half === 1 ? 0 : 45;
  const minute = base + Math.floor((clock.t / HALF_SECONDS) * 45);
  const second = Math.floor(((clock.t / HALF_SECONDS) * 45 % 1) * 60);
  return `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
}

export function halfLabel(clock) {
  if (clock.finished) return 'FULL-TIME';
  return clock.half === 1 ? '1st HALF' : '2nd HALF';
}

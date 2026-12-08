// stamina.js — per-player stamina: sprinting and pressing drain it, rest restores a little.
export function drainStamina(player, dt, effort) {
  // effort 0 = standing, 1 = jogging, 2 = sprinting/pressing
  const rate = effort >= 2 ? 5.2 : effort >= 1 ? 1.25 : -0.7;
  player.stamina = Math.max(0, Math.min(100, player.stamina - rate * dt));
}

export function speedFactor(player) {
  // Tired legs are slower legs: 100 stamina = full pace, 0 = 62% pace.
  return 0.62 + 0.38 * (player.stamina / 100);
}

export function teamStamina(players) {
  if (!players.length) return 100;
  return Math.round(players.reduce((s, p) => s + p.stamina, 0) / players.length);
}

export function mostTired(players) {
  return players.reduce((a, p) => (p.stamina < a.stamina ? p : a), players[0]);
}

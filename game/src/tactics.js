// tactics.js — 7-a-side formations and bench management (substitutions).
// Anchors are fractions of the pitch for a team attacking left→right; mirrored for right→left.
export const FORMATIONS = {
  '4-3-3': [
    { role: 'GK', x: 0.04, y: 0.50 },
    { role: 'DF', x: 0.20, y: 0.24 }, { role: 'DF', x: 0.20, y: 0.76 },
    { role: 'MF', x: 0.44, y: 0.34 }, { role: 'MF', x: 0.44, y: 0.66 },
    { role: 'FW', x: 0.68, y: 0.30 }, { role: 'FW', x: 0.68, y: 0.70 },
  ],
  '3-5-2': [
    { role: 'GK', x: 0.04, y: 0.50 },
    { role: 'DF', x: 0.18, y: 0.50 },
    { role: 'MF', x: 0.40, y: 0.16 }, { role: 'MF', x: 0.40, y: 0.50 }, { role: 'MF', x: 0.40, y: 0.84 },
    { role: 'FW', x: 0.70, y: 0.36 }, { role: 'FW', x: 0.70, y: 0.64 },
  ],
  '5-3-2': [
    { role: 'GK', x: 0.04, y: 0.50 },
    { role: 'DF', x: 0.16, y: 0.14 }, { role: 'DF', x: 0.16, y: 0.50 }, { role: 'DF', x: 0.16, y: 0.86 },
    { role: 'MF', x: 0.42, y: 0.30 }, { role: 'MF', x: 0.42, y: 0.70 },
    { role: 'FW', x: 0.66, y: 0.50 },
  ],
};

export function anchorFor(formationName, index, attackDir) {
  const a = FORMATIONS[formationName][index];
  return attackDir > 0 ? { x: a.x, y: a.y, role: a.role } : { x: 1 - a.x, y: a.y, role: a.role };
}

export function makeBench(teamName) {
  return [
    { name: `${teamName} Sub A`, role: 'MF', stamina: 100, used: false },
    { name: `${teamName} Sub B`, role: 'FW', stamina: 100, used: false },
    { name: `${teamName} Sub C`, role: 'DF', stamina: 100, used: false },
  ];
}

export function substitute(player, bench) {
  const sub = bench.find((b) => !b.used);
  if (!sub) return null;
  sub.used = true;
  const off = player.name;
  player.name = sub.name; player.stamina = 100; player.subbedOn = true;
  return { off, on: sub.name };
}

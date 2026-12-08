// cup-mode.js — Midnight Cup: a 3-match knockout run (Quarter-final → Semi-final → Final).
export const CUP_ROUNDS = [
  { name: 'Quarter-final', opponent: 'Harbour Athletic', aiLevel: 0.82 },
  { name: 'Semi-final', opponent: 'Northgate Rovers', aiLevel: 0.95 },
  { name: 'Final', opponent: 'Real Midnight', aiLevel: 1.08 },
];

export function createCup() {
  return { round: 0, results: [], champion: false, eliminated: false };
}

export function currentOpponent(cup) {
  return CUP_ROUNDS[Math.min(cup.round, CUP_ROUNDS.length - 1)];
}

export function recordCupResult(cup, playerGoals, oppGoals) {
  const opp = currentOpponent(cup);
  const won = playerGoals > oppGoals;
  cup.results.push({ round: opp.name, opponent: opp.opponent, playerGoals, oppGoals, won });
  if (!won) { cup.eliminated = true; return 'eliminated'; }
  cup.round += 1;
  if (cup.round >= CUP_ROUNDS.length) { cup.champion = true; return 'champion'; }
  return 'advanced';
}

export function bracketLines(cup) {
  return CUP_ROUNDS.map((r, i) => {
    const res = cup.results[i];
    if (res) return `${r.name}: YOU ${res.playerGoals}–${res.oppGoals} ${r.opponent} ${res.won ? '✓' : '✗'}`;
    if (i === cup.round && !cup.eliminated) return `${r.name}: YOU vs ${r.opponent} — NEXT`;
    return `${r.name}: vs ${r.opponent}`;
  });
}

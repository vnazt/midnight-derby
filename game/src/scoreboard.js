// scoreboard.js — broadcast scoreboard: score, clock, half, team stamina, shot power meter.
import { clockLabel, halfLabel } from './match-clock.js';
import { teamStamina } from './stamina.js';

export function drawScoreboard(ctx, state) {
  const { score, clock, red, blue, power, charging, modeLabel } = state;
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,22,0.88)';
  ctx.fillRect(252, 56, 520, 34);
  ctx.strokeStyle = '#ffd83d'; ctx.lineWidth = 2; ctx.strokeRect(252, 56, 520, 34);
  ctx.textAlign = 'center';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillStyle = '#ff5a4e'; ctx.fillText('RED', 310, 80);
  ctx.fillStyle = '#ffffff'; ctx.fillText(`${score.red} – ${score.blue}`, 512, 80);
  ctx.fillStyle = '#4ea3ff'; ctx.fillText('BLUE', 716, 80);
  ctx.font = '700 15px system-ui, sans-serif'; ctx.fillStyle = '#ffd83d';
  ctx.fillText(clockLabel(clock), 512, 108);
  ctx.fillStyle = '#cfe3ff'; ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(`${halfLabel(clock)} · ${modeLabel}`, 512, 124);

  // Team stamina bars (always visible under the scoreboard)
  drawStaminaBar(ctx, 252, 94, 120, teamStamina(red), '#ff5a4e');
  drawStaminaBar(ctx, 652, 94, 120, teamStamina(blue), '#4ea3ff');
  ctx.fillStyle = '#9fb8dd'; ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('STAMINA', 252, 92); ctx.fillText('STAMINA', 652, 92);

  if (charging) {
    ctx.fillStyle = 'rgba(6,10,22,0.85)'; ctx.fillRect(412, 552, 200, 18);
    const grad = ctx.createLinearGradient(412, 0, 612, 0);
    grad.addColorStop(0, '#37d67a'); grad.addColorStop(0.7, '#ffd83d'); grad.addColorStop(1, '#ff5a4e');
    ctx.fillStyle = grad; ctx.fillRect(414, 554, 196 * power, 14);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER', 512, 565);
  }
  ctx.restore();
}

function drawStaminaBar(ctx, x, y, w, pct, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, w, 7);
  ctx.fillStyle = colour; ctx.fillRect(x, y, (w * pct) / 100, 7);
}

// crowd.js — crowd strip, goal banner, confetti and the one-line commentary ticker.
export function createCrowd() {
  const fans = [];
  for (let i = 0; i < 160; i++) {
    fans.push({ x: 20 + Math.random() * 984, y: 8 + Math.random() * 34, hue: Math.random() * 360, bounce: Math.random() * 6.28 });
  }
  return { fans, excitement: 0.25, confetti: [], banner: null, commentary: 'Welcome to the Midnight Derby!' };
}

export function crowdReact(crowd, event) {
  if (event === 'goal') {
    crowd.excitement = 1;
    crowd.banner = { text: 'GOAL!', until: 2.2 };
    for (let i = 0; i < 90; i++) {
      crowd.confetti.push({
        x: 120 + Math.random() * 784, y: 60 + Math.random() * 40,
        vx: (Math.random() - 0.5) * 60, vy: 40 + Math.random() * 90,
        hue: Math.random() * 360, life: 2.4,
      });
    }
  } else if (event === 'chance') crowd.excitement = Math.min(1, crowd.excitement + 0.35);
  else if (event === 'full-time') crowd.excitement = 0.9;
}

export function setCommentary(crowd, text) { crowd.commentary = text; }

export function stepCrowd(crowd, dt) {
  crowd.excitement = Math.max(0.2, crowd.excitement - dt * 0.12);
  if (crowd.banner) { crowd.banner.until -= dt; if (crowd.banner.until <= 0) crowd.banner = null; }
  crowd.confetti = crowd.confetti.filter((c) => (c.life -= dt) > 0);
  for (const c of crowd.confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 60 * dt; }
}

export function drawCrowd(ctx, crowd, time) {
  ctx.fillStyle = '#101c33'; ctx.fillRect(0, 0, 1024, 52);
  for (const f of crowd.fans) {
    const bounce = Math.sin(time * (2 + crowd.excitement * 7) + f.bounce) * (1 + crowd.excitement * 3);
    ctx.fillStyle = `hsl(${f.hue} 65% 58%)`;
    ctx.fillRect(f.x, f.y + bounce, 5, 7);
  }
  for (const c of crowd.confetti) {
    ctx.fillStyle = `hsl(${c.hue} 85% 62%)`;
    ctx.fillRect(c.x, c.y, 5, 3);
  }
  if (crowd.banner) {
    ctx.save();
    ctx.font = '900 64px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,12,24,0.55)'; ctx.fillRect(212, 252, 600, 104);
    ctx.fillStyle = '#ffd83d'; ctx.fillText(crowd.banner.text, 512, 322);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(8,12,24,0.85)'; ctx.fillRect(0, 606, 1024, 34);
  ctx.fillStyle = '#e8f2ff'; ctx.font = '600 16px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('🎙 ' + crowd.commentary, 14, 628);
}

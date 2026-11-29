// Gravity Forge renderer: draws the world on a 2D canvas with material colours,
// soft shadows, motion streaks on fast parts, ropes, springs, fans, wells, bombs
// and explosion particles. No images, no fonts from the network: everything is
// canvas shapes and system fonts, so the game loads nothing.

export function drawBackground(ctx, width, height, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#1b2a4a');
  sky.addColorStop(0.55, '#2c4a6b');
  sky.addColorStop(1, '#3a5f4d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Distant hills and a low sun.
  ctx.fillStyle = '#22385a';
  ctx.beginPath();
  ctx.moveTo(0, height - 120);
  for (let x = 0; x <= width; x += 80) {
    ctx.lineTo(x, height - 120 - Math.sin(x * 0.008 + 1.7) * 46);
  }
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();
  const sunX = width - 180;
  const sunY = 110;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 120);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.9)');
  glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  ctx.fillStyle = '#ffd678';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  // Faint build grid.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y <= height; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
  void time;
}

export function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  // Soft shadow under the part.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, body.shape === 'circle' ? body.r * 0.9 : body.h / 2 + 4, body.shape === 'circle' ? body.r * 0.8 : body.w * 0.4, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion streak for fast parts.
  const speed = Math.hypot(body.vx, body.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-body.vx * 0.05, -body.vy * 0.05);
    ctx.lineTo(0, 0);
    ctx.stroke();
  }
  ctx.rotate(body.angle);
  if (body.shape === 'circle') {
    ctx.fillStyle = body.color;
    ctx.strokeStyle = body.edge || '#00000055';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spokes so rolling reads clearly.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(body.r * 0.8, 0);
    ctx.moveTo(0, 0);
    ctx.lineTo(-body.r * 0.5, body.r * 0.65);
    ctx.moveTo(0, 0);
    ctx.lineTo(-body.r * 0.5, -body.r * 0.65);
    ctx.stroke();
    if (body.hub) {
      ctx.fillStyle = body.hub;
      ctx.beginPath();
      ctx.arc(0, 0, body.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.kind === 'bomb') {
      ctx.fillStyle = '#ff4757';
      ctx.beginPath();
      ctx.arc(0, -body.r - 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -body.r - 4);
      ctx.quadraticCurveTo(6, -body.r - 14, 2, -body.r - 18);
      ctx.stroke();
    }
  } else {
    const hw = body.w / 2;
    const hh = body.h / 2;
    ctx.fillStyle = body.color;
    ctx.strokeStyle = body.edge || '#00000055';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, body.w, body.h, 5);
    ctx.fill();
    ctx.stroke();
    // Wood grain / steel rivets.
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-hw + 8, 0);
    ctx.lineTo(hw - 8, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    for (const [rx, ry] of [[-hw + 10, -hh + 10], [hw - 10, -hh + 10], [-hw + 10, hh - 10], [hw - 10, hh - 10]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.kind === 'ground') {
      ctx.fillStyle = '#55704e';
      ctx.fillRect(-hw, -hh, body.w, 8);
    }
  }
  ctx.restore();
  if (body.label) {
    ctx.fillStyle = '#ffffffcc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(body.label, body.x, body.y - (body.shape === 'circle' ? body.r : body.h / 2) - 6);
  }
}

export function drawLink(ctx, link) {
  if (link.broken) return;
  const a = link.a ? { x: link.a.x, y: link.a.y } : { x: link.px, y: link.py };
  // Anchor offsets are small; use body centres for the visual line.
  const b = { x: link.b.x, y: link.b.y };
  if (link.type === 'rope') {
    ctx.strokeStyle = '#d8c08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const sag = 10;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + sag;
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
  } else if (link.type === 'spring') {
    ctx.strokeStyle = '#7fd4e6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const segs = 8;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const px = a.x + (b.x - a.x) * t;
      const py = a.y + (b.y - a.y) * t + (i % 2 ? 8 : -8) * (i > 0 && i < segs ? 1 : 0);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (link.type === 'rod') {
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (link.type === 'pin') {
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#8a5a28';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8a5a28';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawFan(ctx, fan, time) {
  ctx.save();
  ctx.translate(fan.x + fan.w / 2, fan.y + fan.h / 2);
  ctx.fillStyle = '#2f3542';
  ctx.strokeStyle = '#57606f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#7fd4e6';
  ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    const ang = time * 9 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * 26, Math.sin(ang) * 26);
    ctx.stroke();
  }
  // Wind streaks.
  ctx.strokeStyle = 'rgba(127,212,230,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const off = ((time * 160 + i * 40) % 120) - 20;
    const yy = -24 + i * 24;
    ctx.beginPath();
    ctx.moveTo(fan.dirX * off, yy);
    ctx.lineTo(fan.dirX * (off + 26), yy);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWell(ctx, well, time) {
  ctx.save();
  ctx.translate(well.x, well.y);
  ctx.strokeStyle = 'rgba(167,139,250,0.7)';
  for (let ring = 1; ring <= 3; ring++) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    const r = 18 + ring * 16 + Math.sin(time * 2 + ring) * 3;
    ctx.arc(0, 0, r, time + ring, time + ring + Math.PI * 1.4);
    ctx.stroke();
  }
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
  core.addColorStop(0, '#c4b5fd');
  core.addColorStop(1, 'rgba(124,58,237,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = 1 - p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, world, time) {
  drawBackground(ctx, world.width, world.height, time);
  for (const well of world.wells) drawWell(ctx, well, time);
  for (const fan of world.fans) drawFan(ctx, fan, time);
  for (const link of world.links) drawLink(ctx, link);
  for (const body of world.bodies) drawBody(ctx, body);
  drawParticles(ctx, world.particles);
}

export function drawTitle(ctx, width, height, text) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(text, width / 2, 150);
  ctx.shadowBlur = 0;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Build it. Break it. Launch it.', width / 2, 190);
  ctx.restore();
}

// Gravity Forge physics engine: a small rigid-body engine written from scratch.
// Bodies are circles and boxes. Each step applies gravity, wind and wells, integrates
// motion, solves distance constraints (ropes, planks, pins, springs) and resolves
// circle-circle, circle-box and box-box collisions with friction and restitution.
// Joints snap when their strain passes their breaking force, so towers really fall.

let nextBodyId = 1;
let nextLinkId = 1;

export function makeBody(kind, opts) {
  const body = {
    id: nextBodyId++,
    kind, // 'ball' | 'block' | 'plank' | 'wheel'
    shape: opts.shape || 'circle',
    x: opts.x || 0,
    y: opts.y || 0,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    angle: opts.angle || 0,
    angVel: opts.angVel || 0,
    r: opts.r || 20,
    w: opts.w || 40,
    h: opts.h || 40,
    mass: opts.mass || 1,
    restitution: opts.restitution ?? 0.25,
    friction: opts.friction ?? 0.6,
    color: opts.color || '#e8b64c',
    label: opts.label || '',
    fixed: !!opts.fixed,
    asleep: false,
  };
  body.invMass = body.fixed ? 0 : 1 / body.mass;
  // Moment of inertia: disc for circles, rectangle for boxes.
  const inertia = body.shape === 'circle'
    ? 0.5 * body.mass * body.r * body.r
    : (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  body.invInertia = body.fixed ? 0 : 1 / inertia;
  return body;
}

export function makeLink(type, a, b, opts = {}) {
  return {
    id: nextLinkId++,
    type, // 'rope' | 'rod' | 'spring' | 'pin'
    a, // body or null (pin anchors to a world point)
    b,
    ax: opts.ax ?? 0, // local anchor offset on a
    ay: opts.ay ?? 0,
    bx: opts.bx ?? 0,
    by: opts.by ?? 0,
    px: opts.px ?? 0, // world anchor for pins
    py: opts.py ?? 0,
    rest: opts.rest ?? 0,
    stiffness: opts.stiffness ?? 1,
    breakForce: opts.breakForce ?? Infinity,
    broken: false,
  };
}

export function worldPoint(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

export function createWorld(width, height) {
  return {
    width,
    height,
    gravity: 900,
    gravityX: 0,
    bodies: [],
    links: [],
    fans: [], // {x, y, w, h, dirX, dirY, power}
    wells: [], // {x, y, radius, power}
    bombs: [], // live bomb bodies handled as particles below
    particles: [], // {x,y,vx,vy,life,maxLife,color,size}
    time: 0,
    explosions: 0,
  };
}

export function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

export function addLink(world, link) {
  world.links.push(link);
  return link;
}

function applyPointImpulse(body, px, py, ix, iy) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

// ---- collisions -----------------------------------------------------------

function collideCircles(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (dist >= min || dist === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = min - dist;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  const pushA = (overlap * a.invMass) / totalInv;
  const pushB = (overlap * b.invMass) / totalInv;
  a.x -= nx * pushA;
  a.y -= ny * pushA;
  b.x += nx * pushB;
  b.y += ny * pushB;
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return;
  const rest = Math.min(a.restitution, b.restitution);
  const jn = (-(1 + rest) * vn) / totalInv;
  const ix = jn * nx;
  const iy = jn * ny;
  applyPointImpulse(a, a.x + nx * a.r, a.y + ny * a.r, -ix, -iy);
  applyPointImpulse(b, b.x - nx * b.r, b.y - ny * b.r, ix, iy);
  // Tangential friction.
  const tx = -ny;
  const ty = nx;
  const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const jt = Math.max(-jn * mu, Math.min(jn * mu, -vt / totalInv));
  applyPointImpulse(a, a.x, a.y, -jt * tx, -jt * ty);
  applyPointImpulse(b, b.x, b.y, jt * tx, jt * ty);
}

function closestOnBox(box, px, py) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = px - box.x;
  const dy = py - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
  const cy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  return { x: box.x + cx * wc - cy * ws, y: box.y + cx * ws + cy * wc, inside: lx === cx && ly === cy };
}

function collideCircleBox(circle, box) {
  const hit = closestOnBox(box, circle.x, circle.y);
  let dx = circle.x - hit.x;
  let dy = circle.y - hit.y;
  let dist = Math.hypot(dx, dy);
  if (!hit.inside && dist >= circle.r) return;
  let nx;
  let ny;
  let overlap;
  if (hit.inside) {
    // Circle centre is inside the box: push out along the smallest penetration axis.
    const c = Math.cos(-box.angle);
    const s = Math.sin(-box.angle);
    const lx = (circle.x - box.x) * c - (circle.y - box.y) * s;
    const ly = (circle.x - box.x) * s + (circle.y - box.y) * c;
    const px = box.w / 2 - Math.abs(lx);
    const py = box.h / 2 - Math.abs(ly);
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    if (px < py) {
      nx = (lx >= 0 ? wc : -wc);
      ny = (lx >= 0 ? ws : -ws);
      overlap = px + circle.r;
    } else {
      nx = ly >= 0 ? -ws : ws;
      ny = ly >= 0 ? wc : -wc;
      overlap = py + circle.r;
    }
  } else {
    if (dist === 0) return;
    nx = dx / dist;
    ny = dy / dist;
    overlap = circle.r - dist;
  }
  const totalInv = circle.invMass + box.invMass;
  if (totalInv === 0) return;
  circle.x += nx * overlap * (circle.invMass / totalInv);
  circle.y += ny * overlap * (circle.invMass / totalInv);
  box.x -= nx * overlap * (box.invMass / totalInv);
  box.y -= ny * overlap * (box.invMass / totalInv);
  const rvx = circle.vx - box.vx;
  const rvy = circle.vy - box.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return;
  const rest = Math.min(circle.restitution, box.restitution);
  const jn = (-(1 + rest) * vn) / totalInv;
  applyPointImpulse(circle, hit.x, hit.y, jn * nx, jn * ny);
  applyPointImpulse(box, hit.x, hit.y, -jn * nx, -jn * ny);
}

function boxCorners(box) {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const hw = box.w / 2;
  const hh = box.h / 2;
  return [
    { x: box.x - hw * c + hh * s, y: box.y - hw * s - hh * c },
    { x: box.x + hw * c + hh * s, y: box.y + hw * s - hh * c },
    { x: box.x + hw * c - hh * s, y: box.y + hw * s + hh * c },
    { x: box.x - hw * c - hh * s, y: box.y - hw * s + hh * c },
  ];
}

function projectCorners(corners, ax, ay) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of corners) {
    const v = p.x * ax + p.y * ay;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return { lo, hi };
}

function collideBoxes(a, b) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [];
  for (const ang of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push({ x: Math.cos(ang), y: Math.sin(ang) });
  }
  let bestOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectCorners(ca, axis.x, axis.y);
    const pb = projectCorners(cb, axis.x, axis.y);
    const overlap = Math.min(pa.hi, pb.hi) - Math.max(pa.lo, pb.lo);
    if (overlap <= 0) return;
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = axis;
    }
  }
  if (!bestAxis) return;
  // Point the axis from a toward b.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  a.x -= nx * bestOverlap * (a.invMass / totalInv);
  a.y -= ny * bestOverlap * (a.invMass / totalInv);
  b.x += nx * bestOverlap * (b.invMass / totalInv);
  b.y += ny * bestOverlap * (b.invMass / totalInv);
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return;
  const rest = Math.min(a.restitution, b.restitution);
  const jn = (-(1 + rest) * vn) / totalInv;
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  applyPointImpulse(a, cx, cy, -jn * nx, -jn * ny);
  applyPointImpulse(b, cx, cy, jn * nx, jn * ny);
}

function collidePair(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') collideCircles(a, b);
  else if (a.shape === 'circle' && b.shape === 'box') collideCircleBox(a, b);
  else if (a.shape === 'box' && b.shape === 'circle') collideCircleBox(b, a);
  else collideBoxes(a, b);
}

// ---- constraints ----------------------------------------------------------

function solveLink(link) {
  if (link.broken) return 0;
  const pa = link.a ? worldPoint(link.a, link.ax, link.ay) : { x: link.px, y: link.py };
  const pb = worldPoint(link.b, link.bx, link.by);
  let dx = pb.x - pa.x;
  let dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return 0;
  const diff = dist - link.rest;
  const strain = Math.abs(diff) / Math.max(1, link.rest);
  // A rope only pulls, never pushes; rods and pins hold both ways.
  if (link.type === 'rope' && diff <= 0) return 0;
  const nx = dx / dist;
  const ny = dy / dist;
  const invA = link.a ? link.a.invMass : 0;
  const invB = link.b.invMass;
  const totalInv = invA + invB;
  if (totalInv === 0) return 0;
  const force = Math.abs(diff) * link.stiffness;
  if (force > link.breakForce) {
    link.broken = true;
    return force;
  }
  const corr = (diff * link.stiffness) / totalInv;
  if (link.a) {
    link.a.x += nx * corr * invA;
    link.a.y += ny * corr * invA;
  }
  link.b.x -= nx * corr * invB;
  link.b.y -= ny * corr * invB;
  return force;
}

// ---- explosions, wind, wells ----------------------------------------------

export function explode(world, x, y, radius, power) {
  world.explosions++;
  for (const body of world.bodies) {
    if (body.fixed) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius + Math.max(body.r, body.w / 2)) continue;
    const fall = 1 - Math.min(1, dist / radius);
    const nx = dist === 0 ? 0 : dx / dist;
    const ny = dist === 0 ? -1 : dy / dist;
    const impulse = power * fall;
    body.vx += nx * impulse;
    body.vy += ny * impulse - impulse * 0.35;
    body.angVel += (Math.random() - 0.5) * 6 * fall;
  }
  for (let i = 0; i < 42; i++) {
    const ang = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 420;
    world.particles.push({
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed - 120,
      life: 0,
      maxLife: 0.5 + Math.random() * 0.7,
      color: ['#ffd23f', '#ff7b2f', '#ff4757', '#ffeaa7'][i % 4],
      size: 2 + Math.random() * 5,
    });
  }
  for (let i = 0; i < 14; i++) {
    world.particles.push({
      x: x + (Math.random() - 0.5) * 40,
      y: y + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 60,
      vy: -40 - Math.random() * 80,
      life: 0,
      maxLife: 1 + Math.random(),
      color: '#8a8f98',
      size: 6 + Math.random() * 10,
    });
  }
}

// ---- main step ------------------------------------------------------------

export function stepWorld(world, dt) {
  world.time += dt;
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const body of world.bodies) {
      if (body.fixed) continue;
      body.vy += world.gravity * h;
      body.vx += world.gravityX * h;
      for (const fan of world.fans) {
        if (body.x > fan.x && body.x < fan.x + fan.w && body.y > fan.y && body.y < fan.y + fan.h) {
          body.vx += fan.dirX * fan.power * h;
          body.vy += fan.dirY * fan.power * h;
        }
      }
      for (const well of world.wells) {
        const dx = well.x - body.x;
        const dy = well.y - body.y;
        const dist = Math.hypot(dx, dy);
        if (dist < well.radius && dist > 8) {
          const pull = well.power * (1 - dist / well.radius);
          body.vx += (dx / dist) * pull * h;
          body.vy += (dy / dist) * pull * h;
        }
      }
      body.vx *= 0.999;
      body.vy *= 0.999;
      body.angVel *= 0.995;
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.angVel * h;
      // Walls and floor.
      const r = body.shape === 'circle' ? body.r : Math.max(body.w, body.h) / 2;
      if (body.x < r) {
        body.x = r;
        if (body.vx < 0) body.vx = -body.vx * body.restitution;
      }
      if (body.x > world.width - r) {
        body.x = world.width - r;
        if (body.vx > 0) body.vx = -body.vx * body.restitution;
      }
      if (body.y > world.height - r) {
        body.y = world.height - r;
        if (body.vy > 0) body.vy = -body.vy * body.restitution;
        body.angVel *= 0.8;
      }
      if (body.y < r) {
        body.y = r;
        if (body.vy < 0) body.vy = -body.vy * body.restitution;
      }
    }
    // Constraints: a few relaxation passes so towers hold together.
    for (let iter = 0; iter < 4; iter++) {
      for (const link of world.links) solveLink(link);
    }
    // Collisions.
    const list = world.bodies;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        collidePair(list[i], list[j]);
      }
    }
  }
  // Particles drift and fade.
  for (const p of world.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
    p.vx *= 0.99;
  }
  world.particles = world.particles.filter((p) => p.life < p.maxLife);
  world.links = world.links.filter((l) => !l.broken || l.type === 'pin');
}

export function countParts(world) {
  return world.bodies.length + world.links.length;
}

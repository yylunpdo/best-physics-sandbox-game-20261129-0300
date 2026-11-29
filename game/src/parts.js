// Gravity Forge part factory: every spawnable part, its physics body and its look.
// Materials have weight: steel is heavy and bouncy-low, wood is light, rubber balls
// bounce high, wheels roll. Colours are per material so a build reads at a glance.

import { makeBody, makeLink, addBody, addLink } from './physics.js';

export const MATERIALS = {
  wood: { color: '#c98f4e', edge: '#8a5a28', restitution: 0.15, friction: 0.7 },
  steel: { color: '#9aa7b8', edge: '#5d6b7d', restitution: 0.1, friction: 0.45 },
  rubber: { color: '#e74c3c', edge: '#8e2318', restitution: 0.82, friction: 0.9 },
  stone: { color: '#7d8590', edge: '#4c525c', restitution: 0.05, friction: 0.8 },
  glass: { color: '#7fd4e6', edge: '#3d8fa3', restitution: 0.35, friction: 0.3 },
};

export function spawnBlock(world, x, y, material = 'wood') {
  const m = MATERIALS[material];
  const body = makeBody('block', {
    shape: 'box', x, y, w: 64, h: 64, mass: 3,
    restitution: m.restitution, friction: m.friction, color: m.color,
  });
  body.edge = m.edge;
  return addBody(world, body);
}

export function spawnBall(world, x, y, material = 'rubber') {
  const m = MATERIALS[material];
  const body = makeBody('ball', {
    shape: 'circle', x, y, r: 22, mass: 1.6,
    restitution: m.restitution, friction: m.friction, color: m.color,
  });
  body.edge = m.edge;
  return addBody(world, body);
}

export function spawnPlank(world, x, y, angle = 0) {
  const body = makeBody('plank', {
    shape: 'box', x, y, w: 130, h: 16, angle, mass: 2,
    restitution: 0.2, friction: 0.65, color: MATERIALS.wood.color,
  });
  body.edge = MATERIALS.wood.edge;
  return addBody(world, body);
}

export function spawnWheel(world, x, y) {
  const body = makeBody('wheel', {
    shape: 'circle', x, y, r: 26, mass: 2.2,
    restitution: 0.3, friction: 1.0, color: '#2f3542',
  });
  body.edge = '#57606f';
  body.hub = '#f1c40f';
  return addBody(world, body);
}

export function spawnRope(world, a, b) {
  // A rope is a chain of small links between two bodies (or a body and the sky).
  const from = a ? { x: a.x, y: a.y } : { x: b.x, y: b.y - 120 };
  const to = { x: b.x, y: b.y };
  const segs = 5;
  let prev = a;
  let prevPoint = from;
  const links = [];
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const px = from.x + (to.x - from.x) * t;
    const py = from.y + (to.y - from.y) * t;
    if (i === segs) {
      links.push(addLink(world, makeLink('rope', prev, b, {
        ax: prev === a ? 0 : 0, ay: 0, bx: 0, by: 0,
        rest: Math.hypot(to.x - prevPoint.x, to.y - prevPoint.y),
        stiffness: 0.9, breakForce: 900,
      })));
    } else {
      const bead = addBody(world, makeBody('bead', {
        shape: 'circle', x: px, y: py, r: 4, mass: 0.2,
        restitution: 0, friction: 0.2, color: '#d8c08a',
      }));
      links.push(addLink(world, makeLink('rope', prev, bead, {
        rest: Math.hypot(px - prevPoint.x, py - prevPoint.y),
        stiffness: 0.9, breakForce: 900,
      })));
      prev = bead;
      prevPoint = { x: px, y: py };
    }
  }
  return links;
}

export function spawnPin(world, body, x, y) {
  // A pin nails one point of a body to a fixed world point; the joint snaps under
  // heavy strain. The anchor is stored in the body's local frame, so two pins on
  // one plank hold its angle instead of fighting over its centre.
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = x - body.x;
  const dy = y - body.y;
  return addLink(world, makeLink('pin', null, body, {
    px: x, py: y, bx: dx * c - dy * s, by: dx * s + dy * c,
    rest: 0, stiffness: 1, breakForce: 1400,
  }));
}

export function spawnSpring(world, a, b) {
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  return addLink(world, makeLink('spring', a, b, {
    rest, stiffness: 0.35, breakForce: 1100,
  }));
}

export function spawnFan(world, x, y, dirX = 1, dirY = 0) {
  const fan = { x, y, w: 90, h: 90, dirX, dirY, power: 900 };
  world.fans.push(fan);
  return fan;
}

export function spawnWell(world, x, y) {
  const well = { x, y, radius: 190, power: 1400 };
  world.wells.push(well);
  return well;
}

export function spawnBomb(world, x, y) {
  const body = makeBody('bomb', {
    shape: 'circle', x, y, r: 18, mass: 1,
    restitution: 0.4, friction: 0.5, color: '#22242a',
  });
  body.edge = '#ff4757';
  body.fuse = 1.6; // seconds until it blows on its own
  return addBody(world, body);
}

// A ready-made vehicle: a steel chassis on two wheels, held by rod joints.
// It survives jumps and rolls, and it is the "result of the player's construction".
export function buildCart(world, x, y) {
  const chassis = makeBody('cart', {
    shape: 'box', x, y, w: 150, h: 34, mass: 4,
    restitution: 0.15, friction: 0.5, color: MATERIALS.steel.color,
  });
  chassis.edge = MATERIALS.steel.edge;
  addBody(world, chassis);
  const wheelL = spawnWheel(world, x - 52, y + 34);
  const wheelR = spawnWheel(world, x + 52, y + 34);
  addLink(world, makeLink('rod', chassis, wheelL, {
    ax: -52, ay: 14, bx: 0, by: 0, rest: 12, stiffness: 1, breakForce: 2600,
  }));
  addLink(world, makeLink('rod', chassis, wheelR, {
    ax: 52, ay: 14, bx: 0, by: 0, rest: 12, stiffness: 1, breakForce: 2600,
  }));
  // A little mast with a flag ball so the cart reads as a finished build.
  const mast = makeBody('mast', {
    shape: 'box', x: x + 40, y: y - 34, w: 10, h: 56, mass: 0.8,
    restitution: 0.2, friction: 0.5, color: MATERIALS.wood.color,
  });
  mast.edge = MATERIALS.wood.edge;
  addBody(world, mast);
  addLink(world, makeLink('rod', chassis, mast, {
    ax: 40, ay: -14, bx: 0, by: 26, rest: 4, stiffness: 1, breakForce: 1200,
  }));
  const flag = spawnBall(world, x + 40, y - 72, 'rubber');
  flag.r = 12;
  flag.mass = 0.4;
  flag.invMass = 1 / 0.4;
  addLink(world, makeLink('rope', mast, flag, {
    ax: 0, ay: -28, bx: 0, by: 0, rest: 16, stiffness: 0.9, breakForce: 600,
  }));
  return { chassis, wheelL, wheelR, mast, flag };
}

// A tower of blocks with a plank bridge on top: the classic "will it stand?" build.
export function buildTower(world, x, baseY, floors, rng) {
  const tops = [];
  for (let f = 0; f < floors; f++) {
    const y = baseY - 32 - f * 64;
    const jitter = rng ? (rng() - 0.5) * 6 : 0;
    const left = spawnBlock(world, x - 33 + jitter, y, f % 2 ? 'stone' : 'wood');
    const right = spawnBlock(world, x + 33 + jitter, y, f % 2 ? 'wood' : 'stone');
    tops.push(left, right);
    if (f % 2 === 0) {
      const cap = spawnPlank(world, x + jitter, y - 40, 0);
      cap.w = 150;
      tops.push(cap);
    }
  }
  return tops;
}

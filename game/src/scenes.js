// Gravity Forge scenes: the free-play sandbox and the three deterministic ?shot=
// captures. Each shot builds a scene, then the game pre-steps the physics so the
// screenshot catches the action mid-flight instead of at rest.

import { makeRng } from './rng.js';
import {
  spawnBall, spawnBlock, spawnPlank, spawnWheel, spawnFan, spawnWell,
  spawnBomb, spawnPin, spawnSpring, buildCart, buildTower,
} from './parts.js';
import { makeBody, addBody, makeLink, addLink, explode, stepWorld } from './physics.js';

function groundSlab(world) {
  const slab = makeBody('ground', {
    shape: 'box', x: world.width / 2, y: world.height - 12, w: world.width, h: 24,
    mass: 1, color: '#3d4a3a',
  });
  slab.fixed = true;
  slab.invMass = 0;
  slab.invInertia = 0;
  addBody(world, slab);
  return slab;
}

function scatterBalls(world, rng, n, x0, x1, y) {
  const mats = ['rubber', 'rubber', 'glass', 'rubber'];
  for (let i = 0; i < n; i++) {
    spawnBall(world, x0 + rng() * (x1 - x0), y - rng() * 120, mats[i % mats.length]);
  }
}

// The default sandbox: a starter tower, a cart, a fan and a well, ready to play with.
export function buildSandbox(world, rng) {
  groundSlab(world);
  buildTower(world, 300, world.height - 24, 4, rng);
  buildCart(world, 620, world.height - 90);
  spawnFan(world, 900, world.height - 130, -1, -0.35);
  spawnWell(world, 1080, 260);
  scatterBalls(world, rng, 5, 850, 1150, world.height - 200);
  spawnPlank(world, 480, world.height - 200, 0.12);
  spawnBlock(world, 480, world.height - 260, 'glass');
  return { events: [] };
}

// ?shot=start — the title scene: a tidy build, toolbar on screen, cart parked,
// tower standing, balls waiting. Nothing has fallen yet.
export function buildStartShot(world, rng) {
  groundSlab(world);
  buildTower(world, 330, world.height - 24, 5, rng);
  const cart = buildCart(world, 700, world.height - 90);
  cart.chassis.vx = 0;
  spawnPlank(world, 560, world.height - 240, -0.1);
  spawnBlock(world, 560, world.height - 300, 'glass');
  scatterBalls(world, rng, 6, 950, 1200, world.height - 160);
  spawnFan(world, 1120, world.height - 130, -1, -0.3);
  spawnWell(world, 150, 220);
  // A plank bridge pinned between two posts, holding two balls.
  const postL = spawnBlock(world, 880, world.height - 90, 'stone');
  const postR = spawnBlock(world, 1060, world.height - 90, 'stone');
  const bridge = spawnPlank(world, 970, world.height - 190, 0);
  bridge.w = 210;
  spawnPin(world, bridge, 890, world.height - 190);
  spawnPin(world, bridge, 1050, world.height - 190);
  spawnBall(world, 930, world.height - 230, 'rubber');
  spawnBall(world, 1010, world.height - 230, 'glass');
  void postL;
  void postR;
  return { events: [], preSteps: 25, title: 'GRAVITY FORGE' };
}

// ?shot=play — a tower mid-collapse: the bomb goes off inside the tower and the
// bridge snaps, parts flying in every direction.
export function buildPlayShot(world, rng) {
  groundSlab(world);
  buildTower(world, 420, world.height - 24, 6, rng);
  buildTower(world, 760, world.height - 24, 4, rng);
  const bridge = spawnPlank(world, 590, world.height - 330, 0);
  bridge.w = 260;
  spawnPin(world, bridge, 480, world.height - 330);
  spawnPin(world, bridge, 700, world.height - 330);
  spawnBall(world, 540, world.height - 370, 'rubber');
  spawnBall(world, 640, world.height - 370, 'glass');
  const cart = buildCart(world, 1020, world.height - 90);
  cart.wheelL.vx = 260;
  cart.wheelR.vx = 260;
  cart.chassis.vx = 260;
  spawnFan(world, 150, world.height - 140, 1, -0.4);
  scatterBalls(world, rng, 6, 850, 1200, world.height - 260);
  const bomb = spawnBomb(world, 420, world.height - 200);
  void bomb;
  return {
    title: '',
    preSteps: 150,
    events: [
      // Blow the bomb 20 steps in, then let the rubble fly for the rest.
      { step: 20, run: () => explode(world, 420, world.height - 220, 260, 620) },
      { step: 55, run: () => explode(world, 760, world.height - 180, 200, 420) },
    ],
  };
}

// ?shot=end — the payoff: the player's cart launched off a ramp, mid-flight over
// a finished crane-and-bridge build, balls raining down behind it.
export function buildEndShot(world, rng) {
  groundSlab(world);
  // Launch ramp on the left.
  const ramp = spawnPlank(world, 260, world.height - 120, -0.5);
  ramp.w = 260;
  spawnPin(world, ramp, 150, world.height - 60);
  spawnPin(world, ramp, 380, world.height - 170);
  const cart = buildCart(world, 250, world.height - 260);
  cart.chassis.vx = 520;
  cart.chassis.vy = -260;
  cart.wheelL.vx = 520;
  cart.wheelR.vx = 520;
  cart.wheelL.vy = -260;
  cart.wheelR.vy = -260;
  cart.chassis.angVel = 0.6;
  // A finished build on the right: crane arm on a stone base, ball on a rope.
  const base = spawnBlock(world, 950, world.height - 60, 'stone');
  void base;
  const mastTop = spawnBlock(world, 950, world.height - 190, 'wood');
  const arm = spawnPlank(world, 1030, world.height - 260, 0.08);
  arm.w = 240;
  addLink(world, makeLink('rod', mastTop, arm, {
    ax: 0, ay: -30, bx: -80, by: 0, rest: 6, stiffness: 1, breakForce: 2000,
  }));
  const hanging = spawnBall(world, 1130, world.height - 180, 'rubber');
  addLink(world, makeLink('rope', arm, hanging, {
    ax: 100, ay: 0, bx: 0, by: 0, rest: 70, stiffness: 0.9, breakForce: 900,
  }));
  spawnSpring(world, spawnBall(world, 820, world.height - 120, 'glass'), hanging);
  scatterBalls(world, rng, 7, 600, 900, world.height - 320);
  spawnWell(world, 1240, 200);
  spawnFan(world, 60, 300, 1, 0.2);
  return { title: '', preSteps: 45, events: [] };
}

export function buildShot(world, shot, seed) {
  const rng = makeRng(seed);
  if (shot === 'play') return buildPlayShot(world, rng);
  if (shot === 'end') return buildEndShot(world, rng);
  if (shot === 'start') return buildStartShot(world, rng);
  return buildSandbox(world, rng);
}

// Run the pre-simulation for a shot: step the world, firing scheduled events.
export function preSimulate(world, scene) {
  const steps = scene.preSteps || 0;
  const byStep = new Map();
  for (const ev of scene.events || []) byStep.set(ev.step, ev.run);
  for (let i = 0; i < steps; i++) {
    const run = byStep.get(i);
    if (run) run();
    stepWorld(world, 1 / 60);
  }
}

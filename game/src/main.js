// Gravity Forge main loop: builds the world, runs the physics at a fixed step,
// wires the toolbar and keyboard to the tools, and draws the HUD (parts, FPS,
// status). ?shot=start|play|end&seed=N pre-simulates a deterministic scene so
// screenshots catch the action mid-flight; without a shot it is the free sandbox.

import { createWorld, stepWorld, explode } from './physics.js';
import { buildShot, buildSandbox, preSimulate } from './scenes.js';
import { drawWorld, drawTitle } from './render.js';
import { createInput, toolById, TOOLS } from './input.js';
import {
  spawnBlock, spawnBall, spawnPlank, spawnWheel, spawnRope, spawnPin,
  spawnSpring, spawnBomb, spawnFan, spawnWell, buildCart,
} from './parts.js';
import { makeRng } from './rng.js';

const WIDTH = 1280;
const HEIGHT = 800;
const FIXED_DT = 1 / 60;

const params = new URLSearchParams(location.search);
const shot = params.get('shot') || '';
const seed = Number(params.get('seed') || '1') || 1;

const canvas = document.getElementById('game');
canvas.width = WIDTH;
canvas.height = HEIGHT;
const ctx = canvas.getContext('2d');

const world = createWorld(WIDTH, HEIGHT);
const rng = makeRng(seed * 7919 + 13);
let scene;
if (shot) {
  scene = buildShot(world, shot, seed);
  preSimulate(world, scene);
} else {
  scene = buildSandbox(world, rng);
}
// In a ?shot= capture the scene is frozen at its pre-simulated moment: the
// screenshot then shows exactly the mid-collapse / mid-flight state, identical
// on every run, instead of whatever the live loop reached when the capture fired.
let paused = shot !== '';

const hudParts = document.getElementById('hud-parts');
const hudFps = document.getElementById('hud-fps');
const hudStatus = document.getElementById('hud-status');
const hudTool = document.getElementById('hud-tool');
const toolbar = document.getElementById('toolbar');
// The gravity slider is built by the toolbar code below (slider-box), so these
// are bound after it exists.
let gravitySlider = null;
let gravityLabel = null;

let slowMo = false;
let frames = 0;
let fps = 60;
let lastFpsTime = performance.now();
let grabLink = null;
let grabPoint = { x: 0, y: 0 };

function setStatus(text) {
  hudStatus.textContent = text;
}

function setTool(id) {
  input.tool = id;
  const tool = toolById(id);
  hudTool.textContent = `Tool: ${tool.name} — ${tool.hint}`;
  for (const button of toolbar.querySelectorAll('button[data-tool]')) {
    button.classList.toggle('active', button.dataset.tool === id);
  }
}

function pickBody(x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const body of world.bodies) {
    if (body.kind === 'ground') continue;
    const r = body.shape === 'circle' ? body.r : Math.max(body.w, body.h) / 2;
    const d = Math.hypot(body.x - x, body.y - y);
    if (d < r + 8 && d < bestDist) {
      best = body;
      bestDist = d;
    }
  }
  return best;
}

function removeBody(body) {
  if (!body) return;
  world.bodies = world.bodies.filter((b) => b !== body);
  world.links = world.links.filter((l) => l.a !== body && l.b !== body);
  world.fans = world.fans.filter((f) => f.body !== body);
  setStatus(`Removed a ${body.kind}.`);
}

function toolDown(tool, x, y) {
  if (paused && tool !== 'grab') setStatus('Paused — press Space to resume.');
  if (tool === 'block') spawnBlock(world, x, y, 'wood');
  else if (tool === 'ball') spawnBall(world, x, y, 'rubber');
  else if (tool === 'wheel') spawnWheel(world, x, y);
  else if (tool === 'bomb') {
    const bomb = spawnBomb(world, x, y);
    bomb.fuse = 2.0;
    setStatus('Bomb planted — it blows in 2 seconds. Run!');
  } else if (tool === 'fan') spawnFan(world, x - 45, y - 45, 1, 0);
  else if (tool === 'well') spawnWell(world, x, y);
  else if (tool === 'pin') {
    const body = pickBody(x, y);
    if (body) {
      spawnPin(world, body, body.x, body.y);
      setStatus(`Pinned the ${body.kind} in place.`);
    }
  } else if (tool === 'delete') removeBody(pickBody(x, y));
  else if (tool === 'grab') {
    const body = pickBody(x, y);
    if (body && !body.fixed) {
      grabPoint = { x, y };
      grabLink = { body, x, y };
    }
  }
}

function toolUp(tool, x0, y0, x1, y1) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (tool === 'plank' && dist > 20) {
    const plank = spawnPlank(world, (x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(y1 - y0, x1 - x0));
    plank.w = Math.min(320, Math.max(60, dist));
    setStatus('Plank laid — pin its ends to build bridges.');
  } else if (tool === 'rope' || tool === 'spring') {
    const a = pickBody(x0, y0);
    const b = pickBody(x1, y1);
    if (a && b && a !== b) {
      if (tool === 'rope') spawnRope(world, a, b);
      else spawnSpring(world, a, b);
      setStatus(`${tool === 'rope' ? 'Rope' : 'Spring'} tied — it snaps under heavy strain.`);
    }
  }
  grabLink = null;
}

const input = createInput(canvas, {
  pickBody,
  dragGrabbed(x, y) {
    if (grabLink) {
      grabLink.x = x;
      grabLink.y = y;
    }
  },
  releaseGrabbed() {
    grabLink = null;
  },
  toolDown,
  toolUp,
  onToolChange(id) {
    setTool(id);
  },
  onTogglePause() {
    paused = !paused;
    setStatus(paused ? 'Paused — Space to resume.' : 'Playing.');
  },
  onClear() {
    world.bodies = world.bodies.filter((b) => b.kind === 'ground');
    world.links = [];
    world.fans = [];
    world.wells = [];
    world.particles = [];
    setStatus('Cleared. Build something new.');
  },
  onRotate(body) {
    if (body) {
      body.angle += Math.PI / 6;
      body.angVel = 0;
    }
  },
  onToggleGravity() {
    world.gravity = world.gravity > 0 ? -world.gravity : 900;
    setStatus(world.gravity < 0 ? 'Gravity flipped — everything falls up!' : 'Gravity back to normal.');
  },
  onDelete(body) {
    removeBody(body);
  },
});

// Toolbar buttons (the visible build/spawn toolbar the screenshots must show).
for (const tool of TOOLS) {
  const button = document.createElement('button');
  button.dataset.tool = tool.id;
  button.textContent = `${tool.key.toUpperCase()} ${tool.name}`;
  button.title = tool.hint;
  button.addEventListener('click', () => setTool(tool.id));
  toolbar.appendChild(button);
}
const playButton = document.createElement('button');
playButton.id = 'play-pause';
playButton.textContent = paused ? '▶ Play' : '⏸ Pause';
playButton.addEventListener('click', () => {
  paused = !paused;
  playButton.textContent = paused ? '▶ Play' : '⏸ Pause';
  setStatus(paused ? 'Paused — Space to resume.' : 'Playing.');
});
toolbar.appendChild(playButton);
const clearButton = document.createElement('button');
clearButton.textContent = 'Clear';
clearButton.addEventListener('click', () => {
  world.bodies = world.bodies.filter((b) => b.kind === 'ground');
  world.links = [];
  world.fans = [];
  world.wells = [];
  world.particles = [];
  setStatus('Cleared. Build something new.');
});
toolbar.appendChild(clearButton);
const cartButton = document.createElement('button');
cartButton.textContent = '＋ Cart';
cartButton.title = 'Spawn a ready-made cart vehicle';
cartButton.addEventListener('click', () => {
  buildCart(world, 640, 300);
  setStatus('Cart built — give it a push or a ramp!');
});
toolbar.appendChild(cartButton);

// Gravity slider (created here so the toolbar stays one row in the screenshots).
const sliderBox = document.createElement('span');
sliderBox.className = 'slider-box';
const sliderText = document.createElement('span');
sliderText.textContent = 'Gravity';
const slider = document.createElement('input');
slider.type = 'range';
slider.id = 'gravity';
slider.min = '-900';
slider.max = '1800';
slider.step = '50';
slider.value = '900';
const sliderValue = document.createElement('span');
sliderValue.id = 'gravity-label';
sliderValue.textContent = '900 px/s²';
sliderBox.append(sliderText, slider, sliderValue);
toolbar.appendChild(sliderBox);
gravitySlider = slider;
gravityLabel = sliderValue;

gravitySlider.addEventListener('input', () => {
  world.gravity = Number(gravitySlider.value);
  gravityLabel.textContent = `${world.gravity} px/s²`;
});
setTool('block');
setStatus(shot === 'play' ? 'BOOM! The tower is coming down — build it better next time.'
  : shot === 'end' ? 'The cart is flying! That is your build, mid-air.'
  : shot === 'start' ? 'Welcome to Gravity Forge — pick a tool and build.'
  : 'Sandbox ready — pick a tool and build.');

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  frames++;
  if (now - lastFpsTime >= 500) {
    fps = Math.round((frames * 1000) / (now - lastFpsTime));
    frames = 0;
    lastFpsTime = now;
    hudFps.textContent = `FPS ${fps}`;
  }
  if (!paused) {
    accumulator += elapsed * (slowMo ? 0.35 : 1);
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 5) {
      // Dragged bodies follow the mouse with a soft spring.
      if (grabLink) {
        const body = grabLink.body;
        body.vx += (grabLink.x - body.x) * 12 * FIXED_DT;
        body.vy += (grabLink.y - body.y) * 12 * FIXED_DT;
        body.vx *= 0.9;
        body.vy *= 0.9;
      }
      // Bomb fuses tick down, then blow.
      for (const body of [...world.bodies]) {
        if (body.kind === 'bomb' && typeof body.fuse === 'number') {
          body.fuse -= FIXED_DT;
          if (body.fuse <= 0) {
            explode(world, body.x, body.y, 260, 620);
            removeBody(body);
          }
        }
      }
      stepWorld(world, FIXED_DT);
      accumulator -= FIXED_DT;
      steps++;
    }
    if (steps === 5) accumulator = 0;
  }
  drawWorld(ctx, world, now / 1000);
  if (scene && scene.title) drawTitle(ctx, WIDTH, HEIGHT, scene.title);
  hudParts.textContent = `Parts ${world.bodies.length} · Joints ${world.links.length} · 💥 ${world.explosions}`;
  void slowMo;
}
requestAnimationFrame(frame);

// Gravity Forge input: mouse tools and keyboard shortcuts.
// The toolbar (HTML buttons) and the keyboard share one selected tool, so every
// action is reachable both ways. Grab drags a body with a soft spring; rotate
// spins the body under the cursor; delete removes it and its joints.

export const TOOLS = [
  { id: 'grab', name: 'Grab', key: '1', hint: 'drag parts around' },
  { id: 'block', name: 'Block', key: '2', hint: 'click to drop a block' },
  { id: 'ball', name: 'Ball', key: '3', hint: 'click to drop a ball' },
  { id: 'plank', name: 'Plank', key: '4', hint: 'drag to lay a plank' },
  { id: 'wheel', name: 'Wheel', key: '5', hint: 'click to drop a wheel' },
  { id: 'rope', name: 'Rope', key: '6', hint: 'drag from one part to another' },
  { id: 'pin', name: 'Pin', key: '7', hint: 'click a part to nail it down' },
  { id: 'spring', name: 'Spring', key: '8', hint: 'drag between two parts' },
  { id: 'bomb', name: 'Bomb', key: '9', hint: 'click to plant, it blows in 2s' },
  { id: 'fan', name: 'Fan', key: '0', hint: 'click to place a wind fan' },
  { id: 'well', name: 'Well', key: 'w', hint: 'click to place a gravity well' },
  { id: 'delete', name: 'Delete', key: 'x', hint: 'click a part to remove it' },
];

export function createInput(canvas, hooks) {
  const state = {
    tool: 'block',
    mouseX: 0,
    mouseY: 0,
    down: false,
    dragStart: null,
    grabbed: null,
    hovered: null,
  };

  function posOf(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = posOf(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.hovered = hooks.pickBody(p.x, p.y);
    if (state.down && state.grabbed) hooks.dragGrabbed(p.x, p.y);
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = posOf(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.down = true;
    state.dragStart = p;
    hooks.toolDown(state.tool, p.x, p.y);
    if (state.tool === 'grab') state.grabbed = hooks.pickBody(p.x, p.y);
  });

  canvas.addEventListener('mouseup', (event) => {
    const p = posOf(event);
    state.down = false;
    if (state.dragStart) hooks.toolUp(state.tool, state.dragStart.x, state.dragStart.y, p.x, p.y);
    state.dragStart = null;
    if (state.grabbed) hooks.releaseGrabbed();
    state.grabbed = null;
  });

  canvas.addEventListener('mouseleave', () => {
    state.down = false;
    if (state.grabbed) hooks.releaseGrabbed();
    state.grabbed = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
    const tool = TOOLS.find((t) => t.key === event.key.toLowerCase());
    if (tool) {
      state.tool = tool.id;
      hooks.onToolChange(tool.id);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      hooks.onTogglePause();
    } else if (event.key.toLowerCase() === 'c') {
      hooks.onClear();
    } else if (event.key.toLowerCase() === 'r') {
      hooks.onRotate(state.hovered || state.grabbed);
    } else if (event.key.toLowerCase() === 'g') {
      hooks.onToggleGravity();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      hooks.onDelete(state.hovered);
    }
  });

  return state;
}

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) || TOOLS[0];
}

// Pointer and keys, mapped to the field. The screens register their buttons each frame through
// setRegions; a press is matched against the regions of the frame it landed on.
//
// A press that arrives after the frame's update is held for one more frame and matched against
// that frame's regions, so a quick tap is never lost to frame timing.

import { fieldPoint } from './render.js';

export function createInput(canvas, view) {
  const state = {
    x: 0,
    y: 0,
    down: false,
    pressed: false,
    pressedPrev: false,
    pressAt: null,
    regions: [],
    keys: new Set(),
    keyPressed: new Set(),
    keyPrev: new Set(),
  };

  function updatePoint(event) {
    const rect = canvas.getBoundingClientRect();
    const point = fieldPoint(view, event.clientX - rect.left, event.clientY - rect.top);
    state.x = point.x;
    state.y = point.y;
  }

  canvas.addEventListener('pointermove', (event) => updatePoint(event));
  canvas.addEventListener('pointerdown', (event) => {
    updatePoint(event);
    state.down = true;
    state.pressed = true;
    state.pressAt = { x: state.x, y: state.y };
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointerup', (event) => {
    updatePoint(event);
    state.down = false;
  });
  canvas.addEventListener('pointercancel', () => {
    state.down = false;
  });
  window.addEventListener('keydown', (event) => {
    if (!event.repeat) state.keyPressed.add(event.key.toLowerCase());
    state.keys.add(event.key.toLowerCase());
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(event.key.toLowerCase())) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    state.keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    state.keys.clear();
    state.down = false;
  });

  function regionAt(x, y) {
    for (let index = state.regions.length - 1; index >= 0; index -= 1) {
      const region = state.regions[index];
      if (x >= region.x && x <= region.x + region.w && y >= region.y && y <= region.y + region.h) return region;
    }
    return null;
  }

  return {
    state,
    /** Regions for the current frame: [{id, x, y, w, h}] in field units. */
    setRegions(regions) {
      state.regions = regions;
    },
    regionAt,
    /** True once per press on the given region id. */
    takePress(id) {
      if (!state.pressAt) return false;
      const region = regionAt(state.pressAt.x, state.pressAt.y);
      if (!region || region.id !== id) return false;
      if (state.pressed) {
        state.pressed = false;
        return true;
      }
      if (state.pressedPrev) {
        state.pressedPrev = false;
        return true;
      }
      return false;
    },
    /** Any press this frame, consumed. */
    anyPress() {
      if (state.pressed) {
        state.pressed = false;
        return true;
      }
      if (state.pressedPrev) {
        state.pressedPrev = false;
        return true;
      }
      return false;
    },
    takeKey(key) {
      if (state.keyPressed.has(key)) {
        state.keyPressed.delete(key);
        return true;
      }
      if (state.keyPrev.has(key)) {
        state.keyPrev.delete(key);
        return true;
      }
      return false;
    },
    keyDown(key) {
      return state.keys.has(key);
    },
    /** Call at the end of each frame: an unconsumed press or key is kept for exactly one more frame. */
    endFrame() {
      state.pressedPrev = state.pressed;
      state.pressed = false;
      state.keyPrev = state.keyPressed;
      state.keyPressed = new Set();
    },
  };
}

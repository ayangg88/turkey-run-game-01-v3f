// Keyboard and pointer input. Lane moves, jump, slide and dash are one-shot
// presses queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. On-screen buttons are
// registered per screen in logical 1280x720 coordinates; a pointer tap on one
// fires the same action as its key, so the game is fully playable by mouse.

export const ACTION_LEFT = 1;
export const ACTION_RIGHT = 2;
export const ACTION_JUMP = 4;
export const ACTION_SLIDE = 8;
export const ACTION_DASH = 16;
export const ACTION_CONFIRM = 32;
export const ACTION_PAUSE = 64;
export const ACTION_MUTE = 128;
export const ACTION_RESTART = 256;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['ArrowUp', 'KeyW', 'Space']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);
const DASH = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

export function createInput(canvas, toLogical) {
  let actions = 0;
  /** Buttons for the current screen: {x, y, w, h, action}. */
  let buttons = [];

  function press(action) {
    actions |= action;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (JUMP.has(event.code) || SLIDE.has(event.code)) event.preventDefault();
      return;
    }
    if (LEFT.has(event.code)) press(ACTION_LEFT);
    else if (RIGHT.has(event.code)) press(ACTION_RIGHT);
    else if (JUMP.has(event.code)) press(ACTION_JUMP | ACTION_CONFIRM);
    else if (SLIDE.has(event.code)) press(ACTION_SLIDE);
    else if (DASH.has(event.code)) press(ACTION_DASH);
    else if (CONFIRM.has(event.code)) press(ACTION_CONFIRM);
    else if (PAUSE.has(event.code)) press(ACTION_PAUSE);
    else if (MUTE.has(event.code)) press(ACTION_MUTE);
    else if (RESTART.has(event.code)) press(ACTION_RESTART);
    else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing held
  // is tracked here, so there is nothing stale to clear on blur.
  window.addEventListener('blur', () => {
    actions = 0;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event.clientX, event.clientY);
    if (!point) return;
    for (let i = 0; i < buttons.length; i += 1) {
      const b = buttons[i];
      if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
        press(b.action);
        return;
      }
    }
    // A tap anywhere else is a confirm (start / restart), never a move.
    press(ACTION_CONFIRM);
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Replace the on-screen buttons for the screen now showing. */
    setButtons(next) {
      buttons = next;
    },
    /** Clear any queued presses (used when a screen changes). */
    clear() {
      actions = 0;
    },
  };
}

// Mouse-only play: the button rectangles the renderer draws for each screen.
// Lane arrows sit bottom-left, jump / slide / dash bottom-right, so a thumb
// can reach everything without covering the turkey.
export const PLAY_BUTTONS = [
  { x: 24, y: 618, w: 64, h: 64, action: ACTION_LEFT, label: '◀' },
  { x: 100, y: 618, w: 64, h: 64, action: ACTION_RIGHT, label: '▶' },
  { x: 1036, y: 618, w: 64, h: 64, action: ACTION_JUMP, label: 'JUMP' },
  { x: 1112, y: 618, w: 64, h: 64, action: ACTION_SLIDE, label: 'SLIDE' },
  { x: 1188, y: 618, w: 68, h: 64, action: ACTION_DASH, label: 'DASH' },
];

export const TITLE_BUTTONS = [
  { x: 490, y: 636, w: 300, h: 56, action: ACTION_CONFIRM, label: '▶ START THE RUN' },
];

export const OVER_BUTTONS = [
  { x: 490, y: 624, w: 300, h: 56, action: ACTION_RESTART, label: '↻ RUN AGAIN (R)' },
];

// Keyboard and mouse together. WASD or the arrow keys walk; clicking the
// ground walks toward that point; Space or a click starts and restarts; P
// pauses; E eats from the pack; B builds a campfire. The two HUD buttons
// (MAKAN and BANGUN API) are rectangles the renderer draws — this module
// only reports clicks in canvas coordinates, and main.js decides what a click
// means by asking the renderer where the buttons are.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  /** Where the player should walk to (CSS pixels), set by a click and kept
   * until the player arrives or the keyboard takes over. A quick click must
   * keep steering after the button comes up, or click-to-move would do nothing. */
  let clickTarget = null;
  let mouseDown = false;
  let clickPoint = null;

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  function onKeyDown(e) {
    const k = keyName(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'enter') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'P' || k === 'escape') actions |= ACTION_PAUSE;
    if (k === 'e' || k === 'E') actions |= ACTION_EAT;
    if (k === 'b' || k === 'B') actions |= ACTION_BUILD;
  }

  function onKeyUp(e) {
    keys.delete(keyName(e));
  }

  function pointFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onMouseDown(e) {
    const pt = pointFromEvent(e);
    mouseDown = true;
    clickTarget = pt;
    clickPoint = pt;
    actions |= ACTION_CONFIRM;
  }

  function onMouseMove(e) {
    if (mouseDown) clickTarget = pointFromEvent(e);
  }

  function onMouseUp() {
    // The button is up, but the walk target stays: the player keeps walking
    // to where the click pointed.
    mouseDown = false;
  }

  function onBlur() {
    keys.clear();
    mouseDown = false;
    clickTarget = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);

  /** The walk direction this frame: keys win, otherwise toward the click point. */
  function direction(player) {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x !== 0 || y !== 0) {
      clickTarget = null;
      return { x, y };
    }
    if (clickTarget && player) {
      // The canvas is scaled to the window; convert the click into field units.
      const scale = canvas.width / canvas.clientWidth;
      const fx = clickTarget.x * scale;
      const fy = clickTarget.y * scale;
      const dx = fx - player.x;
      const dy = fy - player.y;
      if (Math.hypot(dx, dy) > 14) return { x: dx, y: dy };
      clickTarget = null;
    }
    return { x: 0, y: 0 };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** The last click point (canvas pixels), consumed once by the caller. */
  function takeClick() {
    const pt = clickPoint;
    clickPoint = null;
    return pt;
  }

  return { direction, takeActions, takeClick };
}

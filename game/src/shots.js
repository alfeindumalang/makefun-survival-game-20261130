// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot — walk to the nearest food, keep clear of the boar,
// build a campfire once there is enough wood — so the frame is what a short
// game really looks like, and the same seed always gives the same frame.
import { DAY_SECONDS, FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 55;
const END_LIMIT_SECONDS = 400;

/** Steer toward the nearest food, unless a boar or the tiger is close: then run away from it. */
function autopilot(world) {
  const s = world.state;
  const p = s.player;
  // Flee first: a threat within 180 px outranks food.
  let threat = null;
  let threatDist = 180;
  let threatIsTiger = false;
  for (const b of s.boars) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < threatDist) { threat = b; threatDist = d; }
  }
  if (s.tiger) {
    const d = Math.hypot(s.tiger.x - p.x, s.tiger.y - p.y);
    if (d < threatDist) { threat = s.tiger; threatDist = d; threatIsTiger = true; }
  }
  if (threat) {
    // From the tiger, the campfire is safety: run into its light.
    if (threatIsTiger && s.fires.length > 0) {
      const f = s.fires[0];
      const dx = f.x - p.x;
      const dy = f.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      return { move: { x: dx / len, y: dy / len }, eat: false, build: false };
    }
    let dx = p.x - threat.x;
    let dy = p.y - threat.y;
    // Pinned against a wall, straight away means into the wall: blend in a
    // pull toward open water (the middle of the island) so the run continues.
    const cx = FIELD.width / 2 - p.x;
    const cy = FIELD.height / 2 - p.y;
    const nearEdge = p.x < 140 || p.x > FIELD.width - 140 || p.y < 140 || p.y > FIELD.height - 140;
    if (nearEdge) {
      dx += cx * 0.9;
      dy += cy * 0.9;
    }
    const len = Math.hypot(dx, dy) || 1;
    return { move: { x: dx / len, y: dy / len }, eat: false, build: false };
  }
  // Build a campfire the moment there is wood for it.
  if (s.inv.wood >= 3 && s.fires.length === 0) {
    return { move: { x: 0, y: 0 }, eat: false, build: true };
  }
  // Eat when hungry and there is food in the pack.
  if (s.hunger < 55 && (s.inv.fish > 0 || s.inv.coconut > 0)) {
    return { move: { x: 0, y: 0 }, eat: true, build: false };
  }
  // Otherwise walk to the nearest thing to gather.
  let target = null;
  let best = Infinity;
  for (const it of s.items) {
    const d = Math.hypot(it.x - p.x, it.y - p.y);
    if (d < best) { best = d; target = it; }
  }
  if (!target) return { move: { x: 0, y: 0 }, eat: false, build: false };
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  return { move: { x: dx / len, y: dy / len }, eat: false, build: false };
}

function runFor(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const steer = autopilot(world);
    if (world.step(STEP, steer.move, steer.eat, steer.build) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runFor(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'night') {
    // Play into the second night, when the sky is fully dark and the tiger
    // is out hunting while the campfire burns: day 2 starts at 45 s, night
    // falls at 45 + 24.75 s, so stop at 45 + 35 s, deep in the night.
    runFor(world, DAY_SECONDS + 35);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // Play the whole run out with the autopilot: gather, eat, build, flee.
    // It usually survives all 3 days and wins; if a tiger catches it, the
    // loss screen is the honest end of that run instead.
    runFor(world, END_LIMIT_SECONDS);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // start: a few seconds of attract mode behind the title.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, { x: 0, y: 0 }, false, false, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}

export { FIELD };

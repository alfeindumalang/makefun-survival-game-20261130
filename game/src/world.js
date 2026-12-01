// The island simulation: one castaway, hunger that always drains, food and
// wood to gather, campfires to build, a boar by day and a tiger by night.
// Everything random comes from the seeded stream, so the same seed always
// plays the same game. Time advances in fixed steps; the renderer only paints.
import {
  BOAR, CAMPFIRE, DAYS_TO_WIN, DAY_SECONDS, FIELD, FOOD, HEALTH, HUNGER,
  NIGHT_START, PLAYER, SCORE, SPAWN, STEP, TIGER,
} from './config.js';
import { nextRange } from './random.js';

export const EVENT_PICKUP = 1;
export const EVENT_EAT = 2;
export const EVENT_BUILD = 4;
export const EVENT_HIT = 8;
export const EVENT_DAY = 16;
export const EVENT_OVER = 32;

/** The pond the fish live in: an ellipse the player can wade through slowly. */
export const POND = { x: 235, y: 480, rx: 175, ry: 105 };

function inPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy <= 1;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(random) {
  const state = {
    random,
    time: 0,
    day: 1,
    dayTime: 0,
    health: HEALTH.max,
    hunger: HUNGER.max,
    score: 0,
    player: { x: FIELD.width / 2, y: FIELD.height / 2, invuln: 0, facing: 1 },
    items: [],
    boars: [],
    tiger: null,
    tigerAway: 0,
    tigerHunt: 0,
    tigerCooldown: 0,
    fires: [],
    inv: { coconut: 0, fish: 0, wood: 0 },
    floats: [],
    decor: { palms: [], bushes: [] },
    spawnIn: { coconut: 0.5, fish: 1.2, wood: 0.8, boar: 6 },
    over: false,
    won: false,
    stats: { eaten: 0, built: 0, hits: 0, gathered: 0 },
  };

  function scatterDecor() {
    state.decor.palms = [];
    state.decor.bushes = [];
    for (let i = 0; i < 9; i += 1) {
      state.decor.palms.push({
        x: nextRange(random, 70, FIELD.width - 70),
        y: nextRange(random, 70, FIELD.height - 70),
      });
    }
    for (let i = 0; i < 14; i += 1) {
      state.decor.bushes.push({
        x: nextRange(random, 50, FIELD.width - 50),
        y: nextRange(random, 50, FIELD.height - 50),
        r: nextRange(random, 10, 20),
      });
    }
  }

  function spawnItem(kind) {
    if (kind === 'fish') {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * 0.8;
      return {
        kind, x: POND.x + Math.cos(a) * POND.rx * r, y: POND.y + Math.sin(a) * POND.ry * r,
        bob: random() * Math.PI * 2,
      };
    }
    if (kind === 'coconut') {
      const palm = state.decor.palms[Math.floor(random() * state.decor.palms.length)];
      return {
        kind,
        x: clamp(palm.x + nextRange(random, -46, 46), 30, FIELD.width - 30),
        y: clamp(palm.y + nextRange(random, -30, 46), 30, FIELD.height - 30),
        bob: random() * Math.PI * 2,
      };
    }
    return {
      kind,
      x: nextRange(random, 40, FIELD.width - 40),
      y: nextRange(random, 40, FIELD.height - 40),
      bob: random() * Math.PI * 2,
    };
  }

  function spawnBoar() {
    const edge = Math.floor(random() * 4);
    const x = edge === 0 ? 40 : edge === 1 ? FIELD.width - 40 : nextRange(random, 60, FIELD.width - 60);
    const y = edge === 2 ? 40 : edge === 3 ? FIELD.height - 40 : nextRange(random, 60, FIELD.height - 60);
    state.boars.push({
      x, y, mode: 'wander', tx: x, ty: y, timer: 0, calm: 0, chargeX: 0, chargeY: 0,
    });
  }

  function spawnTiger() {
    // The tiger slips in from the far edge, away from the player.
    const px = state.player.x;
    const py = state.player.y;
    let x = 60;
    let y = 60;
    if (px < FIELD.width / 2) x = FIELD.width - 60;
    if (py < FIELD.height / 2) y = FIELD.height - 60;
    state.tiger = { x, y };
    addFloat(state.player.x, state.player.y - 30, 'HARIMAU DATANG!', '#ff6b5e');
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1.4 });
  }

  function isNight() {
    return state.dayTime / DAY_SECONDS >= NIGHT_START;
  }

  function nearFire(x, y) {
    for (const f of state.fires) {
      if (dist(x, y, f.x, f.y) < CAMPFIRE.radius) return true;
    }
    return false;
  }

  function hurt(amount, fromX, fromY) {
    const p = state.player;
    if (p.invuln > 0 || state.over) return 0;
    state.health = Math.max(0, state.health - amount);
    p.invuln = PLAYER.invulnerable;
    state.stats.hits += 1;
    // Knock the player away from whatever hit them.
    const d = Math.max(1, dist(p.x, p.y, fromX, fromY));
    p.x = clamp(p.x + ((p.x - fromX) / d) * 46, 24, FIELD.width - 24);
    p.y = clamp(p.y + ((p.y - fromY) / d) * 46, 24, FIELD.height - 24);
    addFloat(p.x, p.y - 26, `-${amount} NYAWA`, '#ff6b5e');
    if (state.health <= 0) {
      state.over = true;
      state.won = false;
      return EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function tryEat() {
    if (state.over) return 0;
    if (state.inv.fish > 0) {
      state.inv.fish -= 1;
      const gain = state.fires.length > 0 ? FOOD.fish.cookedHunger : FOOD.fish.hunger;
      state.hunger = Math.min(HUNGER.max, state.hunger + gain);
      state.stats.eaten += 1;
      addFloat(state.player.x, state.player.y - 26, `+${gain} LAPAR (IKAN${state.fires.length > 0 ? ' BAKAR' : ''})`, '#8ee08a');
      return EVENT_EAT;
    }
    if (state.inv.coconut > 0) {
      state.inv.coconut -= 1;
      state.hunger = Math.min(HUNGER.max, state.hunger + FOOD.coconut.hunger);
      state.stats.eaten += 1;
      addFloat(state.player.x, state.player.y - 26, `+${FOOD.coconut.hunger} LAPAR (KELAPA)`, '#8ee08a');
      return EVENT_EAT;
    }
    return 0;
  }

  function tryBuild() {
    if (state.over) return 0;
    if (state.fires.length >= CAMPFIRE.max) return 0;
    if (state.inv.wood < CAMPFIRE.woodCost) return 0;
    state.inv.wood -= CAMPFIRE.woodCost;
    // The fire goes up a short step in front of the player — on dry land:
    // a campfire in the pond would be a sad, soggy thing.
    const p = state.player;
    let fx = clamp(p.x + p.facing * 44, 60, FIELD.width - 60);
    let fy = clamp(p.y + 30, 60, FIELD.height - 60);
    if (inPond(fx, fy)) {
      const dx = (fx - POND.x) / POND.rx;
      const dy = (fy - POND.y) / POND.ry;
      const len = Math.hypot(dx, dy) || 1;
      fx = clamp(POND.x + (dx / len) * (POND.rx + 40), 60, FIELD.width - 60);
      fy = clamp(POND.y + (dy / len) * (POND.ry + 40), 60, FIELD.height - 60);
    }
    state.fires.push({ x: fx, y: fy, born: state.time });
    state.stats.built += 1;
    addFloat(fx, fy - 30, 'API UNGGUN MENYALA!', '#ffd54f');
    return EVENT_BUILD;
  }

  function stepBoar(b, dt) {
    const p = state.player;
    b.timer -= dt;
    if (b.calm > 0) b.calm -= dt;
    if (b.mode === 'wander') {
      const d = dist(b.x, b.y, p.x, p.y);
      if (d < BOAR.trigger && b.calm <= 0 && !nearFire(b.x, b.y)) {
        b.mode = 'charge';
        b.timer = BOAR.chargeTime;
        b.chargeX = p.x;
        b.chargeY = p.y;
        return 0;
      }
      if (b.timer <= 0) {
        b.tx = nextRange(random, 60, FIELD.width - 60);
        b.ty = nextRange(random, 60, FIELD.height - 60);
        b.timer = nextRange(random, 2, 4.5);
      }
      moveToward(b, b.tx, b.ty, BOAR.wanderSpeed, dt);
      return 0;
    }
    if (b.mode === 'charge') {
      moveToward(b, b.chargeX, b.chargeY, BOAR.chargeSpeed, dt);
      if (b.timer <= 0) {
        b.mode = 'rest';
        b.timer = BOAR.restTime;
      }
      return 0;
    }
    // Resting after a charge: the boar stands still, then wanders off calm.
    if (b.timer <= 0) {
      b.mode = 'wander';
      b.calm = BOAR.calmTime;
      b.timer = nextRange(random, 2, 4);
    }
    return 0;
  }

  function moveToward(e, tx, ty, speed, dt) {
    const d = dist(e.x, e.y, tx, ty);
    if (d < 1) return;
    const stepLen = Math.min(d, speed * dt);
    e.x = clamp(e.x + ((tx - e.x) / d) * stepLen, 24, FIELD.width - 24);
    e.y = clamp(e.y + ((ty - e.y) / d) * stepLen, 24, FIELD.height - 24);
  }

  function stepTiger(dt) {
    const t = state.tiger;
    if (!t) return 0;
    const p = state.player;
    // Right after a hit the tiger backs off to stalk again, instead of
    // standing on the player and hitting every mercy window.
    if (state.tigerCooldown > 0) {
      state.tigerCooldown -= dt;
      const d = Math.max(1, dist(t.x, t.y, p.x, p.y));
      t.x = clamp(t.x + ((t.x - p.x) / d) * TIGER.huntSpeed * dt, 24, FIELD.width - 24);
      t.y = clamp(t.y + ((t.y - p.y) / d) * TIGER.huntSpeed * dt, 24, FIELD.height - 24);
      return 0;
    }
    state.tigerHunt += dt;
    if (state.tigerHunt >= TIGER.giveUp) {
      // The tiger gives up and slinks off; it may return later tonight.
      addFloat(t.x, t.y - 30, 'HARIMAU PERGI', '#b8c4a8');
      state.tiger = null;
      state.tigerAway = TIGER.returnDelay;
      state.tigerHunt = 0;
      return 0;
    }
    const d = dist(t.x, t.y, p.x, p.y);
    if (nearFire(p.x, p.y) && d < TIGER.fearRadius) {
      // The tiger will not step into the firelight: it backs off to the edge.
      const away = Math.max(1, d);
      t.x = clamp(t.x + ((t.x - p.x) / away) * TIGER.huntSpeed * dt, 24, FIELD.width - 24);
      t.y = clamp(t.y + ((t.y - p.y) / away) * TIGER.huntSpeed * dt, 24, FIELD.height - 24);
      return 0;
    }
    moveToward(t, p.x, p.y, TIGER.huntSpeed, dt);
    return 0;
  }

  function reset() {
    state.time = 0;
    state.day = 1;
    state.dayTime = 0;
    state.health = HEALTH.max;
    state.hunger = HUNGER.max;
    state.score = 0;
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height / 2;
    state.player.invuln = 0;
    state.player.facing = 1;
    state.items = [];
    state.boars = [];
    state.tiger = null;
    state.tigerAway = 0;
    state.tigerHunt = 0;
    state.tigerCooldown = 0;
    state.fires = [];
    state.inv = { coconut: 0, fish: 0, wood: 0 };
    state.floats = [];
    state.spawnIn = { coconut: 0.5, fish: 1.2, wood: 0.8, boar: 6 };
    state.over = false;
    state.won = false;
    state.stats = { eaten: 0, built: 0, hits: 0, gathered: 0 };
    scatterDecor();
    // A few things to find right away, so the first seconds are never empty.
    state.items.push(spawnItem('coconut'), spawnItem('coconut'), spawnItem('wood'), spawnItem('fish'));
  }

  /**
   * Advance the world one fixed step. `move` is {x, y} in [-1, 1] each (0, 0
   * to stand still); `wantEat` / `wantBuild` are one-shot requests from the
   * input layer. `attract` is the title screen's idle mode: the island lives
   * (things spawn, boars wander) but nobody gets hungry, hurt or wins.
   * Returns an event bitmask for the frame.
   */
  function step(dt, move, wantEat, wantBuild, attract = false) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    state.dayTime += dt;
    if (attract) {
      // Loop the one day behind the title; no hunger, no harm, no win.
      if (state.dayTime >= DAY_SECONDS) state.dayTime -= DAY_SECONDS;
    } else {
      state.hunger = Math.max(0, state.hunger - HUNGER.drain * dt);
      if (state.hunger <= 0) {
        state.health = Math.max(0, state.health - HEALTH.starveDrain * dt);
        if (state.health <= 0) {
          state.over = true;
          state.won = false;
          return EVENT_OVER;
        }
      }
    }
    if (state.player.invuln > 0) state.player.invuln -= dt;

    // Day rollover: dawn of a new day, or the win after the last one.
    if (!attract && state.dayTime >= DAY_SECONDS) {
      state.dayTime -= DAY_SECONDS;
      state.day += 1;
      state.tiger = null;
      if (state.day > DAYS_TO_WIN) {
        state.over = true;
        state.won = true;
        state.score += SCORE.winBonus;
        return EVENT_OVER;
      }
      state.score += SCORE.dayBonus;
      addFloat(state.player.x, state.player.y - 30, `HARI ${state.day} — +${SCORE.dayBonus}`, '#ffd54f');
      events |= EVENT_DAY;
    }

    // Nightfall brings the tiger (never behind the title screen).
    if (!isNight()) {
      state.tiger = null;
      state.tigerAway = 0;
      state.tigerHunt = 0;
    } else if (!attract && !state.tiger) {
      state.tigerAway -= dt;
      if (state.tigerAway <= 0) spawnTiger();
    }

    // Move the player; wading through the pond is slow.
    const p = state.player;
    const len = Math.hypot(move.x, move.y);
    if (len > 0.01) {
      const speed = (inPond(p.x, p.y) ? PLAYER.speed * 0.55 : PLAYER.speed);
      p.x = clamp(p.x + (move.x / Math.max(1, len)) * speed * dt, 24, FIELD.width - 24);
      p.y = clamp(p.y + (move.y / Math.max(1, len)) * speed * dt, 24, FIELD.height - 24);
      if (Math.abs(move.x) > 0.1) p.facing = move.x > 0 ? 1 : -1;
    }

    if (wantEat) events |= tryEat();
    if (wantBuild) events |= tryBuild();

    // Spawning, one kind at a time, capped so the island never floods.
    for (const kind of ['coconut', 'fish', 'wood']) {
      state.spawnIn[kind] -= dt;
      const count = state.items.filter((it) => it.kind === kind).length;
      if (state.spawnIn[kind] <= 0 && count < SPAWN[kind].max) {
        state.items.push(spawnItem(kind));
        state.spawnIn[kind] = SPAWN[kind].interval * (0.7 + random() * 0.6);
      }
    }
    state.spawnIn.boar -= dt;
    if (state.spawnIn.boar <= 0 && state.boars.length < SPAWN.boar.max) {
      spawnBoar();
      state.spawnIn.boar = SPAWN.boar.interval * (0.8 + random() * 0.5);
    }

    // Pickups: walk over food or wood to pocket it.
    for (let i = state.items.length - 1; i >= 0; i -= 1) {
      const it = state.items[i];
      const r = FOOD[it.kind].radius + PLAYER.radius;
      if (dist(p.x, p.y, it.x, it.y) < r) {
        state.items.splice(i, 1);
        state.inv[it.kind] += 1;
        state.score += FOOD[it.kind].points;
        state.stats.gathered += 1;
        const label = it.kind === 'coconut' ? 'KELAPA +1' : it.kind === 'fish' ? 'IKAN +1' : 'KAYU +1';
        addFloat(it.x, it.y - 18, label, '#f5f2e7');
        events |= EVENT_PICKUP;
      }
    }

    // The boars roam, charge and rest; a touch hurts (not in attract mode).
    for (const b of state.boars) {
      stepBoar(b, dt);
      if (!attract && dist(p.x, p.y, b.x, b.y) < BOAR.radius + PLAYER.radius - 4) {
        events |= hurt(BOAR.damage, b.x, b.y);
        // Shove the boar back too, so one touch is not two.
        b.x = clamp(b.x + ((b.x - p.x) / Math.max(1, dist(p.x, p.y, b.x, b.y))) * 60, 24, FIELD.width - 24);
        b.y = clamp(b.y + ((b.y - p.y) / Math.max(1, dist(p.x, p.y, b.x, b.y))) * 60, 24, FIELD.height - 24);
        b.mode = 'rest';
        b.timer = BOAR.restTime;
      }
    }

    // The tiger hunts at night; a touch hurts more (not in attract mode).
    if (state.tiger) {
      stepTiger(dt);
      const t = state.tiger;
      if (!attract && t && dist(p.x, p.y, t.x, t.y) < TIGER.radius + PLAYER.radius - 4) {
        state.tigerHunt = 0;
        state.tigerCooldown = 2.5;
        events |= hurt(TIGER.damage, t.x, t.y);
        // Shove the tiger back too, so one touch is not two.
        const d = Math.max(1, dist(t.x, t.y, p.x, p.y));
        t.x = clamp(t.x + ((t.x - p.x) / d) * 120, 24, FIELD.width - 24);
        t.y = clamp(t.y + ((t.y - p.y) / d) * 120, 24, FIELD.height - 24);
      }
    }

    // Floating score text drifts up and fades.
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.y -= 26 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    return events;
  }

  reset();
  return { state, step, reset, isNight, inPond };
}

export { STEP };

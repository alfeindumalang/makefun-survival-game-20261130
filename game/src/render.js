// Everything the player sees: the island, the castaway, the animals, the
// campfires, the day/night sky and the HUD. Flat colours, thick outlines and
// big text, so every element reads at thumbnail size. No emoji anywhere —
// every icon is a drawn shape, because emoji render inconsistently in
// headless browsers and can vanish from a screenshot.
import {
  CAMPFIRE, DAY_SECONDS, DAYS_TO_WIN, FIELD, FONT, NIGHT_START, PALETTE,
} from './config.js';
import { POND } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const EAT_BTN = { x: 1000, y: 12, w: 128, h: 44 };
const BUILD_BTN = { x: 1140, y: 12, w: 128, h: 44 };

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  function circle(x, y, r, fill, stroke, width = 3) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function text(str, x, y, size, color, align = 'left', weight = 'bold') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function bar(x, y, w, h, frac, fill, edge) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.lineWidth = 2;
    ctx.strokeStyle = edge;
    ctx.strokeRect(x, y, w, h);
  }

  function nightAlpha(state) {
    const frac = state.dayTime / DAY_SECONDS;
    if (frac < NIGHT_START) return 0;
    const t = (frac - NIGHT_START) / (1 - NIGHT_START);
    return 0.55 * Math.min(1, t * 2);
  }

  function drawIsland(state) {
    // Sand beach around the edge, grass inside.
    ctx.fillStyle = PALETTE.sand;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.grass;
    ctx.beginPath();
    ctx.roundRect(46, 46, FIELD.width - 92, FIELD.height - 92, 40);
    ctx.fill();
    // Grass patches for texture.
    ctx.fillStyle = PALETTE.grassDark;
    for (const b of state.decor.bushes) {
      circle(b.x, b.y, b.r, PALETTE.grassDark, null);
    }
    // The pond.
    ctx.beginPath();
    ctx.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.pond;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.pondDeep;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(POND.x - 20, POND.y - 14, POND.rx * 0.55, POND.ry * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.pondDeep;
    ctx.fill();
    // Palm trees: trunk plus a star of leaves.
    for (const palm of state.decor.palms) {
      ctx.strokeStyle = PALETTE.palmTrunk;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(palm.x, palm.y + 16);
      ctx.lineTo(palm.x + 4, palm.y - 14);
      ctx.stroke();
      ctx.fillStyle = PALETTE.palmLeaf;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        ctx.beginPath();
        ctx.ellipse(palm.x + 4 + Math.cos(a) * 16, palm.y - 16 + Math.sin(a) * 10, 20, 7, a, 0, Math.PI * 2);
        ctx.fill();
      }
      circle(palm.x + 4, palm.y - 14, 6, '#5d4037', null);
    }
  }

  function drawItem(it, time) {
    const bob = Math.sin(time * 2 + it.bob) * 3;
    if (it.kind === 'coconut') {
      circle(it.x, it.y + bob, 13, PALETTE.coconut, '#4e2e12', 3);
      circle(it.x - 4, it.y + bob - 4, 4, '#a9713f', null);
    } else if (it.kind === 'fish') {
      ctx.save();
      ctx.translate(it.x, it.y + bob);
      ctx.fillStyle = PALETTE.fish;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(-20, -7);
      ctx.lineTo(-20, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#333';
      circle(5, -2, 1.8, '#333', null);
      ctx.restore();
    } else {
      // Wood: a short log with ringed ends.
      ctx.save();
      ctx.translate(it.x, it.y + bob);
      ctx.rotate(0.5);
      ctx.fillStyle = PALETTE.wood;
      ctx.fillRect(-14, -6, 28, 12);
      ctx.fillStyle = '#d7a860';
      circle(-14, 0, 6, '#d7a860', '#7a4a21', 2);
      ctx.restore();
    }
  }

  function drawFire(fire, time) {
    const flick = Math.sin(time * 9 + fire.x) * 3;
    // Warm light pool on the ground.
    const glow = ctx.createRadialGradient(fire.x, fire.y, 8, fire.x, fire.y, CAMPFIRE.radius * 0.75);
    glow.addColorStop(0, 'rgba(255, 176, 32, 0.35)');
    glow.addColorStop(1, 'rgba(255, 176, 32, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fire.x, fire.y, CAMPFIRE.radius * 0.75, 0, Math.PI * 2);
    ctx.fill();
    // Stone ring.
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      circle(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 14, 5, '#8d8d8d', '#555', 2);
    }
    // Flame: two teardrops, the inner one flickering.
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.moveTo(fire.x, fire.y - 26 - flick);
    ctx.quadraticCurveTo(fire.x + 13, fire.y - 4, fire.x, fire.y + 8);
    ctx.quadraticCurveTo(fire.x - 13, fire.y - 4, fire.x, fire.y - 26 - flick);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(fire.x, fire.y - 15 - flick);
    ctx.quadraticCurveTo(fire.x + 7, fire.y - 2, fire.x, fire.y + 6);
    ctx.quadraticCurveTo(fire.x - 7, fire.y - 2, fire.x, fire.y - 15 - flick);
    ctx.fill();
  }

  function drawBoar(b, time) {
    const wob = Math.sin(time * 6 + b.x) * 2;
    ctx.fillStyle = PALETTE.boar;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + wob, 22, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#4e342e';
    ctx.stroke();
    // Snout and tusks.
    circle(b.x + 18, b.y - 2 + wob, 8, '#8d6e63', '#4e342e', 2);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x + 22, b.y + 2 + wob);
    ctx.lineTo(b.x + 26, b.y - 3 + wob);
    ctx.stroke();
    // Bristly back.
    ctx.strokeStyle = '#3e2723';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - 16, b.y - 12 + wob);
    ctx.lineTo(b.x - 8, b.y - 18 + wob);
    ctx.lineTo(b.x, b.y - 13 + wob);
    ctx.stroke();
    if (b.mode === 'charge') {
      text('!', b.x, b.y - 34, 26, '#ff5252', 'center');
    }
  }

  function drawTiger(t, time) {
    const wob = Math.sin(time * 8 + t.x) * 2;
    ctx.fillStyle = PALETTE.tiger;
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + wob, 26, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.tigerStripe;
    ctx.stroke();
    // Stripes.
    ctx.strokeStyle = PALETTE.tigerStripe;
    ctx.lineWidth = 3;
    for (const off of [-14, -4, 6]) {
      ctx.beginPath();
      ctx.moveTo(t.x + off, t.y - 13 + wob);
      ctx.lineTo(t.x + off + 3, t.y + 12 + wob);
      ctx.stroke();
    }
    // Head, ears, eyes.
    circle(t.x + 24, t.y - 2 + wob, 11, PALETTE.tiger, PALETTE.tigerStripe, 2);
    circle(t.x + 18, t.y - 12 + wob, 4, PALETTE.tiger, PALETTE.tigerStripe, 2);
    circle(t.x + 28, t.y - 12 + wob, 4, PALETTE.tiger, PALETTE.tigerStripe, 2);
    circle(t.x + 27, t.y - 4 + wob, 2, '#fff', null);
    circle(t.x + 27, t.y - 4 + wob, 1, '#111', null);
    text('!', t.x, t.y - 36, 26, '#ff5252', 'center');
  }

  function drawPlayer(state, time) {
    const p = state.player;
    // Blink while invulnerable after a hit.
    if (p.invuln > 0 && Math.floor(time * 10) % 2 === 0) return;
    const bob = Math.sin(time * 7) * 1.5;
    // Straw hat.
    ctx.fillStyle = '#e6c25a';
    ctx.beginPath();
    ctx.moveTo(p.x - 20, p.y - 12 + bob);
    ctx.lineTo(p.x, p.y - 30 + bob);
    ctx.lineTo(p.x + 20, p.y - 12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#8d6e00';
    ctx.stroke();
    // Head and body.
    circle(p.x, p.y - 6 + bob, 11, '#f2c297', '#7a4a21', 3);
    circle(p.x, p.y + 12 + bob, 15, PALETTE.player, PALETTE.playerDark, 3);
    // Eyes look the way the player faces.
    circle(p.x + p.facing * 4, p.y - 8 + bob, 2, '#222', null);
  }

  function drawFloats(state) {
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 20, f.color, 'center');
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, screen) {
    // Top panel.
    ctx.fillStyle = 'rgba(18, 32, 20, 0.88)';
    ctx.fillRect(0, 0, FIELD.width, 68);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 68, FIELD.width, 3);

    text('NYAWA', 16, 22, 15, PALETTE.text);
    bar(90, 12, 170, 20, state.health / 100, state.health > 30 ? '#66bb6a' : '#ef5350', '#0d1f16');
    text('LAPAR', 16, 52, 15, PALETTE.text);
    bar(90, 42, 170, 20, state.hunger / 100, state.hunger > 30 ? '#ffa726' : '#ef5350', '#0d1f16');

    const night = state.dayTime / DAY_SECONDS >= NIGHT_START;
    text(`HARI ${Math.min(state.day, DAYS_TO_WIN)}/${DAYS_TO_WIN}`, 290, 24, 20, PALETTE.gold);
    text(night ? 'MALAM' : 'SIANG', 290, 52, 16, night ? '#90caf9' : '#ffe082');
    // Day progress: sun arc across a little track.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(420, 44, 150, 6);
    ctx.fillStyle = night ? '#90caf9' : '#ffd54f';
    ctx.fillRect(420, 44, 150 * (state.dayTime / DAY_SECONDS), 6);
    circle(420 + 150 * (state.dayTime / DAY_SECONDS), 47, 8, night ? '#90caf9' : '#ffd54f', null);

    text(`SKOR ${state.score}`, 600, 26, 22, PALETTE.text);
    text(`KELAPA ${state.inv.coconut}   IKAN ${state.inv.fish}   KAYU ${state.inv.wood}`, 600, 52, 16, PALETTE.muted);

    // Buttons: eat, and build a campfire.
    const canEat = state.inv.fish > 0 || state.inv.coconut > 0;
    const canBuild = state.inv.wood >= 3 && state.fires.length < 3;
    drawButton(EAT_BTN, 'MAKAN (E)', canEat);
    drawButton(BUILD_BTN, 'BANGUN API (B)', canBuild);
    if (screen === SCREEN_PLAY) {
      // A dark strip so the hint line reads over bright grass as well as sand.
      ctx.fillStyle = 'rgba(10, 20, 12, 0.55)';
      ctx.fillRect(0, 684, FIELD.width, 36);
      text('WASD / panah / klik: jalan   •   E: makan   •   B: bangun api (3 kayu)   •   P: jeda', 640, 702, 15, '#e8f0dc', 'center');
    }
  }

  function drawButton(btn, label, enabled) {
    ctx.fillStyle = enabled ? '#2e7d32' : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = enabled ? '#a5d6a7' : '#666';
    ctx.stroke();
    text(label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 15, enabled ? '#fff' : '#999', 'center');
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10, 25, 14, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('BERTAHAN DI', 640, 190, 44, PALETTE.gold, 'center');
    text('PULAU HARAPAN', 640, 250, 64, PALETTE.text, 'center');
    text('Kumpulkan kelapa, ikan, dan kayu. Bangun api unggun.', 640, 330, 22, PALETTE.text, 'center');
    text('Hindari babi hutan di siang hari dan harimau di malam hari.', 640, 362, 22, PALETTE.text, 'center');
    text('Bertahan 3 hari — jangan sampai lapar atau terluka!', 640, 394, 22, PALETTE.good, 'center');
    text('WASD / panah / klik untuk jalan  •  E makan  •  B bangun api  •  P jeda', 640, 460, 19, PALETTE.muted, 'center');
    text('Klik atau tekan Spasi untuk mulai', 640, 520, 24, PALETTE.gold, 'center');
    if (best > 0) text(`Skor terbaik: ${best}`, 640, 566, 18, PALETTE.muted, 'center');
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(10, 25, 14, 0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (state.won) {
      text('SELAMAT!', 640, 240, 64, PALETTE.gold, 'center');
      text('Kamu bertahan 3 hari di Pulau Harapan.', 640, 310, 24, PALETTE.text, 'center');
    } else {
      text('TIDAK BERTAHAN', 640, 240, 56, '#ff6b5e', 'center');
      text(state.health <= 0 ? 'Kesehatanmu habis di pulau ini.' : 'Perjalananmu berakhir di sini.', 640, 310, 24, PALETTE.text, 'center');
    }
    text(`Skor: ${state.score}   •   Terbaik: ${Math.max(best, state.score)}`, 640, 370, 24, PALETTE.text, 'center');
    text(`Terkumpul: ${state.stats.gathered}   •   Dimakan: ${state.stats.eaten}   •   Api dibangun: ${state.stats.built}`, 640, 410, 19, PALETTE.muted, 'center');
    text('Klik atau tekan Spasi untuk main lagi', 640, 480, 22, PALETTE.gold, 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 25, 14, 0.7)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('JEDA', 640, 330, 64, PALETTE.text, 'center');
    text('Tekan P atau klik untuk lanjut', 640, 400, 22, PALETTE.muted, 'center');
  }

  function draw(state, screen, best) {
    const time = state.time;
    drawIsland(state);
    for (const it of state.items) drawItem(it, time);
    for (const f of state.fires) drawFire(f, time);
    for (const b of state.boars) drawBoar(b, time);
    if (state.tiger) drawTiger(state.tiger, time);
    drawPlayer(state, time);
    drawFloats(state);

    // Night falls over everything; the fires keep glowing through it.
    const alpha = nightAlpha(state);
    if (alpha > 0 && screen !== SCREEN_TITLE) {
      ctx.fillStyle = `rgba(8, 16, 40, ${alpha})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      for (const f of state.fires) {
        const glow = ctx.createRadialGradient(f.x, f.y, 6, f.x, f.y, CAMPFIRE.radius);
        glow.addColorStop(0, 'rgba(255, 176, 32, 0.30)');
        glow.addColorStop(1, 'rgba(255, 176, 32, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(f.x, f.y, CAMPFIRE.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      // A pale moon in the corner.
      circle(1180, 120, 26, '#e8eaf6', '#b0bec5', 2);
      circle(1172, 114, 6, '#c5cae9', null);
      circle(1188, 126, 4, '#c5cae9', null);
    }

    drawHud(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  /** The HUD buttons, in field coordinates, for click hit-testing. */
  function buttonRects() {
    return { eat: EAT_BTN, build: BUILD_BTN };
  }

  return { draw, buttonRects };
}

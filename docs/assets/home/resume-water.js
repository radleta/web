import { Water } from './water.js';
import { Strokes } from './strokes.js';
import { flight } from './resume-flight.js';

const { smooth, mix } = Strokes;
const scene = document.querySelector('.book-scene');
const canvas = scene.querySelector('canvas');
const motion = document.getElementById('motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const printMedia = matchMedia('print');
const preference = 'rca.resume.paused';
const area = { x: 96, y: 256, width: 528, height: 288 };

// Cross-sections of the river in pop.svg, from the pool to the point of
// the last brushstroke. Each pair of banks rounds the bend at its own pace.
const banks = [
  [373, 331, 373, 335],
  [477, 318, 413, 341],
  [530, 315, 424, 344],
  [563, 333, 432, 349],
  [523, 356, 421, 356],
  [467, 369, 406, 359],
  [402, 381, 347, 372],
  [376, 388, 318, 382],
  [369, 396, 299, 399],
  [385, 401, 319, 415],
  [425, 406, 363, 425],
  [502, 413, 443, 432],
  [556, 419, 503, 435],
  [596, 429, 532, 438],
  [613, 446, 541, 442],
  [590, 463, 534, 448],
  [525, 479, 487, 459],
  [423, 491, 394, 472],
  [335, 497, 314, 482],
  [196, 515, 188, 504],
  [102, 541, 102, 541],
];

// Catmull-Rom interpolation keeps the direction of the reflections continuous.
function section(i, t) {
  const b = banks[i],
    c = banks[i + 1];
  const a = banks[i - 1] || b,
    d = banks[i + 2] || c;
  return b.map((x, k) => {
    const m = (c[k] - a[k]) / 2,
      n = (d[k] - x) / 2;
    return mix(x, c[k], t * t * (3 - 2 * t)) + t * (1 - t) * mix(m, -n, t);
  });
}

function* river(image, scale) {
  const size = image.width * image.height;
  const offset = new Uint32Array(size),
    alpha = new Uint8ClampedArray(size);
  const at = new Float32Array(size),
    across = new Float32Array(size);
  const nx = new Float32Array(size),
    ny = new Float32Array(size);
  let wet = 0,
    length = 0;
  let [x0, y0, x1, y1] = banks[0];
  // Map only the shaded pixels once. Measure the normal in the plane of
  // the water, before the book's perspective shortens the vertical axis.
  for (let i = 0; i < banks.length - 1; i++) {
    const steps = Math.ceil(3 * scale * Math.max(...banks[i].map((v, k) => Math.abs(v - banks[i + 1][k]))));
    for (let n = 1; n <= steps; n++) {
      const [a, b, c, d] = section(i, n / steps);
      const dx = (a + c - x0 - x1) * 0.5,
        dy = (b + d - y0 - y1) * 1.65;
      const distance = Math.hypot(dx, dy);
      length += distance;
      const samples = Math.ceil(2 * scale * Math.hypot(x1 - x0, y1 - y0));
      for (let m = 1; m < samples; m++) {
        const t = m / samples;
        const x = Math.floor((mix(x0, x1, t) - area.x) * scale);
        const y = Math.floor((mix(y0, y1, t) - area.y) * scale);
        const pixel = y * image.width + x;
        if (image.data[pixel * 4 + 3]) continue;
        // Sample the center of each pixel, especially in the narrow tail.
        const vx = mix(a - x0, c - x1, t),
          vy = mix(b - y0, d - y1, t);
        const px = (x + 0.5) / scale + area.x - x0,
          py = (y + 0.5) / scale + area.y - y0;
        const v = (vx * py - vy * px) / (vx * (y1 - y0) - vy * (x1 - x0));
        if (!(v > 0 && v < 1)) continue;
        image.data[pixel * 4 + 3] = 1;
        offset[wet] = pixel;
        at[wet] = length;
        across[wet] = 2 * v - 1;
        nx[wet] = -dy / distance;
        ny[wet] = dx / distance;
        alpha[wet] = 255 * smooth(8 * Math.min(v, 1 - v));
        wet++;
      }
      x0 = a;
      y0 = b;
      x1 = c;
      y1 = d;
    }
    yield;
  }
  for (let i = 0; i < wet; i++) {
    const u = (at[i] /= length);
    alpha[i] *= (0.43 + 0.24 * smooth(u * 2)) * smooth(10 * u) * smooth(12 * (1 - u));
  }
  const tint = new Uint8Array(wet).fill(255),
    occlusion = new Float32Array(wet);
  const paint = Water.create({ wet, offset, at, across, nx, ny, tint, occlusion });
  let opened = false;
  return (frame) => {
    paint(image.data, frame);
    if (opened) return;
    // The current reaches each bend in turn, then carries on uninterrupted.
    for (let i = 0; i < wet; i++) {
      image.data[4 * offset[i] + 3] = alpha[i] * smooth((frame.seconds - 0.18 - 1.9 * at[i]) / 0.85);
    }
    opened = frame.seconds >= 3;
  };
}

// Short highlights fan out and lengthen as the water drops under the bridge.
function falls(ctx, seconds) {
  const light = smooth(seconds / 0.7);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 15; i++) {
    const x = 294 + 11.5 * i + 2 * Math.sin(15 * i);
    const y = 274 - (x - 294) * 0.056;
    const run = (x - 347) * 0.19;
    const drop = 42 - 0.001 * (x - 357) ** 2;
    const t = (seconds * (0.81 + 0.13 * Math.sin(i * 7)) + i * 0.382) % 1;
    const u = t * t,
      v = Math.max(0, t - 0.24) ** 2;
    ctx.globalAlpha = light * 0.82 * Math.sin(t * Math.PI);
    ctx.beginPath();
    ctx.moveTo(x + run * v, y + drop * v);
    ctx.quadraticCurveTo(x + run * u - 3, y + drop * u, x + run * u, y + drop * u);
    ctx.quadraticCurveTo(x + run * u + 3, y + drop * u, x + run * v, y + drop * v);
    ctx.fill();
  }
}

function prepare() {
  const scale = scene.clientWidth * devicePixelRatio > 1050 ? 1.5 : 1;
  canvas.width = 840 * scale;
  canvas.height = Math.round(555 * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const image = ctx.createImageData(area.width * scale, area.height * scale);
  const setup = river(image, scale);
  const fly = flight(scene.querySelector('.pop-up'));
  let paint,
    seconds = 0;
  const frame = { travel: 0.22, seconds: 0, flowTime: Water.settled, energy: 0 };
  function repaint() {
    if (!paint || !frame.seconds) return;
    paint(frame);
    ctx.putImageData(image, area.x * scale, area.y * scale);
    falls(ctx, frame.seconds);
  }
  function advance(dt) {
    // Prepare the water over several frames. Pause stops setup as well.
    if (!paint) {
      const until = performance.now() + 4;
      do {
        paint = setup.next().value;
      } while (!paint && performance.now() < until);
      return;
    }
    if (!dt) return;
    seconds += dt;
    // A gentle push off the paper on first play, then a continuous circuit.
    fly(seconds - 0.9 * (1 - Math.max(0, 1 - seconds / 2.5) ** 2));
    // Let the plane bank smoothly between the more expensive water frames.
    const elapsed = seconds - frame.seconds;
    if (elapsed < 0.031) return;
    frame.seconds = seconds;
    const breath = Math.sin(0.81 * frame.seconds + 0.33 * Math.sin(0.31 * frame.seconds));
    frame.travel = (frame.travel + elapsed * (0.054 + 0.006 * breath)) % 1;
    repaint();
  }
  return { advance, repaint };
}

function start() {
  let paused = false;
  try {
    paused = Boolean(sessionStorage.getItem(preference));
  } catch {
    /* The control also works without tab storage. */
  }
  let playing = !paused && !reduced.matches;
  let visible = false,
    render,
    last,
    request;

  function tick(now) {
    const elapsed = last === undefined ? 0 : (now - last) / 1000;
    if (last === undefined || elapsed >= 0.015) {
      last = now;
      render.advance(Math.min(0.1, elapsed));
    }
    request = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(request);
    last = undefined;
    if (playing && visible && !document.hidden && !printMedia.matches) {
      render ??= prepare();
      request = requestAnimationFrame(tick);
    }
    motion.classList.toggle('paused', !playing);
    motion.title = playing ? 'Pause plane and water' : 'Play plane and water';
    motion.setAttribute('aria-label', motion.title);
  }

  motion.addEventListener('click', () => {
    paused = playing;
    playing = !playing;
    sync();
    try {
      if (paused) sessionStorage.setItem(preference, '1');
      else sessionStorage.removeItem(preference);
    } catch {
      /* Keep the current choice for this page. */
    }
  });
  reduced.addEventListener('change', () => {
    playing = !paused && !reduced.matches;
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  printMedia.addEventListener('change', sync);
  // The water can be paused mid-stream. Recolor just that frame without
  // advancing the plane or starting a second animation loop.
  Water.appearance.addEventListener('change', () => render?.repaint());
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(scene);
  sync();
  motion.hidden = false;
}

if (window.IntersectionObserver && canvas.getContext('2d')) start();

import { Strokes } from './strokes.js';
import { Water } from './water.js';
import { Paint } from './paint.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const { clamp, smooth, mix, closest } = Strokes;
const emblem = document.getElementById('emblem');
const ink = document.getElementById('ink');
const drawing = document.getElementById('drawing');
const light = document.getElementById('light');
const motion = document.getElementById('motion');
const veil = document.getElementById('veil');
const skip = document.getElementById('skip');
const label = emblem.getAttribute('aria-label');

// The pen stops before the first drop travels around the blue loop.
const duration = 3.44;
const rest = 0.42;
const pointer = { x: 0, y: 0, u: 0, v: 0, strength: 0 };
const target = { ...pointer };
let paint, renderer, stage, request;
let last = null;
// Let the browser locate a fragment before preparing an offscreen canvas.
let visible = !location.hash;
let playing = false;
let paused = false;
let seconds = duration;
// A return visit starts with completed ink. Brush in the current gently
// even when the page is reached through a bookmark or the back button.
let flowTime = -rest;
let spin = 0,
  travel = 0.22;
let charge = 0,
  energy = 0,
  idle = 0,
  tail = 0;
let pulses = [];

const arriving = () => !veil.hidden;

function box(node) {
  const { x, y, width: w, height: h } = node.getBoundingClientRect();
  return { x: x + w / 2, y: y + h / 2, w, h };
}

function finishOpening() {
  document.body.classList.remove('arriving', 'lifted');
  document.body.style.removeProperty('--offset');
  veil.hidden = skip.hidden = true;
  emblem.style.transform = '';
  if (document.activeElement === skip) document.querySelector('.mast a').focus({ preventScroll: true });
}

function enter() {
  if (!arriving()) return;
  seconds = duration;
  draw();
}

// The same canvas draws at the center, then rests above the welcome.
// Position and scale have zero velocity at both ends of the transition.
function place() {
  const { screen, end, peak } = stage;
  const t = clamp((seconds - 2.09) / 1.29);
  const settle = t * t * t * (10 + t * (6 * t - 15));
  const show = smooth((seconds - 2.4) / (duration - 2.4));
  const x = (screen.x - end.x) * (1 - settle),
    y = (screen.y - end.y) * (1 - settle);
  emblem.style.transform = `translate(${x}px,${y}px) scale(${mix(peak / end.w, 1, settle)})`;
  // The name rides up with the tail of the signature. This also keeps
  // the letters clear of the title during the long rise on a tall phone.
  const rise = Math.max(0, y) + Math.max(0, peak - end.w) * 0.18 * (1 - settle);
  document.body.style.setProperty('--offset', `translateY(${rise + 10 * (1 - show)}px)`);
  veil.style.opacity = 1 - show;
  const lifted = seconds > 2.67;
  document.body.classList.toggle('lifted', lifted);
  skip.style.opacity = 1 - smooth((seconds - 2.18) / 0.45);
  skip.hidden = lifted;
}

function fit() {
  emblem.style.transform = '';
  const end = box(emblem);
  const screen = { x: document.documentElement.clientWidth / 2, y: innerHeight / 2 };
  const peak = Math.min(755, innerWidth * (innerWidth < 695 ? 0.865 : 0.61), innerHeight * 1.36);
  stage = { screen, end, peak };
  emblem.style.setProperty('--bloom', Math.max(4, end.w * 0.018) + 'px');
  if (arriving()) place();
}

function draw() {
  if (arriving()) {
    if (seconds >= duration) finishOpening();
    else place();
  }
  renderer({ seconds, flowTime, spin, travel, energy, pulses, pointer });
}

function advance(dt) {
  seconds += dt;
  const step = 1 - Math.exp(-dt / 0.115);
  for (const key in pointer) pointer[key] = mix(pointer[key], target[key], step);
  if (charge) {
    idle += dt;
    for (const p of pulses) p.age += dt;
    pulses = pulses.filter((p) => p.age < 2.27);
    const decay = idle - (0.63 + charge * 1.01);
    if (decay < 0) {
      energy = mix(energy, charge, 1 - Math.exp(-dt / 0.137));
      tail = energy;
    } else {
      const t = clamp(decay / (1.95 + 3.21 * charge));
      energy = tail * (1 - smooth(t));
      if (t === 1) {
        charge = energy = spin = 0;
        pulses = [];
      }
    }
    spin += dt * 3.95 * energy ** 1.15;
  }
  const flowing = Math.min(dt, Math.max(0, seconds - duration));
  flowTime += flowing * (1 + energy * 3);
  const breath = Math.sin(0.81 * seconds + 0.33 * Math.sin(0.31 * seconds));
  const pace = 0.054 + 0.006 * breath + 0.227 * energy;
  travel = (travel + flowing * pace) % 1;
}
function animate(now) {
  request = undefined;
  if (!playing || document.hidden || (!visible && !arriving())) {
    last = null;
    return;
  }
  const dt = last === null ? 0 : (now - last) * 0.001;
  const active =
    charge ||
    arriving() ||
    flowTime < Water.settled ||
    Math.abs(target.strength - pointer.strength) > 0.01 ||
    (pointer.strength > 0.01 && Math.hypot(target.x - pointer.x, target.y - pointer.y) > 0.4);
  if (last === null || dt >= (active ? 0.014 : 0.031)) {
    last = now;
    advance(Math.min(dt, 0.1));
    draw();
  }
  schedule();
}
function schedule() {
  if (playing && !document.hidden && (visible || arriving())) {
    if (request === undefined) request = requestAnimationFrame(animate);
  } else {
    if (request !== undefined) cancelAnimationFrame(request);
    last = null;
    request = undefined;
  }
}
function position(event) {
  const b = box(emblem);
  const u = (2 * (event.clientX - b.x)) / b.w,
    v = (2 * (event.clientY - b.y)) / b.h;
  return { u, v, x: (u + 1) * 126, y: (v + 1) * 51.5 };
}
function release() {
  target.strength = 0;
}
function track(event) {
  if (
    !playing ||
    !visible ||
    arriving() ||
    flowTime < 0 ||
    event.pointerType === 'touch' ||
    !event.isPrimary
  )
    return;
  const p = position(event);
  const strength = 1 - smooth((Math.hypot(p.u, p.v * 0.67) - 0.72) / 0.98);
  if (!strength || motion.contains(event.target)) {
    release();
    return;
  }
  Object.assign(target, p, { strength });
  if (pointer.strength < 0.01) Object.assign(pointer, p);
}

function play(on) {
  if (renderer === null) return; // Keep the SVG fallback after a canvas error.
  if (!on) enter();
  if (visible && (!paint || (on && !renderer))) {
    try {
      paint ??= Paint.prepare(ink, drawing, light);
      if (on) {
        renderer = paint.animate();
        draw();
      } else {
        paint.still();
      }
      // Pause freezes the displayed frame, including an in-progress ripple.
      document.body.classList.add('moving');
    } catch (error) {
      // Canvas may exist but still deny pixel reads. Leave the SVG and links available.
      finishOpening();
      document.body.classList.remove('moving');
      renderer = null;
      playing = false;
      motion.hidden = true;
      console.warn('Cannot animate the signature', error);
      return;
    }
  }
  playing = on;
  motion.hidden = playing && !renderer;
  motion.classList.toggle('paused', !playing);
  motion.title = playing ? 'Pause signature motion' : 'Play signature motion';
  motion.setAttribute('aria-label', motion.title);
  emblem.disabled = !playing || !renderer;
  emblem.setAttribute('aria-label', emblem.disabled ? label : 'Send a ripple through the RCA signature');
  schedule();
}

function start() {
  try {
    paused = Boolean(sessionStorage.getItem('rca.paused'));
  } catch {
    /* Storage is optional. */
  }
  const run = !paused && !reduced.matches;
  if (run && !location.hash && !scrollY && root.classList.contains('preparing')) {
    document.body.classList.add('arriving');
    seconds = 0.058;
    veil.hidden = skip.hidden = false;
  }
  fit();
  play(run);

  // Native button activation handles tap, click, Enter and Space once.
  emblem.addEventListener('click', (event) => {
    if (!playing) return;
    enter();
    flowTime = Math.max(0, flowTime);
    const hit = event.detail ? position(event) : { x: 85, y: 41 };
    charge = Math.min(1, energy + 0.225 + (idle < 0.52 ? Math.max(0, charge - energy) : 0));
    idle = 0;
    pulses.push({ ...closest(hit.x, hit.y), age: 0 });
    if (pulses.length > 6) pulses.shift();
    schedule();
  });
  motion.addEventListener('click', () => {
    paused = playing;
    play(!playing);
    try {
      if (paused) sessionStorage.setItem('rca.paused', '1');
      else sessionStorage.removeItem('rca.paused');
    } catch {
      /* Remember the choice for this page when storage is unavailable. */
    }
  });
  // Repaint even a frozen ripple. Leave an uninitialized or unavailable
  // canvas alone so the CSS-colored SVG continues to cover those cases.
  Water.appearance.addEventListener('change', () => {
    if (renderer) draw();
    else if (paint && renderer !== null) paint.still();
  });
  reduced.addEventListener('change', () => play(!reduced.matches && !paused));
  window.addEventListener('pointermove', track, { passive: true });
  root.addEventListener('pointerleave', release);
  window.addEventListener('blur', release);

  skip.addEventListener('click', enter);
  veil.addEventListener('click', enter);
  for (const type of ['wheel', 'touchmove', 'hashchange', 'pagehide']) {
    window.addEventListener(type, enter, { passive: true });
  }
  window.addEventListener(
    'scroll',
    () => {
      release();
      if (scrollY) enter();
    },
    { passive: true },
  );
  document.addEventListener('focusin', (event) => {
    if (event.target !== skip) enter();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab' || event.key === 'Escape') enter();
  });
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !renderer) play(playing);
    else schedule();
  }).observe(emblem);
  window.addEventListener('resize', fit);
}

try {
  if (
    window.Path2D &&
    window.IntersectionObserver &&
    drawing.getContext('2d') &&
    light.getContext('2d', { willReadFrequently: true })
  )
    start();
} finally {
  root.classList.remove('preparing');
}

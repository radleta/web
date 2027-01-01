import { Strokes } from './strokes.js';

// Seeded noise carried through the curves of the blue ink.
const Grain = (() => {
  const lattice = new Float32Array(256 * 256);
  let seed = 182929;
  for (let i = 0; i < lattice.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    lattice[i] = seed / 2147483648 - 1;
  }
  function noise(x, y, period = 256) {
    const i = Math.floor(x),
      j = Math.floor(y);
    x -= i;
    y -= j;
    x *= x * (3 - 2 * x);
    y *= y * (3 - 2 * y);
    const a = i & (period - 1),
      b = (i + 1) & (period - 1),
      c = (j & 255) << 8,
      d = ((j + 1) & 255) << 8;
    const v = lattice[a + c] * (1 - x) + lattice[b + c] * x;
    return v + (lattice[a + d] * (1 - x) + lattice[b + d] * x - v) * y;
  }
  return { noise };
})();

// Map sky and caustics onto a rounded stream inside the cobalt stroke.
export const Water = (() => {
  const { sin, cos, abs, min, max, exp, sqrt, floor, PI } = Math;
  const { smooth: ease, mix } = Strokes;
  const { noise } = Grain;
  const count = 1024;
  const cobalt = [
    [5, 39, 107],
    [7, 49, 139],
    [9, 62, 164],
    [15, 76, 187],
    [24, 87, 200],
    [33, 110, 218],
    [65, 147, 232],
    [130, 193, 248],
    [213, 238, 255],
  ];
  const charge = [
    [1, 41, 145],
    [0, 58, 191],
    [0, 78, 232],
    [0, 105, 248],
    [0, 139, 255],
    [4, 174, 255],
    [29, 208, 255],
    [118, 236, 255],
    [236, 254, 255],
  ];
  // Painting happens in pixels. Both pages sample the same colors once
  // per frame and keep the light map and motion clock across mode changes.
  const appearance = matchMedia('screen and (prefers-color-scheme: dark)');
  const porcelain = { pen: [21, 32, 44], stream: cobalt, charge };
  const midnight = {
    pen: [252, 252, 250],
    stream: [
      [20, 69, 135],
      [32, 88, 165],
      [49, 116, 202],
      [84, 150, 237],
      [131, 182, 255],
      [151, 201, 255],
      [173, 220, 255],
      [191, 235, 255],
      [240, 253, 255],
    ],
    charge: [
      [22, 89, 171],
      [25, 122, 211],
      [42, 162, 247],
      [90, 194, 255],
      [134, 219, 255],
      [168, 234, 255],
      [196, 244, 255],
      [224, 252, 255],
      [250, 255, 255],
    ],
  };
  const inks = () => (appearance.matches ? midnight : porcelain);
  const band = (value, r) => exp(-((value / r) ** 2));
  function put(out, o, colors, q, a, pen) {
    out[o] = pen[0] + (colors[q] - pen[0]) * a;
    out[o + 1] = pen[1] + (colors[q + 1] - pen[1]) * a;
    out[o + 2] = pen[2] + (colors[q + 2] - pen[2]) * a;
  }
  function dry(out, o, tint, ink) {
    put(out, o, ink.stream[4], 0, tint, ink.pen);
  }
  function palette(table, source, target, gain) {
    for (let i = 0; i < 256; i++) {
      const v = i < 128 ? i / 32 : 4 + ((i - 128) * 4) / 127,
        k = min(7, v | 0),
        f = v - k;
      table[i * 4 + 3] = 255;
      for (let j = 0; j < 3; j++) {
        table[i * 4 + j] = mix(
          mix(source[k][j], source[k + 1][j], f),
          mix(target[k][j], target[k + 1][j], f),
          gain,
        );
      }
    }
  }

  // Project the sky, the light source and the darker edge of the studio
  // onto a hemisphere. Water bends the light toward the lower rim.
  function* lighting() {
    const values = new Float32Array(512 * 512);
    for (let j = 0; j < 512; j++) {
      for (let i = 0; i < 512; i++) {
        const x = (i - 255.5) / 256,
          y = (j - 255.5) / 256;
        const r = min(1, sqrt(x * x + y * y)),
          z = sqrt(1 - r * r);
        const sun = -x * 0.44 - y * 0.897,
          side = x * 0.897 - y * 0.44;
        const reflected = 2 * sun * z,
          across = 2 * side * z;
        const face = 0.555 - 0.115 * sun - 0.083 * side - 0.196 * r * r;
        const pool =
          -0.245 * band(r - 0.615 + 0.16 * sun, 0.128) + 0.2 * band(r - 0.757 - 0.096 * side, 0.079);
        const rim = -0.36 * band(r - 0.914, 0.045) + 0.46 * band(r - 0.972, 0.018);
        const spec =
          0.74 * band(reflected - 0.825, 0.069) * ease((z - 0.43) * 5) +
          0.59 * band(across + 0.843, 0.072) * ease((sun + 0.39) * 4) +
          0.6 * band(sun - 0.32, 0.036) * band(side + 0.24, 0.31);
        const caustic =
          0.29 * band(sun + 0.695 + 0.15 * side, 0.107) +
          0.24 * band(sun + 0.387, 0.046) * ease(1.1 + across);
        const sky =
          0.18 * band(sun + 0.015 + 0.18 * side, 0.182) -
          0.263 * band(sun - 0.1, 0.066) * ease((0.52 - side) * 2);
        values[(j << 9) + i] = face + pool + rim + spec + caustic + sky;
      }
      yield;
    }
    return values;
  }

  function* surface() {
    const map = new Float32Array((count + 1) * 2 * 129);
    for (let x = 0; x < count; x++) {
      const u = x / count;
      for (let y = 0; y < 129; y++) {
        const v = (y - 64) / 54,
          index = (x + y * (count + 1)) * 2;
        const wave =
          0.44 * noise(8 * u, 1.5 * v + 12, 8) +
          0.27 * noise(32 * u, v * 3.4, 32) +
          0.14 * noise(64 * u, v * 5.5 + 29, 64);
        const a = v + wave;
        const b =
          0.33 * noise(u * 16, a * 3 + 61, 16) +
          0.19 * noise(u * 32, a * 6 + 26, 32) +
          0.084 * noise(u * 128, v * 10, 128) +
          0.038 * noise(u * 128, a * 17, 128);
        map[index] = wave + b + 0.21 * noise(u * 32, a * 2.9 + 2.8, 32);
        map[index + 1] =
          0.62 * noise(u * 16, v * 2 + wave, 16) +
          0.28 * noise(u * 64, v * 4 + 12, 64) +
          0.24 * noise(u * 128, a * 9 + 70, 128) +
          0.102 * noise(u * 128, v * 12 + wave, 128);
      }
      yield;
    }
    // Duplicate the first texel at the far end for bilinear sampling
    // across the wrap. We never blend into a neighboring row.
    for (let y = 0; y < 129; y++) {
      const k = y * (count + 1) * 2;
      map[k + count * 2] = map[k];
      map[k + count * 2 + 1] = map[k + 1];
    }
    return map;
  }

  // Distance follows the written curve from the tip of c to the return
  // beneath the diagonal. Integrating a smooth speed change keeps the tip
  // in motion as the water slows to its regular circulation.
  const settled = 5.55;
  const integral = (t) => t * t * t * (1 - t / 2);
  function reach(t) {
    if (t <= 0) return -1;
    const pickup = min(1, t / 0.55),
      release = min(1, max(0, t - 3.56) / 1.68);
    const stride = 0.047 * t + 0.198 * (0.55 * integral(pickup) + max(0, t - 0.55));
    return stride - 0.019 - 0.191 * (1.68 * integral(release) + max(0, t - 5.24));
  }
  // The middle of the stream moves first. The ink catches on each bank,
  // leaving narrow, irregular bristle marks at the leading edge.
  function brush(at, across, wet) {
    const contact = new Float32Array(wet);
    for (let i = 0; i < wet; i++) {
      const u = at[i],
        v = across[i];
      const bristles = 0.006 * noise(4.8 * v + 12, u * 9 + 3) + 0.003 * noise(17 * v, u * 14 + 19);
      contact[i] = u + 0.033 * v * v + 0.008 * v + 0.007 * sin(3.1 * v + u * 28) + bristles;
    }
    return contact;
  }

  function create(plate) {
    const { wet, offset, at, across, nx, ny, tint, occlusion } = plate;
    const contact = brush(at, across, wet);
    const colors = new Uint8ClampedArray(1024);
    // Prepare the reflections a few rows at a time while the pen is moving.
    // This shares the animation clock, so pausing also pauses the setup work.
    let light, map;
    function* prepare() {
      light = yield* lighting();
      map = yield* surface();
    }
    const rows = prepare();
    const along = new Float32Array(count),
      bend = new Float32Array(count),
      shine = new Float32Array(count),
      current = new Float32Array(count);
    const stride = 2 * (count + 1);
    function paint(out, frame, ink = inks()) {
      if (!map) {
        const until = performance.now() + 5;
        while (performance.now() < until && !map) rows.next();
      }
      const { energy, travel, seconds, flowTime } = frame;
      const filling = flowTime < settled;
      const front = filling ? reach(flowTime) : 2;
      const breath = sin(0.81 * seconds + 0.33 * sin(0.31 * seconds));
      const turbulence = 1.1 + energy * 0.39 + 0.035 * breath;
      palette(colors, ink.stream, ink.charge, energy);
      // No phase of the light map is visible on the dry signature.
      if (!map || flowTime <= 0) {
        for (let i = 0; i < wet; i++) put(out, offset[i] * 4, colors, 128 << 2, tint[i] / 255, ink.pen);
        return;
      }
      const phase = 2 * PI * travel;
      // Long waves carry the directional glint. Smaller folds in the surface
      // move at different speeds, like water sliding around a bend.
      for (let i = 0; i < count; i++) {
        const u = i / count,
          angle = u * 2 * PI;
        const swell = sin((angle - phase) * 3 + 0.28 * sin(seconds * 1.7 + angle));
        // Broad passing light carries across the virtual gap in the loop.
        // The cross-section curls inward ahead of each crest.
        const direction = angle - phase;
        const crest = 0.5 + 0.5 * cos(2 * direction + 0.36 * sin(direction + seconds * 0.48));
        current[i] = crest ** 5;
        const curl = sin(7 * angle - 5 * phase - seconds * 0.49);
        along[i] = count * (u - travel) + 8 + 0.75 * curl + 2.8 * swell;
        bend[i] = 0.064 * swell + 0.028 * curl + 0.047 * sin(2 * direction);
        shine[i] = 0.067 * swell + 0.047 * curl + 0.031 * sin(2 * angle + seconds * 0.91);
      }
      for (let i = 0; i < wet; i++) {
        const gap = front - contact[i];
        const o = offset[i] * 4;
        if (gap <= -0.005) {
          put(out, o, colors, 128 << 2, tint[i] / 255, ink.pen);
          continue;
        }
        const t = at[i] * count,
          k = floor(t) & (count - 1);
        const v = across[i],
          z = max(0, 1 - v * v);
        const u = along[k] + (t - floor(t)) + v * 6.2 + z * 11.5;
        const x = u - floor(u),
          y = 64 + v * 54;
        const row = y | 0,
          fy = y - row;
        const j = row * stride + ((floor(u) & (count - 1)) << 1);
        const a = map[j] + (map[j + 2] - map[j]) * x;
        const b = map[j + stride] + (map[j + stride + 2] - map[j + stride]) * x;
        const c = map[j + 1] + (map[j + 3] - map[j + 1]) * x;
        const d = map[j + stride + 1] + (map[j + stride + 3] - map[j + stride + 1]) * x;
        const wave = a + (b - a) * fy,
          slip = c + (d - c) * fy;
        const normal = v * 0.94 + z * (0.302 * wave + 0.063 * slip + bend[k]) * turbulence;
        const tangent = (0.27 * slip + 0.13 * wave) * z * turbulence;
        const l = (256 + 255 * (nx[i] * normal - ny[i] * tangent)) | 0;
        const r = (256 + 255 * (ny[i] * normal + nx[i] * tangent)) | 0;
        const shade = light[min(511, max(0, l)) + (min(511, max(0, r)) << 9)];
        const refraction = current[k] * z * (0.18 + wave * 0.135 - 0.1 * normal);
        const value =
          shade + shine[k] + 0.15 * slip + 0.065 * wave + (refraction - 0.036) * (1 - 0.45 * energy);
        // A bright meniscus and its narrow shadow curl over the cobalt.
        // Behind this brush the same water keeps moving without a restart.
        let depth = 1,
          lip = 0;
        if (gap < 0.12) {
          depth = ease((gap + 0.005) / 0.042);
          const rim = gap + 0.004 * slip;
          lip =
            (0.32 + 0.17 * wave) * band(rim - 0.007, 0.007) -
            0.22 * band(rim - 0.018, 0.009) +
            (0.12 + 0.28 * slip) * z * band(rim - 0.034, 0.022);
        }
        const tone = 0.5 + depth * (value - 0.5) * (0.86 + energy * 0.2 + 0.028 * breath) + lip;
        const q = min(255, max(0, (128 + (tone - 0.5) * 255) | 0)) << 2;
        put(out, o, colors, q, (tint[i] / 255) * (1 - depth * occlusion[i]), ink.pen);
      }
    }
    return paint;
  }
  return { create, settled, dry, inks, appearance };
})();

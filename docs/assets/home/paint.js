import { Strokes } from './strokes.js';
import { Water } from './water.js';

export const Paint = (() => {
  const { ceil, min, max, floor, sin, cos, exp, tanh, round } = Math;
  const { clamp, smooth, margin } = Strokes;

  // A tap launches an expanding wave from the nearest bit of ink. Sampling
  // this field backwards keeps neighboring strands together as the wave passes.
  function displacement(plate) {
    const { w, h, dpi, offset } = plate;
    const step = 3 * dpi,
      cols = ceil(w / step) + 1,
      rows = ceil(h / step) + 1;
    const dx = new Float32Array(cols * rows),
      dy = new Float32Array(cols * rows);
    const used = new Uint8Array(cols * rows);
    for (let i = 0; i < offset.length; i++) {
      const x = offset[i] % w,
        y = (offset[i] / w) | 0;
      used[((x / step) | 0) + ((y / step) | 0) * cols] = 1;
    }
    function field(frame) {
      const { pointer, pulses, energy, seconds, spin } = frame;
      const turn = spin + 0.93 * seconds,
        amp = energy ** 1.4;
      const yaw = clamp(pointer.u, -1, 1) * pointer.strength;
      const pitch = clamp(pointer.v, -1, 1) * pointer.strength;
      for (let i = 0, k = 0; i < rows; i++) {
        const y = 3 * i - margin;
        for (let j = 0; j < cols; j++, k++) {
          const x = 3 * j - margin;
          const u = pointer.x - x,
            v = pointer.y - y;
          const pull = 0.118 * pointer.strength * max(0, 1 - (u * u + v * v) / 5200) ** 2;
          let ax = (1.9 + 0.018 * (y - 51.5)) * yaw + u * pull;
          let ay = 1.67 * pitch + 0.011 * (x - 126) * pitch + v * pull;
          let rx = 0,
            ry = 0;
          for (const p of pulses) {
            const a = x - p.x,
              b = y - p.y,
              r = Math.sqrt(16 + a * a + b * b),
              q = r - p.front;
            if (q > 56 || q < -62) continue;
            const wave = (p.gain * cos(0.101 * q) * exp(-(q * q) / 840)) / r;
            rx += wave * (a + 0.18 * b);
            ry += wave * (b - 0.18 * a);
          }
          ax += 7.5 * tanh(rx / 7.5);
          ay += 7.5 * tanh(ry / 7.5);
          if (amp) {
            // The two lobes circulate in opposite directions. A soft falloff
            // at the join and the tips leaves the crossed strokes legible.
            const side = tanh((x - 132) * 0.053);
            const wind = (x - 128) * 0.054 + (y - 50) * 0.024 * side;
            const envelope = 0.43 + 0.57 * exp(-(((x - 132) / 77) ** 4));
            const f = amp * envelope;
            ax +=
              f *
              (3.25 * sin(wind - turn) +
                1.2 * cos(turn * 1.8 + y * 0.06) +
                0.066 * (y - 50) * cos(turn + side) * side);
            ay +=
              f *
              (3.85 * cos(wind - turn) +
                1.72 * sin(2 * wind - turn * 1.73) +
                0.045 * (x - 132) * sin(turn * 0.91));
          }
          dx[k] = -dpi * ax;
          dy[k] = -dpi * ay;
        }
      }
    }
    function warp(input, output, frame) {
      for (const p of frame.pulses) {
        p.front = p.age * 118;
        p.gain = 6.45 * smooth(p.age / 0.093) * exp(-p.age * 1.28) * (1 - smooth((p.age - 1.52) / 0.75));
      }
      field(frame);
      output.fill(0);
      // Sample only cells that can touch the original. A transparent border
      // gives the outermost tips room to flex without being cropped.
      for (let by = 0, j = 0; by < h; by += step, j++) {
        for (let bx = 0, i = 0; bx < w; bx += step, i++) {
          const k = i + j * cols,
            endX = min(w, bx + step),
            endY = min(h, by + step);
          const a = dx[k],
            b = dx[k + 1],
            c = dx[k + cols],
            d = dx[k + cols + 1];
          const e = dy[k],
            f = dy[k + 1],
            g = dy[k + cols],
            l = dy[k + cols + 1];
          const top = max(0, floor((by + min(e, f, g, l) - 1) / step));
          const left = max(0, floor((bx + min(a, b, c, d) - 1) / step));
          const bottom = min(rows - 1, floor((endY + max(e, f, g, l) + 1) / step));
          const right = min(cols - 1, floor((endX + max(a, b, c, d) + 1) / step));
          let test = 0;
          for (let n = top; n <= bottom && !test; n++)
            for (let t = left; t <= right; t++) test |= used[n * cols + t];
          if (!test) continue;
          for (let y = by; y < endY; y++) {
            const u = (y - by) / step;
            const x0 = a + (c - a) * u,
              y0 = e + (g - e) * u;
            const du = 1 + (b + (d - b) * u - x0) / step,
              dv = (f + (l - f) * u - y0) / step;
            let sx = bx + x0,
              sy = y + y0;
            for (let x = bx, r = 4 * (y * w + x); x < endX; x++, r += 4, sx += du, sy += dv) {
              if (sx < 0 || sy < 0 || sx >= w - 1 || sy >= h - 1) continue;
              const xi = sx | 0,
                yi = sy | 0;
              const ix = sx - xi,
                iy = sy - yi,
                p = (yi * w + xi) * 4,
                q = p + w * 4;
              if (!(input[p + 3] | input[p + 7] | input[q + 3] | input[q + 7])) continue;
              // Interpolate premultiplied colors to preserve the dry hairs.
              const w0 = input[p + 3] * (1 - ix) * (1 - iy),
                w1 = input[p + 7] * ix * (1 - iy);
              const w2 = input[q + 3] * (1 - ix) * iy,
                w3 = input[q + 7] * ix * iy;
              const alpha = w0 + w1 + w2 + w3;
              if (alpha < 0.5) continue;
              output[r + 3] = alpha;
              for (let z = 0; z < 3; z++)
                output[r + z] =
                  (w0 * input[p + z] +
                    w1 * input[p + 4 + z] +
                    w2 * input[q + z] +
                    w3 * input[q + 4 + z]) /
                  alpha;
            }
          }
        }
      }
    }
    return warp;
  }

  // Use the same pixel grid for the first still frame and the water. Only
  // trace the brush and build the reflections when playback actually starts.
  function prepare(svg, canvas, light) {
    const dpi = window.innerWidth < 520 ? 3 : window.innerWidth > 1640 ? 5 : 4;
    canvas.width = Strokes.width * dpi;
    canvas.height = Strokes.height * dpi;
    function still() {
      const { ink, stemData } = Strokes.masks(svg, dpi);
      const pixels = ink.data;
      const colors = Water.inks();
      for (let i = 0; i < pixels.length; i += 4) {
        const alpha = pixels[i + 3],
          over = stemData[i + 3];
        if (!alpha && !over) continue;
        // The stem is the last stroke, above the blue return.
        const under = alpha * (1 - over / 255);
        pixels[i + 3] = floor(under + over);
        if (over) pixels[i] = (255 * under) / (under + over);
        Water.dry(pixels, i, pixels[i] / 255, colors);
      }
      canvas.getContext('2d').putImageData(ink, 0, 0);
    }
    return { still, animate: () => create(svg, canvas, light, dpi) };
  }

  function create(svg, canvas, light, dpi) {
    const ctx = canvas.getContext('2d'),
      glow = light.getContext('2d', { willReadFrequently: true });
    if (!ctx || !glow) return;
    const plate = Strokes.plate(svg, dpi);
    const { w, h, count, offset, time, opacity } = plate;
    light.width = round(w / 7);
    light.height = round(h / 7);
    const still = ctx.createImageData(w, h),
      bent = ctx.createImageData(w, h);
    const water = Water.create(plate),
      warp = displacement(plate);
    const src = still.data;
    let previousInks;
    function bloom(energy) {
      if (energy < 0.035) {
        light.style.opacity = 0;
        return;
      }
      const { width, height } = light;
      glow.clearRect(0, 0, width, height);
      glow.drawImage(canvas, 0, 0, width, height);
      const sample = glow.getImageData(0, 0, width, height),
        rgba = sample.data;
      for (let i = 0; i < rgba.length; i += 4) {
        rgba[i + 3] *= smooth((rgba[i + 2] - rgba[i] - 26) / 69);
        rgba[i] = 12;
        rgba[i + 1] = 162;
        rgba[i + 2] = 255;
      }
      glow.putImageData(sample, 0, 0);
      light.style.opacity = 0.59 * energy ** 1.6;
    }
    let written = false;
    return (frame) => {
      const { seconds, energy, pointer, pulses } = frame;
      const colors = Water.inks();
      if (previousInks !== colors) {
        // The pen pixels remain in the backing image between water frames.
        for (let i = 0; i < count; i++) Water.dry(src, offset[i] * 4, 0, colors);
        previousInks = colors;
      }
      if (!written || seconds < 2.24) {
        plate.prepare(seconds);
        for (let i = 0; i < count; i++) {
          const alpha = opacity[i] * smooth((seconds * 1000 - time[i]) / 16);
          src[offset[i] * 4 + 3] = alpha;
        }
        written = seconds >= 2.24;
      }
      water(src, frame, colors);
      if (energy > 0.001 || pulses.length || pointer.strength > 0.001) {
        warp(src, bent.data, frame);
        ctx.putImageData(bent, 0, 0);
      } else ctx.putImageData(still, 0, 0);
      bloom(energy);
    };
  }
  return { prepare };
})();

// The guides give each point in the original drawing a writing time and
// direction. Only the 22 filled outlines in #ink determine where there is ink.
export const Strokes = (() => {
  const { min, max, hypot, round, abs, sin, cos, ceil, floor } = Math;
  const clamp = (t, a = 0, b = 1) => min(b, max(a, t));
  const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
  const mix = (a, b, f) => a + (b - a) * f;
  const margin = 16,
    width = 252 + margin * 2,
    height = 103 + margin * 2;

  // x, y, brush radius, time in milliseconds. The r lifts at its foot, then
  // climbs back into the shoulder. The pen lifts again before the a's stem.
  const guides = [
    [
      [2, 52, 1, 0],
      [11, 42, 2.1, 40],
      [26, 29, 4.2, 91],
      [38.6, 22.4, 6, 147],
      [38.5, 32, 6.6, 183],
      [28, 53, 7, 235],
      [16.5, 77, 6.8, 301],
      [13, 88, 3.8, 353],
      [22.5, 71, 5, 418],
      [40, 46.5, 5, 476],
      [59, 26.4, 6.8, 540],
      [75, 16.5, 7, 589],
      [84, 14, 4, 627],
    ],
    [
      [105, 46, 2, 701],
      [115, 37.4, 5.3, 746],
      [121.4, 26.2, 6.3, 794],
      [115, 20.3, 4.8, 832],
      [100, 22.7, 4.7, 870],
      [84, 33.2, 6.7, 913],
      [70.5, 48.8, 7.7, 954],
      [65.2, 65, 7.6, 1001],
      [69.8, 77.5, 6.4, 1046],
      [80, 82.7, 4.2, 1082],
      [103.5, 76, 3.2, 1130],
      [130.5, 52.7, 1.7, 1182],
      [149, 35.6, 4.1, 1240],
      [168, 20.3, 5.8, 1293],
      [188, 13.5, 4.7, 1342],
      [201.5, 15.5, 4, 1387],
      [206.5, 23.1, 3.5, 1430],
      [203.1, 34, 3.8, 1465],
      [197.3, 44.3, 5.2, 1504],
      [185.8, 57.8, 5.9, 1550],
      [170.9, 69.2, 5.9, 1597],
      [156.5, 73.5, 5.5, 1637],
      [142.6, 66.3, 3.4, 1672],
      [130.1, 52.8, 1.5, 1705],
    ],
    [
      [224, 7, 3, 1760],
      [214, 22, 8.3, 1817],
      [200, 46, 8.8, 1881],
      [193, 63, 7.4, 1936],
      [194.7, 70.3, 6.3, 1970],
      [204, 69, 5.5, 2005],
      [221, 59, 4.4, 2052],
      [238, 48.6, 2.5, 2084],
      [251, 41.4, 1, 2114],
    ],
  ];
  // The pen slows at the turns. Sample each curve finely
  // enough to project the ink, including the fine strands at the lifted tips.
  function curve(points) {
    const row = [];
    for (let n = 0; n < points.length - 1; n++) {
      const a = points[max(0, n - 1)],
        b = points[n],
        c = points[n + 1],
        d = points[min(points.length - 1, n + 2)];
      const count = ceil(hypot(c[0] - b[0], c[1] - b[1]) * 1.65);
      for (let i = 0; i < count; i++) {
        const u = i / count;
        const at = (k) =>
          b[k] +
          0.5 *
            u *
            (c[k] -
              a[k] +
              u * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + u * (-a[k] + 3 * b[k] - 3 * c[k] + d[k])));
        row.push({ x: at(0), y: at(1), r: at(2), ms: mix(b[3], c[3], u) });
      }
    }
    const [x, y, r, ms] = points.at(-1);
    row.push({ x, y, r, ms });
    let length = 0;
    for (let i = 0; i < row.length; i++) {
      const p = row[i],
        a = row[max(0, i - 1)],
        b = row[min(i + 1, row.length - 1)];
      const dx = b.x - a.x,
        dy = b.y - a.y,
        span = hypot(dx, dy);
      length += hypot(p.x - a.x, p.y - a.y);
      Object.assign(p, { tx: dx / span, ty: dy / span, pace: (b.ms - a.ms) / span, s: length });
    }
    return { row, length };
  }
  const [initial, loop, stem] = guides.map(curve);
  const circuit =
    loop.length + hypot(loop.row.at(-1).x - loop.row[0].x, loop.row.at(-1).y - loop.row[0].y);
  // A small spatial index bounds startup work. Neighboring samples handle
  // subpixel projection while the time field follows each separate stroke.
  function indexFor(curve) {
    const { row } = curve;
    const dist = new Float32Array(width * height).fill(Infinity),
      refs = new Int16Array(dist.length);
    for (let i = 0; i < row.length; i++) {
      const p = row[i],
        cx = p.x + margin,
        cy = p.y + margin;
      for (let y = round(cy) - 14; y <= round(cy) + 14; y++) {
        const dy = (y - cy) ** 2;
        for (let x = round(cx) - 14, k = y * width + x; x <= round(cx) + 14; x++, k++) {
          const d = (x - cx) ** 2 + dy;
          if (d < dist[k]) {
            dist[k] = d;
            refs[k] = i;
          }
        }
      }
    }
    return (x, y) => {
      const base = refs[(round(y) + margin) * width + round(x) + margin];
      let pick = base,
        d = 1e7;
      for (let n = max(0, base - 2); n <= min(base + 2, row.length - 1); n++) {
        const p = row[n],
          e = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (e < d) {
          pick = n;
          d = e;
        }
      }
      return row[pick];
    };
  }
  function closest(x, y) {
    let x0 = 0,
      y0 = 0,
      best = Infinity;
    for (const { row } of [initial, loop, stem])
      for (const p of row) {
        const d = (x - p.x) ** 2 + (y - p.y) ** 2;
        if (d < best) {
          best = d;
          x0 = p.x;
          y0 = p.y;
        }
      }
    return { x: x0, y: y0 };
  }

  // Measure the ink on either side of the loop. The dry slivers stay part of
  // the vector mask. They do not introduce new banks into the water.
  function banks(alpha, w, dpi) {
    const { row } = loop;
    for (const p of row)
      for (const side of [-1, 1]) {
        let width = 0;
        for (let i = 0; i <= p.r * 1.68; i += 0.22) {
          const x = floor((p.x + margin - p.ty * i * side) * dpi),
            y = floor((p.y + margin + p.tx * i * side) * dpi);
          const k = (y * w + x) * 4;
          // Do not measure across both strokes where the return passes under.
          const sameStroke =
            p.ms > 1120 && p.ms < 1260 ? alpha[k + 1] > 110 : p.ms > 1630 ? alpha[k + 1] < 110 : true;
          if (sameStroke && alpha[k + 3] > 118 && alpha[k] > 98) width = i + 0.11;
          if (i > width + 0.87) break;
        }
        p[side < 0 ? 'left' : 'right'] = clamp(width, p.r * 0.6, p.r * 1.47);
      }
    for (let n = 0; n < row.length; n++) {
      const p = row[n];
      let l = 0,
        r = 0,
        sum = 0;
      for (let i = max(0, n - 6); i <= min(row.length - 1, n + 6); i++) {
        const a = 7 - abs(i - n);
        l += row[i].left * a;
        r += row[i].right * a;
        sum += a;
      }
      p.a = sum / l;
      p.b = sum / r;
    }
  }
  function masks(svg, dpi) {
    const w = width * dpi,
      h = height * dpi;
    const mask = document.createElement('canvas');
    mask.width = w;
    mask.height = h;
    const ctx = mask.getContext('2d', { willReadFrequently: true });
    ctx.scale(dpi, dpi);
    ctx.translate(margin, margin);
    const paths = Array.from(svg.querySelectorAll('path'), (el) => new Path2D(el.getAttribute('d')));
    // Red and white distinguish the two blue contours where the c passes
    // close to the bowl. The final stem is overprinted in a separate pass.
    // The c goes down last in this coordinate mask, keeping its bank
    // and reflections uninterrupted as the lower return slips beneath it.
    for (const n of [0, 1, 2, 3, 4, 5, 6, 14, 15, 7, 8, 9, 10, 11, 12, 13]) {
      ctx.fillStyle = n < 7 ? '#000' : n < 14 ? '#fff' : '#f00';
      ctx.fill(paths[n]);
    }
    const ink = ctx.getImageData(0, 0, w, h);
    ctx.clearRect(-margin, -margin, width, height);
    for (const path of paths.slice(16)) ctx.fill(path);
    const stemData = ctx.getImageData(0, 0, w, h).data;
    mask.width = mask.height = 1;
    return { ink, stemData };
  }
  function plate(svg, dpi) {
    const { ink, stemData } = masks(svg, dpi);
    const { width: w, height: h, data: maskData } = ink;
    banks(maskData, w, dpi);
    const r = indexFor(initial),
      blue = indexFor(loop),
      a = indexFor(stem);
    const c = indexFor({ row: loop.row.filter((p) => p.ms < 1515) });
    const bowl = indexFor({ row: loop.row.filter((p) => p.ms > 1430) });
    const joins = [];
    let count = 0,
      wet = 0;
    for (let i = 3; i < maskData.length; i += 4)
      if (maskData[i] || stemData[i]) {
        count++;
        if (maskData[i - 3]) wet++;
      }
    const offset = new Uint32Array(count),
      opacity = new Uint8Array(count),
      time = new Int16Array(count);
    const tint = new Uint8ClampedArray(wet),
      occlusion = new Float32Array(wet),
      at = new Float32Array(wet),
      across = new Float32Array(wet);
    const nx = new Float32Array(wet),
      ny = new Float32Array(wet);
    let dry = wet,
      k = 0,
      seed = 286;
    const floorTime = 5;
    for (let j = 0; j < h; j++) {
      const y = (j + 0.5) / dpi - margin;
      for (let i = 0; i < w; i++) {
        const pixel = j * w + i,
          o = pixel * 4,
          alpha = maskData[o + 3],
          over = stemData[o + 3];
        if (!alpha && !over) continue;
        const x = (i + 0.5) / dpi - margin;
        const fraction = maskData[o],
          idx = fraction ? k++ : dry++;
        const trace = fraction ? (x < 168 ? (maskData[o + 1] > 120 ? c : bowl) : blue) : x < 116 ? r : a;
        const p = trace(x, y);
        const dx = x - p.x,
          dy = y - p.y;
        const u = dx * p.tx + dy * p.ty;
        const v = dy * p.tx - dx * p.ty;
        const s = p.s + u;
        if (fraction) {
          // The crossing only casts a small shadow once the ink takes on depth.
          // Keep the original cobalt flat while the brush is writing.
          tint[idx] = fraction;
          if (trace === bowl) occlusion[idx] = 0.34 * (1 - smooth((loop.length - s + 3.6) / 7.5));
          at[idx] = s / circuit;
          across[idx] = clamp(v * (v < 0 ? p.a : p.b), -1.04, 1.04);
          nx[idx] = -p.ty;
          ny[idx] = p.tx;
        }
        offset[idx] = pixel;
        opacity[idx] = alpha || over;
        if (fraction && over) {
          const top = a(x, y);
          const when = top.ms + ((x - top.x) * top.tx + (y - top.y) * top.ty) * top.pace;
          joins.push({ idx, over, alpha, when });
        }
        // A bristle is tied to its lateral position. The dry tip leads one
        // side of a turn, then deposits ink through the middle under pressure.
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const hair =
          sin(v * 6.7 + s * 0.107) + 0.56 * cos(v * 11.2 - s * 0.185) + 0.34 * sin(v * 21.2 + s * 0.29);
        const front = 1.4 * v + 5 * hair + 4 * (seed / 2147483648 - 1) + 12 * min(1.5, (v / p.r) ** 2);
        time[idx] = clamp(round(p.ms + u * p.pace + front), floorTime, 2165);
      }
    }
    let overprinted = false;
    function prepare(seconds) {
      const ms = 1000 * seconds;
      if (overprinted && ms >= 2220) return;
      for (const join of joins) {
        const { idx, over, alpha, when } = join;
        const cover = over * smooth((ms - when) / 17),
          under = alpha * (1 - cover / 255);
        opacity[idx] = under + cover;
        tint[idx] = (255 * under) / (under + cover);
      }
      overprinted = ms >= 2220;
    }
    return {
      w,
      h,
      dpi,
      offset,
      opacity,
      time,
      count,
      wet,
      tint,
      occlusion,
      at,
      across,
      nx,
      ny,
      prepare,
    };
  }
  return { masks, plate, closest, clamp, smooth, mix, width, height, margin };
})();

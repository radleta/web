// A closed flight in the coordinate system of the illustrated book.
// Seconds, center, size, yaw, pitch and bank. The plane turns away on
// the right, comes through the arch and turns back over the left page.
const route = [
  [0, 694.8, 56.36, 0.865, -35, -18, 34],
  [1.3, 751, 52, 0.688, -59, 4, 31],
  [2.6, 772, 89, 0.525, -91, 24, 5],
  [4, 725, 127, 0.417, -132, 12, -36],
  [5.35, 641, 146, 0.357, -159, 9, -41],
  [6.95, 533, 162, 0.299, -167, 16, -30],
  [8.35, 457, 219, 0.253, -177, 49, -22],
  [9.55, 410, 250, 0.22, -184, 9, -30],
  [10.9, 356, 254, 0.24, -192, 10, -35],
  [12.3, 300, 278, 0.32, -202, 27, -28],
  [14, 203, 337, 0.493, -211, 21, -27],
  [15.4, 119, 351, 0.607, -221, -9, -41],
  [16.9, 64, 302, 0.588, -250, -34, -29],
  [17.7, 57, 258, 0.505, -267, -31, -2],
  [19, 79, 187, 0.396, -299, -37, 30],
  [20.6, 145, 133, 0.314, -339, -27, 37],
  [22.5, 241, 104, 0.315, -362, 1, 29],
  [24.6, 352, 138, 0.252, -374, 3, 31],
  [26.4, 442, 101, 0.378, -355, -30, 39],
  [28.6, 555, 64, 0.612, -344, -13, 34],
  [30.5, 641, 62, 0.809, -375, -9, 37],
];
const duration = 32;
const radians = Math.PI / 180;

function pose(time) {
  let i = 0;
  while (i + 1 < route.length && route[i + 1][0] <= time) i++;
  const n = route.length;
  // Unwrap both the time and the turn so position and velocity agree at the join.
  const knot = (k) => {
    const lap = Math.floor(k / n);
    const values = route[k - lap * n].slice();
    values[0] += lap * duration;
    values[4] -= lap * 360;
    return values;
  };
  const a = knot(i - 1),
    b = knot(i),
    c = knot(i + 1),
    d = knot(i + 2);
  const span = c[0] - b[0],
    t = (time - b[0]) / span;
  return b.map((v, k) => {
    const m = (span * (c[k] - a[k])) / (c[0] - a[0]);
    const p = (span * (d[k] - v)) / (d[0] - b[0]);
    return v + (c[k] - v) * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * m - t * p);
  });
}

// The six corners of the original drawing in three dimensions. The
// keel drops below the plane of the two wings. Project each fold as it
// banks, including when the plane is seen head on or from underneath.
function project([, x, y, scale, heading, pitch, bank]) {
  const a = heading * radians,
    b = pitch * radians,
    c = bank * radians;
  const sa = Math.sin(a),
    ca = Math.cos(a),
    sb = Math.sin(b),
    cb = Math.cos(b),
    sc = Math.sin(c),
    cc = Math.cos(c);
  const point = (length, span, depth = 0) => {
    const across = span * cc - depth * sc,
      down = span * sc + depth * cc;
    const along = length * cb - down * sb,
      v = length * sb + down * cb;
    const u = along * ca - across * sa;
    return [
      x + scale * (0.99863 * u - 0.05234 * v),
      y + scale * (0.05234 * u + 0.99863 * v),
      along * sa + across * ca,
    ];
  };
  return [
    point(156.17, -10.8),
    point(-84.95, -67.59, -8),
    point(-49.37, -26.8),
    point(-55.1, -19.58, 36),
    point(-35.8, 11.16),
    point(-77.08, 106.51, -12),
  ];
}

const xy = ([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2);
const ease = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));

function path(parent, fill, stroke) {
  const node = document.createElementNS(parent.namespaceURI, 'path');
  node.setAttribute('fill', fill);
  node.setAttribute('stroke', stroke);
  parent.append(node);
  return node;
}

// Each ink mark dissolves where it was drawn. Lengthen the trail in
// open sky and leave the busy part of the river clear.
function wake(svg, tower) {
  const original = svg.querySelector('.flight');
  const marks = [];
  for (let i = 0; i < duration * 4; i++) {
    const t = i / 4;
    if (t >= 6 && t <= 14) continue;
    const mark = path(tower, 'none', '#2f61a5');
    const [, x, y, k] = pose(t),
      [, u, v] = pose(t + 0.09);
    mark.setAttribute('d', 'M' + xy([x, y]) + 'L' + xy([u, v]));
    mark.setAttribute('stroke-width', 1.25 + k);
    mark.setAttribute('opacity', '0');
    const strength = t < 6 ? ease((6 - t) / 2) : ease((t - 14) / 3);
    marks.push({ mark, t, strength });
  }
  return (seconds) => {
    if (seconds < 4.3 || original.style.opacity !== '0')
      original.style.opacity = 1 - ease((seconds - 0.2) / 4);
    const t = (seconds + duration - 14) % duration;
    const length = 4.2 + 6 * ease((t - 3) / 6) * (1 - ease((t - 14) / 8));
    const ink = 0.85 * ease(seconds / 0.65);
    for (const item of marks) {
      const elapsed = (seconds - item.t + duration) % duration;
      if (item.t > seconds && item.t < duration - 1.25) continue;
      const opacity = ink * item.strength * ease((elapsed - 0.24) / 0.28) * ease(1 - elapsed / length);
      if (opacity || item.lit) item.mark.setAttribute('opacity', opacity.toFixed(3));
      item.lit = opacity > 0;
    }
  };
}

// Each triangular face has the nose as its origin and two fold lines
// as axes. This keeps the fine pen strokes on the paper as it turns.
function basis(corners, i) {
  const [[x, y]] = corners;
  const a = corners[i + 1],
    b = corners[i + 2];
  return new DOMMatrix([a[0] - x, a[1] - y, b[0] - x, b[1] - y, x, y]);
}

export function flight(svg) {
  const bridge = svg.querySelector('.under-bridge');
  const tower = svg.querySelector('.behind-tower');
  // Both the skyline and the paper are placed directly inside the book.
  // Read their drawing transforms independently of the viewport and zoom.
  const placement = (node) =>
    Array.from(node.transform.baseVal).reduce((m, step) => m.multiply(step.matrix), svg.createSVGMatrix());
  const transform = placement(bridge.parentNode).inverse();
  for (const slot of [tower, bridge])
    slot.transform.baseVal.initialize(svg.createSVGTransformFromMatrix(transform));
  const paper = svg.querySelector('.plane');
  const group = paper.cloneNode(true);
  group.removeAttribute('transform');
  group.setAttribute('class', 'airplane');
  // The live falls are painted above the original book. Once clear of
  // the arch, the plane needs to pass in front of those reflections too.
  const front = svg.cloneNode(false);
  front.setAttribute('class', 'flyover');
  svg.parentNode.append(front);
  const cast = path(front, '#153a67', 'none');
  const faces = Array.from(group.children);
  const keel = group.querySelector('.keel');
  const stroke = Number(paper.getAttribute('stroke-width')) - 1 / route[0][3];
  const start = project(pose(0));
  const original = placement(paper);
  const local = faces.map((face, i) =>
    face === keel ? null : basis(start, i).inverse().multiply(original),
  );
  const trail = wake(svg, tower);
  let reversed = false;
  return (seconds) => {
    const t = seconds % duration;
    const state = pose(t);
    const scale = state[3];
    const corners = project(state);
    const [nose, left, , root, fold, right] = corners;
    const slot = t > 3 && t < 10 ? bridge : t > 21 && t < 27 ? tower : front;
    if (group.parentNode !== slot) slot.append(group);
    // Keep the outside ink legible in the distance.
    group.setAttribute('stroke-width', (stroke + 1 / scale).toFixed(3));
    const leftIsCloser = left[2] > right[2];
    if (leftIsCloser !== reversed) {
      reversed = leftIsCloser;
      const order = reversed ? [...faces].reverse() : faces;
      for (const face of order) group.append(face);
    }
    // The solid keel is nearly edge-on in the drawing. Set its corners
    // directly so the browser never needs to magnify a sliver of ink.
    keel.setAttribute('d', 'M' + xy(nose) + 'L' + xy(root) + 'L' + xy(fold) + 'Z');
    faces.forEach((face, i) => {
      if (face === keel) return;
      const matrix = basis(corners, i).multiply(local[i]);
      face.setAttribute('transform', matrix.toString());
    });
    // A short wash of blue runs over the paper on the low pass.
    const low = ease((t - 12.9) / 1.8) * ease((16.6 - t) / 1.3);
    if (low) {
      const [, x, y] = state;
      cast.setAttribute(
        'd',
        'M' +
          corners
            .map(([u, v]) => xy([x + 12 + (u - x) * 0.88, 368 + (x - 145) * 0.015 + (v - y) * 0.28]))
            .join('L') +
          'Z',
      );
    }
    if (low || cast.getAttribute('opacity') !== '0') cast.setAttribute('opacity', low * 0.16);
    trail(seconds);
    if (!svg.classList.contains('airborne')) svg.classList.add('airborne');
  };
}

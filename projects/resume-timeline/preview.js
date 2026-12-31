export { calendar } from '@viewer/CalendarModel';
// One non-interactive poster. The linked Viewer owns playback and navigation.
import { dates, today } from '@viewer/CalendarModel';
import { dateRange, layout } from '@viewer/timeline/TimelineModel';
import { arrow, diamond, drawTracks, round } from '@viewer/timeline/CurveModel';

function text(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function entries(list, job, now) {
  if (!Array.isArray(list) || list.length > 1000) throw new Error('Unexpected resume');
  return list.flatMap((item) => {
    const span = dates(item, job, now);
    if (span.start === null) return [];
    const title = item.name || item.company;
    const name = typeof title === 'string' ? title.trim() : '';
    return [{ ...span, name, job }];
  });
}

export function render(data, width, height, now = today(), fallback = '') {
  const items = [...entries(data.work, true, now), ...entries(data.projects ?? [], false, now)];
  if (!items.some((item) => item.job)) throw new Error('No dated roles');
  const chart = layout(dateRange(items), width, 'full', false, items, height);
  const { w, h, x, y, ticks } = chart;
  const lines = [],
    tips = [],
    names = [],
    highlights = [];
  const grid = ticks.map(({ year, label }) => {
    const at = round(x(year));
    return `<path d="M${at} 20V${h - 35}" stroke="var(--slate)" stroke-dasharray="2 5" opacity=".22"/>
      <text x="${at}" y="${h - 8}">${text(label)}</text>`;
  });
  const tracks = drawTracks(chart, items);
  const closed = tracks
    .filter((t) => t.item.job && !t.item.open && t.edge.length > 140)
    .sort((a, b) => b.edge.length - a.edge.length)[0];
  const open = tracks.find((t) => t.item.open && t.item.job);
  const projects = tracks.filter((t) => !t.item.job && t.item.open);
  const palette = ['slate', 'sky', 'blue'];
  for (const [i, track] of tracks.entries()) {
    const { item, edge, point, outline, fibers, fill } = track;
    const { job } = item;
    const color = 'var(--' + (!job ? 'project' : item.open ? 'accent' : palette[i % 3]) + ')';
    const start = round(edge.a),
      end = round(edge.b);
    if (!point) {
      lines.push(`<g class="${job ? 'job-arc' : 'project-arc'}" color="${color}">
        <path d="${fill}" fill="currentColor" opacity=".065"/>
        <path d="${fibers}" stroke="currentColor" stroke-width=".8" opacity=".4"/>
        <path d="${outline}" stroke="currentColor" stroke-width="${item.open ? 2.35 : 1.7}"/></g>`);
      highlights.push(outline);
      if (item.open) {
        const angle = round((Math.atan(edge.slope) * 180) / Math.PI);
        tips.push(`<path class="continuation" transform="translate(${end} ${round(edge.endY)}) rotate(${angle})"
          d="${arrow(job ? 10 : 8, 13)}" stroke="${color}" stroke-width="2"/>`);
      } else tips.push(`<circle cx="${end}" cy="${y}" r="2.35" fill="${color}"/>`);
    }
    tips.push(
      job
        ? `<circle cx="${start}" cy="${y}" r="2.9" fill="${color}"/>`
        : `<path class="start" d="${diamond(start, y, w < 600 ? 4 : 5)}" fill="${color}" stroke="var(--night)"/>`,
    );

    // Keep a few names clear of the drawing at the actual display size.
    const name = item.name;
    if (!name || name.length > 26) continue;
    if (track === open && name.length * 9 < w - 60)
      names.push(
        `<text class="name" x="${end - 8}" y="${round(edge.endY) - 13}" text-anchor="end">${text(name)}</text>`,
      );
    if (
      track === closed &&
      w > 740 &&
      name.length * 9 < edge.length &&
      (!open || edge.cx + name.length * 5 < open.edge.a + open.edge.length * 0.15)
    )
      names.push(
        `<text class="name" x="${round(edge.cx)}" y="${round(edge.cy) - 14}">${text(name)}</text>`,
      );
    if (
      w > 540 &&
      projects.length <= 2 &&
      projects.includes(track) &&
      name.length * 9 < start - 32 &&
      edge.length < w / 3
    )
      names.push(
        `<text class="name" x="${start - 16}" y="${round(edge.endY) + 4}" text-anchor="end">${text(name)}</text>`,
      );
  }
  const strokes = [...lines, ...tips].join('\n    ');
  const drawing = fallback
    ? strokes
    : `<defs>
      <clipPath id="written-ink"><rect class="ink-window" width="${w}" height="${h}"/></clipPath>
      <clipPath id="travelling-ink"><rect class="ink-window" x="${round(w * 0.975)}" width="${round(w * 0.025)}" height="${h}"/></clipPath>
    </defs>
    <use class="underlay" href="#career-strokes" opacity=".20"/>
    <g class="ink-layer"><g id="career-strokes">
    ${strokes}
    </g></g>
    <path class="glint" clip-path="url(#travelling-ink)" stroke="var(--white)" opacity=".58" stroke-width="2.2" d="${highlights.join('')}"/>`;
  return `<svg class="${fallback ? 'fallback-' + fallback : 'live-chart'}" viewBox="0 0 ${w} ${h}" fill="none" text-anchor="middle" stroke-linejoin="round" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg">
    <path d="M0 ${y}H${w}" stroke="var(--slate)" opacity=".5"/>
    ${grid.join('\n    ')}
    ${drawing}
    <g class="labels">${names.join('')}</g>
  </svg>`;
}

async function update(el) {
  const link = el.closest('a');
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 5500);
  try {
    const response = await fetch(new URL('data/resume.json', link.href), {
      credentials: 'omit',
      signal: abort.signal,
      cache: 'no-cache',
    });
    if (!response.ok) return;
    const data = await response.json();
    if (!el.dataset.name || data?.basics?.name !== el.dataset.name) return;
    let width = 0,
      height = 0;
    function resize() {
      if (width === el.clientWidth && height === el.clientHeight) return;
      width = el.clientWidth;
      height = el.clientHeight;
      if (!width || !height) return;
      const markup = render(data, width, height);
      // If the feed or a resize arrives mid-stroke, continue at the same date.
      if (el.classList.contains('sweep')) {
        el.style.setProperty('--offset', Number(el.dataset.start) - performance.now() + 'ms');
      }
      el.innerHTML = markup;
    }
    resize();
    el.dataset.source = 'resume';
    reveal(el);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(el);
  } catch {
    // The server-rendered drawing and the link work without a network response.
  } finally {
    clearTimeout(timer);
  }
}

if (typeof document !== 'undefined') {
  const poster = document.querySelector('.career-preview');
  if (poster) update(poster);
}

function reveal(poster) {
  if (
    'IntersectionObserver' in window &&
    matchMedia('(prefers-reduced-motion: no-preference)').matches
  ) {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        poster.dataset.start = String(performance.now());
        poster.classList.add('sweep');
        setTimeout(() => poster.classList.remove('sweep'), 5000);
      },
      { threshold: 0.25 },
    );
    observer.observe(poster);
  }
}

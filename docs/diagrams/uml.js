/*
 * Мінімальний "рушій" UML-діаграм: вузли — HTML-блоки з абсолютним позиціюванням,
 * звʼязки — SVG-лінії з UML-маркерами, що обчислюються після розкладки DOM.
 * Використовується всіма *.html файлами цієї теки; PNG отримано скриншотом браузера.
 */
const KIND = {
  inherit: { dash: false, end: 'tri' },
  implement: { dash: true, end: 'tri' },
  assoc: { dash: false, end: 'arrow' },
  depend: { dash: true, end: 'arrow' },
  compose: { dash: false, start: 'diamondFilled', end: 'none' },
  aggregate: { dash: false, start: 'diamond', end: 'none' },
  line: { dash: false, end: 'none' },
  flow: { dash: false, end: 'arrowFilled' },
};

function renderDiagram({ width, height, nodes, edges, legend, title }) {
  const root = document.getElementById('diagram');
  root.style.width = width + 'px';
  root.style.height = height + 'px';
  if (title) {
    const t = document.createElement('div');
    t.className = 'title';
    t.textContent = title;
    root.appendChild(t);
  }
  const els = {};
  for (const n of nodes) {
    const el = document.createElement('div');
    el.className = 'node ' + (n.cls || 'class');
    el.style.left = n.x + 'px';
    el.style.top = n.y + 'px';
    if (n.w) el.style.width = n.w + 'px';
    if (n.h) el.style.height = n.h + 'px';
    if (n.color) el.style.background = n.color;
    if (n.html !== undefined || !n.name) el.innerHTML = n.html || "";
    else {
      const stereo = n.stereo ? `<div class="stereo">«${n.stereo}»</div>` : '';
      const name = `<div class="name ${n.abstract ? 'abstract' : ''}">${n.name}</div>`;
      const sec = (arr) => (arr && arr.length ? `<div class="sec">${arr.map((a) => `<div>${a}</div>`).join('')}</div>` : '');
      el.innerHTML = `<div class="head">${stereo}${name}</div>${sec(n.attrs)}${sec(n.methods)}`;
    }
    root.appendChild(el);
    els[n.id] = el;
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.innerHTML = `<defs>
    <marker id="tri" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="14" markerHeight="14" orient="auto-start-reverse"><path d="M1,1 L11,6 L1,11 Z" fill="#fff" stroke="#333" stroke-width="1.2"/></marker>
    <marker id="arrow" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M1,1 L11,6 L1,11" fill="none" stroke="#333" stroke-width="1.4"/></marker>
    <marker id="arrowFilled" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d="M1,1 L11,6 L1,11 Z" fill="#333"/></marker>
    <marker id="diamondFilled" viewBox="0 0 16 10" refX="1" refY="5" markerWidth="16" markerHeight="10" orient="auto-start-reverse"><path d="M1,5 L8,1 L15,5 L8,9 Z" fill="#333"/></marker>
    <marker id="diamond" viewBox="0 0 16 10" refX="1" refY="5" markerWidth="16" markerHeight="10" orient="auto-start-reverse"><path d="M1,5 L8,1 L15,5 L8,9 Z" fill="#fff" stroke="#333"/></marker>
  </defs>`;
  root.appendChild(svg);

  const rect = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  const clip = (r, from, to) => {
    // перетин відрізка (центр r -> to) з межею прямокутника r
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const dx = to.x - cx, dy = to.y - cy;
    if (!dx && !dy) return { x: cx, y: cy };
    const sx = dx ? (r.w / 2) / Math.abs(dx) : Infinity;
    const sy = dy ? (r.h / 2) / Math.abs(dy) : Infinity;
    const s = Math.min(sx, sy);
    return { x: cx + dx * s, y: cy + dy * s };
  };
  for (const e of edges) {
    const [from, to, kind = 'assoc', label, opts = {}] = e;
    const a = rect(els[from]), b = rect(els[to]);
    const ac = { x: a.x + a.w / 2 + (opts.dx1 || 0), y: a.y + a.h / 2 + (opts.dy1 || 0) };
    const bc = { x: b.x + b.w / 2 + (opts.dx2 || 0), y: b.y + b.h / 2 + (opts.dy2 || 0) };
    const p1 = clip({ ...a, x: a.x + (opts.dx1 || 0), y: a.y + (opts.dy1 || 0) }, ac, bc);
    const p2 = clip({ ...b, x: b.x + (opts.dx2 || 0), y: b.y + (opts.dy2 || 0) }, bc, ac);
    const k = KIND[kind];
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    let d = `M${p1.x},${p1.y} L${p2.x},${p2.y}`;
    if (opts.elbow === 'h') d = `M${p1.x},${p1.y} L${p2.x},${p1.y} L${p2.x},${p2.y}`;
    if (opts.elbow === 'v') d = `M${p1.x},${p1.y} L${p1.x},${p2.y} L${p2.x},${p2.y}`;
    line.setAttribute('d', d);
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', opts.color || '#333');
    line.setAttribute('stroke-width', '1.3');
    if (k.dash) line.setAttribute('stroke-dasharray', '6 4');
    if (k.end && k.end !== 'none') line.setAttribute('marker-end', `url(#${k.end})`);
    if (k.start) line.setAttribute('marker-start', `url(#${k.start})`);
    svg.appendChild(line);
    if (label) {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', (p1.x + p2.x) / 2 + (opts.lx || 4));
      t.setAttribute('y', (p1.y + p2.y) / 2 + (opts.ly || -4));
      t.setAttribute('class', 'elabel');
      t.textContent = label;
      svg.appendChild(t);
    }
  }
  if (legend) {
    const lg = document.createElement('div');
    lg.className = 'legend';
    lg.style.left = legend.x + 'px';
    lg.style.top = legend.y + 'px';
    lg.innerHTML = `<b>Легенда GoF-патернів</b>` + legend.items.map(([c, t]) => `<div><span style="background:${c}"></span>${t}</div>`).join('');
    root.appendChild(lg);
  }
}

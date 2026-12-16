/* Gear & Stats (gear.html): draws assets/data/gear.json, which the game's repo writes with WorkingFiles/Scripts/Items/sim_gear.py.
   Plain SVG and DOM, no libraries. Every number a chart shows is also printed in text or a table on the page. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const ELEMENTS = ['fire', 'frost', 'lightning', 'nature', 'arcane', 'holy', 'dark'];   // one card and one line: they work alike
  const RARITIES = ['Common', 'Magic', 'Rare', 'Epic'];
  const ARMOR = ['cloth', 'leather', 'chain', 'plate', 'any'];
  const ARMOR_NAME = { cloth: 'Cloth', leather: 'Leather', chain: 'Chain', plate: 'Plate', any: 'Mixed' };
  const HANDS_NAME = { 'weapon and shield': 'Weapon and shield', 'two-handed': 'Two-handed weapon', spellbook: 'Spellbook' };
  const DROPS = ['1 drop', '10', '100', '1,000', 'Perfect rolls'];
  const num = (d) => {
    const f = new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (v) => f.format(v).replace('-', '−');
  };
  const f0 = num(0), f1 = num(1), f2 = num(2);
  const pct = (v) => f1(v) + '%';
  const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const typeColor = (t) => cssVar('--dmg-' + t);
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => Array.from(r.querySelectorAll(q));
  const draws = new Map();   // chart box -> its draw, run again when the box changes width
  const state = { type: 'physical', item: 'x1' };   // item: a slot size group (gear.json items)
  let D = null;              // gear.json

  // ---- DOM and SVG helpers ----------------------------------------------------------------------------------------------
  function h(tag, cls, text, parent) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  }
  function s(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  function label(parent, str, x, y, anchor, cls) {
    const t = s('text', { x, y, 'text-anchor': anchor || 'start', 'dominant-baseline': 'middle' }, parent);
    if (cls) t.setAttribute('class', cls);
    t.textContent = str;
    return t;
  }
  function widest(svg, strs, cls) {
    const t = label(svg, '', -9999, -9999, 'start', cls);
    let w = 0;
    for (const str of strs) { t.textContent = str; w = Math.max(w, t.getComputedTextLength()); }
    t.remove();
    return w;
  }
  function scale(d0, d1, r0, r1) {
    const k = (r1 - r0) / (d1 - d0);
    const f = (v) => r0 + (v - d0) * k;
    f.invert = (p) => d0 + (p - r0) / k;
    return f;
  }
  function ticks(lo, hi, count) {
    const raw = (hi - lo) / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw * 0.999);
    const out = [];
    for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi + 1e-9; i++) out.push(+(i * step).toFixed(6));
    return out;
  }
  // 0 to the lowest round top that holds max, and its ticks: 500 tops out at 500, not 600
  function niceAxis(max) {
    let best = null;
    for (const n of [3, 2, 4]) {
      const t = ticks(0, max, n), step = t.length > 1 ? t[1] - t[0] : max, top = Math.ceil(max / step - 1e-9) * step;
      if (!best || top < best.top - 1e-9) best = { top, ticks: ticks(0, top, Math.round(top / step)) };
    }
    return best;
  }
  function pathOf(pts, x, y) {
    return pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ',' + y(p[1]).toFixed(1)).join('');
  }

  // One tooltip per chart, kept inside the chart's box.
  function tooltip(box) {
    const tip = h('div', 'tip', null, box);
    tip.setAttribute('aria-hidden', 'true');
    tip.hidden = true;
    return {
      show(x, y, head, rows) {
        tip.replaceChildren();
        if (head) h('div', 'tip__head', head, tip);
        for (const r of rows) {
          const row = h('div', 'tip__row' + (r.on ? ' tip__row--on' : ''), null, tip);
          if (r.color) h('span', 'tip__key', null, row).style.background = r.color;
          h('strong', 'tip__value', r.value, row);
          if (r.label) h('span', 'tip__label', r.label, row);
        }
        tip.hidden = false;
        const bw = box.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
        let left = x + 14;
        if (left + tw > bw) left = x - 14 - tw;
        if (left < 0) left = Math.max(0, Math.min(bw - tw, x - tw / 2));
        let top = y - th - 12;
        if (top < 0) top = y + 14;
        tip.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
      },
      hide() { tip.hidden = true; },
    };
  }

  // The svg, its grid and its axes. o: {height, xDom, yDom, xTicks, yTicks, xFmt, yFmt, mt, mr, mb}
  function frame(box, o) {
    box.replaceChildren();
    const W = Math.max(160, box.clientWidth), H = o.height;   // a stat card is about 190 px wide at four columns
    const svg = s('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true' }, box);
    const yl = o.yTicks.map(o.yFmt);
    const left = Math.ceil(widest(svg, yl)) + 10, right = W - (o.mr || 12), top = o.mt || 10, bottom = H - (o.mb || 24);
    const x = scale(o.xDom[0], o.xDom[1], left, right), y = scale(o.yDom[0], o.yDom[1], bottom, top);
    const g = s('g', {}, svg);
    o.yTicks.forEach((v, i) => {
      s('line', { class: v === 0 ? 'zero' : 'grid', x1: left, x2: right, y1: y(v), y2: y(v) }, g);
      label(g, yl[i], left - 8, y(v), 'end');
    });
    for (const v of o.xTicks) {
      const str = o.xFmt(v), w = widest(svg, [str]), px = x(v);
      const anchor = px - w / 2 < 0 ? 'start' : px + w / 2 > W ? 'end' : 'middle';
      label(g, str, px, bottom + 14, anchor);
      if (v === 0 && o.xDom[0] < 0) s('line', { class: 'zero', x1: px, x2: px, y1: top, y2: bottom }, g);
    }
    return { svg, g, x, y, W, H, left, right, top, bottom };
  }

  // Hover and keys for a chart with one value per x: snap(px) -> an x, show(xv) draws the readout. Arrows step through `steps`.
  function interact(box, c, steps, show, hide, focusAt) {
    let cur = null;
    const go = (v) => { cur = v; show(v); };
    box.onpointermove = box.onpointerdown = (e) => {
      const px = e.clientX - c.svg.getBoundingClientRect().left;
      if (px < c.left - 10 || px > c.right + 10) { hide(); return; }
      const xv = c.x.invert(px);
      let best = steps[0];
      for (const v of steps) if (Math.abs(v - xv) < Math.abs(best - xv)) best = v;
      go(best);
    };
    box.onpointerleave = hide;
    box.onfocus = () => go(cur == null ? focusAt : cur);
    box.onblur = hide;
    box.onkeydown = (e) => {
      const i = steps.indexOf(cur);
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: steps.length - 1 }[e.key];
      if (e.key === 'Escape') { hide(); return; }
      if (next == null) return;
      e.preventDefault();
      go(steps[Math.max(0, Math.min(steps.length - 1, next))]);
    };
  }

  // ---- What a stat's number means ------------------------------------------------------------------------------------------
  const valueText = (k, v) => (k === 'ps' ? f2(v) + '/s' : k === 'pct' ? pct(v) : f0(v));
  function effectShort(k, y) {
    if (k === 'ms') return f2(y) + ' m/s';
    if (k === 'time') return f0(y) + '% time';
    if (k === 'times') return '×' + f2(y);
    if (k === 'rating') return pct(y) + ' less';
    return null;
  }
  function effectLong(st, y) {
    const a = st.axis.toLowerCase();
    if (st.kind === 'int') return f0(y) + ' ' + a;
    if (st.kind === 'ps') return f2(y) + ' ' + a;
    if (st.kind === 'ms') return f2(y) + ' ' + a;
    if (st.kind === 'time') return f0(y) + '% of the normal ' + a;
    if (st.kind === 'times') return '×' + f2(y) + ' ' + a;
    return pct(y) + ' ' + a;
  }
  // What each stat does, wiki-short: the numbers on the card say the rest.
  const TEXT = {
    'stat.health_regen': 'Per second, after 5 s without damage. +20% and +0.3/s = 1.5/s.',
    'stat.mana_regen': 'Per second. +20% and +0.3/s = 1.5/s.',
    'stat.move_speed': '300 = 2.5 m/s.',
    'stat.action_speed': 'Starts at 0. Swings, blocks, recovery. 25 = 80% time. Caps at 200. Debuffs go below 0: -50 = twice the time.',
    'stat.cast_speed': 'Starts at 0. 25 = 80% cast time. Caps at 200. Debuffs go below 0: -50 = twice the time.',
    'stat.cooldown_speed': 'Starts at 0. Locked in when a cooldown starts. 25 = 80% length. Caps at 200. Debuffs go below 0.',
    'stat.physical_power': 'Starts at 0. 10 = +10% weapon damage. 1% a point to \u00d71.5 (50), then less and less: \u00d72.5 at 300, about \u00d72.6 at most. Debuffs go below 0: -50 = \u00d70.5, -100 = no damage.',
    'stat.armor': 'Rating vs physical damage.',
    'stat.physical_reduction': 'Counts before Armor.',
    'stat.spell_power': 'Starts at 0. 10 = +10% spell damage, heals, shields. Adds to each element\'s power, then the same curve as Physical Power.',
    'stat.magic_resistance': 'Rating vs every element. Adds to each element\u2019s resistance.',
    'stat.magic_reduction': 'Counts before resistances.',
  };
  const yFmtOf = (k) => (k === 'ps' || k === 'ms' ? (v) => f1(v) : k === 'times' ? (v) => '×' + f1(v)
    : k === 'time' || k === 'rating' || k === 'pct' ? (v) => f0(v) + '%' : (v) => f0(v));
  const STEP = { int: 1, ps: 0.05, ms: 1, times: 1, pct: 0.5 };

  // A stat's curve and its base (user: no gear ranges on the page, players work those out).
  function drawStat(box, st, color, big) {
    const pts = big ? st.curve.filter((p) => p[0] >= -40) : st.curve;
    const xDom = [pts[0][0], pts[pts.length - 1][0]];
    const ymax = Math.max(...pts.map((p) => p[1]));
    const axis = big || st.kind === 'time' || st.kind === 'rating' ? null : niceAxis(ymax);
    // speeds' time axis runs top-down (user): less time is drawn higher, so more speed trends upward
    const yDom = big ? [-40, 100] : st.kind === 'time' ? [400, 0] : st.kind === 'rating' ? [-100, 100] : [0, axis.top];
    const c = frame(box, {
      height: big ? Math.max(300, Math.min(400, Math.round(box.clientWidth * 0.42))) : 132,
      xDom, yDom, yFmt: yFmtOf(st.kind), xFmt: (v) => f0(v), mt: big ? 18 : 8, mr: big ? 18 : 10,
      yTicks: axis ? axis.ticks : ticks(Math.min(...yDom), Math.max(...yDom), big ? 5 : 2),
      xTicks: ticks(xDom[0], xDom[1], big ? Math.max(3, Math.floor(box.clientWidth / 110)) : Math.max(2, Math.floor(box.clientWidth / 70))),
    });
    const { g, x, y } = c;
    // the value as f() gives it at any x: the nearest shipped point on a curve, exact on a straight line
    const at = (xv) => {
      if (pts.length > 2) return pts.reduce((b, p) => (Math.abs(p[0] - xv) < Math.abs(b[0] - xv) ? p : b));
      const t = (xv - pts[0][0]) / (pts[1][0] - pts[0][0]);
      return [xv, pts[0][1] + t * (pts[1][1] - pts[0][1])];
    };
    if (big) {
      const py = y(D.cap);
      s('line', { class: 'ref', x1: c.left, x2: c.right, y1: py, y2: py }, g);
      label(g, 'Cap ' + f0(D.cap) + '%', c.left + 6, py - 9, 'start', 'ref-label');
    }
    s('path', { class: 'line', d: pathOf(pts, x, y), stroke: color }, g);
    if (big) s('circle', { class: 'dot', cx: x(D.at_cap), cy: y(D.cap), r: 5, fill: color }, g);
    else s('circle', { class: 'dot', cx: x(st.v.base), cy: y(at(st.v.base)[1]), r: 4.5, fill: color }, g);
    const tip = tooltip(box);
    const cross = s('line', { class: 'cross', y1: c.top, y2: c.bottom, visibility: 'hidden' }, c.svg);
    const dot = s('circle', { class: 'dot', r: 4.5, fill: color, visibility: 'hidden' }, c.svg);
    let steps;
    if (pts.length > 2) steps = pts.map((p) => p[0]);
    else {
      const st0 = STEP[st.kind] || 1, n = Math.round((xDom[1] - xDom[0]) / st0), every = Math.max(1, Math.round(n / 120));
      steps = [];
      for (let i = 0; i <= n; i += every) steps.push(+(xDom[0] + i * st0).toFixed(4));
    }
    const name = big ? 'Rating' : st.name;
    interact(box, c, steps, (xv) => {
      const p = at(xv), px = x(p[0]), py = y(p[1]);
      for (const [k, v] of [['x1', px], ['x2', px]]) cross.setAttribute(k, v);
      cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', px); dot.setAttribute('cy', py); dot.setAttribute('visibility', 'visible');
      const value = big ? pct(p[1]) + ' less damage taken' : effectLong(st, p[1]);
      tip.show(px, py, name + ' ' + valueText(st.kind, p[0]), [{ value }]);
    }, () => { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip.hide(); },
    big ? 100 : st.v.base);
  }

  // ---- Reaching the cap ----------------------------------------------------------------------------------------------------
  function drawChase(box) {
    const sel = state.type;
    const c = frame(box, {
      height: 300, xDom: [0, 4], yDom: [0, 100], yTicks: [0, 25, 50, 75, 100], yFmt: (v) => f0(v) + '%',
      xTicks: [], xFmt: String, mt: 16, mr: 22, mb: 28,
    });
    const { g, svg, y } = c;
    const inset = Math.max(28, widest(svg, [c.right - c.left < 460 ? 'Perfect' : DROPS[4]]) / 2 + 4);
    const x = scale(0, 4, c.left + inset, c.right - inset);
    c.x = x;
    const short = x(1) - x(0) < 80;   // phones: shorter category names so they don't run together
    DROPS.forEach((d, i) => label(g, short && i === 4 ? 'Perfect' : d, x(i), c.bottom + 14, 'middle'));
    const py = y(D.cap);
    s('line', { class: 'ref', x1: c.left, x2: c.right, y1: py, y2: py }, g);
    label(g, 'Cap ' + f0(D.cap) + '%', c.left + 6, py - 9, 'start', 'ref-label');
    const line = (vals, cls, color) => {
      const pts = vals.map((v, i) => [i, v]);
      s('path', { class: 'line ' + cls, d: pathOf(pts.slice(0, 4), x, y), stroke: color || '' }, g);
      s('path', { class: 'line line--dash ' + cls, d: pathOf(pts.slice(3), x, y), stroke: color || '' }, g);
    };
    for (const t of Object.keys(D.chase)) if (t !== sel) line(D.chase[t].median, 'line--muted');
    const color = typeColor(sel), vals = D.chase[sel].median;
    line(vals, '', color);
    vals.forEach((v, i) => s('circle', { class: 'dot', cx: x(i), cy: y(v), r: 4.5, fill: color }, g));
    label(g, pct(vals[0]), x(0), y(vals[0]) - 14, 'middle', 'label');
    label(g, pct(vals[3]), x(3), y(vals[3]) + 16, 'middle', 'label');
    const tip = tooltip(box);
    const cross = s('line', { class: 'cross', y1: c.top, y2: c.bottom, visibility: 'hidden' }, svg);
    interact(box, c, [0, 1, 2, 3, 4], (i) => {
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      const rows = Object.keys(D.chase).map((t) => ({ t, v: D.chase[t].median[i] })).sort((a, b) => b.v - a.v)
        .map((r) => ({ value: pct(r.v), label: upper(r.t), color: typeColor(r.t), on: r.t === sel }));
      const head = i === 4 ? 'Perfect Legendary rolls' : 'Best of ' + DROPS[i].replace(' drop', '') + (i ? ' Epic drops' : ' Epic drop') + ' per slot';
      tip.show(x(i), y(D.chase[sel].median[i]), head, rows);
    }, () => { cross.setAttribute('visibility', 'hidden'); tip.hide(); }, 0);
  }

  function randomRows() {
    const find = (r, a, hands) => D.random.find((x) => x.rarity === r && x.armour === a && x.hands === hands);
    const out = [];
    for (const r of RARITIES) {
      out.push({ group: r, color: cssVar('--rarity-' + r.toLowerCase()) });
      for (const a of ARMOR) out.push({ row: find(r, a, 'weapon and shield'), name: ARMOR_NAME[a] });
    }
    out.push({ group: 'Epic, other hands', color: cssVar('--rarity-epic') });
    out.push({ row: find('Epic', 'any', 'two-handed'), name: 'Mixed, two-handed', short: 'Two-handed' });
    out.push({ row: find('Epic', 'any', 'spellbook'), name: 'Mixed, Spellbook', short: 'Spellbook' });
    return out.filter((r) => r.group || r.row);
  }

  function drawRandom(box) {
    const sel = state.type, color = typeColor(sel), items = randomRows();
    box.replaceChildren();
    const W = Math.max(300, box.clientWidth), GH = 32, RH = 24, mt = 26, mb = 8;
    const H = mt + mb + items.reduce((n, r) => n + (r.group ? GH : RH), 0);
    const svg = s('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true' }, box);
    const narrow = W < 480, nameOf = (r) => (narrow && r.short) || r.name;   // phones: short names, fewer ticks
    const nameW = widest(svg, items.filter((r) => r.row).map(nameOf), 'row-label');
    const left = 14 + nameW + 18, right = W - (narrow ? 50 : 64);
    const lo = Math.min(0, Math.floor(Math.min(...items.filter((r) => r.row).map((r) => r.row.d[sel].p10)) / 25) * 25);
    const x = scale(lo, 100, left, right);
    const g = s('g', {}, svg);
    for (const v of ticks(lo, 100, narrow ? 2 : 4).filter((t) => !narrow || t < 100)) {
      s('line', { class: v === 0 ? 'zero' : 'grid', x1: x(v), x2: x(v), y1: mt - 6, y2: H - mb }, g);
      label(g, f0(v) + '%', x(v), mt - 16, 'middle');
    }
    s('line', { class: 'ref', x1: x(D.cap), x2: x(D.cap), y1: mt - 6, y2: H - mb }, g);
    label(g, 'Cap', x(D.cap) + (narrow ? -5 : 5), mt - 16, narrow ? 'end' : 'start', 'ref-label');
    label(g, 'Typical', W, mt - 16, 'end');
    const tip = tooltip(box);
    let yy = mt;
    const hits = [];
    for (const it of items) {
      if (it.group) {
        s('circle', { cx: 5, cy: yy + GH / 2 + 3, r: 4.5, fill: it.color }, g);
        label(g, it.group, 16, yy + GH / 2 + 3, 'start', 'group-label');
        yy += GH;
        continue;
      }
      const d = it.row.d[sel], cy = yy + RH / 2;
      const hit = s('rect', { class: 'row-hit', x: 0, y: yy, width: W, height: RH, rx: 4 }, g);
      label(g, nameOf(it), 14, cy, 'start', 'row-label');
      s('rect', { class: 'bar', x: x(d.p10), y: cy - 3, width: Math.max(4, x(d.p90) - x(d.p10)), height: 6, rx: 3, fill: color }, g);
      s('line', { x1: x(d.p99), x2: x(d.p99), y1: cy - 6, y2: cy + 6, stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
      s('circle', { class: 'dot', cx: x(d.median), cy, r: 4.5, fill: color }, g);
      label(g, pct(d.median), W, cy, 'end', 'label');
      hits.push({ hit, it, cy });
      yy += RH;
    }
    const show = (k) => {
      hits.forEach((h2, j) => h2.hit.classList.toggle('is-on', j === k));
      const { it, cy } = hits[k], d = it.row.d[sel];
      tip.show(x(d.median), cy, it.row.rarity + ' · ' + ARMOR_NAME[it.row.armour] + ' armor · ' + HANDS_NAME[it.row.hands], [
        { value: pct(d.median), label: 'typical set' },
        { value: pct(d.p10) + ' – ' + pct(d.p90), label: 'middle 80%' },
        { value: pct(d.p99), label: 'top 1%' },
        { value: pct(d.best), label: 'best of ' + f0(D.sets) },
        { value: pct(d.reach50), label: 'of sets reach 50%' },
      ]);
    };
    const hide = () => { hits.forEach((h2) => h2.hit.classList.remove('is-on')); tip.hide(); };
    box.onpointermove = box.onpointerdown = (e) => {
      const py = e.clientY - svg.getBoundingClientRect().top;
      let k = -1;
      hits.forEach((h2, j) => { if (Math.abs(h2.cy - py) <= RH / 2) k = j; });
      if (k < 0) hide(); else show(k);
    };
    box.onpointerleave = hide;
  }

  function renderCaps() {
    const sel = state.type;
    draws.get($('#chase-chart'))();
    draws.get($('#random-chart'))();
    const typical = D.random.find((r) => r.rarity === 'Epic' && r.armour === 'any' && r.hands === 'weapon and shield').d[sel].median;
    const ch = D.chase[sel].median;
    const set = (k, v) => $$('[data-take="' + k + '"]').forEach((el) => { el.textContent = v; });
    set('typical', pct(typical));
    set('k100', pct(ch[2]));
    set('perfect', pct(ch[4]));
    const ro = $('#chase-readout');
    ro.replaceChildren();
    DROPS.forEach((d, i) => {
      const li = h('li', null, null, ro);
      h('span', null, i === 0 ? '1 Epic drop' : i === 4 ? d : d + ' drops', li);
      h('b', null, pct(ch[i]), li);
    });
    const tb = $('#random-table tbody');
    tb.replaceChildren();
    for (const it of randomRows()) {
      if (it.group) continue;
      const r = it.row, d = r.d[sel], tr = h('tr', null, null, tb);
      const rc = h('td', null, null, tr);
      h('span', 'rarity-dot', null, rc).style.background = cssVar('--rarity-' + r.rarity.toLowerCase());
      rc.append(r.rarity);
      h('td', null, ARMOR_NAME[r.armour], tr);
      h('td', null, HANDS_NAME[r.hands], tr);
      for (const v of [pct(d.median), pct(d.p10) + ' – ' + pct(d.p90), pct(d.p99), pct(d.best), pct(d.reach50), pct(d.reach75), pct(d.reach90)]) h('td', 'r', v, tr);
    }
  }

  // ---- Every stat ----------------------------------------------------------------------------------------------------------
  // The seven elements' powers (and resistances) share one formula and roll on the same items, so each pair of seven is one card.
  function buildStats() {
    const host = $('#stat-groups');
    const groups = [], merged = {};
    for (const st of D.stats) {
      const isEl = ELEMENTS.includes(st.group.toLowerCase()), name = isEl ? 'Elements' : st.group;
      let grp = groups.find((x) => x.name === name);
      if (!grp) groups.push((grp = { name, items: [] }));
      if (!isEl) grp.items.push([st]);
      else if (merged[st.kind]) merged[st.kind].push(st);
      else grp.items.push((merged[st.kind] = [st]));
    }
    for (const grp of groups) {
      const slug = grp.name.toLowerCase().replace(/[^a-z]+/g, '-');
      const sec = h('section', 'stat-group', null, host);
      sec.id = 'group-' + slug;
      h('h3', 'stat-group__title', grp.name, sec);
      const grid = h('div', 'stat-grid', null, sec);
      for (const list of grp.items) grid.appendChild(list.length > 1 ? elementCard(list) : statCard(list[0]));
    }
  }

  function curveTable(armor) {
    const tb = $('#curve-table tbody'), at = (r) => armor.curve.reduce((p, q) => (Math.abs(q[0] - r) < Math.abs(p[0] - r) ? q : p))[1];
    for (const [name, fmt] of [['Rating', f0], ['Less damage', (r) => pct(at(r))]]) {
      const tr = h('tr', null, null, tb);
      h('th', null, name, tr).scope = 'row';
      for (const r of [25, 50, 100, 150, 200, 300, 400, 500]) h('td', 'r', fmt(r), tr);
    }
  }

  function statCard(st) {
    const g = st.group.toLowerCase(), color = g === 'physical' ? typeColor('physical') : g === 'magic' || g === 'elements' ? typeColor('magic') : cssVar('--chart-accent');
    const card = h('article', 'stat-card frame');
    card.id = 'stat-' + st.id.slice(5).replace(/_/g, '-');
    h('h4', null, st.name, card);
    const what = st.what || TEXT[st.id];
    if (what) h('p', 'stat-card__what', what, card);
    const box = h('div', 'chart chart--small', null, card);
    box.tabIndex = 0;
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', st.name + ' against ' + st.axis.toLowerCase() + '. Base ' + valueText(st.kind, st.v.base) + '.');
    const dl = h('dl', 'stat-nums', null, card);
    for (const [name, value, eff] of [['Base', valueText(st.kind, st.v.base), effectShort(st.kind, st.f.base)]]) {
      const div = h('div', null, null, dl);
      h('dt', null, name, div);
      h('dd', null, value, div);
      if (eff) h('dd', 'stat-nums__effect', eff, div);
    }
    draws.set(box, () => drawStat(box, st, color, false));
    return card;
  }

  const MERGED = {
    times: ['Element Power', 'Fire, Frost, Lightning, Nature, Arcane, Holy, Dark: all alike. Starts at 0 and adds to Spell Power before the curve: 10 and 10 = \u00d71.2. Holy also scales heals and shields.'],
    rating: ['Element Resistance', 'Fire, Frost, Lightning, Nature, Arcane, Holy, Dark: all alike. Adds to Magic Resistance.'],
  };
  function elementCard(list) {
    const kind = list[0].kind, [name, what] = MERGED[kind];
    const st = Object.assign({}, list[0], { id: 'stat.element_' + (kind === 'times' ? 'power' : 'resistance'), name, what, group: 'Elements' });
    const card = statCard(st);
    card.classList.add('stat-card--wide');
    h('p', 'stat-card__fine', 'Some bases add one as an implicit, on top.', card);
    return card;
  }

  // ---- Prefixes and suffixes ---------------------------------------------------------------------------------------------
  function buildMods() {
    const lt = $('#layouts-table tbody');
    for (const r of [...RARITIES, 'Legendary']) {
      const tr = h('tr', null, null, lt), th = h('th', null, null, tr);
      th.scope = 'row';
      h('span', 'rarity-dot', null, th).style.background = cssVar('--rarity-' + r.toLowerCase());
      th.append(r);
      const n = (D.layouts[r] || []).map((m) => m[0] + m[1]), lo = n.length ? Math.min(...n) : 0, max = Math.max(0, ...n);
      h('td', null, String(max), tr);   // one number per rarity (user)
      h('td', null, (max === 0 ? 'None' : lo === max ? String(max) : lo + ' or ' + max) + (r === 'Legendary' ? ' (one locked)' : ''), tr);
    }
    for (const [suffix, odds, name] of [['', D.tiers, 'Tier odds'], ['-leg', D.legTiers, 'Legendary tier odds']]) {
      const bar = $('#tier-bar' + suffix), leg = $('#tier-legend' + suffix);
      odds.forEach((t, i) => {
        const tier = 6 - i, seg = h('div', 'seg' + (tier <= 3 ? ' seg--light' : ''), t >= 12 ? 'Tier ' + tier : null, bar);
        seg.style.flex = t + ' 1 0';
        seg.style.background = 'var(--tier-' + tier + ')';
        const li = h('li', null, null, leg);
        h('span', 'key key--swatch', null, li).style.background = 'var(--tier-' + tier + ')';
        li.append('Tier ' + tier + ' ');
        h('b', null, pct(t), li);
      });
      bar.setAttribute('aria-label', name + ': ' + odds.map((t, i) => 'tier ' + (6 - i) + ' ' + pct(t)).join(', '));
    }
    for (const side of ['prefix', 'suffix']) {
      const tr = h('tr', null, null, $('#mods-' + side + ' thead'));
      h('th', null, 'Modifier', tr).scope = 'col';
      h('th', 'r', 'Chance', tr).scope = 'col';
      D.tiers.forEach((t, i) => {
        const th = h('th', null, 'Tier ' + (6 - i), tr);
        th.scope = 'col';
        h('span', 'odds', pct(t), th);
      });
    }
    const sel = $('#item-select');
    for (const [id, name] of D.items) sel.appendChild(new Option(name, id));
    sel.value = state.item;
    sel.onchange = () => { state.item = sel.value; renderMods(); };
  }

  function renderMods() {
    const item = state.item;
    for (const side of ['prefix', 'suffix']) {
      const tb = $('#mods-' + side + ' tbody'), fams = D.families.filter((f) => f.side === side && f.items.includes(item));
      tb.replaceChildren();
      for (const f of fams) {
        const tr = h('tr', null, null, tb);
        h('th', null, f.stat + (f.pct ? ' %' : ''), tr).scope = 'row';
        h('td', 'r', pct(f.chance[item]), tr);
        for (const t of f.tiers) {
          const td = h('td', null, null, tr);
          if (f.tiers.length === 3) td.colSpan = 2;   // flat regen: each of its 3 tiers has two columns' odds
          h('span', 'roll', '+' + t.roll[item].replace('-', '–') + f.unit, td);
          h('span', 'tname', t.name, td);
        }
      }
      $$('[data-mods="' + side + '"]').forEach((el) => { el.textContent = String(fams.length); });
    }
  }

  // ---- Every item ----------------------------------------------------------------------------------------------------------
  const SLOTS = [['Weapons', ['Melee weapon', 'Shield', 'Spellbook']], ['Head', ['Head']], ['Chest', ['Chest']], ['Legs', ['Legs']],
    ['Hands', ['Hands']], ['Feet', ['Feet']], ['Rings', ['Ring']], ['Amulets', ['Amulet']]];
  function buildItems() {
    const host = $('#item-groups');
    for (const [title, slots] of SLOTS) {
      const list = D.gear.filter((i) => slots.includes(i.slot)), weapons = title === 'Weapons', jewelry = !list[0].values.length;
      if (!weapons && !jewelry) list.sort((a, b) => ARMOR.indexOf(a.type.toLowerCase()) - ARMOR.indexOf(b.type.toLowerCase()) || a.name.localeCompare(b.name));
      const card = h('div', 'card frame card--table', null, host);
      h('span', 'count', String(list.length), h('h2', 'card__title', title + ' ', card));
      const table = h('table', 'gtable gtable--items' + (jewelry ? ' gtable--jewelry' : ''), null, h('div', 'scroll', null, card));
      const head = h('tr', null, null, h('thead', null, null, table)), tb = h('tbody', null, null, table);
      const col = (text, cls) => { const th = h('th', cls, text, head); th.scope = 'col'; return th; };
      col('Icon');
      col('Item');
      if (!jewelry) {
        col('Type');
        for (const r of [...RARITIES, 'Legendary']) col(r, 'r').style.color = cssVar('--rarity-' + r.toLowerCase());
      }
      col('Implicit');
      for (const i of list) {
        const tr = h('tr', null, null, tb), img = h('img', null, null, h('td', 'item-icon', null, tr));
        img.loading = 'lazy';
        img.width = img.height = 64;
        img.alt = '';
        img.src = 'assets/img/items/' + i.id + '.webp';
        const name = h('th', null, i.name, tr);
        name.scope = 'row';
        const sub = [i.hands, i.classes.join(', ')].filter(Boolean).join(' \u00b7 ');
        if (sub) h('span', 'item-sub', sub, name);
        if (!jewelry) {
          h('td', weapons ? null : 'armor-' + i.type.toLowerCase(), i.type, tr);
          i.values.forEach((v) => {
            const td = h('td', 'r', v.replace('-', '\u2013'), tr);
            if (weapons) h('span', 'item-sub', i.what, td);
          });
        }
        h('td', 'item-implicit', i.implicit.replace('-', '\u2013'), tr);
      }
    }
  }

  // ---- Start ---------------------------------------------------------------------------------------------------------------
  function bindText() {
    const date = new Date(D.updated + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
    const bind = { version: D.version, updated: date, sets: f0(D.sets), trials: f0(D.trials) };
    $$('[data-bind]').forEach((el) => { el.textContent = bind[el.dataset.bind]; });
    const ex = Object.fromEntries(D.examples.map((e) => [e.id, e]));
    $$('[data-ex]').forEach((el) => { const e = ex[el.dataset.ex]; if (e) el.textContent = pct(e.reduction); });
    $$('[data-ex-rating]').forEach((el) => { const e = ex[el.dataset.exRating]; if (e) el.textContent = f0(e.rating); });
  }

  // Stats, Items, Modifiers, Sims: the hash picks the tab (ARIA tabs: arrows move between them).
  function tabs() {
    const list = $$('[role="tab"]'), id = (t) => t.getAttribute('aria-controls');
    const show = (want, focus) => {
      const tab = list.find((t) => id(t) === want) || list[0];
      for (const t of list) {
        t.setAttribute('aria-selected', String(t === tab));
        t.tabIndex = t === tab ? 0 : -1;
        document.getElementById(id(t)).hidden = t !== tab;
      }
      if (focus) tab.focus();
    };
    const go = (t, focus) => { history.replaceState(null, '', '#' + id(t)); show(id(t), focus); };
    for (const t of list) {
      t.onclick = (e) => { e.preventDefault(); go(t); };
      t.onkeydown = (e) => {
        const i = list.indexOf(t), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
        if (j == null) return;
        e.preventDefault();
        go(list[(j + list.length) % list.length], true);
      };
    }
    window.addEventListener('hashchange', () => show(location.hash.slice(1)));
    show(location.hash.slice(1));
  }

  function start(data) {
    D = data;
    const armor = D.stats.find((x) => x.id === 'stat.armor'), big = $('#curve-chart');
    draws.set(big, () => drawStat(big, armor, cssVar('--chart-accent'), true));
    buildStats();
    curveTable(armor);
    bindText();
    const chase = $('#chase-chart'), rand = $('#random-chart');
    draws.set(chase, () => drawChase(chase));
    draws.set(rand, () => drawRandom(rand));
    buildItems();
    buildMods();
    renderMods();
    const ts = $('#type-select');
    ts.value = state.type;
    ts.onchange = () => { state.type = ts.value; renderCaps(); };
    const widths = new Map();
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const w = Math.round(e.contentRect.width);
        if (!w || widths.get(e.target) === w) continue;   // a hidden tab keeps its drawing
        widths.set(e.target, w);
        draws.get(e.target)();
      }
    });
    for (const box of draws.keys()) ro.observe(box);
    renderCaps();
  }

  tabs();
  fetch('assets/data/gear.json')
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(start)
    .catch((err) => {
      $('.gear-error').hidden = false;
      console.error('gear.json', err);
    });
})();

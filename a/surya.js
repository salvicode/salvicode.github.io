/* Сурья Намаскар А: сцена и полоса, которую тянут. */
(function () {
  'use strict';
  const Y = window.Yogi, root = document.querySelector('[data-surya]'); if (!Y || !root) return;
  const $ = s => root.querySelector(s), cv = $('canvas'), ctx = cv.getContext('2d'), bar = $('[data-bar]'), strip = $('[data-strip]'), knob = $('[data-sun]'), btn = $('[data-play]'), TXT = JSON.parse($('script[type="application/json"]').textContent);
  const { lerp, clamp, smooth, END, MARKS, SEGS } = Y, calm = matchMedia('(prefers-reduced-motion: reduce)');
  Y.load('head', 'head'); Y.load('shut', 'shut'); Y.ready().then(() => { thumbs(); dirty = true; }); root.classList.add('on'); let sd = null;

  /* полоса: позы стоят ровно, время внутри отрезков течёт как надо */
  const HOLD = SEGS[0].a, U = [], dog = SEGS.find(s => s.hold); let acc = 0;
  MARKS.forEach((m, i) => { if (i) acc += .8; U.push([acc, m.t]); acc += .3; U.push([acc, m.t + HOLD]); if (m.pose === 'dog') { acc += .7; U.push([acc, dog.b + HOLD]); } });
  const UMAX = acc, map = (v, a, b) => { let i = 0; while (i < U.length - 2 && U[i + 1][a] < v) i++; const p = U[i], q = U[i + 1]; return lerp(p[b], q[b], clamp((v - p[a]) / (q[a] - p[a]), 0, 1)); };
  const u2t = u => map(u * UMAX, 0, 1), t2u = t => map(t, 1, 0) / UMAX;

  /* Поза и дыхание в момент t берутся вместе: отрезок — это движение В позу, он же владеет остановкой после отметки.
     Поэтому подпись позы и вдох или выдох не могут разойтись, в какую бы сторону ни тянули. */
  const SEQ = [{ a: 0, b: 0, k: 0 }]; { let k = 0; SEGS.forEach(s => SEQ.push(Object.assign({ k: s.hold ? k : ++k }, s))); }
  function breath(t) {
    const s = SEQ.find(s => t < s.b + HOLD - 1e-6) || SEQ[SEQ.length - 1], k = s.k; if (!k) return { dir: 'even', v: 0, lung: 0, n: 0, k };
    const v = clamp((t - s.a) / (s.b - s.a), 0, 1);
    if (!s.hold) return { dir: s.br, v, lung: s.br === 'in' ? smooth(v) : 1 - smooth(v), n: 0, k };
    const c = Math.min(v * s.hold, s.hold - .001), n = c | 0, w = c - n, inh = w < .48; return { dir: inh ? 'in' : 'out', v: inh ? w / .48 : (w - .48) / .52, lung: inh ? smooth(w / .48) : 1 - smooth((w - .48) / .52), n: n + 1, of: s.hold, k };
  }
  const DUR = s => s.hold ? 17 : s.to === 'chat' ? 5.4 : s.len > 1.5 ? 4.6 : 3.3; // секунды на отрезок
  const rate = t => { for (const s of SEGS) { if (t < s.a) return .45; if (t < s.b) return (s.b - s.a) / DUR(s); } return .45; };

  /* ---------- фон ---------- */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const PAL = [ // рассвет → утро → день
    { sky: '#f7c9a4', r1: '#fbd9b4', r2: '#fee9c8', sun: '#a84545', far: '#c98f86', snow: '#fff3e2', mid: '#8f6470', lake: '#f6cfae', shore: '#6b4f5c', gr: '#d3b48a', cl: '#fff6ea' },
    { sky: '#fad6ab', r1: '#fce2bd', r2: '#feeed2', sun: '#b64c43', far: '#b99793', snow: '#fff6e8', mid: '#77707f', lake: '#f3dab9', shore: '#55586a', gr: '#c9b58a', cl: '#fff8ee' },
    { sky: '#f6e3bf', r1: '#f9ebcf', r2: '#fdf4e0', sun: '#c4553f', far: '#9fa3aa', snow: '#fdf6e8', mid: '#637482', lake: '#d8dac4', shore: '#46606a', gr: '#b3ab88', cl: '#fffaf0' },
    { sky: '#b6dde0', r1: '#c9e6e5', r2: '#e0f0ea', sun: '#dd7a45', far: '#8daab3', snow: '#fbfaf3', mid: '#527f89', lake: '#a4cdd2', shore: '#3f6a70', gr: '#b5bc98', cl: '#ffffff' }
  ].map(p => { const r = {}; for (const k in p) r[k] = hex(p[k]); return r; });
  const mix = (k, p) => { const i = p < .26 ? 0 : p < .58 ? 1 : 2, v = smooth([p / .26, (p - .26) / .32, (p - .58) / .42][i]), a = PAL[i][k], b = PAL[i + 1][k]; return `rgb(${a.map((c, j) => Math.round(lerp(c, b[j], v)))})`; };
  const PEAK = [[-.1, .2], [.03, .46], [.08, .4], [.15, .72], [.2, .58], [.25, .66], [.33, .34], [.4, .5], [.47, .38], [.55, .82], [.61, .62], [.66, .7], [.74, .36], [.82, .56], [.88, .48], [.94, .66], [1.02, .4], [1.1, .5]];
  const HILL = [[-.1, .3], [.08, .55], [.2, .3], [.34, .62], [.5, .28], [.63, .5], [.78, .24], [.92, .52], [1.1, .3]];
  let W = 0, Hh = 0, S = 1, ox = 0, oy = 0, dpr = 1, wide = false, cardR = 0;
  function size() {
    const r = cv.parentNode.getBoundingClientRect(); W = r.width; Hh = r.height; if (!W) return; dpr = Math.min(window.devicePixelRatio || 1, 2.5); cv.width = W * dpr; cv.height = Hh * dpr;
    wide = W > 860; cardR = wide ? $('.say').getBoundingClientRect().right - r.left : 0; S = wide ? Math.min(Hh / 2.75, W / 3.6) : Math.min(W / 2.23, Hh / 2.62); ox = wide ? W * (W < 1180 ? .765 : .735) : W / 2 + .24 * S; oy = Hh - (wide ? .3 : .2) * S; thumbs(); dirty = true;
  }
  function ridge(a, base, h, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-20, base + 2); a.forEach(p => ctx.lineTo(p[0] * W, base - p[1] * h)); ctx.lineTo(W + 20, base + 2); ctx.fill(); }
  function scene(t, br) {
    const p = clamp(t / (END * .82), 0, 1), hz = oy - .5 * S, c = k => mix(k, p);
    ctx.fillStyle = c('sky'); ctx.fillRect(0, 0, W, Hh);
    const sx = wide ? ox + .78 * S : ox + .22 * S, sy = lerp(hz - .18 * S, Math.max(.42 * S, oy - 2.05 * S), smooth(p) * .96), R = S * (.3 + .045 * br.lung);
    const disc = (r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill(); };
    disc(R * 4.1 + S * .12 * br.lung, c('r1')); disc(R * 2.3 + S * .1 * br.lung, c('r2')); disc(R, c('sun'));
    // облака
    ctx.fillStyle = c('cl'); ctx.globalAlpha = .85;
    for (const q of [[.1, 1.62, .5], [.52, 1.98, .36], [.86, 1.36, .42]]) { const x = (((q[0] + t * .006) % 1.2) - .1) * W, y = oy - q[1] * S, w = q[2] * S, h = .055 * S; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.roundRect(x + w * .22, y - h * .8, w * .5, h, h / 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    // слово дыхания: заполняется вместе с лёгкими
    if (br.k) {
    const word = TXT[br.dir], pad = W * .05, x0 = wide ? cardR + 28 : pad, room = ox - .46 * S - x0; // только свободное место: правее карточки и левее головы в любой позе
    const font = f => { ctx.font = `${f}px "Dela Gothic One",sans-serif`; return ctx.measureText(word).width; }; ctx.textBaseline = 'alphabetic';
    let fs = wide ? Math.min(S * .5, 150) : Math.min(W * .155, S * .5), tw = font(fs); if (tw > room) { fs *= room / tw; tw = font(fs); }
    const wx = wide ? clamp(ox - 1.5 * S - tw * .35, x0, x0 + room - tw) : x0, wy = wide ? oy - 1.5 * S : fs * 1.12; Y.word = { l: wx, r: wx + tw, t: wy - fs * .8, b: wy + fs * .2, maxr: x0 + room, card: cardR, W }; Y.geo = { S, ox, oy }; ctx.fillStyle = c('mid'); ctx.globalAlpha = .2; ctx.fillText(word, wx, wy);
    ctx.save(); ctx.beginPath(); const a = br.v; if (br.dir === 'in') ctx.rect(wx, wy + fs * .3 - fs * 1.4 * a, tw, fs * 1.4); else ctx.rect(wx, wy - fs * 1.1 + fs * 1.4 * a, tw, fs * 1.4); ctx.clip(); ctx.globalAlpha = .85; ctx.fillText(word, wx, wy); ctx.restore(); ctx.globalAlpha = 1; }
    // горы, озеро, берег
    const mh = wide ? .62 * S : .5 * S; ridge(PEAK, hz, mh * 1.35, c('far'));
    ctx.fillStyle = c('snow'); PEAK.forEach((q, i) => { if (q[1] < .56) return; const x = q[0] * W, y = hz - q[1] * mh * 1.35, L = PEAK[i - 1], N = PEAK[i + 1], e = .3, g = (n, k) => [lerp(x, n[0] * W, k), lerp(y, hz - n[1] * mh * 1.35, k)]; const l = g(L, e), r = g(N, e), m = (l[0] + r[0]) / 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(...r); ctx.lineTo(lerp(r[0], m, .5), r[1] - mh * .05); ctx.lineTo(m, Math.max(l[1], r[1]) + mh * .03); ctx.lineTo(lerp(l[0], m, .5), l[1] - mh * .05); ctx.lineTo(...l); ctx.fill(); });
    ridge(HILL, hz, mh * .5, c('mid'));
    ctx.fillStyle = c('lake'); ctx.fillRect(0, hz, W, oy - hz); ctx.save(); ctx.beginPath(); ctx.rect(0, hz, W, oy - hz); ctx.clip(); ctx.fillStyle = c('sun'); ctx.globalAlpha = .55;
    for (let i = 0; i < 5; i++) { const w = R * (1.7 - i * .22) * (1 + .12 * Math.sin(t * 3 + i * 1.7)); ctx.beginPath(); ctx.roundRect(sx - w / 2 + Math.sin(t * 2 + i) * S * .02, hz + S * (.03 + i * .065), w, S * .022, S * .011); ctx.fill(); } ctx.restore();
    ctx.fillStyle = c('shore'); ctx.fillRect(0, oy - .17 * S, W, .05 * S); ctx.fillStyle = c('gr'); ctx.fillRect(0, oy - .13 * S, W, Hh);
    // коврик
    const q = (x, z, d) => [ox + (x - z * .3) * S, oy + z * .17 * S + (d || 0)], M = (z0, z1, x0, x1, col, d) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(...q(x0, z0, d)); ctx.lineTo(...q(x1, z0, d)); ctx.lineTo(...q(x1, z1, d)); ctx.lineTo(...q(x0, z1, d)); ctx.fill(); };
    ctx.strokeStyle = Y.C.ink; ctx.lineJoin = 'round'; ctx.lineWidth = S * .02;
    ctx.beginPath(); ctx.moveTo(...q(-1.36, -.34)); ctx.lineTo(...q(.6, -.34)); ctx.lineTo(...q(.6, .34)); ctx.lineTo(...q(.6, .34, S * .022)); ctx.lineTo(...q(-1.36, .34, S * .022)); ctx.lineTo(...q(-1.36, .34)); ctx.closePath(); ctx.stroke();
    M(.34, .34, -1.36, .6, '#762e2f'); ctx.fillStyle = '#762e2f'; ctx.fillRect(q(-1.36, .34)[0], q(0, .34)[1] - 1, 1.96 * S, S * .022 + 1); M(-.34, .34, -1.36, .6, '#a84545'); M(-.34, .34, .48, .51, '#e8bd70'); M(-.34, .34, -1.27, -1.24, '#e8bd70');
  }

  /* ---------- кадр ---------- */
  let t = 0, goal = 0, playing = false, last = 0, dirty = true, shown = -1, ps = null, lag = { x: 0, y: 0, vx: 0, vy: 0, hair: 0, vh: 0 }, blink = 0, nextBlink = 2, clock = 0, seen = true, drag = false;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!seen || document.hidden || !W) return;
    clock += dt; if (playing) { goal += rate(goal) * dt; if (goal >= END) { goal = END; play(false); } t = goal; } else { const d = goal - t, m = (drag || sd ? 45 : 11) * dt; t += clamp(d * (1 - Math.exp(-dt * 16)), -m, m); if (Math.abs(goal - t) < .0008) t = goal; }
    const br = breath(t), idle = calm.matches ? 0 : Math.sin(clock * 1.5) * .25, s = Y.solve(Y.pose(t), (br.lung - .5) * 1.2 + idle);
    // запаздывание ткани и волос
    if (ps && !calm.matches) { const v = k => clamp((s[k].x - ps[k].x) / dt, -3, 3), w = k => clamp((s[k].y - ps[k].y) / dt, -3, 3), tx = -v('sc') * .018, ty = -w('sc') * .018, th = -clamp((s.ha - ps.ha) / dt, -4, 4) * 1.1 - v('head') * 1.3;
      const sp = (p, q, g, k, d) => { lag[q] += ((g - lag[p]) * k - lag[q] * d) * dt; lag[p] += lag[q] * dt; }; sp('x', 'vx', tx, 190, 15); sp('y', 'vy', ty, 190, 15); sp('hair', 'vh', th, 260, 13); lag.x = clamp(lag.x, -.04, .04); lag.y = clamp(lag.y, -.04, .04); lag.hair = clamp(lag.hair, -7, 7); }
    ps = s; nextBlink -= dt; if (nextBlink < 0) { blink = 1; nextBlink = 2.4 + Math.random() * 3; } blink = Math.max(0, blink - dt * 7);
    const k = br.k, still = t === goal && !playing && !dirty && calm.matches; if (still) return; dirty = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); scene(t, br); Y.shadow(ctx, S, ox, oy, s);
    Y.draw(ctx, S, ox, oy, s, { lag, face: { blink: MARKS[k].pose === 'dog' && br.n || MARKS[k].pose === 'utta' ? 1 : blink * 1.6 } });
    const u = t2u(t); knob.style.transform = `translateX(${u * (bar.clientWidth - knob.offsetWidth)}px)`; bar.style.setProperty('--u', u);
    bar.setAttribute('aria-valuenow', Math.round(u * 100)); label(k, br);
  }
  const el = { n: $('[data-n]'), name: $('[data-name]'), sa: $('[data-sa]'), cue: $('[data-cue]'), br: $('[data-breath]') }; let lb = '';
  function label(k, br) {
    const b = TXT[br.dir] + (br.n ? ` ${br.n}/${br.of}` : ''); if (b !== lb) { el.br.textContent = lb = b; el.br.dataset.dir = br.dir; }
    if (k === shown) return; shown = k; const p = TXT.poses[k]; el.n.textContent = k + 1; el.name.textContent = p[0]; el.sa.textContent = p[1]; el.cue.textContent = p[2]; bar.setAttribute('aria-valuetext', `${k + 1}. ${p[0]}, ${TXT[p[3]]}`);
    strip.querySelectorAll('i').forEach((e, i) => e.classList.toggle('is', i === k));
  }
  function thumbs() { // силуэты над полосой нарисованы тем же скелетом
    const w = bar.clientWidth, kw = knob.offsetWidth, g = (w - kw) / UMAX, s = Math.min(g * .56, 42), h = Math.ceil(s * 2.35); strip.style.height = h + 'px';
    if (!strip.children.length) MARKS.forEach(() => { const i = document.createElement('i'); i.appendChild(document.createElement('canvas')); strip.appendChild(i); });
    const keep = Object.assign({}, Y.C); [...strip.children].forEach((e, i) => { const c = e.firstChild, cw = Math.ceil(s * 2.6); c.width = cw * 3; c.height = h * 3; c.style.width = cw + 'px'; c.style.height = h + 'px'; const k = Y.solve(Y.pose(MARKS[i].t)), low = MARKS[i].pose, back = { chat: 1, updog: 1, dog: 1 }[low]; e.style.left = kw / 2 + t2u(MARKS[i].t) * (w - kw) + 'px';
      for (const q in Y.C) Y.C[q] = '#14202b'; const x = c.getContext('2d'); x.scale(3, 3); const sc = back ? s * .86 : s; Y.draw(x, sc, cw / 2 + (back ? .55 * sc : 0), h - 2, k, { ink: .6 }); Object.assign(Y.C, keep); });
  }
  function play(v) { playing = v; if (v && goal >= MARKS[MARKS.length - 1].t - .02) { goal = t = 0; } btn.setAttribute('aria-pressed', v); btn.querySelector('span').textContent = v ? TXT.pause : TXT.play; root.classList.toggle('playing', v); }
  const go = u => { goal = u2t(clamp(u, 0, 1)); dirty = true; };
  btn.addEventListener('click', () => { play(!playing); });
  // полоса: горизонтальный жест наш, вертикальный остаётся прокрутке (touch-action: pan-y)
  const fromX = e => { const r = bar.getBoundingClientRect(), k = knob.offsetWidth; return (e.clientX - r.left - k / 2) / (r.width - k); };
  bar.addEventListener('pointerdown', e => { if (e.button) return; drag = true; play(false); root.classList.add('touched'); bar.setPointerCapture(e.pointerId); go(fromX(e)); });
  bar.addEventListener('pointermove', e => { if (drag) go(fromX(e)); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => bar.addEventListener(n, () => { drag = false; }));
  // саму сцену тоже можно тянуть
  const stage = cv.parentNode;
  stage.addEventListener('pointerdown', e => { if (e.button || e.target.closest('a,button')) return; sd = { x: e.clientX, u: t2u(goal), on: false, id: e.pointerId }; });
  stage.addEventListener('pointermove', e => { if (!sd) return; const d = e.clientX - sd.x; if (!sd.on && Math.abs(d) > 6) { sd.on = true; play(false); root.classList.add('touched'); stage.setPointerCapture(sd.id); } if (sd.on) go(sd.u + d / Math.min(W, 900) * .8); });
  ['pointerup', 'pointercancel'].forEach(n => stage.addEventListener(n, () => { sd = null; }));
  bar.addEventListener('keydown', e => {
    const step = d => { let i = 0; if (d > 0) { i = MARKS.findIndex(m => m.t > goal + .05); if (i < 0) i = MARKS.length - 1; } else { MARKS.forEach((m, j) => { if (m.t < goal - .05) i = j; }); } goal = MARKS[i].t; };
    const A = { ArrowRight: () => step(1), ArrowUp: () => step(1), ArrowLeft: () => step(-1), ArrowDown: () => step(-1), Home: () => goal = 0, End: () => goal = END, PageUp: () => step(1), PageDown: () => step(-1), ' ': () => play(!playing) }[e.key];
    if (A) { e.preventDefault(); if (e.key !== ' ') play(false); dirty = true; A(); root.classList.add('touched'); }
  });
  new IntersectionObserver(e => { seen = e[0].isIntersecting; last = performance.now(); }).observe(cv); new ResizeObserver(size).observe(cv.parentNode);
  const q = new URLSearchParams(location.search).get('t'); size(); if (document.fonts) document.fonts.load('40px "Dela Gothic One"', TXT.in).then(() => { dirty = true; });
  if (q !== null) { t = goal = +q; } else if (!calm.matches) setTimeout(() => { if (!root.classList.contains('touched') && !playing) play(true); }, 900);
  requestAnimationFrame(frame);
})();

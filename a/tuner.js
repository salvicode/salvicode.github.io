/* «Настройка»: приёмник, в котором шум становится делом. Ответы написаны заранее. */
(function () {
  'use strict';
  const Y = window.Yogi, root = document.querySelector('[data-tuner]'); if (!Y || !root) return; const $ = s => root.querySelector(s), cv = $('canvas'), ctx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)'), { lerp, clamp, smooth } = Y, TAU = Math.PI * 2;
  const D = JSON.parse($('script[type="application/json"]').textContent), bar = $('[data-dial]'), needle = $('[data-needle]'), knob = $('[data-knob]'), out = $('[data-out]'), ask = $('[data-ask]'), live = $('[data-live]'), card = $('[data-card]'), st = $('[data-station]'), tabs = [...root.querySelectorAll('[data-task]')]; Y.load('laptop', 'laptop'); Y.ready().then(() => { once = true; }); root.classList.add('on');
  let u = 0, goal = 0, task = 0, W = 0, H = 0, S, ox, oy, dpr, wide, seen = true, last = 0, clock = 0, dots = [], lay = [], moved = false, tw = 0, said = '', hubs = [], once = true;
  const hash = i => { let x = Math.imul(i + 1, 374761393); x = Math.imul(x ^ x >>> 13, 1274126177); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
  const clear = v => { const s = Math.round(v), d = Math.abs(v - s), lock = 1 - smooth((d - .1) / .3); return [.12, .5, .78, 1][s] * lerp(.3, 1, lock); }; // чистота сигнала: у станции ясно, между ними шипит
  /* рисунки, из которых берутся точки */
  const ICON = {
    bill(x) { x.beginPath(); x.moveTo(-38, -50); x.lineTo(38, -50); x.lineTo(38, 50); for (let i = 0; i < 6; i++) x.lineTo(38 - (i + .5) * 12.7, i % 2 ? 50 : 38); x.lineTo(-38, 50); x.closePath(); x.stroke(); for (const q of [-28, -10, 8]) { x.beginPath(); x.moveTo(-24, q); x.lineTo(q === -28 ? 2 : 10, q); x.moveTo(18, q); x.lineTo(25, q); x.stroke(); } },
    table(x) { x.strokeRect(-54, -42, 108, 84); for (const q of [-14, 14]) { x.beginPath(); x.moveTo(-54, q); x.lineTo(54, q); x.stroke(); } for (const q of [-18, 18]) { x.beginPath(); x.moveTo(q, -42); x.lineTo(q, 42); x.stroke(); } x.fillRect(-50, -10, 28, 20); },
    chat(x) { x.beginPath(); x.roundRect(-50, -40, 100, 66, 16); x.stroke(); x.beginPath(); x.moveTo(-26, 27); x.lineTo(-32, 48); x.lineTo(-6, 27); x.stroke(); for (const q of [-22, 0, 22]) { x.beginPath(); x.arc(q, -7, 6, 0, TAU); x.fill(); } },
    cal(x) { x.beginPath(); x.roundRect(-48, -40, 96, 86, 8); x.stroke(); x.beginPath(); x.moveTo(-48, -16); x.lineTo(48, -16); x.moveTo(-22, -52); x.lineTo(-22, -32); x.moveTo(22, -52); x.lineTo(22, -32); x.stroke(); x.lineWidth = 11; x.beginPath(); x.moveTo(-20, 14); x.lineTo(-5, 29); x.lineTo(22, 0); x.stroke(); },
    ask(x) { x.font = '900 120px Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 6); },
    law(x) { x.font = '900 92px Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeRect(-44, -54, 88, 108); x.fillText('§', 0, 2); }
  }, PAIR = [['bill', 'table'], ['chat', 'cal'], ['ask', 'law']];
  function sample(draw, n, seed) { const c = document.createElement('canvas'); c.width = c.height = 150; const x = c.getContext('2d', { willReadFrequently: true }); x.translate(75, 75); x.lineWidth = 8; x.lineJoin = x.lineCap = 'round'; draw(x); const d = x.getImageData(0, 0, 150, 150).data, a = []; for (let i = 0; i < 22500; i++) if (d[i * 4 + 3] > 120) a.push(i); const r = []; for (let i = 0; i < n; i++) { let best, bd = -1; for (let t = 0; t < 9; t++) { const p = a[Math.floor(hash(seed + i * 11 + t) * a.length)], q = [(p % 150 - 75) / 50, -((p / 150 | 0) - 75) / 50]; let m = 9; for (const z of r) { const e = (z[0] - q[0]) ** 2 + (z[1] - q[1]) ** 2; if (e < m) m = e; } if (m > bd) { bd = m; best = q; } } r.push(best); } return r; }
  function layout() { // четыре раскладки облака: хаос, понятный предмет, предмет с инструментами, готовая схема
    const n = wide ? 340 : 250, [a, b] = PAIR[task], cx = 0, cy = 0, sz = .235; lay = [[], [], [], []];
    const big = sample(ICON[a], n, 3), half = Math.round(n * .42), A = sample(ICON[a], half, 5), B = sample(ICON[b], half, 9), near = sample(ICON[a], Math.round(n * .55), 4); hubs = [[-.66, .0], [-.05, .25], [.52, .19], [.6, -.2], [.05, -.26]];
    for (let i = 0; i < n; i++) {
      const t = hash(i) * TAU, r = Math.sqrt(hash(i + 999)); lay[0].push([cx + Math.cos(t) * r * 1.02, cy + Math.sin(t) * r * .42]); lay[1].push([big[i][0] * sz * 1.35, big[i][1] * sz * 1.35]);
      if (i < near.length) lay[2].push([-.5 + near[i][0] * sz * .95, near[i][1] * sz * .95]); else { const j = i - near.length, m = n - near.length, h = j % 3, q = [[.42, .27], [.66, .0], [.42, -.27]][h], o = j / m * TAU * 3; lay[2].push(j < m * .5 ? [q[0] + Math.cos(o * 5) * .075, q[1] + Math.sin(o * 5) * .075] : [lerp(-.2, q[0] - .08, (j - m * .5) / (m * .5)), lerp(0, q[1], (j - m * .5) / (m * .5))]); }
      if (i < half) lay[3].push([-.58 + A[i][0] * sz, A[i][1] * sz]); else if (i < half * 2) lay[3].push([.58 + B[i - half][0] * sz, B[i - half][1] * sz]); else { const j = i - half * 2, m = n - half * 2, v = j / m; lay[3].push(v < .6 ? [lerp(-.2, .2, v / .6), 0] : v < .8 ? [lerp(.2, .1, (v - .6) / .2), lerp(0, .09, (v - .6) / .2)] : [lerp(.2, .1, (v - .8) / .2), lerp(0, -.09, (v - .8) / .2)]); }
    }
    if (dots.length !== n) dots = Array.from({ length: n }, (_, i) => ({ x: lay[0][i][0], y: lay[0][i][1], a: hash(i + 77) * TAU, b: hash(i + 177), c: hash(i + 277) }));
  }
  function size() { const r = cv.parentNode.getBoundingClientRect(); W = r.width; H = r.height; if (!W) return; dpr = Math.min(devicePixelRatio || 1, 2.5); cv.width = W * dpr; cv.height = H * dpr; wide = W > 560; S = Math.min(H * .5, W * .52); ox = W / 2; oy = H - S * .09; layout(); once = true; }
  const KEY = 'абвгдежзиклмнопрстуфхцчшэюя#%&/=+*?0123456789';
  function text(c) { // помехи в тексте
    const k = Math.round(u), s = D.tasks[task].a[k]; if (s !== said) { said = s; tw = 0; } tw = Math.min(1, tw + .035); const bad = Math.abs(u - k) > .1 ? smooth((Math.abs(u - k) - .1) / .36) : 0, f = Math.floor(clock * 14); let r = '';
    for (let i = 0; i < s.length; i++) { const h = hash(i * 31 + f); r += s[i] === ' ' || s[i] === '\n' ? s[i] : (h < bad * .85 || i / s.length > tw) ? KEY[Math.floor(hash(i + f * 7) * KEY.length)] : s[i]; } if (out.textContent !== r) out.textContent = r; }
  let settled = -1, sig = '';
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!seen || document.hidden || !W) return; if (calm.matches && !once && Math.abs(goal - u) < .001) return; once = false; if (!calm.matches) clock += dt; else { clock += dt * .001; tw = 1; }
    u += (goal - u) * (1 - Math.exp(-dt * 13)); if (Math.abs(goal - u) < .0006) u = goal; const c = clear(u), i = Math.min(2, Math.floor(u)), v = u - i;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const av = oy - S * 1.16, R = Math.min(W * .47, av / .8), cy = av * .52, noise = (1 - c);
    // помехи: строки старого экрана
    if (!calm.matches) { ctx.fillStyle = '#3fd0d6'; const m = Math.round(70 * noise); for (let j = 0; j < m; j++) { const y = Math.random() * oy * .95, w = 6 + Math.random() * 46; ctx.globalAlpha = .05 + Math.random() * .16; ctx.fillRect(Math.random() * W, y, w, 2); } ctx.globalAlpha = 1; }
    // облако
    for (let j = 0; j < dots.length; j++) { const d = dots[j], e = smooth(clamp((v - d.b * .25) / .7, 0, 1)), a = lay[i][j], b = lay[i + 1][j], amp = noise * noise * .2 + .004, tx = lerp(a[0], b[0], e) + Math.sin(clock * (1.3 + d.b * 2) + d.a) * amp, ty = lerp(a[1], b[1], e) + Math.cos(clock * (1.1 + d.c * 2) + d.a * 2) * amp, k = 1 - Math.exp(-dt * 12); d.x += (tx - d.x) * k; d.y += (ty - d.y) * k; }
    const al = smooth((u - 1.5) / .45) * (1 - smooth((u - 2.25) / .4)); if (al > .01) { ctx.font = `600 ${wide ? 15 : 13}px "Golos Text",sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#e9f2f0'; ctx.globalAlpha = al; D.tasks[task].tools.forEach((n, j) => { const q = [[.42, .27], [.66, 0], [.42, -.27]][j]; ctx.fillText(n, ox + q[0] * R, cy - q[1] * R - R * .1); }); ctx.globalAlpha = 1; }
    for (let j = 0; j < dots.length; j++) { const d = dots[j], warm = d.c < .2 + c * .8 * smooth(u / 3); ctx.fillStyle = warm && u > .4 ? '#ffb52e' : d.c < .5 ? '#3fd0d6' : '#c9564a'; ctx.globalAlpha = lerp(.55, 1, c); const r = R * (.0085 + d.b * .005); ctx.beginPath(); ctx.arc(ox + d.x * R, cy - d.y * R, r, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.fillStyle = '#1b4552'; ctx.beginPath(); ctx.arc(ox, oy - S * .84, S * (.4 + .02 * c), 0, TAU); ctx.fill();
    // волна сигнала между облаком и головой
    ctx.beginPath(); const wy = oy - S * .02; for (let x = 0; x <= W; x += 3) { const env = Math.pow(Math.abs(x / W - .5) * 2, .8), y = Math.sin(x * .05 + clock * 4) * S * .05 * c * env + (hash(Math.floor(x / 3) + Math.floor(clock * 24) * 97) - .5) * S * .3 * noise * noise * env; x ? ctx.lineTo(x, wy - S * .34 + y) : ctx.moveTo(x, wy - S * .34 + y); } ctx.strokeStyle = '#ffb52e'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = '#0b141b'; ctx.fillRect(0, oy - S * .03, W, H); ctx.fillStyle = '#a84545'; ctx.beginPath(); ctx.ellipse(ox, oy, S * .76, S * .085, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e8bd70'; ctx.lineWidth = S * .012; ctx.beginPath(); ctx.ellipse(ox, oy, S * .69, S * .068, 0, 0, TAU); ctx.stroke();
    const b = calm.matches ? 0 : Math.sin(clock * 1.3); Y.lotus(ctx, S, ox, oy, { name: 'laptop', breathe: b });
    // приборы
    needle.style.transform = `translateX(${u / 3 * (bar.clientWidth - needle.offsetWidth)}px)`; knob.style.transform = `rotate(${-135 + u * 90}deg)`; root.style.setProperty('--c', c.toFixed(3)); text(c); const k = Math.round(u); if (k !== settled) { settled = k; st.textContent = D.st[k][1]; $('[data-freq]').textContent = D.st[k][0]; root.dataset.k = k; bar.setAttribute('aria-valuetext', D.st[k][0] + '. ' + D.st[k][1]); } bar.setAttribute('aria-valuenow', Math.round(u / 3 * 100));
    card.style.setProperty('--in', smooth((u - 2.55) / .4)); const sg = task + ':' + k; if (Math.abs(u - goal) < .02 && Math.abs(u - k) < .12 && sig !== sg && moved) { sig = sg; live.textContent = D.st[k][1] + '. ' + D.tasks[task].a[k]; }
  }
  const snap = () => { const k = Math.round(goal); if (Math.abs(goal - k) < .24) goal = k; once = true; }, set = g => { goal = clamp(g, 0, 3); moved = true; once = true; root.classList.add('touched'); };
  function pick(n) { task = n; tabs.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); ask.textContent = D.tasks[n].q; card.innerHTML = D.tasks[n].card; said = ''; layout(); once = true; }
  tabs.forEach((b, i) => b.addEventListener('click', () => { pick(i); moved = true; }));
  let dr = false; const fx = e => { const r = bar.getBoundingClientRect(), n = needle.offsetWidth; return (e.clientX - r.left - n / 2) / (r.width - n) * 3; };
  bar.addEventListener('pointerdown', e => { if (e.button) return; dr = true; bar.setPointerCapture(e.pointerId); set(fx(e)); }); bar.addEventListener('pointermove', e => { if (dr) set(fx(e)); }); ['pointerup', 'pointercancel'].forEach(n => bar.addEventListener(n, () => { if (dr) { dr = false; snap(); } }));
  const kb = knob.parentNode; let ka = null; const ang = e => { const r = kb.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  kb.addEventListener('pointerdown', e => { if (e.button) return; ka = ang(e); kb.setPointerCapture(e.pointerId); e.preventDefault(); }); kb.addEventListener('pointermove', e => { if (ka === null) return; let a = ang(e), d = a - ka; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; ka = a; set(goal + d / (Math.PI / 2)); }); ['pointerup', 'pointercancel'].forEach(n => kb.addEventListener(n, () => { if (ka !== null) { ka = null; snap(); } }));
  root.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => set(+b.dataset.go)));
  bar.addEventListener('keydown', e => { const A = { ArrowRight: .25, ArrowUp: .25, ArrowLeft: -.25, ArrowDown: -.25, PageUp: 1, PageDown: -1 }[e.key]; if (A) { e.preventDefault(); set(goal + A); } else if (e.key === 'Home') { e.preventDefault(); set(0); } else if (e.key === 'End') { e.preventDefault(); set(3); } });
  new IntersectionObserver(e => { seen = e[0].isIntersecting; last = performance.now(); }).observe(cv); new ResizeObserver(size).observe(cv.parentNode); const P = new URLSearchParams(location.search); size(); pick(+(P.get('task') || 0)); if (P.get('u') !== null) { u = goal = +P.get('u'); tw = 1; said = D.tasks[task].a[Math.round(u)]; } requestAnimationFrame(frame);
})();

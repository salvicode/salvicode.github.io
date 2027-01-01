/* Йог: скелет с обратной кинематикой и рисунок поверх. Единицы: метры, x вперёд, y вверх, z к зрителю.
   Проекция косая: длины в плоскости движения не искажаются. */
(function () {
  'use strict';
  const PI = Math.PI, D = PI / 180, TAU = PI * 2;
  const L = { thigh: .43, shin: .43, spine: .5, sh: .44, upper: .28, fore: .255, hand: .18, foot: .1355, toe: .055, neck: .085 };
  const C = { // замерено с аватарки
    ink: '#000000', skin: '#e4bd96', skinS: '#cda27c', skinF: '#cda27c', skinFS: '#b98e69',
    tee: '#44a7b9', teeS: '#2f8396', teeF: '#2f8396', teeFS: '#276f80',
    pant: '#ebddc2', pantS: '#cdb896', pantF: '#c2ac88', pantFS: '#ad9773'
  };
  // голова нарисована (профиль с листа деталей), остальное тело цельным вектором: суставы без швов
  const IMG = {}, SRC = ((window.document || {}).currentScript || { src: '' }).src.replace(/[^/]*$/, ''), wait = [];
  function load(n, f) { const i = new Image(); wait.push(new Promise(r => { i.onload = () => { IMG[n] = i; r(); }; i.onerror = r; })); i.src = (window.YOGI_IMG || SRC + '../img/hero/') + f + '.webp'; }
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- кадры ---------- */
  // T — время ключа внутри всей последовательности (в «дыханиях»). Каналы: px py — таз; pa ca — наклон таза и груди;
  // na ha — шея и макушка; n*/f* — ближняя и дальняя стопа: tip, lift, roll (пальцы), pitch (подъём→лодыжка);
  // hw — ладонь на полу 0..1; aa ax — угол и вытянутость свободной руки; hp — подъём ладони на кончики пальцев; hz — ладони врозь/вместе.
  const T0 = .17, T1 = -1.085;
  const STAND = { ns: 1, fs: 1, nt: T0, nl: 0, nr: 0, np: 152, ft: T0, fl: 0, fr: 0, fp: 152 };
  const BACK = { ns: 1, fs: 1, nt: T1, nl: 0, nr: 0, np: 97, ft: T1, fl: 0, fr: 0, fp: 97 };
  const P = {
    sama: { px: 0, py: .9425, pa: 92, ca: 88, na: 82, ha: 90, hw: 0, aa: -91, ax: .985, hp: 0, hz: 1, ...STAND },
    urdhva: { px: .02, py: .943, pa: 87, ca: 99, na: 84, ha: 121, hw: 0, aa: 97, ax: .995, hp: 0, hz: .12, ...STAND },
    hinge: { px: -.1, py: .922, pa: 22, ca: 8, na: 8, ha: 52, hw: 0, aa: -70, ax: .88, hp: 0, hz: .8, ...STAND },
    utta: { px: -.035, py: .938, pa: -56, ca: -92, na: -52, ha: -76, hw: 1, aa: -101, ax: .9, hp: 0, hz: 1, ...STAND },
    ardha: { px: -.13, py: .925, pa: -35, ca: -20, na: 6, ha: 64, hw: 1, aa: -104, ax: 1, hp: 74, hz: 1, ...STAND },
    crouch: { px: -.27, py: .775, pa: -36, ca: -18, na: -4, ha: 42, hw: 1, aa: -100, ax: 1, hp: 0, hz: 1, ...STAND, ns: 0, fs: 0 },
    lunge: { px: -.405, py: .565, pa: 2, ca: 8, na: 14, ha: 44, hw: 1, aa: -92, ax: 1, hp: 0, hz: 1, ...STAND, fs: 0, nt: T1, np: 99 },
    plank: { px: -.345, py: .425, pa: 17, ca: 18, na: 15, ha: 30, hw: 1, aa: -91, ax: 1, hp: 0, hz: 1, ...BACK, np: 103, fp: 103 },
    // плечо над локтем не проваливается: предплечье отвесно, локоть 90°, тело одной линией от пяток до макушки
    chat: { px: -.177, py: .232, pa: 9, ca: 9, na: 11, ha: 42, hw: 1, aa: -110, ax: .7, hp: 0, hz: 1, ...BACK, np: 33, fp: 33 },
    updog: { px: -.13, py: .245, pa: 18, ca: 125, na: 98, ha: 114, hw: 1, aa: -90, ax: 1, hp: 0, hz: 1, ...BACK, nt: T1 - .06, ft: T1 - .06, nr: -180, np: 19, fr: -180, fp: 19 },
    dog: { px: -.722, py: .722, pa: -46, ca: -40, na: -75, ha: -110, hw: 1, aa: 180, ax: 1, hp: 0, hz: 1, ...BACK, np: 141, fp: 141 }
  };
  const mid = (a, b, t, o) => { const r = {}; for (const k in P[a]) r[k] = lerp(P[a][k], P[b][k], t); return Object.assign(r, o); };
  // Отрезки: [имя позы в конце, длина, вдох/выдох, ключи внутри]. h — короткая остановка в позе.
  const H = .16;
  const SEG = [
    { to: 'urdhva', len: 1, br: 'in', k: [[.45, mid('sama', 'urdhva', .45, { aa: -8, ax: .97, ha: 92, hz: .9 })]] },
    { to: 'utta', len: 1.1, br: 'out', k: [[.23, mid('urdhva', 'hinge', .5, { aa: 20, ax: .64, hz: .15 })], [.44, P.hinge], [.74, mid('hinge', 'utta', .6, { hw: 0, aa: -72, ax: .97, hz: 1, ha: -28, na: -50, pa: -18, ca: -46, px: -.09, py: .922 })]] },
    { to: 'ardha', len: .8, br: 'in', k: [] },
    { to: 'chat', len: 2.7, br: 'out', k: [[.16, P.crouch],
      [.25, mid('crouch', 'lunge', .35, { nt: -.3, nl: .12, nr: -35, np: 84, ns: 0 })], [.35, mid('crouch', 'lunge', .8, { nt: -.95, nl: .13, nr: -20, np: 92, ns: .5 })], [.43, P.lunge], [.48, mid('lunge', 'plank', .12, { ft: .14, fl: .012, fp: 132, fr: 0 })],
      [.54, mid('lunge', 'plank', .35, { px: -.39, py: .585, ft: -.28, fl: .13, fr: -35, fp: 80, fs: 0, nt: T1, np: 98 })], [.62, mid('lunge', 'plank', .6, { px: -.375, py: .52, ft: -.95, fl: .15, fr: -20, fp: 92, fs: 0, nt: T1, np: 98 })], [.71, P.plank], [.76, P.plank]] },
    { to: 'updog', len: 1.1, br: 'in', k: [[.5, mid('chat', 'updog', .5, { px: -.115, py: .245, pa: 16, ca: 50, na: 50, ha: 66, nr: -90, fr: -90, np: 38, fp: 38, ax: .85 })]] },
    { to: 'dog', len: 1.2, br: 'out', k: [[.36, mid('updog', 'dog', .3, { px: -.39, py: .46, pa: 12, ca: 26, na: 18, ha: 26, nr: 0, fr: 0, np: 92, fp: 92 })]] },
    { hold: 5, to: 'dog', len: 1.7, br: 'hold', k: [] },
    { to: 'ardha', len: 1.9, br: 'in', k: [[.1, mid('dog', 'dog', 0, { np: 106, ha: 0, na: -20 })],
      [.27, mid('dog', 'lunge', .6, { nt: -.5, nl: .1, nr: -25, np: 100, ft: T1, fp: 120, ha: 30, ns: 0, fs: 1 })], [.42, mid('lunge', 'lunge', 0, { nt: T0, np: 152, ft: T1, fp: 99, px: -.405, py: .575, ns: 0, fs: 1 })],
      [.48, mid('lunge', 'crouch', .12, { nt: T0, np: 152, ft: T1 + .03, fl: .015, fr: -20, fp: 88, px: -.39, py: .61, ns: 0, fs: .3 })],
      [.6, mid('lunge', 'crouch', .55, { nt: T0, np: 152, ft: -.45, fl: .13, fr: -25, fp: 96, px: -.36, py: .74, ns: 0, fs: 0 })], [.74, P.crouch]] },
    { to: 'utta', len: .8, br: 'out', k: [] },
    { to: 'urdhva', len: 1.1, br: 'in', k: [[.28, mid('hinge', 'utta', .6, { hw: 0, aa: -72, ax: .97, hz: 1, ha: -10, na: -36, pa: -18, ca: -46, px: -.09, py: .922 })], [.56, P.hinge], [.78, mid('urdhva', 'hinge', .5, { aa: 20, ax: .64, hz: .15 })]] },
    { to: 'sama', len: 1, br: 'out', k: [[.5, mid('urdhva', 'sama', .5, { aa: -4, ax: .97, ha: 96, hz: .9 })]] }
  ];
  const KEYS = [], MARKS = [{ t: 0, pose: 'sama' }], SEGS = [];
  let T = 0; KEYS.push([0, P.sama]); T = H; KEYS.push([T, P.sama]);
  SEG.forEach(s => {
    const a = T, b = T + s.len;
    s.k.forEach(k => KEYS.push([a + k[0] * s.len, k[1]]));
    KEYS.push([b, P[s.to]]);
    SEGS.push({ a, b, br: s.br, hold: s.hold || 0, to: s.to });
    T = b;
    if (!s.hold) MARKS.push({ t: b, pose: s.to });
    { T += H; KEYS.push([T, P[s.to]]); }
  });
  const END = T, CH = Object.keys(P.sama);
  // монотонный кубик: без перелётов, с нулевой скоростью на остановках
  const TAN = CH.map(c => {
    const n = KEYS.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d[i] = (KEYS[i + 1][1][c] - KEYS[i][1][c]) / (KEYS[i + 1][0] - KEYS[i][0]);
    for (let i = 0; i < n; i++) {
      if (!i || i === n - 1 || d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
      const h0 = KEYS[i][0] - KEYS[i - 1][0], h1 = KEYS[i + 1][0] - KEYS[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
    return m;
  });
  function pose(t) {
    t = clamp(t, 0, END); let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= t) i++;
    const A = KEYS[i], B = KEYS[i + 1], h = B[0] - A[0], u = (t - A[0]) / h, u2 = u * u, u3 = u2 * u, r = {};
    CH.forEach((c, j) => { r[c] = (2 * u3 - 3 * u2 + 1) * A[1][c] + (u3 - 2 * u2 + u) * h * TAN[j][i] + (3 * u2 - 2 * u3) * B[1][c] + (u3 - u2) * h * TAN[j][i + 1]; });
    return r;
  }

  /* ---------- скелет ---------- */
  function ik(a, c, l1, l2, side) { // a→c, колено/локоть в сторону side
    const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z; let d = Math.hypot(dx, dy, dz);
    const m = (l1 + l2) * .9995; let e = c;
    if (d > m) { const k = m / d; e = { x: a.x + dx * k, y: a.y + dy * k, z: a.z + dz * k }; d = m; }
    const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)), ux = (e.x - a.x) / d, uy = (e.y - a.y) / d, uz = (e.z - a.z) / d, p = Math.hypot(ux, uy) || 1;
    return { a, b: { x: a.x + ux * q - uy / p * side * h, y: a.y + uy * q + ux / p * side * h, z: a.z + uz * q }, c: e, want: c };
  }
  function foot(tip, lift, roll, pitch, z) {
    const r = roll * D, f = pitch * D, y0 = .02 + lift;
    const t = { x: tip, y: y0, z }, b = { x: tip - L.toe * Math.cos(r), y: y0 - L.toe * Math.sin(r), z };
    return { tip: t, ball: b, ankle: { x: b.x + L.foot * Math.cos(f), y: b.y + L.foot * Math.sin(f), z }, pitch: f, roll: r };
  }
  function spineOf(px, py, pa, ca) {
    const pts = [{ x: px, y: py, a: pa * D }], n = 14; let x = px, y = py;
    for (let i = 0; i < n; i++) { const a = lerp(pa, ca, smooth((i + .5) / n)) * D; x += Math.cos(a) * L.spine / n; y += Math.sin(a) * L.spine / n; pts.push({ x, y, a }); }
    return pts;
  }
  const at = (pts, s) => { const f = clamp(s, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, f | 0), u = f - i; return { x: lerp(pts[i].x, pts[i + 1].x, u), y: lerp(pts[i].y, pts[i + 1].y, u), a: lerp(pts[i].a, pts[i + 1].a, u) }; };

  function solve(k, breath) {
    const nf = foot(k.nt, k.nl, k.nr, k.np, .075), ff = foot(k.ft, k.fl, k.fr, k.fp, -.075);
    let px = k.px, py = k.py, pa = k.pa, ca = k.ca + (breath || 0) * 1.6, sp, sc;
    const hp = k.hp * D, pw = { x: .18 - L.hand * Math.cos(hp), y: .03 + L.hand * Math.sin(hp) * .96 };
    const legM = (L.thigh + L.shin) * .9988, armM = (L.upper + L.fore) * .997, slack = (1 - clamp(k.hw, 0, 1)) * .8;
    for (let it = 0; it < 14; it++) {
      sp = spineOf(px, py, pa, ca); sc = at(sp, .88);
      for (const [f, st0, lf] of [[nf, k.ns, k.nl], [ff, k.fs, k.fl]]) { const g = smooth(1 - lf / .05), st = st0 * g; if (!g) continue; // опорная нога не растягивается: таз подтягивается к стопе
        const dx = px - f.ankle.x, dy = py - f.ankle.y, d = Math.hypot(dx, dy), m = legM;
        if (d > m || st > 0) { const e = (d - m) / d * .6 * (d > m ? g : st); px -= dx * e; py -= dy * e; }
      }
      const dx = sc.x - pw.x, dy = sc.y - pw.y, d = Math.hypot(dx, dy);
      if (d > armM + slack) { const e = (d - armM - slack) / d; px -= dx * e * .45; py -= dy * e * .45; const g = (dx * (sc.y - py) * -1 + dy * (sc.x - px)) / (d * .45); const w = -g * e * d / .44 / D * .5; pa += clamp(w, -3, 3); ca += clamp(w, -3, 3); }
    }
    for (const f of [nf, ff]) { // стопа в воздухе идёт за ногой, а не наоборот
      const dx = f.ankle.x - px, dy = f.ankle.y - py, d = Math.hypot(dx, dy); if (d > legM) { const e = (legM - d) / d; for (const q of [f.tip, f.ball, f.ankle]) { q.x += dx * e; q.y += dy * e; } }
    }
    sp = spineOf(px, py, pa, ca); sc = at(sp, .88);
    const arm = z => {
      const s = { x: sc.x, y: sc.y, z: z * .175 }, r = (L.upper + L.fore) * k.ax, an = k.aa * D;
      const zz = z * .2 * k.hz + z * .012, free = { x: sc.x + Math.cos(an) * r, y: sc.y + Math.sin(an) * r, z: zz }, lim = .17 * (1 - k.hw) + .03; if (free.y < lim + .1) free.y = lim + .1 * Math.exp((free.y - lim - .1) / .1);
      const w = smooth(k.hw), t = { x: lerp(free.x, pw.x, w), y: lerp(free.y, pw.y, w), z: zz };
      const q = ik(s, t, L.upper, L.fore, -1), fa = Math.atan2(q.c.y - q.b.y, q.c.x - q.b.x);
      let ha = fa; if (ha > 2.8) ha -= TAU; q.hand = lerp(ha + .06, -hp, w); q.w = w; return q;
    };
    const leg = (f, z) => Object.assign(ik({ x: px, y: py, z: z * .085 }, f.ankle, L.thigh, L.shin, 1), { foot: f });
    const top = sp[sp.length - 1], na = k.na * D, nk = { x: top.x, y: top.y }, nl = L.neck * (1 - .6 * smooth((k.ca - k.ha - 20) / 50) + .55 * smooth((k.ha - k.ca - 36) / 45)), hd = { x: nk.x + Math.cos(na) * nl, y: nk.y + Math.sin(na) * nl }; // голова висит: шея прячется в ворот
    return { sp, sc, near: arm(1), far: arm(-1), nl: leg(nf, 1), fl: leg(ff, -1), neck: nk, head: hd, ha: k.ha * D, ca: ca * D, pa: pa * D, k };
  }

  /* ---------- рисунок ---------- */
  function Pen(ctx, S, ox, oy, inkW) {
    const X = p => ox + (p.x - (p.z || 0) * .3) * S, Y = p => oy - (p.y - (p.z || 0) * .17) * S;
    const lw = inkW || Math.max(1.5, S * .0145);
    function tube(pts, w, z, cap, cap0, clean) { // pts: центр, w(s) → [спереди, сзади]
      const n = pts.length, F = [], B = []; let len = 0; const acc = [0];
      for (let i = 1; i < n; i++) acc[i] = len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d, q = w(acc[i] / len), zz = pts[i].z === undefined ? z : pts[i].z;
        F.push({ x: pts[i].x + nx * q[0], y: pts[i].y + ny * q[0], z: zz }); B.push({ x: pts[i].x - nx * q[1], y: pts[i].y - ny * q[1], z: zz });
      }
      if (clean) for (const A of [F, B]) for (let i = n - 2; i >= 0; i--) { // внутренняя сторона сгиба не выворачивается
        const d = (A[i + 1].x - A[i].x) * (pts[i + 1].x - pts[i].x) + (A[i + 1].y - A[i].y) * (pts[i + 1].y - pts[i].y); if (d <= 0) A[i] = A[i + 1];
      }
      const p = new Path2D(); curve(p, F, true);
      const e = pts[n - 1], g = pts[n - 2], c = cap === undefined ? .6 : cap, q = w(1), r = (q[0] + q[1]) / 2 * c, dd = Math.hypot(e.x - g.x, e.y - g.y) || 1;
      const ex = (e.x - g.x) / dd * r, ey = (e.y - g.y) / dd * r, f = F[n - 1], b = B[n - 1];
      if (c) p.bezierCurveTo(X({ x: f.x + ex, y: f.y + ey, z: f.z }), Y({ x: f.x + ex, y: f.y + ey, z: f.z }), X({ x: b.x + ex, y: b.y + ey, z: b.z }), Y({ x: b.x + ex, y: b.y + ey, z: b.z }), X(b), Y(b));
      else p.lineTo(X(b), Y(b));
      curve(p, B.slice().reverse(), false);
      if (cap0) { const a = pts[0], h = pts[1], d0 = Math.hypot(a.x - h.x, a.y - h.y) || 1, q0 = w(0), r0 = (q0[0] + q0[1]) / 2 * cap0, sx = (a.x - h.x) / d0 * r0, sy = (a.y - h.y) / d0 * r0, f0 = F[0], b0 = B[0];
        p.bezierCurveTo(X({ x: b0.x + sx, y: b0.y + sy, z: b0.z }), Y({ x: b0.x + sx, y: b0.y + sy, z: b0.z }), X({ x: f0.x + sx, y: f0.y + sy, z: f0.z }), Y({ x: f0.x + sx, y: f0.y + sy, z: f0.z }), X(f0), Y(f0)); }
      p.closePath(); p.F = F; p.B = B; return p;
    }
    function curve(p, a, start) {
      if (start) p.moveTo(X(a[0]), Y(a[0])); else p.lineTo(X(a[0]), Y(a[0]));
      for (let i = 1; i < a.length - 1; i++) { const m = { x: (a[i].x + a[i + 1].x) / 2, y: (a[i].y + a[i + 1].y) / 2, z: ((a[i].z || 0) + (a[i + 1].z || 0)) / 2 }; p.quadraticCurveTo(X(a[i]), Y(a[i]), X(m), Y(m)); }
      p.lineTo(X(a[a.length - 1]), Y(a[a.length - 1]));
    }
    function poly(a) { const p = new Path2D(), n = a.length, m = i => ({ x: (a[i % n].x + a[(i + 1) % n].x) / 2, y: (a[i % n].y + a[(i + 1) % n].y) / 2, z: a[i % n].z }); p.moveTo(X(m(0)), Y(m(0))); for (let i = 1; i <= n; i++) p.quadraticCurveTo(X(a[i % n]), Y(a[i % n]), X(m(i)), Y(m(i))); p.closePath(); return p; }
    function line(a, w, col) { const p = new Path2D(); curve(p, a, true); ctx.strokeStyle = col || C.ink; ctx.lineWidth = (w || 1) * lw; ctx.lineCap = 'round'; ctx.stroke(p); }
    const outline = (...ps) => { ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.lineWidth = lw * 2; ps.forEach(p => ctx.stroke(p)); };
    function fill(p, base, shade, k) { // тень в один тон: та же форма, сдвинутая к свету
      ctx.fillStyle = shade; ctx.fill(p); if (base === shade) return;
      ctx.save(); ctx.clip(p); ctx.translate(S * .028 * (k || 1), -S * .03 * (k || 1)); ctx.fillStyle = base; ctx.fill(p); ctx.restore();
    }
    return { ctx, S, X, Y, lw, tube, poly, line, outline, fill, curve };
  }
  const table = rows => s => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < s) i++; const a = rows[i], b = rows[i + 1], u = smooth((s - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
  function bend(a, b, c, r, from, to) { // центр-линия конечности со скруглённым суставом
    const out = [], l1 = Math.hypot(b.x - a.x, b.y - a.y) || 1e-4, l2 = Math.hypot(c.x - b.x, c.y - b.y) || 1e-4, P1 = { x: lerp(b.x, a.x, r / l1), y: lerp(b.y, a.y, r / l1) }, P2 = { x: lerp(b.x, c.x, r / l2), y: lerp(b.y, c.y, r / l2) };
    for (let i = 0; i < 7; i++) out.push({ x: lerp(a.x, P1.x, i / 7), y: lerp(a.y, P1.y, i / 7) });
    for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t; out.push({ x: u * u * P1.x + 2 * u * t * b.x + t * t * P2.x, y: u * u * P1.y + 2 * u * t * b.y + t * t * P2.y }); }
    for (let i = 1; i <= 7; i++) out.push({ x: lerp(P2.x, c.x, i / 7), y: lerp(P2.y, c.y, i / 7) });
    const n = out.length - 1; out.forEach((p, i) => p.z = lerp(a.z, c.z, i / n));
    return out.slice(Math.round((from || 0) * n), Math.round((to === undefined ? 1 : to) * n) + 1);
  }
  const PANT = table([[0, .112, .122], [.14, .11, .112], [.32, .092, .09], [.5, .078, .078], [.64, .07, .08], [.84, .07, .076], [1, .074, .076]]);
  const ANKLE = table([[0, .04, .042], [.6, .036, .037], [1, .04, .034]]);
  const ARM = table([[0, .06, .064], [.25, .061, .058], [.46, .05, .05], [.57, .056, .054], [.75, .049, .047], [1, .034, .034]]);
  const SLEEVE = table([[0, .07, .078], [.45, .078, .076], [1, .083, .08]]);
  const TEE = table([[0, .128, .126], [.1, .122, .122], [.36, .112, .106], [.62, .14, .11], [.8, .134, .118], [.93, .09, .098], [1, .05, .066]]);
  const NECK = table([[0, .068, .07], [.5, .058, .058], [1, .058, .058]]);
  const wedge = (pen, pts, col) => { const p = new Path2D(); pts.forEach((q, i) => i ? p.lineTo(pen.X(q), pen.Y(q)) : p.moveTo(pen.X(q), pen.Y(q))); p.closePath(); pen.ctx.fillStyle = col; pen.ctx.fill(p); };
  const on = (T, i, t) => { const n = T.F.length - 1, j = clamp(i * n, 0, n - .001), k = j | 0, u = j - k, f = T.F, b = T.B; return { x: lerp(lerp(f[k].x, f[k + 1].x, u), lerp(b[k].x, b[k + 1].x, u), t), y: lerp(lerp(f[k].y, f[k + 1].y, u), lerp(b[k].y, b[k + 1].y, u), t), z: f[k].z }; }; // точка на трубке: вдоль i, поперёк t (0 спереди)

  function drawLeg(pen, l, far) {
    const c = far ? [C.pantF, C.pantFS, C.skinF, C.skinFS] : [C.pant, C.pantS, C.skin, C.skinS];
    const pant = pen.tube(bend(l.a, l.b, l.c, .11, far ? .1 : 0, .93), PANT, 0, .06, 1.02, true), an = pen.tube(bend(l.a, l.b, l.c, .1, .84, 1), ANKLE, 0, .3);
    const f = l.foot, z = f.ankle.z, t = f.pitch, u = { x: -Math.cos(t), y: -Math.sin(t) }, v = { x: -u.y, y: u.x }; // u: к подъёму пальцев, v: тыл стопы
    const q = (a, b) => ({ x: f.ankle.x + u.x * a + v.x * b, y: f.ankle.y + u.y * a + v.y * b, z });
    const tx = { x: Math.cos(f.roll), y: Math.sin(f.roll) }, tn = { x: -tx.y, y: tx.x }, toe = (a, b) => ({ x: f.ball.x + tx.x * a + tn.x * b, y: f.ball.y + tx.y * a + tn.y * b, z });
    const sole = [q(-.02, .044), q(.03, .046), q(.085, .04), toe(-.005, .037), toe(.045, .031), toe(.082, .014), toe(.084, -.008), toe(.06, -.02), toe(.005, -.021), q(.118, -.026), q(.07, -.03), q(.02, -.058), q(-.035, -.073), q(-.066, -.05), q(-.058, -.01), q(-.044, .024)], ft = pen.poly(sole);
    pen.outline(an, ft, pant); pen.fill(an, c[2], c[3], .5); pen.fill(ft, c[2], c[3], .3); const ak = new Path2D(); ak.arc(pen.X(f.ankle), pen.Y(f.ankle), pen.S * .036, 0, TAU); pen.ctx.fillStyle = c[2]; pen.ctx.fill(ak);
    for (const [a, b, d] of [[.03, .018, .004], [.047, .012, -.002], [.063, .006, -.006]]) pen.line([toe(a + .014, b), toe(a + .002, b - .004), toe(a, d - .008)], .62); // пальцы
    pen.fill(pant, c[0], c[1], 1.15);
    const kb = Math.acos(clamp(((l.a.x - l.b.x) * (l.c.x - l.b.x) + (l.a.y - l.b.y) * (l.c.y - l.b.y)) / (L.thigh * L.shin), -1, 1));
    if (!far) { // складки: острые клинья тени, как на листе
      pen.ctx.save(); pen.ctx.clip(pant); wedge(pen, [on(pant, .16, .1), on(pant, .27, .62), on(pant, .36, .9), on(pant, .24, .5)], c[1]); wedge(pen, [on(pant, .6, .12), on(pant, .74, .6), on(pant, .84, .8), on(pant, .7, .42)], c[1]); pen.ctx.restore();
      if (kb < 2.5) { const g = clamp((2.5 - kb) / .5, 0, 1); pen.line([on(pant, .47, 1), on(pant, .485, lerp(1, .6, g)), on(pant, .5, lerp(1, .42, g))], .75); pen.line([on(pant, .54, 1), on(pant, .53, lerp(1, .7, g))], .75); }
    }
    return pant;
  }
  // кисть: одна форма, которая плавно переходит из свободной в лежащую на полу
  const FREE = [[-.03, .034], [.02, .04], [.07, .046], [.115, .036], [.17, .034], [.214, .024], [.222, .006], [.21, -.014], [.17, -.03], [.11, -.04], [.05, -.04], [-.03, -.034]];
  const FLAT = [[-.03, .034], [.02, .034], [.06, .034], [.11, .026], [.16, .014], [.205, .001], [.214, -.012], [.2, -.022], [.15, -.025], [.1, -.026], [.03, -.03], [-.03, -.032]];
  function drawHand(pen, h, far) {
    const c = far ? [C.skinF, C.skinFS] : [C.skin, C.skinS], a = h.hand, w = smooth(h.w), z = h.c.z, o = h.c;
    const u = { x: Math.cos(a), y: Math.sin(a) }, v = { x: -u.y, y: u.x }, q = (s, t) => ({ x: o.x + u.x * s + v.x * t, y: o.y + u.y * s + v.y * t, z }), m = (A, B) => A.map((p, i) => q(lerp(p[0], B[i][0], w), lerp(p[1], B[i][1], w)));
    const hand = pen.poly(m(FREE, FLAT)), th = pen.poly(m([[.01, .02], [.03, .05], [.075, .07], [.12, .064], [.128, .048], [.095, .044], [.06, .02]], [[.02, .0], [.05, .012], [.085, .006], [.12, -.008], [.122, -.022], [.09, -.022], [.045, -.018]]));
    return { paint() { pen.outline(hand, th); pen.fill(th, c[0], c[0]); pen.fill(hand, c[0], c[1], .3); if (w > .5) { pen.ctx.fillStyle = c[0]; pen.ctx.fill(th); }
      for (const l of [[[.13, .018], [.2, .014], [.1, .012], [.2, .0]], [[.125, .0], [.205, -.001], [.1, .001], [.2, -.009]], [[.13, -.016], [.195, -.016], [.11, -.009], [.19, -.016]]]) { const A = q(lerp(l[0][0], l[2][0], w), lerp(l[0][1], l[2][1], w)), B = q(lerp(l[1][0], l[3][0], w), lerp(l[1][1], l[3][1], w)); pen.line([A, { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z }, B], .62); } } };
  }
  const armLine = h => bend(h.a, h.b, h.c, .07), sleeveOf = (pen, h, lag) => pen.tube(armLine(h).slice(0, 8).map((p, i) => ({ x: p.x + lag.x * i / 7, y: p.y + lag.y * i / 7, z: p.z })), SLEEVE, 0, .05, 1.1, true);
  function drawArm(pen, h, far, lag) {
    const c = far ? [C.skinF, C.skinFS, C.teeF, C.teeFS] : [C.skin, C.skinS, C.tee, C.teeS], arm = pen.tube(armLine(h), ARM, 0, .2, 0, true), s = sleeveOf(pen, h, lag);
    drawHand(pen, h, far).paint(); pen.outline(arm); pen.fill(arm, c[0], c[1], .7); const w = new Path2D(); w.arc(pen.X(h.c), pen.Y(h.c), pen.S * .032, 0, TAU); pen.ctx.fillStyle = c[0]; pen.ctx.fill(w);
    if (far) pen.outline(s); pen.ctx.save(); pen.ctx.clip(arm); const n = s.F.length - 1; wedge(pen, [s.F[n], s.B[n], on(arm, .58, .9), on(arm, .5, .25)], c[1]); pen.ctx.restore();
    pen.fill(s, c[2], c[3], .9);
    if (!far) { pen.line(s.F.slice(3), 1); pen.line(s.B.slice(3), 1); pen.line([s.F[n], on(s, .999, .5), s.B[n]], 1); pen.line([on(s, .86, .0), on(s, .8, .35)], .6); }
  }

  function drawTorso(pen, s, lag) {
    const sp = s.sp, th = l => Math.atan2(l.b.y - l.a.y, l.b.x - l.a.x), b = { x: 0, y: 0 };
    for (const l of [s.nl, s.fl]) { b.x += Math.cos(th(l)) * .5; b.y += Math.sin(th(l)) * .5; }
    b.x = b.x * .75 - Math.cos(s.pa) * .5; b.y = b.y * .75 - Math.sin(s.pa) * .5; const a0 = Math.atan2(-b.y, -b.x), fold = clamp(Math.hypot(b.x, b.y) * .9, .3, 1), hem = { x: sp[0].x - Math.cos(a0) * .05 * fold + lag.x, y: sp[0].y - Math.sin(a0) * .05 * fold + lag.y }, pts = [hem, { x: sp[0].x - Math.cos(a0) * .02 * fold + lag.x * .5, y: sp[0].y - Math.sin(a0) * .02 * fold + lag.y * .5 }, ...sp].slice(Math.round((1 - fold) * 5.5)).map(p => ({ x: p.x, y: p.y, z: 0 }));
    return pen.tube(pts, q => { const w = TEE(q); return [w[0] * lerp(.3 + .7 * fold, 1, smooth(q / .34)), w[1]]; }, 0, .1, 0, true);
  }
  // голова: рисунок 330×350, точка шеи (154, 276), макушка вверх
  let tint = null;
  function drawHead(pen, hx, hy, ang, m) {
    const ctx = pen.ctx, i = (m && m.blink > .6) ? IMG.shut || IMG.head : IMG.head; if (!i) return; const k = pen.S * .405 / 325;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(PI / 2 - ang); ctx.scale(k, k);
    if (C.skin === C.ink) { if (!tint) { tint = document.createElement('canvas'); tint.width = 330; tint.height = 350; const x = tint.getContext('2d'); x.drawImage(i, 0, 0, 330, 350); x.globalCompositeOperation = 'source-in'; x.fillStyle = C.ink; x.fillRect(0, 0, 330, 350); } ctx.drawImage(tint, -154, -276); } else ctx.drawImage(i, -154, -276, 330, 350);
    ctx.restore();
  }
  function draw(ctx, S, ox, oy, s, o) {
    o = o || {}; const pen = Pen(ctx, S, ox, oy, o.ink), lag = o.lag || { x: 0, y: 0 }; ctx.lineJoin = ctx.lineCap = 'round';
    drawArm(pen, s.far, true, lag); drawLeg(pen, s.fl, true); drawLeg(pen, s.nl, false);
    const nb = { x: s.neck.x - Math.cos(s.ca) * .07, y: s.neck.y - Math.sin(s.ca) * .07 }, ne = { x: s.head.x + Math.cos(s.ha) * .05, y: s.head.y + Math.sin(s.ha) * .05 };
    const nq = [nb, s.neck, s.head, ne], np = []; for (let i = 0; i <= 12; i++) { const u = i / 12, v = 1 - u, w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; np.push({ x: nq.reduce((a, q, j) => a + q.x * w[j], 0), y: nq.reduce((a, q, j) => a + q.y * w[j], 0) }); } // плавная дуга: контур шеи входит под волосы и бороду
    const neck = pen.tube(np, NECK, 0, .2, 0, true);
    pen.outline(sleeveOf(pen, s.near, lag)); const t = drawTorso(pen, s, lag);
    const hang = s.k.ca - s.k.ha > 42, head = () => drawHead(pen, pen.X(s.head), pen.Y(s.head), s.ha, o.face); // в собаке мордой вниз голова висит за грудью
    pen.outline(neck); if (hang) { pen.fill(neck, C.skin, C.skinS, 1); head(); } pen.outline(t); pen.fill(t, C.tee, C.teeS, 1.3); if (!hang) pen.fill(neck, C.skin, C.skinS, 1);
    // ворот: спереди мыс, сзади высокий край
    const F = t.F, B = t.B, n = F.length - 1, cs = Math.cos(s.ca), sn = Math.sin(s.ca), vn = { x: lerp(F[n].x, F[n - 2].x, .9) - cs * .02, y: lerp(F[n].y, F[n - 2].y, .9) - sn * .02, z: 0 }, c = { x: lerp(vn.x, B[n].x, .55) - cs * .005, y: lerp(vn.y, B[n].y, .55) - sn * .005, z: 0 };
    const nk = new Path2D(); pen.curve(nk, [vn, c, B[n]], true); nk.lineTo(pen.X(B[n - 4]), pen.Y(B[n - 4])); nk.lineTo(pen.X(F[n - 5]), pen.Y(F[n - 5])); nk.closePath(); ctx.save(); ctx.clip(t); ctx.fillStyle = C.tee; ctx.fill(nk); ctx.restore(); pen.line([vn, c, B[n]], 1);
    ctx.save(); ctx.clip(t); wedge(pen, [on(t, .22, .95), on(t, .3, .45), on(t, .42, .12), on(t, .32, .6)], C.teeS); ctx.restore(); pen.line([on(t, .17, .9), on(t, .2, .62), on(t, .25, .42)], .7);
    if (!hang) head(); drawArm(pen, s.near, false, lag); return pen;
  }
  function shadow(ctx, S, ox, oy, s, col) { // пятно на коврике под тем, что касается пола
    ctx.fillStyle = col || 'rgba(20,32,43,.26)';
    const e = (x, z, rx, a) => { if (a <= 0) return; ctx.globalAlpha = a; ctx.beginPath(); ctx.ellipse(ox + (x - z * .3) * S, oy + z * .17 * S, rx * S, rx * S * .13, 0, 0, TAU); ctx.fill(); };
    for (const l of [s.fl, s.nl]) e((l.foot.ball.x + l.foot.ankle.x) / 2, l.foot.ball.z, .13, clamp(1 - s.k[l === s.nl ? 'nl' : 'fl'] * 7, .2, 1));
    for (const h of [s.far, s.near]) e(h.c.x + .08, h.c.z, .12, h.w);
    const m = at(s.sp, .5); e(m.x, 0, .34, clamp(1.1 - m.y, 0, .8)); ctx.globalAlpha = 1;
  }
  window.Yogi = { load, IMG, ready: () => Promise.all(wait), L, C, P, KEYS, SEGS, MARKS, END, pose, solve, draw, drawHead, Pen, shadow, lerp, clamp, smooth, table, at };
})();

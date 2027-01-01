/* Герой в лотосе: рисунки (день, ночь, с ноутбуком) из одного контура. Дыхание поднимает всё, что выше пояса; веки и печатающие руки живут поверх. */
(function () {
  'use strict';
  const Y = window.Yogi, TAU = Math.PI * 2, K = 1.12 / 1222, BASE = 1237, WAIST = 950;
  // сеть внутри ночного героя: суставы и центры, координаты рисунка
  const NODE = [[636, 560], [636, 700], [636, 860], [630, 1030], [450, 628], [812, 628], [412, 780], [860, 780], [322, 905], [932, 905], [300, 1050], [960, 1050], [420, 1180], [850, 1180]], EDGE = [[0, 1], [1, 2], [2, 3], [0, 4], [0, 5], [4, 6], [5, 7], [6, 8], [7, 9], [3, 10], [3, 11], [10, 12], [11, 13], [12, 13], [1, 4], [1, 5]];
  // o: {name: lotus|lotus-night|laptop, breathe -1..1, blink 0..1, bob, net: время сети}
  Y.lotus = function (ctx, S, ox, oy, o) {
    const im = Y.IMG[o.name || 'lotus']; if (!im) return; const k = S * K, X = x => ox + (x - 632) * k, b = 1 + (o.breathe || 0) * .0055, Yy = y => oy - (y > WAIST ? BASE - y : BASE - WAIST + (WAIST - y) * b) * k, n = im.naturalWidth / 1254;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, 0, (WAIST - 1) * n, 1254 * n, (1255 - WAIST) * n, X(0), Yy(WAIST + 1) - 2 * k, 1254 * k, (1255 - WAIST) * k); // ниже пояса неподвижно
    ctx.drawImage(im, 0, 0, 1254 * n, WAIST * n, X(0), Yy(0), 1254 * k, Yy(WAIST) - Yy(0) + .5);
    if (o.net !== undefined) { const c = o.net, p = NODE.map(q => [X(q[0]), Yy(q[1])]); ctx.lineCap = 'round'; ctx.strokeStyle = '#5fe0e6'; ctx.lineWidth = 5 * k; ctx.globalAlpha = .85; EDGE.forEach(e => { ctx.beginPath(); ctx.moveTo(...p[e[0]]); ctx.lineTo(...p[e[1]]); ctx.stroke(); }); ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffb52e'; EDGE.forEach((e, i) => { const u = (c * .35 + i * .21) % 1, a = p[e[0]], z = p[e[1]]; ctx.beginPath(); ctx.arc(a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u, 6.5 * k, 0, TAU); ctx.fill(); });
      p.forEach((q, i) => { const r = (i < 4 ? 15 : 11) * k * (1 + .14 * Math.sin(c * 1.7 + i)); ctx.fillStyle = '#eafcfc'; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#1b93a0'; ctx.lineWidth = 4 * k; ctx.stroke(); }); }
  };
})();

/* El subsuelo de Carmen, dibujado «a mano».
   Ninguna línea es recta del todo: cada forma se dibuja con un pulso tembloroso, la tinta engorda y adelgaza
   y el color no encaja exactamente con el contorno, como en una estampa. El azar tiene semilla: sale siempre igual.
   Sin textos: llegan de interfaz.json (sub.l). Las clases c-… las enciende style.css según el paso del relato. */
window.RI_SUBSUELO = (l, esc, area) => {
  'use strict';
  const TINTA = '#2b2118';
  let sem = 11;
  const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  const en = (a, b) => a + az() * (b - a);
  const uno = a => a[Math.floor(az() * a.length)];
  const veces = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const f1 = n => Math.round(n * 10) / 10;

  // ---- el pulso
  const pulso = () => { const t = Array.from({ length: 64 }, () => az() * 2 - 1); return x => { const i = Math.floor(x), k = x - i, s = k * k * (3 - 2 * k); return t[i & 63] * (1 - s) + t[(i + 1) & 63] * s; }; };
  function puntos(p, paso, cerrado) {
    const r = [], q = cerrado ? [...p, p[0]] : p;
    for (let i = 0; i < q.length - 1; i++) {
      const [a, b] = q[i], [c, d] = q[i + 1], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / paso));
      for (let j = 0; j < n; j++) r.push([a + (c - a) * j / n, b + (d - b) * j / n]);
    }
    if (!cerrado) r.push(q.at(-1));
    return r;
  }
  function tiembla(p, a = 1.3, paso = 11, cerrado = true) { const u = pulso(), v = pulso(); return puntos(p, paso, cerrado).map(([x, y], i) => [x + u(i * .45) * a, y + v(i * .45) * a]); }
  function traza(p, cerrado = true) {
    const m = (a, b) => `${f1((a[0] + b[0]) / 2)} ${f1((a[1] + b[1]) / 2)}`, n = p.length;
    if (cerrado) return `M${m(p[n - 1], p[0])}${p.map((q, i) => `Q${f1(q[0])} ${f1(q[1])} ${m(q, p[(i + 1) % n])}`).join('')}Z`;
    return `M${f1(p[0][0])} ${f1(p[0][1])}${p.slice(1, -1).map((q, i) => `Q${f1(q[0])} ${f1(q[1])} ${m(q, p[i + 2])}`).join('')}L${f1(p[n - 1][0])} ${f1(p[n - 1][1])}`;
  }
  // mancha de color, sin contorno
  const mancha = (p, c, o = {}) => `<path d="${traza(tiembla(p, o.a ?? 1.4, o.paso ?? 11))}" fill="${c}"${o.op ? ` opacity="${o.op}"` : ''}${o.at || ''}/>`;
  // línea de pincel: un polígono fino cuyo grosor cambia
  function tinta(p, g = 2.4, o = {}) {
    let q = tiembla(p, o.a ?? .9, o.paso ?? 9, !!o.cerrado); const h = pulso();
    if (o.cerrado) { const k = Math.floor(az() * q.length); q = [...q.slice(k), ...q.slice(0, k + 1)]; }
    if (q.length < 3) q = puntos(q, Math.max(1, Math.hypot(q.at(-1)[0] - q[0][0], q.at(-1)[1] - q[0][1]) / 3), false);
    const A = [], B = [], n = q.length - 1;
    q.forEach(([x, y], i) => {
      const a = q[Math.max(0, i - 1)], b = q[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
      const w = g / 2 * (1 + h(i * .5) * (g > 14 ? .05 : .5)) * (o.romo ? 1 : Math.min(1, .3 + Math.min(i, n - i) * .45));
      A.push([x - dy / m * w, y + dx / m * w]); B.unshift([x + dy / m * w, y - dx / m * w]);
    });
    return `<path d="${traza([...A, ...B])}" fill="${o.c || TINTA}"${o.op ? ` opacity="${o.op}"` : ''}/>`;
  }
  let nClip = 0;
  // forma completa: color algo desplazado, pinceladas dentro y contorno
  function forma(p, c, o = {}) {
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const d = traza(tiembla(p, o.a ?? 1.2, o.paso ?? 10)), dx = o.fijo ? 0 : en(-1.6, 1.6), dy = o.fijo ? 0 : en(-1.2, 1.8);
    let s = `<path d="${d}" fill="${c}" transform="translate(${f1(dx)} ${f1(dy)})"/>`;
    if (o.pinc) {
      const id = `sbc${nClip++}`;
      s += `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${veces(o.pinc, () => { const y = en(y0, y1), x = en(x0 - 10, x1 - 10), w = en(.25, .6) * (x1 - x0) + 12; return tinta([[x, y], [x + w / 2, y + en(-3, 3)], [x + w, y + en(-4, 4)]], en(3, o.gp ?? 8), { c: uno(['#fff3d6', '#2b2118']), op: .1, paso: 24 }); })}</g>`;
    }
    return s + (o.g === 0 ? '' : tinta(p, o.g ?? 2.2, { cerrado: true, c: o.ct }));
  }
  const caja = (x, y, w, h, j = 1.6) => [[x + en(-j, j), y + en(-j, j)], [x + w + en(-j, j), y + en(-j, j)], [x + w + en(-j, j), y + h + en(-j, j)], [x + en(-j, j), y + h + en(-j, j)]];
  const bola = (x, y, rx, ry = rx, j = .08, n = 12) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = 1 + en(-j, j); return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; });
  const onda = (x0, x1, y, a, paso = 40) => { const u = pulso(), r = []; for (let x = x0; x <= x1; x += paso) r.push([x, y + u(x / 90 + 7) * a]); return r; };
  // etiqueta de papel recortado, escrita a mano
  const papel = (x, y, w, t, g = 0, c = '#fffaf0') => `<g transform="translate(${x} ${y}) rotate(${g})">${mancha(caja(-w / 2 + 2, -18, w, 42), TINTA, { op: .3 })}${forma(caja(-w / 2, -21, w, 42, 3), c, { g: 1.6 })}<text y="9">${esc(t)}</text></g>`;

  // ---- la calle
  const SUELO = 232, CASA = [236, 560];
  function ventana(x, y, w, h, o = {}) {
    const luz = o.luz || uno(['#f6e3b0', '#cfe3df', '#f6e3b0', '#efe0c8']);
    let s = forma(caja(x, y, w, h, 1.2), luz, { g: 1.8 }) + tinta([[x + w / 2, y], [x + w / 2 + .6, y + h]], 1.3) + tinta([[x, y + h * .45], [x + w, y + h * .45]], 1.2);
    if (o.post) s += forma(caja(x - 9, y - 1, 8, h + 2, 1), o.post, { g: 1.4 }) + forma(caja(x + w + 1, y - 1, 8, h + 2, 1), o.post, { g: 1.4 });
    if (o.flor) s += forma(caja(x - 4, y + h, w + 8, 7, 1), '#b5673f', { g: 1.4 }) + veces(6, i => mancha(bola(x - 1 + i * (w + 2) / 5, y + h - 3 - en(0, 5), 4), uno(['#26795f', '#4d8f5a', '#c73a27', '#f2b233']), { paso: 4, a: .5 }));
    return s;
  }
  function casa(x, w, y, c, o = {}) {
    let s = forma([[x + en(-2, 2), y], [x + w + en(-2, 2), y + en(-3, 3)], [x + w, SUELO + 3], [x, SUELO + 3]], c, { pinc: 16, gp: 12 });
    s += o.pico ? forma([[x - 7, y + 3], [x + w * .46, y - o.pico], [x + w + 7, y + 2]], o.teja || '#a4452f', { pinc: 6 }) : forma(caja(x - 5, y - 7, w + 10, 10), o.teja || '#a4452f');
    const col = Math.max(1, Math.floor((w - 12) / 38)), filas = Math.floor((SUELO - 46 - y) / 46);
    for (let j = 0; j < filas; j++) for (let i = 0; i < col; i++) s += ventana(x + (w - col * 38) / 2 + 10 + i * 38, y + 14 + j * 46 + en(-1, 1), 18, 26, { post: o.post, flor: az() < .3 });
    s += forma([[x + w / 2 - 12, SUELO + 2], [x + w / 2 - 12, SUELO - 30], [x + w / 2, SUELO - 38], [x + w / 2 + 12, SUELO - 30], [x + w / 2 + 12, SUELO + 2]], o.puerta || '#1b7d78', { paso: 6 }) + mancha(bola(x + w / 2 + 6, SUELO - 14, 2), '#f2b233', { paso: 3, a: .2 });
    return s;
  }
  const nube = (x, y, k, c) => forma([[-44, 14], [-50, 2], [-42, -10], [-28, -12], [-20, -27], [0, -31], [16, -22], [30, -24], [42, -10], [50, 0], [44, 14], [0, 17]].map(([a, b]) => [x + a * k, y + b * k]), c, { pinc: 5, paso: 14 });
  // Carmen: moño, vestido rojo y delantal de bolsillos
  function carmen(x, y, k = 1, o = {}) {
    const brazo = p => tinta(p, 7.5, { romo: 1, paso: 6, a: .4 }) + tinta(p, 4.6, { romo: 1, paso: 6, a: .4, c: '#c73a27' });
    const mano = (a, b) => mancha(bola(a, b, 3.4), '#e2a57c', { paso: 3, a: .3 }), boca = d => `<path d="${d}" fill="none" stroke="${TINTA}" stroke-width="1.5" stroke-linecap="round"/>`;
    const normal = o.luz ? brazo([[-8, -42], [-16, -32], [-13, -22]]) + mano(-13, -21) + brazo([[8, -42], [18, -38], [27, -41]]) + mano(29, -41) : brazo([[-9, -42], [-16, -31], [-9, -22]]) + mano(-8, -21) + brazo([[9, -42], [16, -31], [10, -22]]) + mano(9, -21);
    const susto = brazo([[-9, -42], [-20, -46], [-22, -58]]) + mano(-22, -61) + brazo([[9, -42], [20, -46], [22, -58]]) + mano(22, -61);
    return `<g transform="translate(${x} ${y}) scale(${k})">${tinta([[-5, -10], [-5, 0]], 4, { romo: 1 })}${tinta([[5, -10], [5, 0]], 4, { romo: 1 })}${tinta([[-6, 0], [-12, 1]], 4)}${tinta([[4, 0], [11, 1]], 4)}
      ${forma([[-8, -48], [8, -48], [11, -30], [17, -9], [0, -6], [-17, -9], [-11, -30]], '#c73a27', { paso: 7, g: 2 })}${veces(7, i => mancha(bola(-9 + (i * 7) % 20, -34 + (i * 5) % 24, 1.3), '#fff3d6', { paso: 2, a: .1 }))}
      ${mancha(bola(3, -80, 6.5), TINTA, { paso: 4, a: .5 })}${forma(bola(0, -61, 12.5, 13.5, .03), '#e2a57c', { paso: 6, g: 1.9, a: .5 })}${mancha([[-13, -60], [-13, -70], [-5, -77], [6, -77], [13, -69], [13, -60], [8, -68], [-3, -70], [-9, -67]], TINTA, { paso: 5, a: .5 })}
      <circle cx="-4.2" cy="-60" r="1.6" fill="${TINTA}"/><circle cx="4.8" cy="-60" r="1.6" fill="${TINTA}"/><circle cx="-7.5" cy="-55.5" r="2.4" fill="#d9674a" opacity=".55"/><circle cx="8" cy="-55.5" r="2.4" fill="#d9674a" opacity=".55"/>
      <g class="c-bien">${normal}${boca('M-3.5 -54q4 3.5 7.5 -.3')}</g>${o.luz ? '' : `<g class="c-susto">${susto}<ellipse cx=".5" cy="-53" rx="2.3" ry="3" fill="${TINTA}"/></g>`}</g>`;
  }
  const gato = (x, y) => `<g transform="translate(${x} ${y})">${tinta([[15, -3], [25, -6], [25, -17], [20, -21]], 4)}${mancha([[-14, 0], [-13, -11], [0, -14], [14, -10], [16, 0]], TINTA, { paso: 6 })}${mancha([[-20, -8], [-21, -23], [-15, -18], [-9, -18], [-4, -23], [-4, -8], [-12, -4]], TINTA, { paso: 5, a: .3 })}<circle cx="-15.5" cy="-13" r="1.5" fill="#f2b233"/><circle cx="-9" cy="-13" r="1.5" fill="#f2b233"/></g>`;
  const arbol = (x, y) => tinta([[x, y + 4], [x + 2, y - 26], [x - 2, y - 58]], 9, { romo: 1 }) + tinta([[x + 1, y - 30], [x + 13, y - 50]], 4) + mancha(bola(x - 1, y - 82, 28, 31, .14), '#26795f') + mancha(bola(x + 10, y - 72, 17, 15, .14), '#4d8f5a') + mancha(bola(x - 11, y - 94, 13, 12, .14), '#5fa268') + veces(14, () => { const a = x + en(-20, 20), b = y - en(62, 106); return tinta([[a, b], [a + 3, b - 3], [a + 6, b]], 1.4, { paso: 3, a: .2 }); });

  function calle() {
    const [a, b] = CASA;
    let s = `<rect width="800" height="244" fill="#b7dbe4"/>${veces(16, i => { const x = en(-60, 660), y = en(4, 210); return tinta([[x, y], [x + 90, y + en(-5, 5)], [x + en(150, 260), y + en(-6, 6)]], en(8, 20), { c: uno(['#cfe8ea', '#a5cfdb', '#dcefec']), op: .55, paso: 40, a: 2 }); })}`;
    s += `<g class="c-sol">${veces(11, i => { const t = i / 11 * 6.283 + en(-.08, .08), r = en(47, 55); return tinta([[196 + Math.cos(t) * 38, 52 + Math.sin(t) * 38], [196 + Math.cos(t) * r, 52 + Math.sin(t) * r]], 3.4, { c: '#e39a1f', paso: 5 }); })}${forma(bola(196, 52, 29, 29, .04), '#f2b233', { pinc: 5 })}${nube(600, 38, .8, '#fffaf0')}</g>`;
    s += `<g class="c-gris"><rect width="800" height="244" fill="#667b8b"/>${veces(16, () => { const x = en(-60, 660), y = en(4, 210); return tinta([[x, y], [x + 90, y + en(-5, 5)], [x + en(150, 260), y + en(-6, 6)]], en(8, 22), { c: uno(['#7a8f9d', '#566a7a', '#8a9ca6']), op: .55, paso: 40, a: 2 }); })}${nube(120, 30, 1.25, '#4a5967')}${nube(205, 52, .95, '#5a6a77')}${nube(640, 34, 1.3, '#4a5967')}</g>`;
    // tejados lejanos
    s += mancha([[-10, 240], [-10, 150], [40, 132], [80, 152], [120, 120], [160, 146], [215, 110], [262, 140], [300, 240]], '#8fb3b3', { op: .6 }) + mancha([[540, 240], [545, 120], [590, 100], [630, 126], [680, 84], [720, 112], [770, 92], [812, 124], [812, 240]], '#8fb3b3', { op: .6 });
    s += casa(-14, 96, 104, '#e0b05e', { pico: 34, post: '#26795f' }) + casa(84, 86, 140, '#7fb0a8', { teja: '#7d3c2c', puerta: '#c73a27' }) + casa(618, 88, 92, '#cfd6b4', { pico: 28, puerta: '#7d3c4a' }) + casa(708, 104, 126, '#e79a72', { post: '#2f6fa6', puerta: '#2f6fa6' });
    s += arbol(203, SUELO) + arbol(590, SUELO);
    s += `<g class="c-rain">${veces(64, i => { const x = (i * 137) % 830, y = (i * 71) % 232 - 8, k = en(11, 22); return `<line x1="${x}" y1="${y}" x2="${f1(x - k * .32)}" y2="${f1(y + k)}" style="--d:${(i % 9) * .1}s"/>`; })}</g>`;
    // la casa de Carmen, abierta como una casa de muñecas
    s += forma(caja(a + 34, 2, 20, 26), '#a4452f') + forma([[a, 20], [b, 17], [b, SUELO + 3], [a, SUELO + 3]], '#b9543c', { pinc: 26, gp: 14 });
    s += veces(34, () => { const x = en(a + 6, b - 18), y = en(26, 112); return tinta([[x, y], [x + en(8, 13), y + en(-.6, .6)]], 1.6, { op: .45, paso: 5, a: .3 }); }) + forma(caja(a - 8, 12, b - a + 16, 11), '#efe3c6');
    [262, 318, 374, 430, 486].forEach((x, i) => { s += ventana(x + 12, 36, 26, 44, { post: '#26795f', flor: i % 2 === 0, luz: i === 3 ? '#f2b233' : undefined }); });
    s += `<g>${tinta([[a + 10, 101], [390, 106], [b - 12, 100]], 1.6)}${[['#fffaf0', 24], ['#2f6fa6', 18], ['#f2b233', 22], ['#fffaf0', 15], ['#26795f', 20]].map(([c, h], i) => forma(caja(262 + i * 24, 102.5, 18, h, 2), c, { g: 1.5 })).join('')}</g>`;
    s += forma(caja(a + 8, 130, b - a - 16, SUELO - 129), '#fbe9c0', { g: 3, pinc: 7, gp: 12 });
    s += veces(46, i => { const x = a + 20 + (i % 16) * 19 + (Math.floor(i / 16) % 2) * 9, y = 142 + Math.floor(i / 16) * 20; return mancha(bola(x, y, 1.7), '#e2a94f', { paso: 2, a: .3 }); });
    s += ventana(262, 148, 34, 38, { luz: '#cfe3df' }) + forma(caja(318, 146, 25, 21), '#7fb0a8', { g: 1.6 }) + tinta([[321, 163], [328, 154], [334, 160], [340, 153]], 1.6);
    s += mancha(bola(392, SUELO - 1, 74, 4.5), '#c73a27', { op: .75 });
    // sofá, gato y planta
    s += forma([[330, 228], [326, 200], [334, 194], [342, 200], [343, 188], [362, 183], [398, 184], [410, 190], [411, 200], [419, 194], [427, 201], [423, 228]], '#2f6fa6', { paso: 8, pinc: 6 }) + tinta([[342, 208], [376, 211], [411, 208]], 1.8) + tinta([[376, 187], [377, 208]], 1.4) + gato(372, 208);
    s += forma([[276, 212], [296, 212], [293, 231], [279, 231]], '#b5673f', { g: 1.7 }) + [[-13, -18], [-6, -27], [2, -30], [9, -25], [15, -15]].map(([x, y]) => tinta([[286, 212], [286 + x * .5, 212 + y * .7], [286 + x, 212 + y]], 4.5, { c: '#26795f', paso: 6 })).join('');
    s += tinta([[446, 131], [447, 146]], 1.6) + `<ellipse cx="447" cy="172" rx="42" ry="30" fill="#f8cf62" opacity=".32"/>` + forma([[434, 158], [440, 146], [454, 146], [461, 158]], '#f2b233', { paso: 6 });
    s += forma(caja(504, 197, 46, 35), '#fffaf0') + tinta([[527, 200], [527, 230]], 1.5) + tinta([[533, 197], [533, 184], [522, 183], [521, 189]], 3.6, { romo: 1, paso: 5 }) + tinta([[499, 162], [548, 161]], 3) + [['#c73a27', 505], ['#26795f', 518], ['#f2b233', 531]].map(([c, x]) => forma(caja(x, 149, 9, 12, 1), c, { g: 1.4 })).join('');
    s += papel(438, 111, 100, l.carmen, 2);
    s += `<g class="c-carmen">${carmen(466, 231, 1)}</g>`;
    s += `<g class="c-agua-casa">${mancha([[a + 9, 200], [330, 197], [420, 201], [b - 9, 198], [b - 9, SUELO], [a + 9, SUELO]], '#3f86b8', { op: .84 })}${tinta([[a + 9, 201], [a + 50, 196], [a + 90, 202], [a + 140, 197], [a + 190, 203], [a + 240, 197], [a + 290, 202], [b - 9, 198]], 3.6, { c: '#e6f3f8' })}${veces(9, () => { const x = en(a + 20, b - 60), y = en(208, 228); return tinta([[x, y], [x + 11, y - 3], [x + 24, y]], 1.8, { c: '#a9d3e8' }); })}<g class="flota">${forma([[300, 199], [304, 190], [318, 190], [326, 195], [324, 201], [308, 203]], '#f2b233', { paso: 6, g: 1.7 })}${mancha(bola(296, 190, 5), '#f2b233', { paso: 4, a: .3 })}<circle cx="295" cy="189" r="1.1" fill="${TINTA}"/></g></g>`;
    s += `<g class="c-veces">${[[72, 0, -4], [160, 1, 3], [700, 2, -3]].map(([x, i, g]) => papel(x, i === 1 ? 92 : 48, 98, l.vez[i], g, ['#fffaf0', '#fbe0a0', '#f3b59c'][i])).join('')}${forma([[494, 92], [560, 88], [776, 91], [781, 112], [777, 137], [566, 139], [508, 137], [486, 160], [490, 135], [487, 112]], '#fffaf0', { g: 2 })}<text x="634" y="123">${esc(l.tecnico)}</text></g>`;
    return s;
  }

  // ---- la tierra
  const RIB = 236, boveda = x => 452 - 42 * Math.pow(Math.abs(Math.sin(Math.PI * (x + 96) / RIB)), .62);
  const techo = (x0, x1, p = 8) => { const r = []; for (let x = x0; x <= x1; x += p) r.push([x, boveda(x)]); return r; };
  const tubo = x => 322 + Math.sin(x / 105) * 9 + Math.sin(x / 41) * 2.5;
  function tierra() {
    let s = `<rect y="238" width="800" height="362" fill="#83583b"/>`;
    [[292, '#76492f'], [362, '#8c6040'], [420, '#6b432d'], [566, '#57361f']].forEach(([y, c], i) => { s += mancha([...onda(-20, 840, y, 17), [840, 640], [-20, 640]], c, { paso: 20, a: 2.5 }); });
    s += veces(80, () => { const x = en(-20, 780), y = en(256, 596), w = en(14, 60); return tinta([[x, y], [x + w / 2, y + en(-3, 3)], [x + w, y + en(-3, 3)]], en(2, 5), { c: uno(['#a67a52', '#4a2d1b', '#94683f']), op: .38, paso: 16 }); });
    // piedras
    [[60, 282, 15], [92, 288, 9], [246, 372, 14], [270, 380, 8], [452, 290, 10], [488, 374, 17], [512, 383, 9], [770, 286, 12], [742, 384, 15], [20, 384, 12], [130, 584, 15], [460, 586, 12], [482, 590, 8], [716, 582, 16]].forEach(([x, y, r]) => { s += forma(bola(x, y, r * 1.25, r * .85, .16, 9), uno(['#b9a88f', '#a3917a', '#cdbb9d', '#8f8577']), { paso: 7, g: 1.9, pinc: 2 }); });
    // raíces de los dos árboles
    const raiz = (x, y, a, n, g) => { let q = [[x, y]], t = '', d = a; for (let i = 0; i < n; i++) { d += en(-.42, .42) + (1.57 - d) * .12; x += Math.cos(d) * 13; y += Math.sin(d) * 13; q.push([x, y]); if (n > 3 && i > 0 && az() < .5) t += raiz(x, y, d + uno([-.8, .8]), Math.floor(n / 2), g * .5); } return t + tinta(q, g, { c: '#d3ae7c', paso: 7 }); };
    [203, 590].forEach(x => { s += raiz(x, 243, 1.1, 5, 6) + raiz(x - 1, 243, 2.1, 5, 6) + raiz(x, 243, 1.6, 4, 7); });
    // tesoros: un ánfora, un amonites, un hueso, lombrices
    s += `<g transform="translate(696 373) rotate(-24)">${tinta([[-9, -24], [-19, -20], [-13, -8]], 3)}${tinta([[9, -24], [19, -20], [13, -8]], 3)}${forma([[-6, -30], [6, -30], [6, -20], [15, -8], [11, 10], [0, 24], [-11, 10], [-15, -8], [-6, -20]], '#d9875a', { paso: 7, pinc: 3 })}${tinta([[-13, -4], [0, -1], [13, -4]], 2)}${tinta([[-12, 3], [0, 6], [12, 3]], 2)}</g>`;
    const esp = Array.from({ length: 30 }, (_, i) => { const t = i * .52, r = 2 + i * .56; return [398 + Math.cos(t) * r, 377 + Math.sin(t) * r]; });
    s += mancha(bola(398, 377, 18, 17), '#e0cda6') + tinta(esp, 2.3, { paso: 5, a: .4 }) + veces(9, i => { const t = i * .7; return tinta([[398 + Math.cos(t) * 11, 377 + Math.sin(t) * 11], [398 + Math.cos(t) * 16.5, 377 + Math.sin(t) * 16.5]], 1.3, { paso: 3 }); });
    s += `<g transform="translate(318 583) rotate(-8)">${forma([[-20, -4], [20, -4], [26, -10], [32, -5], [28, 0], [32, 6], [25, 9], [20, 4], [-20, 4], [-26, 9], [-32, 5], [-28, 0], [-32, -6], [-25, -9]], '#f3e6c8', { paso: 6, a: .6, g: 1.9 })}</g>`;
    [[640, 290]].forEach(([x, y]) => { const p = [[x, y], [x + 7, y - 6], [x + 14, y], [x + 21, y + 5], [x + 29, y - 1]]; s += tinta(p, 7, { paso: 5, a: .3 }) + tinta(p, 4.4, { paso: 5, a: .3, c: '#e58f7b' }); });
    // un topo en su madriguera
    s += mancha([[28, 372], [40, 346], [76, 342], [100, 356], [96, 378], [60, 384]].map(([x, y]) => [x, y]), '#3a2417') + mancha([[48, 380], [46, 362], [58, 352], [74, 354], [84, 364], [92, 367], [86, 374], [84, 381]], '#7b7388', { paso: 6 }) + tinta([[48, 380], [46, 362], [58, 352], [74, 354], [84, 364], [92, 367]], 1.8, { paso: 6 }) + mancha(bola(92, 367, 3.6), '#e58f7b', { paso: 3, a: .2 }) + tinta([[72, 361], [76, 362]], 2) + tinta([[70, 381], [74, 374], [80, 380]], 3.4, { c: '#e58f7b', paso: 4 });
    return s;
  }
  function acera() {
    let s = mancha([[-10, 233], [810, 232], [810, 249], [600, 252], [300, 250], [-10, 252]], '#8f8577') + tinta([[-6, 233], [400, 232], [806, 233]], 2.8);
    for (let x = -8; x < 806;) { const w = en(17, 29); if (Math.abs(x + w / 2 - 140) > 22) s += forma(caja(x, 236, w - 3, 11, 1.3), uno(['#b7ab98', '#a59a8a', '#c4b8a2', '#998d7c']), { g: 1.4, paso: 7 }); x += w; }
    return s + mancha(caja(119, 235, 42, 13), TINTA) + veces(5, i => tinta([[124 + i * 8, 237], [124 + i * 8, 247]], 2.6, { c: '#b7ab98', paso: 5 }));
  }
  function limpia() {
    const linea = []; for (let x = -20; x <= 820; x += 20) linea.push([x, tubo(x)]);
    const sube = [[527, tubo(527)], [529, 296], [525, 268], [527, 236]], T = '#2f6fa6';
    let s = [sube, linea].map(p => tinta(p, 31, { romo: 1, paso: 20, a: .8 }) + tinta(p, 25.5, { romo: 1, paso: 20, a: .8, c: T })).join('') + tinta(linea.map(([x, y]) => [x, y - 8]), 3, { c: '#8fc0de', op: .8, paso: 20 }) + tinta(linea.map(([x, y]) => [x, y + 9]), 4, { c: '#1d4d7c', op: .8, paso: 20 });
    s += tinta(sube, 25.5, { romo: 1, paso: 20, a: .8, c: T });
    s += [58, 196, 330, 456, 598, 738].map(x => forma([[x - 8, tubo(x) - 17], [x + 8, tubo(x) - 17], [x + 8, tubo(x) + 17], [x - 8, tubo(x) + 17]], '#3f86b8', { paso: 8, a: .8 }) + veces(2, i => mancha(bola(x, tubo(x) - 9 + i * 18, 2), TINTA, { paso: 2, a: .2 }))).join('') + forma(caja(512, 266, 31, 13), '#3f86b8', { paso: 8 });
    s += veces(16, () => { const x = en(0, 790); return mancha(bola(x, tubo(x) + en(-9, 9), en(2, 6), en(1.5, 3)), '#b5673f', { op: .7, paso: 4 }); });
    return s + `<path class="a" d="${traza(linea, false)}"/><path class="a" d="${traza(sube, false)}"/>`;
  }
  const bajante = (x, y0, y1) => { const p = [[x, y0], [x + 3, (y0 * 2 + y1) / 3], [x - 3, (y0 + y1 * 2) / 3], [x, y1]]; let s = tinta(p, 33, { romo: 1, paso: 16 }) + tinta(p, 28, { romo: 1, paso: 16, c: '#c0714a' }) + tinta(p, 17, { romo: 1, paso: 16, c: '#33251f' }); for (let y = y0 + 34; y < y1 - 8; y += 46) s += forma(caja(x - 18, y, 36, 10), '#d08a5e', { paso: 8 }); return s; };
  function alcantarilla() {
    const T = techo(-24, 824), suelo = onda(-24, 824, 546, 5).reverse();
    // la galería: fondo oscuro, ladrillos apenas vistos y arcos que se alejan
    let s = mancha([...T.map(([x, y]) => [x, y - 14]), ...suelo.map(([x, y]) => [x, y + 13])], TINTA, { paso: 14 }) + mancha([...T, ...suelo], '#35271f', { paso: 14 });
    s += veces(70, () => { const x = en(0, 780), y = en(424, 500); return y > boveda(x) + 10 ? tinta([[x, y], [x + en(9, 17), y + en(-1, 1)]], en(3, 6), { c: uno(['#5d3d2c', '#6d4732', '#4b3428']), op: .8, paso: 7 }) : ''; });
    for (let k = 0; k < 5; k++) { const x = -96 + RIB * k + RIB / 2; s += mancha([[x - 40, 508], [x - 40, 470], [x - 24, 446], [x, 438], [x + 24, 446], [x + 40, 470], [x + 40, 508]], '#231813') + tinta([[x - 40, 508], [x - 40, 470], [x - 24, 446], [x, 438], [x + 24, 446], [x + 40, 470], [x + 40, 508]], 6, { c: '#7d4f36' }); }
    s += bajante(140, 246, boveda(140) + 5) + bajante(312, 236, boveda(312) + 5);
    // dovelas: ladrillos puestos uno a uno siguiendo la bóveda
    for (let x = -14; x < 812;) { const y = boveda(x), t = Math.atan2(boveda(x + 5) - boveda(x - 5), 10), w = en(13, 17); if (Math.abs(x - 140) > 17 && Math.abs(x - 312) > 17) s += `<g transform="translate(${f1(x)} ${f1(y - 6)}) rotate(${f1(t * 57)})">${forma(caja(-w / 2, -9, w - 1.5, 17, 1.3), uno(['#b5573c', '#c56a48', '#a44b33', '#cf7d55', '#b5573c']), { g: 1.5, paso: 7, a: .6 })}</g>`; x += w * Math.cos(t); }
    s += forma([[-20, 502], [240, 499], [520, 503], [820, 500], [820, 511], [-20, 512]], '#a08a70', { paso: 24 });
    // una rata con prisa
    s += `<g class="rata" transform="translate(196 500)">${tinta([[-13, -5], [-24, -3], [-32, -9], [-40, -6]], 2.6, { c: '#d99a86', paso: 6 })}${mancha([[-15, 0], [-14, -10], [-3, -15], [9, -12], [21, -5], [16, 0]], '#8f8577', { paso: 6 })}${mancha(bola(7, -13, 4), '#d99a86', { paso: 3, a: .2 })}<circle cx="13" cy="-7" r="1.4" fill="${TINTA}"/>${tinta([[-9, 0], [-13, 3]], 2)}${tinta([[8, 0], [12, 3]], 2)}</g>`;
    // el agua, con su barco de papel
    s += `<g clip-path="url(#sbGal)"><g class="c-sucia">${mancha([...onda(-24, 824, 517, 4), [824, 548], [824, 620], [-24, 620], [-24, 548]].slice(0), '#6f8f5c', { paso: 18 })}<g>${veces(26, () => { const x = en(-10, 780), y = en(522, 542), w = en(12, 34); return tinta([[x, y], [x + w / 2, y - 3], [x + w, y + 1]], en(1.6, 3), { c: uno(['#c9dba9', '#a9c48a', '#4d6b42']), op: .85, paso: 9 }); })}</g><path class="b" d="${traza(onda(-24, 824, 531, 4), false)}"/>
      <g class="flota">${forma([[424, 510], [432, 523], [464, 523], [473, 509], [456, 514], [448, 496], [440, 514]], '#fffaf0', { paso: 8, g: 1.9 })}${tinta([[440, 514], [456, 514]], 1.4)}</g></g></g>`;
    s += tinta(suelo, 5, { c: '#7d4f36', paso: 18 }) + `<g class="sube">${mancha([[304, 520], [306, 360], [305, 238], [319, 238], [318, 360], [320, 520]], '#6f8f5c')}${veces(6, i => tinta([[312, 480 - i * 40], [307, 470 - i * 40], [312, 462 - i * 40], [317, 470 - i * 40]], 2.6, { c: '#c9dba9', paso: 5 }))}</g>`;
    return `<clipPath id="sbGal"><path d="${traza([...T, ...suelo])}"/></clipPath>` + s;
  }
  const LUCES = [[96, tubo(96)], [258, tubo(258)], [398, tubo(398)], [672, tubo(672)], [22, 462], [236, 452], [376, 450], [612, 462], [726, 458]];
  const sensores = () => `<g class="halos">${LUCES.map(([x, y], i) => `<circle cx="${x}" cy="${f1(y)}" r="${i < 4 ? 46 : 74}" fill="url(#sbLuz)" style="--d:${f1(i * .3)}s"/>`).join('')}</g>${LUCES.map(([x, y]) => `<g>${i0(x, y)}</g>`).join('')}`;
  // cada sensor es una bombillita con casco
  function i0(x, y) { return tinta([[x, y - 20], [x, y - 8]], 3) + `<g class="p">${mancha(bola(x, y, 8.5, 9.5, .04), '#ffd24a', { paso: 5, a: .4, at: ' class="bombi"' })}</g>` + tinta(bola(x, y, 8.5, 9.5, .04), 1.9, { cerrado: true, paso: 5, a: .4 }) + forma(caja(x - 6, y - 14, 12, 6, .8), '#8f8577', { g: 1.5, paso: 5 }) + tinta([[x - 3, y + 3], [x, y - 2], [x + 3, y + 3]], 1.3, { paso: 3, a: .2 }); }
  const exploradora = () => `<g class="c-explora"><path d="M560 460L790 418L790 512L560 466Z" fill="url(#sbFoco)"/>${carmen(530, 501, .9, { luz: 1 })}${forma([[552, 460], [563, 456], [565, 468], [553, 467]], '#f2b233', { paso: 5, g: 1.7 })}</g>`;

  // ---- el barrio desde arriba: manzanas torcidas, tejados y patios
  const VIEJA = [1, 2, 6, 7, 8, 12, 13, 14, 15, 19], FL = { 7: 3, 8: 5, 14: 6, 15: 4 };
  const wx = (u, v) => 26 + u * 126 + Math.sin(v * 1.5 + .4) * 15 + Math.sin(u * 1.9) * 8, wy = (u, v) => 22 + v * 121 + Math.sin(u * 1.15 + .8) * 15 + Math.sin(v * 2.2) * 5;
  const lugar = (u, v) => [wx(u, v), wy(u, v)];
  const trozo = (u0, v0, u1, v1) => [lugar(u0, v0), lugar((u0 + u1) / 2, v0), lugar(u1, v0), lugar(u1, (v0 + v1) / 2), lugar(u1, v1), lugar((u0 + u1) / 2, v1), lugar(u0, v1), lugar(u0, (v0 + v1) / 2)];
  function plano() {
    const RIO = [[-.4, .28], [.35, .42], [.85, 1.05], [1.15, 1.48], [1.8, 1.5], [2.35, 1.42], [2.62, 1.85], [2.42, 2.35], [2.78, 2.72], [3.3, 2.52], [3.72, 2.64], [4.08, 3.16], [4.7, 3.56], [5.5, 3.52], [6.4, 3.26]].map(p => lugar(...p));
    let s = `<rect width="800" height="600" fill="#d8c7a3"/>${veces(60, () => { const x = en(-20, 760), y = en(0, 505), w = en(30, 110); return tinta([[x, y], [x + w / 2, y + en(-6, 6)], [x + w, y + en(-6, 6)]], en(4, 12), { c: uno(['#e6d8b8', '#c9b58d']), op: .5, paso: 26 }); })}`;
    const TEJ = ['#eadbb6', '#e3cd9d', '#f0e4c8', '#dcc79a'], ROJ = ['#c4563f', '#b54a34', '#d0694e', '#bd5a45'];
    for (let k = 0; k < 24; k++) {
      const u = k % 6, v = Math.floor(k / 6), m = .09, casas = (col, h) => { sem = 500 + k * 37; let t = ''; const U = [m, en(.36, .46), en(.6, .68), 1 - m], V = [m, en(.36, .44), en(.6, .68), 1 - m]; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { if (i === 1 && j === 1) continue; const q = trozo(u + U[i], v + V[j], u + U[i + 1], v + V[j + 1]); t += forma(q, uno(col), { g: h ? 1.5 : 1.5, paso: 12, a: .9, pinc: 1 }) + (j === 1 ? tinta([lugar(u + (U[i] + U[i + 1]) / 2, v + V[j] + .04), lugar(u + (U[i] + U[i + 1]) / 2, v + V[j + 1] - .04)], 1.2, { op: .55 }) : tinta([lugar(u + U[i] + .04, v + (V[j] + V[j + 1]) / 2), lugar(u + U[i + 1] - .04, v + (V[j] + V[j + 1]) / 2)], 1.2, { op: .55 })); } const [a, b] = lugar(u + .52, v + .52); return mancha(trozo(u + m, v + m, u + 1 - m, v + 1 - m), '#8fae7c') + t + (az() < .8 ? mancha(bola(a, b, 9, 8, .15), '#26795f', { paso: 5 }) + mancha(bola(a + 2, b - 2, 4), '#5fa268', { paso: 3 }) : ''); };
      if (k === 10) { s += mancha(trozo(u + m, v + m, u + 1 - m, v + 1 - m), '#9dbb84') + tinta([...trozo(u + m, v + m, u + 1 - m, v + 1 - m)], 1.6, { cerrado: 1 }) + veces(11, () => { const [a, b] = lugar(u + en(.18, .82), v + en(.2, .82)); return mancha(bola(a, b, en(7, 12), en(7, 11), .13), uno(['#26795f', '#4d8f5a', '#3b8560']), { paso: 5 }); }) + mancha(bola(...lugar(u + .5, v + .52), 14, 10), '#5aa7d6'); continue; }
      s += casas(TEJ) + (VIEJA.includes(k) ? `<g class="v">${casas(ROJ, 1)}</g>` : '');
    }
    // árboles de alineación por las calles
    sem = 77; s += veces(30, i => { const h = i % 2, a = h ? en(.2, 5.8) : 1 + Math.floor(en(0, 5)), b = h ? 1 + Math.floor(en(0, 3)) : en(.2, 3.8), [x, y] = lugar(a, b); return mancha(bola(x, y, 5.5, 5, .15), uno(['#26795f', '#4d8f5a']), { paso: 4, a: .5 }); });
    s += `<g class="rio">${`<path class="agua o" d="${traza(tiembla(RIO, 2, 40, false), false)}"/><path class="agua" d="${traza(tiembla(RIO, 1.5, 40, false), false)}"/><path class="hilos" d="${traza(tiembla(RIO, 4, 30, false), false)}"/>`}</g>`;
    const centro = k => lugar(k % 6 + .5, Math.floor(k / 6) + .5);
    const gota = (x, y, k) => forma([[0, -26], [6, -13], [15, 1], [15, 12], [7, 20], [-7, 20], [-15, 12], [-15, 1], [-6, -13]].map(([a, b]) => [x + a * k, y + b * k]), '#2f6fa6', { paso: 7, g: 3, ct: '#fffaf0', fijo: 1, a: .7 });
    s += Object.keys(FL).map(k => `<g class="cruce">${tinta(trozo(k % 6 + .02, Math.floor(k / 6) + .02, k % 6 + .98, Math.floor(k / 6) + .98), 7.5, { cerrado: 1, c: '#f2b233', a: 2.2 })}</g>`).join('');
    s += `<g class="gotas">${Object.entries(FL).map(([k, n]) => { const [x, y] = centro(+k); return gota(x, y, 1.25) + `<text class="num" x="${f1(x)}" y="${f1(y + 14)}">${n}</text>`; }).join('')}${papel(centro(14)[0], centro(14)[1] + 54, 104, l.carmen, -3)}</g>`;
    s += `<g class="ley">${mancha([[-10, 520], [200, 516], [480, 521], [810, 515], [810, 610], [-10, 610]], '#fffaf0')}${tinta([[-6, 520], [200, 516], [480, 521], [806, 515]], 3)}<g class="g1">${gota(32, 560, .9)}<text x="54" y="570">${esc(l.casas)}</text></g><g class="g2">${forma(caja(266, 544, 34, 32), '#c4563f', { pinc: 2 })}<text x="310" y="570">${esc(l.viejas)}</text></g><g class="g3">${tinta([[516, 562], [526, 554], [537, 562], [548, 568], [560, 560]], 11, { c: '#3b8ed0' })}<text x="570" y="570">${esc(l.arroyo)}</text></g></g>`;
    return s;
  }

  const ojos = [[120, 420], [402, 350], [640, 500], [250, 540], [700, 330]].map(([x, y], i) => `<g class="ojos" style="--d:${i * .9}s"><ellipse cx="${x - 7}" cy="${y}" rx="4.5" ry="5.5" fill="#f6e3a8"/><ellipse cx="${x + 7}" cy="${y}" rx="4.5" ry="5.5" fill="#f6e3a8"/><circle cx="${x - 6}" cy="${y - 1}" r="2" fill="${TINTA}"/><circle cx="${x + 8}" cy="${y - 1}" r="2" fill="${TINTA}"/></g>`).join('');
  const candado = () => `<g class="c-lock">${mancha([[-10, 254], [810, 254], [810, 610], [-10, 610]], '#1d140f', { op: .62 })}${veces(2, i => { let c = ''; for (let k = 0; k < 21; k++) { const x = -10 + k * 41, y = i ? 560 - k * 13 : 290 + k * 13; c += tinta(bola(x, y, 24, 9, .04).map(([a, b]) => { const t = i ? -.31 : .31; return [x + (a - x) * Math.cos(t) - (b - y) * Math.sin(t), y + (a - x) * Math.sin(t) + (b - y) * Math.cos(t)]; }), 6, { cerrado: 1, c: '#a59a8a' }); } return c; })}
      ${tinta([[374, 402], [373, 372], [385, 350], [402, 344], [420, 351], [431, 372], [430, 402]], 19, { romo: 1 })}${tinta([[374, 402], [373, 372], [385, 350], [402, 344], [420, 351], [431, 372], [430, 402]], 13, { romo: 1, c: '#cdbb9d' })}${forma([[346, 396], [458, 394], [464, 480], [402, 488], [340, 481]], '#f2b233', { pinc: 6, g: 3.2 })}${mancha(bola(402, 430, 9), TINTA, { paso: 5 })}${mancha([[398, 432], [406, 432], [410, 460], [394, 460]], TINTA, { paso: 6 })}${papel(402, 528, 296, l.cerrado, -2)}</g>`;

  return `<svg class="canal" viewBox="0 0 800 600" role="img" aria-label="${esc(area)}">
    <defs><radialGradient id="sbLuz"><stop offset="0" stop-color="#ffd86b" stop-opacity=".8"/><stop offset=".45" stop-color="#ffc94a" stop-opacity=".28"/><stop offset="1" stop-color="#ffc94a" stop-opacity="0"/></radialGradient><linearGradient id="sbFoco"><stop offset="0" stop-color="#ffe9a3" stop-opacity=".75"/><stop offset="1" stop-color="#ffe9a3" stop-opacity="0"/></linearGradient></defs>
    <g class="c-corte">${tierra()}<g class="c-san">${alcantarilla()}</g><g class="c-dist">${limpia()}</g>${calle()}${acera()}
      <g class="c-sens">${sensores()}${exploradora()}</g>
      <g class="c-eti e-dist">${papel(668, 280, 168, l.limpia, -2, '#d6e9f2')}</g><g class="c-eti e-san">${papel(668, 578, 176, l.sucia, 1.5, '#dfe8c8')}</g>
      <g class="c-tapa">${mancha([[-10, 253], [300, 250], [810, 253], [810, 610], [-10, 610]], '#24170f', { op: .88 })}${ojos}<text x="400" y="446">${esc(l.que)}</text></g>${candado()}</g>
    <g class="c-plano">${plano()}</g>
  </svg>`;
};

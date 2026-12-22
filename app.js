/* Reclamar las infraestructuras · libro-web
   Sitio estático sin dependencias externas (Leaflet va en vendor/ y se carga solo en el juego de los mapas).
   El contenido vive en content.json; los textos de «Conexiones» y de los juegos, en interfaz.json; los juegos, en juegos.js y grupo.js. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const main = $('#main');
  let C = null, T = null; // C: contenido (content.json); T: textos de la interfaz nueva (interfaz.json)
  const BY = { tema: {}, juego: {}, img: {}, rec: {} };
  const PAGE_W = 910, PAGE_H = 1287;

  // ---------------------------------------------------------------- utilidades
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function md(t) {
    let h = esc(t);
    h = h.replace(/(https?:\/\/[^\s<)]+?)([.,;]?)(?=[\s)]|$)/g, (m, u, p) => `<a class="url" href="${u}" target="_blank" rel="noopener">${u}</a>${p}`);
    h = h.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return h;
  }
  const paras = (list, dc) => (list || []).map((p, k) => `<p${dc && !k ? ' class="dc"' : ''}>${md(p.t || p)}</p>`).join('');
  const pageSrc = n => `p/${String(n).padStart(3, '0')}.webp`;
  const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ext = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2400);
  }
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const put = (t, o) => t.replace(/\{(\w+)\}/g, (m, k) => o[k] != null ? o[k] : m);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ri:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ri:' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };
  function download(name, text, type = 'text/plain') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function copy(text) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Copiado al portapapeles'), () => toast('No se ha podido copiar: selecciona el texto a mano'));
  }
  const fig = (id, cls = 'fig') => {
    const i = BY.img[id]; if (!i) return '';
    return `<figure class="${cls}"><img src="${i.img}" alt="${esc(i.alt)}" loading="lazy" data-zoom="${i.id}"><figcaption>${credit(i)}</figcaption></figure>`;
  };
  const credit = i => `${esc(i.title)}${i.by ? '. ' + esc(i.by) : ''}${i.lic ? ', ' + esc(i.lic) : ''}.${i.src ? ' ' + ext(i.src, 'Original') : ''} <span class="muted">(pág. ${i.page})</span>`;

  // ---------------------------------------------------------------- tema claro/oscuro
  const themeBtn = $('#themeBtn');
  const applyTheme = t => t ? document.documentElement.setAttribute('data-theme', t) : document.documentElement.removeAttribute('data-theme');
  applyTheme(store.get('tema'));
  themeBtn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const dark = cur === 'dark' || (!cur && matchMedia('(prefers-color-scheme: dark)').matches);
    const next = dark ? 'light' : 'dark'; applyTheme(next); store.set('tema', next);
  });

  // ---------------------------------------------------------------- idioma: el enlace ES/EN lleva a la misma sección en el otro idioma
  const langBtn = $('#langBtn');
  if (langBtn) langBtn.addEventListener('click', () => { langBtn.href = langBtn.getAttribute('href').split('#')[0] + location.hash; });

  // ---------------------------------------------------------------- visor de imágenes
  document.addEventListener('click', e => {
    const z = e.target.closest('[data-zoom]'); if (!z) return;
    const i = BY.img[z.dataset.zoom]; if (!i) return;
    const lb = document.createElement('div'); lb.className = 'lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', i.title);
    lb.innerHTML = `<img src="${i.img}" alt="${esc(i.alt)}"><p>${credit(i)}</p><button type="button" aria-label="Cerrar">×</button>`;
    const li = document.createElement('div'); li.className = 'lb-cx'; li.innerHTML = lazo('img', i.id); lb.insertBefore(li, lb.lastElementChild);
    const close = () => { lb.remove(); document.removeEventListener('keydown', k); z.focus && z.focus(); };
    const k = ev => { if (ev.key === 'Escape') close(); };
    lb.addEventListener('click', ev => { if (ev.target === lb || ev.target.tagName === 'BUTTON' || ev.target.tagName === 'IMG' || ev.target.closest('a')) close(); });
    document.addEventListener('keydown', k);
    document.body.appendChild(lb); $('button', lb).focus();
  });

  // ---------------------------------------------------------------- vistas
  // Arquitectura tranquila: cada página hace una sola cosa y enlaza con la siguiente.
  //   Inicio → tres puertas (Leer, Jugar, Recursos)
  //   Leer → índice jerárquico → capítulos (solo texto e imágenes)
  //   Jugar → índice por manera de pensar → juego: ficha · actividad · texto del libro
  //   Recursos → imágenes | lecturas y herramientas
  //   El libro → créditos, cita y lector página a página
  const V = {};
  const played = () => store.get('jugados', {});
  const PARTS = {
    con: { n: 'I', t: 'Pensar con las infraestructuras', tema: 'pensar-con' },
    desde: { n: 'II', t: 'Pensar desde las infraestructuras', tema: 'pensar-desde' },
    como: { n: 'III', t: 'Pensar como una infraestructura', tema: 'pensar-como' }
  };
  const FUND = ['derecho', 'que-es', 'hacerse-cargo', 'jugar-con'];
  const range = p => p.length > 1 ? `págs. ${p[0]}–${p[p.length - 1]}` : `pág. ${p[0]}`;
  const nextLink = (href, small, big, c) => `<a class="next${c ? ' n-' + c : ''}" href="${href}"><small>${small}</small><b>${big}</b><span aria-hidden="true">→</span></a>`;
  const backLink = (href, t) => `<a class="back ui" href="${href}">← ${t}</a>`;
  // ---------------------------------------------------------------- la sección urbana (portada)
  // Un corte vertical de ciudad: cielo, calle y subsuelo. Cada elemento abre un capítulo o un juego.
  // Tres lentes cambian el comportamiento de la propia web: pensar CON (linterna), DESDE (flujos), COMO (conexiones).
  const SX = { W: 1920, H: 900, G: 560, T: -200 };
  const FRAG = {
    derecho: 'En las barriadas de Lima, a falta de red pública, los vecinos tendieron mallas para atrapar la niebla. Con palos, plásticos y tanques construyeron el derecho humano al agua que nadie les daba.',
    'que-es': 'La definición clásica describe las infraestructuras como aquello que sostiene y apuntala otra cosa «desde abajo». No nos percatamos de su existencia hasta que se rompen.',
    'hacerse-cargo': '«Hacerse cargo» alude a nuestras obligaciones: aceptar que habitamos un problema que nos atraviesa, y buscar maneras de cuidarlo en común.',
    'jugar-con': 'Tomarse algo en serio, jugando: poner «en juego» lo que nos concierne para buscarle quiebros y travesuras a la realidad.',
    'sacar-a-la-luz': 'Tenderos colectivos de ropa, apaños de antenas, rampas y resaltos: infraestructuras que no son ni públicas ni privadas y nos permiten sortear en común las rigideces de la ciudad.',
    hablar: 'Una infraestructura está «abierta» si podemos examinarla, copiar y modificar su diseño, y distribuir las nuevas versiones en condiciones de apertura idénticas.',
    complicidades: '¿Qué sistema de organización informal permite a cuatro o seis equipos jugar a la vez en una misma cancha? Una infraestructura que no se puede tocar ni ver.',
    'buscar-las-cosquillas': 'Carmen vive en un bonito bajo que se inunda cada vez que llueve fuerte. Hasta que un día decide investigar por su cuenta.',
    'hacer-mapas': 'Hacer un mapa nos permite poner juntos, en un mismo plano, asuntos que creíamos de cada cual. El mapa se convierte en la primera infraestructura de nuestro problema.',
    controversias: '¿Cómo invitamos a una infraestructura a sentarse a la mesa? ¿A quién sentaríamos para comprender mejor el problema? ¿Y qué datos nos ayudarían?',
    'echar-a-volar': '¿Y si en vez de la biblioteca del barrio pensáramos el barrio como biblioteca? Echar a volar significa perder el miedo a imaginar, a especular, a diseñar.'
  };
  const LENS = {
    con: { tema: 'pensar-con', t: 'Pensar con', p: 'Mueve la linterna por la ciudad: saca a la luz las infraestructuras humildes y disimuladas.', ids: ['sacar-a-la-luz', 'hablar'] },
    desde: { tema: 'pensar-desde', t: 'Pensar desde', p: 'La ciudad habitada: recorridos, flujos de agua y de datos. Las infraestructuras como complicidades.', ids: ['complicidades', 'buscar-las-cosquillas', 'hacer-mapas'] },
    como: { tema: 'pensar-como', t: 'Pensar como', p: 'Todo está conectado con todo: la ciudad se vuelve mutante y cada problema se puede mudar de sitio.', ids: ['controversias', 'echar-a-volar'] }
  };

  // Ilustración al modo de las cromolitografías urbanas del siglo XIX (como el Broadway de 1885 que cita la guía):
  // fachadas con cornisas y rótulos, postes de telégrafo con su maraña de cables… y, debajo, el subsuelo en sección.
  const INK = '#3b2a1e', CREAM = '#efe3c6', GLASS = '#4a5961', OCHRE = '#d9b273', BRICK = '#b4553f', SLATE = '#59616b';
  const G = SX.G;
  const at = (o) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(' ');
  const rect = (x, y, w, h, o = {}) => `<rect ${at({ x, y, width: w, height: h, fill: 'none', stroke: INK, 'stroke-width': 1.3, ...o })}/>`;
  const path = (d, o = {}) => `<path ${at({ d, fill: 'none', stroke: INK, 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o })}/>`;
  const line = (x1, y1, x2, y2, o = {}) => `<line ${at({ x1, y1, x2, y2, stroke: INK, 'stroke-width': 1.3, 'stroke-linecap': 'round', ...o })}/>`;
  const circ = (cx, cy, r, o = {}) => `<circle ${at({ cx, cy, r, fill: CREAM, stroke: INK, 'stroke-width': 1.2, ...o })}/>`;
  const txt = (x, y, s, o = {}) => `<text ${at({ x, y, 'text-anchor': 'middle', class: 'sx-sign', ...o })}>${s}</text>`;
  // Gente con ropa de época: abrigo, sombrero, falda larga
  function person(x, y, o = {}) {
    const c = o.c || '#33404a', s = o.s || 1, hat = o.hat !== false, skirt = o.skirt;
    const h = 30 * s;
    return `<g class="pp">${skirt
      ? path(`M${x - 6 * s} ${y} L${x - 2.5 * s} ${y - h * .55} L${x + 2.5 * s} ${y - h * .55} L${x + 6 * s} ${y} Z`, { fill: c, 'stroke-width': .9 })
      : path(`M${x - 3.6 * s} ${y} L${x - 3 * s} ${y - h * .42} M${x + 3.6 * s} ${y} L${x + 3 * s} ${y - h * .42}`, { 'stroke-width': 2.2 * s, stroke: '#2a2623' })}
      ${path(`M${x - 4.2 * s} ${y - h * .4} L${x - 3.4 * s} ${y - h * .8} L${x + 3.4 * s} ${y - h * .8} L${x + 4.2 * s} ${y - h * .4} Z`, { fill: c, 'stroke-width': .9 })}
      ${circ(x, y - h * .9, 3.4 * s, { fill: '#e8c9a8', 'stroke-width': .8 })}
      ${hat ? rect(x - 3.6 * s, y - h * 1.07, 7.2 * s, 3.6 * s, { fill: '#26221f', stroke: 'none' }) + rect(x - 5 * s, y - h * .97, 10 * s, 1.2 * s, { fill: '#26221f', stroke: 'none' }) : ''}</g>`;
  }
  // Fachada con cornisa, ventanas con dintel, balcones, bajos comerciales con toldo y rótulo
  function facade(x, y, w, h, o = {}) {
    const fill = o.fill || OCHRE, floors = o.floors || 4, cols = o.cols || 3, shopH = o.shop ? 46 : 0;
    const fh = (h - shopH - 22) / floors, ww = Math.min(22, (w - 20) / cols - 12), gap = (w - cols * ww) / (cols + 1);
    let s = rect(x, y, w, h, { fill });
    if (o.brick) s += rect(x, y, w, h, { fill: 'url(#brick)', stroke: 'none', opacity: .55 });
    s += rect(x + w - 9, y, 9, h, { fill: 'url(#hatch)', stroke: 'none' });
    s += rect(x - 6, y - 9, w + 12, 9, { fill: CREAM }) + rect(x - 3, y - 15, w + 6, 6, { fill: CREAM });
    for (let k = x; k < x + w - 2; k += 7) s += rect(k, y, 3.5, 3.5, { fill: INK, stroke: 'none', opacity: .6 });
    for (let f = 0; f < floors; f++) {
      const wy = y + 18 + f * fh;
      for (let c = 0; c < cols; c++) {
        const wx = x + gap + c * (ww + gap), wh = fh * .58;
        if (o.arch && f === 0) s += path(`M${wx} ${wy + wh} V${wy + ww / 2} A${ww / 2} ${ww / 2} 0 0 1 ${wx + ww} ${wy + ww / 2} V${wy + wh} Z`, { fill: GLASS });
        else s += rect(wx, wy, ww, wh, { fill: GLASS }) + line(wx + ww / 2, wy, wx + ww / 2, wy + wh, { stroke: CREAM, 'stroke-width': 1 }) + line(wx, wy + wh * .45, wx + ww, wy + wh * .45, { stroke: CREAM, 'stroke-width': 1 });
        s += rect(wx - 3, wy - 4, ww + 6, 3.5, { fill: CREAM, 'stroke-width': .9 }) + rect(wx - 2, wy + wh, ww + 4, 2.5, { fill: CREAM, 'stroke-width': .9 });
        if (o.shutters) s += rect(wx - 6, wy, 5, wh, { fill: '#5f7a5a', 'stroke-width': .8 }) + rect(wx + ww + 1, wy, 5, wh, { fill: '#5f7a5a', 'stroke-width': .8 });
      }
      if (o.balcony && f > 0) { const by = wy + fh * .58 + 3; s += line(x + 4, by, x + w - 4, by, { 'stroke-width': 1.6 }) + line(x + 4, by - 9, x + w - 4, by - 9, { 'stroke-width': 1 }); for (let k = x + 6; k < x + w - 4; k += 4) s += line(k, by - 9, k, by, { 'stroke-width': .6 }); }
    }
    if (o.shop) {
      const sy = y + h - shopH;
      s += rect(x, sy, w, shopH, { fill: o.shopFill || '#6b3d2e' });
      s += rect(x + 8, sy + 14, w * .45, shopH - 14, { fill: GLASS }) + rect(x + w * .6, sy + 14, w * .26, shopH - 14, { fill: '#2c2724' });
      s += path(`M${x - 4} ${sy + 12} L${x + w + 4} ${sy + 12} L${x + w + 12} ${sy + 26} L${x - 12} ${sy + 26} Z`, { fill: 'url(#awn)' });
      if (o.sign) s += rect(x + 6, sy - 2, w - 12, 13, { fill: '#1f2a33' }) + txt(x + w / 2, sy + 8.5, o.sign, { class: 'sx-sign sm' });
    }
    if (o.vsign) s += rect(x + 4, y + 26, 13, o.vsign.length * 9.5 + 8, { fill: '#1f2a33' }) + o.vsign.split('').map((ch, k) => txt(x + 10.5, y + 38 + k * 9.5, ch, { class: 'sx-sign xs' })).join('');
    return s;
  }
  function pole(x, top) {
    let s = line(x, G, x, top, { stroke: '#5b4634', 'stroke-width': 4.5 });
    [0, 13, 26].forEach(d => { s += line(x - 22, top + d + 4, x + 22, top + d + 4, { stroke: '#5b4634', 'stroke-width': 2.4 }); for (let k = -18; k <= 18; k += 9) s += circ(x + k, top + d + 2, 1.6, { fill: '#7fb3a8', 'stroke-width': .5 }); });
    return s;
  }
  const flag = (x, y, word, c = BRICK) => line(x, y, x, y - 36, { stroke: '#5b4634', 'stroke-width': 2 }) + path(`M${x} ${y - 36} L${x + 74} ${y - 29} L${x + 64} ${y - 25} L${x + 74} ${y - 19} L${x} ${y - 18} Z`, { fill: c, 'stroke-width': 1 }) + `<text class="sx-flag" x="${x + 4}" y="${y - 24}">${word}</text>`;

  const EL = [
    { id: 'derecho', kind: 'tema', w: 340, top: 130, label: 'Los atrapanieblas de Lima', draw: () => {
      let s = path(`M0 ${G} L0 330 C60 300 110 236 170 228 C222 220 262 262 300 330 L340 ${G} Z`, { fill: '#cfa978' });
      s += path(`M0 ${G} L0 330 C60 300 110 236 170 228 C222 220 262 262 300 330 L340 ${G} Z`, { fill: 'url(#hatch)', stroke: 'none', opacity: .6 });
      const cols = ['#e7b7b0', '#a9c4cf', '#ecd27a', '#c8d6a7', '#f0ece2', '#d99a7a'];
      [[22, 472], [62, 438], [104, 498], [150, 452], [198, 476], [238, 432], [276, 494], [128, 404], [182, 384], [86, 520], [226, 520], [300, 520], [40, 520]].forEach(([x, y], k) => {
        s += rect(x, y, 28, 20, { fill: cols[k % cols.length] }) + rect(x + 4, y + 6, 6, 7, { fill: GLASS, 'stroke-width': .8 }) + rect(x + 16, y + 8, 6, 12, { fill: '#5b4634', 'stroke-width': .8 }) + line(x - 2, y, x + 30, y, { 'stroke-width': 2 });
      });
      s += path('M60 548 L80 530 L70 512 L96 494 L88 470 L118 450 L112 424 L140 404 L150 330', { stroke: '#8a6d4f', 'stroke-dasharray': '3 3', 'stroke-width': 1.5 });
      s += line(136, 236, 136, 150, { stroke: '#5b4634', 'stroke-width': 3.4 }) + line(226, 236, 226, 150, { stroke: '#5b4634', 'stroke-width': 3.4 });
      s += `<g class="mesh">${rect(136, 154, 90, 50, { fill: 'rgb(255 255 255 / .35)', stroke: INK })}${Array.from({ length: 15 }, (_, k) => line(136 + k * 6, 154, 136 + k * 6, 204, { 'stroke-width': .5 })).join('')}${Array.from({ length: 8 }, (_, k) => line(136, 154 + k * 6.5, 226, 154 + k * 6.5, { 'stroke-width': .5 })).join('')}</g>`;
      s += path('M181 204 C181 222 222 232 246 244', { stroke: '#3b6f9c', 'stroke-width': 3 }) + rect(238, 240, 24, 28, { fill: '#3b6f9c' });
      s += person(260, 330, { c: '#9b3b2f', hat: false, s: .9 }) + person(120, 400, { c: '#3d5a6c', skirt: true, hat: false, s: .9 });
      return s + `<text class="tag-hidden" x="181" y="140">atrapanieblas</text>`;
    } },
    { id: 'sacar-a-la-luz', kind: 'juego', w: 200, top: 270, label: 'Una corrala con su tendedero', draw: () => {
      let s = facade(0, 330, 200, 230, { fill: BRICK, brick: true, floors: 4, cols: 4, balcony: true, shutters: true });
      [372, 426].forEach((y, r) => { s += path(`M6 ${y} Q100 ${y + 10} 194 ${y}`, { 'stroke-width': .8 }); [18, 44, 70, 98, 124, 150, 172].forEach((x, k) => { const c = ['#f3efe4', '#c0392b', '#7fa4b8', '#efe3c6', '#d9a441'][(k + r) % 5]; s += rect(x, y + 2 + Math.sin(x) * 2, 11, 14 + (k % 2) * 5, { fill: c, 'stroke-width': .7 }); }); });
      s += line(30, 315, 30, 276, { 'stroke-width': 1.6 }) + line(20, 284, 40, 284) + line(22, 292, 38, 292) + line(70, 315, 70, 290, { 'stroke-width': 1.6 }) + line(60, 296, 80, 296);
      s += path('M30 284 C60 260 120 300 160 282', { 'stroke-width': .8 }) + path('M70 296 C100 300 140 320 190 296', { 'stroke-width': .8 });
      s += person(120, 560, { c: '#2f4a3d', skirt: true });
      return s + `<text class="tag-hidden" x="100" y="366">tendedero colectivo</text><text class="tag-hidden" x="70" y="268">apaño de antenas</text>`;
    } },
    { id: 'hablar', kind: 'juego', w: 150, top: 360, label: 'Una terraza con la sombrilla apuntalada', draw: () => {
      let s = facade(40, 396, 110, 164, { fill: '#e2cfa0', floors: 2, cols: 2, shop: true, sign: 'CAFÉ · BAR', shopFill: '#7a2e24' });
      s += line(18, 472, 18, G, { 'stroke-width': 2.4 }) + path(`M-30 486 Q18 446 66 486 Z`, { fill: 'url(#awn)' });
      s += path('M58 484 L86 550', { stroke: BRICK, 'stroke-width': 1.4 }) + rect(80, 546, 16, 13, { fill: '#a0522d' }) + rect(84, 540, 10, 7, { fill: '#a0522d' });
      s += rect(-6, 530, 24, 3, { fill: '#5b4634' }) + line(-2, 533, -2, G) + line(14, 533, 14, G) + person(-14, G, { c: '#46525e', s: .85 }) + person(30, G, { c: '#7b5a3c', s: .85, skirt: true, hat: false });
      return s + `<text class="tag-hidden" x="40" y="440">sombrilla apuntalada</text>`;
    } },
    { id: 'jugar-con', kind: 'tema', w: 110, top: 420, label: 'Una rampa hecha por el barrio', draw: () => {
      let s = path(`M0 ${G} L0 518 C40 518 80 530 110 ${G} Z`, { fill: '#c49a5a' });
      for (let x = 8; x < 108; x += 11) s += line(x, 518 + Math.max(0, x - 40) * .35, x, G, { 'stroke-width': .8 });
      s += rect(30, 470, 54, 20, { fill: CREAM }) + `<text class="sx-sign xs dark" x="57" y="479">HECHO POR</text><text class="sx-sign xs dark" x="57" y="487">EL BARRIO</text>` + line(40, 490, 40, 520) + line(74, 490, 74, 526);
      s += person(56, 515, { c: BRICK, hat: false, s: .8 }) + rect(44, 515, 24, 3, { fill: '#26221f', stroke: 'none' }) + line(58, 499, 66, 488, { 'stroke-width': 1.8, stroke: BRICK });
      return s + `<text class="tag-hidden" x="55" y="460">autoconstrucción</text>`;
    } },
    { id: 'complicidades', kind: 'juego', w: 240, top: 430, label: 'Una cancha compartida', draw: () => {
      let s = rect(0, 494, 240, 66, { fill: '#c9733f', stroke: 'none', opacity: .85 });
      s += `<rect x="0" y="494" width="240" height="66" fill="url(#fence)" stroke="${INK}" stroke-width="1.3"/>`;
      s += line(12, G, 12, 456, { 'stroke-width': 2.4 }) + rect(4, 448, 22, 16, { fill: CREAM }) + line(228, G, 228, 456, { 'stroke-width': 2.4 }) + rect(214, 448, 22, 16, { fill: CREAM });
      [[46, '#9b3b2f'], [72, '#2d4a63'], [98, '#9b3b2f'], [136, '#2d4a63'], [164, '#e0b33c'], [190, '#9b3b2f'], [206, '#e0b33c']].forEach(([x, c], k) => { s += person(x, G - (k % 2) * 3, { c, hat: false, s: .8 }); });
      s += circ(118, 540, 4, { fill: '#e07b1f' });
      return s + `<g class="trail">${path('M46 536 C70 500 120 530 150 505 S200 540 190 520', { class: 'flow r' })}${path('M190 540 C150 520 100 545 80 510 S40 520 30 540', { class: 'flow' })}</g><text class="tag-hidden" x="120" y="486">complicidades</text>`;
    } },
    { id: 'buscar-las-cosquillas', kind: 'juego', w: 130, top: 290, label: 'El bajo de Carmen', draw: () => {
      let s = facade(0, 330, 130, 230, { fill: OCHRE, floors: 4, cols: 3, balcony: true, vsign: 'AGUAS' });
      s += rect(0, G, 130, 54, { fill: '#5a4636' }) + rect(0, G, 130, 54, { fill: 'url(#hatch)', stroke: 'none' }) + rect(14, 546, 40, 26, { fill: GLASS }) + line(34, 546, 34, 572, { stroke: CREAM });
      s += `<rect class="flood" x="1" y="575" width="128" height="38"/>`;
      s += path('M66 614 V690', { stroke: '#3b6f9c', 'stroke-width': 4 }) + person(96, G, { c: '#7d3c4a', skirt: true, hat: false });
      return s + `<text class="tag-hidden" x="65" y="540">alcantarilla que se desborda</text>`;
    } },
    { id: 'bajar', kind: 'link', href: '#subsuelo', w: 40, top: 480, label: 'Baja con Carmen a ver por qué se inunda su casa', draw: () => `
      <ellipse cx="20" cy="${G + 3}" rx="19" ry="5" fill="#4a4440" stroke="${INK}"/><g class="cartel"><rect x="-16" y="${G - 98}" width="92" height="42" rx="5" fill="#fffaf0" stroke="${BRICK}" stroke-width="2.5"/>${T.sub.cartel.map((t, i) => `<text x="30" y="${G - 81 + i * 16}" text-anchor="middle" fill="#2b2118" style="font:800 14px Overpass,Arial,sans-serif">${esc(t)}</text>`).join('')}</g>${path(`M20 ${G - 46} l0 30 m-8 -10 l8 10 l8 -10`, { stroke: BRICK, 'stroke-width': 3, class: 'arrow' })}` },
    { id: 'hacerse-cargo', kind: 'tema', w: 150, top: 470, label: 'Una cúpula autoconstruida', draw: () => {
      let s = path(`M5 ${G} A70 70 0 0 1 145 ${G}`, { fill: 'rgb(239 227 198 / .6)', 'stroke-width': 2.2 });
      for (let k = 1; k < 6; k++) { const a = Math.PI * k / 6; s += line(75 - 70 * Math.cos(a), G - 70 * Math.sin(a), 75, G, { 'stroke-width': .9 }); }
      s += path(`M5 ${G} L40 ${G - 60} L75 ${G - 70} L110 ${G - 60} L145 ${G}`, { 'stroke-width': .9 }) + path(`M22 ${G - 34} L75 ${G - 70} L128 ${G - 34}`, { 'stroke-width': .9 }) + path(`M10 ${G - 20} L40 ${G - 60} L58 ${G - 30} L92 ${G - 30} L110 ${G - 60} L140 ${G - 20}`, { 'stroke-width': .9 });
      return s + person(52, G, { c: '#2d4a63' }) + person(98, G, { c: '#9b3b2f', skirt: true, hat: false }) + `<text class="tag-hidden" x="75" y="${G - 82}">cuidado en común</text>`;
    } },
    { id: 'hacer-mapas', kind: 'juego', w: 60, top: 440, label: 'Un mapa en la calle', draw: () => {
      let s = rect(14, 470, 32, 90, { fill: '#2f4a3d' }) + path('M10 470 Q30 452 50 470 Z', { fill: '#2f4a3d' }) + circ(30, 452, 3, { fill: '#2f4a3d' });
      s += rect(17, 480, 26, 36, { fill: CREAM }) + path('M19 488 L28 494 L24 504 L38 510 M22 512 L32 498 L41 490', { 'stroke-width': .8, stroke: '#3b6f9c' });
      s += circ(26, 492, 2.2, { fill: BRICK, stroke: 'none' }) + circ(36, 508, 2.2, { fill: BRICK, stroke: 'none' }) + rect(17, 522, 26, 20, { fill: '#e8c46a' }) + `<text class="sx-sign xs dark" x="30" y="534">MAPA</text>`;
      return s + rect(10, 556, 40, 4, { fill: '#2f4a3d' });
    } },
    { id: 'controversias', kind: 'juego', w: 150, top: 380, label: 'Una mesa con un sensor', draw: () => {
      let s = `<ellipse cx="66" cy="530" rx="50" ry="8" fill="#8a5a3b" stroke="${INK}" stroke-width="1.3"/>` + line(36, 536, 36, G, { 'stroke-width': 2 }) + line(96, 536, 96, G, { 'stroke-width': 2 });
      s += rect(52, 516, 14, 10, { fill: '#fffaf0', 'stroke-width': .8 }) + rect(72, 518, 16, 9, { fill: '#fffaf0', 'stroke-width': .8 });
      s += person(10, G, { c: '#2d4a63' }) + person(120, G, { c: '#9b3b2f', skirt: true, hat: false }) + person(66, 520, { c: '#46525e', s: .7, hat: false });
      s += line(140, G, 140, 426, { stroke: '#2f3a33', 'stroke-width': 3.4 }) + path('M132 426 L148 426 L144 414 L136 414 Z', { fill: '#2f3a33' }) + rect(122, 430, 36, 24, { fill: BRICK }) + `<text class="sx-sign xs" x="140" y="446">NO2</text>`;
      s += `<g class="waves">${path('M160 404 a10 10 0 0 1 0 16', { stroke: BRICK })}${path('M166 398 a18 18 0 0 1 0 28', { stroke: BRICK })}</g>`;
      return s + `<text class="tag-hidden" x="96" y="404">sensor de contaminación</text>`;
    } },
    { id: 'echar-a-volar', kind: 'juego', w: 220, top: 300, label: 'El barrio como biblioteca', draw: () => {
      let s = path('M-8 386 L110 336 L228 386 Z', { fill: CREAM, 'stroke-width': 1.6 }) + path('M28 378 L110 346 L192 378 Z', { fill: 'url(#hatch)', stroke: 'none' }) + circ(110, 366, 9, { fill: '#e8c46a' });
      s += rect(-4, 386, 228, 16, { fill: CREAM }) + txt(110, 398, 'BIBLIOTECA PÚBLICA', { class: 'sx-sign sm dark' });
      s += rect(4, 402, 212, 140, { fill: '#e9ddc0' });
      [18, 58, 98, 138, 178].forEach(x => { s += rect(x, 406, 22, 132, { fill: '#f4ecd8' }) + rect(x + 14, 406, 8, 132, { fill: 'url(#hatch)', stroke: 'none' }) + rect(x - 3, 402, 28, 6, { fill: CREAM }) + rect(x - 3, 536, 28, 6, { fill: CREAM }); });
      s += rect(-4, 542, 228, 6, { fill: CREAM }) + rect(-10, 548, 240, 6, { fill: CREAM }) + rect(-16, 554, 252, 6, { fill: CREAM });
      s += person(60, G, { c: '#7d3c4a', skirt: true }) + person(150, G, { c: '#2d4a63', hat: false, s: .8 }) + rect(158, 520, 12, 9, { fill: '#f2b233', 'stroke-width': .8 });
      return s + `<text class="tag-hidden" x="110" y="320">el barrio como biblioteca</text>`;
    } }
  ];

  // Huellas: lo que cada juego sellado deja en la calle (solo en la portada)
  const HUELLA = {
    'sacar-a-la-luz': () => [[33, 348], [79, 348], [125, 402], [33, 454], [171, 454], [79, 500]].map(([x, y]) => rect(x - 13, y - 2, 22, 30, { fill: '#ffd95e' })).join('') + `<g class="h-glow">${circ(100, 420, 118, { fill: '#ffe9a0', stroke: 'none', opacity: .22 })}</g>`,
    hablar: () => path('M-30 470 Q18 430 66 470 M66 470 Q110 452 152 470', { 'stroke-width': 1 }) + [[-20, 463], [2, 453], [24, 450], [46, 457], [86, 463], [110, 460], [134, 463]].map(([x, y], k) => circ(x, y, 4.5, { fill: ['#f2b233', '#c73a27', '#4f9e6b', '#2f6fa6'][k % 4] })).join('') + `<g class="h-pop">${path('M-44 398 h52 v26 h-30 l-9 11 v-11 h-13 Z', { fill: '#fffaf0' })}${[-32, -18, -4].map(x => circ(x, 411, 3, { fill: INK, stroke: 'none' })).join('')}</g>`,
    complicidades: () => path('M12 452 Q120 486 228 452', { 'stroke-width': 1 }) + Array.from({ length: 11 }, (_, k) => { const x = 24 + k * 19, y = 452 + 17 * (1 - ((x - 120) / 108) ** 2); return path(`M${x - 7} ${y} h14 l-7 15 Z`, { fill: ['#c73a27', '#f2b233', '#2f6fa6', '#4f9e6b'][k % 4], 'stroke-width': .8 }); }).join(''),
    'buscar-las-cosquillas': () => [[14, 374], [62, 374], [100, 374], [30, 420], [88, 420], [14, 466], [70, 466], [108, 466]].map(([x, y], k) => rect(x, y, 13, 7, { fill: '#b4553f', 'stroke-width': .8 }) + [2, 6.5, 11].map((d, i) => circ(x + d, y - 3 - (i % 2) * 3, 3.4, { fill: ['#c73a27', '#f2b233', '#e58ab0'][(k + i) % 3], 'stroke-width': .6 })).join('')).join('') + `<g class="h-pop">${path('M66 582 l9 9 l17 -19', { stroke: '#8fe0a8', 'stroke-width': 5 })}</g>`,
    'hacer-mapas': () => [[-26, 500, '#c73a27'], [2, 418, '#f2b233'], [66, 446, '#2f6fa6'], [84, 510, '#4f9e6b']].map(([x, y, c]) => `<g class="h-pop">${path(`M${x} ${y + 22} C${x - 16} ${y + 2} ${x - 11} ${y - 13} ${x} ${y - 13} C${x + 11} ${y - 13} ${x + 16} ${y + 2} ${x} ${y + 22} Z`, { fill: c })}${circ(x, y - 1, 4, { fill: '#fffaf0', 'stroke-width': .8 })}</g>`).join(''),
    controversias: () => [[-14, 462, 38, '#f2b233'], [38, 436, 44, '#fffaf0'], [92, 466, 36, '#d6f0e3']].map(([x, y, w, c]) => `<g class="h-pop">${path(`M${x} ${y} h${w} v22 h${-w / 2} l-6 9 v-9 h${-w / 2 + 6} Z`, { fill: c })}${line(x + 7, y + 8, x + w - 7, y + 8)}${line(x + 7, y + 14, x + w - 14, y + 14)}</g>`).join(''),
    'echar-a-volar': () => [[30, 262, '#c73a27', '#f2b233'], [112, 214, '#2f6fa6', '#fffaf0'], [186, 268, '#4f9e6b', '#f2b233']].map(([x, y, a, b]) => `<g class="h-fly">${path(`M${x} ${y + 34} Q${x + 14} ${y + 60} ${x - 2} ${y + 80}`, { 'stroke-width': 1 })}${path(`M${x} ${y - 26} L${x + 19} ${y - 4} L${x} ${y + 34} L${x - 19} ${y - 4} Z`, { fill: a })}${path(`M${x} ${y - 26} L${x + 19} ${y - 4} L${x} ${y + 34} Z`, { fill: b })}</g>`).join('')
  };
  function sectionSvg(vivas = {}) {
    let out = '';
    const gap = (SX.W - EL.reduce((a, e) => a + e.w, 0)) / (EL.length + 1);
    let x = gap;
    EL.forEach(e => {
      e.x = Math.round(x);
      const attrs = e.kind === 'link' ? `data-href="${e.href}"` : `data-${e.kind}="${e.id}"`;
      out += `<g class="hs" id="hs-${e.id}" ${attrs} transform="translate(${e.x} 0)" tabindex="0" role="button" aria-label="${esc(e.label)}${vivas[e.id] ? ', ' + T.ciudad.jugado : ''}"><rect class="hit" x="-8" y="${e.top}" width="${e.w + 16}" height="${G - e.top + (e.id === 'buscar-las-cosquillas' ? 56 : 6)}"/>${e.draw()}${vivas[e.id] && HUELLA[e.id] ? `<g class="huella${vivas[e.id] === 2 ? ' nueva' : ''}">${HUELLA[e.id]()}</g>` : ''}</g>`;
      x += e.w + gap;
    });
    const ex = id => EL.find(e => e.id === id).x, cx = id => { const e = EL.find(q => q.id === id); return e.x + e.w / 2; };
    // Fondo: ciudad lejana en azul pálido, como la perspectiva del grabado
    let far = '';
    for (let k = 0, fx = 300; fx < SX.W; k++) { const w = 50 + (k * 37) % 60, h = 60 + (k * 53) % 110; far += `<rect x="${fx}" y="${G - h - 60}" width="${w}" height="${h + 60}" fill="#b9c7c4" stroke="#9aaaa8" stroke-width="1"/>`; for (let r = 0; r < h / 24; r++) far += `<line x1="${fx + 8}" y1="${G - h - 44 + r * 24}" x2="${fx + w - 8}" y2="${G - h - 44 + r * 24}" stroke="#a5b4b2" stroke-width="5" stroke-dasharray="6 7"/>`; if (k % 3 === 0) far += `<path d="M${fx + w / 2} ${G - h - 60} v-40" stroke="#9aaaa8" stroke-width="3"/>`; fx += w + 6; }
    // Postes de telégrafo y su maraña de cables
    const poles = [ex('sacar-a-la-luz') - 18, ex('jugar-con') - 10, ex('bajar') - 8, ex('controversias') + 170, ex('echar-a-volar') + 240].map((px, k) => [px, [140, 170, 150, 190, 160][k]]);
    let wires = '';
    for (let i = 0; i < poles.length - 1; i++) { const [x1, t1] = poles[i], [x2, t2] = poles[i + 1]; [0, 13, 26].forEach(d => [-18, -9, 0, 9, 18].forEach((o, k) => { const y1 = t1 + d + 2, y2 = t2 + d + 2; wires += `<path d="M${x1 + o} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + 26 + k * 3} ${x2 + o} ${y2}" class="wire"/>`; })); }
    wires += `<path d="M${poles[0][0]} ${poles[0][1] + 2} Q${poles[0][0] - 120} ${poles[0][1] + 70} ${ex('derecho') + 230} 240" class="wire"/>`;
    [['sacar-a-la-luz', 40], ['buscar-las-cosquillas', 60], ['echar-a-volar', 110]].forEach(([id, dx]) => { const bx = ex(id) + dx; const p = poles.reduce((a, b) => Math.abs(b[0] - bx) < Math.abs(a[0] - bx) ? b : a); wires += `<path d="M${p[0]} ${p[1] + 28} Q${(p[0] + bx) / 2} ${p[1] + 90} ${bx} ${id === 'echar-a-volar' ? 340 : 320}" class="wire"/>`; });
    const flags = flag(ex('sacar-a-la-luz') + 150, 316, 'RECLAMAR') + flag(ex('buscar-las-cosquillas') + 90, 316, 'DERECHOS', '#3d6b5a');
    // Subsuelo en sección: estratos, conducciones, alcantarilla de ladrillo, arroyo enterrado
    const sub = `
      <g class="hs" id="hs-que-es" data-tema="que-es" tabindex="0" role="button" aria-label="El subsuelo: qué es una infraestructura">
        <rect class="hit" x="0" y="${G + 16}" width="${SX.W}" height="${SX.H - G - 16}"/>
        ${[592, 598, 604].map((y, k) => `<line x1="0" y1="${y}" x2="${SX.W}" y2="${y}" class="${k === 1 ? 'cable r' : 'cable'}"/>`).join('')}
        <rect x="0" y="632" width="${SX.W}" height="16" fill="url(#pipeG)" stroke="${INK}" stroke-width="1.2"/>
        ${Array.from({ length: 24 }, (_, k) => `<rect x="${k * 82 + 30}" y="629" width="7" height="22" fill="#4f6f88" stroke="${INK}" stroke-width=".8"/>`).join('')}
        <path class="water-flow" d="M0 640 H${SX.W}"/>
        ${[ex('sacar-a-la-luz') + 100, ex('hablar') + 95, ex('buscar-las-cosquillas') + 100, ex('echar-a-volar') + 110].map(x => `<rect x="${x - 3}" y="${G + 14}" width="6" height="${632 - G - 14}" fill="url(#pipeG)" stroke="${INK}" stroke-width=".8"/>`).join('')}
        <rect x="0" y="682" width="${SX.W}" height="58" rx="29" fill="url(#brick)" stroke="${INK}" stroke-width="1.4"/>
        <rect x="0" y="690" width="${SX.W}" height="42" rx="21" fill="#2a211b"/>
        <rect x="0" y="716" width="${SX.W}" height="12" fill="#4b5d52"/>
        <path class="sewer-flow" d="M0 722 H${SX.W}"/>
        <path d="M0 818 C200 790 360 850 560 810 S900 780 1100 820 S1500 850 1920 802" fill="none" stroke="#6d5a46" stroke-width="22" stroke-linecap="round"/>
        <path class="river" d="M0 818 C200 790 360 850 560 810 S900 780 1100 820 S1500 850 1920 802"/>
        <text class="sub-t" x="24" y="586">A · Cables y fibra</text><text class="sub-t" x="24" y="626">B · Red de distribución de agua</text><text class="sub-t" x="24" y="676">C · Alcantarillado</text><text class="sub-t" x="24" y="862">D · Arroyo enterrado</text>
      </g>`;
    const ramp = EL.find(e => e.id === 'jugar-con'), hx = ramp.x + 66, hy = 488, KX = SX.W / 2;
    const bow = (x, y, c) => path(`M${x - 9} ${y - 5} L${x + 9} ${y + 5} L${x + 9} ${y - 5} L${x - 9} ${y + 5} Z`, { fill: c, 'stroke-width': .9 });
    const kite = `<g class="hs" id="hs-cometa" data-juego="echar-a-volar" tabindex="0" role="button" aria-label="Una cometa: infraestructuras que echan a volar">
        <rect class="hit" x="${KX - 62}" y="-190" width="124" height="290"/>
        ${path(`M${KX} -38 C${KX - 30} 120 ${hx + 40} 330 ${hx} ${hy}`, { 'stroke-width': .9, opacity: .8 })}
        <g class="kite-tail">${path(`M${KX} -38 q-16 20 0 40 q16 20 0 40 q-14 18 2 38`, { stroke: '#3b2a1e', 'stroke-width': 1.2 })}${bow(KX, 2, '#f2b233')}${bow(KX, 42, '#c73a27')}${bow(KX + 2, 80, '#2f6fa6')}</g>
        <g class="kite-body">
          ${path(`M${KX} -178 L${KX - 46} -122 L${KX} -122 Z`, { fill: '#c73a27', stroke: 'none' })}${path(`M${KX} -178 L${KX + 46} -122 L${KX} -122 Z`, { fill: '#f2b233', stroke: 'none' })}
          ${path(`M${KX - 46} -122 L${KX} -38 L${KX} -122 Z`, { fill: '#2f6fa6', stroke: 'none' })}${path(`M${KX + 46} -122 L${KX} -38 L${KX} -122 Z`, { fill: '#4f9e6b', stroke: 'none' })}
          ${path(`M${KX} -178 L${KX + 46} -122 L${KX} -38 L${KX - 46} -122 Z`, { 'stroke-width': 1.8 })}${line(KX, -178, KX, -38, { 'stroke-width': 1 })}${line(KX - 46, -122, KX + 46, -122, { 'stroke-width': 1 })}
        </g>
        <text class="tag-hidden" x="${KX + 120}" y="-112">echar a volar</text>
      </g>`;
    const walk = `<g class="walkers"><path class="walk" d="M0 ${G + 8} H${SX.W}"/><path class="walk b" d="M${SX.W} ${G + 12} H0"/></g>`;
    const pairs = [['echar-a-volar', 'complicidades'], ['echar-a-volar', 'hacerse-cargo'], ['controversias', 'buscar-las-cosquillas'], ['controversias', 'hacer-mapas'], ['sacar-a-la-luz', 'hablar'], ['hacerse-cargo', 'jugar-con'], ['derecho', 'buscar-las-cosquillas'], ['echar-a-volar', 'sacar-a-la-luz']];
    const links = `<g class="links">${pairs.map(([a, b]) => { const x1 = cx(a), x2 = cx(b), h = Math.min(300, 70 + Math.abs(x1 - x2) * .22), y = G + 14; return `<path class="link" d="M${x1} ${y} C${x1} ${y + h} ${x2} ${y + h} ${x2} ${y}"/>`; }).join('')}${pairs.flat().filter((v, i, a) => a.indexOf(v) === i).map(id => `<circle class="node" cx="${cx(id)}" cy="${G + 14}" r="7"/>`).join('')}</g>`;
    const fog = `<g class="fog">${[[60, 190, 110], [230, 140, 140], [400, 210, 90], [130, 262, 80], [520, 120, 120]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .3}"/>`).join('')}</g>`;
    const clouds = `<g class="clouds">${[[560, -140, 150], [1320, -70, 120], [1680, -150, 140], [700, 40, 90]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .28}"/><ellipse cx="${x + r * .4}" cy="${y - r * .12}" rx="${r * .6}" ry="${r * .25}"/>`).join('')}</g>`;
    return `<svg class="sx" viewBox="0 ${SX.T} ${SX.W} ${SX.H - SX.T}" role="img" aria-label="Grabado de una calle en sección: el cielo con los atrapanieblas y los cables, la calle con sus edificios y el subsuelo con sus conducciones. Cada elemento lleva a un capítulo o a un juego.">
      <style>.hit{fill:transparent}.dark,.tag-hidden,.links,.walkers,.trail,.flood,.water-flow,.sewer-flow{opacity:0}.sx-sign{font:400 11px "IM Fell English SC",Georgia,serif;fill:#f3e7c9;letter-spacing:.06em}.sx-sign.sm{font-size:10px}.sx-sign.xs{font-size:8.5px}.sx-sign.dark{fill:#2a1e16}.sx-flag{font:400 8.5px "IM Fell English SC",Georgia,serif;fill:#fff7e6}.wire{fill:none;stroke:#2f2620;stroke-width:.7;opacity:.75}.cable{stroke:#2a211b;stroke-width:1.6}.cable.r{stroke:#b4413a}.sub-t{fill:#f6ead0;font:italic 400 15px "IM Fell English SC",Georgia,serif;paint-order:stroke;stroke:#3b2a1e;stroke-width:3px}.grain{mix-blend-mode:multiply;opacity:.35}.clouds ellipse{fill:#fbf6ea;opacity:.8}.fog ellipse{fill:#fbf8f0;opacity:.8}.river{fill:none;stroke:#6aa3c9;stroke-width:8;stroke-dasharray:10 6}.flow,.walk,.link{fill:none}.node{fill:#b4241f}.dark{fill:#0b0b0b}</style>
      <defs>
        <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3e0e2"/><stop offset=".5" stop-color="#e2eedf"/><stop offset="1" stop-color="#f6efd9"/></linearGradient>
        <linearGradient id="grainF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".22" stop-color="#fff"/></linearGradient>
        <mask id="grainM"><rect x="0" y="${SX.T}" width="${SX.W}" height="${SX.H - SX.T}" fill="url(#grainF)"/></mask>
        <linearGradient id="soilG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5a3e"/><stop offset=".3" stop-color="#9a7653"/><stop offset=".7" stop-color="#8a6a4a"/><stop offset="1" stop-color="#5e4632"/></linearGradient>
        <linearGradient id="pipeG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f4a60"/><stop offset=".35" stop-color="#9bbbd0"/><stop offset="1" stop-color="#2a3f52"/></linearGradient>
        <pattern id="brick" width="14" height="8" patternUnits="userSpaceOnUse"><rect width="14" height="8" fill="none"/><path d="M0 0H14M0 4H14M0 8H14M4 0V4M11 4V8" stroke="#6e2c20" stroke-width=".7" opacity=".7"/></pattern>
        <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="${INK}" stroke-width="1" opacity=".45"/></pattern>
        <pattern id="stip" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".9" fill="#3b2a1e" opacity=".45"/><circle cx="7" cy="7" r=".7" fill="#3b2a1e" opacity=".35"/><circle cx="6" cy="1.5" r=".5" fill="#f1e3c0" opacity=".5"/></pattern>
        <pattern id="awn" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="5" height="10" fill="#b4413a"/><rect x="5" width="5" height="10" fill="#f1e6cf"/></pattern>
        <pattern id="fence" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 0L10 10M10 0L0 10" stroke="#3b2a1e" stroke-width=".6" opacity=".7"/></pattern>
        <pattern id="cobble" width="12" height="7" patternUnits="userSpaceOnUse"><rect width="12" height="7" fill="#8f8577"/><rect x="1" y="1" width="10" height="5" rx="2" fill="#a59a8a"/></pattern>
        <filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .36  0 0 0 0 .25  0 0 0 .55 0"/></filter>
        <radialGradient id="lampG"><stop offset="0" stop-color="#000"/><stop offset=".7" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
        <mask id="lamp"><rect x="0" y="${SX.T}" width="${SX.W}" height="${SX.H - SX.T}" fill="#fff"/><circle id="lampC" cx="-400" cy="-400" r="170" fill="url(#lampG)"/></mask>
      </defs>
      <rect class="sky-r" x="0" y="${SX.T}" width="${SX.W}" height="${G - SX.T}" fill="url(#skyG)"/>
      ${clouds}
      <g opacity=".45">${far}</g>
      ${fog}
      <rect x="0" y="${G + 14}" width="${SX.W}" height="${SX.H - G - 14}" fill="url(#soilG)"/>
      <rect x="0" y="${G + 14}" width="${SX.W}" height="${SX.H - G - 14}" fill="url(#stip)"/>
      ${[600, 760].map(y => `<path d="M0 ${y} Q480 ${y + 10} 960 ${y - 4} T1920 ${y + 6}" stroke="#4a3626" stroke-width="1" fill="none" opacity=".6"/>`).join('')}
      ${wires}
      ${poles.map(([px, t]) => pole(px, t)).join('')}
      ${flags}
      <rect x="0" y="${G}" width="${SX.W}" height="14" fill="url(#cobble)" stroke="${INK}" stroke-width="1.3"/>
      ${sub}${links}${out}${kite}${walk}
      <rect x="0" y="${SX.T}" width="${SX.W}" height="${SX.H - SX.T}" filter="url(#paper)" class="grain" mask="url(#grainM)"/>
      <rect class="dark" x="0" y="${SX.T}" width="${SX.W}" height="${SX.H - SX.T}" mask="url(#lamp)"/>
    </svg>`;
  }

  const lw = k => `<button type="button" class="lw" data-lens="${k}" aria-pressed="false" title="${esc(LENS[k].t)}: cambiar la mirada sobre la ciudad">${k}</button>`;
  const skyDeco = () => `<svg class="urbe-deco" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      ${[[150, 70, 90], [1260, 52, 110], [760, 360, 70], [1380, 330, 60]].map(([x, y, r]) => `<g class="cl"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .3}"/><ellipse cx="${x + r * .35}" cy="${y - r * .16}" rx="${r * .55}" ry="${r * .28}"/><ellipse cx="${x - r * .3}" cy="${y - r * .08}" rx="${r * .4}" ry="${r * .22}"/></g>`).join('')}
      <g class="birds">${[[600, 34, 1], [636, 52, .8], [668, 28, .7]].map(([x, y, k]) => `<path class="bird" d="M${x} ${y} q${7 * k} ${-8 * k} ${14 * k} 0 q${7 * k} ${-8 * k} ${14 * k} 0"/>`).join('')}</g>
    </svg>`;
  let nueva = null; // último juego sellado: su huella aparece al volver a la portada
  const vivas = () => { const p = played(), o = {}; Object.keys(p).forEach(k => { if (p[k]) o[k] = k === nueva ? 2 : 1; }); return o; };
  const huellas = () => { const n = Object.values(vivas()).length, c = T.ciudad; return `<p class="urbe-huella ui">${n === 0 ? c.cero : n === 7 ? c.todas : put(c.una, { n })} <a href="#jugar">${c.pasaporte}</a></p>`; };
  V.inicio = () => `
    <section class="urbe" data-lens="">
      <div class="urbe-head">
        ${skyDeco()}
        <div class="wrap">
          <h1>Nuestros derechos serán nuestras <span class="sq">infraestructuras</span></h1>
          <div class="urbe-intro">
            <p>Esta web es la edición interactiva digital del libro <em>Reclamar las infraestructuras</em>. Desde aquí queremos invitarte a pensar y soñar otras infraestructuras para tus derechos y aspiraciones.</p>
            <p>Pulsa y juega con el cielo, la calle o el subsuelo de la ciudad para pensar ${lw('con')} las infraestructuras, para pensar ${lw('desde')} las infraestructuras o para pensar ${lw('como')} una infraestructura.</p>
            <p>Además, puedes leer aquí mismo <a class="il il-libro" href="#visor-1">el libro en su edición original</a>, navegar e interactuar con <a class="il il-jugar" href="#jugar">los juegos que propone el libro</a> o consultar <a class="il il-aprender" href="#aprender">los recursos bibliográficos y digitales</a> que se citan en el texto (¡además de enlazar a muchos otros nuevos!).</p>
            <p class="urbe-hand"><svg viewBox="0 0 46 30" aria-hidden="true"><path d="M4 4 C14 2 26 6 30 14 S32 24 40 26 M33 20 L40 26 L32 28" fill="none" stroke="#1f4f66" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>La cometa, el tendedero, la alcantarilla… ¡todo se puede pulsar!</p>
          </div>
        </div>
      </div>
      <div class="sx-zone">
        <div class="lens-note" id="lensNote" aria-live="polite" hidden></div>
        <div class="sx-wrap" id="sxWrap">${sectionSvg(vivas())}<div class="sx-tip" id="sxTip" hidden></div></div>
      </div>
      <p class="urbe-hint">La casa de Carmen se inunda cada vez que llueve fuerte. Sigue la flecha roja junto a la alcantarilla y <a href="#subsuelo">baja con ella a averiguar por qué</a>. <span class="only-touch">Desliza para recorrer la calle.</span></p>
      ${huellas()}
      <aside class="drawer" id="drawer" hidden aria-live="polite"></aside>
    </section>`;

  function mountInicio() {
    const svg = $('.sx'), tip = $('#sxTip'), wrap = $('#sxWrap'), city = $('.urbe'), drawer = $('#drawer');
    const pt = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
    const lampC = $('#lampC');
    svg.addEventListener('pointermove', e => {
      const p = pt(e); lampC.setAttribute('cx', p.x); lampC.setAttribute('cy', p.y);
      const g = e.target.closest('.hs');
      if (g) {
        const r = wrap.getBoundingClientRect();
        tip.hidden = false; tip.textContent = g.getAttribute('aria-label');
        tip.style.left = (e.clientX - r.left + wrap.scrollLeft) + 'px'; tip.style.top = (e.clientY - r.top) + 'px';
      } else tip.hidden = true;
    });
    svg.addEventListener('pointerleave', () => { tip.hidden = true; });
    const open = g => {
      if (g.dataset.href) { location.hash = g.dataset.href; return; }
      $$('.hs.on', svg).forEach(x => x.classList.remove('on')); g.classList.add('on');
      const isT = !!g.dataset.tema, id = g.dataset.tema || g.dataset.juego;
      const o = isT ? BY.tema[id] : BY.juego[id], img = BY.img[isT ? o.hero : o.img];
      const kick = isT ? `Capítulo ${o.num}` : `Juego ${o.num} · ${PARTS[o.part].t}`;
      drawer.style.setProperty('--dc', isT ? 'var(--c-pensar)' : `var(--c-${o.part})`); drawer.style.setProperty('--dco', !isT && o.part === 'con' ? '#2b2118' : '#fff');
      drawer.innerHTML = `
        <button class="drawer-x" type="button" aria-label="Cerrar">×</button>
        <p class="kicker">${kick}</p>
        <h2>${esc(o.title)}</h2>
        <img src="${img.img}" alt="${esc(img.alt)}" data-zoom="${img.id}">
        <p class="frag">${esc(FRAG[id] || o.lead || o.goal)}</p>
        <div class="drawer-go">${isT
          ? `<a class="btn" href="#capitulo-${o.id}">Leer el capítulo</a>${o.juegos[0] ? `<a class="btn ghost" href="#juego-${o.juegos[0]}">Jugar</a>` : ''}`
          : `<a class="btn" href="#juego-${o.id}/actividad">Jugar aquí</a><a class="btn ghost" href="#juego-${o.id}">Ficha</a><a class="btn ghost" href="#juego-${o.id}/texto">Leer</a>`}</div>${lazo(isT ? 'tema' : 'juego', id, true)}`;
      drawer.hidden = false; requestAnimationFrame(() => drawer.classList.add('show'));
      $('.drawer-x', drawer).addEventListener('click', close);
    };
    const close = () => { drawer.classList.remove('show'); $$('.hs.on', svg).forEach(x => x.classList.remove('on')); setTimeout(() => { drawer.hidden = true; }, 250); };
    svg.addEventListener('click', e => { const g = e.target.closest('.hs'); if (g) open(g); else close(); });
    svg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.hs')) { e.preventDefault(); open(e.target.closest('.hs')); } });
    document.addEventListener('keydown', function esc_(e) { if (e.key === 'Escape') close(); if (!document.body.contains(drawer)) document.removeEventListener('keydown', esc_); });
    const note = $('#lensNote');
    const setLens = (k, go) => {
      city.dataset.lens = k || '';
      $$('.lw').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lens === k)));
      $$('.hs', svg).forEach(g => g.classList.toggle('lit', !!k && LENS[k].ids.includes(g.dataset.juego)));
      if (!k) { note.hidden = true; note.innerHTML = ''; return; }
      const l = LENS[k], t = BY.tema[l.tema];
      note.innerHTML = `<div class="ln-card" data-l="${k}"><div class="ln-tabs" role="group" aria-label="${T.ciudad.miradas}">${Object.keys(LENS).map(q => `<button type="button" data-q="${q}" aria-pressed="${q === k}">${esc($(`.lw[data-lens="${q}"]`).textContent)}</button>`).join('')}</div><button type="button" class="ln-x" aria-label="Quitar esta mirada">×</button><b>${esc(t.title)}</b><p>${esc(l.p)}</p><p class="ln-go"><a href="#capitulo-${t.id}">Leer el capítulo</a>${l.ids.map(id => `<a href="#juego-${id}">${esc(BY.juego[id].title)}</a>`).join('')}</p></div>`;
      note.hidden = false;
      $('.ln-x', note).addEventListener('click', () => { setLens(''); const b = $(`.lw[data-lens="${k}"]`); window.scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' }); b.focus({ preventScroll: true }); });
      $$('.ln-tabs button', note).forEach(b => b.addEventListener('click', () => setLens(b.dataset.q)));
      const act = $(`.ln-tabs [data-q="${k}"]`, note); requestAnimationFrame(() => act.focus({ preventScroll: true }));
      if (k === 'con' && !matchMedia('(hover: hover)').matches) { lampC.setAttribute('cx', 960); lampC.setAttribute('cy', 380); }
      if (go) { // llevar la ciudad a la vista para que se vea el cambio
        const top = $('.sx-zone').getBoundingClientRect().top, hh = $('.top').offsetHeight;
        if (top > hh + 12 || top < hh - 12) window.scrollTo({ top: scrollY + top - hh - 6, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
    };
    $$('.lw').forEach(b => b.addEventListener('click', () => setLens(city.dataset.lens === b.dataset.lens ? '' : b.dataset.lens, true)));
    // En pantallas estrechas la calle se desliza: empezar centrados en la cometa
    requestAnimationFrame(() => {
      const hn = $('.huella.nueva', svg), r = hn && hn.getBoundingClientRect(), w = wrap.getBoundingClientRect();
      wrap.scrollLeft = r ? wrap.scrollLeft + r.left - w.left - w.width / 2 + r.width / 2 : Math.max(0, (wrap.scrollWidth - wrap.clientWidth) / 2);
      if (hn) $('.sx-zone').scrollIntoView({ block: 'end' });
      nueva = null;
    });
  }

  // ---------------------------------------------------------------- bajar al subsuelo: el Canal de Isabel II
  // La historia de Carmen (juego 4), contada con dos dibujos: la calle en corte y el barrio visto desde arriba.
  // Cada paso enciende unas clases en la figura; los textos están en interfaz.json (sub).
  const SUB = ['corte tapa', 'corte tapa lluvia inunda', 'corte tapa lluvia inunda veces', 'corte dist', 'corte dist san lluvia inunda', 'corte dist san sens', 'plano l1', 'plano l1 l2', 'plano l1 l2 l3', 'corte dist san sens cerrado'];
  function canalSvg() {
    const l = T.sub.l, INK2 = '#2b2118';
    const casa = (x, w, y, c) => `<rect x="${x}" y="${y}" width="${w}" height="${250 - y}" fill="${c}" stroke="${INK2}" stroke-width="2"/>${Array.from({ length: Math.floor((250 - y) / 58) }, (_, j) => Array.from({ length: Math.floor(w / 46) }, (_, i) => `<rect x="${x + 14 + i * 44}" y="${y + 16 + j * 56}" width="22" height="32" fill="#f6ead0" stroke="${INK2}" stroke-width="1.5"/>`).join('')).join('')}`;
    const gota = (x, y, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 -22C10 -6 16 2 16 10A16 16 0 0 1 -16 10C-16 2 -10 -6 0 -22Z" fill="#2f6fa6" stroke="#fffaf0" stroke-width="2.5"/>`;
    const sens = [[90, 340], [250, 340], [430, 340], [700, 340], [60, 446], [300, 446], [560, 446], [740, 446]];
    const nube = (x, k) => `<g transform="translate(${x} 58) scale(1.3)"><path d="M-40 14a17 17 0 0 1 6 -33a25 25 0 0 1 45 -5a20 20 0 0 1 24 38z" fill="#3f4c58" stroke="${INK2}" stroke-width="2"/><text y="5" fill="#fff">${esc(l.vez[k])}</text></g>`;
    // barrio de 6 × 4: se inundan las manzanas donde coinciden tubería vieja y arroyo
    const VIEJA = [1, 2, 6, 7, 8, 12, 13, 14, 15, 19], FL = { 7: 3, 8: 5, 14: 6, 15: 4 }, cx = k => 94 + (k % 6) * 122, cy = k => 92 + Math.floor(k / 6) * 116;
    return `<svg class="canal" viewBox="0 0 800 600" role="img" aria-label="${esc(T.sub.area)}">
      <g class="c-corte">
        <rect width="800" height="250" fill="#b7dbe4"/><rect class="c-gris" width="800" height="250" fill="#62788a"/>
        <g class="c-sol"><circle cx="218" cy="62" r="30" fill="#f2b233" stroke="${INK2}" stroke-width="2"/></g>
        ${casa(20, 150, 90, '#d9b273')}${casa(600, 180, 60, '#cfd9c0')}${casa(270, 280, 20, '#b4553f')}
        <rect x="270" y="140" width="280" height="110" fill="#fbeecb" stroke="${INK2}" stroke-width="3"/>
        <g stroke="${INK2}" stroke-width="2"><rect x="290" y="158" width="44" height="42" fill="#cfe6e6"/><path d="M312 158V200M290 179H334" /><path d="M470 140v14m-14 14l6 -14h16l6 14z" fill="#f2b233"/><path d="M356 214h74v28h-74zM350 206h10v38h-10zM426 206h10v38h-10z" fill="#2f6fa6"/><path d="M512 208h28v42h-28z" fill="#fffaf0"/><path d="M526 208v-10h-12" fill="none" stroke-width="4"/></g>
        <g class="c-carmen"><path d="M463 250v-34q0 -12 14 -12t14 12v34z" fill="#c73a27" stroke="${INK2}" stroke-width="2"/><circle cx="477" cy="191" r="11" fill="#e8b48c" stroke="${INK2}" stroke-width="2"/><path d="M465 191q0 -15 12 -15t12 15q-4 -8 -12 -8t-12 8z" fill="${INK2}"/></g>
        <g class="c-agua-casa"><rect x="272" y="212" width="276" height="37" fill="#3f86b8" opacity=".82"/><path d="M272 212q12 -7 23 0t23 0t23 0t23 0t23 0t23 0t23 0t23 0t23 0t23 0t23 0t23 0" fill="none" stroke="#e6f3f8" stroke-width="3"/></g>
        <g class="c-eti"><rect x="345" y="92" width="150" height="42" rx="13" fill="#fffaf0" stroke="${INK2}" stroke-width="2"/><text x="420" y="122">${esc(l.carmen)}</text></g>
        <g class="c-rain">${Array.from({ length: 60 }, (_, k) => { const x = (k * 137) % 800, y = (k * 71) % 235; return `<line x1="${x}" y1="${y}" x2="${x - 7}" y2="${y + 20}" style="--d:${(k % 9) * .1}s"/>`; }).join('')}</g>
        <g class="c-veces">${[66, 192, 720].map(nube).join('')}<g><path d="M512 104h272a12 12 0 0 1 12 12v34a12 12 0 0 1 -12 12h-190l-24 22l4 -22h-62a12 12 0 0 1 -12 -12v-34a12 12 0 0 1 12 -12z" fill="#fffaf0" stroke="${INK2}" stroke-width="2"/><text x="648" y="141">${esc(l.tecnico)}</text></g></g>
        <rect y="250" width="800" height="350" fill="#7a5238"/><rect y="250" width="800" height="16" fill="#8f8577" stroke="${INK2}" stroke-width="2"/>
        <g fill="#5e3d29">${Array.from({ length: 46 }, (_, k) => `<ellipse cx="${(k * 173) % 790 + 5}" cy="${285 + (k * 97) % 305}" rx="${3 + k % 4}" ry="${2 + k % 3}"/>`).join('')}</g>
        <g class="c-dist"><path class="t" d="M0 340H800M526 340V244"/><path class="a" d="M0 340H800M526 340V244"/><g class="c-eti"><rect x="556" y="277" width="226" height="44" rx="14" fill="#fffaf0" stroke="#2f6fa6" stroke-width="3"/><text x="669" y="308">${esc(l.limpia)}</text></g></g>
        <g class="c-san"><path d="M0 430H800V510H0Z" fill="#4a3a30" stroke="#a59a8a" stroke-width="9"/><path d="M320 250V432M140 266V432" stroke="#a59a8a" stroke-width="30"/><path d="M320 250V438M140 266V438" stroke="#4a3a30" stroke-width="18"/><rect class="c-sucia" y="446" width="800" height="60" fill="#6f8f5c"/><path class="b" d="M0 476H800"/><path class="sube" d="M320 480V262"/><g class="c-eti"><rect x="556" y="532" width="226" height="44" rx="14" fill="#fffaf0" stroke="#6f8f5c" stroke-width="3"/><text x="669" y="563">${esc(l.sucia)}</text></g></g>
        <g class="c-sens">${sens.map(([x, y], k) => `<g transform="translate(${x} ${y})" style="--d:${k * .17}s"><circle class="o" r="12"/><circle class="p" r="9"/></g>`).join('')}</g>
        <g class="c-tapa"><rect y="267" width="800" height="333" fill="#3d291d"/><text x="400" y="440">${esc(l.que)}</text></g>
        <g class="c-lock"><rect x="230" y="345" width="340" height="150" rx="14" fill="#2b2118" stroke="#c73a27" stroke-width="5"/><path d="M382 400v-14a18 18 0 0 1 36 0v14" fill="none" stroke="#f2b233" stroke-width="7"/><rect x="373" y="400" width="54" height="40" rx="6" fill="#f2b233"/><text x="400" y="475">${esc(l.cerrado)}</text></g>
      </g>
      <g class="c-plano">
        <rect width="800" height="600" fill="#a59a8a"/>
        ${Array.from({ length: 24 }, (_, k) => `<g transform="translate(${cx(k)} ${cy(k)})"><rect x="-52" y="-49" width="104" height="98" rx="7" fill="#efe3c6" stroke="${INK2}" stroke-width="2"/>${VIEJA.includes(k) ? '<rect class="v" x="-51" y="-48" width="102" height="96" rx="6" fill="#c4563f"/>' : ''}<g class="tejado" fill="none" stroke="${INK2}" stroke-width="1.5" opacity=".4"><path d="M-38 -34h30v26h-30zM8 -34h30v26h-30zM-38 10h30v26h-30zM8 10h30v26h-30z"/></g></g>`).join('')}
        <path class="rio" d="M-10 60C120 70 130 210 220 208S330 230 336 320S440 330 466 330S480 420 580 448S700 470 810 440"/>
        ${Object.entries(FL).map(([k, n]) => `<rect class="cruce" x="${cx(k) - 56}" y="${cy(k) - 53}" width="112" height="106" rx="9"/>`).join('')}
        <g class="gotas">${Object.entries(FL).map(([k, n]) => `${gota(cx(k), cy(k) + 2, 1.25)}<text x="${cx(k)}" y="${cy(k) + 21}" fill="#fff">${n}</text>`).join('')}
          <g class="c-eti"><rect x="${cx(14) - 58}" y="${cy(14) + 32}" width="116" height="36" rx="18" fill="#fffaf0" stroke="${INK2}" stroke-width="2"/><text x="${cx(14)}" y="${cy(14) + 58}">${esc(l.carmen)}</text></g></g>
        <g class="ley"><rect y="514" width="800" height="86" fill="#fffaf0"/><path d="M0 514H800" stroke="${INK2}" stroke-width="3"/>
          <g class="g1">${gota(32, 560, .9)}<text x="56" y="566">${esc(l.casas)}</text></g><g class="g2"><rect x="266" y="542" width="34" height="32" rx="5" fill="#c4563f" stroke="${INK2}" stroke-width="2"/><text x="308" y="566">${esc(l.viejas)}</text></g><g class="g3"><path d="M512 558q10 -14 20 0t20 0" fill="none" stroke="#3b8ed0" stroke-width="10" stroke-linecap="round"/><text x="564" y="566">${esc(l.arroyo)}</text></g></g>
      </g>
    </svg>`;
  }
  V.subsuelo = () => { const t = T.sub, last = t.pasos.length - 1; return `
    <section class="canal-page">
      <div class="canal-stage"><div class="canal-fig ${SUB[0]}"><p class="canal-cap ui" id="canalCap">${t.corte}</p>${canalSvg()}</div></div>
      <div class="canal-steps">
        ${t.pasos.map((s, i) => `<div class="cstep" data-i="${i}"><div class="cstep-in">
          <p class="kicker">${esc(s.k)}</p><h${i ? 2 : 1}>${esc(s.h)}</h${i ? 2 : 1}>
          <p>${esc(s.t)}</p>
          ${s.n ? `<p class="big-n">${s.n.toLocaleString(t.loc)} <small>${esc(s.u)}</small></p><p class="big-c hand">${esc(s.c)}</p>` : ''}
          ${i ? '' : `<p class="canal-ve hand">${t.seguir} <span aria-hidden="true">↓</span></p>`}
          ${i === last ? `<div class="row" style="margin-top:1rem"><a class="btn" href="#juego-buscar-las-cosquillas/actividad">${t.jugar}</a><a class="btn ghost" href="#juego-buscar-las-cosquillas/texto">${t.leer}</a></div><p class="ui muted" style="font-size:.9rem;margin-top:1rem">${t.abiertos} <a href="#aprender/dato">${t.abiertosA}</a></p>` : ''}
        </div></div>`).join('')}
      </div>
      <a class="back-city ui" href="#inicio">↑ ${t.volver}</a>
    </section>`; };
  function mountSubsuelo() {
    const fig = $('.canal-fig');
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      const i = +e.target.dataset.i; fig.className = `canal-fig ${SUB[i]}`; $('#canalCap').textContent = SUB[i].startsWith('plano') ? T.sub.plano : T.sub.corte;
      $$('.cstep').forEach(s => s.classList.toggle('on', s === e.target));
    }), { rootMargin: matchMedia('(max-width: 820px)').matches ? '-72% 0px -22% 0px' : '-45% 0px -45% 0px' });
    $$('.cstep').forEach(s => io.observe(s));
  }

  // ---------------------------------------------------------------- láminas: recortes de la ciudad
  // La misma ilustración de la portada sirve de cabecera a cada capítulo y juego: cada página es un detalle de la calle.
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const PLATE_OF = { 'pensar-con': ['sacar-a-la-luz', 'hablar'], 'pensar-desde': ['complicidades', 'buscar-las-cosquillas', 'bajar', 'hacerse-cargo', 'hacer-mapas'], 'pensar-como': ['controversias', 'echar-a-volar'] };
  let sxReady = false;
  function ensureSx() {
    if (sxReady) return;
    const svg = sectionSvg().replace('<svg class="sx"', '<svg xmlns="http://www.w3.org/2000/svg" class="sx"');
    document.documentElement.style.setProperty('--sx', `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`);
    sxReady = true;
  }
  function plateBox(id) {
    if (id === 'que-es') return [240, 548, 980, 352];
    if (id === 'echar-a-volar') return [640, -200, 640, 760];
    const ids = PLATE_OF[id] || [id], els = ids.map(i => EL.find(e => e.id === i)).filter(Boolean);
    if (!els.length) return [0, SX.T, SX.W, SX.H - SX.T];
    let x0 = Math.min(...els.map(e => e.x)) - 50, x1 = Math.max(...els.map(e => e.x + e.w)) + 50;
    const top = Math.min(...els.map(e => e.top)) - 30;
    let y = Math.max(SX.T, top), h = G + 80 - y, w = Math.max(x1 - x0, h * 1.5);
    x0 = Math.max(0, Math.min(SX.W - w, (x0 + x1) / 2 - w / 2));
    return [x0, y, Math.min(w, SX.W), h];
  }
  function plate(id, cls = '', ratio = 0) {
    ensureSx();
    let [x, y, w, h] = plateBox(id); const H = SX.H - SX.T;
    if (ratio) { // forzar proporción manteniendo el centro del detalle
      const cx = x + w / 2, cy = y + h / 2;
      if (w / h < ratio) { w = Math.min(SX.W, h * ratio); } else { h = Math.min(H, w / ratio); }
      if (w / h > ratio + .01) h = w / ratio;
      x = Math.max(0, Math.min(SX.W - w, cx - w / 2)); y = Math.max(SX.T, Math.min(SX.H - h, cy - h / 2));
    }
    const px = w >= SX.W ? 0 : x / (SX.W - w) * 100, py = h >= H ? 0 : (y - SX.T) / (H - h) * 100;
    return `<div class="plate ${cls}" role="img" aria-label="Detalle de la ilustración de la ciudad" style="aspect-ratio:${w.toFixed(0)}/${h.toFixed(0)};background-size:${(SX.W / w * 100).toFixed(2)}% auto;background-position:${px.toFixed(2)}% ${py.toFixed(2)}%"></div>`;
  }
  const plateCap = (n, t) => `<p class="plate-cap"><span>Lám. ${ROMAN[n] || n}</span> ${t}</p>`;
  const elOf = id => { const e = EL.find(q => q.id === id); return e ? e.label : id === 'que-es' ? 'El subsuelo de la ciudad' : ''; };

  // ---------------------------------------------------------------- notas al margen: abrir el texto a otros textos
  const NOTAS = {
    derecho: { 2: { h: 'Los cazadores de nubes, hoy', t: 'Chakad Ojani ha estudiado durante años los atrapanieblas de Lima: cómo atrapar la niebla crea nuevas relaciones sociales y ecológicas.', r: ['ojani-2027', 'ng-atrapanieblas'] }, 5: { h: 'El derecho al agua', t: 'La Asamblea General de la ONU actualizó en 2023 la resolución de 2010.', r: ['res-64-292', 'onu-agua-2023'] } },
    'que-es': { 1: { h: 'Visibles cuando fallan', t: 'Susan Leigh Star propuso estudiar las infraestructuras justo por eso: porque solo las vemos cuando se rompen.', r: ['star-1999', 'larkin-2013'] }, 3: { h: 'Bajo nuestros pies', r: ['chachra-2023'], href: '#subsuelo', hl: 'Bajar al subsuelo de la ciudad' } },
    'hacerse-cargo': { 1: { h: 'Personas como infraestructura', t: 'En Johannesburgo, AbdouMaliq Simone vio cómo las propias redes de personas sostienen la ciudad.', r: ['simone-2004'] }, 2: { h: 'Infraestructuras de lo común', r: ['berlant-2016', 'free-culture'] } },
    'jugar-con': { 1: { h: 'Hecho por el barrio', r: ['autobarrios', 'open-source-pedagogy'] } },
    'pensar-con': { 0: { h: 'Un catálogo de apaños', t: 'Cacharreos y tecnologías mundanas de medio mundo, documentados en detalle.', r: ['inteligencias-colectivas'] } },
    'pensar-desde': { 0: { h: 'Herramientas para habitar', r: ['caja-herramientas', 'mapeo-colectivo'] } },
    'pensar-como': { 2: { h: 'La red del Canal', t: 'Este ejemplo, convertido en un recorrido.', href: '#subsuelo', hl: 'Bajar al subsuelo con Carmen' }, 4: { h: 'Otras inteligencias urbanas', r: ['mapping-controversies', 'mattern-city'] } },
    'sacar-a-la-luz': { 4: { h: 'Infraestructuras humildes', r: ['inteligencias-colectivas', 'star-1999'] } },
    hablar: { 3: { h: 'Licencias libres', r: ['creative-commons'], href: '#juego-hablar/actividad', hl: 'Elegir una licencia aquí' }, 4: { h: 'Dónde publicar', t: 'Documentación abierta y repositorios para que otras personas trabajen a partir de vuestro diseño.', r: ['github', 'oshwa'] }, 5: { h: 'Datos abiertos', href: '#aprender/dato', hl: 'Fuentes de datos abiertos' } },
    complicidades: { 2: { h: 'Para investigar en grupo', r: ['caja-herramientas'] } },
    'buscar-las-cosquillas': { 3: { h: 'Bajar al subsuelo', t: 'Este pasaje, convertido en un recorrido por la red.', href: '#subsuelo', hl: 'Bajar con Carmen' }, 5: { h: 'Datos de lluvia', r: ['aemet-opendata'] }, 7: { h: 'Mapas que hablan', r: ['petabencana', 'datos-madrid'] } },
    'hacer-mapas': { 3: { h: 'Mapear en colectivo', r: ['mapeo-colectivo', 'manual-iconoclasistas', 'umap'] }, 4: { h: 'Calles tranquilas', r: ['en-bici'] }, 5: { h: 'El inventario', r: ['cadaveres'] } },
    controversias: { 2: { h: 'Cartografiar controversias', r: ['mapping-controversies'] }, 5: { h: 'Los datos del aire', r: ['protocolo-no2', 'datos-madrid'] }, 7: { h: 'Sensores ciudadanos', r: ['sensor-community', 'smart-citizen'] } },
    'echar-a-volar': { 0: { h: 'La biblioteca como infraestructura', r: ['mattern-library', 'klinenberg-2018'] } }
  };
  function nota(n) {
    const rs = (n.r || []).map(id => BY.rec[id]).filter(Boolean);
    return `<aside class="nota"><p class="nota-h">${esc(n.h)}</p>${n.t ? `<p>${esc(n.t)}</p>` : ''}<ul>${rs.map(r => `<li>${ext(r.url, esc(r.title))}${r.by ? `<span>${esc(r.by)}${r.year ? ', ' + r.year : ''}</span>` : ''}</li>`).join('')}${n.href ? `<li class="int"><a href="${n.href}">${esc(n.hl)}</a></li>` : ''}</ul></aside>`;
  }
  // párrafos con sus notas intercaladas (el índice cuenta los párrafos de toda la página)
  function parasN(list, id, start) {
    const ns = NOTAS[id] || {};
    return (list || []).map((p, k) => `${ns[start + k] ? nota(ns[start + k]) : ''}<p>${md(p.t || p)}</p>`).join('');
  }

  // ---------------------------------------------------------------- pensar: una modesta aventura en tres recorridos
  const RECO = [
    { n: 1, c: 'r1', t: 'Entender qué es una infraestructura', p: 'Primero, entender qué es una infraestructura,', temas: ['derecho', 'que-es'] },
    { n: 2, c: 'r2', t: 'Aprender a hacernos cargo de su poder de transformación social', p: 'Después, aprender a hacernos cargo de su poder de transformación social,', temas: ['hacerse-cargo'] },
    { n: 3, c: 'r3', t: 'Atrevernos a jugar con ellas', p: 'Y por último, atrevernos a jugar con ellas.', temas: ['jugar-con', 'pensar-con', 'pensar-desde', 'pensar-como'] }
  ];
  const recoOf = id => RECO.find(r => r.temas.includes(id));
  const partOf = id => Object.keys(PARTS).find(k => PARTS[k].tema === id);
  const TILT = [-2.2, 1.6, -1.2, 2.4, -1.8, 1.1, -2.6, 1.9];
  const CAP_OF = { 'que-es': 'El subsuelo de la ciudad', 'pensar-con': 'La calle, pensada con sus infraestructuras', 'pensar-desde': 'La calle, pensada desde sus infraestructuras', 'pensar-como': 'La calle, pensada como una infraestructura' };
  const capOf = id => CAP_OF[id] || elOf(id);
  const gchip = j => `<a href="#juego-${j.id}" class="gchip ${j.part}"><span>${j.num}</span>${esc(j.title)}</a>`;

  function chapterCard(t, k, wide) {
    const pk = partOf(t.id);
    const games = t.id !== 'jugar-con' && t.juegos.length ? `<span class="cc-games">${t.juegos.map(id => gchip(BY.juego[id])).join('')}</span>` : '';
    return `<li class="cc${pk ? ' ' + pk : ''}${wide ? ' wide' : ''}" style="--r:${TILT[(t.num + k) % TILT.length]}deg">
      <a href="#capitulo-${t.id}" class="cc-link"><span class="pc">${plate(t.id, '', 1.5)}</span>
      <span class="cc-body"><span class="cc-k">Capítulo ${t.num}</span><b>${esc(t.title)}</b><small>${esc(t.lead)}</small></span></a>${games}</li>`;
  }
  function recoBlock(r) {
    const ts = r.temas.map(id => BY.tema[id]);
    const first = r.n === 3 ? ts.slice(0, 1) : ts, ways = r.n === 3 ? ts.slice(1) : [];
    return `
      <section class="reco ${r.c}" id="reco-${r.n}">
        <header class="reco-h"><span class="reco-n" aria-hidden="true">${r.n}</span><div><p class="reco-k">Recorrido ${r.n}</p><h2>${esc(r.t)}</h2></div></header>
        <ol class="reco-cards${first.length === 1 ? ' solo' : ''}">${first.map((t, k) => chapterCard(t, k, first.length === 1)).join('')}</ol>
        ${ways.length ? `<p class="reco-sub hand">…y tres maneras de pensarlas jugando:</p><ol class="reco-cards ways">${ways.map((t, k) => chapterCard(t, k + 1)).join('')}</ol>` : ''}
      </section>`;
  }
  const rutaMap = () => {
    const stops = [[150, 282, 'r1'], [292, 226, 'r2'], [362, 118, 'r3']];
    return `<svg class="ruta-map" viewBox="0 0 440 400" aria-hidden="true">
      <path d="M34 372 C110 372 92 292 150 282 S262 300 292 226 S262 146 362 118" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 15" opacity=".9"/>
      <circle cx="34" cy="372" r="9" fill="#fff"/><text x="52" y="396" class="rm-t">salida</text>
      ${stops.map(([x, y, c], k) => `<g class="rm-stop ${c}"><circle cx="${x}" cy="${y}" r="27" fill="var(--k)" stroke="#fff" stroke-width="5"/><text x="${x}" y="${y + 10}" class="rm-n">${k + 1}</text></g>`).join('')}
      <g class="rm-kite"><path d="M362 118 C380 90 368 60 392 30" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M392 2 L410 24 L392 52 L374 24 Z" fill="#f2b233" stroke="#fff" stroke-width="2"/><path d="M374 24 L410 24 M392 2 L392 52" stroke="#fff" stroke-width="1"/></g>
    </svg>`;
  };
  // Qué es el panel «Conexiones», explicado en la portada de Pensar
  const cxExplica = () => `<aside class="cx-ex"><h2>${ICO} ${T.cx.tab}</h2><p>${T.cx.ex}</p>
      <button type="button" class="ui" ${nudo('tema', 'derecho')}>${T.cx.exB}</button></aside>`;
  V.pensar = () => `
    <section class="band pensar"><div class="wrap band-grid deco">
      <div>
        <h1>Pensar las infraestructuras</h1>
        <p class="lead">Las infraestructuras son derechos, no cosas. Pensar el <em>derecho a las infraestructuras</em> exige, sin embargo, de una modesta aventura:</p>
        <ol class="aventura">${RECO.map(r => `<li><a href="#pensar" data-go="reco-${r.n}" class="${r.c}"><span class="av-n">${r.n}</span><span class="av-t">${esc(r.p)}</span></a></li>`).join('')}</ol>
      </div>
      <div class="pensar-lado">${rutaMap()}${cxExplica()}</div>
    </div></section>
    <div class="wrap recos">
      ${RECO.map(recoBlock).join('')}
      <p class="pills"><a href="#subsuelo">Bajar al subsuelo de la ciudad</a><a href="#visor-1">Leer el libro en el visor</a></p>
    </div>`;

  V.capitulo = id => {
    const t = BY.tema[id]; if (!t) return V.notfound();
    const i = C.temas.indexOf(t), next = C.temas[i + 1];
    const pk = partOf(id), r = recoOf(id);
    let pi = 0;
    const body = t.blocks.map((b, k) => {
      const ps = parasN(b.paras, id, pi); pi += (b.paras || []).length;
      return `${b.h ? `<h2>${esc(b.h)}</h2>` : ''}${b.intro ? `<p>${md(b.intro)}</p>` : ''}${b.list ? `<ol class="four">${b.list.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}${ps}${k === 0 ? `<blockquote class="pull">${esc(t.quote)}</blockquote>` : ''}${b.img ? fig(b.img) : ''}`;
    }).join('');
    const js = t.juegos.map(j => BY.juego[j]);
    let games = '';
    if (pk) games = `<div class="end-block"><h2>Los juegos para pensar ${esc(PARTS[pk].t.split(' ')[1])}</h2><ol class="baraja mini">${js.map(naipe).join('')}</ol></div>`;
    else if (id === 'jugar-con') games = `<div class="end-block"><h2>Siete juegos para salir a la calle</h2><p class="cc-games big">${C.juegos.map(gchip).join('')}</p></div>`;
    else if (js.length) games = `<div class="end-block"><h2>Para practicarlo</h2><p class="cc-games big">${js.map(gchip).join('')}</p></div>`;
    const nrr = next && recoOf(next.id);
    const nx = next ? nextLink(`#capitulo-${next.id}`, `Capítulo ${next.num}${nrr !== r ? ` · Recorrido ${nrr.n}` : ''}`, esc(next.title), 'pensar') : nextLink('#jugar', 'Y ahora', 'A jugar con las infraestructuras', 'jugar');
    return `
    <article class="chapter ${pk || r.c}">
      <header class="band ${pk || r.c}"><div class="wrap band-grid">
        <div>
          ${backLink('#pensar', 'Pensar las infraestructuras')}
          <p class="kicker">Recorrido ${r.n} · Capítulo ${t.num}</p>
          <h1>${esc(t.title)}</h1>
          <p class="lead">${esc(t.lead)}</p>
        </div>
        <figure class="pc band-pc" style="--r:2deg">${plate(id, '', 1.45)}<figcaption>${esc(capOf(id))}</figcaption></figure>
      </div></header>
      <div class="wrap narrow page-body">
        <div class="prose with-notes">${body}${fig(t.hero)}</div>
        ${games}
        ${tira('tema', t.id)}
        ${nx}
      </div>
    </article>`;
  };

  // ---------------------------------------------------------------- jugar: una baraja de siete juegos
  function naipe(j, k) {
    const p = played();
    return `<li class="naipe-li" style="--r:${TILT[(j.num * 3 + k) % TILT.length]}deg"><a class="naipe ${j.part}" href="#juego-${j.id}">
      <span class="idx" aria-hidden="true">${j.num}</span><span class="idx b" aria-hidden="true">${j.num}</span>
      ${plate(j.id, '', 1.3)}
      <b>${esc(j.title)}</b><small>${esc(j.goal)}</small>
      ${p[j.id] ? '<span class="sello" aria-label="Jugado">¡Jugado!</span>' : ''}</a></li>`;
  }
  V.jugar = () => {
    const p = played(), n = C.juegos.filter(j => p[j.id]).length;
    const w = k => `<a href="#jugar" data-go="mano-${k}" class="wj ${k}"><em>${k}</em></a>`;
    return `
    <section class="band jugar"><div class="wrap band-grid deco">
      <div>
      <h1>Jugar con las infraestructuras</h1>
      <p class="lead">Os proponemos siete juegos para salir a la calle a descubrir las infraestructuras que hacen la vida en común posible. Algunos juegos os obligarán a pensar ${w('con')} las infraestructuras; otros juegos os pondrán en situación para pensar ${w('desde')} las infraestructuras; y, finalmente, otros juegos despertarán vuestra imaginación para empezar a pensar ${w('como')} infraestructuras.</p>
      </div>
      <div class="fan" aria-hidden="true">${Object.keys(PARTS).map((k, i) => `<a href="#jugar" data-go="mano-${k}" tabindex="-1" class="fan-c ${k}" style="--i:${i - 1}"><span class="fan-n">${['I', 'II', 'III'][i]}</span><span class="fan-s"></span><em><small>pensar</small>${k}</em><span class="fan-n b">${['I', 'II', 'III'][i]}</span></a>`).join('')}</div>
    </div></section>
    <div class="wrap jugar-page">
      <div class="pasaporte">
        <div class="pp-txt"><p class="pp-h hand">Vuestro pasaporte de juego</p><p class="pp-t ui">${n ? `Lleváis ${n} de 7 juegos. ${n === 7 ? '¡Pasaporte completo!' : ''}` : 'Cada juego que terminéis dejará aquí su sello.'}</p></div>
        <ol class="sellos">${C.juegos.map(j => `<li class="${j.part}${p[j.id] ? ' on' : ''}"><a href="#juego-${j.id}" title="Juego ${j.num}: ${esc(j.title)}${p[j.id] ? ' (jugado)' : ''}"><span>${j.num}</span></a></li>`).join('')}</ol>
      </div>
      ${Object.entries(PARTS).map(([k, part]) => `
        <section class="mano ${k}" id="mano-${k}">
          <header class="mano-h"><h2><span>${esc(part.t)}</span></h2><p>${esc(BY.tema[part.tema].lead)} <a href="#capitulo-${part.tema}">Leer el capítulo</a></p></header>
          <ol class="baraja">${C.juegos.filter(j => j.part === k).map(naipe).join('')}</ol>
        </section>`).join('')}
      <p class="pills"><a href="#capitulo-jugar-con">Antes de jugar: «Jugar con las infraestructuras»</a><a href="#subsuelo">Bajar al subsuelo con Carmen</a></p>
    </div>`;
  };

  function gameNav(j, cur) {
    const tabs = [['', 'Ficha'], ['actividad', 'Actividad'], ['texto', 'Texto del libro']];
    return `<nav class="gtabs no-print" aria-label="Partes del juego">${tabs.map(([s, t]) => `<a href="#juego-${j.id}${s ? '/' + s : ''}"${cur === s ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
  }
  function gameHead(j, cur) {
    const part = PARTS[j.part];
    return `
      <header class="band ${j.part} game-band${cur ? ' compact' : ''}"><div class="wrap band-grid">
        <div>
          ${backLink('#jugar', 'Todos los juegos')}
          <p class="kicker">Juego ${j.num} · ${esc(part.t)}</p>
          <h1>${esc(j.title)}</h1>
          ${cur ? '' : `<p class="lead">${esc(j.goal)}</p>`}
          ${gameNav(j, cur)}
        </div>
        ${cur ? '' : `<figure class="pc band-pc no-print" style="--r:-2deg">${plate(j.id, '', 1.4)}<figcaption>${esc(elOf(j.id))}</figcaption></figure>`}
      </div></header>`;
  }

  V.juego = (id, sub) => {
    const j = BY.juego[id]; if (!j) return V.notfound();
    if (sub === 'actividad') return V.actividad(j);
    if (sub === 'texto') return V.texto(j);
    const img = BY.img[j.img];
    return `
    <article class="game ${j.part}">
      ${gameHead(j, '')}
      <div class="wrap narrow page-body">
        <div class="ficha-card ${j.part}">
          <p class="ficha-tit">Ficha del juego ${j.num}</p>
          <div class="ficha-top">
            <dl>
              <dt>Objetivo</dt><dd>${esc(j.goal)}</dd>
              <dt>Qué necesitamos</dt><dd>${esc(j.need)}</dd>
            </dl>
            <img src="${img.img}" alt="${esc(img.alt)}" data-zoom="${img.id}">
          </div>
          <h2>Pasos</h2>
          <ol class="pasos">${j.ficha.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
          <div class="notes-lines" aria-hidden="true"><h2>Notas</h2>${'<div></div>'.repeat(7)}</div>
          <p class="print-foot">Reclamar las infraestructuras · Juego ${j.num}, ${esc(j.title)} · ${esc(C.meta.license)}</p>
        </div>
        <div class="row no-print" style="margin-top:1.5rem">
          <button class="btn ghost" type="button" id="printBtn">Imprimir la ficha</button>
        </div>
        ${nextLink(`#juego-${j.id}/actividad`, 'Siguiente', 'Jugar aquí', j.part)}
        ${tira('juego', j.id)}
      </div>
    </article>`;
  };

  const doneLabel = on => on ? '¡Sellado! Juego jugado ✓' : 'Ya hemos jugado: poner el sello';
  V.actividad = j => `
    <article class="game ${j.part}">
      ${gameHead(j, 'actividad')}
      <div class="wrap page-body">
        ${salida(j)}
        <div class="narrow-head">
          <div class="row" style="margin-top:1.6rem"><button class="btn stamp" type="button" id="doneBtn" aria-pressed="${played()[j.id] ? 'true' : 'false'}">${doneLabel(played()[j.id])}</button><a class="ver-huella ui" id="verHuella" href="#inicio"${played()[j.id] ? '' : ' hidden'}>${T.ciudad.ver} →</a></div>
        </div>
        ${calentar(j)}
        <div class="narrow-head">
          ${nextLink(`#juego-${j.id}/texto`, 'Siguiente', 'Leer el texto del libro', j.part)}
          ${tira('juego', j.id)}
        </div>
      </div>
    </article>`;

  V.texto = j => {
    const i = C.juegos.indexOf(j), next = C.juegos[i + 1];
    const steps = j.steps ? `<ol class="steps">${j.steps.map(s => Array.isArray(s) ? `<li><h3>${esc(s[0])}</h3><p>${md(s[1])}</p></li>` : `<li><p>${md(s)}</p></li>`).join('')}</ol>` : '';
    const sub = (j.sub || []).map(b => `<h2>${esc(b.h)}</h2>${b.list ? `<ol class="four">${b.list.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : paras(b.paras)}`).join('');
    return `
    <article class="game ${j.part}">
      ${gameHead(j, 'texto')}
      <div class="wrap narrow page-body">
        <div class="prose with-notes">
          ${parasN(j.paras, j.id, 0)}
          ${j.side ? `<aside class="side">${md(j.side)}</aside>` : ''}
          ${steps}
          ${sub}
          ${paras(j.after)}
          ${j.imgs.map(x => fig(x)).join('')}
        </div>
        ${next ? nextLink(`#juego-${next.id}`, `Juego ${next.num}`, esc(next.title), next.part) : nextLink('#aprender', 'Para terminar', 'Seguir aprendiendo', 'aprender')}
        ${tira('juego', j.id)}
      </div>
    </article>`;
  };

  function mountJuego(j, sub) {
    if (sub === 'actividad') {
      const sellar = v => {
        const p = played(), b = $('#doneBtn'); if (!!p[j.id] === v) return;
        p[j.id] = v; store.set('jugados', p); nueva = v ? j.id : null;
        b.setAttribute('aria-pressed', String(v)); b.textContent = doneLabel(v); $('#verHuella').hidden = !v;
        if (v) toast(`Juego ${j.num} sellado en vuestro pasaporte`);
      };
      mountSalida(j); mountCalentar(j);
      $('#doneBtn').addEventListener('click', () => sellar(!played()[j.id]));
    } else if (!sub) {
      $('#printBtn').addEventListener('click', () => window.print());
    }
  }

  // ---------------------------------------------------------------- actividades
  // Cada juego es una salida a la calle (calle.js) con sus herramientas (ACT). Los juegos en pantalla (juegos.js y grupo.js) quedan para calentar.
  const JT = { 'sacar-a-la-luz': 'luz', hablar: 'hablar', complicidades: 'cancha', 'buscar-las-cosquillas': 'cosq', 'hacer-mapas': 'mapas', controversias: 'mesa', 'echar-a-volar': 'volar' };
  // Los juegos en pantalla se juegan en grupo (grupo.js); la versión en solitario queda para ensayar
  const modo = () => store.get('modo', 'grupo');
  function pantalla(j) {
    return `<section class="activity jg ${j.part}" aria-labelledby="jgT">
      <header class="jg-h" id="jgH"></header>
      <div id="jgG"></div>
      <div id="jg"></div>
      <div class="jg-fin" id="jgFin" hidden></div>
    </section>`;
  }
  function cabecera(j) {
    const a = T.act, m = modo(), t = T[JT[j.id]], x = m === 'grupo' ? t.g : t;
    $('#jgH').innerHTML = `<p class="jg-k ui"><b>${a.pantalla}</b> ${m === 'grupo' ? a.grupo.gente : a.grupo.sola} · ${put(a.tiempo, { n: x.min || t.min })}</p>
      <div class="jg-modo" role="group" aria-label="${esc(a.grupo.modo)}">${['grupo', 'solo'].map(k => `<button type="button" data-m="${k}" aria-pressed="${k === m}">${a.grupo[k]}</button>`).join('')}</div>
      <h2 id="jgT">${esc(t.t)}</h2><p class="jg-i">${esc(x.intro || t.intro)}</p>
      <div class="jg-como"><h3>${a.como}</h3><ol>${x.pasos.map(q => `<li>${esc(q)}</li>`).join('')}</ol></div>`;
  }
  function mountPantalla(j) {
    let clean = null;
    const box = $('#jgFin');
    const start = foco => {
      if (clean) clean(); clean = null; cabecera(j);
      const old = $('#jg'), el = old.cloneNode(false); old.replaceWith(el); box.hidden = true; // caja nueva: sin oyentes de la partida anterior
      const og = $('#jgG'), eg = og.cloneNode(false); og.replaceWith(eg);
      const base = { $, $$, esc, store, T, reduce, copy }, h = {
        ...base,
        refresh: () => { if ($('#act')) mountHerramienta(j); },
        fin: (txt, quiet) => {
          box.innerHTML = `<h3 class="hand">${T.act.pasado}</h3><p>${esc(txt)}</p><div class="row"><button class="btn small" type="button" data-calle>${T.act.grupo.aLaCalle}</button><button class="btn ghost small" type="button" data-otra>${T.act.otra}</button></div>`;
          box.hidden = false; $('[data-otra]', box).addEventListener('click', () => { start(); $('.jg').scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth' }); });
          $('[data-calle]', box).addEventListener('click', () => { const d = $('#saT'); d.tabIndex = -1; d.focus({ preventScroll: true }); $('.sa').scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth' }); });
          if (quiet) return;
          setTimeout(() => { if (box.isConnected) box.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'nearest' }); }, reduce() ? 0 : 900);
        }
      };
      if (modo() === 'grupo') {
        const R = window.RI_GRUPO({ ...base, fin: h.fin }); h.observatorio = R.observatorio;
        h.grupo = R.panel(eg, j.id, (sel, abre) => { start(); const d = $('.gr-m'); if (abre && d) d.open = true; const f = $(`#jgG ${sel}`); if (f) f.focus({ preventScroll: true }); });
      }
      clean = window.RI_JUEGOS(h)[j.id](el);
      if (foco) $(`[data-m="${modo()}"]`).focus({ preventScroll: true });
    };
    $('#jgH').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b && b.dataset.m !== modo()) { store.set('modo', b.dataset.m); start(true); } });
    start();
  }
  const H = () => ({ $, $$, esc, store, T, reduce });
  // La herramienta de cada juego va en el momento en que hace falta: durante el paseo o al ponerlo en común
  const EN_CALLE = { 'sacar-a-la-luz': 1, complicidades: 1, 'buscar-las-cosquillas': 1 };
  function salida(j) {
    const c = T.act.calleT[j.id], caja = `<details class="calle ${j.part}"><summary><span class="calle-t">${esc(c[0])}</span><span class="calle-p">${esc(c[1])}</span></summary><div id="calleBox"></div></details>`;
    if (j.id === 'echar-a-volar') return window.RI_CALLE(H()).html(j, { antes: caja });
    return window.RI_CALLE(H()).html(j, EN_CALLE[j.id] ? { calle: caja, comun: j.id === 'sacar-a-la-luz' ? `<details class="calle ${j.part}"><summary><span class="calle-t">${T.luz.comun.t}</span><span class="calle-p">${esc(T.luz.comun.p)}</span></summary><div id="comunBox"></div></details>` : '' } : { comun: caja });
  }
  const calentar = j => `<details class="calle caldo ${j.part}"><summary><span class="calle-t">${T.salida.ui.calentar}</span><span class="calle-p">${esc(put(T.salida.ui.calentarP, { t: T[JT[j.id]].t }))}</span></summary><div class="caldo-b"></div></details>`;
  function mountHerramienta(j) {
    const el = document.createElement('div'); el.className = 'activity'; el.id = 'act'; $('#calleBox').replaceChildren(el);
    if (j.id === 'buscar-las-cosquillas') window.RI_JUEGOS(H()).preguntas(el); else ACT[j.activity](el, j);
  }
  function mountSalida(j) {
    const c = $('#comunBox');
    window.RI_CALLE(H()).mount($('.sa'), j, P => { if (c) { c.replaceChildren(); window.RI_GRUPO(H()).comun(c, P); } });
    const d = $('.sa .calle'); d.addEventListener('toggle', () => { if (d.open && !$('#act')) mountHerramienta(j); });
  }
  function mountCalentar(j) {
    const d = $('.caldo'); d.addEventListener('toggle', () => { if (d.open && !$('.jg')) { $('.caldo-b').innerHTML = pantalla(j); mountPantalla(j); } });
  }
  const ACT = {};

  // 1. Sacar a la luz: bingo de infraestructuras + etiquetar el grabado de Broadway
  ACT.bingo = (el) => {
    const cells = [
      ['Alcantarilla', 'pública'], ['Farola', 'pública'], ['Boca de metro', 'pública'], ['Semáforo', 'pública'],
      ['Paso de cebra', 'pública'], ['Parque infantil', 'pública'], ['Aparcamiento', 'entre lo público y lo privado'], ['Terraza de bar', 'entre lo público y lo privado'],
      ['Cubos de basura en la acera', 'entre lo público y lo privado'], ['Rampa', 'humilde y disimulada'], ['Resalto', 'humilde y disimulada'], ['Tendedero colectivo', 'humilde y disimulada'],
      ['Apaño de antenas y cables', 'humilde y disimulada'], ['Alcorque convertido en jardín', 'humilde y disimulada'], ['Sombrilla apuntalada', 'humilde y disimulada'], ['¡Una que no esperabas!', 'comodín']];
    const st = store.get('bingo', {});
    const pins = store.get('pins', []);
    const lines = [[0,1,2,3],[4,5,6,7],[8,9,10,11],[12,13,14,15],[0,4,8,12],[1,5,9,13],[2,6,10,14],[3,7,11,15],[0,5,10,15],[3,6,9,12]];
    el.innerHTML = `
      <h3>Bingo de infraestructuras</h3>
      <p class="help">Llevadlo en el móvil durante el paseo por el barrio. Tachad cada infraestructura cuando le saquéis una foto. Son las que cita el libro: las grandes redes públicas, las que están entre lo público y lo privado, y las más humildes y disimuladas.</p>
      <div class="bingo">${cells.map((c, k) => `<button type="button" aria-pressed="${st[k] ? 'true' : 'false'}" data-k="${k}">${esc(c[0])}<small>${esc(c[1])}</small></button>`).join('')}</div>
      <p class="bingo-win" id="win" aria-live="polite"></p>
      <div class="row" style="margin-top:.6rem"><button class="btn ghost small" type="button" id="bReset">Vaciar el cartón</button></div>
      <hr style="margin:2rem 0;border:0;border-top:1px solid var(--line)">
      <h3>Sacar a la luz en un grabado de 1885</h3>
      <p class="help">Broadway, Nueva York, hacia 1885: la calle está llena de infraestructuras. Pulsa sobre la imagen para marcar cada una que encuentres, ponle nombre y decide de qué tipo es. Ampliad la imagen con el visor si hace falta.</p>
      <div class="tagger" id="tagger"><img src="arte/broadway.webp" alt="${esc(BY.img.broadway.alt)}" draggable="false"></div>
      <p class="credit">${credit(BY.img.broadway)}</p>
      <ol class="pinlist" id="pinlist"></ol>
      <div class="row" style="margin-top:.8rem"><button class="btn small" type="button" id="pExport">Descargar mis hallazgos</button><button class="btn ghost small" type="button" id="pReset">Borrar las marcas</button></div>`;
    const check = () => {
      const n = lines.filter(l => l.every(k => st[k])).length, total = Object.values(st).filter(Boolean).length;
      $('#win', el).textContent = total === 16 ? '¡Cartón lleno! Ya sabéis mirar.' : n ? `¡Línea${n > 1 ? 's: ' + n : ''}! Llevas ${total} de 16.` : total ? `Llevas ${total} de 16.` : '';
    };
    $$('.bingo button', el).forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.k; st[k] = !st[k]; b.setAttribute('aria-pressed', String(!!st[k])); store.set('bingo', st); check();
    }));
    $('#bReset', el).addEventListener('click', () => { for (const k in st) delete st[k]; store.set('bingo', st); $$('.bingo button', el).forEach(b => b.setAttribute('aria-pressed', 'false')); check(); });
    check();
    const cats = { publica: 'Red pública', medio: 'Entre lo público y lo privado', humilde: 'Humilde y disimulada' };
    const tagger = $('#tagger', el), list = $('#pinlist', el);
    const draw = () => {
      $$('.pin', tagger).forEach(p => p.remove());
      pins.forEach((p, k) => { const d = document.createElement('span'); d.className = 'pin c-' + p.c; d.style.left = p.x + '%'; d.style.top = p.y + '%'; d.textContent = k + 1; tagger.appendChild(d); });
      list.innerHTML = pins.map((p, k) => `<li><b class="c-${p.c}" style="background:${p.c === 'publica' ? '#1b1b1b' : p.c === 'medio' ? '#6b6b6b' : 'var(--red)'}">${k + 1}</b><input type="text" value="${esc(p.t)}" data-k="${k}" aria-label="Nombre de la marca ${k + 1}" placeholder="¿Qué es?"><select data-k="${k}" aria-label="Tipo de la marca ${k + 1}">${Object.entries(cats).map(([v, n]) => `<option value="${v}" ${p.c === v ? 'selected' : ''}>${n}</option>`).join('')}</select><button class="xbtn" type="button" data-del="${k}" aria-label="Quitar la marca ${k + 1}">×</button></li>`).join('');
    };
    tagger.addEventListener('click', e => {
      const r = tagger.getBoundingClientRect();
      pins.push({ x: +((e.clientX - r.left) / r.width * 100).toFixed(2), y: +((e.clientY - r.top) / r.height * 100).toFixed(2), t: '', c: 'humilde' });
      store.set('pins', pins); draw(); const inp = $$('input', list).pop(); inp && inp.focus();
    });
    list.addEventListener('input', e => { const k = e.target.dataset.k; if (k == null) return; if (e.target.tagName === 'INPUT') pins[k].t = e.target.value; else pins[k].c = e.target.value; store.set('pins', pins); if (e.target.tagName === 'SELECT') draw(); });
    list.addEventListener('click', e => { const k = e.target.dataset.del; if (k == null) return; pins.splice(+k, 1); store.set('pins', pins); draw(); });
    $('#pReset', el).addEventListener('click', () => { pins.length = 0; store.set('pins', pins); draw(); });
    $('#pExport', el).addEventListener('click', () => download('sacar-a-la-luz.txt', `Sacar a la luz · Broadway, 1885\n\n` + pins.map((p, k) => `${k + 1}. ${p.t || '(sin nombre)'} · ${cats[p.c]} · posición ${p.x}% / ${p.y}%`).join('\n') + `\n\nBingo: ${cells.filter((c, k) => st[k]).map(c => c[0]).join(', ') || 'sin tachar'}\n`));
    draw();
  };

  // 2. Hablar con las infraestructuras: elegir licencia + documentación abierta
  ACT.licencia = (el) => {
    const s = store.get('licencia', { deriv: 'si', sa: 'si', com: 'si', nombre: '', que: '', materiales: '', funciona: '', medios: [], donde: 'github', autoras: '' });
    el.innerHTML = `
      <h3>Abrir el diseño de un objeto</h3>
      <p class="help">Elegid entre todas el objeto o apaño con el que queréis hablar. Primero, la licencia: tres preguntas. Después, la documentación: al rellenar el formulario se escribe un README listo para subir a GitHub o a vuestro blog.</p>
      <div class="form-grid">
        <fieldset class="full" style="border:0;padding:0;margin:0"><legend><b>1. ¿Se pueden hacer versiones modificadas de vuestro diseño?</b></legend><div class="opts">
          <label><input type="radio" name="deriv" value="si"> Sí, que lo modifiquen y lo mejoren</label>
          <label><input type="radio" name="deriv" value="no"> No, solo copiarlo tal cual</label></div></fieldset>
        <fieldset class="full" id="saField" style="border:0;padding:0;margin:0"><legend><b>2. ¿Las versiones nuevas deben compartirse con la misma licencia?</b></legend><div class="opts">
          <label><input type="radio" name="sa" value="si"> Sí, que nadie pueda cerrar lo que abrimos (compartir igual)</label>
          <label><input type="radio" name="sa" value="no"> No hace falta</label></div></fieldset>
        <fieldset class="full" style="border:0;padding:0;margin:0"><legend><b>3. ¿Se permite el uso comercial?</b></legend><div class="opts">
          <label><input type="radio" name="com" value="si"> Sí</label>
          <label><input type="radio" name="com" value="no"> No, solo usos no comerciales</label></div></fieldset>
      </div>
      <div class="result" id="licRes" aria-live="polite"></div>
      <h3 style="margin-top:2rem">La documentación</h3>
      <div class="form-grid" style="margin-top:.8rem">
        <label>Nombre del objeto<input type="text" id="f-nombre" placeholder="Ej.: el apaño de la sombrilla del bar de la esquina"></label>
        <label>Quién lo documenta<input type="text" id="f-autoras" placeholder="Nombres del grupo"></label>
        <label class="full">¿Qué es y qué problema resuelve?<textarea id="f-que"></textarea></label>
        <label class="full">Materiales que lo componen<textarea id="f-materiales" placeholder="Uno por línea"></textarea></label>
        <label class="full">Cómo está hecho y cómo funciona<textarea id="f-funciona"></textarea></label>
        <fieldset class="full" style="border:0;padding:0;margin:0"><legend><b>Con qué lenguajes lo describimos</b></legend><div class="row" style="margin-top:.4rem">
          ${['Texto', 'Fotografías', 'Dibujos y esquemas', 'Vídeo', 'Audio', 'Planos'].map(m => `<label style="font-weight:400"><input type="checkbox" name="medios" value="${m}"> ${m}</label>`).join('')}</div></fieldset>
        <label>Dónde lo publicamos<select id="f-donde"><option value="github">Un repositorio en GitHub</option><option value="blog">Un blog</option><option value="ic">Un registro en Inteligencias Colectivas</option><option value="otro">Otro repositorio abierto</option></select></label>
      </div>
      <h3 style="margin-top:1.5rem">Vuestro README</h3>
      <pre class="md" id="mdOut"></pre>
      <div class="row"><button class="btn small" type="button" id="mdCopy">Copiar</button><button class="btn ghost small" type="button" id="mdDown">Descargar README.md</button></div>
      <p class="help" style="margin-top:1rem">Recordad las tres eles del lenguaje de la apertura: <b>licencias</b> (lo que acabáis de elegir), <b>libertades</b> (que se pueda estudiar, copiar, modificar y redistribuir) y <b>legibilidad</b> (que se entienda y que se pueda abrir con programas libres).</p>`;
    const LIC = {
      'si-si-si': ['CC BY-SA 4.0', 'by-sa', 'Reconocimiento – CompartirIgual. Es la licencia de la propia guía.'],
      'si-no-si': ['CC BY 4.0', 'by', 'Reconocimiento. La más permisiva: basta con citar la autoría.'],
      'no-x-si': ['CC BY-ND 4.0', 'by-nd', 'Reconocimiento – SinObraDerivada. Se puede compartir, pero no modificar: la infraestructura queda abierta a la vista, no al juego.'],
      'si-si-no': ['CC BY-NC-SA 4.0', 'by-nc-sa', 'Reconocimiento – NoComercial – CompartirIgual. La que usan, por ejemplo, Iconoclasistas.'],
      'si-no-no': ['CC BY-NC 4.0', 'by-nc', 'Reconocimiento – NoComercial.'],
      'no-x-no': ['CC BY-NC-ND 4.0', 'by-nc-nd', 'Reconocimiento – NoComercial – SinObraDerivada. La más restrictiva de las Creative Commons.']
    };
    const DONDE = { github: 'un repositorio abierto en GitHub', blog: 'un blog', ic: 'un registro en Inteligencias Colectivas', otro: 'un repositorio abierto' };
    const lic = () => LIC[`${s.deriv}-${s.deriv === 'no' ? 'x' : s.sa}-${s.com}`];
    const set = (n, v) => { const r = $(`input[name=${n}][value=${v}]`, el); if (r) r.checked = true; };
    set('deriv', s.deriv); set('sa', s.sa); set('com', s.com);
    ['nombre', 'autoras', 'que', 'materiales', 'funciona'].forEach(k => { $('#f-' + k, el).value = s[k]; });
    $('#f-donde', el).value = s.donde;
    $$('input[name=medios]', el).forEach(c => { c.checked = s.medios.includes(c.value); });
    const render = () => {
      const [name, code, why] = lic();
      $('#saField', el).style.opacity = s.deriv === 'no' ? .4 : 1;
      $$('input[name=sa]', el).forEach(r => { r.disabled = s.deriv === 'no'; });
      $('#licRes', el).innerHTML = `<p class="eyebrow">Vuestra licencia</p><p class="lic">${name}</p><p style="margin:.4rem 0">${why}${s.deriv === 'no' ? ' Ojo: sin obras derivadas nadie podrá jugar con vuestro diseño.' : ''}</p>${ext(`https://creativecommons.org/licenses/${code}/4.0/deed.es`, 'Leer la licencia')}`;
      const mats = s.materiales.split('\n').map(x => x.trim()).filter(Boolean);
      const mdTxt = `# ${s.nombre || 'Nombre del objeto'}\n\n${s.que || '¿Qué es y qué problema resuelve?'}\n\n## Materiales\n\n${mats.length ? mats.map(m => '- ' + m).join('\n') : '- …'}\n\n## Cómo está hecho y cómo funciona\n\n${s.funciona || '…'}\n\n## Documentación\n\nEste objeto está descrito con: ${s.medios.length ? s.medios.join(', ').toLowerCase() : '…'}. Usamos formatos abiertos para que cualquiera pueda abrir y editar los archivos.\n\n## Licencia\n\n${name}: https://creativecommons.org/licenses/${code}/4.0/deed.es\n\n## Créditos\n\nDocumentado por ${s.autoras || '…'} y publicado en ${DONDE[s.donde]}, jugando a «Hablar con las infraestructuras» (Alberto Corsín Jiménez, *Reclamar las infraestructuras*, La Aventura de Aprender).\n`;
      $('#mdOut', el).textContent = mdTxt; store.set('licencia', s); return mdTxt;
    };
    el.addEventListener('input', e => {
      const t = e.target;
      if (t.type === 'radio') s[t.name] = t.value;
      else if (t.name === 'medios') s.medios = $$('input[name=medios]:checked', el).map(c => c.value);
      else if (t.id && t.id.startsWith('f-')) s[t.id.slice(2)] = t.value;
      render();
    });
    $('#mdCopy', el).addEventListener('click', () => copy(render()));
    $('#mdDown', el).addEventListener('click', () => download('README.md', render(), 'text/markdown'));
    render();
  };

  // 3. Complicidades: cronometrar las ocho regiones de la cancha
  ACT.cancha = (el) => {
    const D = store.get('cancha', { teams: ['Equipo 1', 'Equipo 2', 'Equipo 3', 'Equipo 4'], data: [[], [], [], []], cur: 0, notes: '' });
    D.data = D.data.map(a => a.length === 8 ? a : Array(8).fill(0));
    let running = false, region = null, last = 0, timer = null;
    const LIMIT = 7 * 60 * 1000;
    el.innerHTML = `
      <h3>El cronómetro de las ocho regiones</h3>
      <p class="help">Esta es la tarea del compañero que «lleva el tiempo». Elegid el equipo, poned en marcha el reloj y pulsad la región de la cancha donde está jugando el equipo cada vez que se desplace. Al cabo de siete minutos el reloj se para. Repetid con cada equipo y comparad los mapas de calor.</p>
      <div class="court-wrap">
        <div>
          <div class="row" style="margin-bottom:.6rem"><label for="team" class="visually-hidden">Equipo</label><select id="team" style="width:auto">${D.teams.map((t, k) => `<option value="${k}">Sesión ${k + 1}: ${esc(t)}</option>`).join('')}</select><input type="text" id="teamName" aria-label="Nombre del equipo" style="width:12rem" value="${esc(D.teams[D.cur])}"></div>
          <div class="court" id="court">${Array.from({ length: 8 }, (_, k) => `<button type="button" data-r="${k}" aria-label="Región ${k + 1}">${k + 1}</button>`).join('')}</div>
        </div>
        <div>
          <p class="clock" id="clock">7:00</p>
          <div class="row"><button class="btn" type="button" id="go">Empezar</button><button class="btn ghost small" type="button" id="zero">Reiniciar esta sesión</button></div>
          <p class="help" id="status" aria-live="polite" style="margin-top:.6rem"></p>
        </div>
      </div>
      <h3 style="margin-top:1.8rem">Mapas de calor</h3>
      <p class="help">Más rojo, más tiempo. ¿Hay equipos que se concentran en un rincón? ¿Regiones de gran barullo donde se solapan? ¿Espacios vacíos?</p>
      <div class="heats" id="heats"></div>
      <label style="display:block;margin-top:1.5rem">Gestos, señales y complicidades que habéis visto en las fotos<textarea id="notes" placeholder="¿Cómo se avisan los jugadores de dónde hay un hueco? ¿Cómo se sortea el juego de otro equipo?">${esc(D.notes)}</textarea></label>
      <div class="row" style="margin-top:.8rem"><button class="btn small" type="button" id="csv">Descargar los datos (CSV)</button></div>`;
    const used = () => D.data[D.cur].reduce((a, b) => a + b, 0);
    const fmt = ms => { const s = Math.max(0, Math.round((LIMIT - ms) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const tick = () => {
      if (running && region != null) { const now = performance.now(); D.data[D.cur][region] += now - last; last = now; }
      if (used() >= LIMIT) { stop(); $('#status', el).textContent = '¡Siete minutos! Sesión terminada.'; }
      $('#clock', el).textContent = fmt(used()); heats();
    };
    const stop = () => { running = false; clearInterval(timer); $('#go', el).textContent = used() ? 'Seguir' : 'Empezar'; store.set('cancha', D); };
    const heats = () => {
      $('#heats', el).innerHTML = D.data.map((a, k) => { const tot = a.reduce((x, y) => x + y, 0) || 1, mx = Math.max(...a) || 1;
        return `<div><b class="ui">${esc(D.teams[k])}</b><div class="heat">${a.map((v, r) => `<div style="background:rgb(181 36 42 / ${(.08 + .92 * v / mx).toFixed(2)})">${Math.round(v / tot * 100)}%</div>`).join('')}</div></div>`; }).join('');
    };
    $('#court', el).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (!running) { $('#status', el).textContent = 'Pon en marcha el reloj primero.'; return; }
      tick(); region = +b.dataset.r; last = performance.now();
      $$('#court button', el).forEach(x => x.classList.toggle('on', x === b));
      $('#status', el).textContent = `El equipo juega en la región ${region + 1}.`;
    });
    $('#go', el).addEventListener('click', () => {
      if (running) { tick(); stop(); $('#status', el).textContent = 'En pausa.'; return; }
      if (used() >= LIMIT) return;
      running = true; last = performance.now(); timer = setInterval(tick, 250); $('#go', el).textContent = 'Pausa';
      $('#status', el).textContent = region == null ? 'Pulsa la región donde está el equipo.' : `El equipo juega en la región ${region + 1}.`;
    });
    $('#zero', el).addEventListener('click', () => { stop(); D.data[D.cur] = Array(8).fill(0); region = null; $$('#court button', el).forEach(x => x.classList.remove('on')); tick(); store.set('cancha', D); });
    $('#team', el).value = D.cur;
    $('#team', el).addEventListener('change', e => { if (running) { tick(); stop(); } D.cur = +e.target.value; region = null; $('#teamName', el).value = D.teams[D.cur]; $$('#court button', el).forEach(x => x.classList.remove('on')); tick(); store.set('cancha', D); });
    $('#teamName', el).addEventListener('input', e => { D.teams[D.cur] = e.target.value; $(`#team option[value="${D.cur}"]`, el).textContent = `Sesión ${D.cur + 1}: ${e.target.value}`; heats(); store.set('cancha', D); });
    $('#notes', el).addEventListener('input', e => { D.notes = e.target.value; store.set('cancha', D); });
    $('#csv', el).addEventListener('click', () => download('complicidades.csv', 'equipo,' + Array.from({ length: 8 }, (_, k) => 'region_' + (k + 1) + '_segundos').join(',') + '\n' + D.data.map((a, k) => `"${D.teams[k].replace(/"/g, '""')}",` + a.map(v => (v / 1000).toFixed(1)).join(',')).join('\n') + '\n', 'text/csv'));
    tick();
    window.addEventListener('hashchange', () => { if (running) { tick(); stop(); } }, { once: true });
  };

  // 5. Hacer mapas: mapa colectivo con Leaflet + OpenStreetMap, exportable a GeoJSON
  ACT.mapa = (el) => {
    const K = { problema: ['Problema', '#b5242a'], sueno: ['Sueño o aspiración', '#2f6fbf'], recurso: ['Recurso o infraestructura escondida', '#1f7a55'], injusticia: ['Injusticia', '#1b1b1b'], alegria: ['Alegría', '#e0a019'] };
    const pts = store.get('mapa', []);
    el.innerHTML = `
      <h3>Mapa, tras mapa, tras mapa</h3>
      <p class="help">Elegid una categoría y pulsad en el mapa para añadir un punto. Lo que marquéis se guarda en este navegador. Descargad el resultado en GeoJSON para juntar los mapas de todo el grupo o para importarlo en <a href="https://wiki.openstreetmap.org/wiki/ES:UMap" target="_blank" rel="noopener">uMap</a>.</p>
      <div class="row" style="margin-bottom:.8rem"><label for="mk">Categoría</label><select id="mk" style="width:auto">${Object.entries(K).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select>
        <input type="text" id="ms" placeholder="Buscar un lugar (p. ej. Lavapiés, Madrid)" style="width:auto;flex:1;min-width:12rem"><button class="btn small" type="button" id="msb">Ir</button></div>
      <div id="mapa" role="application" aria-label="Mapa colectivo"><p class="help" style="padding:1rem">Cargando el mapa…</p></div>
      <ol class="pinlist" id="mlist"></ol>
      <div class="row" style="margin-top:.8rem"><button class="btn small" type="button" id="mexp">Descargar GeoJSON</button><label class="btn ghost small" style="cursor:pointer">Importar GeoJSON<input type="file" id="mimp" accept=".geojson,.json,application/geo+json" hidden></label><button class="btn ghost small" type="button" id="mclr">Borrar todo</button></div>
      <p class="credit">Cartografía base © colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>.</p>`;
    let map = null, layer = null;
    const list = $('#mlist', el);
    const drawList = () => {
      list.innerHTML = pts.map((p, k) => `<li><b style="background:${K[p.k][1]}">${k + 1}</b><input type="text" value="${esc(p.t)}" data-k="${k}" aria-label="Descripción del punto ${k + 1}" placeholder="¿Qué hay aquí?"><span class="muted" style="font-size:.85rem">${K[p.k][0]}</span><button class="xbtn" type="button" data-del="${k}" aria-label="Quitar el punto ${k + 1}">×</button></li>`).join('');
      if (layer) { layer.clearLayers(); pts.forEach((p, k) => window.L.circleMarker([p.lat, p.lng], { radius: 9, color: '#fff', weight: 2, fillColor: K[p.k][1], fillOpacity: .95 }).bindTooltip(`${k + 1}. ${esc(p.t || K[p.k][0])}`).addTo(layer)); }
      store.set('mapa', pts);
    };
    const geo = () => JSON.stringify({ type: 'FeatureCollection', features: pts.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { name: p.t, categoria: K[p.k][0] } })) }, null, 1);
    list.addEventListener('input', e => { const k = e.target.dataset.k; if (k != null) { pts[k].t = e.target.value; store.set('mapa', pts); } });
    list.addEventListener('change', drawList);
    list.addEventListener('click', e => { const k = e.target.dataset.del; if (k != null) { pts.splice(+k, 1); drawList(); } });
    $('#mexp', el).addEventListener('click', () => download('mapa-colectivo.geojson', geo(), 'application/geo+json'));
    $('#mclr', el).addEventListener('click', () => { pts.length = 0; drawList(); });
    $('#mimp', el).addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(t => { const g = JSON.parse(t); const inv = Object.fromEntries(Object.entries(K).map(([k, [n]]) => [n, k]));
        (g.features || []).filter(x => x.geometry && x.geometry.type === 'Point').forEach(x => pts.push({ lng: x.geometry.coordinates[0], lat: x.geometry.coordinates[1], t: (x.properties || {}).name || '', k: inv[(x.properties || {}).categoria] || 'recurso' }));
        drawList(); toast('Puntos importados'); }).catch(() => toast('No se ha podido leer el archivo'));
    });
    $('#msb', el).addEventListener('click', () => {
      const q = $('#ms', el).value.trim(); if (!q || !map) return;
      fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q)).then(r => r.json()).then(r => { if (r[0]) map.setView([+r[0].lat, +r[0].lon], 16); else toast('No encontrado'); }).catch(() => toast('La búsqueda no está disponible'));
    });
    $('#ms', el).addEventListener('keydown', e => { if (e.key === 'Enter') $('#msb', el).click(); });
    loadLeaflet().then(L => {
      const box = $('#mapa', el); if (!box) return; box.innerHTML = '';
      const start = pts.length ? [pts[pts.length - 1].lat, pts[pts.length - 1].lng] : [40.4168, -3.7038];
      map = L.map(box).setView(start, 14);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      layer = L.layerGroup().addTo(map);
      map.on('click', e => { pts.push({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6), t: '', k: $('#mk', el).value }); drawList(); const i = $$('input', list).pop(); i && i.focus(); });
      drawList();
    }).catch(() => { $('#mapa', el).innerHTML = '<p class="help" style="padding:1rem">No se ha podido cargar el mapa. Comprueba la conexión.</p>'; drawList(); });
    drawList();
  };
  let leafletP = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletP) return leafletP;
    leafletP = new Promise((ok, ko) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet/leaflet.css'; document.head.appendChild(css);
      const s = document.createElement('script'); s.src = 'vendor/leaflet/leaflet.js'; s.onload = () => ok(window.L); s.onerror = ko; document.head.appendChild(s);
    });
    return leafletP;
  }

  // 6. Cartografiar controversias: sentar a la mesa a todo lo que compone el problema
  ACT.mesa = (el) => {
    const SC = {
      aire: { t: 'El aire de Madrid', pool: [
        ['Vecinas con asma', 'humano'], ['Activistas medioambientales', 'humano'], ['Ayuntamiento', 'humano'], ['Científicas de la atmósfera', 'humano'], ['Conductores', 'humano'], ['Niños y niñas que van al cole', 'humano'], ['Comercios del centro', 'humano'],
        ['Estaciones oficiales de medición', 'cosa'], ['Sensores de bajo coste', 'cosa'], ['Coches diésel', 'cosa'], ['Calefacciones', 'cosa'], ['Árboles', 'cosa'], ['El viento', 'cosa'], ['La boina de contaminación', 'cosa'],
        ['Datos abiertos de calidad del aire', 'dato'], ['Umbral de 180 µg/m³ (preaviso)', 'dato'], ['Ubicación de las estaciones', 'dato'], ['Ingresos hospitalarios', 'dato'],
        ['Protocolo por alta contaminación', 'norma'], ['Directiva europea de calidad del aire', 'norma'], ['Zonas de bajas emisiones', 'norma']] },
      libre: { t: 'Nuestra controversia', pool: [] }
    };
    const S = store.get('mesa', { sc: 'libre', sel: {}, voz: {}, custom: [], titulo: '' });
    const KN = { humano: 'Personas y colectivos', cosa: 'Cosas, artilugios e instrumentos', dato: 'Datos y mediciones', norma: 'Leyes, normas y protocolos' };
    el.innerHTML = `
      <h3>¿Quién se sienta a la mesa?</h3>
      <p class="help">Elegid una controversia. Pulsad cada actor para sentarlo a la mesa y anotad qué dice o qué datos trae. Las cartografías no discriminan: personas, sensores, leyes y protestas caben por igual. A mayor el número de controversias, mayor la riqueza.</p>
      <div class="row" style="margin-bottom:1rem"><label for="sc">Controversia</label><select id="sc" style="width:auto"><option value="aire">El aire de Madrid (el ejemplo de la guía)</option><option value="libre">Una controversia propia</option></select><input type="text" id="titulo" placeholder="Título de vuestra controversia" style="width:auto;flex:1;min-width:12rem"></div>
      <div class="table-wrap">
        <div class="mesa" id="mesa"></div>
        <div>
          <div id="pool"></div>
          <div class="row" style="margin-top:.8rem"><input type="text" id="nuevo" placeholder="Invitar a alguien o algo más" style="width:auto;flex:1;min-width:10rem"><select id="nk" style="width:auto">${Object.entries(KN).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select><button class="btn small" type="button" id="add">Invitar</button></div>
        </div>
      </div>
      <div class="voices" id="voices"></div>
      <div class="row" style="margin-top:1rem"><button class="btn small" type="button" id="mexp">Descargar la cartografía</button><button class="btn ghost small" type="button" id="mclr">Levantar a todos de la mesa</button></div>`;
    const pool = () => SC[S.sc].pool.concat(S.custom.filter(c => c[2] === S.sc).map(c => [c[0], c[1]]));
    const draw = () => {
      $('#sc', el).value = S.sc; $('#titulo', el).value = S.titulo; $('#titulo', el).hidden = S.sc !== 'libre';
      const P = pool(), seated = P.filter(p => S.sel[p[0]]);
      $('#pool', el).innerHTML = Object.entries(KN).map(([k, n]) => { const items = P.filter(p => p[1] === k); return items.length ? `<p class="eyebrow" style="margin:.8rem 0 .4rem">${n}</p><div class="pool">${items.map(p => `<button type="button" aria-pressed="${S.sel[p[0]] ? 'true' : 'false'}" data-a="${esc(p[0])}">${esc(p[0])}</button>`).join('')}</div>` : ''; }).join('') || '<p class="help">Invitad a la mesa a todo lo que compone vuestro problema.</p>';
      const title = S.sc === 'libre' ? (S.titulo || 'Nuestra controversia') : SC[S.sc].t;
      $('#mesa', el).innerHTML = `<div class="tabla">${esc(title)}<br><small class="ui" style="font-size:.8rem;text-transform:none">${seated.length} a la mesa</small></div>` + seated.map((p, k) => {
        const a = -Math.PI / 2 + k * 2 * Math.PI / Math.max(seated.length, 1), rr = 40 + (k % 2) * 7;
        return `<span class="seat k-${p[1]}" style="left:${50 + rr * Math.cos(a)}%;top:${50 + rr * Math.sin(a)}%" data-a="${esc(p[0])}">${esc(p[0])}</span>`; }).join('');
      $('#voices', el).innerHTML = seated.length ? `<h3>Qué dice cada cual</h3>` + seated.map(p => `<label>${esc(p[0])} <span class="muted" style="font-weight:400">(${KN[p[1]].toLowerCase()})</span><textarea data-v="${esc(p[0])}" placeholder="¿Qué dice? ¿Qué datos trae? ¿Con quién discute?">${esc(S.voz[p[0]] || '')}</textarea></label>`).join('') : '';
      store.set('mesa', S);
    };
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (b) { const a = b.dataset.a; S.sel[a] = !S.sel[a]; draw(); }
    });
    el.addEventListener('input', e => { if (e.target.dataset.v) { S.voz[e.target.dataset.v] = e.target.value; store.set('mesa', S); } if (e.target.id === 'titulo') { S.titulo = e.target.value; store.set('mesa', S); $('.tabla', el).firstChild.textContent = S.titulo || 'Nuestra controversia'; } });
    $('#sc', el).addEventListener('change', e => { S.sc = e.target.value; draw(); });
    $('#add', el).addEventListener('click', () => { const v = $('#nuevo', el).value.trim(); if (!v) return; S.custom.push([v, $('#nk', el).value, S.sc]); S.sel[v] = true; $('#nuevo', el).value = ''; draw(); });
    $('#nuevo', el).addEventListener('keydown', e => { if (e.key === 'Enter') $('#add', el).click(); });
    $('#mclr', el).addEventListener('click', () => { S.sel = {}; draw(); });
    $('#mexp', el).addEventListener('click', () => {
      const P = pool().filter(p => S.sel[p[0]]); const title = S.sc === 'libre' ? (S.titulo || 'Nuestra controversia') : SC[S.sc].t;
      download('cartografia-de-controversias.txt', `Cartografía de controversias: ${title}\n\n` + Object.entries(KN).map(([k, n]) => { const it = P.filter(p => p[1] === k); return it.length ? `${n.toUpperCase()}\n` + it.map(p => `- ${p[0]}${S.voz[p[0]] ? ': ' + S.voz[p[0]] : ''}`).join('\n') + '\n' : ''; }).join('\n'));
    });
    draw();
  };

  // 7. Echar a volar: generador de «Cómo reclamar…»
  ACT.volar = (el) => {
    const INF = ['la red de bibliotecas públicas', 'los colegios', 'el polideportivo', 'el mercado de abastos', 'la plaza del barrio', 'el centro de salud', 'el río', 'la wifi pública', 'la parada del autobús', 'el solar abandonado', 'el centro de mayores', 'la red de agua', 'los patios escolares', 'la radio', 'el huerto urbano', 'los bancos de la calle'];
    const CON = ['Salid a fotografiar todas las infraestructuras escondidas que sostienen {x}. ¿Cuáles nadie había visto?', '¿Bajo qué licencia están los planos, los horarios y los datos de {x}? ¿Se pueden consultar, copiar y modificar?', 'Inventad un lenguaje para hablar con {x}: ¿con fotos, con un mapa sonoro, con un fanzine?', '¿Qué apaños y cacharreos hacen ya las vecinas para que {x} funcione mejor? Documentad uno.'];
    const DESDE = ['Pasad una tarde en {x} y anotad las complicidades: guiños, turnos y reglas no escritas que permiten compartirlo.', 'Buscadle las cosquillas a {x}: ¿qué dato, cruzado con otro, haría chirriar su funcionamiento?', 'Haced un mapa de {x} que hoy no existe: de sus usos, de sus ausencias, de sus alegrías.', '¿Quién cuida de {x} sin que nadie se lo pida? ¿Cómo se podría reconocer ese cuidado?'];
    const COMO = ['¡Mutantes! ¿Y si el barrio entero fuera {x}?', 'Sentad a la mesa a {x} con {y}. ¿Qué podrían hacer juntos?', 'Mudad el problema de sitio: ¿qué pasaría si {x} saliera a la calle?', 'Diseñad una infraestructura para hacernos cargo de {x}: ¿quién se junta, dónde, con qué datos?'];
    const S = store.get('volar', { x: INF[0], a: 0, b: 0, c: 0, y: INF[1] });
    el.innerHTML = `
      <h3>Cómo reclamar…</h3>
      <p class="help">La guía termina con dos sugerencias, las bibliotecas y los colegios, y deja la tercera abierta. Elegid (o escribid) una infraestructura de vuestro barrio y tirad los dados: saldrá un reto para pensar <em>con</em>, otro para pensar <em>desde</em> y otro para pensar <em>como</em> ella.</p>
      <div class="row"><label for="vx">Cómo reclamar</label><input type="text" id="vx" list="vlist" style="width:auto;flex:1;min-width:14rem"><datalist id="vlist">${INF.map(i => `<option value="${esc(i)}">`).join('')}</datalist><button class="btn" type="button" id="roll">🎲 Tirar los dados</button></div>
      <div class="dice" id="dice"></div>
      <div class="row" style="margin-top:1rem"><button class="btn ghost small" type="button" id="vprint">Imprimir estos retos</button><button class="btn ghost small" type="button" id="vcopy">Copiar</button></div>
      <h3 style="margin-top:2rem">Para no olvidar</h3>
      <ul>${C.juegos[6].sub[2].list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    const fill = s => s.replace('{x}', S.x).replace('{y}', S.y);
    const txt = () => `Cómo reclamar ${S.x}\n\nPensar con: ${fill(CON[S.a])}\nPensar desde: ${fill(DESDE[S.b])}\nPensar como: ${fill(COMO[S.c])}\n`;
    const draw = () => {
      $('#vx', el).value = S.x;
      $('#dice', el).innerHTML = `<div><h4>I. Pensar con</h4><p>${esc(fill(CON[S.a]))}</p></div><div><h4>II. Pensar desde</h4><p>${esc(fill(DESDE[S.b]))}</p></div><div><h4>III. Pensar como</h4><p>${esc(fill(COMO[S.c]))}</p></div>`;
      store.set('volar', S);
    };
    const rnd = n => Math.floor(Math.random() * n);
    $('#roll', el).addEventListener('click', () => { S.a = rnd(CON.length); S.b = rnd(DESDE.length); S.c = rnd(COMO.length); do { S.y = INF[rnd(INF.length)]; } while (S.y === S.x); draw(); });
    $('#vx', el).addEventListener('input', e => { S.x = e.target.value || '…'; $('#dice', el) && draw(); $('#vx', el).value = e.target.value; });
    $('#vcopy', el).addEventListener('click', () => copy(txt()));
    $('#vprint', el).addEventListener('click', () => {
      const w = window.open('', '_blank'); if (!w) { toast('Permite las ventanas emergentes para imprimir'); return; }
      w.document.write(`<!doctype html><meta charset="utf-8"><title>Cómo reclamar ${esc(S.x)}</title><body style="font-family:Georgia,serif;max-width:40rem;margin:2rem auto;line-height:1.5"><h1 style="font-family:Impact,sans-serif;text-transform:uppercase">Cómo reclamar ${esc(S.x)}</h1>${['I. Pensar con', 'II. Pensar desde', 'III. Pensar como'].map((h, k) => `<h2 style="font-family:Impact,sans-serif;color:#b5242a;text-transform:uppercase">${h}</h2><p>${esc(fill([CON[S.a], DESDE[S.b], COMO[S.c]][k]))}</p>${'<div style="border-bottom:1px solid #999;height:1cm"></div>'.repeat(4)}`).join('')}<p style="font-size:.8rem;color:#666">Reclamar las infraestructuras · La Aventura de Aprender</p></body>`);
      w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
    });
    draw();
  };


  // ---------------------------------------------------------------- aprender: lecturas, referencias y recursos
  const KIND1 = { texto: 'Texto', visual: 'Imagen', herramienta: 'Herramienta', proyecto: 'Proyecto', guia: 'Guía', dato: 'Datos' };
  const KIND = { texto: 'Textos', proyecto: 'Proyectos', visual: 'Visuales', guia: 'Guías', herramienta: 'Herramientas', dato: 'Datos' };
  const lecturas = () => C.recursos.filter(r => !r.id.startsWith('img-'));
  const temaColor = id => partOf(id) || (recoOf(id) || RECO[0]).c;

  function aprBand(cur) {
    const n = k => lecturas().filter(r => r.kind === k).length;
    return `<section class="band aprender"><div class="wrap band-grid deco">
      <div>
      <h1>Seguir aprendiendo</h1>
      <p class="lead">En esta sección os proponemos lecturas adicionales, referencias y recursos con los que seguir aprendiendo sobre infraestructuras, derechos y comunes urbanos.</p>
      <nav class="apr-tabs" aria-label="Aprender">
        <a href="#aprender"${cur === 'recursos' ? ' aria-current="page"' : ''}>Lecturas, proyectos y herramientas <span>${lecturas().length}</span></a>
        <a href="#aprender/imagenes"${cur === 'imagenes' ? ' aria-current="page"' : ''}>Las imágenes del libro <span>${C.images.length}</span></a>
      </nav>
      </div>
      <nav class="estante" aria-label="Recursos por tipo">${Object.entries(KIND).map(([k, t], i) => `<a href="#aprender/${k}" class="lomo k-${k}" style="--h:${[92, 78, 86, 70, 96, 82][i]}%;--t:${[0, -3, 2, 0, -2, 4][i]}deg"><span>${t}</span><b>${n(k)}</b></a>`).join('')}</nav>
    </div></section>`;
  }
  let aprF = null;
  V.aprender = arg => {
    const f = { origin: 'todos', kind: 'todos', q: '', tema: null };
    if (arg && BY.tema[arg]) f.tema = arg; else if (arg && KIND[arg]) f.kind = arg; else if (arg === 'nuevo' || arg === 'libro') f.origin = arg;
    Object.assign(f, (history.state || {}).apr); aprF = f; // al volver atrás se recuperan los filtros de esa visita
    return `
    ${aprBand('recursos')}
    <div class="wrap apr">
      ${f.tema ? `<p class="apr-tema ui">Solo los recursos del capítulo ${BY.tema[f.tema].num}, <b>${esc(BY.tema[f.tema].title)}</b>. <a href="#aprender">Ver todos</a></p>` : ''}
      <div class="filtros ui">
        <div class="seg kinds" data-f="kind" role="group" aria-label="Tipo de recurso"><button type="button" data-v="todos">Todo</button>${Object.entries(KIND).map(([k, n]) => `<button type="button" data-v="${k}" class="k-${k}">${n}</button>`).join('')}</div>
        <div class="seg" data-f="origin" role="group" aria-label="Procedencia"><button type="button" data-v="todos">Todos</button><button type="button" data-v="libro">Los del libro</button><button type="button" data-v="nuevo">Nuevos</button></div>
        <input type="search" id="fq" placeholder="Buscar por título, autoría o descripción" aria-label="Buscar recursos" value="${esc(f.q)}">
      </div>
      <p class="count ui" id="rcount" aria-live="polite"></p>
      <div id="rlist"></div>
    </div>`;
  };
  function mountAprender(f) {
    const box = $('#rlist'); if (!box) return;
    const all = lecturas();
    const sync = first => {
      if (!first) try { history.replaceState({ ...(history.state || {}), apr: { ...f } }, ''); } catch (e) { /* demasiados cambios seguidos */ }
      $$('.filtros [data-f]').forEach(row => $$('button', row).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === f[row.dataset.f]))));
      const q = plain(f.q);
      const items = all.filter(r => (f.origin === 'todos' || r.origin === f.origin) && (f.kind === 'todos' || r.kind === f.kind) && (!f.tema || r.temas.includes(f.tema)) && (!q || plain(`${r.title} ${r.by} ${r.desc}`).includes(q)));
      $('#rcount').textContent = `${items.length} recurso${items.length === 1 ? '' : 's'}`;
      const groups = (f.tema ? [BY.tema[f.tema]] : C.temas).map(t => [t, items.filter(r => (f.tema ? f.tema : r.temas[0]) === t.id)]);
      const rest = f.tema ? [] : items.filter(r => !r.temas.length);
      const sortR = l => l.sort((a, b) => (b.pin || 0) - (a.pin || 0) || (a.origin === b.origin ? 0 : a.origin === 'nuevo' ? 1 : -1) || (a.page || 99) - (b.page || 99));
      box.innerHTML = groups.filter(g => g[1].length).map(([t, l]) => `
        <section class="rgroup ${temaColor(t.id)}"><h2><span class="rg-n">${t.num}</span><a href="#capitulo-${t.id}">${esc(t.title)}</a></h2><ul class="rcards">${sortR(l).map(rcard).join('')}</ul></section>`).join('')
        + (rest.length ? `<section class="rgroup"><h2>Generales</h2><ul class="rcards">${sortR(rest).map(rcard).join('')}</ul></section>` : '')
        || '<p class="muted">Ningún recurso coincide con estos filtros.</p>';
    };
    $$('.filtros [data-f]').forEach(row => row.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; f[row.dataset.f] = b.dataset.v; sync(); }));
    $('#fq').addEventListener('input', e => { f.q = e.target.value; sync(); });
    sync(true);
  }
  function rcard(r) {
    return `<li class="rc k-${r.kind}">
      <p class="rc-top ui"><span class="rc-kind">${KIND1[r.kind]}</span>${r.origin === 'nuevo' ? '<span class="rc-new">¡nuevo!</span>' : `<span class="rc-src">En el libro${r.page ? ', pág. ' + r.page : ''}</span>`}</p>
      <h3>${r.url ? ext(r.url, esc(r.title)) : esc(r.title)}</h3>
      ${r.by || r.year ? `<p class="rc-by ui">${esc(r.by || '')}${r.by && r.year ? ' · ' : ''}${r.year || ''}</p>` : ''}
      <p class="rc-desc">${esc(r.desc)}</p>
      ${(r.alt || []).length ? `<p class="rc-alt ui">${r.alt.map(a => ext(a[1], esc(a[0]))).join(' · ')}</p>` : ''}
      ${lazo('rec', r.id)}
    </li>`;
  }
  V.imagenes = () => `
    ${aprBand('imagenes')}
    <div class="wrap apr">
      <p class="muro-intro hand">Pulsa una imagen para verla en grande. Cada una conserva la licencia de su autora o autor.</p>
      <ul class="muro">${C.images.map((i, k) => `
        <li style="--r:${TILT[k % TILT.length]}deg"><figure><button type="button" data-zoom="${i.id}" aria-label="Ampliar: ${esc(i.title)}"><img src="${i.img}" loading="lazy" alt="${esc(i.alt)}"></button>
        <figcaption><b>${esc(i.title)}</b><span>${esc(i.by || '')}${i.lic ? ' · ' + esc(i.lic) : ''}</span>${i.src ? ext(i.src, 'Original') : ''}</figcaption></figure></li>`).join('')}
      </ul>
    </div>`;

  // ---------------------------------------------------------------- el libro
  V.libro = () => {
    const m = C.meta, u = (m.serie.match(/\((https?:[^)\s]+)\)/) || [])[1];
    let serie = md(m.serie.replace(/\s*\(https?:[^)\s]+\)\s*$/, ''));
    if (u) serie = serie.replace('colección sobre Ciencia Ciudadana', `<a href="${u}" target="_blank" rel="noopener">colección sobre Ciencia Ciudadana</a>`);
    return `
    <section class="libro-page"><div class="wrap">
      <h1 class="visually-hidden">El libro</h1>
      <div class="libro-grid">
        <div class="libro-cover">
          <a href="#visor-1" class="book3d" aria-label="Abrir el libro en el visor"><img src="${pageSrc(1)}" width="${PAGE_W}" height="${PAGE_H}" alt="Cubierta de Reclamar las infraestructuras"></a>
          <div class="row"><a class="btn" href="#visor-1">Abrir el visor</a><a class="btn ghost" href="${m.pdf}">Descargar el PDF</a></div>
        </div>
        <div class="libro-text">
          <p class="serie">${serie}.</p>
          <p class="bio">${esc(m.bio)}</p>
        </div>
      </div>
      <div class="libro-cards">
        <section class="lc"><h2>Cómo citar</h2><p id="cite">${md(m.cite)}</p><button class="btn small" type="button" id="citeBtn">Copiar la cita</button></section>
        <section class="lc"><h2>Licencia</h2><p>Creative Commons <a href="${m.license_url}" target="_blank" rel="noopener">${m.license}</a> (Reconocimiento – CompartirIgual): se puede copiar, redistribuir y transformar reconociendo la autoría y usando la misma licencia. Las imágenes conservan la licencia de sus autoras y autores (<a href="#aprender/imagenes">ver créditos</a>).</p><p class="muted ui small">${esc(m.license_note)}</p></section>
        <section class="lc"><h2>Esta edición web</h2><p>Recoge el texto íntegro del libro, sus imágenes con sus créditos y una selección de recursos puesta al día. Lo que hagáis en los juegos se guarda solo en vuestro navegador.</p></section>
      </div>
    </div></section>`;
  };

  // ---------------------------------------------------------------- visor: el libro impreso, página a página
  V.visor = () => {
    const secs = []; let prev = '';
    C.pages.forEach(p => {
      const key = p.sec ? p.sec.join(':') : p.label; if (key === prev) return; prev = key;
      secs.push([p.n, p.sec ? (p.sec[0] === 'tema' ? BY.tema[p.sec[1]].title : `Juego ${BY.juego[p.sec[1]].num}. ${BY.juego[p.sec[1]].title}`) : p.label]);
    });
    return `
    <section class="visor" id="visor" aria-label="Visor del libro">
      <h1 class="visually-hidden">El libro, página a página</h1>
      <div class="v-top ui">
        <a class="v-back" href="#libro">← El libro</a>
        <select id="vSec" aria-label="Ir a una parte del libro">${secs.map(([n, t]) => `<option value="${n}">${esc(t)}</option>`).join('')}</select>
        <span class="v-actions"><button class="v-btn" id="vZoom" type="button" title="Ampliar">Ampliar</button><a class="v-btn" href="${C.meta.pdf}" title="Descargar el PDF">PDF</a><button class="v-btn" id="vFull" type="button" title="Pantalla completa" aria-label="Pantalla completa">⛶</button></span>
      </div>
      <div class="v-stage" id="vStage">
        <button class="v-nav prev" id="vPrev" type="button" aria-label="Página anterior">‹</button>
        <div class="v-book" id="vBook"></div>
        <button class="v-nav next" id="vNext" type="button" aria-label="Página siguiente">›</button>
      </div>
      <div class="v-bar ui">
        <input type="range" id="vRange" min="1" max="${C.pages.length}" value="1" aria-label="Página">
        <span class="v-where" id="vWhere" aria-live="polite"></span>
        <button class="v-btn" id="vThumbs" type="button" aria-expanded="false">Todas las páginas</button>
      </div>
      <p class="v-link ui" id="vLink"></p>
      <nav class="v-thumbs" id="vThumbsBox" hidden aria-label="Todas las páginas">${C.pages.map(p => `<button type="button" data-n="${p.n}"><img src="${pageSrc(p.n)}" loading="lazy" alt="">${p.n}</button>`).join('')}</nav>
    </section>`;
  };
  function mountVisor(n0) {
    const N = C.pages.length, book = $('#vBook'), stage = $('#vStage'), range_ = $('#vRange'), sel = $('#vSec');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let single = false, sp = [1], busy = false;
    const spreadOf = n => { n = Math.min(Math.max(+n || 1, 1), N); return single ? [n] : n === 1 ? [1] : n % 2 === 0 ? (n < N ? [n, n + 1] : [n]) : [n - 1, n]; };
    const pg = n => n ? `<img src="${pageSrc(n)}" width="${PAGE_W}" height="${PAGE_H}" alt="Página ${n} del libro" draggable="false">` : '';
    const slots = s => single ? [null, s[0]] : s[0] === 1 ? [null, 1] : [s[0], s[1] || null];
    function paint(s) {
      const [l, r] = slots(s);
      book.innerHTML = `<div class="pg l" data-n="${l || ''}">${pg(l)}</div><div class="pg r" data-n="${r || ''}">${pg(r)}</div>`;
      book.classList.toggle('cover', !single && s[0] === 1);
    }
    function ui() {
      const a = sp[0], b = sp[sp.length - 1];
      range_.value = a;
      $('#vWhere').textContent = a === 1 ? `Cubierta · de ${N}` : `${a === b ? 'Pág. ' + a : `Págs. ${a}–${b}`} de ${N}`;
      let o = sel.options[0]; [...sel.options].forEach(x => { if (+x.value <= b) o = x; }); sel.value = o.value;
      const sec = (C.pages[b - 1].sec || C.pages[a - 1].sec);
      $('#vLink').innerHTML = sec ? (sec[0] === 'tema' ? `<a href="#capitulo-${sec[1]}">Leer en la web: ${esc(BY.tema[sec[1]].title)} →</a>` : `<a href="#juego-${sec[1]}">Ir al juego: ${esc(BY.juego[sec[1]].title)} →</a>`) : '';
      $('#vPrev').disabled = a <= 1; $('#vNext').disabled = b >= N;
      $$('#vThumbsBox button').forEach(t => t.toggleAttribute('aria-current', sp.includes(+t.dataset.n)));
      cxSet(...(sec || ['todo', '']));
      history.replaceState(null, '', '#visor-' + a);
    }
    function layout() {
      single = stage.clientWidth < 760;
      const pad = single ? 8 : 56, W = stage.clientWidth - pad * 2, H = stage.clientHeight - 16, r = PAGE_W / PAGE_H;
      const pw = Math.max(120, Math.min(single ? W : W / 2, H * r));
      book.style.setProperty('--pw', pw.toFixed(1) + 'px'); book.style.setProperty('--ph', (pw / r).toFixed(1) + 'px');
      book.classList.toggle('single', single);
      sp = spreadOf(sp[0]); paint(sp); ui();
    }
    function go(n, animate = true) {
      if (busy) return;
      const to = spreadOf(n); if (to[0] === sp[0]) return;
      const dir = to[0] > sp[0] ? 1 : -1, from = sp; sp = to;
      if (!animate || reduce) { paint(to); ui(); return; }
      if (single) {
        paint(to); const im = $('.pg.r', book); im.classList.add(dir > 0 ? 'in-r' : 'in-l'); ui(); return;
      }
      busy = true;
      const [fl, fr] = slots(from), [tl, tr] = slots(to);
      const leaf = document.createElement('div');
      leaf.className = 'leaf ' + (dir > 0 ? 'fwd' : 'back');
      leaf.innerHTML = `<div class="face front">${pg(dir > 0 ? fr : fl)}</div><div class="face backf" hidden>${pg(dir > 0 ? tl : tr)}</div>`;
      if (dir > 0) { $('.pg.r', book).innerHTML = pg(tr); } else { $('.pg.l', book).innerHTML = pg(tl); }
      book.classList.toggle('cover', to[0] === 1);
      book.appendChild(leaf);
      // la hoja gira en dos mitades: al llegar al canto se muestra su reverso
      const sg = dir > 0 ? -1 : 1, T = 360;
      const done = () => { if (!leaf.isConnected) return; paint(to); busy = false; };
      leaf.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${90 * sg}deg)` }], { duration: T, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
        $('.front', leaf).hidden = true; $('.backf', leaf).hidden = false;
        leaf.animate([{ transform: `rotateY(${90 * sg}deg)` }, { transform: `rotateY(${180 * sg}deg)` }], { duration: T, easing: 'ease-out', fill: 'forwards' }).onfinish = done;
      };
      setTimeout(done, T * 2 + 400);
      ui();
    }
    const next = () => go(sp[sp.length - 1] + 1), prev = () => go(sp[0] === 2 || single ? sp[0] - 1 : sp[0] - 2);
    $('#vNext').addEventListener('click', next); $('#vPrev').addEventListener('click', prev);
    book.addEventListener('click', e => { const p = e.target.closest('.pg'); if (!p || single) return; p.classList.contains('r') ? next() : prev(); });
    range_.addEventListener('input', () => go(+range_.value, false));
    sel.addEventListener('change', () => go(+sel.value, false));
    $('#vThumbs').addEventListener('click', e => { const box = $('#vThumbsBox'); box.hidden = !box.hidden; e.currentTarget.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
    $('#vThumbsBox').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { go(+b.dataset.n, false); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
    $('#vFull').addEventListener('click', () => { const v = $('#visor'); if (document.fullscreenElement) document.exitFullscreen(); else if (v.requestFullscreen) v.requestFullscreen(); });
    $('#vZoom').addEventListener('click', () => {
      const z = document.createElement('div'); z.className = 'v-zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Página ampliada');
      z.innerHTML = `<button type="button" aria-label="Cerrar">×</button>${sp.map(pg).join('')}`;
      const close = () => { z.remove(); document.removeEventListener('keydown', k); };
      const k = ev => { if (ev.key === 'Escape') close(); };
      z.addEventListener('click', ev => { if (ev.target === z || ev.target.tagName === 'BUTTON') close(); });
      document.addEventListener('keydown', k); document.body.appendChild(z); $('button', z).focus();
    });
    let x0 = null;
    stage.addEventListener('pointerdown', e => { x0 = e.clientX; });
    stage.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) (dx < 0 ? next : prev)(); });
    const key = e => {
      if (e.target.closest('input,textarea,select') || $('.v-zoom')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); next(); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev(); }
      if (e.key === 'Home') go(1, false); if (e.key === 'End') go(N, false);
    };
    let t = null; const rs = () => { clearTimeout(t); t = setTimeout(layout, 120); };
    document.addEventListener('keydown', key); window.addEventListener('resize', rs); document.addEventListener('fullscreenchange', rs);
    onLeave(() => { document.removeEventListener('keydown', key); window.removeEventListener('resize', rs); document.removeEventListener('fullscreenchange', rs); if (document.fullscreenElement) document.exitFullscreen(); });
    sp = [Math.min(Math.max(+n0 || 1, 1), N)];
    layout();
  }

  // ---------------------------------------------------------------- conexiones: qué enlaza con qué
  // Un nodo es ['tema'|'juego'|'rec'|'img'|'todo', id]. Las relaciones se deducen de content.json y de las notas al margen,
  // así que un recurso, una imagen o un juego nuevos quedan conectados sin tocar nada aquí.
  const uniq = a => [...new Set(a)];
  const deNotas = id => Object.values(NOTAS[id] || {}).flatMap(n => n.r || []);
  const lectsOf = (k, id) => k === 'juego' ? uniq([...BY.juego[id].recursos, ...deNotas(id)]) : uniq([...lecturas().filter(r => r.temas.includes(id)).map(r => r.id), ...deNotas(id)]);
  // De un juego a otro: los que continúan la misma pregunta
  const VECINOS = { 'sacar-a-la-luz': ['hablar', 'hacer-mapas'], hablar: ['buscar-las-cosquillas', 'sacar-a-la-luz'], complicidades: ['hacer-mapas', 'sacar-a-la-luz'], 'buscar-las-cosquillas': ['hacer-mapas', 'controversias', 'hablar'], 'hacer-mapas': ['buscar-las-cosquillas', 'controversias'], controversias: ['echar-a-volar', 'hacer-mapas', 'buscar-las-cosquillas'], 'echar-a-volar': ['hablar', 'controversias'] };
  // El epígrafe de cada conexión: para qué ir de una pieza (de) a otra (k, id). Si no hay uno propio del par, vale el de la pieza de destino
  const hilo = (de, k, id) => { const H = T.hilos; return (de && H.par[`${de}>${id}`]) || (k !== 'todo' && H[k][id]) || ''; };
  function enlaces(k, id) {
    const E = { caps: [], juegos: [], lecturas: [], imgs: [], pags: null, sub: false };
    if (k === 'tema') {
      const t = BY.tema[id];
      Object.assign(E, { juegos: t.juegos, lecturas: lectsOf(k, id), imgs: C.images.filter(i => t.pages.includes(i.page) || i.id === t.hero).map(i => i.id), pags: t.pages, sub: id === 'que-es' || id === 'pensar-como' });
      E.caps = recoOf(id).temas.filter(x => x !== id);
    } else if (k === 'juego') {
      const j = BY.juego[id];
      Object.assign(E, { caps: uniq([j.tema, ...C.temas.filter(t => t.id !== 'jugar-con' && t.juegos.includes(id)).map(t => t.id)]), juegos: VECINOS[id] || C.juegos.filter(x => x.part === j.part && x.id !== id).map(x => x.id), lecturas: lectsOf(k, id), imgs: j.imgs, pags: j.pages, sub: id === 'buscar-las-cosquillas' });
    } else if (k === 'rec') {
      const r = BY.rec[id];
      Object.assign(E, { caps: uniq([...r.temas, ...C.temas.filter(t => deNotas(t.id).includes(id)).map(t => t.id)]), juegos: C.juegos.filter(j => lectsOf('juego', j.id).includes(id)).map(j => j.id), imgs: BY.img[id] ? [id] : [], pags: r.page ? [r.page] : null });
    } else if (k === 'img') {
      const i = BY.img[id];
      Object.assign(E, { caps: C.temas.filter(t => t.pages.includes(i.page)).map(t => t.id), juegos: C.juegos.filter(j => j.imgs.includes(id)).map(j => j.id), lecturas: BY.rec[id] ? [id] : [], pags: [i.page] });
    } else Object.assign(E, { caps: C.temas.map(t => t.id), juegos: C.juegos.map(j => j.id), imgs: C.images.map(i => i.id), pags: [1, C.pages.length], sub: true });
    E.lecturas = E.lecturas.filter(x => BY.rec[x]);
    return E;
  }
  const nudo = (k, id, extra = '') => `data-nk="${k}" data-ni="${id}"${extra}`;
  const titulo = (k, id) => k === 'todo' ? T.cx.todo : (k === 'tema' ? BY.tema : k === 'juego' ? BY.juego : k === 'rec' ? BY.rec : BY.img)[id].title;
  const colorOf = (k, id) => k === 'tema' ? 'pensar' : k === 'juego' ? BY.juego[id].part : k === 'rec' ? 'aprender' : 'libro';
  const pieza = (k, id) => k === 'tema' ? `${T.cx.cap} ${BY.tema[id].num} · ${esc(titulo(k, id))}` : k === 'juego' ? `${T.cx.juego} ${BY.juego[id].num} · ${esc(titulo(k, id))}` : k === 'rec' ? `${esc(titulo(k, id))}${BY.rec[id].by ? `, ${esc(BY.rec[id].by)}` : ''}` : esc(titulo(k, id));
  const cuantas = E => E.caps.length + E.juegos.length + E.lecturas.length + E.imgs.length + (E.pags ? 1 : 0) + (E.sub ? 1 : 0);

  // Chips de conexión para fichas de recurso, imágenes ampliadas y el cajón de la portada: cada una abre el panel
  function lazo(k, id, solo) {
    const E = enlaces(k, id);
    if (solo) return `<button type="button" class="lazo-b" ${nudo(k, id)}>${ICO} ${T.cx.tab} <b>${cuantas(E)}</b></button>`;
    const L = [...E.caps.map(x => ['tema', x]), ...E.juegos.map(x => ['juego', x])]; if (!L.length) return '';
    return `<p class="lazo ui"><span>${k === 'rec' ? (E.juegos.length ? T.cx.sirve : T.cx.aparece) : T.cx.aparece}</span>${(k === 'rec' && E.juegos.length ? L.filter(x => x[0] === 'juego') : L).map(([a, b]) => `<button type="button" class="c-${colorOf(a, b)}" ${nudo(a, b)}>${esc(titulo(a, b))}</button>`).join('')}</p>`;
  }
  const ICO = '<svg class="cx-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6v7a5 5 0 0 0 5 5h5M6 10h10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="6" cy="5" r="3"/><circle cx="18" cy="10" r="3"/><circle cx="18" cy="18" r="3"/></svg>';
  // Al final de cada página: tres hilos con su epígrafe y la puerta al resto
  function tira(k, id) {
    const E = enlaces(k, id), c = T.cx, H = T.hilos;
    const L = [E.juegos.length && ['juego', E.juegos[0]], E.caps.length && ['tema', E.caps.find(x => T.hilos.par[`${id}>${x}`]) || E.caps[0]], E.lecturas.length && ['rec', E.lecturas[0]]].filter(Boolean);
    return `<nav class="tira no-print" aria-label="${c.tira}"><p class="hand">${c.tira}</p><div>${L.map(([a, b]) => { const dentro = `<b>${esc(hilo(id, a, b))}</b><small>${pieza(a, b)}</small>`, cl = `class="c-${colorOf(a, b)}"`; return a === 'rec' ? `<button type="button" ${cl} ${nudo(a, b)}>${dentro}</button>` : `<a ${cl} href="#${a === 'tema' ? 'capitulo' : 'juego'}-${b}${a === 'juego' ? '/actividad' : ''}">${dentro}</a>`; }).join('')}</div>
      <button type="button" class="tira-m ui" ${nudo(k, id)}>${ICO} ${H.todas} (${cuantas(E)})</button></nav>`;
  }

  let cxBox = null, cxTab = null, cxHere = null, cxTrail = [], cxFrom = null, cxRet = null, cxLeave = null;
  function cxBuild() {
    cxTab = document.createElement('button'); cxTab.type = 'button'; cxTab.className = 'cx-tab ui no-print'; cxTab.setAttribute('aria-expanded', 'false'); cxTab.setAttribute('aria-controls', 'cx');
    cxTab.addEventListener('click', () => cxBox.classList.contains('show') ? cxClose() : cxOpen(...cxHere));
    cxBox = document.createElement('aside'); cxBox.id = 'cx'; cxBox.className = 'cx no-print'; cxBox.hidden = true; cxBox.setAttribute('role', 'dialog'); cxBox.setAttribute('aria-label', T.cx.tab);
    document.body.append(cxTab, cxBox);
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-nk]'); if (!b) return; e.preventDefault();
      const lb = b.closest('.lightbox'); if (lb) $(':scope > button', lb).click();
      if (b.closest('#cx')) { cxTrail.push([b.dataset.nk, b.dataset.ni]); cxPaint(true); } else cxOpen(b.dataset.nk, b.dataset.ni, b.dataset.ng, b);
    });
    cxBox.addEventListener('click', e => {
      if (e.target.closest('.cx-x')) { cxClose(); return; }
      if (e.target.closest('.cx-back')) { cxTrail.pop(); cxPaint(true); return; }
      const a = e.target.closest('a[href^="#"]');
      if (a && a.getAttribute('href') !== location.hash) cxLeave = { h: location.hash || '#inicio', y: window.scrollY, t: document.title.split(' · ')[0] };
      if (a) cxClose(true);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && cxBox.classList.contains('show') && !$('.lightbox') && !$('.v-zoom')) cxClose(); });
  }
  function cxOpen(k, id, g, from) {
    cxFrom = from || document.activeElement; cxTrail = [[k, id]]; cxBox.hidden = false; cxPaint(true);
    requestAnimationFrame(() => cxBox.classList.add('show')); cxTab.setAttribute('aria-expanded', 'true'); document.body.classList.add('cx-on');
    if (g) { const s = $(`[data-g="${g}"]`, cxBox); if (s) s.scrollIntoView({ block: 'start' }); }
  }
  function cxClose(quiet) {
    if (!cxBox || cxBox.hidden) return;
    cxBox.classList.remove('show'); cxTab.setAttribute('aria-expanded', 'false'); document.body.classList.remove('cx-on');
    setTimeout(() => { if (!cxBox.classList.contains('show')) cxBox.hidden = true; }, 260);
    if (!quiet) { if (cxFrom && cxFrom.isConnected && cxFrom !== document.body) cxFrom.focus({ preventScroll: true }); else cxTab.focus({ preventScroll: true }); }
  }
  function cxPaint(focus) {
    const [k, id] = cxTrail[cxTrail.length - 1], c = T.cx, E = enlaces(k, id), prev = cxTrail[cxTrail.length - 2];
    const o = k === 'tema' ? BY.tema[id] : k === 'juego' ? BY.juego[id] : k === 'rec' ? BY.rec[id] : k === 'img' ? BY.img[id] : null;
    const here = cxHere && cxHere[0] === k && cxHere[1] === id && k !== 'todo';
    const kick = k === 'tema' ? `${c.cap} ${o.num}` : k === 'juego' ? `${c.juego} ${o.num}` : k === 'rec' ? KIND1[o.kind] : k === 'img' ? c.img : '';
    const text = k === 'tema' ? o.lead : k === 'juego' ? o.goal : k === 'rec' ? o.desc : k === 'img' ? [o.by, o.lic].filter(Boolean).join(', ') : c.todoT;
    const acts = k === 'tema' ? here && /^#cap/.test(location.hash) ? [] : [[`#capitulo-${id}`, c.leer]] : k === 'juego' ? [[`#juego-${id}/actividad`, c.jugar], [`#juego-${id}`, c.ficha], [`#juego-${id}/texto`, c.texto]] : [];
    const art = k === 'tema' || k === 'juego' ? plate(id, '', 2) : k === 'img' ? `<img class="cx-img" src="${o.img}" alt="${esc(o.alt)}" data-zoom="${id}">` : '';
    const row = (a, b, n) => { const h = hilo(id, a, b); return `<li><button type="button" class="cx-r c-${colorOf(a, b)}" ${nudo(a, b)}>${a === 'img' ? `<img src="${BY.img[b].img}" alt="" loading="lazy">` : `<span class="cx-n">${n || ''}</span>`}<span>${h ? `${esc(h)}<small>${pieza(a, b)}</small>` : pieza(a, b)}</span></button></li>`; };
    const grp = (g, body) => body ? `<section class="cx-g g-${g}" data-g="${g}"><h3>${T.hilos.grupos[g]}</h3>${body}</section>` : '';
    const rl = E.lecturas.map(x => row('rec', x));
    cxBox.innerHTML = `
      <div class="cx-top">${prev ? `<button type="button" class="cx-back ui">← ${c.volver} <b>${esc(titulo(...prev))}</b></button>` : `<span class="cx-lab ui">${ICO} ${c.tab}</span>`}<button type="button" class="cx-x" aria-label="${c.cerrar}">×</button></div>
      <header class="cx-h c-${k === 'todo' ? 'libro' : colorOf(k, id)}">${art}<p class="ui">${kick}${here ? ` · ${c.aqui}` : ''}</p><h2 tabindex="-1">${esc(titulo(k, id))}</h2>${prev && prev[0] !== 'todo' && hilo(prev[1], k, id) ? `<p class="cx-por">${esc(hilo(prev[1], k, id))}</p>` : ''}<p>${esc(text || '')}</p>
        ${acts.length || (o && o.url) ? `<div class="cx-a">${acts.map(([h, t], i) => `<a class="btn small${i ? ' ghost' : ''}" href="${h}">${t}</a>`).join('')}${k === 'rec' && o.url ? `<a class="btn small" href="${esc(o.url)}" target="_blank" rel="noopener">${c.abrir} ↗</a>` : ''}</div>` : ''}</header>
      ${cxTrail.length === 1 ? `<p class="cx-i hand">${c.intro}</p>` : ''}
      <div class="cx-net">
        ${grp('caps', E.caps.length && `<ul>${E.caps.map(x => row('tema', x, BY.tema[x].num)).join('')}</ul>`)}
        ${grp('juegos', E.juegos.length && `<ul>${E.juegos.map(x => row('juego', x, BY.juego[x].num)).join('')}</ul>`)}
        ${grp('lecturas', k === 'todo' ? `<p class="ui"><a href="#aprender">${c.todasLect} (${lecturas().length})</a></p>` : rl.length && `<ul>${rl.slice(0, 4).join('')}</ul>${rl.length > 4 ? `<details><summary class="ui">${c.mas} ${rl.length - 4}</summary><ul>${rl.slice(4).join('')}</ul></details>` : ''}`)}
        ${grp('imgs', E.imgs.length && (k === 'todo' ? `<div class="cx-ims">${E.imgs.map(x => `<button type="button" ${nudo('img', x)} aria-label="${esc(BY.img[x].title)}" title="${esc(BY.img[x].title)}"><img src="${BY.img[x].img}" alt="" loading="lazy"></button>`).join('')}</div>` : `<ul>${E.imgs.map(x => row('img', x)).join('')}</ul>`))}
        ${grp('pags', E.pags && `<a class="cx-pg" href="#visor-${E.pags[0]}"><img src="${pageSrc(E.pags[0])}" alt="" loading="lazy"><span class="ui"><b>${range(E.pags)}</b>${c.visor} →</span></a>`)}
        ${E.sub ? `<section class="cx-g g-sub"><p class="ui"><a href="#subsuelo">${c.subsuelo} ↓</a></p></section>` : ''}
      </div>`;
    cxBox.scrollTop = 0;
    if (focus) $('h2', cxBox).focus({ preventScroll: true });
  }
  // La página (o la doble página del visor) en la que se está
  function cxSet(k, id) {
    const same = cxHere && cxHere[0] === k && cxHere[1] === id; cxHere = [k, id];
    cxTab.innerHTML = `${ICO} <span>${T.cx.tab}</span>${k === 'todo' ? '' : ` <b>${cuantas(enlaces(k, id))}</b>`}`;
    if (!same && cxBox.classList.contains('show') && cxTrail.length === 1) { cxTrail = [cxHere]; cxPaint(); }
  }
  function cxRoute(h) {
    if (!cxBox) cxBuild();
    ensureSx(); cxClose(true);
    const m = h.match(/^(capitulo|juego)-([^/]+)/);
    if (m && m[1] === 'capitulo' && BY.tema[m[2]]) cxSet('tema', m[2]);
    else if (m && m[1] === 'juego' && BY.juego[m[2]]) cxSet('juego', m[2]);
    else if (h === 'subsuelo') cxSet('juego', 'buscar-las-cosquillas');
    else cxSet('todo', '');
    // Si se llegó desde el panel, ofrecer la vuelta al punto de lectura
    if (cxRet) { cxRet.remove(); cxRet = null; }
    const L = cxLeave; cxLeave = null;
    if (L && L.h !== '#' + h) {
      cxRet = document.createElement('p'); cxRet.className = 'cx-ret ui no-print';
      cxRet.innerHTML = `<a href="${esc(L.h)}">← ${T.cx.regreso} <b>${esc(L.t)}</b></a><button type="button" aria-label="${T.cx.quitar}">×</button>`;
      $('a', cxRet).addEventListener('click', e => { e.preventDefault(); location.hash = L.h; window.addEventListener('hashchange', () => setTimeout(() => window.scrollTo(0, L.y), 60), { once: true }); });
      $('button', cxRet).addEventListener('click', () => { cxRet.remove(); cxRet = null; });
      document.body.append(cxRet);
    }
  }

  V.notfound = () => `<section class="page"><div class="wrap narrow"><h1>Página no encontrada</h1><p><a href="#inicio">Volver al inicio</a></p></div></section>`;

  // ---------------------------------------------------------------- router
  // Rutas de los borradores anteriores redirigen a las nuevas.
  const LEGACY = [
    [/^(temas|leer)$/, () => 'pensar'], [/^tema-(.+)$/, m => 'capitulo-' + m[1]],
    [/^(?:leer|pagina)-(\d+)$/, m => 'visor-' + m[1]],
    [/^recursos$/, () => 'aprender'], [/^recursos\/imagenes$/, () => 'aprender/imagenes'],
    [/^recursos\/lecturas(?:\/(.+))?$/, m => 'aprender' + (m[1] ? '/' + m[1] : '')], [/^recursos\/(.+)$/, m => 'aprender/' + m[1]]
  ];
  let leaving = [];
  const onLeave = f => leaving.push(f);
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-go]'); if (!a) return;
    const t = document.getElementById(a.dataset.go); if (!t) return;
    e.preventDefault(); t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  function route() {
    let h = decodeURIComponent(location.hash.slice(1)) || 'inicio';
    for (const [re, to] of LEGACY) { const m = h.match(re); if (m) { location.replace('#' + to(m)); return; } }
    leaving.forEach(f => f()); leaving = [];
    let html, nav = h.split(/[-/]/)[0], after = null, m;
    if (h === 'inicio') { html = V.inicio(); after = mountInicio; }
    else if (h === 'subsuelo') { html = V.subsuelo(); after = mountSubsuelo; nav = 'pensar'; }
    else if (h === 'pensar') html = V.pensar();
    else if ((m = h.match(/^capitulo-(.+)$/))) { html = V.capitulo(m[1]); nav = 'pensar'; }
    else if (h === 'jugar') html = V.jugar();
    else if ((m = h.match(/^juego-([^/]+)(?:\/(actividad|texto))?$/))) { html = V.juego(m[1], m[2]); nav = 'jugar'; if (BY.juego[m[1]]) after = () => mountJuego(BY.juego[m[1]], m[2]); }
    else if (h === 'aprender/imagenes') html = V.imagenes();
    else if ((m = h.match(/^aprender(?:\/(.+))?$/))) { html = V.aprender(m[1]); nav = 'aprender'; after = () => mountAprender(aprF); }
    else if (h === 'libro') { html = V.libro(); after = () => $('#citeBtn').addEventListener('click', () => copy($('#cite').textContent)); }
    else if ((m = h.match(/^visor-(\d+)$/)) || h === 'visor') { const n = m ? m[1] : 1; html = V.visor(); nav = 'libro'; after = () => mountVisor(n); }
    else html = V.notfound();
    main.innerHTML = html;
    document.body.dataset.view = h.split(/[-/]/)[0];
    $$('.modes a').forEach(a => { if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const t = $('h1', main); document.title = (t && h !== 'inicio' ? t.textContent + ' · ' : '') + 'Reclamar las infraestructuras';
    window.scrollTo(0, 0);
    cxRoute(h);
    if (after) after();
  }

  Promise.all(['content.json', 'interfaz.json'].map(f => fetch(f).then(r => r.json()))).then(([data, textos]) => {
    C = data; T = textos;
    C.temas.forEach(t => BY.tema[t.id] = t);
    C.juegos.forEach(j => BY.juego[j.id] = j);
    C.images.forEach(i => BY.img[i.id] = i);
    C.recursos.forEach(r => BY.rec[r.id] = r);
    route(); window.addEventListener('hashchange', route);
  }).catch(() => { main.innerHTML = '<div class="wrap" style="padding-block:4rem"><p>No se ha podido cargar el contenido. Si has abierto el archivo directamente, sírvelo con un servidor web (por ejemplo, <code>python3 -m http.server</code>).</p></div>'; });
})();

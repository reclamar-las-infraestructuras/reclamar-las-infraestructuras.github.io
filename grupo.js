/* Reclamar las infraestructuras · jugar en grupo
   La cuadrilla (nombres y clave), las cartas secretas, el observatorio de la cancha y la puesta en común del paseo.
   No hay servidor: el reparto sale de la clave, así que varios móviles con la misma clave y el mismo número de
   personas ven las mismas cartas. Los textos están en interfaz.json e interfaz.en.json. */
window.RI_GRUPO = (h) => {
  'use strict';
  const { $, $$, esc, store, T, reduce } = h;
  const t = T.act.grupo, MIN = 2, MAX = 8;
  const put = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k] != null ? o[k] : m);
  const nueva = () => String(100 + Math.floor(Math.random() * 900));
  const leer = () => { const g = store.get('grupo', null) || {}; return { n: Math.max(MIN, Math.min(MAX, g.n || 4)), nombres: g.nombres || [], clave: g.clave || nueva() }; };
  const nombre = (g, i) => (g.nombres[i] || '').trim() || put(t.persona, { n: i + 1 });

  // Azar repetible: la misma semilla da siempre el mismo reparto
  const azar = txt => { let a = 2166136261; for (const c of txt) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; };

  // Una pantalla que se pasa de mano en mano: primero avisa de quién es, luego enseña
  const secreto = (quien, titulo, html, alAbrir) => {
    const d = document.createElement('dialog'); d.className = 'carta-s';
    d.setAttribute('aria-label', put(t.para, { p: quien }));
    d.innerHTML = `<p class="hand">${esc(put(t.pasa, { p: quien }))}</p><p>${esc(t.nadie)}</p><div class="row"><button class="btn" type="button" data-ver>${esc(titulo || t.ver)}</button><button class="btn ghost" type="button" data-no>${esc(t.cerrar)}</button></div>`;
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    $('[data-no]', d).addEventListener('click', () => d.close());
    $('[data-ver]', d).addEventListener('click', () => {
      d.innerHTML = `<p class="ui carta-q">${esc(put(t.para, { p: quien }))}</p><div class="carta-b">${html}</div><button class="btn" type="button" data-no>${esc(t.tapar)}</button>`;
      $('[data-no]', d).addEventListener('click', () => d.close());
      if (alAbrir) alAbrir(d); else $('[data-no]', d).focus();
    });
    d.showModal();
  };

  // Panel de la cuadrilla. Devuelve lo que cada juego necesita saber del grupo
  const panel = (el, id, reiniciar) => {
    const S = leer(); store.set('grupo', S);
    const G = {
      n: S.n, name: i => nombre(S, i), names: () => Array.from({ length: S.n }, (_, i) => nombre(S, i)), secreto, redraw: null,
      shuffle: l => { const r = azar(`${id}-${S.clave}-${S.n}`), a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
      cartas: f => {
        $('.gr-cartas', el).hidden = false;
        const pinta = () => { $('.gr-c', el).innerHTML = G.names().map((p, i) => `<button type="button" data-i="${i}"><span>${esc(p)}</span></button>`).join(''); };
        G.pinta = pinta; pinta();
        $('.gr-c', el).addEventListener('click', e => { const b = e.target.closest('button'); if (b) secreto(G.name(+b.dataset.i), '', f(+b.dataset.i)); });
      }
    };
    el.innerHTML = `<div class="gr">
      <div class="gr-h"><h3>${t.titulo}</h3><div class="gr-n" role="group" aria-label="${esc(t.cuantas)}"><button type="button" data-d="-1" aria-label="${esc(t.menos)}">−</button><b>${put(t.sois, { n: S.n })}</b><button type="button" data-d="1" aria-label="${esc(t.mas)}">+</button></div></div>
      <div class="gr-p">${Array.from({ length: S.n }, (_, i) => `<input type="text" maxlength="14" data-n="${i}" value="${esc(S.nombres[i] || '')}" placeholder="${esc(put(t.persona, { n: i + 1 }))}" aria-label="${esc(put(t.nombre, { n: i + 1 }))}">`).join('')}</div>
      <div class="gr-cartas" hidden><h3>${t.cartas}</h3><div class="gr-c"></div>
        <details class="gr-m"><summary>${t.moviles}</summary><p>${t.movilesT}</p><label class="ui">${t.clave} <input type="text" id="grK" inputmode="numeric" maxlength="6" value="${esc(S.clave)}"></label></details></div></div>`;
    $('.gr-n', el).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const n = Math.max(MIN, Math.min(MAX, S.n + +b.dataset.d)); if (n === S.n) return; S.n = n; store.set('grupo', S); reiniciar(`[data-d="${b.dataset.d}"]`); });
    $$('[data-n]', el).forEach(i => i.addEventListener('input', () => { S.nombres[i.dataset.n] = i.value; store.set('grupo', S); if (G.pinta) G.pinta(); if (G.redraw) G.redraw(); }));
    $('#grK', el).addEventListener('change', e => { S.clave = e.target.value.trim() || nueva(); store.set('grupo', S); reiniciar('.gr-m summary', true); });
    return G;
  };

  // ---------------------------------------------------------------- 3 en grupo. El observatorio de la cancha
  // Como en la guía: cada persona mira una sola cosa y solo juntando las miradas se entiende la pista.
  const observatorio = (el, G) => {
    const c = T.cancha, o = c.g, W = 840, H = 460, DUR = 40, COL = ['#c73a27', '#2f6fa6', '#f2b233'], TR = ['rojo', 'azul', 'amarillo', 'senal', 'vacia'];
    const tareas = Array.from({ length: Math.max(5, G.n) }, (_, k) => ({ k: TR[k % 5], p: k % G.n }));
    el.innerHTML = `<ul class="ob-t">${tareas.map((x, i) => `<li data-i="${i}" class="${x.k}"><b></b><span>${esc(o.tareas[x.k])}</span></li>`).join('')}</ul>
      <div class="cn-wrap"><canvas class="cn" width="${W}" height="${H}" role="img" aria-label="${esc(o.area)}"></canvas></div>
      <div class="jg-bar"><button class="btn" type="button" id="obB">${o.empezar}</button><p class="jg-msg" id="obS" role="status">${o.antes}</p></div>
      <form class="ob-f" id="obF" hidden><h4>${o.apuntad}</h4><div class="ob-i">${tareas.map((x, i) => `<label><b data-i="${i}"></b><span>${esc(o.cortas[x.k])}</span><input type="number" inputmode="numeric" min="${x.k === 'vacia' ? 1 : 0}" max="${x.k === 'vacia' ? 8 : 99}" required name="r${i}"><small></small></label>`).join('')}</div><button class="btn" type="submit">${o.juntar}</button></form>`;
    const cv = $('canvas', el), g = cv.getContext('2d');
    const names = () => { $$('[data-i]', el).forEach(n => { const b = n.tagName === 'LI' ? $('b', n) : n; b.textContent = G.name(tareas[n.dataset.i].p); }); };
    G.redraw = names; names();
    const rnd = n => Math.random() * n, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), reg = p => Math.min(3, Math.floor(p.x / (W / 4))) + (p.y > H / 2 ? 4 : 0);
    let rest, mates, balls, ocup, real, time, on = false, last = 0, evita = 0, fin = false, trazo;
    const spot = () => { let p; do { p = { x: 34 + rnd(W - 68), y: 34 + rnd(H - 68) }; } while (reg(p) === evita); return p; };
    const reset = () => {
      evita = Math.floor(rnd(8)); rest = []; COL.forEach((col, k) => { for (let i = 0; i < 4; i++) rest.push({ ...spot(), k, col, go: spot(), v: 60 + rnd(45) }); });
      mates = [0, 1].map(() => ({ ...spot(), go: spot(), v: 50, s: 0 }));
      const ritmo = [1.5, 2.1, 2.9].sort(() => Math.random() - .5); balls = COL.map((_, k) => ({ k, from: k * 4, to: k * 4 + 1, f: 0, d: ritmo[k] }));
      ocup = Array(8).fill(0); real = { rojo: 0, azul: 0, amarillo: 0, senal: 0 }; trazo = rest.map(p => [[p.x, p.y]]); time = 0; prox = 2; fin = false;
    };
    let prox = 2;
    const dot = (p, col, r, aro = '#2b2118') => { g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2.5; g.strokeStyle = aro; g.stroke(); };
    const paint = () => {
      g.fillStyle = '#c9733f'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgb(255 255 255 / .75)'; g.lineWidth = 3; g.strokeRect(10, 10, W - 20, H - 20);
      if (fin) { const m = Math.max(...ocup); ocup.forEach((v, k) => { g.fillStyle = `rgb(43 33 24 / ${.55 * v / m})`; g.fillRect((k % 4) * W / 4, k > 3 ? H / 2 : 0, W / 4, H / 2); }); }
      g.setLineDash([6, 9]); g.lineWidth = 2; g.strokeStyle = 'rgb(255 255 255 / .5)'; g.beginPath(); [1, 2, 3].forEach(k => { g.moveTo(k * W / 4, 10); g.lineTo(k * W / 4, H - 10); }); g.moveTo(10, H / 2); g.lineTo(W - 10, H / 2); g.stroke(); g.setLineDash([]);
      g.font = '800 24px Overpass, sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgb(255 255 255 / .8)'; for (let k = 0; k < 8; k++) g.fillText(k + 1, (k % 4) * W / 4 + 20, (k > 3 ? H / 2 : 10) + 30);
      if (fin) trazo.forEach((l, i) => { g.beginPath(); l.forEach((p, k) => k ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = rest[i].col; g.globalAlpha = .75; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); g.globalAlpha = 1; });
      rest.forEach(p => dot(p, p.col, 12));
      if (!fin) balls.forEach(b => { const a = rest[b.from], z = rest[b.to], f = Math.min(1, b.f * 1.8); dot({ x: a.x + (z.x - a.x) * f, y: a.y + (z.y - a.y) * f }, COL[b.k], 8, '#fffaf0'); });
      mates.forEach(p => { dot(p, '#fffaf0', 12); if (p.s > 0) { g.beginPath(); g.arc(p.x, p.y, 21, 0, 7); g.strokeStyle = '#fffaf0'; g.lineWidth = 4; g.stroke(); g.font = '700 30px Caveat, cursive'; g.textAlign = 'center'; g.fillStyle = '#fffaf0'; g.fillText(c.ahi, p.x, p.y - 24); } });
    };
    const anda = (p, dt) => { const d = dist(p, p.go); if (d < 4) { p.go = spot(); return; } const k = Math.min(1, p.v * dt / d); p.x += (p.go.x - p.x) * k; p.y += (p.go.y - p.y) * k; };
    const paso = dt => {
      time += dt; [...rest, ...mates].forEach(p => anda(p, dt)); rest.forEach((p, i) => { ocup[reg(p)] += dt; const l = trazo[i], u = l[l.length - 1]; if (Math.hypot(u[0] - p.x, u[1] - p.y) > 14) l.push([p.x, p.y]); });
      balls.forEach(b => { b.f += dt / b.d; if (b.f >= 1 && time < DUR - .8) { b.f = 0; b.from = b.to; do { b.to = b.k * 4 + Math.floor(rnd(4)); } while (b.to === b.from); real[TR[b.k]]++; } });
      mates.forEach(p => { p.s -= dt; }); prox -= dt;
      if (prox <= 0 && time < DUR - 1.5) { mates[Math.floor(rnd(2))].s = 1.1; real.senal++; prox = 1.8 + rnd(3.2); }
    };
    const loop = now => {
      if (!on || !cv.isConnected) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now; paso(dt); paint();
      const q = Math.ceil(DUR - time), s = put(o.quedan, { n: Math.max(0, q) }); if ($('#obS', el).textContent !== s) $('#obS', el).textContent = s;
      if (time >= DUR) { on = false; $('#obS', el).textContent = o.callad; $('#obF', el).hidden = false; $('#obF input', el).focus({ preventScroll: true }); $('#obF', el).scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'nearest' }); return; }
      requestAnimationFrame(loop);
    };
    $('#obS', el).setAttribute('aria-live', 'off');
    $('#obB', el).addEventListener('click', e => { reset(); on = true; e.currentTarget.hidden = true; cv.scrollIntoView({ block: 'nearest' }); last = performance.now(); requestAnimationFrame(loop); });
    $('#obF', el).addEventListener('submit', e => {
      e.preventDefault(); const orden = ocup.map((v, k) => [v, k + 1]).sort((a, b) => a[0] - b[0]).map(x => x[1]); let ok = 0;
      const bien = {};
      tareas.forEach((x, i) => {
        const v = +e.target.elements[`r${i}`].value, y = x.k === 'vacia' ? orden[0] : real[x.k], good = x.k === 'vacia' ? orden.slice(0, 2).includes(v) : Math.abs(v - y) <= 2;
        if (good) bien[x.k] = 1; const l = e.target.elements[`r${i}`].closest('label'); l.className = good ? 'ok' : 'ko'; $('small', l).textContent = put(x.k === 'vacia' ? o.eraR : o.era, { n: y });
      });
      ok = Object.keys(bien).length; fin = true; paint(); $('#obS', el).textContent = put(o.res, { n: ok }); $('#obF button', el).hidden = true;
      cv.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'center' });
      h.fin(`${ok >= 4 ? o.finA : o.finB} ${o.fin}`);
    });
    reset(); paint();
    return () => { on = false; };
  };

  // ---------------------------------------------------------------- 1 en la calle. La puesta en común de las fotos
  const comun = el => {
    const c = T.luz.comun, S = store.get('comun', { v: {}, x: [] }), g = leer(), P = Array.from({ length: g.n }, (_, i) => nombre(g, i));
    const box = document.createElement('div'); box.className = 'comun'; el.append(box);
    const items = () => [...c.items, ...S.x], quien = k => (S.v[k] || []).filter(i => i < P.length);
    const draw = () => {
      const L = items(), n = L.map((_, k) => quien(k).length), por = f => L.filter((_, k) => f(n[k]));
      const col = (tt, l, cl) => l.length ? `<div class="${cl}"><h4>${esc(tt)}</h4><p>${l.map(esc).join(' · ')}</p></div>` : '';
      const total = n.some(Boolean);
      box.innerHTML = `<h3>${c.t}</h3><p class="help">${c.p}</p>
        <ul class="co-l">${L.map((x, k) => `<li><b>${esc(x)}</b><div role="group" aria-label="${esc(x)}">${P.map((p, i) => `<button type="button" data-k="${k}" data-i="${i}" aria-pressed="${quien(k).includes(i)}">${esc(p)}</button>`).join('')}</div></li>`).join('')}</ul>
        <form class="row co-x"><label class="ui">${c.otra}<input type="text" maxlength="50" placeholder="${esc(c.otraP)}"></label><button class="btn ghost small" type="submit">${c.anadir}</button></form>
        ${total ? `<div class="co-r">${col(c.todas, por(v => v === P.length), 'a')}${col(c.varias, por(v => v > 1 && v < P.length), 'b')}${col(c.una, por(v => v === 1), 'c')}</div><p class="co-q">${c.preg}</p>` : ''}`;
      store.set('comun', S);
    };
    box.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k, i = +b.dataset.i, v = S.v[k] || []; S.v[k] = v.includes(i) ? v.filter(x => x !== i) : [...v, i]; draw(); $(`[data-k="${k}"][data-i="${i}"]`, box).focus({ preventScroll: true }); });
    box.addEventListener('submit', e => { e.preventDefault(); const v = $('input', e.target).value.trim(); if (v) { S.x.push(v); draw(); $('.co-x input', box).focus({ preventScroll: true }); } });
    draw();
  };

  return { panel, observatorio, comun };
};

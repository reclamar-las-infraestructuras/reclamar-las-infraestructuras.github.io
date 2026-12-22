/* Reclamar las infraestructuras · los siete juegos en pantalla
   Este archivo no contiene textos: todos salen de interfaz.json (español) e interfaz.en.json (inglés).
   Cada juego recibe su caja (el) y un objeto h con utilidades, y llama a h.fin(texto) cuando se completa.
   Si se juega en grupo, h.grupo (G) trae la cuadrilla: nombres, reparto y cartas secretas (grupo.js). */
window.RI_JUEGOS = (h) => {
  'use strict';
  const { $, $$, esc, store, T, reduce } = h, G = h.grupo || null; // G: null si se juega en solitario
  const put = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k] != null ? o[k] : m);
  const rnd = n => Math.floor(Math.random() * n);
  const reparto = l => G ? l.map((x, k) => [x, k % G.n]) : []; // carta k para la persona k mod n
  const mias = (l, i) => l.filter(x => x[1] === i).map(x => x[0]);
  const J = {};

  // ---------------------------------------------------------------- 1. La linterna
  J['sacar-a-la-luz'] = el => {
    const t = T.luz, W = 1000, H = 814;
    const AT = { // zonas del grabado: [x0, y0, x1, y1]; la primera sitúa la marca
      cables: [[350, 40, 800, 215], [100, 10, 230, 60]], postes: [[570, 315, 640, 570], [355, 350, 418, 555], [5, 120, 45, 520]], farola: [[344, 556, 374, 600], [28, 562, 64, 618]],
      omnibus: [[360, 618, 460, 710], [552, 618, 645, 700]], adoquines: [[170, 762, 960, 804]], policia: [[790, 680, 845, 790]], toldo: [[780, 575, 965, 612]], sombrilla: [[376, 583, 420, 612], [558, 583, 618, 612]]
    };
    const TIPO = { cables: 'p', postes: 'p', farola: 'p', omnibus: 'p', adoquines: 'p', policia: 'h', toldo: 'm', sombrilla: 'h' };
    const ids = Object.keys(AT), found = G ? [] : store.get('luz', []).filter(x => AT[x]), guarda = () => { if (!G) store.set('luz', found); };
    // En grupo: quien guía tiene la carta y no puede decir el nombre; otra persona lleva la linterna
    const turno = reparto(G ? G.shuffle(ids) : []), toca = () => turno.find(x => !found.includes(x[0]));
    if (G) G.cartas(i => `<p>${esc(t.g.carta)}</p><ul>${mias(turno, i).map(id => `<li><b>${esc(t.obj[id][1])}</b><span>${esc(t.g.donde[id])}</span></li>`).join('')}</ul>`);
    let x = 470, y = 420;
    const mid = id => { const r = AT[id][0]; return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2, Math.max(46, Math.min(95, (r[2] - r[0]) / 2 + 14))]; };
    el.innerHTML = `
      ${G ? '<p class="turno" id="lzT" role="status"></p>' : ''}<div class="lz-wrap"><svg class="lz" viewBox="0 0 ${W} ${H}" tabindex="0" role="application" aria-label="${esc(t.area)}">
        <defs><radialGradient id="lzG"><stop offset="0" stop-color="#000"/><stop offset=".65" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
        <mask id="lzM"><rect width="${W}" height="${H}" fill="#fff"/><circle id="lzL" r="105" fill="url(#lzG)"/><g id="lzF"></g></mask></defs>
        <image href="arte/broadway.webp" width="${W}" height="${H}" preserveAspectRatio="none"/>
        <rect width="${W}" height="${H}" fill="#0d1420" opacity=".9" mask="url(#lzM)"/><g id="lzP"></g><circle id="lzH" class="lz-hint" r="0"/></svg></div>
      <div class="jg-bar"><p class="jg-count" id="lzN"></p><button class="btn ghost small" type="button" id="lzB">${t.pista}</button><p class="jg-msg" id="lzS" role="status"></p></div>
      <ol class="lz-list" id="lzO"></ol>`;
    const svg = $('.lz', el), say = s => { $('#lzS', el).textContent = s; };
    const lamp = () => { const c = $('#lzL', el); c.setAttribute('cx', x); c.setAttribute('cy', y); };
    const draw = () => {
      $('#lzN', el).textContent = put(t.cuenta, { n: found.length });
      $('#lzF', el).innerHTML = found.map(id => { const [a, b, r] = mid(id); return `<circle cx="${a}" cy="${b}" r="${r * 1.25}" fill="url(#lzG)"/>`; }).join('');
      $('#lzP', el).innerHTML = found.map(id => { const [a, b, r] = mid(id); return `<circle class="lz-ring" cx="${a}" cy="${b}" r="${r}"/><g transform="translate(${a + r * .72} ${b - r * .72})"><circle class="lz-pin" r="17"/><text class="lz-num" y="6">${ids.indexOf(id) + 1}</text></g>`; }).join('');
      $('#lzO', el).innerHTML = ids.map((id, k) => { const o = t.obj[id], on = found.includes(id); return `<li class="${on ? 'on' : ''}"><span class="lz-k">${k + 1}</span><div>${on ? `<b>${esc(o[1])}</b><small>${esc(t.tipos[TIPO[id]])}</small><p>${esc(o[2])}</p>` : `<p class="lz-clue">${esc(G ? put(t.g.tiene, { p: G.name(turno.find(x => x[0] === id)[1]) }) : o[0])}</p>`}</div></li>`; }).join('');
      $('#lzB', el).disabled = found.length === ids.length;
      if (G) { const x = toca(); $('#lzT', el).innerHTML = x ? put(t.g.turno, { a: `<b>${esc(G.name(x[1]))}</b>`, b: `<b>${esc(G.name((x[1] + 1) % G.n))}</b>` }) : esc(put(t.cuenta, { n: 8 })); }
    };
    const inside = (id, m = 0) => AT[id].some(r => x >= r[0] - m && x <= r[2] + m && y >= r[1] - m && y <= r[3] + m);
    const look = () => {
      // de menor a mayor: si dos zonas se tocan, gana la más pequeña
      const area = id => { const r = AT[id][0]; return (r[2] - r[0]) * (r[3] - r[1]); };
      const hits = ids.filter(id => inside(id, 6)).sort((a, b) => area(a) - area(b)), id = hits.find(i => !found.includes(i));
      if (id) { found.push(id); guarda(); draw(); say(`${t.obj[id][1]}. ${t.obj[id][2]}`); if (found.length === ids.length) h.fin(G ? t.g.fin : t.fin); return; }
      say(hits.length ? t.ya : ids.some(i => !found.includes(i) && inside(i, 45)) ? t.cerca : t.fallo);
    };
    const to = e => { const m = svg.getScreenCTM(); x = (e.clientX - m.e) / m.a; y = (e.clientY - m.f) / m.d; lamp(); };
    svg.addEventListener('pointermove', to);
    svg.addEventListener('click', e => { to(e); look(); });
    svg.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-22, 0], ArrowRight: [22, 0], ArrowUp: [0, -22], ArrowDown: [0, 22] }[e.key];
      if (d) { e.preventDefault(); x = Math.max(0, Math.min(W, x + d[0])); y = Math.max(0, Math.min(H, y + d[1])); lamp(); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); look(); }
    });
    $('#lzB', el).addEventListener('click', () => {
      const left = ids.filter(i => !found.includes(i)); if (!left.length) return;
      if (G) { say(t.obj[toca()[0]][0]); return; } // en grupo, la pista es una adivinanza para quien busca
      const id = left[rnd(left.length)], [a, b, r] = mid(id), c = $('#lzH', el);
      c.setAttribute('cx', a); c.setAttribute('cy', b); c.setAttribute('r', r + 30); c.classList.remove('go'); void c.getBoundingClientRect(); c.classList.add('go');
      const w = $('.lz-wrap', el); w.scrollTo({ left: a / W * w.scrollWidth - w.clientWidth / 2, behavior: reduce() ? 'auto' : 'smooth' });
      say(t.obj[id][0]);
    });
    if (G) G.redraw = draw;
    lamp(); draw();
    if (found.length === ids.length) h.fin(t.fin, true);
    return () => { if (!G) store.set('luz', []); };
  };

  // ---------------------------------------------------------------- 2. La sombrilla que no hablaba
  J.hablar = el => {
    const t = T.hablar, D = Object.keys(t.dec), S = G ? {} : store.get('sombrilla', {}), guarda = () => { if (!G) store.set('sombrilla', S); };
    const LIC = { 'si-si-si': 'CC BY-SA 4.0', 'si-no-si': 'CC BY 4.0', 'no-x-si': 'CC BY-ND 4.0', 'si-si-no': 'CC BY-NC-SA 4.0', 'si-no-no': 'CC BY-NC 4.0', 'no-x-no': 'CC BY-NC-ND 4.0' };
    const lic = () => S.deriv && S.com && (S.deriv === 'no' || S.sa) ? LIC[`${S.deriv}-${S.deriv === 'no' ? 'x' : S.sa}-${S.com}`] : null;
    const verdict = {
      vecina: () => S.sitio !== 'repo' ? 'sitio' : S.formato === 'foto' ? 'formato' : 'ok',
      ciega: () => S.sitio !== 'repo' ? 'sitio' : S.formato !== 'abierto' ? 'formato' : 'ok',
      lima: () => S.sitio !== 'repo' ? 'sitio' : S.deriv === 'no' ? 'deriv' : S.formato !== 'abierto' ? 'formato' : 'ok',
      coop: () => S.sitio !== 'repo' ? 'sitio' : S.com === 'no' ? 'com' : S.formato === 'foto' ? 'formato' : 'ok',
      empresa: () => S.sitio !== 'repo' ? 'lejos' : S.deriv === 'no' || S.com === 'no' ? 'nada' : S.sa === 'no' ? 'cierra' : 'ok'
    };
    const V = Object.keys(verdict), good = r => r === 'ok' || r === 'nada';
    // En grupo: cada cual representa en secreto a una visita (a pares si sois más de cinco) y hay tres intentos
    const rol = G ? G.shuffle(V) : [], lleva = k => Array.from({ length: G.n }, (_, i) => i).filter(i => G.n > 5 ? rol[i % 5] === k : rol.indexOf(k) % G.n === i); let vez = 0;
    if (G) G.cartas(i => `<p>${esc(t.g.carta)}</p><ul>${rol.filter(k => lleva(k).includes(i)).map(k => `<li><b>${esc(t.vis[k][0])}</b><span>${esc(t.g.rol[k])}</span></li>`).join('')}</ul>`);
    el.innerHTML = `
      <div class="sb-top"><svg class="sb-art" viewBox="0 0 320 300" aria-hidden="true">
          <rect x="0" y="262" width="320" height="38" fill="#a59a8a"/><path d="M0 262H320" stroke="#3b2a1e" stroke-width="2"/>
          <g id="sbU"><path d="M160 96V262" stroke="#5b4634" stroke-width="8"/><path class="sb-lona" d="M40 110 Q160 6 280 110 Q250 98 220 110 Q190 98 160 110 Q130 98 100 110 Q70 98 40 110Z"/>
          <path d="M160 104 L232 246" stroke="#c73a27" stroke-width="3"/><circle cx="160" cy="118" r="8" fill="#f2b233" stroke="#3b2a1e" stroke-width="2"/></g>
          <rect x="214" y="218" width="42" height="44" rx="6" fill="#2f6fa6" stroke="#3b2a1e" stroke-width="2"/><rect x="226" y="209" width="18" height="10" fill="#efe3c6" stroke="#3b2a1e" stroke-width="2"/>
          <g id="sbC">${[0, 1, 2].map(k => `<g class="sb-lock" transform="translate(${60 + k * 34} 236)"><path class="arc" d="M-8 0V-9A8 8 0 0 1 8 -9V0" fill="none" stroke="#2b2118" stroke-width="3.5"/><rect x="-12" y="0" width="24" height="19" rx="4"/></g>`).join('')}</g></svg>
        <div><p class="sb-say" id="sbG"></p><p class="sb-lic ui"><span>${t.lic}</span> <b id="sbL"></b></p></div></div>
      <div class="sb-dec">${D.map(k => `<fieldset data-d="${k}"><legend><small>${esc(t.eles[k])}</small>${esc(t.dec[k][0])}</legend><div>${Object.entries(t.dec[k][1]).map(([v, n]) => `<label><input type="radio" name="sb-${k}" value="${v}"${S[k] === v ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}</div></fieldset>`).join('')}</div>
      <div class="jg-bar"><button class="btn" type="button" id="sbO">${t.abrir}</button><p class="jg-msg" id="sbS" role="status"></p></div>
      <ul class="sb-vis" id="sbV">${V.map(k => `<li data-v="${k}"><b>${esc(t.vis[k][0])}</b><p>${esc(G ? t.g.quien : t.vis[k][1])}</p><p class="sb-r"></p></li>`).join('')}</ul>`;
    let run = 0;
    const full = () => D.every(k => S[k] || (k === 'sa' && S.deriv === 'no'));
    const paint = () => {
      const locks = [!!lic() && S.deriv === 'si' && S.com === 'si' && S.sa === 'si', S.formato === 'abierto', S.sitio === 'repo'];
      $$('.sb-lock', el).forEach((g, k) => g.classList.toggle('open', locks[k]));
      $('#sbL', el).textContent = lic() || '…';
      const f = $('[data-d="sa"]', el); f.disabled = S.deriv === 'no';
      $('#sbG', el).textContent = t.globo[locks.filter(Boolean).length === 3 ? 5 : locks.filter(Boolean).length];
    };
    el.addEventListener('change', e => {
      if (!e.target.name || !e.target.name.startsWith('sb-')) return;
      S[e.target.name.slice(3)] = e.target.value; guarda(); run++; paint(); $('#sbS', el).textContent = '';
      $$('.sb-vis li', el).forEach(li => { li.className = ''; $('.sb-r', li).textContent = ''; });
      // la licencia elegida pasa al formulario de «En la calle»
      const L = store.get('licencia', null) || { deriv: 'si', sa: 'si', com: 'si', nombre: '', que: '', materiales: '', funciona: '', medios: [], donde: 'github', autoras: '' };
      ['deriv', 'sa', 'com'].forEach(k => { if (S[k]) L[k] = S[k]; }); store.set('licencia', L); h.refresh();
    });
    $('#sbO', el).addEventListener('click', () => {
      if (!full()) { $('#sbS', el).textContent = t.falta; return; }
      if (G) vez++;
      const me = ++run, step = reduce() ? 0 : 420; let n = 0;
      $$('.sb-vis li', el).forEach(li => { li.className = ''; $('.sb-r', li).textContent = ''; });
      V.forEach((k, i) => setTimeout(() => {
        if (me !== run || !el.isConnected) return;
        const r = verdict[k](), li = $(`[data-v="${k}"]`, el); if (good(r)) n++;
        li.className = good(r) ? 'ok' : 'ko'; $('.sb-r', li).textContent = t.vis[k][2][r];
        if (G) $('p', li).textContent = put(t.g.era, { p: lleva(k).map(G.name).join(', ') });
        if (i === V.length - 1) { $('#sbS', el).textContent = `${put(t.habla, { n })}${G && n < 5 ? `. ${vez < 3 ? put(t.g.queda, { n: 3 - vez }) : t.g.fuera}` : ''}`; $('#sbG', el).textContent = t.globo[n]; if (n === 5) h.fin(G ? `${t.g.finA} ${t.fin}` : t.fin); else if (G && vez === 3) { $('#sbO', el).disabled = true; h.fin(t.g.finB); } }
      }, step * (i + 1)));
      $('#sbV', el).scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'nearest' });
    });
    paint();
    return () => { if (!G) store.set('sombrilla', {}); };
  };

  // ---------------------------------------------------------------- 3. La cancha compartida
  J.complicidades = el => {
    if (G) return h.observatorio(el, G);
    const t = T.cancha, W = 840, H = 460, N = 8, score = [null, null];
    el.innerHTML = `
      <div class="cn-wrap"><canvas class="cn" width="${W}" height="${H}" tabindex="0" role="application" aria-label="${esc(t.area)}"></canvas></div>
      <div class="jg-bar"><button class="btn" type="button" id="cnB">${t.ini1}</button><p class="jg-msg" id="cnS" role="status"></p></div>
      <div class="cn-res">${[t.p1, t.p2].map((n, k) => `<div data-p="${k}"><b>${esc(n)}</b><div class="cn-dots">${'<i></i>'.repeat(N)}</div><p class="ui"></p></div>`).join('')}</div>`;
    const cv = $('canvas', el), g = cv.getContext('2d'), btn = $('#cnB', el);
    const COL = ['#c73a27', '#2f6fa6', '#f2b233'];
    let me, aim, mates, rest, balls, web = [], round = 0, on = false, pass = null, wait = 0, thrown = 0, got = 0, hit = 0, slow = 0, last = 0, keys = {};
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const spot = () => ({ x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 80) });
    const reset = () => {
      me = { x: W / 2, y: H / 2 }; aim = { ...me };
      mates = [{ x: 150, y: 110 }, { x: 690, y: 350 }].map(p => ({ ...p, go: spot(), v: 45 }));
      rest = []; COL.forEach((c, k) => { for (let i = 0; i < 4; i++) rest.push({ ...spot(), c, k, go: spot(), v: 70 + Math.random() * 50 }); });
      balls = COL.map((c, k) => ({ k, from: k * 4, to: k * 4 + 1, f: 0 }));
      pass = null; wait = 1.2; thrown = got = hit = 0; slow = 0; if (!round) web = [];
      $$(`[data-p="${round}"] i`, el).forEach(i => { i.className = ''; });
    };
    const gap = from => { // un hueco lejos de los demás y a distancia jugable
      let best = null, bs = -1;
      for (let i = 0; i < 40; i++) { const p = spot(), d = dist(p, me); if (d < 190 || d > 330) continue; const s = Math.min(...rest.map(r => dist(r, p))); if (s > bs) { bs = s; best = p; } }
      return best || { x: W - me.x, y: H - me.y };
    };
    const move = (o, to, v, dt) => { const d = dist(o, to); if (d < 3) return true; const k = Math.min(1, v * dt / d); o.x += (to.x - o.x) * k; o.y += (to.y - o.y) * k; return false; };
    const step = dt => {
      const kx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ky = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
      if (kx || ky) aim = { x: Math.max(16, Math.min(W - 16, me.x + kx * 60)), y: Math.max(16, Math.min(H - 16, me.y + ky * 60)) };
      slow = Math.max(0, slow - dt); move(me, aim, slow ? 90 : 270, dt);
      [...mates, ...rest].forEach(o => { if (move(o, o.go, o.v, dt)) o.go = spot(); });
      balls.forEach(b => { b.f += dt / 1.1; if (b.f >= 1) { b.f = 0; b.from = b.to; do { b.to = b.k * 4 + rnd(4); } while (b.to === b.from); } });
      if (!slow && rest.some(r => dist(r, me) < 25)) { hit++; slow = .8; }
      if (!pass) {
        wait -= dt;
        if (wait <= 0) { if (thrown === N) return end(); const m = mates[thrown % 2]; pass = { m, to: gap(m), warn: round ? 1.5 : 0, f: 0 }; thrown++; }
      } else if (pass.warn > 0) { pass.warn -= dt; if (pass.warn <= 0) { pass.a = { x: pass.m.x, y: pass.m.y }; web.push([pass.a, pass.to]); } }
      else {
        if (!pass.a) pass.a = { x: pass.m.x, y: pass.m.y };
        pass.f += dt / .85;
        if (pass.f >= 1) { const ok = dist(me, pass.to) < 42; if (ok) got++; const d = $$(`[data-p="${round}"] i`, el)[thrown - 1]; if (d) d.className = ok ? 'ok' : 'ko'; pass = null; wait = .9; }
      }
    };
    const dot = (o, c, r = 12, ring = '#2b2118') => { g.beginPath(); g.arc(o.x, o.y, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2.5; g.strokeStyle = ring; g.stroke(); };
    const paint = () => {
      g.fillStyle = '#c9733f'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgb(255 255 255 / .75)'; g.lineWidth = 3; g.strokeRect(10, 10, W - 20, H - 20);
      g.beginPath(); g.moveTo(W / 2, 10); g.lineTo(W / 2, H - 10); g.stroke(); g.beginPath(); g.arc(W / 2, H / 2, 62, 0, 7); g.stroke();
      [10, W - 90].forEach(x => g.strokeRect(x, H / 2 - 75, 80, 150));
      if (!on && web.length) { g.setLineDash([]); web.forEach(([a, b]) => { g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 40, b.x, b.y); g.strokeStyle = 'rgb(255 250 240 / .95)'; g.lineWidth = 3; g.stroke(); dot(b, '#fffaf0', 6); }); }
      rest.forEach(o => dot(o, o.c, 11));
      balls.forEach(b => { const a = rest[b.from], c = rest[b.to]; dot({ x: a.x + (c.x - a.x) * b.f, y: a.y + (c.y - a.y) * b.f }, '#2b2118', 4); });
      mates.forEach(o => dot(o, '#fffaf0', 11));
      if (pass && pass.warn > 0) {
        g.setLineDash([7, 7]); g.strokeStyle = '#fffaf0'; g.lineWidth = 3; g.beginPath(); g.moveTo(pass.m.x, pass.m.y); g.lineTo(pass.to.x, pass.to.y); g.stroke();
        g.beginPath(); g.arc(pass.to.x, pass.to.y, 42, 0, 7); g.stroke(); g.setLineDash([]);
        g.font = '700 26px Caveat, cursive'; g.textAlign = 'center'; g.fillStyle = '#fffaf0'; g.fillText(t.ahi, pass.m.x, pass.m.y - 20);
      }
      if (on) { dot(me, slow ? '#ffd9cc' : '#ffffff', 14, '#2b2118'); g.beginPath(); g.arc(me.x, me.y, 20, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
      if (pass && pass.a) dot({ x: pass.a.x + (pass.to.x - pass.a.x) * pass.f, y: pass.a.y + (pass.to.y - pass.a.y) * pass.f - Math.sin(Math.PI * pass.f) * 26 }, '#e07b1f', 8);
    };
    const loop = now => {
      if (!on || !cv.isConnected) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); paint(); if (on) requestAnimationFrame(loop);
    };
    const show = k => { $(`[data-p="${k}"] p`, el).textContent = `${score[k][0]} / ${N} ${t.pases} · ${score[k][1]} ${t.choques}`; };
    function end() {
      on = false; score[round] = [got, hit]; show(round); btn.hidden = false;
      if (!round) { round = 1; btn.textContent = t.ini2; $('#cnS', el).textContent = t.medio; }
      else { btn.textContent = T.act.otra; round = 0; h.fin(`${score[1][0] > score[0][0] ? t.finA : t.finB} ${t.fin}`); }
      paint(); btn.focus({ preventScroll: true });
    }
    btn.addEventListener('click', () => {
      reset(); on = true; btn.hidden = true; $('#cnS', el).textContent = round ? t.p2 : t.p1; cv.focus({ preventScroll: true });
      cv.scrollIntoView({ block: 'nearest' }); last = performance.now(); requestAnimationFrame(loop);
    });
    const to = e => { const r = cv.getBoundingClientRect(); aim = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    cv.addEventListener('pointermove', to); cv.addEventListener('pointerdown', to);
    cv.addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) { e.preventDefault(); keys[e.key] = 1; } });
    cv.addEventListener('keyup', e => { delete keys[e.key]; });
    cv.addEventListener('blur', () => { keys = {}; });
    reset(); paint();
    return () => {};
  };

  // ---------------------------------------------------------------- 4. El caso de Carmen
  J['buscar-las-cosquillas'] = el => {
    const t = T.cosq; // barrio imaginario de 6 × 4 manzanas; los datos son inventados
    const YEAR = [1988, 1921, 2004, 1918, 1975, 1996, 2009, 1969, 1926, 1915, 1992, 1934, 1929, 1922, 1931, 1983, 2001, 1964, 1912, 1987, 1998, 1958, 2012, 1979];
    const RIO = [3, 9, 8, 14, 13, 19, 18], ZONA = YEAR.map((y, k) => y < 1940 && RIO.includes(k) ? 3 : y < 1940 || RIO.includes(k) ? 1 : 0);
    const FL = YEAR.map((y, k) => [0, 1 + k % 2, 0, 4 + k % 3][ZONA[k]]), STORM = YEAR.map((y, k) => k).filter(k => ZONA[k] === 3);
    let asked = [], on = {}, got = {}, mode = G ? 'pick' : 'ask', pick = [];
    const coord = k => 'ABCD'[Math.floor(k / 6)] + (k % 6 + 1);
    // En grupo: los datos se reparten y el tablero está vacío. Hay que contarse lo que tiene cada cual, sin enseñarlo
    if (G) {
      const casas = [[3, 12, 0], [14, 19, 5], [8, 22, 10], [18, 1, 17], [9, 11, 23], [13, 4, 20]].slice(0, Math.max(2, G.n - 2));
      const quien = G.shuffle(Array.from({ length: G.n }, (_, i) => i)), lote = ['edad', 'arroyo', ...casas].map((c, k) => [c, quien[k % G.n]]);
      const plano = c => `<div class="cq-mini">${YEAR.map((y, k) => { const v = c === 'edad' ? y : c === 'arroyo' ? (RIO.includes(k) ? '≈' : '') : c.includes(k) ? `💧${FL[k]}` : ''; return `<span class="${c === 'arroyo' && v ? 'rio' : c === 'edad' && y < 1940 ? 'old' : v && c !== 'edad' ? 'casa' : ''}"><i>${coord(k)}</i>${v}</span>`; }).join('')}</div>`;
      G.cartas(i => mias(lote, i).map(c => { const k = typeof c === 'string' ? c : 'casas'; return `<h4>${esc(t.g[k][0])}</h4><p>${esc(t.g[k][1])}</p>${plano(c)}`; }).join('') + `<p><b>${esc(t.g.cuenta)}</b></p>`);
    }
    el.innerHTML = `
      <p><span class="ficticio">${t.ficticio}</span></p>
      <div class="cq"><div><div class="cq-map" id="cqM"></div></div>
        <div class="cq-side"><p class="cq-voz" id="cqV" role="status"></p>
          <h4${G ? ' hidden' : ''}>${t.capas}</h4><div class="cq-capas"${G ? ' hidden' : ''}>${['edad', 'arroyo', 'sensores'].map(k => `<button type="button" data-c="${k}" aria-pressed="false">${esc(t[k])}</button>`).join('')}</div>
          <p class="help" id="cqC"></p><div class="row"><button class="btn" type="button" id="cqA"></button><button class="btn ghost small" type="button" id="cqX" hidden>${t.seguir}</button></div></div></div>`;
    const M = $('#cqM', el), say = s => { $('#cqV', el).textContent = s; };
    const casa = '<svg viewBox="0 0 60 40" aria-hidden="true"><path d="M4 40V18L15 9L26 18V40ZM30 40V12H56V40Z"/><path class="w" d="M11 24h7v7h-7zM35 18h6v6h-6zM45 18h6v6h-6zM35 29h6v6h-6zM45 29h6v6h-6z"/></svg>';
    const draw = () => {
      M.className = 'cq-map' + (mode === 'rain' ? ' rain' : '');
      M.innerHTML = YEAR.map((y, k) => {
        const old = (2020 - y) / 110, wet = mode === 'rain' && STORM.includes(k), sel = pick.includes(k) && mode !== 'ask', kn = asked.includes(k);
        const lab = [`${t.manzana} ${G ? coord(k) : k + 1}`, on.edad && `${t.red} ${y}`, on.arroyo && RIO.includes(k) && t.arroyo, kn && `${FL[k]} ${t.partes}`, sel && t.avisada, wet && t.inundada].filter(Boolean).join(', ');
        return `<button type="button" data-k="${k}" class="${on.arroyo && RIO.includes(k) ? 'rio ' : ''}${wet ? 'wet ' : ''}${sel ? 'sel ' : ''}${mode === 'rain' && sel ? (wet ? 'bien' : 'seca') : ''}" ${mode === 'pick' ? `aria-pressed="${sel}"` : ''} style="${on.edad ? `--bg:rgb(${Math.round(244 - 90 * old)} ${Math.round(236 - 160 * old)} ${Math.round(214 - 160 * old)});--fg:${old > .55 ? '#fff' : '#2b2118'}` : ''}" aria-label="${esc(lab)}">${casa}${on.edad ? `<i>${y}</i>` : G ? `<i>${coord(k)}</i>` : ''}${kn ? `<span class="n">${FL[k] ? '💧' + FL[k] : '–'}</span>` : ''}${sel ? '<span class="av">!</span>' : ''}</button>`;
      }).join('');
      $('#cqA', el).textContent = mode === 'ask' ? t.avisar : mode === 'pick' ? t.llueve : G ? t.g.otra : T.act.otra;
      $('#cqA', el).disabled = mode === 'pick' && pick.length !== 6;
      $('#cqX', el).hidden = !!G || mode === 'ask';
      $$('[data-c]', el).forEach(b => b.setAttribute('aria-pressed', String(!!on[b.dataset.c])));
    };
    M.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.k;
      if (mode === 'ask') {
        if (asked.includes(k)) return;
        if (asked.length >= 6) { say(t.sinpuertas); return; }
        asked.push(k); const v = FL[k] > 3 ? t.vocesA : FL[k] ? t.vocesM : t.vocesN; say(`${v[asked.length % v.length]} ${put(t.puertas, { n: 6 - asked.length })}`);
      } else if (mode === 'pick') { pick = pick.includes(k) ? pick.filter(x => x !== k) : pick.length < 6 ? [...pick, k] : pick; say(put(t.elige, { n: pick.length })); }
      else return;
      draw(); const f = $(`[data-k="${k}"]`, M); f && f.focus({ preventScroll: true });
    });
    $$('[data-c]', el).forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.c;
      if (k === 'sensores') { b.classList.add('no'); b.textContent = `${t.sensores}: ${t.cerrado}`; $('#cqC', el).textContent = t.sensoresR; return; }
      on[k] = !on[k]; got[k] = 1; $('#cqC', el).textContent = on.edad && on.arroyo ? t.cruce : on[k] ? t[k + 'R'] : ''; draw();
    }));
    $('#cqA', el).addEventListener('click', () => {
      if (mode === 'ask') { mode = 'pick'; pick = []; say(put(t.elige, { n: 0 })); }
      else if (mode === 'pick') {
        mode = 'rain'; if (G) on = { edad: 1, arroyo: 1 }; const n = pick.filter(k => STORM.includes(k)).length;
        say(`${put(t.res, { n })} ${n >= 5 ? '' : G ? t.g.poco : got.edad && got.arroyo ? t.medio : t.poco}`); if (n >= 5) h.fin(G ? t.g.fin : t.fin);
      } else if (G) { on = {}; pick = []; mode = 'pick'; say(t.g.inicio); }
      else { asked = []; on = {}; got = {}; pick = []; mode = 'ask'; $('#cqC', el).textContent = ''; say(put(t.puertas, { n: 6 })); }
      draw();
    });
    $('#cqX', el).addEventListener('click', () => { mode = 'ask'; pick = []; say(asked.length < 6 ? put(t.puertas, { n: 6 - asked.length }) : t.sinpuertas); draw(); });
    say(G ? t.g.inicio : put(t.puertas, { n: 6 })); draw();
    return () => {};
  };
  // En la calle: cuatro preguntas para una infraestructura real
  J.preguntas = el => {
    const t = T.cosq, S = store.get('preguntas', { q: '', r: {} });
    el.innerHTML = `<label class="ui">${t.cual}<input type="text" id="pqN" value="${esc(S.q)}" placeholder="${esc(t.cualP)}"></label>
      <ol class="pq">${t.preg.map((p, k) => `<li><p>${esc(p)}</p><div role="group" aria-label="${esc(p)}">${['si', 'no'].map(v => `<button type="button" data-k="${k}" data-v="${v}">${t[v]}</button>`).join('')}</div></li>`).join('')}</ol>
      <p class="jg-count" id="pqR" role="status"></p><p class="pills"><a href="#aprender/dato">${t.fuentes}</a></p>`;
    const draw = () => {
      $$('.pq button', el).forEach(b => b.setAttribute('aria-pressed', String(S.r[b.dataset.k] === b.dataset.v)));
      const v = Object.values(S.r), n = v.filter(x => x === 'no').length; $('#pqR', el).textContent = v.length < 4 && !n ? '' : n ? put(t.pend, { n }) : t.cero; store.set('preguntas', S);
    };
    el.addEventListener('click', e => { const b = e.target.closest('.pq button'); if (b) { S.r[b.dataset.k] = b.dataset.v; draw(); } });
    $('#pqN', el).addEventListener('input', e => { S.q = e.target.value; store.set('preguntas', S); });
    draw();
  };

  // ---------------------------------------------------------------- 5. Siete quejas y un plano
  J['hacer-mapas'] = el => {
    const t = T.mapas, X = [70, 186, 302, 418, 534, 650], Y = [60, 155, 255, 355, 440];
    const V = matchMedia('(max-width: 640px)').matches; // en el móvil el plano se dibuja en vertical, para que quepa entero
    const PX = [62, 160, 262, 364, 462], PY = [70, 190, 310, 430, 550, 670], P = (i, j) => V ? [PX[j], PY[i]] : [X[i], Y[j]], VW = V ? 524 : 720, VH = V ? 710 : 500;
    const ave = o => V ? `M${PX[2]} ${o}V${VH - o}` : `M${o} ${Y[2]}H${VW - o}`;
    const LUG = { cole: [0, 0, '#2f6fa6'], biblio: [3, 0], mercado: [0, 2], farmacia: [1, 2], kiosco: [2, 2], parada: [4, 2], salud: [5, 2], fuente: [1, 4], parque: [5, 4, '#4f9e6b'] };
    const Q = G ? G.shuffle(t.q) : t.q, cuenta = k => G.name(k % G.n), at = Object.fromEntries(Q.map((q, k) => [LUG[q[2]].slice(0, 2).join(), k]));
    let placed = 0, path = [[0, 0]], fase = 0;
    if (G) G.cartas(i => `<p>${esc(t.g.carta)}</p><ul>${Q.map((q, k) => k % G.n === i ? `<li><b>${put(t.queja, { n: k + 1 })}: ${esc(q[0])}</b><span>${T.act.cita[0]}${esc(q[1])}${T.act.cita[1]}</span><span>${esc(t.g.lugar)} <b>${esc(t.lug[q[2]])}</b></span></li>` : '').join('')}</ul>`);
    el.innerHTML = `<div class="mp-card" id="mpQ" role="status"></div>
      <div class="mp-wrap"><svg class="mp${V ? ' mp-v' : ''}" viewBox="0 0 ${VW} ${VH}" role="group" aria-label="${esc(t.plano)}"></svg></div>
      <div class="jg-bar"><button class="btn ghost small" type="button" id="mpU" hidden>${t.atras}</button><p class="jg-msg" id="mpS" role="status"></p></div>`;
    const svg = $('.mp', el), say = s => { $('#mpS', el).textContent = s; };
    const draw = () => {
      let s = `<rect width="${VW}" height="${VH}" fill="#efe6cf"/>`;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
        const park = i === 4 && j === 3, [x0, y0] = P(i, j), [x1, y1] = P(i + 1, j + 1), ini = j === 2 ? 23 : 13, fin = j === 1 ? 23 : 13; // junto a la avenida, más margen
        const [l, a, d, u] = V ? [ini, 13, fin, 13] : [13, ini, 13, fin];
        s += `<rect x="${x0 + l}" y="${y0 + a}" width="${x1 - x0 - l - d}" height="${y1 - y0 - a - u}" rx="5" fill="${park ? '#9cc79a' : ['#e2cfa0', '#e7b7b0', '#cfd9c0', '#d9c3a0'][(i * 2 + j) % 4]}" stroke="#3b2a1e" stroke-width="1.2"/>`;
      }
      s += `<path d="${ave(0)}" stroke="#8f8577" stroke-width="30"/><path d="${ave(0)}" stroke="#fff" stroke-width="2.5" stroke-dasharray="16 12"/>`;
      if (fase) s += `<path class="mp-av" d="${ave(10)}"/>`;
      if (fase === 2 || path.length > 1) s += `<path class="mp-ruta" d="M${path.map(([i, j]) => P(i, j).join(' ')).join('L')}"/>`;
      if (fase) for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const end = path[path.length - 1], inn = path.some(p => p[0] === i && p[1] === j); s += `<g class="mp-n${inn ? ' in' : ''}${end[0] === i && end[1] === j ? ' end' : ''}" data-n="${i},${j}" ${fase === 1 ? 'tabindex="0" role="button"' : ''} aria-label="${esc(`${t.esquina} ${i + 1}-${j + 1}`)}"><circle cx="${P(i, j)[0]}" cy="${P(i, j)[1]}" r="36" fill="transparent"/><circle class="d" cx="${P(i, j)[0]}" cy="${P(i, j)[1]}" r="10"/></g>`; }
      Object.entries(LUG).forEach(([id, [i, j, c]]) => {
        const [x, y] = P(i, j), n = t.lug[id], w = n.length * (V ? 11 : 8.4) + 20, hh = V ? 30 : 24, bx = Math.max(4, Math.min(VW - 4 - w, x - w / 2)), k = Q.findIndex(q => q[2] === id), done = k >= 0 && k < placed;
        s += `<g class="mp-l${done ? ' done' : ''}" data-l="${id}" ${fase ? '' : 'tabindex="0" role="button"'} aria-label="${esc(n)}">${fase ? '' : `<circle cx="${x}" cy="${y}" r="34" fill="transparent"/>`}<rect x="${bx}" y="${y - 22 - hh}" width="${w}" height="${hh}" rx="${hh / 2}" fill="${c || '#fffaf0'}" stroke="#2b2118" stroke-width="1.6"/><text x="${bx + w / 2}" y="${y - (V ? 30.5 : 29.5)}" fill="${c ? '#fff' : '#2b2118'}">${esc(n)}</text>${done ? `<circle class="mp-pin" cx="${x}" cy="${y}" r="15"/><text class="mp-pn" x="${x}" y="${y + 5.5}">${k + 1}</text>` : fase ? '' : `<circle class="mp-dot" cx="${x}" cy="${y}" r="7"/>`}</g>`;
      });
      svg.innerHTML = s;
      const q = Q[placed];
      $('#mpQ', el).innerHTML = q ? `<small>${put(t.queja, { n: placed + 1 })}</small>${G ? `<p>${esc(put(t.g.habla, { p: cuenta(placed) }))}</p><b>${esc(t.g.otras)}</b>` : `<p>${T.act.cita[0]}${esc(q[1])}${T.act.cita[1]}</p><b>${esc(q[0])}</b>`}` : `<p>${esc(t.junto)}</p>${fase === 1 ? `<b>${esc(G ? put(t.g.tramo, { p: cuenta(path.length - 1) }) : t.traza)}</b>` : ''}`;
      $('#mpU', el).hidden = fase !== 1 || path.length < 2;
    };
    const act = e => {
      const l = e.target.closest('[data-l]'), n = e.target.closest('[data-n]');
      if (fase === 0 && l) {
        if (Q[placed][2] !== l.dataset.l) { say(G ? t.g.mal : t.mal); return; }
        placed++; say(G ? `${Q[placed - 1][0]}: ${T.act.cita[0]}${Q[placed - 1][1]}${T.act.cita[1]}` : ''); if (placed === Q.length) fase = 1; draw(); if (e.type === 'keydown' && !fase) { const f = $(`[data-l="${l.dataset.l}"]`, svg); f && f.focus(); } return;
      }
      if (fase !== 1) return;
      const id = n ? n.dataset.n : l ? LUG[l.dataset.l].slice(0, 2).join() : null; if (!id) return;
      const [i, j] = id.split(',').map(Number), [a, b] = path[path.length - 1];
      if (a === i && b === j) return;
      const back = path.findIndex(p => p[0] === i && p[1] === j); if (back >= 0) { path = path.slice(0, back + 1); say(''); draw(); return; }
      if (Math.abs(a - i) + Math.abs(b - j) !== 1) { say(t.lejos); return; }
      if (b === 2 && j === 2) { say(t.ruido); return; }
      if (at[id] != null) { say(put(t.choca, { q: Q[at[id]][0] })); return; }
      path.push([i, j]); say('');
      if (i === 5 && j === 4) { fase = 2; draw(); h.fin(G ? `${t.fin} ${t.g.fin}` : t.fin); return; }
      draw(); if (e.type === 'keydown') { const f = $(`[data-n="${id}"]`, svg); f && f.focus(); }
    };
    svg.addEventListener('click', act);
    svg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(e); } });
    $('#mpU', el).addEventListener('click', () => { path.pop(); say(''); draw(); });
    if (G) G.redraw = draw;
    draw();
    return () => {};
  };

  // ---------------------------------------------------------------- 6. La mesa del aire
  J.controversias = el => {
    const t = T.mesa, A = t.a, ids = Object.keys(A), saved = G ? { s: [], f: [] } : store.get('mesa-aire', { s: [], f: [] });
    // En grupo: cada cual recibe en secreto a varios actores, habla por ellos y defiende las controversias en voz alta
    const lote = reparto(G ? G.shuffle(ids) : []), voz = id => lote.find(x => x[0] === id)[1]; let turno = 0, reloj = 0;
    if (G) G.cartas(i => `<p>${esc(t.g.carta)}</p><ul>${mias(lote, i).map(id => `<li class="k-${A[id][0]}"><b>${esc(A[id][1])}</b><span>${T.act.cita[0]}${esc(A[id][2])}${T.act.cita[1]}</span></li>`).join('')}</ul>`);
    const seat = saved.s.filter(x => A[x]), found = saved.f.filter(k => t.c[k]);
    let talk = seat[seat.length - 1] || null, hint = null;
    el.innerHTML = `${G ? '<p class="turno" id="maT" role="status"></p>' : ''}<div class="ma"><div class="ma-t"><svg class="ma-l" viewBox="0 0 100 100" aria-hidden="true"></svg><div class="ma-c" id="maC" role="status"></div><div id="maS"></div></div>
      <div class="ma-side"><div class="ma-voz" id="maV" role="status"></div>
        ${Object.entries(t.k).map(([k, n]) => `<p class="ma-k k-${k}">${esc(n)}</p><div class="ma-p">${ids.filter(i => A[i][0] === k).map(i => `<button type="button" class="k-${k}" data-a="${i}">${esc(A[i][1])}</button>`).join('')}</div>`).join('')}</div></div>
      <div class="jg-bar"><p class="jg-count" id="maN"></p><button class="btn ghost small" type="button" id="maH">${t.pista}</button><button class="btn ghost small" type="button" id="maX">${t.levantar}</button></div>
      ${G ? '<div class="debate" id="maD" hidden></div>' : ''}<ol class="ma-f" id="maF"></ol>`;
    const draw = () => {
      const R = 43, pos = Object.fromEntries(seat.map((id, k) => { const a = -Math.PI / 2 + k * 2 * Math.PI / seat.length; return [id, [50 + R * Math.cos(a), 50 + R * Math.sin(a)]]; }));
      const live = found.filter(k => pos[t.c[k][0]] && pos[t.c[k][1]]), cur = found.length ? t.c[found[found.length - 1]] : null;
      $('.ma-l', el).innerHTML = live.map(k => { const a = pos[t.c[k][0]], b = pos[t.c[k][1]]; return `<path d="M${a} Q50 50 ${b}"${k === found[found.length - 1] ? ' class="new"' : ''}/>`; }).join('');
      $('#maC', el).innerHTML = `${cur ? `<small>${t.muda}</small>` : ''}<b>${esc(cur ? cur[2] : t.inicio)}</b>`;
      $('#maS', el).innerHTML = seat.map(id => `<button type="button" class="ma-s k-${A[id][0]}${talk === id ? ' on' : ''}" data-s="${id}" style="left:${pos[id][0]}%;top:${pos[id][1]}%">${esc(A[id][1])}</button>`).join('');
      $('#maV', el).innerHTML = talk ? `<b>${esc(G ? put(t.g.dice, { p: G.name(voz(talk)), a: A[talk][1] }) : `${A[talk][1]} ${t.dice}:`)}</b><p>${T.act.cita[0]}${esc(A[talk][2])}${T.act.cita[1]}</p>` : `<p>${t.invita}</p>`;
      $$('[data-a]', el).forEach(b => { b.setAttribute('aria-pressed', String(seat.includes(b.dataset.a))); b.classList.toggle('hint', !!hint && hint.includes(b.dataset.a)); });
      $('#maN', el).textContent = put(t.cuenta, { n: found.length }); $('#maH', el).disabled = found.length === t.c.length;
      $('#maF', el).innerHTML = [...found].reverse().map(k => { const c = t.c[k]; return `<li><small>${esc(A[c[0]][1])} ${t.y} ${esc(A[c[1]][1]).replace(/^El /, 'el ')}</small><b>${esc(c[2])}</b><p>${esc(c[3])}</p></li>`; }).join('');
      if (G) $('#maT', el).innerHTML = put(t.g.turno, { p: `<b>${esc(G.name(turno % G.n))}</b>` }); else store.set('mesa-aire', { s: seat, f: found });
    };
    const debate = c => { // un minuto para cada parte; si las dos son de la misma persona, la siguiente toma la segunda
      const a = voz(c[0]), b = voz(c[1]) === a ? (a + 1) % G.n : voz(c[1]), D = $('#maD', el); clearInterval(reloj); D.hidden = false;
      D.innerHTML = `<h4>${esc(c[2])}</h4><p>${put(t.g.debate, { a: `<b>${esc(G.name(a))}</b>`, x: esc(A[c[0]][1]), b: `<b>${esc(G.name(b))}</b>`, y: esc(A[c[1]][1]) })}</p><div class="row"><button class="btn small" type="button" data-min>${t.g.reloj}</button><b class="reloj" role="timer"></b></div><p>${esc(t.g.tras)}</p>`;
      $('[data-min]', D).addEventListener('click', () => { let s = 120; clearInterval(reloj); const pinta = () => { const q = s > 60 ? a : b; $('.reloj', D).textContent = s ? `${G.name(q)}: ${(s - 1) % 60 + 1} s` : t.g.tiempo; }; pinta(); reloj = setInterval(() => { if (!D.isConnected || --s < 0) { clearInterval(reloj); return; } pinta(); }, 1000); });
      D.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'nearest' });
    };
    el.addEventListener('click', e => {
      const s = e.target.closest('[data-s]'); if (s) { talk = s.dataset.s; draw(); return; }
      const b = e.target.closest('[data-a]'); if (!b) return; const id = b.dataset.a, i = seat.indexOf(id), was = found.length;
      if (i >= 0) { seat.splice(i, 1); if (talk === id) talk = seat[seat.length - 1] || null; } else { seat.push(id); talk = id; turno++; }
      t.c.forEach((c, k) => { if (!found.includes(k) && seat.includes(c[0]) && seat.includes(c[1])) found.push(k); });
      if (found.length > was) hint = null;
      draw(); if (G && found.length > was) debate(t.c[found[found.length - 1]]);
      if (found.length === t.c.length && found.length > was) h.fin(G ? `${t.fin} ${t.g.fin}` : t.fin);
    });
    $('#maH', el).addEventListener('click', () => { const c = t.c.find((_, k) => !found.includes(k)); if (!c) return; hint = [c[0], c[1]]; draw(); $('#maV', el).innerHTML = `<p>${t.pistaT} <b>${esc(A[c[0]][1])}</b> ${t.y} <b>${esc(A[c[1]][1])}</b>.</p>`; });
    $('#maX', el).addEventListener('click', () => { seat.length = 0; found.length = 0; talk = hint = null; if (G) { clearInterval(reloj); $('#maD', el).hidden = true; turno = 0; } draw(); });
    if (G) G.redraw = draw;
    draw();
    if (found.length === t.c.length) h.fin(t.fin, true);
    return () => { clearInterval(reloj); if (!G) store.set('mesa-aire', { s: [], f: [] }); };
  };

  // ---------------------------------------------------------------- 7. El taller de cometas
  J['echar-a-volar'] = el => {
    const t = T.volar, R = ['x', 'y', 'z'], P = Object.keys(t.preg), COL = { con: '#f2b233', desde: '#1b7d78', como: '#c73a27' };
    const S = G ? { i: [0, 0, 0], hold: [0, 0, 0], own: '', r: {} } : store.get('cometa', { i: [0, 0, 0], hold: [0, 0, 0], own: '', r: {} });
    const pal = [null, null, null], ya = () => !G || pal.every(Boolean); // en grupo: tres palabras escritas a ciegas
    const val = k => G ? (ya() ? pal[k] : pal[k] ? '✓' : '…') : k === 0 && S.own ? S.own : t[R[k]][S.i[k]];
    const ysi = () => put(t.ysi, { x: val(0), y: val(1), z: val(2) }).replace(/ a el /g, ' al ');
    const bow = (x, y, c) => `<path d="M${x - 13} ${y - 8}L${x + 13} ${y + 8}V${y - 8}L${x - 13} ${y + 8}Z" fill="${c}" stroke="#2b2118" stroke-width="1.5"/>`;
    const kite = n => `<path d="M0 -62L42 -12L0 62L-42 -12Z" fill="#fffaf0"/><path d="M0 -62V-12H-42Z" fill="#c73a27"/><path d="M0 -62L42 -12H0Z" fill="#f2b233"/><path d="M-42 -12H0V62Z" fill="#2f6fa6"/><path d="M42 -12H0V62Z" fill="#4f9e6b"/><path d="M0 -62L42 -12L0 62L-42 -12ZM0 -62V62M-42 -12H42" fill="none" stroke="#2b2118" stroke-width="2"/><path d="M0 62q-14 22 0 44t0 44t0 40" fill="none" stroke="#2b2118" stroke-width="2"/>${n.map((k, i) => bow(0, 92 + i * 38, COL[k])).join('')}`;
    const done = () => P.filter(k => (S.r[k] || '').trim());
    el.innerHTML = `
      <div class="vl-reels">${t.rol.map((r, k) => `<div class="vl-r"><small>${esc(r)}</small><b data-w="${k}"></b><button type="button" data-h="${k}"></button></div>`).join('')}</div>
      <div class="jg-bar"${G ? ' hidden' : ''}><button class="btn" type="button" id="vlT">${t.tirar}</button><label class="vl-own ui">${t.propia}<input type="text" id="vlO" maxlength="60" value="${esc(S.own)}" placeholder="${esc(t.propiaP)}"></label></div>
      <p class="vl-q" id="vlQ" role="status"></p>
      <div class="vl"${G ? ' id="vlG" hidden' : ''}><svg class="vl-sky" viewBox="0 0 300 560" aria-hidden="true"><rect width="300" height="560" fill="#b7dbe4"/><g fill="#fffaf0" opacity=".85"><ellipse cx="70" cy="120" rx="52" ry="15"/><ellipse cx="238" cy="210" rx="46" ry="14"/><ellipse cx="60" cy="330" rx="40" ry="12"/></g>
          <g fill="#efe3c6" stroke="#3b2a1e" stroke-width="1.6"><path d="M0 500H60V560H0Z" fill="#b4553f"/><path d="M60 480H120V560H60Z" fill="#d9b273"/><path d="M190 510L240 482L290 510V560H190Z"/></g><path id="vlL" fill="none" stroke="#2b2118" stroke-width="1.6"/><g id="vlK" class="vl-k"></g></svg>
        <div class="vl-p">${P.map(k => `<label class="${k}"><b>${esc(t.preg[k][0])}</b>${G ? `<small data-q="${k}"></small>` : ''}<span>${esc(t.preg[k][1])}</span><textarea data-r="${k}" rows="2" maxlength="220" placeholder="${esc(t.escribe)}">${esc(S.r[k] || '')}</textarea></label>`).join('')}<p class="jg-count" id="vlN" role="status"></p></div></div>
      <div id="vlC"></div>`;
    let ended = false;
    const cartel = () => {
      const all = done().length === 3;
      $('#vlC', el).innerHTML = all ? `<h4>${t.cartel}</h4><article class="cartel"><svg viewBox="-60 -80 120 285" aria-hidden="true">${kite(P)}</svg><div><h5>${esc(put(t.titulo, { x: val(0) }))}</h5><p class="c-ysi">${esc(ysi())}</p>${P.map(k => `<p class="${k}"><b>${esc(t.preg[k][0])}</b> ${esc(S.r[k])}</p>`).join('')}<small>${G ? `${esc(put(t.g.firma, { p: G.names().join(', ') }))} · ` : ''}${t.pie}</small></div></article><div class="row no-print"><button class="btn small" type="button" id="vlP">${t.imprimir}</button><button class="btn ghost small" type="button" id="vlY">${t.copiar}</button></div>` : '';
      if (!all) return;
      $('#vlP', el).addEventListener('click', () => { document.body.classList.add('solo-cartel'); window.print(); setTimeout(() => document.body.classList.remove('solo-cartel'), 500); });
      $('#vlY', el).addEventListener('click', () => h.copy(`${put(t.titulo, { x: val(0) })}\n\n${ysi()}\n\n${P.map(k => `${t.preg[k][0]}: ${S.r[k]}`).join('\n')}\n`));
    };
    const draw = () => {
      R.forEach((_, k) => { $(`[data-w="${k}"]`, el).textContent = val(k); const b = $(`[data-h="${k}"]`, el); if (G) { b.textContent = put(pal[k] ? t.g.cambia : t.g.escribe, { p: G.name(k % G.n) }); return; } b.textContent = S.hold[k] ? t.suelta : t.fijar; b.setAttribute('aria-pressed', String(!!S.hold[k])); });
      if (G) { $('#vlG', el).hidden = !ya(); P.forEach((k, i) => { $(`[data-q="${k}"]`, el).textContent = put(t.g.contesta, { p: G.name((i + 3) % G.n) }); }); }
      $('#vlQ', el).textContent = ya() ? ysi() : t.g.falta;
      const n = done(), y = 330 - n.length * 82; $('#vlK', el).innerHTML = kite(n); $('#vlK', el).style.transform = `translate(150px, ${y}px)`; $('#vlL', el).setAttribute('d', `M150 ${y - 12}Q185 ${(y + 520) / 2} 152 545`);
      $('#vlN', el).textContent = put(t.altura, { n: n.length }); cartel(); if (!G) store.set('cometa', S);
    };
    const palabra = k => G.secreto(G.name(k % G.n), t.g.abrir, `<h4>${esc(t.g.pide[k])}</h4><label class="ui">${esc(t.g.articulo)}<input type="text" maxlength="60" value="${esc(pal[k] || '')}"></label><button class="btn ghost small" type="button" data-idea>${t.g.idea}</button>`, d => {
      const inp = $('input', d); inp.focus(); $('[data-idea]', d).addEventListener('click', () => { inp.value = t[R[k]][rnd(t[R[k]].length)]; });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); d.close(); } });
      d.addEventListener('close', () => { pal[k] = inp.value.trim() || pal[k]; draw(); });
    });
    let spin = 0;
    $('#vlT', el).addEventListener('click', () => {
      if (S.own && !S.hold[0]) { S.own = ''; $('#vlO', el).value = ''; }
      let left = reduce() ? 1 : 9; clearInterval(spin);
      const go = () => { if (!el.isConnected) { clearInterval(spin); return; } R.forEach((r, k) => { if (!S.hold[k]) S.i[k] = (S.i[k] + 1 + rnd(t[r].length - 1)) % t[r].length; }); draw(); if (--left <= 0) clearInterval(spin); };
      if (left === 1) go(); else spin = setInterval(go, 75);
    });
    $$('[data-h]', el).forEach(b => b.addEventListener('click', () => { if (G) { palabra(+b.dataset.h); return; } S.hold[b.dataset.h] = S.hold[b.dataset.h] ? 0 : 1; draw(); }));
    $('#vlO', el).addEventListener('input', e => { S.own = e.target.value.trim(); S.hold[0] = S.own ? 1 : 0; draw(); });
    el.addEventListener('input', e => { const k = e.target.dataset.r; if (k) { S.r[k] = e.target.value; draw(); } });
    el.addEventListener('change', e => { if (e.target.dataset.r && done().length === 3 && !ended) { ended = true; h.fin(G ? `${t.fin} ${t.g.fin}` : t.fin); } });
    if (G) G.redraw = draw;
    draw(); if (done().length === 3) { ended = true; h.fin(t.fin, true); }
    return () => G ? 0 : store.set('cometa', { i: [rnd(10), rnd(10), rnd(10)], hold: [0, 0, 0], own: '', r: {} });
  };

  return J;
};

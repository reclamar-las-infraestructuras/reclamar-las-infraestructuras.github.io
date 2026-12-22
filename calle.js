/* Reclamar las infraestructuras · jugar en la calle
   Cada juego es una salida en tres tiempos: antes de salir (tareas y cuaderno), en la calle y la puesta en común.
   El cuaderno se imprime y se dibuja a mano; el mural junta las fotos y los dibujos del grupo sin sacarlos del navegador.
   Los textos están en interfaz.json e interfaz.en.json (salida). */
window.RI_CALLE = (h) => {
  'use strict';
  const { $, $$, esc, store, T, reduce } = h;
  const s = T.salida, u = s.ui, MIN = 2, MAX = 12;
  const put = (t, o) => t.replace(/\{(\w+)\}/g, (m, k) => o[k] != null ? o[k] : m);

  // ---------------------------------------------------------------- el grupo
  const gente = () => {
    const n = Math.max(MIN, Math.min(MAX, store.get('salida-n', 5))), l = (store.get('grupo', null) || {}).nombres || [];
    return Array.from({ length: n }, (_, i) => (l[i] || '').trim() || put(T.act.grupo.persona, { n: i + 1 }));
  };

  // ---------------------------------------------------------------- el cuaderno de campo: una hoja A4 por juego
  const raya = n => '<i></i>'.repeat(n);
  const caja = (t, dentro = '', c = '') => `<div class="ho-b ${c}"><b>${esc(t)}</b>${dentro}</div>`;
  const pista = partes => `<svg viewBox="0 0 200 100" aria-hidden="true"><rect x="1" y="1" width="198" height="98"/><path d="M100 1V99M1 32H26V68H1M199 32H174V68H199"/>${partes ? `<path class="d" d="M50 1V99M150 1V99M1 50H199"/>${Array.from({ length: 8 }, (_, k) => `<text x="${(k % 4) * 50 + 5}" y="${k > 3 ? 60 : 11}">${k + 1}</text>`).join('')}` : '<circle cx="100" cy="50" r="13"/>'}</svg>`;
  const HOJA = {
    'sacar-a-la-luz': l => `<div class="ho-4">${Array.from({ length: 4 }, (_, k) => `<div class="ho-c">${caja(`${k + 1}. ${l[0]}`, '', 'g')}${l.slice(1).map(x => `<p>${esc(x)}</p>`).join('')}</div>`).join('')}</div>`,
    hablar: l => `${caja(l[0], '', 'g3')}<div class="ho-2 g2">${caja(l[1], raya(6), 'r')}${caja(l[2], raya(6), 'r')}</div>${caja(l[3], raya(3), 'r')}`,
    complicidades: l => `${caja(l[0], pista(false), 'p')}${caja(l[1], pista(true), 'p')}${caja(l[2], raya(3), 'r g')}`,
    'buscar-las-cosquillas': l => `<table><thead><tr>${l.slice(0, 4).map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${`<tr>${'<td></td>'.repeat(4)}</tr>`.repeat(7)}</tbody></table>${caja(l[4], '', 'g cuad')}${caja(l[5], raya(2), 'r')}`,
    'hacer-mapas': l => `${caja(l[0], '', 'g3')}<div class="ho-b"><b>${esc(l[1])}</b><div class="ho-s">${'<p><span></span></p>'.repeat(6)}</div></div>`,
    controversias: l => `<div class="ho-t"><b>${esc(l[0])}</b><i></i></div><p class="ho-d">${esc(l[1])}</p>${l.slice(2).map(x => caja(x, raya(3), 'r g')).join('')}`,
    'echar-a-volar': l => `<p class="ho-f">${esc(l[0])} <i></i>, <i></i></p><div class="ho-2 g3">${caja(l[1], '', 'g')}${caja(l[2], '', 'g')}</div>${caja(l[3], raya(3), 'r')}${caja(l[4], raya(4), 'r')}`
  };
  const hoja = j => `<article class="hoja h-${j.id}" aria-label="${esc(u.hojaA)}"><header><b>${esc(put(u.hojaT, { n: j.num }))}</b><strong>${esc(j.title)}</strong></header><div class="ho-q">${u.hojaQ.map(x => `<span>${esc(x)}</span>`).join('')}</div>${HOJA[j.id](s[j.id].hoja)}<footer>Reclamar las infraestructuras · CC BY-SA</footer></article>`;
  const imprimir = j => {
    const d = document.createElement('div'); d.id = 'imprenta'; d.innerHTML = hoja(j); document.body.append(d); document.body.classList.add('solo-hoja');
    window.print(); setTimeout(() => { d.remove(); document.body.classList.remove('solo-hoja'); }, 500);
  };

  // ---------------------------------------------------------------- el mural: fotos en IndexedDB (o en memoria, si no se puede)
  const mem = {};
  const abrir = () => new Promise(ok => { try { const r = indexedDB.open('ri-mural', 1); r.onupgradeneeded = () => r.result.createObjectStore('m'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch (e) { ok(null); } });
  const leer = id => abrir().then(b => b ? new Promise(ok => { const q = b.transaction('m').objectStore('m').get(id); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); }) : mem[id] || []);
  const guardar = (id, l) => { mem[id] = l; return abrir().then(b => { if (b) b.transaction('m', 'readwrite').objectStore('m').put(l, id); }).catch(() => {}); };
  const reducir = f => new Promise((ok, ko) => {
    const url = URL.createObjectURL(f), i = new Image();
    i.onload = () => { const k = Math.min(1, 1400 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .82)); };
    i.onerror = () => { URL.revokeObjectURL(url); ko(); }; i.src = url;
  });
  const mural = (el, j) => {
    const g = s[j.id], m = u.mural; let L = [];
    el.innerHTML = `<h4>${m.t}</h4><p>${esc(g.mural)}</p>
      <div class="row"><label class="btn">${m.subir}<input type="file" accept="image/*" multiple class="visually-hidden"></label><button class="btn ghost" type="button" data-pase hidden>${m.pase}</button><button class="btn ghost small" type="button" data-vaciar hidden>${m.vaciar}</button></div>
      <p class="mu-p ui">${m.priv}</p><p class="mu-e ui" role="status"></p><div class="mu-g"></div>`;
    const caja = $('.mu-g', el), aviso = $('.mu-e', el);
    const draw = () => {
      $('[data-pase]', el).hidden = $('[data-vaciar]', el).hidden = !L.length;
      caja.innerHTML = L.map((f, k) => `<figure><button type="button" class="mu-f" data-ver="${k}" aria-label="${esc(put(m.ver, { n: k + 1 }))}"><img src="${f.src}" alt=""></button><figcaption>
        <input type="text" maxlength="80" data-c="t" data-k="${k}" value="${esc(f.t)}" placeholder="${esc(m.que)}" aria-label="${esc(m.que)}">
        <select data-c="q" data-k="${k}" aria-label="${esc(m.quien)}"><option value="">${m.quien}</option>${[...new Set([...gente(), f.q].filter(Boolean))].map(p => `<option${p === f.q ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>
        <button type="button" class="xbtn" data-x="${k}" aria-label="${esc(put(m.quitar, { n: k + 1 }))}">×</button></figcaption></figure>`).join('');
    };
    const pase = i => {
      const d = document.createElement('dialog'); d.className = 'pase'; d.setAttribute('aria-label', m.pase); document.body.append(d);
      const pinta = f => { const x = L[i]; d.innerHTML = `<img src="${x.src}" alt="${esc(x.t || put(m.ver, { n: i + 1 }))}"><div class="pa-t"><p class="hand">${esc(g.preguntas[i % g.preguntas.length])}</p><p class="ui">${esc([x.t, x.q].filter(Boolean).join(' · '))}${x.t || x.q ? ' · ' : ''}<span>${i + 1}/${L.length}</span></p></div><div class="pa-b"><button type="button" class="btn ghost" data-p="-1">${m.antes}</button><button type="button" class="btn" data-p="1">${m.sig}</button><button type="button" class="btn ghost" data-p="0">${m.cerrar}</button></div>`; $(`[data-p="${f}"]`, d).focus(); };
      const ir = v => { if (!v) return d.close(); i = (i + v + L.length) % L.length; pinta(v); };
      d.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) ir(+b.dataset.p); });
      d.addEventListener('keydown', e => { if (e.key === 'ArrowRight') ir(1); if (e.key === 'ArrowLeft') ir(-1); });
      d.addEventListener('close', () => d.remove()); d.showModal(); pinta(1);
    };
    $('input[type=file]', el).addEventListener('change', async e => {
      const fs = [...e.target.files]; e.target.value = ''; let mal = 0; aviso.textContent = m.cargando;
      for (const f of fs) { try { L.push({ src: await reducir(f), t: '', q: '' }); } catch (x) { mal++; } }
      aviso.textContent = mal ? put(m.mal, { n: mal }) : ''; draw(); guardar(j.id, L);
    });
    el.addEventListener('input', e => { const { k, c } = e.target.dataset; if (c) { L[k][c] = e.target.value; guardar(j.id, L); } });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ver) pase(+b.dataset.ver);
      else if ('pase' in b.dataset) pase(0);
      else if (b.dataset.x) { L.splice(+b.dataset.x, 1); draw(); guardar(j.id, L); }
      else if ('vaciar' in b.dataset) { if (b.dataset.si) { L = []; draw(); guardar(j.id, L); b.textContent = m.vaciar; delete b.dataset.si; } else { b.dataset.si = 1; b.textContent = m.seguro; } }
    });
    leer(j.id).then(l => { if (el.isConnected && !L.length) { L = l; draw(); } });
    return draw;
  };

  // ---------------------------------------------------------------- la salida completa
  // utiles: { antes, calle, comun } → HTML de las herramientas de cada tiempo
  const html = (j, utiles) => {
    const g = s[j.id], lista = l => `<ol class="sa-l">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
    const fase = (k, dentro) => `<section class="sa-f" id="fase-${k}" aria-labelledby="fase-${k}-t"><h3 id="fase-${k}-t"><span>${{ antes: 1, calle: 2, comun: 3 }[k]}</span>${u.fases[k]}</h3>${dentro}</section>`;
    return `<section class="activity sa ${j.part}" aria-labelledby="saT">
      <p class="jg-k ui"><b>${u.calle}</b> ${esc(g.gente)} · ${esc(g.tiempo)}</p>
      <h2 id="saT">${esc(g.t)}</h2><p class="jg-i">${esc(g.intro)}</p>
      <p class="sa-m ui"><b>${u.llevad}</b> ${g.llevad.map(x => `<span>${esc(x)}</span>`).join('')}</p>
      ${fase('antes', `${lista(g.antes)}
        <div class="sa-g"><div class="sa-r"></div>
        <div class="sa-c"><h4>${u.cuaderno}</h4><p>${esc(g.cuaderno)}</p><button type="button" class="hoja-v" data-imprime aria-label="${esc(u.imprimir)}">${hoja(j)}</button><button class="btn" type="button" data-imprime>${u.imprimir}</button><p class="mu-p ui">${u.sinImpresora}</p></div></div>${utiles.antes || ''}`)}
      ${fase('calle', `${lista(g.calle)}<p class="sa-n">${esc(g.nota || u.permiso)}</p>${utiles.calle || ''}`)}
      ${fase('comun', `${lista(g.comun)}<div class="mural"></div>${utiles.comun || ''}
        <div class="sa-p"><h4>${u.hablad}</h4><ul>${g.preguntas.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`)}
    </section>`;
  };
  const mount = (el, j, alCambiar) => {
    const g = s[j.id], caja = $('.sa-r', el); let desde = store.get(`turno-${j.id}`, 0);
    const pinta = mural($('.mural', el), j);
    const draw = foco => {
      const P = gente(), N = (store.get('grupo', null) || {}).nombres || [];
      caja.innerHTML = `<div class="gr-h"><h4>${u.tareas}</h4><div class="gr-n" role="group" aria-label="${esc(T.act.grupo.cuantas)}"><button type="button" data-d="-1" aria-label="${esc(T.act.grupo.menos)}">−</button><b>${put(T.act.grupo.sois, { n: P.length })}</b><button type="button" data-d="1" aria-label="${esc(T.act.grupo.mas)}">+</button></div></div>
        <ul class="sa-t">${P.map((p, i) => { const x = g.tareas[(i + desde) % g.tareas.length]; return `<li><input type="text" maxlength="14" data-n="${i}" value="${esc(N[i] || '')}" placeholder="${esc(put(T.act.grupo.persona, { n: i + 1 }))}" aria-label="${esc(put(T.act.grupo.nombre, { n: i + 1 }))}"><span><b>${esc(x[0])}</b>${esc(x[1])}</span></li>`; }).join('')}</ul>
        ${P.length < g.tareas.length ? `<p class="mu-p ui">${u.faltan}</p>` : ''}<button class="btn ghost small" type="button" data-rota>${u.rotar}</button>`;
      if (foco) $(foco, caja).focus({ preventScroll: true });
    };
    caja.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.d) { store.set('salida-n', Math.max(MIN, Math.min(MAX, gente().length + +b.dataset.d))); draw(`[data-d="${b.dataset.d}"]`); pinta(); alCambiar(gente()); }
      else { desde = (desde + 1) % g.tareas.length; store.set(`turno-${j.id}`, desde); draw('[data-rota]'); }
    });
    caja.addEventListener('input', e => { const S = store.get('grupo', null) || {}; S.nombres = S.nombres || []; S.nombres[e.target.dataset.n] = e.target.value; store.set('grupo', S); });
    caja.addEventListener('change', () => { pinta(); alCambiar(gente()); });
    $$('[data-imprime]', el).forEach(b => b.addEventListener('click', () => imprimir(j)));
    draw(); alCambiar(gente());
  };
  return { html, mount, gente };
};

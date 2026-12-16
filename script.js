/* NocturnaTV: catálogo + reproductor propio. Sin dependencias. */
const $ = s => document.querySelector(s);
// Almacenamiento local seguro (favoritos, historial, posiciones)
const LS = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
};
let CAT = [], MEDIA = '', view = 'home';
let favs = LS.get('favs', []), hist = LS.get('hist', []), pos = LS.get('pos', {});
let cur = null, hideT;

const fmt = s => { s = Math.floor(s || 0); const h = s / 3600 | 0, m = (s % 3600) / 60 | 0, c = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(c).padStart(2, '0') };
const url = p => /^https?:/.test(p) ? p : MEDIA + p;
const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- Arranque ---------- */
async function init() {
  if (!LS.get('age18', false)) $('#gate').hidden = false;
  $('#gateYes').onclick = () => { LS.set('age18', true); $('#gate').hidden = true };
  $('#gateNo').onclick = () => location.href = 'https://www.google.com';
  try {
    const d = await (await fetch('videos.json')).json();
    CAT = d.videos; MEDIA = d.mediaBase || '';
  } catch { $('#main').innerHTML = '<p class="empty">No se pudo cargar videos.json. Ábrelo desde un servidor (GitHub Pages), no con file://.</p>'; return }
  buildMenu(); route(); initPlayer();
}

/* ---------- Menú y navegación ---------- */
function buildMenu() {
  const cats = [...new Set(CAT.map(v => v.category))];
  $('#side').innerHTML =
    `<a href="#home">Inicio</a><a href="#favs">Favoritos</a><a href="#hist">Historial</a><h3>Categorías</h3>` +
    cats.map(c => `<a href="#cat/${encodeURIComponent(c)}">${esc(c)}</a>`).join('');
  $('#side').onclick = e => { if (e.target.tagName === 'A') toggleMenu(false) };
}
function toggleMenu(o) { $('#side').classList.toggle('open', o); $('#scrim').classList.toggle('show', o) }
$('#menuBtn').onclick = () => toggleMenu(true);
$('#scrim').onclick = () => toggleMenu(false);
window.addEventListener('hashchange', route);
$('#q').addEventListener('input', e => { view = 'search'; render(e.target.value.trim()) });

function route() {
  const h = decodeURIComponent(location.hash.slice(1) || 'home');
  $('#q').value = '';
  view = h; render();
  document.querySelectorAll('#side a').forEach(a => a.classList.toggle('on', decodeURIComponent(a.getAttribute('href').slice(1)) === h));
}

/* ---------- Catálogo ---------- */
function card(v) {
  const p = pos[v.id], pct = p && v.duration ? Math.min(100, p / v.duration * 100) : 0;
  return `<div class="card" data-id="${v.id}">
    <div class="th" style="background-image:url('${esc(url(v.thumb))}')"><span class="dur">${fmt(v.duration)}</span>${pct ? `<span class="prog" style="width:${pct}%"></span>` : ''}</div>
    <button class="heart ${favs.includes(v.id) ? 'on' : ''}" data-fav="${v.id}" aria-label="Favorito">${favs.includes(v.id) ? '♥' : '♡'}</button>
    <div class="meta"><b>${esc(v.title)}</b><small>${esc(v.category)}</small></div></div>`;
}
const section = (t, list) => list.length ? `<h2 class="sec">${t}</h2><div class="grid">${list.map(card).join('')}</div>` : '';
const byIds = ids => ids.map(i => CAT.find(v => v.id === i)).filter(Boolean);

// Recomendaciones: videos no vistos, puntuados por categorías de favoritos e historial
function recommend() {
  const liked = byIds([...favs, ...hist]).map(v => v.category);
  return CAT.filter(v => !hist.includes(v.id))
    .map(v => [v, liked.filter(c => c === v.category).length]).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 6);
}

function render(q) {
  let h = '';
  if (view === 'search') {
    const s = (q || '').toLowerCase();
    const r = s ? CAT.filter(v => (v.title + ' ' + v.category + ' ' + (v.description || '')).toLowerCase().includes(s)) : CAT;
    h = r.length ? section(s ? `Resultados para “${esc(q)}”` : 'Todos los videos', r) : '<p class="empty">Sin resultados. Prueba con otra palabra.</p>';
  } else if (view === 'favs') {
    h = favs.length ? section('Favoritos', byIds(favs)) : '<p class="empty">Aún no tienes favoritos. Toca el corazón de un video para guardarlo.</p>';
  } else if (view === 'hist') {
    h = hist.length ? section('Historial', byIds(hist)) + '<p class="empty"><button class="btn ghost" id="clr">Borrar historial</button></p>' : '<p class="empty">Todavía no has visto nada.</p>';
  } else if (view.startsWith('cat/')) {
    const c = view.slice(4); h = section(esc(c), CAT.filter(v => v.category === c));
  } else {
    const cont = byIds(hist).filter(v => pos[v.id] && pos[v.id] < v.duration - 5);
    h = section('Continuar viendo', cont) + section('Recomendados', recommend()) + section('Todos los videos', CAT);
  }
  $('#main').innerHTML = h;
  const c = $('#clr'); if (c) c.onclick = () => { hist = []; LS.set('hist', hist); render() };
}
// Delegación de eventos: abrir video / favorito
$('#main').addEventListener('click', e => {
  const f = e.target.closest('[data-fav]');
  if (f) { toggleFav(f.dataset.fav); return }
  const c = e.target.closest('.card'); if (c) openVideo(c.dataset.id);
});
function toggleFav(id) {
  favs = favs.includes(id) ? favs.filter(x => x !== id) : [id, ...favs];
  LS.set('favs', favs); if (view === 'search') render($('#q').value.trim()); else render(); syncFav();
}

/* ---------- Reproductor propio ---------- */
const V = () => $('#v');
function initPlayer() {
  const v = V(), ctrl = $('#ctrl');
  const toggle = () => v.paused ? v.play() : v.pause();
  $('#pp').onclick = $('#big').onclick = e => { e.stopPropagation(); toggle() };
  v.onplay = v.onpause = () => { const i = v.paused ? '▶' : '❚❚'; $('#pp').textContent = $('#big').textContent = i; $('#big').style.display = v.paused ? '' : 'none'; wake() };
  v.ontimeupdate = () => {
    if (!v.duration) return;
    $('#seek').value = v.currentTime / v.duration * 1000;
    $('#time').textContent = fmt(v.currentTime) + ' / ' + fmt(v.duration);
    if (cur && (Math.floor(v.currentTime) % 3 === 0)) { pos[cur.id] = v.currentTime; LS.set('pos', pos) } // recordar posición
  };
  v.onended = () => { if (cur) { delete pos[cur.id]; LS.set('pos', pos) } };
  $('#seek').oninput = e => { if (v.duration) v.currentTime = e.target.value / 1000 * v.duration };
  $('#vol').oninput = e => { v.volume = e.target.value; v.muted = false; $('#mute').textContent = v.volume ? '🔊' : '🔇' };
  $('#mute').onclick = () => { v.muted = !v.muted; $('#mute').textContent = v.muted ? '🔇' : '🔊' };
  const speeds = [0.5, 1, 1.25, 1.5, 2];
  $('#speed').onclick = () => { const n = speeds[(speeds.indexOf(v.playbackRate) + 1) % speeds.length]; v.playbackRate = n; $('#speed').textContent = n + 'x' };
  $('#fs').onclick = async () => {
    const st = $('#stage');
    if (document.fullscreenElement) { await document.exitFullscreen(); try { screen.orientation.unlock() } catch {} }
    else { try { await (st.requestFullscreen || st.webkitRequestFullscreen).call(st); await screen.orientation.lock('landscape') } catch {} }
  };
  $('#closeBtn').onclick = closeVideo;
  $('#pfav').onclick = () => cur && toggleFav(cur.id);
  // Toque: muestra/oculta controles. Doble toque a los lados: ±10 s
  let last = 0;
  $('#stage').addEventListener('click', e => {
    if (e.target.closest('.bar-bot,.bar-top,.big')) return wake();
    const now = Date.now();
    if (now - last < 300 && v.duration) {
      const r = $('#stage').getBoundingClientRect(), left = e.clientX < r.left + r.width / 2;
      v.currentTime += left ? -10 : 10; msg(left ? '−10 s' : '+10 s');
    } else ctrl.classList.contains('hide') ? wake() : (!v.paused && ctrl.classList.add('hide'));
    last = now;
  });
  document.addEventListener('keydown', e => {
    if ($('#player').hidden) return;
    if (e.key === ' ') { e.preventDefault(); toggle() } else if (e.key === 'ArrowRight') v.currentTime += 10; else if (e.key === 'ArrowLeft') v.currentTime -= 10; else if (e.key === 'Escape') closeVideo();
  });
}
function wake() { const c = $('#ctrl'); c.classList.remove('hide'); clearTimeout(hideT); if (!V().paused) hideT = setTimeout(() => c.classList.add('hide'), 3000) }
function msg(t) { const m = $('#skipMsg'); m.textContent = t; m.classList.add('show'); setTimeout(() => m.classList.remove('show'), 600) }
function syncFav() { if (cur) $('#pfav').textContent = favs.includes(cur.id) ? '♥ En favoritos' : '♡ Favorito' }

function openVideo(id) {
  cur = CAT.find(v => v.id === id); if (!cur) return;
  const v = V();
  $('#player').hidden = false; document.body.style.overflow = 'hidden';
  $('#ptitle').textContent = $('#pname').textContent = cur.title;
  $('#pdesc').textContent = cur.description || '';
  v.poster = url(cur.thumb); v.src = url(cur.src); // carga progresiva: solo metadatos hasta pulsar play
  v.addEventListener('loadedmetadata', () => { if (pos[cur.id] > 3) v.currentTime = pos[cur.id] }, { once: true });
  v.play().catch(() => {});
  hist = [id, ...hist.filter(x => x !== id)].slice(0, 50); LS.set('hist', hist);
  syncFav(); wake();
}
function closeVideo() {
  const v = V(); if (cur) { pos[cur.id] = v.currentTime; LS.set('pos', pos) }
  v.pause(); v.removeAttribute('src'); v.load();
  if (document.fullscreenElement) document.exitFullscreen();
  $('#player').hidden = true; document.body.style.overflow = ''; cur = null; render();
}
init();

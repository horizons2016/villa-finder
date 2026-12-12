// RAI Smart Property — browser UI.
import { STR } from './i18n.js';
import { parseLatLng, validateCoord } from './core/geo.js';
import { CRITERIA, PROFILES, scoreLocation, sensitivity } from './core/scoring.js';
import { assess } from './assess.js';
import { explain } from './explain.js';
import * as OM from './providers/openmeteo.js';
import * as OSM from './providers/osm.js';
import { rowToObj, TYPE_LABEL } from './engines/market.js';

/* global L */
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: d }) : esc(v ?? '—'));
const SAVE_KEY = 'rsp.saved.v1';

const state = {
  lang: safeGet('rsp.lang') || 'ar',
  point: null,
  weights: { ...PROFILES.family },
  dests: [],
  listings: null,
  registry: null,
  last: null,
};
const S = () => STR[state.lang];

/* ---------- storage (best-effort) ---------- */
function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } }
function loadSaved() { try { return JSON.parse(safeGet(SAVE_KEY) || '[]'); } catch { return []; } }

/* ---------- i18n ---------- */
function applyLang() {
  const s = S();
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach((el) => { const v = s[el.dataset.t]; if (typeof v === 'string') el.textContent = v; });
  document.querySelectorAll('[data-ph]').forEach((el) => { el.placeholder = s[el.dataset.ph]; });
  fillSelect($('#purpose'), s.purposes, $('#purpose').value || 'family');
  fillSelect($('#ptype'), s.types, $('#ptype').value || 'v');
  renderWeights();
  if (state.last) renderReport(state.last);
  renderCompare();
  renderMethod();
}
function fillSelect(sel, obj, val) { sel.innerHTML = Object.entries(obj).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join(''); sel.value = val; }

/* ---------- tabs ---------- */
function showTab(id) {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === id));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.id === `tab-${id}`));
  if (id === 'analyze') setTimeout(() => map.invalidateSize(), 50);
  if (id === 'profile' && pmap) setTimeout(() => pmap.invalidateSize(), 50);
}
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

/* ---------- map ---------- */
const osmTiles = () => L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' });
const satTiles = () => L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' });
const map = L.map('map', { zoomControl: true }).setView([23.59, 58.25], 11);
const base = { OSM: osmTiles().addTo(map), Satellite: satTiles() };
const layers = { radius: L.layerGroup().addTo(map), features: L.layerGroup().addTo(map), listings: L.layerGroup(), water: L.layerGroup().addTo(map) };
L.control.layers(base, { 'Listings': layers.listings, 'Services': layers.features, 'Wadis / roads': layers.water }).addTo(map);
let marker = null;
map.on('click', (e) => setPoint(e.latlng.lat, e.latlng.lng));

function setPoint(lat, lng, info) {
  const v = validateCoord(lat, lng);
  if (!v.ok) return msg(S().invalid, true);
  state.point = { lat: v.lat, lng: v.lng };
  if (marker) marker.setLatLng([v.lat, v.lng]); else marker = L.marker([v.lat, v.lng], { icon: pinIcon() }).addTo(map);
  layers.radius.clearLayers();
  L.circle([v.lat, v.lng], { radius: +$('#radius').value, color: '#0f5c4d', weight: 1, fillOpacity: 0.04 }).addTo(layers.radius);
  $('#coords').value = `${v.lat.toFixed(6)}, ${v.lng.toFixed(6)}`;
  msg(info || (v.inOman ? '✓' : S().outsideOman));
}
function pinIcon() { return L.divIcon({ className: '', html: '<div style="width:18px;height:18px;border-radius:50%;background:#b3261e;border:3px solid #fff;box-shadow:0 0 0 2px #b3261e"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }); }
function msg(t, err) { const m = $('#locMsg'); m.textContent = t; m.classList.toggle('err', !!err); }

$('#coordsBtn').addEventListener('click', () => {
  const p = parseLatLng($('#coords').value);
  if (!p.ok) return msg(S().invalid, true);
  setPoint(p.lat, p.lng);
  map.setView([p.lat, p.lng], 15);
});
$('#radius').addEventListener('change', () => state.point && setPoint(state.point.lat, state.point.lng));

$('#searchBtn').addEventListener('click', async () => {
  const q = $('#q').value.trim();
  if (q.length < 3) return;
  const ul = $('#searchRes');
  ul.innerHTML = '<li>…</li>';
  try {
    const res = await OSM.geocode(q);
    ul.innerHTML = res.length ? res.map((r, i) => `<li data-i="${i}">${esc(r.name)}</li>`).join('') : '<li>—</li>';
    ul.querySelectorAll('li[data-i]').forEach((li) => li.addEventListener('click', () => { const r = res[+li.dataset.i]; setPoint(r.lat, r.lng, r.name); map.setView([r.lat, r.lng], 15); ul.innerHTML = ''; }));
  } catch (e) { ul.innerHTML = `<li class="msg err">${esc(e.message)}</li>`; }
});

/* ---------- listings (existing database) ---------- */
async function loadListings() {
  if (state.listings) return state.listings;
  const r = await fetch('../data/muscat.json');
  if (!r.ok) throw new Error('listings HTTP ' + r.status);
  const rows = await r.json();
  state.listings = { rows, meta: { collected: '2026-12-07', file: 'data/muscat.json' } };
  return state.listings;
}
function fillFromListing(o) {
  $('#ptype').value = o.type;
  $('#price').value = o.price || '';
  $('#land').value = o.land || '';
  $('#build').value = o.build || '';
  setPoint(o.lat, o.lng, `${o.id} · ${TYPE_LABEL[o.type][state.lang]} · ${fmt(o.price)} OMR · ${o.area}${o.krooki_reuse >= 3 ? ' · ⚠ approx. location' : ''}`);
  map.setView([o.lat, o.lng], 16);
}
$('#listingBtn').addEventListener('click', async () => {
  const raw = $('#listing').value.trim();
  const id = (raw.match(/properties\/([A-Za-z0-9]+)/) || [null, raw])[1];
  if (!/^[A-Za-z0-9]{3,12}$/.test(id || '')) return msg(S().notFound, true); // never fetches the URL itself
  const { rows } = await loadListings();
  const row = rows.find((r) => r[0] === id);
  if (!row) return msg(S().notFound, true);
  fillFromListing(rowToObj(row));
});
$('#showListings').addEventListener('change', async (e) => {
  if (!e.target.checked) { map.removeLayer(layers.listings); return; }
  const { rows } = await loadListings();
  if (!layers.listings.getLayers().length) {
    const col = { v: '#0f5c4d', l: '#b8862b', m: '#6a4c93' };
    const r = L.canvas({ padding: 0.5 });
    rows.forEach((row) => {
      const o = rowToObj(row);
      L.circleMarker([o.lat, o.lng], { renderer: r, radius: 4, color: col[o.type], weight: 1, fillOpacity: 0.7 })
        .bindTooltip(`${TYPE_LABEL[o.type][state.lang]} · ${fmt(o.price)} OMR · ${fmt(o.land)} m²`)
        .on('click', (ev) => { L.DomEvent.stopPropagation(ev); fillFromListing(o); })
        .addTo(layers.listings);
    });
  }
  layers.listings.addTo(map);
});

/* ---------- destinations ---------- */
$('#destBtn').addEventListener('click', () => {
  const p = parseLatLng($('#destCoords').value);
  if (!p.ok || state.dests.length >= 5) return;
  state.dests.push({ label: $('#destName').value.trim().slice(0, 60) || `#${state.dests.length + 1}`, lat: p.lat, lng: p.lng });
  $('#destName').value = ''; $('#destCoords').value = '';
  renderDests();
});
function renderDests() {
  $('#dests').innerHTML = state.dests.map((d, i) => `<li>${esc(d.label)} <button type="button" data-i="${i}" aria-label="remove">×</button></li>`).join('');
  $('#dests').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { state.dests.splice(+b.dataset.i, 1); renderDests(); }));
}

/* ---------- weights ---------- */
function renderWeights() {
  const box = $('#weights');
  box.innerHTML = Object.keys(CRITERIA).map((id) => `<label><span>${esc(CRITERIA[id].label[state.lang])}</span><input type="range" min="0" max="30" step="1" value="${state.weights[id] ?? 0}" data-id="${id}"><output>${state.weights[id] ?? 0}</output></label>`).join('');
  box.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', () => {
    state.weights[inp.dataset.id] = +inp.value;
    inp.nextElementSibling.textContent = inp.value;
    $('#purpose').dataset.custom = '1';
    if (state.last) rescore();
  }));
}
$('#purpose').addEventListener('change', () => {
  const p = $('#purpose').value;
  if (PROFILES[p]) state.weights = { ...PROFILES[p] };
  renderWeights();
  if (state.last) rescore();
});
$('#resetW').addEventListener('click', () => { state.weights = { ...(PROFILES[$('#purpose').value] || PROFILES.family) }; renderWeights(); if (state.last) rescore(); });

/** Re-score instantly with new weights (no new data retrieval). */
function rescore() {
  const a = state.last;
  a.weights = { ...state.weights };
  a.input.purpose = $('#purpose').value;
  a.score = scoreLocation(a.criteriaInputs, a.weights);
  a.sensitivity = sensitivity(a.criteriaInputs, a.weights);
  renderReport(a);
}

/* ---------- run assessment ---------- */
const providers = {
  elevation: (pts) => OM.elevation(pts),
  era5: (lat, lng, s, e) => OM.era5Daily(lat, lng, s, e),
  airQuality: (lat, lng) => OM.airQuality(lat, lng),
  overpass: (lat, lng, r) => OSM.overpass(lat, lng, r),
  route: (o, d) => OSM.osrmTable(o, d),
  listings: null,
};

$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.point) return msg(S().invalid, true);
  const btn = $('#runBtn');
  btn.disabled = true; btn.textContent = S().running;
  const prog = $('#progress');
  const items = {};
  prog.innerHTML = '';
  const onProgress = (id, st) => {
    if (!items[id]) { items[id] = document.createElement('li'); prog.appendChild(items[id]); }
    items[id].className = st;
    items[id].textContent = S().progress[id] || id;
  };
  try {
    try { providers.listings = await loadListings(); } catch { providers.listings = null; }
    const input = {
      ...state.point,
      purpose: $('#purpose').value,
      type: $('#ptype').value,
      price: +$('#price').value || null,
      land: +$('#land').value || null,
      build: +$('#build').value || null,
      yearBuilt: +$('#year').value || null,
      poiRadius: +$('#radius').value,
      destinations: state.dests.slice(),
      weights: { ...state.weights },
      skipMarket: !validateCoord(state.point.lat, state.point.lng).inOman,
    };
    const a = await assess(input, providers, onProgress);
    state.last = a;
    drawMapEvidence(a);
    renderReport(a);
    document.querySelector('[data-tab=profile]').disabled = false;
    showTab('profile');
  } catch (err) {
    msg(err.message, true);
  } finally {
    btn.disabled = false; btn.textContent = S().run;
  }
});

function drawMapEvidence(a) {
  layers.features.clearLayers();
  layers.water.clearLayers();
  const col = { school: '#1565c0', health: '#c62828', mosque: '#2e7d32', retail: '#6a1b9a', park: '#558b2f', transit: '#ef6c00' };
  (a.modules.accessibility.features || []).forEach((f) => {
    if (!col[f.cat]) return;
    L.circleMarker([f.lat, f.lng], { radius: 5, color: col[f.cat], weight: 2, fillOpacity: 0.6 }).bindTooltip(`${esc(f.name || f.cat)} · ${Math.round(f.dist)} m`).addTo(layers.features);
  });
  const ol = a.osmLayers || {};
  (ol.waterway || []).forEach((w) => w.g && L.polyline(w.g, { color: '#1e88e5', weight: 3, opacity: 0.8 }).bindTooltip(`wadi/waterway · ${w.dist} m`).addTo(layers.water));
  (ol.major_road || []).forEach((r) => r.g && L.polyline(r.g, { color: '#757575', weight: 2, opacity: 0.6 }).bindTooltip(esc(r.name || 'main road')).addTo(layers.water));
}

/* ---------- report ---------- */
let pmap = null;
const lvlClass = (l) => (l == null ? '' : `l${l}`);
function srcName(id) {
  const d = state.registry?.datasets.find((x) => x.id === id);
  return d ? d.name : id;
}
function indTable(mod) {
  const s = S();
  if (!mod || !mod.indicators?.length) return `<p class="meta">${esc(s.status[mod?.status || 'unavailable'])}${mod?.error ? ' — ' + esc(mod.error) : ''}</p>`;
  return `<table><tr><th>${s.indicator}</th><th>${s.value}</th><th>${s.kind}</th><th>${s.method}</th></tr>${mod.indicators.map((i) => `<tr><td>${esc(s.ind[i.id] || i.label || i.id)}${i.name ? `<br><small>${esc(i.name)}</small>` : ''}</td><td class="num">${fmt(i.value, 2)} ${esc(i.unit)}${i.road ? `<br><small>${esc(i.road)}</small>` : ''}</td><td>${esc(s.kinds[i.kind] || i.kind)}</td><td><small>${esc(i.method)}</small></td></tr>`).join('')}</table>`;
}
function renderReport(a) {
  const s = S();
  const x = explain(a, state.lang);
  const sc = a.score;
  const inp = a.input;
  const hz = a.hazard;
  const fresh = Object.entries(a.freshness).map(([k, v]) => `${esc(srcName(k))}: ${esc(String(v).slice(0, 10))}`).join(' · ');
  const top = a.sensitivity.oneAtATime[0];
  const html = `
  <h1>${s.app}</h1>
  <p class="meta">${inp.lat.toFixed(6)}, ${inp.lng.toFixed(6)} · ${esc(a.createdAt.slice(0, 16).replace('T', ' '))} UTC · ${esc(s.purposes[inp.purpose] || inp.purpose)} · ${esc(s.types[inp.type] || '')}
   ${inp.price ? ` · ${fmt(inp.price)} OMR` : ''}${inp.land ? ` · ${fmt(inp.land)} m²` : ''}${inp.build ? ` · ${s.build}: ${fmt(inp.build)} m²` : ''}${inp.yearBuilt ? ` · ${s.year}: ${inp.yearBuilt}` : ''}</p>
  <div id="pmap" class="pmap"></div>

  <div class="cards">
    ${sc.score == null
      ? `<div class="card sup"><small>${s.score}</small><b>${s.suppressed}</b><small>${sc.suppressedReasons.map((r) => esc(s.supReasons[r])).join('، ')}</small></div>`
      : `<div class="card score"><small>${s.score}</small><b>${sc.score}</b><small>P5–P95: ${a.sensitivity.monteCarlo.p5}–${a.sensitivity.monteCarlo.p95}</small></div>`}
    <div class="card"><small>${s.hazardTitle.split('(')[0]}</small><b><span class="badge ${lvlClass(hz.level)}">${esc(s.level[hz.label])}</span></b></div>
    <div class="card"><small>${s.coverage}</small><b>${Math.round(sc.coverage * 100)}%</b><div class="bar"><i style="width:${sc.coverage * 100}%"></i></div></div>
    <div class="card"><small>${s.confidence}</small><b>${Math.round(sc.confidence * 100)}%</b><div class="bar"><i style="width:${sc.confidence * 100}%"></i></div></div>
  </div>

  <div class="alerts ${lvlClass(hz.level)}"><b>${s.hazardTitle}</b>
    <ul>${hz.alerts.map((al) => `<li>${al.level != null && !al.context ? `<span class="badge ${lvlClass(al.level)}">${esc(s.level[['none', 'watch', 'high', 'critical'][al.level]])}</span>` : ''}<span class="badge ev">${esc(s.evidenceType[al.evidence])}</span>${esc(s.alerts[al.id](al))}</li>`).join('')}</ul>
    <small>${esc(s.notes.not_engineering)} ${esc(s.notes.osm_wadi_incomplete)}</small></div>

  <h2>${s.narrative}</h2>
  <div class="narr"><p>${x.lines.map(esc).join(' ')}</p>
   <p><b>${s.narr.strengths}:</b> ${esc(x.strengths)}<br><b>${s.narr.weaknesses}:</b> ${esc(x.weaknesses)}</p></div>

  <h2>${s.breakdown}</h2>
  <table><tr><th>${s.criterion}</th><th>${s.value}</th><th>${s.sub}</th><th>${s.weight}</th><th>${s.contrib}</th></tr>
  ${sc.rows.map((r) => `<tr><td>${esc(CRITERIA[r.id].label[state.lang])}${r.essential ? ' *' : ''}</td><td class="num">${r.available ? fmt(r.value, 1) + ' ' + esc(CRITERIA[r.id].unit) : '—'}</td><td class="num">${r.available ? Math.round(r.subScore) : '<i>' + esc(s.status.unavailable) + '</i>'}</td><td class="num">${r.available ? (r.effectiveWeight * 100).toFixed(1) + '%' : `(${(r.nominalWeight * 100).toFixed(1)}%)`}</td><td><div class="bar"><i style="width:${r.contribution}%"></i></div></td></tr>`).join('')}
  </table>
  <p class="meta">* essential · ${s.missingCrit}: ${sc.missing.map((id) => esc(CRITERIA[id].label[state.lang])).join('، ') || '—'} · ${esc(a.versions.scoring)}</p>
  <h3>${s.sensTitle}</h3><p>${esc(s.sensText(a.sensitivity.monteCarlo.p5, a.sensitivity.monteCarlo.p95, top ? CRITERIA[top.id].label[state.lang] + ` (±${top.swing})` : '—'))}</p>

  <div class="cols">
    <div><h2>${s.terrainTitle}</h2>${indTable(a.modules.terrain)}</div>
    <div><h2>${s.accessTitle}</h2>${indTable(a.modules.accessibility)}</div>
    <div><h2>${s.envTitle}</h2>${indTable(a.modules.environment)}</div>
    <div><h2>${s.climateTitle}</h2>${indTable(a.modules.climate)}</div>
  </div>

  <h2>${s.marketTitle}</h2>${indTable(a.modules.market)}
  ${a.modules.market?.comps?.length ? `<table><tr><th>ID</th><th>${s.price}</th><th>${s.land}</th><th>OMR/m²</th><th>m</th><th></th></tr>${a.modules.market.comps.slice(0, 10).map((c) => `<tr><td><a href="https://omanreal.com/properties/${encodeURIComponent(c.id)}" target="_blank" rel="noopener noreferrer">${esc(c.id)}</a></td><td class="num">${fmt(c.price)}</td><td class="num">${fmt(c.land)}</td><td class="num">${fmt(c.price / c.land, 1)}</td><td class="num">${fmt(c.dist)}</td><td>${esc(c.area)} ${esc(c.posted)}</td></tr>`).join('')}</table>` : ''}

  <h2>${s.unknowns}</h2><ul>${x.unknowns.map((u) => `<li>${esc(u)}</li>`).join('')}${x.notes.map((n) => `<li><small>${esc(n)}</small></li>`).join('')}</ul>
  <h2>${s.checks}</h2><ol>${x.checks.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>

  <h2>${s.evidence}</h2>
  <table><tr><th>${s.indicator}</th><th>${s.source}</th><th>${s.retrieved}</th><th>${s.resolution}</th></tr>
  ${Object.values(a.modules).flatMap((m) => m.indicators || []).map((i) => `<tr><td>${esc(s.ind[i.id] || i.label || i.id)}</td><td>${esc(srcName(i.source))}</td><td class="num">${esc(String(i.retrievedAt || '').slice(0, 16).replace('T', ' '))}</td><td><small>${esc(i.resolution)}</small></td></tr>`).join('')}
  </table>
  <p class="meta">${s.freshness}: ${fresh || '—'}${a.osm ? ` · OSM base ${esc(a.osm.base || '')}` : ''}</p>
  <p class="meta">${s.planned}: ${a.planned.map((p) => `${esc(p.module)} (${esc(s.status[p.status])})`).join(' · ')}</p>
  <p class="meta">${Object.entries(a.versions).map(([k, v]) => `${esc(k)}=${esc(v)}`).join(' · ')}${Object.keys(a.errors).length ? ' · errors: ' + esc(JSON.stringify(a.errors)) : ''}</p>
  <p class="disclaimer">${s.disclaimer}<br>${s.footer}</p>`;
  $('#report').innerHTML = html;
  if (pmap) { pmap.remove(); pmap = null; }
  pmap = L.map('pmap', { zoomControl: false, attributionControl: true }).setView([inp.lat, inp.lng], 15);
  satTiles().addTo(pmap);
  L.circle([inp.lat, inp.lng], { radius: 500, color: '#fff', weight: 1, fill: false, dashArray: '4' }).addTo(pmap);
  L.marker([inp.lat, inp.lng], { icon: pinIcon() }).addTo(pmap);
  ((a.osmLayers || {}).waterway || []).forEach((w) => w.g && L.polyline(w.g, { color: '#4fc3f7', weight: 3 }).addTo(pmap));
  (a.modules.accessibility.features || []).filter((f) => f.dist < 1500).forEach((f) => L.circleMarker([f.lat, f.lng], { radius: 4, color: '#ffeb3b', weight: 2 }).addTo(pmap));
}

/* ---------- save / print / export ---------- */
$('#saveBtn').addEventListener('click', () => {
  if (!state.last) return;
  const list = loadSaved().filter((x) => x.id !== state.last.id);
  list.unshift(state.last);
  const ok = safeSet(SAVE_KEY, JSON.stringify(list.slice(0, 20)));
  $('#saveMsg').textContent = ok ? S().saved : 'storage unavailable';
  renderCompare();
});
$('#printBtn').addEventListener('click', () => window.print());
$('#jsonBtn').addEventListener('click', () => {
  if (!state.last) return;
  const blob = new Blob([JSON.stringify(state.last, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rai-assessment-${state.last.id}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

function renderCompare() {
  const s = S();
  const list = loadSaved();
  if (!list.length) { $('#compare').innerHTML = `<p class="meta">${s.noSaved}</p>`; return; }
  const crit = Object.keys(CRITERIA);
  $('#compare').innerHTML = `<div class="report"><table>
   <tr><th></th>${list.map((a, i) => `<th>#${i + 1}<br><small>${a.input.lat.toFixed(4)}, ${a.input.lng.toFixed(4)}</small><br><button class="small" data-open="${i}">${s.open}</button> <button class="small ghost" data-del="${i}">${s.del}</button></th>`).join('')}</tr>
   <tr><td><b>${s.score}</b></td>${list.map((a) => `<td class="num"><b>${a.score.score ?? s.suppressed}</b></td>`).join('')}</tr>
   <tr><td>${s.hazardTitle.split('(')[0]}</td>${list.map((a) => `<td><span class="badge ${lvlClass(a.hazard.level)}">${esc(s.level[a.hazard.label])}</span></td>`).join('')}</tr>
   <tr><td>${s.coverage}</td>${list.map((a) => `<td class="num">${Math.round(a.score.coverage * 100)}%</td>`).join('')}</tr>
   <tr><td>${s.purpose}</td>${list.map((a) => `<td>${esc(s.purposes[a.input.purpose])}</td>`).join('')}</tr>
   <tr><td>${s.price}</td>${list.map((a) => `<td class="num">${fmt(a.input.price)}</td>`).join('')}</tr>
   ${crit.map((id) => `<tr><td><small>${esc(CRITERIA[id].label[state.lang])}</small></td>${list.map((a) => { const r = a.score.rows.find((x) => x.id === id); return `<td class="num">${r?.available ? Math.round(r.subScore) : '—'}</td>`; }).join('')}</tr>`).join('')}
  </table></div>`;
  $('#compare').querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { state.last = list[+b.dataset.open]; renderReport(state.last); document.querySelector('[data-tab=profile]').disabled = false; showTab('profile'); }));
  $('#compare').querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { list.splice(+b.dataset.del, 1); safeSet(SAVE_KEY, JSON.stringify(list)); renderCompare(); }));
}

/* ---------- methodology & catalog ---------- */
async function loadRegistry() {
  try { const r = await fetch('data/registry.json'); state.registry = await r.json(); } catch { state.registry = { datasets: [] }; }
  renderMethod();
}
function renderMethod() {
  const s = S();
  const reg = state.registry;
  if (!reg) return;
  const ar = state.lang === 'ar';
  $('#method').innerHTML = `
  <h1>${s.tabMethod}</h1>
  <p>${ar ? 'كل مؤشر يُحسب من بيانات مسترجعة فعلًا مع حفظ المصدر وتاريخ الاسترجاع والدقة المكانية ونسخة النموذج. الدرجة الإجمالية تُحجب إذا قلت التغطية عن 60٪ أو غاب معيار أساسي (فحص المخاطر أو الانحدار). البيانات الناقصة لا تُعامل كصفر ولا كأمان. تنبيهات المخاطر تُعرض منفصلة ولا تعوضها الدرجات العالية.' : 'Every indicator is computed from actually retrieved data and keeps its source, retrieval time, spatial resolution and model version. The overall score is suppressed when coverage is below 60% or an essential criterion (hazard screening, slope) is missing. Missing data is never treated as zero or as safe. Hazard alerts are shown separately and cannot be offset by high scores.'}</p>
  <p>${ar ? 'كل معيار يُحوَّل إلى درجة 0–100 بدالة خطية مجزأة موثقة، ثم يُضرب في الوزن بعد إعادة التطبيع على المعايير المتوفرة. الثقة = متوسط جودة المصادر الموزون × التغطية. الحساسية: تغيير كل وزن ±25٪، ومحاكاة 300 مرة بأوزان عشوائية ±50٪.' : 'Each criterion is mapped to 0–100 by a documented piecewise-linear value function, then weighted after renormalising over available criteria. Confidence = weighted mean source quality × coverage. Sensitivity: each weight ±25%, plus 300 Monte-Carlo draws with weights ±50%.'}</p>
  <h2>${s.breakdown}</h2>
  <table><tr><th>${s.criterion}</th><th>unit</th><th>direction</th>${Object.keys(PROFILES).filter((p) => PROFILES[p]).map((p) => `<th><small>${esc(s.purposes[p])}</small></th>`).join('')}</tr>
  ${Object.entries(CRITERIA).map(([id, c]) => `<tr><td>${esc(c.label[state.lang])}${c.essential ? ' *' : ''}</td><td>${esc(c.unit)}</td><td><small>${esc(c.direction)}</small></td>${Object.keys(PROFILES).filter((p) => PROFILES[p]).map((p) => `<td class="num">${PROFILES[p][id] ?? 0}</td>`).join('')}</tr>`).join('')}</table>
  <p class="meta">${s.provisional}</p>
  <h2>${s.catalogTitle}</h2>
  <table><tr><th>Dataset</th><th>Resolution</th><th>Licence / commercial</th><th>Status</th></tr>
  ${reg.datasets.map((d) => `<tr><td><b>${esc(d.name)}</b>${d.url ? `<br><a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer"><small>${esc(d.url)}</small></a>` : ''}${d.note ? `<br><small>${esc(d.note)}</small>` : ''}${d.risk ? `<br><small style="color:var(--crit)">${esc(d.risk)}</small>` : ''}</td><td><small>${esc(d.spatialResolution || '')}</small></td><td><small>${esc(d.license || '')}${d.commercialReuse ? '<br>' + esc(d.commercialReuse) : ''}</small></td><td><span class="status ${esc(d.status)}">${esc(s.registryStatus[d.status] || d.status)}</span></td></tr>`).join('')}
  </table>
  <p class="disclaimer">${s.disclaimer}</p>`;
}

/* ---------- boot ---------- */
$('#langBtn').addEventListener('click', () => { state.lang = state.lang === 'ar' ? 'en' : 'ar'; safeSet('rsp.lang', state.lang); applyLang(); });
const qs = new URLSearchParams(location.search);
applyLang();
loadRegistry();
if (qs.get('lat') && qs.get('lng')) { const v = validateCoord(qs.get('lat'), qs.get('lng')); if (v.ok) { setPoint(v.lat, v.lng); map.setView([v.lat, v.lng], 15); } }

/* rai-kit: the one way any app (Raseen, market reader, Smart Decisions, ...) talks to RAI Core.
   Same JSON contract as RAI Core's HTTP API (POST /v1/analyses, /v1/recommendations):
     request  = { dataset: {columns, variables}, request: {objective, roles, parameters, ...} }
     response = AnalysisResult JSON, or { error: {code, message, details} }
   Two modes, same calls:
     'browser' (default): RAI Core runs in a Web Worker through Pyodide. Data never leave the device.
     'server'           : the same body is POSTed to a RAI Core server with an X-API-Key.
   The app never computes statistics itself: it only prepares columns, sends a question and shows the answer. */
(function (root) {
  'use strict';
  const here = new URL('.', document.currentScript ? document.currentScript.src : location.href).href;
  const RK = {
    mode: 'browser',
    pyodideBase: 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/', // override with configure({pyodideBase}) to self-host
    // The core itself: the package as one JSON file (works on any static host). wheelUrl is used if filesUrl is null.
    filesUrl: here + 'rai_core-0.1.0.files.json',
    wheelUrl: here + 'rai_core-0.1.0-py3-none-any.whl',
    serverUrl: null, apiKey: null,
    state: 'idle', info: null, timings: null, error: null,
  };
  let worker = null, seq = 0;
  const pending = new Map(), listeners = new Set();

  RK.configure = (opts) => Object.assign(RK, opts || {});
  RK.onStatus = (fn) => { listeners.add(fn); fn(RK.state, RK); return () => listeners.delete(fn); };
  const setState = (s) => { RK.state = s; listeners.forEach(fn => fn(s, RK)); };

  function ensureWorker() {
    if (worker) return worker;
    worker = new Worker(here + 'raicore-worker.js', { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.step) {
        if (data.step === 'ready') { RK.info = data.info; RK.timings = data.timings; }
        return setState(data.step);
      }
      const p = pending.get(data.id); if (!p) return;
      pending.delete(data.id);
      data.ok ? p.resolve(data.result) : p.reject(new Error(data.error));
    };
    worker.onerror = (e) => { RK.error = e.message || 'worker error'; setState('error'); };
    return worker;
  }
  function toWorker(op, body) {
    ensureWorker();
    const id = ++seq;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, op, body, cfg: { pyodideBase: RK.pyodideBase, wheelUrl: RK.wheelUrl, filesUrl: RK.filesUrl } });
    }).catch(e => { RK.error = e.message; setState('error'); throw e; });
  }
  async function toServer(path, body) {
    const r = await fetch(RK.serverUrl.replace(/\/$/, '') + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(RK.apiKey ? { 'X-API-Key': RK.apiKey } : {}) },
      body: JSON.stringify(body),
    });
    return r.json();
  }

  RK.load = () => RK.mode === 'server' ? Promise.resolve(setState('ready')) : toWorker('load');
  RK.analyse = (dataset, request) => RK.mode === 'server' ? toServer('/v1/analyses', { dataset, request }) : toWorker('analyse', { dataset, request });
  RK.recommend = (dataset, request) => RK.mode === 'server' ? toServer('/v1/recommendations', { dataset, request }) : toWorker('recommend', { dataset, request });

  /* Helpers to build a Dataset from app rows. Only the named columns are sent; empty values become null
     (RAI Core then reports how many rows it excluded). schema: {name: 'ratio'|'interval'|'ordinal'|'nominal'}. */
  RK.dataset = (rows, schema) => {
    const names = Object.keys(schema);
    const clean = v => v === undefined || v === '' || (typeof v === 'number' && !isFinite(v)) ? null : v;
    return {
      columns: Object.fromEntries(names.map(n => [n, rows.map(r => clean(r[n]))])),
      variables: names.map(n => ({ name: n, scale: schema[n] })),
    };
  };
  RK.q = (result, name) => { const x = result && result.output && result.output.quantities.find(q => q.name === name); return x ? x.value : undefined; };
  RK.table = (result, name) => (result && result.output && result.output.tables[name]) || [];
  RK.text = (result, lang) => (result && result.interpretation && result.interpretation[lang]) || {};

  root.RaiKit = RK;
})(globalThis);

/* RAI Core worker (rai-kit template). Runs the RAI Core engine (Python) through Pyodide in a Web Worker,
   so the page never freezes while Python starts or computes. Data stay in this browser tab.
   Messages in:  {id, op: 'load' | 'analyse' | 'recommend' | 'version', body?}
   Messages out: {id, ok, result | error} and progress events {step} while loading. */
let api = null, loading = null;
const post = (m) => self.postMessage(m);

async function load(cfg) {
  if (api) return api;
  if (loading) return loading;
  loading = (async () => {
    const t0 = performance.now(), timings = {}, mark = k => { timings[k] = +((performance.now() - t0) / 1000).toFixed(2); };
    post({ step: 'python' });
    const { loadPyodide } = await import(cfg.pyodideBase + 'pyodide.mjs');
    const py = await loadPyodide({ indexURL: cfg.pyodideBase }); mark('python');
    if (cfg.filesUrl) {
      // Same package as the wheel, as one JSON file {path: text} (for hosts that cannot serve .whl files).
      const files = await (await fetch(cfg.filesUrl)).json();
      const site = py.runPython("import site; site.getsitepackages()[0]");
      for (const [path, text] of Object.entries(files)) {
        const full = site + '/' + path;
        py.FS.mkdirTree(full.slice(0, full.lastIndexOf('/')));
        py.FS.writeFile(full, text);
      }
      py.runPython("import importlib; importlib.invalidate_caches()");
    } else {
      // RAI Core is a plain pure-Python wheel; it ships a manifest of the Pyodide packages it imports.
      await py.loadPackage(cfg.wheelUrl, { messageCallback: () => {} });
    }
    const manifest = JSON.parse(py.runPython("import importlib.resources as r; r.files('rai_core').joinpath('_bundle.json').read_text()"));
    post({ step: 'packages' });
    await py.loadPackage(manifest.pyodide_packages, { messageCallback: () => {} }); mark('packages');
    post({ step: 'core' });
    py.runPython('import rai_core.embedded');
    api = py.pyimport('rai_core.embedded');
    const info = JSON.parse(api.version()); mark('core');
    post({ step: 'ready', info, timings });
    return api;
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}

self.onmessage = async ({ data }) => {
  const { id, op, body, cfg } = data;
  try {
    const core = await load(cfg);
    if (op === 'load') return post({ id, ok: true, result: JSON.parse(core.version()) });
    const t0 = performance.now();
    const result = JSON.parse(op === 'version' ? core.version() : core[op](JSON.stringify(body)));
    result.__ms = +(performance.now() - t0).toFixed(1);
    post({ id, ok: true, result });
  } catch (e) {
    post({ id, ok: false, error: String(e && e.message || e) });
  }
};

/* The beta's settings follow your sign-in, not the device: your picture, dark mode, subject colours, your own
   calendar events, the Networking filters and the rest. They ride in the same per-account settings row as the
   main site's (/api/prefs, api/prefs.js), packed as one key, tt.beta, so the main site's own sync carries them
   along and never drops them. localStorage stays the copy that works offline.

   Pull: on opening a page (once every 5 minutes in a tab, as the main site, to spare the server). A newer copy from
   another device is written here and the page reloads once to show it.
   Push: a moment after any of these keys changes. The row is read first and only tt.beta replaced, so nothing
   the main site keeps there is lost. */
(() => {
  'use strict';
  const KEYS = ['site.pfp', 'site.mode', 'site.colours', 'site.events', 'site.evslot', 'site.evimp', 'site.calshow', 'site.contrast', 'site.tt.room', 'site.tt.wkletter', 'site.tt.progress', 'site.cardcol', 'site.wkstart',
                'site.nyear', 'site.nshow', 'site.nsort', 'site.nhide', 'site.nshares'];
  const PACK = 'tt.beta';
  const read = k => { try { const v = localStorage.getItem(k); return v === null ? null : JSON.parse(v); } catch { return null; } };
  const creds = () => { const c = read('tt.creds'); return c && c.email && c.password ? c : null; };
  const headers = c => ({ Accept:'application/json', 'X-School-Email':c.email, 'X-School-Password':c.password });
  const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, n) => (o[n] = x[n], o), {}) : x);
  const setRaw = Storage.prototype.setItem, removeRaw = Storage.prototype.removeItem;
  let pulling = false, timer = 0;

  function pack(){
    const v = {};
    for (const k of KEYS){ const x = read(k); if (x !== null) v[k] = x; }
    return { at: Date.now(), v };
  }
  /* a change to one of the keys, on this page: send it soon */
  const watch = fn => function (k){ const r = fn.apply(this, arguments); if (this === localStorage && !pulling && KEYS.includes(k)) schedule(); return r; };
  Storage.prototype.setItem = watch(setRaw);
  Storage.prototype.removeItem = watch(removeRaw);
  function schedule(){ clearTimeout(timer); timer = setTimeout(push, 1200); }
  addEventListener('pagehide', () => { if (timer){ clearTimeout(timer); timer = 0; push(true); } });

  async function push(leaving){
    timer = 0;
    const c = creds(); if (!c) return;
    const p = pack();
    pulling = true; try { setRaw.call(localStorage, PACK, JSON.stringify(p)); } finally { pulling = false; }
    try {
      const got = await fetch('/api/prefs', { headers: headers(c), cache: 'no-store' });
      if (!got.ok) return;
      const row = await got.json().catch(() => null);
      const data = Object.assign({}, (row && row.data) || {}, { [PACK]: p });
      await fetch('/api/prefs', { method: 'PUT', keepalive: !!leaving, headers: Object.assign({ 'Content-Type': 'application/json' }, headers(c)), body: JSON.stringify(data) });
    } catch {}
  }

  async function pull(){
    const c = creds(); if (!c) return;
    try { const last = +(sessionStorage.getItem('beta.pullat') || 0); if (Date.now() - last < 5 * 60e3) return; sessionStorage.setItem('beta.pullat', String(Date.now())); } catch {}
    let row = null;
    try { const res = await fetch('/api/prefs', { headers: headers(c), cache: 'no-store' }); if (!res.ok) return; row = await res.json(); } catch { return; }
    const theirs = row && row.data && row.data[PACK], mine = read(PACK);
    if (!theirs || !theirs.v || typeof theirs.v !== 'object'){ if (KEYS.some(k => read(k) !== null)) schedule(); return; }     // first time: send this device's
    if (mine && mine.at >= theirs.at){ if (mine.at > theirs.at) schedule(); return; }                                          // this device is newer
    const changed = KEYS.filter(k => canon(read(k)) !== canon(k in theirs.v ? theirs.v[k] : null));
    pulling = true;
    try {
      for (const k of KEYS){ if (k in theirs.v) setRaw.call(localStorage, k, JSON.stringify(theirs.v[k])); else removeRaw.call(localStorage, k); }
      setRaw.call(localStorage, PACK, JSON.stringify(theirs));
    } finally { pulling = false; }
    if (!changed.length) return;
    /* another device changed something: show it (once for the same copy) */
    try { if (sessionStorage.getItem('beta.pullreload') === String(theirs.at)) return; sessionStorage.setItem('beta.pullreload', String(theirs.at)); } catch {}
    location.reload();
  }
  pull();
  /* back to the tab after a while: look again */
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(); });
})();

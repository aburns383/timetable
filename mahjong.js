/* ══════════════════════════════════════════════════════════════════════════
   Mahjong: not a game you play here, the score sheet for our real games.
   Everyone starts on MJ_START; each game recorded adds to or takes from people,
   and the sheet is shared by everyone (api/gamestate.js, mode=mahjong).
   mahjong.html mounts the sheet; home.html uses leaders() for its tile.
   Wrapped so it can load next to a page's own $ / esc.
   ══════════════════════════════════════════════════════════════════════════ */
window.Mahjong = (() => {
const $ = id => document.getElementById(id);
const esc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MJ_START = 4096, MJ_RECENT = 5;
/* one colour each: the first ten as they always were, then ten more unlike them; past twenty, hues spread by the golden angle */
const MJ_COLORS = ['#0A84FF','#FF3B30','#30C05A','#FF9F0A','#AF52DE','#32ADE6','#FFB800','#8E8E93','#AC8E68','#5E5CE6',
                   '#00A39A','#E0389E','#8CC63F','#C8553D','#2B4FA8','#9A8F1E','#FF7F66','#7B3FE4','#3DD6A8','#A0284A'];
const mjFetch = () => TT.api('/api/gamestate', { params:{ mode:'mahjong' } });
const mjSend = body => TT.api('/api/gamestate', { method:'PUT', body:Object.assign({ mode:'mahjong' }, body) });
/* players with their points now, most to least */
function mjStandings(state){
  const pts = {}; (state.players || []).forEach(p => pts[p.id] = MJ_START);
  (state.rounds || []).forEach(r => { for (const id in r.d) if (id in pts) pts[id] += r.d[id]; });
  return (state.players || []).map(p => ({ id:p.id, name:p.name, pts:pts[p.id] })).sort((a, b) => b.pts - a.pts);
}

/* who is on top and bottom, for the home tile: { who, val, low } or null with
   no players. Everyone on the same score (as before the first game) gets one
   line; a shared top or bottom names everyone on it. */
function mjLeaders(state){
  const s = mjStandings(state); if (!s.length) return null;
  const hi = s[0].pts, lo = s[s.length-1].pts, fmt = v => v.toLocaleString();
  if (hi === lo) return { who: s.length > 1 ? 'Everyone tied' : s[0].name, val:fmt(hi) };
  const at = v => ({ who: mjNames(s.filter(p => p.pts === v)), val:fmt(v) });
  return Object.assign(at(hi), { low:at(lo) });
}
const mjNames = l => l.length === 1 ? l[0].name : l.length === 2 ? l[0].name + ' & ' + l[1].name + ' tied' : l.length + ' tied';

/* the score sheet itself, into host (mahjong.html) */
function mount(host){
  host.innerHTML = '<div class="row"><div><h2>Mahjong</h2><p class="how">Everyone starts on ' + MJ_START.toLocaleString() +
    '. After each game, add points to whoever won and take them from whoever paid.</p></div><span class="score" id="sc"></span></div>' +
    '<div id="mj">' + (window.TT && TT.loader ? TT.loader('Loading the scores…') : '<p class="how">Loading…</p>') + '</div>';
  const box = $('mj');
  /* the new sign-in (an emailed code, since the intranet closed) or none: an email on its own isn't a sign-in */
  const signIn = msg => { box.innerHTML = '<p class="how">' + esc(msg) + '</p><p class="how"><a class="btn primary" href="./?signin">Sign in</a></p>'; };
  if (!TT.signedIn()){ signIn('Sign in to see the scores and record games.'); return; }
  let state = null, busy = false;
  /* the beta (/beta/mahjong.html) can give its own colours (window.mjColors); the main site keeps these */
  const pal = () => Array.isArray(window.mjColors) && window.mjColors.length ? window.mjColors : MJ_COLORS;
  const base = id => id <= pal().length ? pal()[id - 1] : 'hsl(' + Math.round(id * 137.508 % 360) + ' 62% 52%)';
  /* Andre Kwok is always red (the owner's wish): he takes the red, and whoever had red takes his colour */
  const MJ_RED = pal()[1], isAndre = p => /^andre( kwok)?$/i.test(String(p.name).trim());
  const color = id => { const a = state && (state.players || []).find(isAndre);
    if (!a) return base(id);
    return id === a.id ? MJ_RED : base(id) === MJ_RED ? base(a.id) : base(id); };
  const fmt = v => v.toLocaleString();
  const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v));
  /* Studio draws the sheet as the beta (/beta/) does: standings as bars on the left, the
     awards and graph on the right; the graph's hover replaces the History list */
  const skin = () => document.documentElement.getAttribute('data-skin');
  /* every theme draws the same sheet (Studio's), with its own colours and type; Cyberpunk (grunge),
     Vectorheart (vector) and Acid Graphix (acid) keep their own arrangement of the page on purpose */
  const OWN_LAYOUT = ['grunge','vector','acid'];
  const studio = () => !OWN_LAYOUT.includes(skin());
  /* Studio itself (not Apple, which shares its layout): no hint line over Undo and Save, and a History list below the window */
  const plainStudio = () => studio();


  /* Studio's scale, the same in every view: distance from the start in doublings. 4,096 ± 16, 32, 64 …
     32,768 are each one equal step apart, so close scores near the start spread out, runaway ones
     still fit, and one step always means twice as far from 4,096. (asinh: straight through the start.) */
  const MJ_UNIT = 16, mjScale = v => Math.asinh((v - MJ_START) / MJ_UNIT);
  /* the beta (/beta/mahjong.html) can ask for a plain, linear scale instead (its Settings: window.mjLinear); every theme here keeps doublings */
  const logy = () => studio() && !(typeof window.mjLinear === 'function' && window.mjLinear());
  /* every player's points after each game, for the graph: [game][player] */
  function series(){
    const cur = {}; state.players.forEach(p => cur[p.id] = MJ_START);
    const out = [Object.assign({}, cur)];
    state.rounds.forEach(r => { for (const id in r.d) if (id in cur) cur[id] += r.d[id]; out.push(Object.assign({}, cur)); });
    return out;
  }
  /* ── the graph: scroll or pinch to zoom in on some games, drag to move along,
     double-click (or Show all) to see everything again. The points scale fits
     whatever games are in view. view is { a, b } in games, or null for all. */
  let view = null, tipAt = null;
  let hiAt = null, hiSoft = false;   /* Studio: the game picked in History (soft: clicked on the graph, so dots only) */
  const hiPlayers = new Set();       /* Studio: the players clicked in the standings, their lines picked out (one at a time; the beta: several) */
  /* the beta (/beta/mahjong.html, window.mjBeta): several players can be picked, and hovering a game picks out its players */
  const beta = () => !!window.mjBeta;
  let GW = 640, GH = 240; const GL = 52, GR = 12, GT = 10, GB = 24;   /* drawn at the page's own size, so the text stays small */
  function graph(){
    if (!state.rounds.length) return '<h3 class="mjh">Points over time</h3><p class="how">The graph starts after the first game.</p>';
    return '<div class="mjghead"><h3 class="mjh">Points over time</h3><div class="mjgtools"><button class="btn" id="mjgin" type="button" title="Zoom in" aria-label="Zoom in">+</button>' +
      '<button class="btn" id="mjgout" type="button" title="Zoom out" aria-label="Zoom out">−</button>' +
      '<button class="btn" id="mjgall" type="button" hidden>Show all</button></div></div>' +
      '<div class="mjgwrap"><svg class="mjgraph" id="mjg" viewBox="0 0 '+GW+' '+GH+'" role="img" tabindex="0" aria-label="Points after each game. Scroll or pinch to zoom, drag to move."></svg>' +
      '<div class="mjgtip" id="mjgtip" hidden></div></div>' +
      '<div class="mjkey">' + state.players.map(p => '<span><i style="background:'+color(p.id)+'"></i>'+esc(p.name)+'</span>').join('') + '</div>';
  }
  /* a round step near raw: 1, 2, 5, 10, 20, 50… */
  const niceStep = raw => { const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9)))), m = raw / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
  function drawGraph(){
    const svg = $('mjg'); if (!svg) return;
    const cw = Math.round(svg.clientWidth || 640); GW = Math.max(280, cw); GH = studio() ? Math.max(300, Math.round(svg.clientHeight || 420)) : cw < 560 ? 230 : 260;
    svg.setAttribute('viewBox', '0 0 ' + GW + ' ' + GH);
    const pts = series(), n = pts.length - 1;
    const a = view ? view.a : 0, b = view ? view.b : n;
    const i0 = Math.max(0, Math.floor(a)), i1 = Math.min(n, Math.ceil(b));
    /* each player's line starts on 4,096 just before their first game (someone who joined at game 77 starts at 76),
       so that game's climb or drop shows; nothing before it */
    const first = {}; state.players.forEach(p => { const k = state.rounds.findIndex(r => p.id in r.d); first[p.id] = k < 0 ? Infinity : k; });
    const vis = []; for (let i = i0; i <= i1; i++) state.players.forEach(p => { if (i >= first[p.id]) vis.push(pts[i][p.id]); });
    if (!vis.length) vis.push(MJ_START);
    const at = logy() ? mjScale : v => v;
    let lo = Math.min(...vis.map(at)), hi = Math.max(...vis.map(at)); if (lo === hi){ lo -= logy() ? 1 : 100; hi += logy() ? 1 : 100; }
    const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
    const x = i => GL + (GW - GL - GR) * (i - a) / (b - a), y = v => GT + (GH - GT - GB) * (hi - at(v)) / (hi - lo);
    let yt = [];
    if (logy()){      /* labels at the start ± 16, 32, 64 …: evenly spaced, every doubling or every few when tight */
      const per = (GH - GT - GB) / (hi - lo) * Math.LN2, step = Math.max(1, Math.ceil(22 / per));
      yt.push(MJ_START);
      for (let k = 4; k <= 20; k += step) for (const v of [MJ_START + 2 ** k, MJ_START - 2 ** k]) if (at(v) >= lo && at(v) <= hi) yt.push(v);
    } else { const ys = niceStep((hi - lo) / 5); for (let v = Math.ceil(lo / ys) * ys; v <= hi; v += ys) yt.push(v); }
    const xs = Math.max(1, niceStep((b - a) / 6)), xt = []; for (let i = Math.ceil(a / xs) * xs; i <= b + 1e-9; i += xs) xt.push(Math.round(i));
    const from = Math.max(0, i0 - 1), to = Math.min(n, i1 + 1), dots = b - a <= 24;
    if (hiAt != null && hiAt > n) hiAt = null;
    [...hiPlayers].forEach(id => { if (!state.players.some(p => p.id === id)) hiPlayers.delete(id); });
    const tAt = tipAt != null ? tipAt : hiAt, game = hiAt && state.rounds[hiAt - 1] ? state.rounds[hiAt - 1].d : null;
    /* who stands out: the player picked in the standings, else the players of a game picked in History */
    const hov = beta() && tipAt > 0 && state.rounds[tipAt - 1] ? state.rounds[tipAt - 1].d : null;   /* (the beta: the game under the pointer) */
    const pick = hov ? hov : hiPlayers.size ? Object.fromEntries([...hiPlayers].map(id => [id, 1])) : game && !hiSoft ? game : null;
    let s = '<defs><clipPath id="mjgclip"><rect x="'+GL+'" y="0" width="'+(GW - GL - GR)+'" height="'+(GH - GB + 4)+'"/></clipPath></defs>' +
      yt.map(v => '<line x1="'+GL+'" x2="'+(GW-GR)+'" y1="'+y(v).toFixed(1)+'" y2="'+y(v).toFixed(1)+'" class="mjgrid"/><text x="'+(GL-6)+'" y="'+(y(v)+4).toFixed(1)+'" text-anchor="end">'+fmt(v)+'</text>').join('') +
      (at(MJ_START) > lo && at(MJ_START) < hi ? '<line x1="'+GL+'" x2="'+(GW-GR)+'" y1="'+y(MJ_START).toFixed(1)+'" y2="'+y(MJ_START).toFixed(1)+'" class="mjstart"/>' : '') +
      xt.map((i, k) => '<text x="'+x(i).toFixed(1)+'" y="'+(GH-6)+'" text-anchor="'+(x(i) < GL + 20 ? 'start' : x(i) > GW - GR - 20 ? 'end' : 'middle')+'">'+
        (i === 0 ? 'Start' : (k === 0 || xt[0] === 0 && k === 1 ? 'Game ' : '') + i)+'</text>').join('') +
      '<g clip-path="url(#mjgclip)">' +
      (game && !hiSoft ? '<rect class="mjgpin" x="'+(x(hiAt - .5)).toFixed(1)+'" width="'+(x(hiAt + .5) - x(hiAt - .5)).toFixed(1)+'" y="'+GT+'" height="'+(GH-GB-GT)+'"/>' : '') +
      (tAt != null ? '<line class="mjghov" x1="'+x(tAt).toFixed(1)+'" x2="'+x(tAt).toFixed(1)+'" y1="'+GT+'" y2="'+(GH-GB)+'"/>' : '') +
      state.players.slice().sort((p, q) => (pick && p.id in pick) - (pick && q.id in pick)).map(p => { const c = color(p.id), seg = [], dim = pick && !(p.id in pick);
        if (first[p.id] > to) return '';
        for (let i = Math.max(from, first[p.id]); i <= to; i++) seg.push(x(i).toFixed(1)+','+y(pts[i][p.id]).toFixed(1));
        let g = '<polyline fill="none" stroke="'+c+'" stroke-width="'+(pick && !dim ? 3.5 : 2.5)+'"'+(dim ? ' opacity=".22"' : '')+' stroke-linejoin="round" stroke-linecap="round" points="'+seg.join(' ')+'"/>';
        if (seg.length === 1){ const [cx, cy] = seg[0].split(','); g += '<circle cx="'+cx+'" cy="'+cy+'" r="3.5" fill="'+c+'"'+(dim ? ' opacity=".22"' : '')+'/>'; }   /* one game so far: a dot */
        if (hov && p.id in hov && tipAt >= i0 && tipAt <= i1) g += '<circle cx="'+x(tipAt).toFixed(1)+'" cy="'+y(pts[tipAt][p.id]).toFixed(1)+'" r="5" fill="'+c+'" stroke="var(--st-paper,var(--paper,#fff))" stroke-width="2"/>';
        else if (game && p.id in game && hiAt >= i0 && hiAt <= i1) g += '<circle cx="'+x(hiAt).toFixed(1)+'" cy="'+y(pts[hiAt][p.id]).toFixed(1)+'" r="5" fill="'+c+'" stroke="var(--st-paper,#fff)" stroke-width="2"/>';
        if (dots && !dim) for (let i = Math.max(i0, first[p.id]); i <= i1; i++) g += '<circle class="mjgpt" cx="'+x(i).toFixed(1)+'" cy="'+y(pts[i][p.id]).toFixed(1)+'" r="3.5" fill="'+c+'"/>';
        return g; }).join('') + '</g>';
    svg.innerHTML = s;
    const all = $('mjgall'); if (all) all.hidden = !view;
    const tip = $('mjgtip');
    if (tip){ if (tAt == null || tAt < a || tAt > b) tip.hidden = true;
      else if (studio()) { tip.innerHTML = gameTip(tAt, pts); tip.hidden = false;
        const fx = x(tAt) / GW; tip.style.left = (fx * 100) + '%'; tip.classList.toggle('mjgtipl', fx > 0.55);
        /* a narrow graph: keep the box inside it, so no name is cut short */
        const wrapW = tip.parentElement.clientWidth, tw = tip.offsetWidth;
        if (tw && wrapW && tw + 24 > (fx > 0.55 ? fx * wrapW : (1 - fx) * wrapW)){ tip.classList.remove('mjgtipl'); tip.style.left = Math.max(0, (wrapW - tw) / 2) + 'px'; tip.style.transform = 'none'; }
        else tip.style.transform = '';
        /* still no room for a whole name: the first name */
        tip.querySelectorAll('.mjtnm').forEach(e => { if (e.scrollWidth > e.clientWidth + 1) e.textContent = e.dataset.first; }); }
      else { const prev = pts[Math.max(0, tipAt - 1)];
        tip.innerHTML = '<b>'+(tipAt ? 'After game ' + tipAt : 'Start')+'</b>' + state.players.slice().sort((p, q) => pts[tipAt][q.id] - pts[tipAt][p.id]).map(p => {
          const v = pts[tipAt][p.id], d = tipAt ? v - prev[p.id] : 0;
          return '<span><i class="mjdot" style="background:'+color(p.id)+'"></i>'+esc(p.name)+' <em>'+fmt(v)+'</em>'+(d ? ' <small class="'+(d > 0 ? 'mjup' : 'mjdown')+'">'+signed(d)+'</small>' : '')+'</span>'; }).join('');
        tip.hidden = false;
        const fx = x(tipAt) / GW; tip.style.left = (fx * 100) + '%'; tip.classList.toggle('mjgtipl', fx > 0.55); } }
  }
  /* Studio's hover: everything the History list said about a game, and what it did to the table */
  function gameTip(g, pts){
    if (!g) return '<b>Start</b><span class="mjtn">Everyone on ' + fmt(MJ_START) + '</span>';
    const r = state.rounds[g - 1], prev = pts[g - 1], now = pts[g];
    const place = (o, id) => 1 + state.players.filter(q => o[q.id] > o[id]).length;
    const when = r.t ? new Date(r.t).toLocaleDateString([], { weekday:'short', day:'numeric', month:'short' }) : '';
    const rows = Object.keys(r.d).filter(id => state.players.some(q => q.id === +id)).sort((p, q) => r.d[q] - r.d[p]).map(id => {
      const p = state.players.find(q => q.id === +id), v = r.d[id], a = place(prev, +id), b = place(now, +id);
      return '<span class="mjtr" style="--c:'+color(+id)+'">'+(plainStudio() ? '' : '<i class="mjdot" style="background:'+color(+id)+'"></i>')+'<span class="mjtnm" data-first="'+esc(p.name.split(' ')[0])+'">'+esc(p.name)+'</span>' +
        '<em class="'+(v > 0 ? 'mjup' : 'mjdown')+'">'+signed(v)+'</em><span class="mjttot">'+fmt(now[id])+'</span>' +
        '<small>'+(a === b ? '#' + b : '#' + a + ' → #' + b)+'</small></span>'; }).join('');
    const top = state.players.slice().sort((p, q) => now[q.id] - now[p.id])[0];
    return '<b>Game ' + g + (when ? ' <small>' + esc(when) + '</small>' : '') + '</b>' + rows +
      (top ? '<span class="mjtn">Leading: ' + esc(top.name) + ', ' + fmt(now[top.id]) + '</span>' : '');
  }
  function wireGraph(){
    const svg = $('mjg'); if (!svg) return;
    const n = () => state.rounds.length, minSpan = () => Math.min(n(), 2);
    let raf = 0; const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; drawGraph(); }); };
    const span = () => view ? view.b - view.a : n();
    const sx = cx => { const r = svg.getBoundingClientRect(); return (cx - r.left) * GW / r.width; };
    const gameAt = cx => { const a = view ? view.a : 0; return a + (sx(cx) - GL) / (GW - GL - GR) * span(); };
    const setView = (a, w) => { const N = n(); w = Math.max(minSpan(), Math.min(N, w));
      if (w >= N - 1e-6){ view = null; return; }
      a = Math.max(0, Math.min(N - w, a)); view = { a, b: a + w }; };
    const zoomAt = (g, f) => { const a = view ? view.a : 0, w = span(), nw = w * f; setView(g - (g - a) * nw / w, nw); redraw(); };
    const panBy = dg => { if (!view) return; setView(view.a + dg, span()); redraw(); };
    svg.addEventListener('wheel', e => {
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1, dy = e.deltaY * k, dx = e.deltaX * k;
      if (Math.abs(dx) > Math.abs(dy)){ if (!view) return; e.preventDefault(); panBy(dx / (GW - GL - GR) * span()); return; }
      if (dy > 0 && !view) return;                       // nothing more to zoom out: let the page scroll
      e.preventDefault(); zoomAt(Math.max(0, Math.min(n(), gameAt(e.clientX))), Math.exp(dy * 0.0015));
    }, { passive: false });
    /* drag to move; two fingers pinch to zoom; a tap or hover shows that game's points */
    const ptr = new Map(); let pinch = null, moved = 0;
    const showTip = cx => { const a = view ? view.a : 0, b = view ? view.b : n();
      const g = Math.round(gameAt(cx)); tipAt = Math.max(Math.ceil(a - 1e-9), Math.min(Math.floor(b + 1e-9), g)); redraw(); };
    svg.addEventListener('pointerdown', e => { if (e.button) return; try { svg.setPointerCapture(e.pointerId); } catch (_){} ptr.set(e.pointerId, e.clientX); moved = 0;
      if (ptr.size === 2){ const [p, q] = [...ptr.values()]; pinch = { d: Math.abs(p - q) || 1, w: span(), g: gameAt((p + q) / 2) }; } });
    svg.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId)){ if (e.pointerType === 'mouse') showTip(e.clientX); return; }
      const last = ptr.get(e.pointerId); ptr.set(e.pointerId, e.clientX);
      if (ptr.size >= 2 && pinch){ const [p, q] = [...ptr.values()], d = Math.abs(p - q) || 1, w = pinch.w * pinch.d / d;
        const frac = (sx((p + q) / 2) - GL) / (GW - GL - GR); setView(pinch.g - frac * w, w); moved = 99; redraw(); return; }
      const dpx = e.clientX - last; moved += Math.abs(dpx);
      if (moved > 4 && view){ tipAt = null; panBy(-(sx(e.clientX) - sx(last)) / (GW - GL - GR) * span()); }
    });
    const up = e => { if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null;
      if (e.type !== 'pointerup' || moved > 4) return;
      const was = tipAt; if (e.pointerType !== 'mouse') showTip(e.clientX);
      /* a click (or a second tap on the same game) goes to that game in History */
      if ($('mjshist') && tipAt > 0 && (e.pointerType === 'mouse' || was === tipAt)) pickGame(tipAt, 'history', true); };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !ptr.size){ tipAt = null; redraw(); } });
    svg.addEventListener('dblclick', () => { view = null; redraw(); });
    reveal = g => { if (g != null && view && (g < view.a || g > view.b)) setView(g - span() / 2, span()); redraw(); };
    svg.addEventListener('keydown', e => { const w = span(), a = view ? view.a : 0, mid = a + w / 2;
      if (e.key === '+' || e.key === '=') zoomAt(mid, 1 / 1.5); else if (e.key === '-') zoomAt(mid, 1.5);
      else if (e.key === 'ArrowLeft') panBy(-w / 5); else if (e.key === 'ArrowRight') panBy(w / 5);
      else if (e.key === '0'){ view = null; redraw(); }
      else if (e.key === 'Escape'){ if (hiAt != null || hiPlayers.size){ hiPlayers.clear(); document.querySelectorAll('.mjsrow.on').forEach(q => q.classList.remove('on')); pickGame(null); } else { view = null; redraw(); } } else return;
      e.preventDefault(); });
    const mid = () => (view ? view.a : 0) + span() / 2;
    $('mjgin').onclick = () => zoomAt(mid(), 1 / 1.5);
    $('mjgout').onclick = () => zoomAt(mid(), 1.5);
    $('mjgall').onclick = () => { view = null; redraw(); };
    if (view && view.b > n()) setView(view.a, span());
    if (window.ResizeObserver){ let lw = 0, lh = 0; new ResizeObserver(() => { const w = svg.clientWidth, h = svg.clientHeight; if (w && (w !== lw || h !== lh)){ lw = w; lh = h; redraw(); } }).observe(svg); }
    drawGraph();
  }

  /* ── the score calculator: who won, off whom, how many faan → everyone's points,
     using the Hong Kong tables from the Mahjong game. It only fills in "Record a
     game"; nothing is saved until Save game. The table and payment choices are
     kept on this device. */
  const HALF_SPICY = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384];
  const FULL_SPICY = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192];
  const FAAN = [
    ['Hand', [['ch', 'Common Hand', 1], ['tr', 'All in Triplets', 3], ['sp', 'Seven Pairs', 4], ['mx', 'Mixed One Suit', 3], ['os', 'All One Suit', 7],
      ['mo', 'Mixed Orphans', 1], ['ci', 'Concealed Hand', 1]]],
    ['Honours', [['dp', 'Dragon pung (each)', 1, 3], ['sw', 'Seat wind pung', 1], ['pw', 'Prevailing wind pung', 1],
      ['sd', 'Small Dragons (plus the pungs)', 3], ['gd', 'Great Dragons (plus the pungs)', 5], ['sn', 'Small Winds', 6]]],
    ['Flowers', [['nf', 'No flowers', 1], ['of', 'Own flower', 1], ['ou', 'Own season', 1], ['af', 'All four flowers', 2], ['as', 'All four seasons', 2]]],
    ['The win', [['rk', 'Robbing the kong', 1], ['lc', 'Last catch', 1], ['wk', 'Win by kong', 1], ['dk', 'Win by double kong', 8]]],
    ['Limit hands', [['to', 'Thirteen Orphans', 13, 0, 1], ['gw', 'Great Winds', 13, 0, 1], ['ak', 'All Kongs', 13, 0, 1], ['hv', 'Heavenly / Earthly Hand', 13, 0, 1],
      ['ah', 'All Honours', 10, 0, 1], ['or', 'Orphans', 10, 0, 1], ['st', 'Self Triplets', 10, 0, 1], ['ng', 'Nine Gates', 10, 0, 1]]]
  ];
  const calc = { w: null, from: 'self', faan: '3', table: null, ticks: {}, open: false, count: false };
  try { Object.assign(calc, { scale: 'half', pay: 'all', unit: '1' }, JSON.parse(localStorage.getItem('mj.calc') || '{}')); }
  catch (e){ Object.assign(calc, { scale: 'half', pay: 'all', unit: '1' }); }
  const keepCalc = () => { try { localStorage.setItem('mj.calc', JSON.stringify({ scale: calc.scale, pay: calc.pay, unit: calc.unit })); } catch (e){} };
  /* the faan the checklist adds up to (limit hands count alone), or null with nothing ticked */
  function countFaan(){
    let sum = 0, lim = 0, any = false;
    FAAN.forEach(([, items]) => items.forEach(([k, , v, many, isLim]) => { const t = +calc.ticks[k] || 0; if (!t) return; any = true;
      if (isLim) lim = Math.max(lim, v); else sum += v * (many ? Math.min(t, many) : 1); }));
    if (!any) return null;
    return lim || sum + (calc.from === 'self' ? 1 : 0);
  }
  /* each player's change: { id: points } (or a reason it can't be worked out) */
  function calcPay(){
    const ids = state.players.map(p => p.id), w = +calc.w, from = calc.from === 'self' ? 'self' : +calc.from;
    if (!ids.includes(w)) return { err: 'Pick who won.' };
    if (from !== 'self' && (!ids.includes(from) || from === w)) return { err: 'Pick who paid.' };
    const counted = countFaan(), faan = Math.round(counted != null ? counted : +calc.faan);
    if (!isFinite(faan) || counted == null && calc.faan === '') return { err: 'Enter the faan.' };
    const unit = +calc.unit; if (!isFinite(unit) || !unit) return { err: 'Enter how many points one unit is.' };
    const base = (calc.scale === 'full' ? FULL_SPICY : HALF_SPICY)[Math.max(0, Math.min(13, faan))] * unit;
    const table = new Set((calc.table || []).filter(id => ids.includes(id))); table.add(w); if (from !== 'self') table.add(from);
    const others = [...table].filter(id => id !== w), d = {};
    if (from === 'self'){ if (!others.length) return { err: 'Tap who else was at the table.' }; others.forEach(id => d[id] = -base / 2); }
    else if (calc.pay === 'all') d[from] = -base;
    else others.forEach(id => d[id] = id === from ? -base / 2 : -base / 4);
    for (const id in d) d[id] = Math.round(d[id]);
    d[w] = -Object.values(d).reduce((s, v) => s + v, 0);
    return { d, base, faan };
  }
  function calcHTML(){
    const ps = state.players, opt = (v, label, on) => '<option value="'+v+'"'+(on ? ' selected' : '')+'>'+esc(label)+'</option>';
    if (calc.table == null) calc.table = ps.length <= 4 ? ps.map(p => p.id) : [];
    const counted = countFaan();
    return '<details class="mjcalc" id="mjcalc"'+(calc.open ? ' open' : '')+'><summary>Score calculator</summary><div class="mjcbody">' +
      '<div class="mjcgrid">' +
        '<label>Winner<select id="mjcw">'+opt('', 'Who won?', calc.w == null)+ps.map(p => opt(p.id, p.name, +calc.w === p.id)).join('')+'</select></label>' +
        '<label>Won by<select id="mjcfrom">'+opt('self', 'Self-drawn', calc.from === 'self')+ps.filter(p => p.id !== +calc.w).map(p => opt(p.id, p.name + '’s discard', +calc.from === p.id)).join('')+'</select></label>' +
        '<label>Faan<input id="mjcf" type="number" step="1" list="mjcfl" value="'+esc(counted != null ? counted : calc.faan)+'"'+(counted != null ? ' readonly' : '')+'>' +
          '<datalist id="mjcfl">'+[3,4,5,6,7,8,9,10,13].map(v => '<option value="'+v+'">').join('')+'</datalist></label>' +
        '<label>Table<select id="mjcscale">'+opt('half', 'Half spicy', calc.scale === 'half')+opt('full', 'Full spicy (doubles)', calc.scale === 'full')+'</select></label>' +
        '<label>Discards<select id="mjcpay">'+opt('all', 'Discarder pays all', calc.pay === 'all')+opt('share', 'Everyone pays a share', calc.pay === 'share')+'</select></label>' +
        '<label>Unit<input id="mjcu" type="number" step="any" list="mjcul" value="'+esc(calc.unit)+'"><datalist id="mjcul"><option value="1"><option value="2"><option value="4"><option value="8"><option value="16"></datalist></label>' +
      '</div>' +
      '<div class="mjctable"><span class="how">At the table</span>' + ps.map(p => '<button type="button" class="mjcp" data-id="'+p.id+'" aria-pressed="'+(calc.table.includes(p.id) || p.id === +calc.w || p.id === +calc.from)+'">' +
        '<i class="mjdot" style="background:'+color(p.id)+'"></i>'+esc(p.name)+'</button>').join('') + '</div>' +
      '<details class="mjcfaan"'+(calc.count ? ' open' : '')+'><summary>Count the faan</summary>' +
        FAAN.map(([head, items]) => '<div class="mjcgrp"><small>'+head+'</small>' + items.map(([k, name, v, many, isLim]) => many
          ? '<label class="mjcit"><input type="number" min="0" max="'+many+'" step="1" data-k="'+k+'" value="'+(+calc.ticks[k] || 0)+'"><span>'+name+'</span><em>'+v+'</em></label>'
          : '<label class="mjcit"><input type="checkbox" data-k="'+k+'"'+(calc.ticks[k] ? ' checked' : '')+'><span>'+name+'</span><em>'+(isLim ? 'limit ' : '')+v+'</em></label>').join('') + '</div>').join('') +
        '<div class="fcrow mjcfoot"><span class="how" id="mjccount">'+(counted == null ? 'Tick what the hand has.' : 'Adds up to '+counted+' faan'+(calc.from === 'self' && !FAAN[4][1].some(([k]) => calc.ticks[k]) ? ', with 1 for self-drawn' : '')+(counted > 13 ? ' (13 is the most that counts)' : '')+'.')+'</span>' +
        '<button class="btn" id="mjcclear" type="button">Clear</button></div></details>' +
      '<div class="mjcout" id="mjcout"></div>' +
      '<div class="fcrow"><button class="btn" id="mjcfill" type="button">'+(studio() ? 'Fill in everyone’s points' : 'Fill in the game below')+'</button></div></div></details>';
  }
  function showCalc(){
    const out = $('mjcout'); if (!out) return;
    const r = calcPay(), btn = $('mjcfill');
    if (r.err){ out.innerHTML = '<p class="how">'+r.err+'</p>'; btn.disabled = true; return; }
    btn.disabled = false;
    out.innerHTML = '<p class="how">'+r.faan+' faan'+(r.faan > 13 ? ' (counts as 13)' : '')+' is '+fmt(r.base)+(+calc.unit === 1 ? '' : ' points')+(calc.from === 'self' ? ', each player paying half.' : calc.pay === 'all' ? ', all paid by the discarder.' : ', half from the discarder and a quarter from each other player.')+'</p>' +
      '<div class="mjcres">' + Object.keys(r.d).sort((a, b) => r.d[b] - r.d[a]).map(id => { const p = state.players.find(q => q.id === +id), v = r.d[id];
        return '<span class="'+(v > 0 ? 'mjup' : v < 0 ? 'mjdown' : '')+'"><i class="mjdot" style="background:'+color(+id)+'"></i>'+esc(p.name)+' <b>'+signed(v)+'</b></span>'; }).join('') + '</div>';
  }
  function wireCalc(){
    const box2 = $('mjcalc'); if (!box2) return;
    const re = () => { const open = box2.open; box2.outerHTML = calcHTML(); wireCalc(); if (open) $('mjcalc').open = true; };
    box2.ontoggle = () => { calc.open = box2.open; };
    box2.querySelector('.mjcfaan').ontoggle = e => { calc.count = e.target.open; };
    $('mjcw').onchange = e => { calc.w = e.target.value || null; if (+calc.from === +calc.w) calc.from = 'self'; re(); };
    $('mjcfrom').onchange = e => { calc.from = e.target.value; re(); };
    $('mjcf').oninput = e => { if (countFaan() == null){ calc.faan = e.target.value; showCalc(); } };
    $('mjcscale').onchange = e => { calc.scale = e.target.value; keepCalc(); showCalc(); };
    $('mjcpay').onchange = e => { calc.pay = e.target.value; keepCalc(); showCalc(); };
    $('mjcu').oninput = e => { calc.unit = e.target.value; keepCalc(); showCalc(); };
    box2.querySelectorAll('.mjcp').forEach(b => b.onclick = () => { const id = +b.dataset.id, t = calc.table, i = t.indexOf(id);
      if (i >= 0) t.splice(i, 1); else t.push(id); re(); });
    box2.querySelectorAll('.mjcit input').forEach(i => i.onchange = () => { const k = i.dataset.k;
      calc.ticks[k] = i.type === 'checkbox' ? (i.checked ? 1 : 0) : Math.max(0, Math.round(+i.value) || 0); re(); });
    $('mjcclear').onclick = () => { calc.ticks = {}; re(); };
    $('mjcfill').onclick = () => { const r = calcPay(); if (r.err) return;
      box.querySelectorAll('.mjround input').forEach(i => { const v = r.d[i.dataset.id]; i.value = v ? v : ''; i.dispatchEvent(new Event('input')); });
      const save = $('mjsave'); if (save){ save.scrollIntoView({ block: 'center', behavior: 'smooth' }); save.focus({ preventScroll: true }); }
      $('mjsum').textContent = 'Filled in from the calculator. Check it, then Save game.'; };
    showCalc();
  }
  /* award cards, as Kahoot does between questions; an award nobody has earned is left
     out. Rates and places cover the last MJ_RECENT games, as all-time ones would only
     repeat the standings. A streak ignores games a player sat out. */
  function awards(){
    const { players, rounds } = state, n = Math.min(rounds.length, MJ_RECENT);
    if (!n) return '';
    const span = n === 1 ? 'last game' : 'last ' + n + ' games';
    const total = rs => { const t = {}; players.forEach(p => t[p.id] = MJ_START);
      rs.forEach(r => { for (const id in r.d) if (id in t) t[id] += r.d[id]; }); return t; };
    const before = total(rounds.slice(0, -n)), now = total(rounds);
    const rank = (t, p) => 1 + players.filter(q => t[q.id] > t[p.id]).length;
    const rate = p => Math.round((now[p.id] - before[p.id]) / n);
    const streak = (p, sign) => { let s = 0;
      for (let i = rounds.length - 1; i >= 0; i--){ const v = Math.sign(rounds[i].d[p.id] || 0);
        if (!v) continue; if (v !== sign) break; s++; }
      return s; };
    const cards = [
      ['🚀', 'Fastest climber', '#0A84FF', 1, p => rank(before, p) - rank(now, p), v => 'Up ' + v + (v === 1 ? ' place, ' : ' places, ') + span],
      ['🔥', 'On fire', '#FF9F0A', 2, p => streak(p, 1), v => v + ' wins in a row'],
      ['📈', 'Highest riser', '#30C05A', 1, rate, v => signed(v) + ' a game, ' + span],
      ['🥶', 'Ice cold', '#32ADE6', 2, p => streak(p, -1), v => v + ' losses in a row'],
      ['📉', 'Lowest rate of change', '#FF375F', 1, p => -rate(p), v => signed(-v) + ' a game, ' + span]
    ].map(([ico, title, c, min, score, say]) => { const v = players.map(score), best = Math.max(...v, 0);
      return best < min ? '' : '<div class="mjaward" style="--c:'+c+'"><i aria-hidden="true">'+ico+'</i><small>'+title+'</small><b>' +
        esc(mjNames(players.filter((p, i) => v[i] === best)))+'</b><small>'+say(best)+'</small></div>'; }).filter(Boolean);
    return '<div class="mjawards" style="--n:'+cards.length+';--r:'+Math.ceil(cards.length / 2)+'">' + cards.join('') + '</div>';
  }
  /* Studio's sheet: the beta's two columns */
  function studioHTML(err){
    const st = mjStandings(state), n = st.length, last = state.rounds[state.rounds.length - 1];
    const at = logy() ? mjScale : v => v, hi = n ? at(st[0].pts) : 0, lo = n ? at(st[n - 1].pts) : 0;
    const fill = v => hi === lo ? 100 : 12 + 88 * (at(v) - lo) / (hi - lo);       /* the lowest still shows some colour */
    const rows = st.map(p => { const rank = 1 + st.filter(q => q.pts > p.pts).length;
      return '<div class="mjsrow" data-id="'+p.id+'" style="--c:'+color(p.id)+'"><i class="mjfill" style="width:'+fill(p.pts).toFixed(1)+'%"></i>' +
        '<span class="mjrk">'+rank+'</span><span class="mjnm">'+esc(p.name)+'</span>' +
        '<b class="mjpts">'+fmt(p.pts)+'</b>' +
        '<span class="mjbox"><input type="number" step="1" data-id="'+p.id+'" placeholder="+ / −" aria-label="'+esc(p.name)+'’s points this game"></span></div>'; }).join('');
    return (err ? '<p class="how mjerr">' + esc(err) + '</p>' : '') + '<div class="mjs' + (plainStudio() ? ' mjs2' : '') + '">' +
      '<section class="mjscol">' + (plainStudio() ? '' : '<h3 class="mjsh">Standings</h3>') +
        (n ? '<div class="mjround mjslist">' + rows + '</div>' : '<p class="how">No players yet. Add everyone at the table.</p>') +
        (n > 1 ? '<div class="mjsblk mjssave">' + (plainStudio() ? '' : '<span class="mjsum how" id="mjsum">+ for winners, − for whoever paid</span>') + '<div class="mjsbtns">' +
          (state.rounds.length ? '<button class="btn" id="mjundo" type="button">Undo</button>' : '') + '<button class="btn primary" id="mjsave" type="button">Save</button></div></div>' : '') +
        (n && plainStudio() ? '' : '<div class="mjsblk mjsadd"><input id="mjname" placeholder="'+(n ? 'Add a player' : 'Add everyone at the table')+'" maxlength="30" autocomplete="off"><button class="btn" id="mjaddp" type="button">Add</button></div>') +
      '</section>' +          /* (the score calculator is a button under the window: studioHistory) */
      '<section class="mjscol mjsgcol">' + (plainStudio() ? '' : '<h3 class="mjsh">Over time</h3>') +
        '<div class="mjsblk mjschart">' + (state.rounds.length ? graph() : '<p class="how mjnone">Nothing here until the first game.</p>') + '</div>' +
      '</section>' +
      (state.rounds.length && !plainStudio() ? '<section class="mjscol mjsacol"><h3 class="mjsh">Awards</h3>' + awards() + '</section>' : '') + '</div>';
  }
  /* Studio: the awards and every game, newest first, in a section after the page's window (.wrap),
     so the sheet is standings and graph at the top and scrolling down shows the rest. */
  function studioHistory(){
    const w = host.closest('.wrap'); let out = $('mjshist');
    if (!plainStudio() || !w || !state.players.length || document.documentElement.classList.contains('embedded')){ if (out) out.remove(); document.documentElement.classList.remove('mjhashist'); return; }
    if (!out){ out = document.createElement('section'); out.id = 'mjshist'; out.className = 'mjshist'; out.setAttribute('aria-label', 'Awards and history'); w.after(out); }
    document.documentElement.classList.add('mjhashist');
    const day = t => new Date(t).toLocaleDateString([], { weekday:'short', day:'numeric', month:'short' });
    /* the awards first (Studio has them here, so the graph gets their column), then History */
    /* the row under the window: the awards, then adding a player and the score calculator's button;
       the calculator opens under that row, above History */
    const n = state.players.length;
    out.innerHTML = '<div class="mjsbar">' + (state.rounds.length ? awards() : '') +
      '<div class="mjstools"><div class="mjsblk mjsadd"><input id="mjname" placeholder="Add a player" maxlength="30" autocomplete="off"><button class="btn" id="mjaddp" type="button">Add</button></div>' +
      (n > 1 ? '<button class="btn mjcalcbtn' + (calc.open ? ' on' : '') + '" id="mjcalcbtn" type="button" aria-expanded="' + !!calc.open + '">Score calculator</button>' : '') + '</div></div>' +
      (n > 1 && calc.open ? '<div class="mjscalc">' + calcHTML() + '</div>' : '') +
      '<div class="mjshlist">' + state.rounds.map((r, i) => ({ r, i })).reverse().map(({ r, i }) =>
      '<button type="button" class="mjshrow' + (hiAt === i + 1 ? ' on' : '') + '" data-g="' + (i + 1) + '" aria-pressed="' + (hiAt === i + 1) + '"><span class="mjshn">Game ' + (i + 1) + '</span><span class="mjshd">' + day(r.t) + '</span><span class="mjshp">' +
      Object.keys(r.d).sort((a, b) => r.d[b] - r.d[a]).map(id => { const p = state.players.find(q => q.id === +id);
        return p ? '<span class="mjshc ' + (r.d[id] > 0 ? 'mjup' : 'mjdown') + '" style="--c:' + color(p.id) + '">' + esc(p.name) + ' <b>' + signed(r.d[id]) + '</b></span>' : ''; }).join('') +
      '</span></button>').join('') + '</div>';
    out.onclick = e => { const r = e.target.closest('.mjshrow'); if (r) pickGame(+r.dataset.g === hiAt ? null : +r.dataset.g, 'graph'); };
  }
  /* mark game g on the graph and in History (null: neither), then show the graph or that row */
  let reveal = () => {};
  function pickGame(g, go, soft){
    hiAt = g; hiSoft = !!soft;
    if (g != null && !soft){ hiPlayers.clear(); document.querySelectorAll('.mjsrow.on').forEach(q => q.classList.remove('on')); }   /* a game from History: its players, not one person */
    document.querySelectorAll('.mjshrow').forEach(r => { const on = +r.dataset.g === g; r.classList.toggle('on', on); r.setAttribute('aria-pressed', on); });
    reveal(g);
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (go === 'graph' && $('mjg')) $('mjg').scrollIntoView({ behavior: smooth, block: 'center' });
    if (go === 'history'){ const r = document.querySelector('.mjshrow[data-g="' + g + '"]');
      if (r){ r.scrollIntoView({ behavior: smooth, block: 'center' }); r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash'); } }
  }
  /* Studio: when the rankings change, each player's bar slides from its old place to its new one */
  function reorder(was){
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-motion') === 'reduced') return;
    box.querySelectorAll('.mjsrow').forEach(r => { const t = was[r.dataset.id]; if (t == null) return;
      const dy = t - r.getBoundingClientRect().top; if (Math.abs(dy) < 1) return;
      r.animate([{ transform:'translateY(' + dy + 'px)' }, { transform:'none' }], { duration:520, easing:'cubic-bezier(.25,.8,.3,1)' }); });
  }
  function paint(err){
    const st = mjStandings(state), last = state.rounds[state.rounds.length - 1];
    $('sc').textContent = state.rounds.length + ' game' + (state.rounds.length === 1 ? '' : 's');
    if ($('mj26')) $('mj26').hidden = !(state.rounds.length && wrapOn());
    const was = {}; box.querySelectorAll('.mjsrow').forEach(r => was[r.dataset.id] = r.getBoundingClientRect().top);
    studioHistory();
    if (studio()){ box.innerHTML = studioHTML(err); reorder(was); } else box.innerHTML =
      (err ? '<p class="how mjerr">' + esc(err) + '</p>' : '') +
      '<h3 class="mjh">Standings</h3>' +
      (st.length ? '<div class="tlbrow tlbhd"><span class="rk">#</span><span class="nm">Player</span><span class="tm">Last game</span><span class="tm">Points</span></div>' +
        st.map((p, i) => { const d = last && last.d[p.id];
          return '<div class="tlbrow"><span class="rk">'+(i+1)+'</span><span class="nm"><i class="mjdot" style="background:'+color(p.id)+'"></i>'+esc(p.name)+'</span>' +
            '<span class="tm '+(d > 0 ? 'mjup' : d < 0 ? 'mjdown' : '')+'">'+(d ? signed(d) : '')+'</span><span class="tm"><b>'+fmt(p.pts)+'</b></span></div>'; }).join('')
        : '<p class="how">No players yet. Add everyone at the table.</p>') +
      awards() +
      '<div class="fcrow mjadd"><input id="mjname" placeholder="New player’s name…" maxlength="30" autocomplete="off">' +
        '<button class="btn" id="mjaddp" type="button">Add player</button></div>' +
      (st.length > 1 ?
        '<h3 class="mjh">Record a game</h3><p class="how">Points won (+) or lost (−) this game. Leave anyone who didn’t change blank.</p>' +
        calcHTML() +
        '<div class="mjround">' + state.players.map(p =>
          '<label><span><i class="mjdot" style="background:'+color(p.id)+'"></i>'+esc(p.name)+'</span>' +
          '<input type="number" step="1" data-id="'+p.id+'" placeholder="0"></label>').join('') + '</div>' +
        '<div class="fcrow"><span class="how mjsum" id="mjsum"></span>' +
          '<button class="btn primary" id="mjsave" type="button">Save game</button>' +
          (state.rounds.length ? '<button class="btn" id="mjundo" type="button">Undo last game</button>' : '') + '</div>' +
        graph() +
        (state.rounds.length ? '<h3 class="mjh">History</h3><div class="mjhist">' + state.rounds.map((r, i) => ({ r, i })).reverse().map(({ r, i }) =>
          '<div class="tlbrow"><span class="rk">'+(i+1)+'</span><span class="nm">' +
          Object.keys(r.d).sort((a, b) => r.d[b] - r.d[a]).map(id => { const p = state.players.find(q => q.id === +id);
            return p ? '<span class="'+(r.d[id] > 0 ? 'mjup' : 'mjdown')+'">'+esc(p.name)+' '+signed(r.d[id])+'</span>' : ''; }).join(' · ') +
          '</span><span class="tm">'+new Date(r.t).toLocaleDateString([], { day:'numeric', month:'short' })+'</span></div>').join('') + '</div>' : '')
        : '');
    const addP = () => { const v = $('mjname').value.trim(); if (v) act({ action:'player', name:v }); };
    $('mjaddp').onclick = addP;
    $('mjname').onkeydown = e => { if (e.key === 'Enter') addP(); };
    const inputs = [...box.querySelectorAll('.mjround input')];
    const sum = () => { const t = inputs.reduce((a, i) => a + (Math.round(+i.value) || 0), 0);
      if ($('mjsum')) $('mjsum').textContent = t ? 'Adds up to ' + signed(t) + ' (usually 0)' : studio() ? '+ for winners, − for whoever paid' : '';
      else if ($('mjsave')){ $('mjsave').textContent = t ? 'Save (adds up to ' + signed(t) + ')' : 'Save'; } };
    inputs.forEach(i => i.oninput = sum);
    /* Studio: a player's bar picks out their line on the graph (again: everyone) */
    box.querySelectorAll('.mjsrow').forEach(r => r.onclick = e => { if (e.target.closest('.mjbox')) return;
      const id = +r.dataset.id, had = hiPlayers.has(id);
      if (!beta()) hiPlayers.clear();                /* (the beta: each click adds or takes away one player) */
      if (had) hiPlayers.delete(id); else hiPlayers.add(id);
      box.querySelectorAll('.mjsrow').forEach(q => q.classList.toggle('on', hiPlayers.has(+q.dataset.id))); drawGraph(); });
    if (hiPlayers.size) box.querySelectorAll('.mjsrow').forEach(q => q.classList.toggle('on', hiPlayers.has(+q.dataset.id)));
    /* Studio: Enter in a box saves the game */
    box.querySelectorAll('.mjsrow input').forEach(i => i.onkeydown = e => { if (e.key === 'Enter' && $('mjsave')) $('mjsave').click(); });
    if ($('mjsave')) $('mjsave').onclick = () => { const d = {}; inputs.forEach(i => { const v = Math.round(+i.value); if (v) d[i.dataset.id] = v; });
      if (Object.keys(d).length) act({ action:'round', d }); };
    if ($('mjundo')) $('mjundo').onclick = () => { if (confirm('Undo the last game?')) act({ action:'undo' }); };
    wireCalc(); wireGraph();
    if ($('mjcalcbtn')) wireCalcHere();
  }
  /* the calculator under the window, open with no summary of its own (the button is its summary) */
  function wireCalcHere(){
    const d = $('mjcalc'); if (d && d.closest('.mjscalc')) d.open = true;
    wireCalc();
    if ($('mjcalcbtn')) $('mjcalcbtn').onclick = () => { calc.open = !calc.open; studioHistory(); wireCalcHere();
      if (calc.open && $('mjcalc')) $('mjcalc').scrollIntoView({ behavior:'smooth', block:'nearest' }); };
    const addP = () => { const v = $('mjname').value.trim(); if (v) act({ action:'player', name:v }); };
    if ($('mjaddp')){ $('mjaddp').onclick = addP; $('mjname').onkeydown = e => { if (e.key === 'Enter') addP(); }; }
  }
  async function act(body){
    if (busy) return; busy = true;
    try { state = (await mjSend(body)).state; tipAt = null;
      if (body.action === 'round') Object.assign(calc, { w: null, from: 'self', ticks: {} });
      paint(); }
    catch (e){ if (e.status === 401) signIn('Your sign-in has run out. Sign in again to record games.'); else paint(e.message); }
    busy = false;
  }
  addEventListener('tt:look', () => { fitPage(); if (state && !busy) paint(); });
  addEventListener('mj:scale', () => { if (state && !busy) paint(); });   /* (the beta's scale setting changed) */
  /* Studio on a computer: the sheet is exactly one window high, like the timetable, so
     nothing needs scrolling. Accessibility → Zoom scales <body>, and browsers disagree on
     whether a set height is zoomed too, so set it, measure, and correct once. */
  function fitPage(){
    const w = host.closest('.wrap'); if (!w) return;
    if (!studio() || innerWidth <= 860){ w.style.height = ''; return; }
    w.style.height = innerHeight + 'px';
    const h = w.getBoundingClientRect().height;
    if (h && Math.abs(h - innerHeight) > .5) w.style.height = (innerHeight * innerHeight / h) + 'px';
  }
  addEventListener('resize', fitPage);
  fitPage();
  /* ── Mahjong club 2026 (the owner, December 2026): the club's year, one figure at a time, in a box. It is only here, on the
     club's page (not on Home). NOT OUT YET (the owner, 16 December 2026: "there are still games left to be played, it will come
     out during the holidays"): moderators can open it; for everyone else set WRAP_FROM to the day he names. It then stays to the end of January. The sheet has names, not accounts, so you say which player you are (tt.mjme, with the account) for your own
     part. The player is wrap.js. ── */
  const WRAP_FROM = null /* e.g. Date.parse('2026-12-28T07:00:00+11:00') */, WRAP_TO = Date.parse('2027-02-01T00:00:00+11:00');
  const wrapOn = () => { const t = Date.now(); return window.MSCWrap && !document.documentElement.classList.contains('embedded') && t < WRAP_TO && ((WRAP_FROM && t >= WRAP_FROM) || !!(TT.isMod && TT.isMod())); };
  function clubYear(){
    const day = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone:'Australia/Sydney' });
    const month = ms => new Date(ms).toLocaleDateString('en-AU', { timeZone:'Australia/Sydney', month:'long' });
    const P = state.players || [], name = new Map(P.map(p => [String(p.id), p.name])), pts = {};
    P.forEach(p => pts[p.id] = MJ_START);
    const order = () => P.slice().sort((a, b) => pts[b.id] - pts[a.id] || a.id - b.id).map(p => String(p.id));
    const games = []; let startOrder = null;
    for (const r of (state.rounds || []).slice().sort((a, b) => a.t - b.t)){
      const y26 = day(r.t).slice(0, 4) === '2026';
      if (y26 && !startOrder) startOrder = order();
      for (const id in r.d) if (id in pts) pts[id] += r.d[id];
      if (y26){ const o = order(); games.push({ t:r.t, d:r.d, lead:o[0], gap:pts[o[0]] - (o[1] != null ? pts[o[1]] : pts[o[0]]) }); }
    }
    const N = games.length; if (!N) return null;
    const endOrder = order(), nm = id => name.get(String(id)) || 'Someone';
    const lead = {}, months = {}, wins = {}, played = new Set(), run = {}, bestRun = {}; let changes = 0, big = null, gap = null;
    games.forEach((g, i) => {
      lead[g.lead] = (lead[g.lead] || 0) + 1; if (i && g.lead !== games[i - 1].lead) changes++;
      const m = month(g.t); months[m] = (months[m] || 0) + 1;
      if (!gap || g.gap > gap.v) gap = { id:g.lead, v:g.gap, m };
      for (const id in g.d){ played.add(id); const v = g.d[id];
        if (v > 0){ wins[id] = (wins[id] || 0) + 1; run[id] = (run[id] || 0) + 1; if (run[id] > (bestRun[id] || 0)) bestRun[id] = run[id]; if (!big || v > big.v) big = { id, v, m }; } else if (v < 0) run[id] = 0; }
    });
    const segs = []; games.forEach(g => { const l = segs[segs.length - 1]; if (!l || l.id !== g.lead) segs.push({ id:g.lead, m:month(g.t), n:1 }); else l.n++; });
    const topOf = o => { const e = Object.entries(o).sort((a, b) => b[1] - a[1]); return e[0] ? { id:e[0][0], v:e[0][1] } : null; };
    const r0 = {}, r1 = {}; startOrder.forEach((id, i) => r0[id] = i + 1); endOrder.forEach((id, i) => r1[id] = i + 1);
    const climb = endOrder.map(id => ({ id, up:r0[id] - r1[id] })).sort((a, b) => b.up - a.up)[0];
    return { games, N, players:played.size, changes, segs:segs.slice(-5), nm, pts, endOrder, startOrder, r0, r1, lead, month, big, gap, climb,
             wins:topOf(wins), run:topOf(bestRun), busy:topOf(months) };
  }
  function clubSlides(){
    const W = MSCWrap.H, { esc, n, ord, pl, sgn, cnt, lines, slide } = W, y = clubYear(); if (!y) return [];
    const nm = id => esc(y.nm(id)), out = [];
    const award = (cap, who, note) => slide('<p class="yrcap">' + esc(cap) + '</p><div class="yrname' + (who.length > 18 ? ' sm' : '') + '">' + who + '</div><p class="yrsm">' + esc(note) + '</p>');
    out.push(slide('<h2 class="pq yrtitle">Mahjong club 2026</h2>', { intro:true }));
    out.push(slide('<div class="yrbig">' + cnt(y.N) + '</div><p class="yrcap">games</p><p class="yrsm">' + pl(y.players, 'player') + '</p>'));
    if (y.segs.length > 1)
      out.push(slide('<p class="yrcap">The lead</p><div class="yrline" aria-hidden="true">' + y.segs.map((x, i) => '<i style="flex:' + x.n + ';--d:' + i * 200 + 'ms;--k:' + i + '"></i>').join('') + '</div>' +
        '<ul class="yrkey">' + y.segs.map((x, i) => '<li style="--k:' + i + '">' + nm(x.id) + ' <span class="yrsm">from ' + esc(x.m) + '</span></li>').join('') + '</ul>' +
        '<p class="yrsm">Changed hands ' + pl(y.changes, 'time') + '</p>'));
    out.push(award('Leading now', nm(y.endOrder[0]), n(y.pts[y.endOrder[0]]) + ' points'));
    if (y.gap && y.gap.v > 0) out.push(award('Biggest lead', nm(y.gap.id), '+' + n(y.gap.v) + ' over second, in ' + y.gap.m));
    if (y.big) out.push(award('Biggest win', nm(y.big.id), '+' + n(y.big.v) + ' in one game, ' + y.big.m));
    if (y.wins && y.wins.v >= 3) out.push(award('Most wins', nm(y.wins.id), y.wins.v + ' of ' + y.N + ' games'));
    if (y.run && y.run.v >= 3) out.push(award('Longest winning run', nm(y.run.id), y.run.v + ' games in a row'));
    if (y.climb && y.climb.up >= 2) out.push(award('Biggest climb', nm(y.climb.id), ord(y.r0[y.climb.id]) + ' to ' + ord(y.r1[y.climb.id])));
    if (y.busy) out.push(award('Busiest month', esc(y.busy.id), pl(y.busy.v, 'game')));
    /* your own part: which player you are */
    const me = String(TT.get('tt.mjme', '') || '');
    if (!me){
      out.push(slide('<p class="yrcap">Which player are you?</p><p class="yrchips">' + (state.players || []).map(p => '<button type="button" class="yrchip" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') +
        '<button type="button" class="yrchip" data-id="none">None of these</button></p>', { ask:true }));
    } else if (me !== 'none' && y.nm(me) !== 'Someone'){
      const mineG = y.games.filter(g => me in g.d), losses = mineG.filter(g => g.d[me] < 0).length, wins = mineG.filter(g => g.d[me] > 0).length;
      const net = (state.players || []).map(p => [String(p.id), y.games.reduce((a, g) => a + (g.d[p.id] || 0), 0)]), myNet = (net.find(x => x[0] === me) || [0, 0])[1];
      const netRank = 1 + net.filter(x => x[1] > myNet).length;
      const best = mineG.slice().sort((a, b) => b.d[me] - a.d[me])[0], worst = mineG.slice().sort((a, b) => a.d[me] - b.d[me])[0];
      const lede = y.endOrder[0] === me && y.startOrder[0] !== me ? 'From ' + ord(y.r0[me]) + ' to first' : y.lead[me] ? 'On top after ' + y.lead[me] + ' of the ' + y.N + ' games' :
        y.r1[me] < y.r0[me] ? ord(y.r0[me]) + ' to ' + ord(y.r1[me]) : y.r1[me] > y.r0[me] ? ord(y.r0[me]) + ' to ' + ord(y.r1[me]) : 'Finished ' + ord(y.r1[me]);
      out.push(slide('<p class="yrsm">You played</p><div class="yrbig">' + cnt(mineG.length) + '</div><p class="yrcap">of ' + y.N + ' games</p><p class="yrsm">' + esc(lede) + '</p>' +
        '<p class="yrsm"><button type="button" class="plink yrchange">Change player</button></p>'));
      out.push(slide('<p class="yrsm">Your net</p><div class="yrbig">' + cnt(myNet, true) + '</div><p class="yrcap">points, ' + ord(netRank) + ' of ' + (state.players || []).length + '</p>'));
      if (best && worst) out.push(slide('<p class="yrcap">Best and hardest game</p><ul class="yrscores"><li><span class="yrw">Best</span><b>' + sgn(best.d[me]) + '</b><span class="yrn">' + esc(y.month(best.t)) + '</span></li>' +
        '<li><span class="yrw">Hardest</span><b>' + sgn(worst.d[me]) + '</b><span class="yrn">' + esc(y.month(worst.t)) + '</span></li></ul>'));
      const lostTo = {}, tookFrom = {}; let run = 0, bestRun = 0;
      for (const g of mineG){
        const v = g.d[me], ids = Object.keys(g.d).filter(id => id !== me);
        run = v > 0 ? run + 1 : 0; bestRun = Math.max(bestRun, run);
        if (v < 0){ const w = ids.sort((a, b) => g.d[b] - g.d[a])[0]; if (w && g.d[w] > 0) lostTo[w] = (lostTo[w] || 0) + 1; }
        if (v > 0){ const l = ids.sort((a, b) => g.d[a] - g.d[b])[0]; if (l && g.d[l] < 0) tookFrom[l] = (tookFrom[l] || 0) + 1; }
      }
      const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0], rv = top(lostTo), pr = top(tookFrom);
      const ls = [bestRun >= 3 ? 'Longest winning run: ' + bestRun + ' games' : '',
        rv && rv[1] >= 2 ? esc(y.nm(rv[0])) + (rv[1] === losses ? ' won every game you lost' : ' won ' + rv[1] + ' of the ' + losses + ' games you lost') : '',
        pr && pr[1] >= 2 ? esc(y.nm(pr[0])) + (pr[1] === wins ? ' paid the most in every win of yours' : ' paid the most in ' + pr[1] + ' of your ' + wins + ' wins') : ''].filter(Boolean);
      if (ls.length) out.push(slide(lines(ls)));
    }
    return out;
  }
  let wrapCtl = null;
  function openWrap(){
    const dlg = MSCWrap.dialog('mjwrap', 'Mahjong club 2026'), body = dlg.querySelector('.yrdlgbody');
    wrapCtl = MSCWrap.play({ host:body, label:'Mahjong club 2026', slides:clubSlides, onEnd:() => dlg.close(),
      onClick:(b, ctl) => { if (b.classList.contains('yrchip')){ TT.set('tt.mjme', b.dataset.id); ctl.rebuild(); } else if (b.classList.contains('yrchange')){ TT.set('tt.mjme', ''); ctl.rebuild(); } } });
    if (!dlg.open) dlg.showModal();
  }
  /* the way in sits in the page's header, with the other buttons (the intro line above the sheet is hidden in most themes) */
  const crumbs = document.querySelector('.pagehead .crumbs');
  if (crumbs && !$('mj26')){
    const wb = document.createElement('button'); wb.type = 'button'; wb.className = 'btn'; wb.id = 'mj26'; wb.hidden = true;
    wb.textContent = '2026'; wb.title = wb.ariaLabel = 'Mahjong club 2026'; wb.onclick = openWrap;
    crumbs.insertBefore(wb, crumbs.firstChild);
  }
  mjFetch().then(d => { state = d.state; paint(); }, e => { if (e.status === 401) signIn('Your sign-in has run out. Sign in again to see the scores.'); else box.innerHTML = '<p class="how">Could not load: ' + esc(e.message) + '</p>'; });
}

return { mount, leaders: async () => mjLeaders((await mjFetch()).state) };
})();

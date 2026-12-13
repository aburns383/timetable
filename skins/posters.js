/* Vectorheart and Acid Graphix: what their poster pages need that a stylesheet can't say (theme.js skinJs loads this once for
   either; no requests). Nothing the page saves is touched, and all of it is taken away again when the theme is left.
     Calendar   Vectorheart: --vh-m, the month shown, as /images/vh/m-<1..12>.svg (tools/vector/months.mjs). Acid: the chrome
                star stands behind today's square (--ac-w, --ac-t, --ac-r: the object's box; fx/acid.js is told with ac:place);
                in a month without today it stays by the page's name.
     Timetable  Acid: --nl, how many letters the name has, and --nw, its longest word, so it can be set as large as the window lets it.
     Revision   --w on each subject: this week's time, against the longest (or an hour, if that's more).
     Mahjong    the page's one column as two halves (.grl, .grr), names cut to "Alex B" unless two would read the same, an
                award's figure on its own, and --w on each standing: its points, between the least and the most. */
(() => {
  const root = document.documentElement, $ = id => document.getElementById(id), P = ['--ac-w', '--ac-t', '--ac-r', '--vh-m', '--nl', '--nw'];
  const MON = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'], V = '1', pg = () => root.dataset.pg;
  let on = '', offs = [], was = '';
  const watch = (e, f, o) => { if (!e || !window.MutationObserver) return; const m = new MutationObserver(f); m.observe(e, o || { childList:true }); offs.push(() => m.disconnect()); };

  /* ── Calendar ── */
  function month(){
    const l = $('mlabel'); if (!l) return;
    const m = MON.findIndex(k => l.textContent.toLowerCase().includes(k)) + 1;
    if (m) root.style.setProperty('--vh-m', 'url("/images/vh/m-' + m + '.svg?v=' + V + '")'); else root.style.removeProperty('--vh-m');
  }
  function star(){
    const d = root.classList.contains('zen') ? null : document.querySelector('#viewhost .day.today'), st = root.style, B = P.slice(0, 3);
    document.querySelectorAll('#viewhost .day.ac-over').forEach(e => e.classList.remove('ac-over'));
    if (d){
      const all = [...d.parentNode.children], i = all.indexOf(d); [i - 7, i + 7].forEach(k => all[k] && all[k].classList.add('ac-over'));      // (their numbers stand on the star)
      const z = parseFloat(getComputedStyle(root).getPropertyValue('--ui-zoom')) || 1, r = d.getBoundingClientRect();
      const w = Math.min(r.height * 4.3, r.width * 2.5), h = w * 1.367;
      st.setProperty('--ac-w', (w / z).toFixed(1) + 'px');
      st.setProperty('--ac-t', ((r.top + scrollY + r.height / 2 - h / 2) / z).toFixed(1) + 'px');
      st.setProperty('--ac-r', ((root.clientWidth - r.left - scrollX - r.width / 2 - w / 2) / z).toFixed(1) + 'px');
    } else B.forEach(p => st.removeProperty(p));
    const now = B.map(p => st.getPropertyValue(p)).join(); if (now !== was){ was = now; dispatchEvent(new Event('ac:place')); }
  }

  /* ── Revision ── */
  function bars(){
    const rows = document.querySelectorAll('.trk-sub'); if (!rows.length) return;
    let log = {}; try { log = (TT.get('tt.study', null) || {}).l || {}; } catch {}
    const d = new Date(), sum = {};
    for (let i = (d.getDay() + 6) % 7; i >= 0; i--){ const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i), day = log[x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate()] || {}; for (const s in day) sum[s] = (sum[s] || 0) + (+day[s] || 0); }
    const top = Math.max(3600, ...Object.values(sum));
    rows.forEach(e => { const w = String(Math.round(1000 * (sum[e.dataset.s] || 0) / top) / 1000); if (e.style.getPropertyValue('--w') !== w) e.style.setProperty('--w', w); });
  }

  /* ── Mahjong club (as skins/grunge.js has it) ── */
  function columns(){
    const mj = $('mj'); if (!mj || mj.querySelector(':scope>.grl') || mj.querySelector('.mjs')) return;
    const all = [...mj.childNodes], L = document.createElement('div'), R = document.createElement('div'), at = all.findIndex(n => n.nodeType === 1 && n.matches('.mjh')), log = all.findIndex(n => n.nodeType === 1 && n.matches('.mjhist'));
    L.className = 'grl'; R.className = 'grr'; mj.grorder = all;
    const stand = document.createElement('div'), hist = document.createElement('div'); stand.className = 'grstand'; hist.className = 'grhist';
    all.forEach((n, i) => { const e = n.nodeType === 1 ? n : null;
      if (log > 0 && (i === log || i === log - 1)) hist.append(n);
      else if (at < 0 || i < at || !e || e.matches('.tlbrow') || i === at || e.matches('.mjadd') || (e.matches('.how') && i === at + 1)) stand.append(n);
      else R.append(n); });
    L.append(stand); if (hist.childNodes.length){ hist.querySelector('.mjhist').tabIndex = 0; L.append(hist); }
    mj.append(L, R); names(mj); figures(mj);
    const rows = [...stand.querySelectorAll('.tlbrow:not(.tlbhd)')], pts = rows.map(r => { const b = r.querySelector('.tm b') || r.querySelector('.tm'); return b ? parseFloat(b.textContent.replace(/[^\d.\u2212-]/g, '').replace('\u2212', '-')) || 0 : 0; }), lo = Math.min(...pts), hi = Math.max(...pts);
    rows.forEach((r, i) => r.style.setProperty('--w', hi > lo ? ((pts[i] - lo) / (hi - lo)).toFixed(3) : '1'));
  }
  function names(mj){
    const full = [...new Set([...mj.querySelectorAll('.grstand .tlbrow:not(.tlbhd) .nm')].map(e => e.textContent.trim()))], cut = n => { const w = n.split(/\s+/); return w.length > 1 ? w[0] + ' ' + w[w.length - 1][0].toUpperCase() : n; };
    const m = full.map(n => [n, cut(n)]).filter(([n, s]) => s !== n && full.filter(o => cut(o) === s).length === 1).sort((a, b) => b[0].length - a[0].length); if (!m.length) return;
    mj.querySelectorAll('.grstand .nm,.mjhist .nm span,.mjround label span').forEach(e => [...e.childNodes].forEach(t => { if (t.nodeType !== 3) return;
      const h = m.find(([n]) => t.data === n || t.data.startsWith(n + ' ')); if (h){ t.grfull = t.data; t.data = h[1] + t.data.slice(h[0].length); e.title = h[0]; } }));
    mj.querySelectorAll('.mjaward>b').forEach(e => { const t = e.firstChild; if (!t || t.nodeType !== 3) return; const s = m.reduce((a, [n, c]) => a.split(n).join(c), t.data); if (s !== t.data){ t.grfull = e.title = t.data; t.data = s; } });
  }
  function figures(mj){
    mj.querySelectorAll('.mjaward>small:last-child').forEach(e => { const m = e.textContent.match(/^(Up )?([+\u2212-]?[\d,.]+) (.+)$/); if (!m) return;
      const f = document.createElement('b'), u = document.createElement('span'); e.grfull = e.textContent; f.className = 'grfig'; f.textContent = m[2]; u.className = 'grunit'; u.textContent = m[1] ? m[3].replace(/^(\w+)/, '$1 up') : m[3]; e.replaceChildren(f, ' ', u); });
  }
  function uncolumns(){
    const mj = $('mj'); if (!mj || !mj.grorder || !mj.querySelector(':scope>.grl')) return;
    mj.querySelectorAll('.mjaward>small:last-child').forEach(e => { if (e.grfull) e.textContent = e.grfull; });
    const w = document.createTreeWalker(mj, 4); while (w.nextNode()) if (w.currentNode.grfull){ w.currentNode.data = w.currentNode.grfull; w.currentNode.parentNode.removeAttribute('title'); }
    const h = mj.querySelector('.mjhist'); if (h) h.removeAttribute('tabindex');
    mj.querySelectorAll('.tlbrow').forEach(r => r.style.removeProperty('--w'));
    mj.replaceChildren(...mj.grorder); mj.grorder = null;
  }

  function start(skin){
    on = skin; const p = pg(), v = $('viewhost');
    if (p === 'timetable' && skin === 'acid'){ const t = $('title'), f = () => { const n = t.textContent.trim(); root.style.setProperty('--nl', Math.max(8, Math.min(30, n.length))); root.style.setProperty('--nw', Math.min(20, Math.max(5, ...n.split(/\s+/).map(w => w.length)))); }; if (t){ watch(t, f, { childList:true, characterData:true, subtree:true }); f(); } }
    if (p === 'calendar' && skin === 'vector'){ watch($('mlabel'), month, { childList:true, characterData:true, subtree:true }); month(); }
    if (p === 'calendar' && skin === 'acid' && v){
      let rz = 0; const later = () => { clearTimeout(rz); rz = setTimeout(() => { if (on === 'acid') star(); }, 60); };
      watch(v, star); addEventListener('resize', later); offs.push(() => removeEventListener('resize', later), () => clearTimeout(rz)); star();
      if (window.ResizeObserver){ const ro = new ResizeObserver(later); ro.observe(document.body); offs.push(() => ro.disconnect()); }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
      offs.push(() => document.querySelectorAll('.ac-over').forEach(e => e.classList.remove('ac-over')));
    }
    if (p === 'revision'){ watch($('gamegrid'), bars, { childList:true, subtree:true }); bars(); offs.push(() => document.querySelectorAll('.trk-sub').forEach(e => e.style.removeProperty('--w'))); }
    if (p === 'mahjong'){ const mj = $('mj') || $('stage'); watch(mj, columns, { childList:true, subtree:!!mj && mj.id === 'stage' }); columns(); offs.push(uncolumns); }
  }
  function stop(){ on = ''; offs.splice(0).forEach(f => f()); P.forEach(p => root.style.removeProperty(p)); was = ''; }
  function look(){ const s = root.getAttribute('data-skin'), want = s === 'vector' || s === 'acid' ? s : ''; if (want !== on){ if (on) stop(); if (want) start(want); } }
  function go(){ addEventListener('tt:look', look); look(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once:true }); else go();
})();

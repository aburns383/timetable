/* Cybergrunge: its own script (theme.js skinJs), loaded the first time the theme is on. The sheet is printed by
   skins/grunge.css; this only fills in the figures a stylesheet cannot know, as custom properties on <html> that the
   stylesheet prints (in pseudo-elements, so none of it is the page's content):
     --gr-dl   the date under each plate's label                      06.12.26
     --gr-dk   Home's data block, the keys                            WK / 06/12 / 2026
     --gr-dv   and the values                                         B / SUN / 22:41
     --gr-nd   the date up the edge of Home's Now card                 06 12
     --gr-b1 … --gr-b5   the week's five days as bars: a day done is solid, today is red as far as the day has run
               (midnight to midnight), a day to come is an open bar
   The week's letter is read from the line the page itself writes under the greeting ("… · Week B"); with none there
   (a holiday, signed out) it is a dash. No requests: the time is rewritten once a minute. Without this
   script the sheet prints its own fixed figures instead. It watches html[data-skin] (tt:look) and takes all of it away
   again when another theme is picked.
   Some pages' posters have a part that has to know something, so it is made here (and taken away the same way):
     Calendar      .grdate, the date on the screen in the arm's wrist, and .grday, the day and the week of term
     Free periods  .grdial, the day your next free period falls in as a dial, with a hand that points to it (a period
                   pressed in the page's grid is pointed to instead), and .grnext, the same in words. They read what the
                   page has already loaded (its slots, mine, start, shift, openKey), after each time it draws its grid
     Theme finder  .greyes, a button over each eye: it opens the page's own preview of that theme
     Revision      --w on each subject of the study tracker: its share of this week's time, from what the tracker keeps on
                   this device (tt.study)
     Student finder  .grclear, the chip's eighth contact: it empties the search box
     Mahjong club  .grl and .grr, two columns the page's own parts are put into each time it draws its sheet (standings, adding
                   a player and the history; the rest), so that neither leaves a gap; and first names with an initial, the
                   whole name in the tip. Put back as they were when another theme is picked */
(() => {
  'use strict';
  const root = document.documentElement;
  const PROPS = ['--gr-dl', '--gr-dk', '--gr-dv', '--gr-nd', '--gr-b1', '--gr-b2', '--gr-b3', '--gr-b4', '--gr-b5'];
  const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const p2 = n => String(n).padStart(2, '0');
  const str = lines => '"' + lines.map(s => String(s).replace(/[^\w /.:\u2013-]/g, '')).join('\\A ') + '"';     // a CSS string, a line each
  let on = false, timer = 0, mo = null, made = [];
  const $ = id => document.getElementById(id), pg = () => root.getAttribute('data-pg');
  const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const add = (tag, cls, after, hide) => { const e = document.createElement(tag); e.className = cls; if (hide) e.setAttribute('aria-hidden', 'true'); after.after(e); made.push(e); return e; };
  const later = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

  /* ── Calendar ── */
  const brk = d => window.TT && TT.schoolBreak ? TT.schoolBreak(d) : null;
  function term(d){                                                     // "Term 4, week 9", or the holidays' name
    const b = brk(d); if (b) return b.name;
    let a = d, z = d, i = 0;
    while (i++ < 100 && !brk(later(a, -1))) a = later(a, -1);
    if (i > 100) return '';
    for (i = 0; i++ < 100 && !brk(z);) z = later(z, 1);
    const n = brk(z) ? ['Autumn', 'Winter', 'Spring', 'Summer'].indexOf(brk(z).name.split(' ')[0]) + 1 : 0, mon = x => later(x, -((x.getDay() + 6) % 7));
    return n ? 'Term ' + n + ', week ' + (Math.round((mon(d) - mon(a)) / 6048e5) + 1) : '';
  }
  function calendar(d){
    const head = document.querySelector('.wrap > .pagehead'); if (!head) return;
    const e = document.querySelector('.grdate') || add('div', 'grdate', head, true), w = document.querySelector('.grday') || add('div', 'grday', e, true);
    e.innerHTML = '<span><b>' + d.getDate() + '</b><em style="font-style:normal">' + DAYS[d.getDay()] + '<br>' + d.toLocaleString('en-AU', { month:'short' }).slice(0, 3) + '</em></span>';
    w.innerHTML = '<b>' + DAYN[d.getDay()] + '</b>' + term(d);
  }

  /* ── Free periods ── */
  const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const num = n => WORDS[n] || n, per = n => num(n) + ' free period' + (n === 1 ? '' : 's');
  const clock = m => (Math.floor(m / 60) + 11) % 12 + 1 + ':' + p2(m % 60) + (m < 720 ? 'am' : 'pm');
  const BELLS = [['1', 480, 530], ['2', 535, 585], ['3', 590, 645], ['4', 665, 715], ['5', 720, 775], ['6', 815, 870]];       // the drawing's own, until the page knows the day's
  const at = (a, r) => (r * Math.sin(a * Math.PI / 180)).toFixed(1) + ' ' + (-r * Math.cos(a * Math.PI / 180)).toFixed(1);
  function dial(){
    if (!on || pg() !== 'free') return;
    const head = document.querySelector('.wrap > .pagehead'), st = $('stat'); if (!head || !st) return;
    const next = document.querySelector('.grnext') || add('div', 'grnext', st, false), box = document.querySelector('.grdial') || add('div', 'grdial', head, true);
    let segs = BELLS.map(([p, a, b]) => ({ p, a, b, free:false })), aim = null, big = '', small = '';
    try {
      if (slots && mine.length){                                        // the page's own (free.html)
        const now = new Date(), min = now.getHours() * 60 + now.getMinutes(), taken = (d, p) => mine.some(e => e.key === d + '|' + p);
        const of = d => [...slots[d]].map(([p, t]) => ({ p, a:t.start, b:t.end, free:!taken(d, p) }));
        let day = null, when = '';
        const [kd, kp] = String(openKey || '').split('|');
        if (kd && slots[kd]){ day = kd; aim = of(kd).find(s => s.p === kp) || null; when = DAYN[dayIndex(kd) + 1] + ', week ' + kd.slice(-1).toUpperCase(); }
        for (let i = 0; i < 42 && !day; i++){
          const d = later(now, i), cd = cycleDay(d, start, shift);
          if (!cd || d.getFullYear() !== now.getFullYear() || brk(d)) continue;
          const f = of(cd).find(s => s.free && !(i === 0 && s.b != null && s.b <= min));
          if (f){ day = cd; aim = f; when = i === 0 ? 'today' : i === 1 ? 'tomorrow' : 'on ' + DAYN[d.getDay()] + (i > 6 ? ' ' + d.getDate() + ' ' + d.toLocaleString('en-AU', { month:'long' }) : ''); if (i === 0 && f.a != null && f.a <= min) when = 'now'; }
        }
        const all = CYCLE_DAYS.reduce((n, d) => n + of(d).filter(s => s.free).length, 0);
        if (day){
          segs = of(day);
          const n = segs.filter(s => s.free).length, t = aim && aim.a != null;
          big = openKey ? 'Period ' + aim.p + ', ' + when : when === 'now' ? 'Free now, period ' + aim.p + (t ? ', until ' + clock(aim.b) : '') : 'Period ' + aim.p + ' ' + when + (t ? ', from ' + clock(aim.a) : '');
          small = 'You have ' + per(n) + ' ' + (when === 'today' || when === 'now' ? 'today' : 'that day') + ' and ' + num(all) + ' this fortnight.';
        } else { segs = of(CYCLE_DAYS[0]); big = all ? 'No more this year' : 'No free periods'; small = all ? 'You have ' + per(all) + ' a fortnight.' : 'You have a class in every period.'; }
      }
    } catch {}
    if (segs.some(s => s.a == null)) segs.forEach((s, i) => { s.a = i * 60; s.b = i * 60 + 55; });
    const m0 = Math.min(...segs.map(s => s.a)), m1 = Math.max(...segs.map(s => s.b)), an = m => -58 + (m - m0) * 116 / (m1 - m0), R = 506, r = 388;
    let h = '', tk = '';
    segs.forEach((s, i) => {
      const arc = (a, b, c) => '<path class="' + c + '" d="M' + at(a, R) + 'A' + R + ' ' + R + ' 0 0 1 ' + at(b, R) + 'L' + at(b, r) + 'A' + r + ' ' + r + ' 0 0 0 ' + at(a, r) + 'Z"/>', a = an(s.a), b = an(s.b), [x, y] = at((a + b) / 2, 446).split(' ');
      if (i && s.a - segs[i - 1].b > 5) h += arc(an(segs[i - 1].b), a, '');             // recess, lunch
      h += arc(i && s.a - segs[i - 1].b <= 5 ? an(segs[i - 1].b) : a, b, s.free ? 'fr' : 'bz') + '<text class="' + (s.free ? 'frn' : '') + '" x="' + x + '" y="' + y + '" transform="rotate(' + ((a + b) / 2).toFixed(1) + ' ' + x + ' ' + y + ')">' + esc(s.p) + '</text>';
    });
    for (let m = Math.ceil(m0 / 5) * 5; m <= m1; m += 5) tk += 'M' + at(an(m), R + 6) + 'L' + at(an(m), R + (m % 60 ? 14 : 24));
    if (!box.firstChild) box.innerHTML = '<svg viewBox="-462 -535 924 560"></svg><i></i><i class="h"></i>';
    box.firstChild.innerHTML = h + '<path class="tk" d="' + tk + '"/>';
    box.lastChild.style.transform = 'rotate(' + ((aim && aim.a != null ? an((aim.a + aim.b) / 2) : 0) - 10.7).toFixed(1) + 'deg)';      // (at rest the fingertip is 10.7 degrees right of the wrist's pin)
    const html = big ? '<h2>' + esc(big) + '</h2><p>' + esc(small) + '</p>' : '';
    if (next.innerHTML !== html) next.innerHTML = html;
  }

  /* ── the Theme finder ── */
  const EYES = [['vapor', 'Vaporwave'], ['dorfic', 'DORFic'], ['aero', 'Frutiger Aero'], ['bauhaus', 'Bauhaus'], ['xp', 'Windows XP'], ['eco', 'Frutiger Eco'], ['grunge', 'Cybergrunge'], ['acid', 'Acid Graphix'], ['plain', 'Plain']];
  function eyes(){
    const head = document.querySelector('.wrap > .pagehead'); if (!head || document.querySelector('.greyes') || !(window.TT && TT.themePreview)) return;
    const e = add('div', 'greyes', head, false); e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Nine of the themes');
    e.innerHTML = EYES.map(([id, n], i) => '<button type="button" data-id="' + id + '" style="--n:' + i + '"' + (id === 'grunge' ? ' aria-current="true"' : '') + '><span>' + n + '</span></button>').join('');
    e.onclick = ev => { const b = ev.target.closest('button'); if (b) TT.themePreview(b.dataset.id, EYES.map(x => x[0])); };
  }

  /* ── Revision: this week's time, subject by subject (the longest is the whole width, or an hour if that's more) ── */
  function bars(){
    if (!on || pg() !== 'revision') return;
    const rows = document.querySelectorAll('.trk-sub'); if (!rows.length) return;
    let log = {}; try { log = (TT.get('tt.study', null) || {}).l || {}; } catch {}
    const d = new Date(), sum = {};
    for (let i = (d.getDay() + 6) % 7; i >= 0; i--){ const x = later(d, -i), day = log[x.getFullYear() * 10000 + (x.getMonth() + 1) * 100 + x.getDate()] || {}; for (const s in day) sum[s] = (sum[s] || 0) + (+day[s] || 0); }
    const top = Math.max(3600, ...Object.values(sum));
    rows.forEach(e => e.style.setProperty('--w', Math.round(100 * (sum[e.dataset.s] || 0) / top) + '%'));
  }

  /* ── the Student finder ── */
  function clearer(){
    const years = $('years'), q = $('q'); if (!years || !years.firstChild || !q || document.querySelector('.grclear')) return;
    const b = add('button', 'grclear', years, false); b.type = 'button'; b.textContent = 'Clear';
    b.onclick = () => { q.value = ''; q.dispatchEvent(new Event('input', { bubbles:true })); q.focus(); };
  }

  /* ── Mahjong club ── */
  function columns(){
    const mj = $('mj'); if (!mj || mj.querySelector(':scope>.grl') || mj.querySelector('.mjs')) return;
    const all = [...mj.childNodes], L = document.createElement('div'), R = document.createElement('div'), at = all.findIndex(n => n.nodeType === 1 && n.matches('.mjh')), log = all.findIndex(n => n.nodeType === 1 && n.matches('.mjhist'));
    L.className = 'grl'; R.className = 'grr'; mj.grorder = all;
    const stand = document.createElement('div'), hist = document.createElement('div'), how = document.querySelector('#stage>.row .how'); stand.className = 'grstand'; hist.className = 'grhist';
    all.forEach((n, i) => { const e = n.nodeType === 1 ? n : null;
      if (log > 0 && (i === log || i === log - 1)) hist.append(n);
      else if (at < 0 || i < at || !e || e.matches('.tlbrow') || i === at || e.matches('.mjadd') || (e.matches('.how') && i === at + 1)) stand.append(n);
      else R.append(n); });
    if (at >= 0 && how){ const c = how.cloneNode(true); c.classList.add('grhow'); const a = stand.querySelector('.mjadd'); if (a) a.before(c); else stand.append(c); }
    L.append(stand); if (hist.childNodes.length){ hist.querySelector('.mjhist').tabIndex = 0; L.append(hist); }
    mj.append(L, R); names(mj); figures(mj);
  }
  function names(mj){                                                   // "Alex Burns" as "Alex B", unless two would read the same
    const full = [...new Set([...mj.querySelectorAll('.grstand .tlbrow:not(.tlbhd) .nm')].map(e => e.textContent.trim()))], cut = n => { const w = n.split(/\s+/); return w.length > 1 ? w[0] + ' ' + w[w.length - 1][0].toUpperCase() : n; };
    const m = full.map(n => [n, cut(n)]).filter(([n, s]) => s !== n && full.filter(o => cut(o) === s).length === 1).sort((a, b) => b[0].length - a[0].length); if (!m.length) return;
    mj.querySelectorAll('.grstand .nm,.mjhist .nm span,.mjround label span').forEach(e => [...e.childNodes].forEach(t => { if (t.nodeType !== 3) return;
      const h = m.find(([n]) => t.data === n || t.data.startsWith(n + ' ')); if (h){ t.grfull = t.data; t.data = h[1] + t.data.slice(h[0].length); e.title = h[0]; } }));
    mj.querySelectorAll('.mjaward>b').forEach(e => { const t = e.firstChild; if (!t || t.nodeType !== 3) return; const s = m.reduce((a, [n, c]) => a.split(n).join(c), t.data); if (s !== t.data){ t.grfull = e.title = t.data; t.data = s; } });
  }
  /* an award as a ticket, as the games have: its figure large, what it counts beside it ("Up 17 places, last 5 games": 17, places up, last 5 games) */
  function figures(mj){
    mj.querySelectorAll('.mjaward>small:last-child').forEach(e => { const m = e.textContent.match(/^(Up )?([+\u2212-]?[\d,.]+) (.+)$/); if (!m) return;
      const f = document.createElement('b'), u = document.createElement('span'); e.grfull = e.textContent; f.className = 'grfig'; f.textContent = m[2]; u.className = 'grunit'; u.textContent = m[1] ? m[3].replace(/^(\w+)/, '$1 up') : m[3]; e.replaceChildren(f, ' ', u); });
  }
  function uncolumns(){
    const mj = $('mj'); if (!mj || !mj.grorder || !mj.querySelector(':scope>.grl')) return;
    mj.querySelectorAll('.mjaward>small:last-child').forEach(e => { if (e.grfull) e.textContent = e.grfull; });
    const w = document.createTreeWalker(mj, 4); while (w.nextNode()) if (w.currentNode.grfull){ w.currentNode.data = w.currentNode.grfull; w.currentNode.parentNode.removeAttribute('title'); }
    const h = mj.querySelector('.mjhist'); if (h) h.removeAttribute('tabindex');
    mj.replaceChildren(...mj.grorder); mj.grorder = null;
  }
  function paint(){
    if (!on) return;
    const d = new Date(), st = root.style;
    st.setProperty('--gr-dl', str(['', p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.' + p2(d.getFullYear() % 100)]));
    if (pg() === 'calendar') calendar(d);
    if (pg() === 'free') dial();
    if (pg() === 'themes') eyes();
    if (pg() === 'revision') bars();
    if (pg() === 'finder') clearer();
    if (pg() === 'mahjong') columns();
    if (pg() !== 'home') return;
    const sub = document.getElementById('hubsub');
    const wk = sub ? /\bWeek\s+([A-Z])\b/.exec(sub.dataset.full || sub.textContent || '') : null;
    st.setProperty('--gr-dk', str(['WK', p2(d.getDate()) + '/' + p2(d.getMonth() + 1), d.getFullYear()]));
    st.setProperty('--gr-dv', str([wk ? wk[1] : '\u2013', DAYS[d.getDay()], p2(d.getHours()) + ':' + p2(d.getMinutes())]));
    st.setProperty('--gr-nd', str([p2(d.getDate()) + ' ' + p2(d.getMonth() + 1)]));
    const day = d.getDay(), run = Math.round((d.getHours() * 60 + d.getMinutes()) / 14.4);            // Monday is 1; today, in hundredths
    for (let i = 1; i <= 5; i++){
      st.setProperty('--gr-b' + i,
        day === 6 || (day >= 1 && i < day) ? 'linear-gradient(var(--text),var(--text))'
        : i === day ? 'linear-gradient(90deg,var(--gr-red) 0 ' + run + '%,transparent ' + run + '%)'
        : 'linear-gradient(var(--text) 0 1px,transparent 1px calc(100% - 1px),var(--text) calc(100% - 1px))');
    }
  }
  function tick(){ clearTimeout(timer); if (!on) return; paint(); timer = setTimeout(tick, 60000 - Date.now() % 60000 + 50); }
  function start(){
    on = true;
    const sub = $('hubsub'), grid = pg() === 'free' ? $('grid') : null;      // the page writes the week in after its data arrives (Free periods: draws its grid)
    if (grid && window.MutationObserver){ mo = new MutationObserver(dial); mo.observe(grid, { childList:true }); }
    const trk = pg() === 'revision' ? $('gamegrid') : null;
    if (trk && window.MutationObserver){ mo = new MutationObserver(bars); mo.observe(trk, { childList:true, subtree:true }); }
    if (sub && window.MutationObserver){ mo = new MutationObserver(paint); mo.observe(sub, { childList:true, characterData:true, subtree:true, attributes:true, attributeFilter:['data-full'] }); }
    const mj = pg() === 'mahjong' ? $('mj') || $('stage') : null;
    if (mj && window.MutationObserver){ mo = new MutationObserver(columns); mo.observe(mj, { childList:true, subtree:mj.id === 'stage' }); }
    tick();
  }
  function stop(){
    on = false; clearTimeout(timer); if (mo){ mo.disconnect(); mo = null; }
    PROPS.forEach(p => root.style.removeProperty(p));
    made.forEach(e => e.remove()); made = []; uncolumns();
    document.querySelectorAll('.trk-sub').forEach(e => e.style.removeProperty('--w'));
  }
  function look(){
    const want = root.getAttribute('data-skin') === 'grunge';
    if (want === on) return;
    if (want) start(); else stop();
  }
  function go(){ addEventListener('tt:look', look); look(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once:true }); else go();
})();

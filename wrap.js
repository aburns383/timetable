/* MSC Unofficial 2026: the story player (the owner, December 2026). One figure at a time on a card, with Back, Next and
   Skip (arrow keys too) and no timers. home.html plays the school's year in the poll's place (or in a box on Cyberpunk and
   XP); the Mahjong club's page plays the club's own in a box. A slide is { h: html, intro?, ask? }. refresh() rebuilds the slide in place, without playing its entrance again (after a guess). Motion is small (a fade
   with a short rise, counters, bars, a ring and dots filling) and off with Reduced motion or the system setting. */
window.MSCWrap = (() => {
  const R = document.documentElement;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const n = v => Number(v).toLocaleString('en-AU');
  const ord = k => { const s = ['th', 'st', 'nd', 'rd'], v = k % 100; return k + (s[(v - 20) % 10] || s[v] || s[0]); };
  const pl = (k, w) => n(k) + ' ' + w + (k === 1 ? '' : 's');
  const sgn = v => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + n(Math.abs(v));
  const reduced = () => R.getAttribute('data-motion') === 'reduced' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const sr = v => '<span class="yrsr">' + esc(v) + '</span>';
  /* a number that counts up (the real figure is there for a screen reader, and with Reduced motion) */
  const cnt = (v, plus) => { const pre = v < 0 ? '\u2212' : plus && v > 0 ? '+' : ''; return '<span class="yrnum" aria-hidden="true" data-to="' + Math.abs(Number(v)) + '" data-pre="' + pre + '">' + pre + n(Math.abs(v)) + '</span>' + sr(pre + n(Math.abs(v))); };
  const lines = a => '<ul class="yrlines">' + a.map(x => '<li>' + x + '</li>').join('') + '</ul>';
  const ring = p => '<svg class="yrring" viewBox="0 0 100 100" aria-hidden="true"><circle class="yrrt" cx="50" cy="50" r="42"/><circle class="yrrf" cx="50" cy="50" r="42" pathLength="100" style="--p:' + Math.max(1, Math.min(100, p)) + '"/></svg>';
  const dots = p => '<div class="yrdots" aria-hidden="true">' + Array.from({ length:50 }, (_, i) => '<i' + (i < Math.round(p / 2) ? ' class="on"' : '') + ' style="--d:' + i * 16 + 'ms"></i>').join('') + '</div>';
  const slide = (h, extra) => Object.assign({ h }, extra || {});
  const H = { esc, n, ord, pl, sgn, sr, cnt, lines, ring, dots, slide };

  /* a box for the story (created once): Cyberpunk and XP lay Home out as a poster and as windows, and the club's page has no spare place */
  function dialog(id, title){
    let d = document.getElementById(id); if (d) return d;
    d = document.createElement('dialog'); d.className = 'newsdlg yrdlg'; d.id = id; d.setAttribute('aria-labelledby', id + 'h');
    d.innerHTML = '<div class="newshead"><h2 id="' + id + 'h">' + esc(title) + '</h2><button type="button" class="btn icon" aria-label="Close"><span data-icon="x"></span></button></div><div class="yrdlgbody"></div>';
    document.body.appendChild(d);
    d.querySelector('.newshead button').onclick = () => d.close();
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    if (window.Icon && Icon.fill) Icon.fill(d);
    return d;
  }

  function counts(stage){
    stage.querySelectorAll('.yrnum').forEach(el => {
      const to = Number(el.dataset.to), pre = el.dataset.pre || ''; if (!(to > 0) || reduced()) return;
      const t = performance.now(); el.textContent = pre + '0';
      (function step(now){ const k = Math.min(1, (now - t) / 900); el.textContent = pre + n(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); })(t);
    });
  }

  /* o: { host, label, inPage, slides(): [slide], onClick(button, ctl), onEnd() } */
  function play(o){
    const host = o.host; let S = o.slides(), at = 0;
    host.innerHTML = '<div class="yrcard' + (o.inPage ? ' pcard' : '') + '"><div class="phead"><span class="pchip yrchip0">' + esc(o.label) + '</span><span class="yrsegs" aria-hidden="true"></span>' +
      '<button type="button" class="plink yrskip">Skip</button></div><div class="yrstage" aria-live="polite" tabindex="-1"></div>' +
      '<div class="yrctl"><button type="button" class="btn yrback">Back</button><button type="button" class="btn primary yrnext">Start</button></div></div>';
    const q = s => host.querySelector(s);
    function render(still){
      const stage = q('.yrstage'), sl = S[at]; if (!sl) return;
      const last = at === S.length - 1;
      stage.className = 'yrstage'; stage.innerHTML = sl.h;
      [...stage.children].forEach((c, i) => c.style.setProperty('--i', i));
      stage.querySelectorAll('.yrlines li').forEach((li, k) => li.style.setProperty('--j', k));
      q('.yrsegs').innerHTML = S.map((_, i) => '<i class="yrseg' + (i <= at ? ' on' : '') + '"></i>').join('');
      q('.yrback').hidden = at === 0; q('.yrskip').hidden = last;
      q('.yrnext').textContent = sl.intro ? 'Start' : last ? 'Done' : sl.ask ? 'Skip this' : 'Next';
      if (still){ stage.classList.add('go', 'still'); return; }
      if (reduced()){ stage.classList.add('go'); return; }
      requestAnimationFrame(() => requestAnimationFrame(() => { stage.classList.add('go'); counts(stage); }));
    }
    function go(k){
      k = Math.max(0, Math.min(S.length - 1, k)); if (k === at) return;
      if (reduced()){ at = k; render(); return; }
      q('.yrstage').classList.add('yrout'); setTimeout(() => { at = k; render(); }, 200);
    }
    const ctl = { rebuild(){ S = o.slides(); at = Math.min(at, S.length - 1); render(); }, refresh(){ S = o.slides(); at = Math.min(at, S.length - 1); render(true); }, restart(){ S = o.slides(); at = 0; render(); }, end(){ host.onclick = host.onkeydown = null; if (o.onEnd) o.onEnd(); } };
    host.onclick = e => {
      const b = e.target.closest && e.target.closest('button'); if (!b || !host.contains(b)) return;
      if (b.classList.contains('yrnext')){ if (at === S.length - 1) ctl.end(); else go(at + 1); }
      else if (b.classList.contains('yrback')) go(at - 1);
      else if (b.classList.contains('yrskip')) ctl.end();
      else if (o.onClick) o.onClick(b, ctl);
    };
    host.onkeydown = e => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target.matches && e.target.matches('input,textarea,select'))) return;
      if (e.key === 'ArrowRight'){ e.preventDefault(); if (at < S.length - 1) go(at + 1); }
      else if (e.key === 'ArrowLeft'){ e.preventDefault(); go(at - 1); }
    };
    render();
    return ctl;
  }
  return { H, play, dialog, reduced };
})();

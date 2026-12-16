/* Someone's card, opened from their name anywhere on the site (the owner, 15 December 2026).
   Anything with data-card="<handle>" (the part of their address before the @, which is what the forum and the boards already carry) opens it.
   The card comes from /api/prefs?card&who=<handle>, which answers with the same card Networking lists (so what a person has hidden stays hidden), one
   at a time when a name is pressed and kept for a few minutes. Needs theme.js (TT.api); loads faces.js, accounts.js and badge.js itself.
     CARDV.attr(handle)       ' data-card="…" role="button" tabindex="0"' for a name that should open it
     CARDV.open(handle, name) opens it (name: what to show while it loads) */
window.CARDV = (() => {
  const KEY = /^[a-z0-9._'-]{1,60}$/;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const LOOKING = { __proto__:null, friends:'friends', connections:'connections', study:'study partners', tutor:'a tutor', tutoring:'people to tutor', games:'people to play games with', team:'teammates' };
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1), andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const isHttps = u => /^https:\/\/[^\s"'<>]+$/i.test(u || ''), isPic = u => isHttps(u) || /^\/api\/prefs\?pic=[\w.-]+$/.test(u || '');
  const COL = /^#[0-9a-f]{6}$/i;
  const loaded = {};
  const need = (file, has) => window[has] ? Promise.resolve() : loaded[file] || (loaded[file] = new Promise(yes => {
    const s = document.createElement('script'); s.src = file + '?v=' + ((window.TT && TT.ASSET_V) || ''); s.onload = yes; s.onerror = () => { delete loaded[file]; yes(); }; document.head.appendChild(s); }));
  const seen = new Map();                                                        // handle → { at, card | null }
  let dlg = null, token = 0;

  const attr = k => KEY.test(k || '') ? ' data-card="' + esc(k) + '" role="button" tabindex="0"' : '';
  const year = c => { const y = c.grad ? 12 - (c.grad - new Date().getFullYear()) : 0; return y >= 7 && y <= 12 ? y : 0; };
  const age = bd => { const [y, m, d] = bd.split('-').map(Number), n = new Date(); return n.getFullYear() - y - (n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d) ? 1 : 0); };
  const face = c => {
    const pic = isPic(c.pfp) ? c.pfp : '', made = window.FACE ? window.FACE(c.email, c.colour) : '', u = pic || made;
    return '<span class="fav ' + (pic ? 'pic' : 'gen') + '" aria-hidden="true" style="--cc:' + (COL.test(c.colour || '') ? c.colour : 'var(--accent)') + '"' + (made ? ' data-made="' + esc(made) + '"' : '') + '>' +
      (u ? '<img src="' + esc(u) + '" alt="" referrerpolicy="no-referrer">' : esc(String(c.name || '?').charAt(0).toUpperCase())) + '</span>';
  };
  const mineKey = () => { try { return JSON.parse(localStorage.getItem('tt.creds') || 'null'); } catch { return null; } };

  function build(c, handle){
    const mine = !!(mineKey() && String(mineKey().email || '').toLowerCase() === String(c.email || '').toLowerCase()), y = year(c);
    const looking = (Array.isArray(c.looking) ? c.looking : []).filter(k => LOOKING[k]).map(k => LOOKING[k]);
    const ints = (Array.isArray(c.interests) ? c.interests : []).map(String).join(', ');
    const bd = /^\d{4}-\d{2}-\d{2}$/.test(c.birthday || '') ? (+c.birthday.slice(8)) + ' ' + MONTHS[+c.birthday.slice(5, 7) - 1] + ', age ' + age(c.birthday) : '';
    const facts = [['Looking for', looking.length ? cap(andList(looking)) : ''], ['Interests', ints], ['Birthday', bd], ['Email', c.email]].filter(f => f[1]).map(f => '<dt>' + f[0] + '</dt><dd>' + esc(f[1]) + '</dd>');
    const A = window.ACCOUNTS, accs = A ? Object.entries(A.kinds).map(([k, a]) => [k, a, c.accounts && (A.show(k, c.accounts[k]) || (k === 'phone' && c.accounts.phone === true && {}))]).filter(x => x[2]).map(([k, a, s]) => {
      const says = a.name + (s.text ? ': ' + s.text : ''), more = ' data-says="' + esc(says) + '" aria-label="' + esc(says) + '">' + A.icon(k);
      return s.href ? '<a class="acc" href="' + esc(s.href) + '"' + (k === 'phone' ? '' : ' target="_blank" rel="noopener noreferrer nofollow"') + more + '</a>' : '<button type="button" class="acc" ' + (s.text ? 'data-take="' + esc(s.text) + '"' : 'data-phone') + more + '</button>'; }).join('') : '';
    const wears = (c.badges || []).includes('2026') && window.BADGE;
    const sharing = window.TT && TT.get ? TT.get('msc.sharing', null) === true : false;
    const everyone = !!(window.TT && TT.schoolSigned && TT.schoolSigned());      // the school's own sign-in: everyone's timetable is open
    const nm = c.name || handle;
    dlg.querySelector('.ptop').innerHTML = face(c) + '<div><h2 id="cvnm">' + esc(nm) + '</h2>' + (y ? '<span>Year ' + esc(y) + (c.grad ? ', class of ' + esc(c.grad) : '') + '</span>' : '') +
      (wears ? '<p class="pbdg">' + BADGE.mini(c.badgeStyle, nm, 26) + '</p>' : '') + '</div>';
    dlg.querySelector('.pbody').innerHTML = (c.about ? '<p>' + esc(c.about) + '</p>' : c.bare ? '<p class="cnote">' + (mine ? 'You haven’t made a card yet.' : 'No card yet.') + '</p>' : '') +
      (accs ? '<div class="paccs">' + accs + '<span class="accnow" role="status"></span></div>' : '') + (facts.length ? '<dl class="pfacts">' + facts.join('') + '</dl>' : '') +
      '<div class="pbtns">' + (mine ? '<a class="btn primary" href="finder.html?edit">' + (c.bare ? 'Set up your card' : 'Edit your card') + '</a>'
        : (everyone || (c.shares && sharing) ? '<a class="btn primary" href="./?user=' + esc(encodeURIComponent(handle)) + '">Open timetable</a>' : '') +
          '<a class="btn" href="mailto:' + esc(c.email) + '">Email</a><button type="button" class="btn" data-copy="' + esc(c.email) + '">Copy email</button>' +
          (c.shares && !sharing && !everyone ? '<small>To open it you have to share yours first.</small>' : '')) + '</div><p class="cerr" id="cverr" role="alert"></p>';
    dlg.querySelectorAll('.fav img').forEach(i => i.addEventListener('error', () => { const f = i.closest('.fav'), m = f.dataset.made; if (m && i.getAttribute('src') !== m) i.src = m; else i.remove(); }));
    dlg.dataset.email = c.email;
  }
  function frame(){
    if (dlg) return dlg;
    dlg = document.createElement('dialog'); dlg.className = 'newsdlg'; dlg.id = 'cvdlg'; dlg.setAttribute('aria-labelledby', 'cvnm');
    dlg.innerHTML = '<div class="newshead"><div class="ptop"></div><button type="button" class="btn icon" data-x aria-label="Close"></button></div><div class="pbody"></div>';
    const x = dlg.querySelector('[data-x]'); x.innerHTML = window.Icon && Icon.svg ? Icon.svg('x') : '×';
    document.body.appendChild(dlg);
    x.onclick = () => dlg.close();
    dlg.addEventListener('mousedown', e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      const now = dlg.querySelector('.accnow');
      if (b.dataset.copy){ const was = b.textContent; try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Press Ctrl+C'; } setTimeout(() => { b.textContent = was; }, 1400); return; }
      if (b.dataset.take){ let did = ' copied'; try { await navigator.clipboard.writeText(b.dataset.take); } catch { did = ''; } if (now){ now.dataset.kept = 1; now.textContent = b.dataset.take + did; } return; }
      if ('phone' in b.dataset){
        b.disabled = true;
        try { const h = dlg.dataset.email; const s = ACCOUNTS.show('phone', (await TT.api('/api/prefs', { params:{ card:'', phone:h } })).phone); if (s && now){ now.dataset.kept = 1; now.innerHTML = '<a href="' + esc(s.href) + '">' + esc(s.text) + '</a>'; } }
        catch (err) { const p = dlg.querySelector('#cverr'); if (p) p.textContent = err.message; }
        b.disabled = false;
      }
    });
    for (const ev of ['pointerover', 'focusin']) dlg.addEventListener(ev, e => { const b = e.target.closest('.acc'), now = dlg.querySelector('.accnow'); if (b && now && now.dataset.from !== b.dataset.says){ now.dataset.from = b.dataset.says; now.textContent = b.dataset.says; } });
    return dlg;
  }
  async function open(handle, name){
    handle = String(handle || '').toLowerCase(); if (!KEY.test(handle)) return;
    if (!(window.TT && TT.api)) return;
    const me = mineKey(); if (!me || !me.email) return;                          // signed out: nothing to show
    const my = ++token, d = frame();
    d.querySelector('.ptop').innerHTML = '<div><h2 id="cvnm">' + esc(name || handle) + '</h2></div>';
    d.querySelector('.pbody').innerHTML = '<p class="cnote" role="status">Loading…</p>';
    if (!d.open) d.showModal();
    try {
      let hit = seen.get(handle);
      if (!hit || Date.now() - hit.at > 300e3){
        let card = null;
        try { card = (await TT.api('/api/prefs', { params:{ card:'', who:handle } })).card || null; }
        catch (e) { if (!/No card/i.test(e && e.message || '')) throw e; }
        hit = { at: Date.now(), card }; seen.set(handle, hit);
      }
      await Promise.all([need('faces.js', 'FACE'), need('accounts.js', 'ACCOUNTS'), need('badge.js', 'BADGE')]);
      if (my !== token || !d.open) return;
      if (!hit.card){ d.querySelector('.pbody').innerHTML = '<p class="cnote">No card to show.</p>'; return; }
      build(hit.card, handle);
    } catch (e) { if (my === token && d.open) d.querySelector('.pbody').innerHTML = '<p class="cerr" role="alert">' + esc((e && e.message) || 'Couldn’t open that card.') + '</p>'; }
  }
  /* a name pressed, or Enter / Space on it */
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-card]'); if (!t || e.target.closest('.bdgm')) return; e.preventDefault(); e.stopPropagation(); open(t.dataset.card, t.dataset.cardname || t.textContent.trim()); }, true);
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const t = e.target; if (!t || !t.matches || !t.matches('[data-card][role="button"]')) return; e.preventDefault(); open(t.dataset.card, t.textContent.trim()); });
  return { attr, open };
})();

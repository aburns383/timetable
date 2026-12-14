/* The new site's shared bits for calendar.html and networking.html: light or
   dark (Settings → Dark mode), the main site's login (tt.creds), your picture
   (site.pfp), your subjects from the saved timetable (tt.cache), and a fetch
   helper for the API. index.html keeps its own copy of these. Load it in <head>. */
(function(){
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  function paintMode(){
    const m = get('site.mode', 'auto');
    document.documentElement.dataset.mode = m === 'light' || m === 'dark' ? m : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  paintMode();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintMode);
  addEventListener('storage', e => { if (e.key === 'site.mode') paintMode(); if (e.key === 'tt.creds') location.reload(); });

  const creds = get('tt.creds', null);
  const signedIn = !!(creds && creds.email && creds.password);
  const email = signedIn ? creds.email : '';
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const titleCase = s => String(s).split(/[-\s]+/).filter(Boolean).map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ');
  function nameFromEmail(e){
    const parts = String(e || '').split('@')[0].split('.');
    if (!parts[0]) return '';
    return parts.length < 2 ? titleCase(parts[0]) : titleCase(parts[0]) + ' ' + titleCase(parts[1].replace(/\d+$/, ''));
  }
  const pfp = () => { const u = get('site.pfp', ''); return typeof u === 'string' && /^(https:\/\/\S+|\/api\/prefs\?pic=[\w.-]+)$/i.test(u) ? u : ''; };
  /* a round picture: the image, or the one that's made for them (/faces.js), or the first letter of the name */
  const avatar = (url, name, cls = 'av', who = '', colour = '') => !url && who && window.FACE ? `<span class="${cls} gen">${FACE.img(who, colour)}</span>` :
    `<span class="${cls}">${url ? `<img src="${esc(url)}" alt="" referrerpolicy="no-referrer" data-i="${esc((name || '?').charAt(0).toUpperCase())}" data-who="${esc(who)}" data-lead="${esc(colour)}">` : esc((name || '?').charAt(0).toUpperCase())}</span>`;
  /* a picture that won't load: the made one, or their letter */
  document.addEventListener('error', e => { const t = e.target; if (t.tagName !== 'IMG' || !t.dataset.i) return; const who = t.dataset.who; t.dataset.who = ''; if (who && window.FACE) t.src = FACE(who, t.dataset.lead); else t.replaceWith(document.createTextNode(t.dataset.i)); }, true);

  /* the API, with the login the main site keeps */
  async function call(path, { query, body, method } = {}){
    const headers = { Accept:'application/json' };
    if (signedIn){ headers['X-School-Email'] = creds.email; headers['X-School-Password'] = creds.password; }
    if (body) headers['Content-Type'] = 'application/json';
    let res;
    try { res = await fetch(path + (query ? '?' + new URLSearchParams(query) : ''),
      { method: method || (body ? 'POST' : 'GET'), headers, body: body ? JSON.stringify(body) : undefined, cache:'no-store' }); }
    catch { throw new Error('Couldn’t reach the server. Check your connection.'); }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new Error((data && data.error) || 'The server couldn’t be reached (' + res.status + ').');
    return data;
  }

  /* your subjects and cycle, from the timetable saved on this device */
  const pick = (o, keys) => {
    if (o == null || typeof o !== 'object') return undefined;
    const lower = {}; for (const k of Object.keys(o)) lower[k.toLowerCase()] = o[k];
    for (const k of keys){ const v = lower[k.toLowerCase()]; if (v !== undefined && v !== null && v !== '') return v; }
  };
  const asArray = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v).find(Array.isArray) || [] : []);
  function cleanSubject(name, code){
    const original = String(name || '').trim();
    let s = original.replace(/\s*[-–—,]?\s*\b(yr|year)\s*\.?\s*\d{1,2}\b\s*$/i, '');
    const keepsAWord = v => /[A-Za-z]{3,}/.test(v);
    const noCode = s.replace(/^\d{1,2}\s*[A-Za-z]{2,}[A-Za-z0-9]*(?:\s+[A-Za-z]?\d{1,2})?\s+(?=\S)/, '');
    if (noCode !== s && keepsAWord(noCode)) s = noCode;
    if (code){ const c = String(code).trim(); if (c && s.toLowerCase().startsWith(c.toLowerCase())){ const rest = s.slice(c.length); if (keepsAWord(rest)) s = rest; } }
    s = s.replace(/^[\s:\-–—]+/, '').replace(/\s{2,}/g, ' ').trim();
    return s || original || 'Class';
  }
  const cache = get('tt.cache', null);
  const payload = cache && cache.payload && (cache.email || '') === (email || get('tt.email', '') || '') ? cache.payload : (cache && cache.payload) || null;
  const courseKey = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const courses = (() => {
    const m = new Map();
    for (const r of asArray(payload && payload.timetable)){
      const period = String(pick(r, ['Period','period','PeriodNumber','periodNumber']) || '').toLowerCase();
      if (/recess|lunch|assembly|^r$|^l\d*$/.test(period)) continue;
      const raw = String(pick(r, ['CourseName','courseName','SubjectName','Subject','subjectName','subject','Description','description','ClassName','className']) || '').trim();
      if (raw && !m.has(courseKey(raw))) m.set(courseKey(raw), cleanSubject(raw, pick(r, ['ClassCode','classCode','Code','code'])));
    }
    return [...m].map(([key, subject]) => ({ key, subject })).sort((a, b) => a.subject.localeCompare(b.subject));
  })();
  const sd = payload && payload.startDate;
  const cycleStart = (s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; })
    (typeof sd === 'string' ? sd : pick(sd || {}, ['startDate','StartDate','date','Date']));

  /* subject colours: Settings → Subject colours, else one pastel per faculty (as index.html) */
  const CAT = {
    light:{ math:'#FFA9A6', english:'#FEFB99', technology:'#FFD5F4', music:'#E0C0F4', science:'#A4FEFF', hsie:'#D7CDB3', languages:'#F2884B', va:'#FFADFF' },
    dark: { math:'#FF8582', english:'#FFF06A', technology:'#FF9BDD', music:'#CFA8F4', science:'#76F0F2', hsie:'#D8C99F', languages:'#FF9B63', va:'#E56BE5' }
  };
  function categoryFor(name){
    const n = String(name || '').toLowerCase();
    if (/\bmath/.test(n) || /\bextension\b/.test(n) || /\bm(a|ax|x)\d?\b/.test(n)) return 'math';
    if (n.includes('english')) return 'english';
    if (/engineer|software|technolog|textile|graphic|digital|computing|design|industrial/.test(n)) return 'technology';
    if (/\bmusic\b/.test(n)) return 'music';
    if (/physic|chem|biolog|science|investigat/.test(n)) return 'science';
    if (/history|geograph|business|legal|economic|commerce|society|hsie|studies of religion/.test(n)) return 'hsie';
    if (/french|japanese|chinese|spanish|german|italian|korean|language|latin/.test(n)) return 'languages';
    if (/visual art|visual design|photograph|\bart\b/.test(n)) return 'va';
    return null;
  }
  const PALETTE = ['#e0542e','#3b6ef6','#12a594','#a259e6','#e5a000','#d6409f','#2f9e44','#0e7490','#c2410c','#7c3aed','#0891b2','#be123c'];
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
  const colourFor = s => (get('site.colours', {}) || {})[s] ||
    (c => c ? CAT[document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light'][c] : PALETTE[hash(String(s)) % PALETTE.length])(categoryFor(s));

  /* the school's periods for one cycle day ('mona' … 'frib'): [{ n:'1', start:'08:55', end:'09:55' }, …], numbered ones only,
     from the bell times the timetable came with (any day's times when that day has none) */
  const bellMin = v => {
    if (v == null || v === '') return null; if (typeof v === 'number') return v > 1440 ? null : v;
    const t = String(v).trim(), iso = t.match(/T(\d{1,2}):(\d{2})/); if (iso) return +iso[1] * 60 + +iso[2];
    const m = t.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp])?/); if (!m) return null;
    let h = +m[1]; const ap = m[3] && m[3].toLowerCase(); if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0; return h * 60 + +m[2];
  };
  const hhmm = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  const bells = [...asArray(payload && payload.bellTimes), ...asArray(payload && payload.timetable)].map(b => ({
    day: String(pick(b, ['DayName','dayName']) || '').toLowerCase(),
    n: (String(pick(b, ['Period','period','PeriodNumber','periodNumber']) || '').trim().match(/^(?:period\s*|p)?(\d+)$/i) || [])[1],
    start: bellMin(pick(b, ['StartTime','startTime','Start','start','From','from'])), end: bellMin(pick(b, ['EndTime','endTime','End','end','To','to']))
  })).filter(b => b.n && b.start != null && b.end != null && b.end > b.start);
  const periodsOn = dayKey => {
    const m = new Map();
    for (const b of bells.filter(b => b.day === dayKey)) if (!m.has(b.n)) m.set(b.n, b);
    for (const b of bells) if (!m.has(b.n)) m.set(b.n, b);
    return [...m.values()].sort((a, b) => a.start - b.start).map(b => ({ n:b.n, start:hhmm(b.start), end:hhmm(b.end) }));
  };
  /* the timetable's subject colours (light or dark), for anything that wants a default from them */
  const subjectColours = () => Object.values(CAT[document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light']);

  /* ═══ offline: a strip at the top while there is no network; the page shows what this device saved.
     The service worker (/sw.js) keeps the pages themselves, so they open with no network too. ═══ */
  function offlineStrip(text){
    const el = document.createElement('div');
    el.className = 'offline'; el.setAttribute('role', 'status'); el.hidden = true;
    el.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2 2l12 12M5.2 8.6a4 4 0 0 1 2.3-1.1M2.4 5.8A8 8 0 0 1 5 4.3M10.4 7.9a4 4 0 0 1 .7.6M8.6 4.1a8 8 0 0 1 5 1.7M6.9 11.1a1.5 1.5 0 0 1 2.2 0"/></svg><span></span>';
    const paint = () => { el.querySelector('span').textContent = typeof text === 'function' ? text() : text; el.hidden = navigator.onLine !== false; };
    document.body.prepend(el); paint();
    addEventListener('online', paint); addEventListener('offline', paint);
    return paint;
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)))
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  

  /* ═══ motion helpers ═══ */
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* a segmented control's highlight: one element that slides to the chosen button. A control drawn again
     (the day switch is) starts from where its highlight last was */
  function placeInd(seg){
    const on = seg.querySelector(':scope > button[aria-pressed="true"]');
    let ind = seg.querySelector(':scope > .segind');
    if (!on || !on.offsetWidth){ if (!seg._ro && 'ResizeObserver' in window){ seg._ro = new ResizeObserver(() => placeInd(seg)); seg._ro.observe(seg); } return; }
    const fresh = !ind;
    if (fresh){ ind = document.createElement('span'); ind.className = 'segind'; ind.setAttribute('aria-hidden', 'true'); seg.prepend(ind); }
    const x = on.offsetLeft, w = on.offsetWidth;
    if (fresh){
      ind.style.transition = 'none'; ind.style.width = w + 'px';
      ind.style.transform = 'translateX(' + (seg.dataset.ix !== undefined ? seg.dataset.ix : x) + 'px)';
      ind.offsetWidth; ind.style.transition = '';
    }
    ind.style.width = w + 'px'; ind.style.transform = 'translateX(' + x + 'px)';
    seg.dataset.ix = x; seg.classList.add('slid');
    if (!seg._ro && 'ResizeObserver' in window){ seg._ro = new ResizeObserver(() => placeInd(seg)); seg._ro.observe(seg); }
  }
  new MutationObserver(ms => {
    const segs = new Set();
    for (const m of ms){
      const t = m.target.nodeType === 1 ? m.target : null;
      if (t && t.matches('.seg,.dayswitch')) segs.add(t);
      else if (t && t.closest && t.closest('.seg,.dayswitch')) segs.add(t.closest('.seg,.dayswitch'));
      for (const n of m.addedNodes || []) if (n.nodeType === 1 && !n.classList.contains('segind')){
        if (n.matches('.seg,.dayswitch')) segs.add(n);
        n.querySelectorAll && n.querySelectorAll('.seg,.dayswitch').forEach(x => segs.add(x));
      }
    }
    segs.forEach(placeInd);
  }).observe(document.documentElement, { subtree:true, childList:true, attributes:true, attributeFilter:['aria-pressed'] });
  addEventListener('DOMContentLoaded', () => document.querySelectorAll('.seg,.dayswitch').forEach(placeInd));
  /* after an action: a short note from the top, gone after 2 s */
  let toastEl = null, toastTimer = 0;
  function toast(msg){
    if (!toastEl){ toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.append(toastEl); }
    toastEl.innerHTML = '<svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="11"/><path d="M6.5 11.5l3 3 6-6.5" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span></span>';
    toastEl.querySelector('span').textContent = msg;
    toastEl.classList.remove('on'); toastEl.offsetWidth; toastEl.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2000);
  }
  
  /* the large page title shrinks as you scroll: scale only, each frame from the scroll position */
  addEventListener('DOMContentLoaded', () => {
    const bar = document.querySelector('.topbar'), h1 = bar && bar.querySelector('h1');
    if (!h1) return;
    bar.classList.add('collapse');
    let raf = 0;
    const paint = () => { raf = 0; const k = Math.min(1, Math.max(0, scrollY / 72)); h1.style.transform = k ? 'scale(' + (1 - .28 * k).toFixed(3) + ')' : ''; };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive:true }); paint();
  });
  window.site = { toast, reducedMotion, offlineStrip, get, set, esc, signedIn, email, name: nameFromEmail(email), nameFromEmail, pfp, avatar, call, courses, courseKey, cycleStart, colourFor, hash, subjectColours, periodsOn };

  /* the header's "you" chip */
  const paintWho = () => { const w = document.getElementById('who');
    if (w) w.innerHTML = signedIn ? avatar(pfp(), site.name, 'av', email, get('site.cardcol', '')) + `<span>${esc(site.name)}</span>` : '<span>Not signed in</span>'; if (w && window.FACE) w.querySelectorAll('[data-face]').forEach(i => { i.src = FACE(i.dataset.face, i.dataset.lead); i.removeAttribute('data-face'); }); };

  /* ═══ Settings on these pages: only what isn't the timetable's (you, sign in, dark mode).
     The Compass link, sharing and subject colours are in the timetable page's Settings. ═══ */
  const SHEET = `
<dialog class="sheet" id="setdlg" aria-labelledby="settitle">
  <header class="shd"><h2 id="settitle">Settings</h2><button class="btn icon" type="button" id="setclose" aria-label="Close"><svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8"/></svg></button></header>
  <div class="sbody">
    <section class="me">
      <button class="pfp" type="button" id="pfpbtn" aria-label="Change your profile picture" aria-expanded="false" aria-controls="pfpedit">
        <img id="pfpimg" alt="" hidden><span id="pfpini" aria-hidden="true"></span><span class="pfpcam" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></span>
      </button>
      <div class="mename"><b id="acname"></b><i id="acmail"></i></div>
    </section>
    <div class="pfpedit" id="pfpedit" hidden>
      <label class="slabel" for="pfpsave">Profile picture</label>
      <div class="pfprow"><button class="btn primary" type="button" id="pfpsave">Choose a picture</button></div>
      <input type="file" id="pfpfile" accept="image/*" hidden>
      <p class="pfpnote" id="pfpnote" role="status">Any size: it’s made smaller for you. It shows on your Networking card too.</p>
      <button class="lnk" type="button" id="pfpclear">Remove picture</button>
    </div>
    <section class="sgrp">
      <h3 class="slabel">Account</h3>
      <div class="group">
        <div class="srow"><span class="sic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l5-5-5-5M15 12H4"/></svg></span>
          <div class="st"><b id="sititle"></b><small id="sihint"></small></div>
          <button class="btn" type="button" id="signout">Sign out</button><a class="btn primary" id="signin" href="/?signin">Sign in</a>
        </div>
        <div class="srow"><span class="sic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg></span>
          <div class="st"><b>Dark mode</b><small id="modehint"></small></div>
          <div class="seg" id="modeseg" role="group" aria-label="Dark mode"><button type="button" data-v="light">Off</button><button type="button" data-v="auto">Auto</button><button type="button" data-v="dark">On</button></div>
        </div>
      </div>
    </section>
  </div>
</dialog>`;
  function settings(){
    document.body.insertAdjacentHTML('beforeend', SHEET);
    const $ = id => document.getElementById(id), dlg = $('setdlg');
    const PICNOTE = 'Any size: it’s made smaller for you. It shows on your Networking card too.';
    const note = (t, err) => { $('pfpnote').textContent = t; $('pfpnote').classList.toggle('err', !!err); };
    function paint(){
      $('acname').textContent = site.name || 'Not signed in';
      $('acmail').textContent = email || 'No school account on this device';
      const u = pfp() || (window.FACE && email ? FACE(email, get('site.cardcol', '')) : ''); $('pfpimg').hidden = !u; if (u) $('pfpimg').src = u; else $('pfpimg').removeAttribute('src');
      $('pfpini').textContent = u ? '' : (site.name || '?').charAt(0).toUpperCase();
      const m = get('site.mode', 'auto');
      $('modeseg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === m)));
      $('modehint').textContent = m === 'auto' ? 'Follows your device' : m === 'dark' ? 'Always dark' : 'Always light';
      $('sititle').textContent = signedIn ? 'Signed in' : 'Not signed in';
      $('sihint').textContent = signedIn ? 'With your school account' : 'Sign in with your school account on the main site';
      $('signout').hidden = !signedIn; $('signin').hidden = signedIn;
      paintWho();
    }
    const changed = () => { paint(); if (typeof site.onchange === 'function') site.onchange(); };
    $('pfpbtn').onclick = () => { const open = $('pfpedit').hidden; $('pfpedit').hidden = !open; $('pfpbtn').setAttribute('aria-expanded', String(open));
      if (open){ note(PICNOTE); $('pfpclear').hidden = !pfp(); $('pfpsave').focus(); } };
    const shut = () => { $('pfpedit').hidden = true; $('pfpbtn').setAttribute('aria-expanded', 'false'); changed(); };
    $('pfpsave').onclick = () => $('pfpfile').click();
    $('pfpfile').onchange = async () => {
      const f = $('pfpfile').files[0]; $('pfpfile').value = ''; if (!f) return;
      note('Making it smaller…'); $('pfpsave').disabled = true;
      try { await PFP.send(f); shut(); } catch (err) { note(err.message, true); } finally { $('pfpsave').disabled = false; }
    };
    $('pfpclear').onclick = async () => { try { await PFP.remove(); shut(); } catch (err) { note(err.message, true); } };
    $('modeseg').onclick = e => { const b = e.target.closest('button'); if (!b) return; set('site.mode', b.dataset.v); paintMode(); changed(); };
    $('signout').onclick = () => { set('tt.creds', null); set('msc.sharing', null); localStorage.removeItem('tt.compass'); localStorage.removeItem('tt.cache'); location.reload(); };
    $('setclose').onclick = () => dlg.close();
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    /* a page can add its own group (calendar.html: Week starts on) */
    const extra = typeof site.extraSettings === 'function' ? site.extraSettings(dlg.querySelector('.sbody')) : null;
    const open = () => { paint(); if (extra) extra(); dlg.showModal(); };
    document.querySelectorAll('[data-settings]').forEach(b => b.onclick = open);
    site.openSettings = open;
  }
  addEventListener('DOMContentLoaded', () => { paintWho(); if (document.querySelector('[data-settings]')) settings(); });
})();

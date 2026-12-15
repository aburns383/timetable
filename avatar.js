/* Pictures beside names: the forum, the game boards and lobbies (the owner, 15 December 2026). Needs faces.js first.
     AV.html({ k, p, c })   the <img> to put before a name, or '' when there's nothing to draw it from.
                            p is their uploaded picture's address (the server gives one only to students, and only for people whose
                            card is on the list), c the colour they chose, k what the made picture is drawn from. With no p, the made one.
     AV.card()              → { k, p?, c?, earned? } for you: your picture, colour and the badges you've earned. Asked for once, then kept for the visit.
     AV.me()                → { k, p?, c? }, the same without the badges, for a lobby's presence.
     AV.drop()              forget it (after something on your card changes)
   Anything from another player (a lobby) is untrusted, so the address has to be one of this site's own picture addresses and k and c
   are checked before they're used. */
(() => {
  const PIC = /^\/api\/prefs\?pic=[\w-]{16}\.[0-9a-z]{1,6}\.[\w-]{24}$/, KEY = /^[a-z0-9._'-]{1,60}$/, COL = /^#[0-9a-f]{6}$/i;
  const KEPT = 'msc.avme', RELEASE = Date.parse('2026-12-17T07:00:00+11:00');       // (what's earned is read afresh once MSC Unofficial 2026 is out: api/_release.js)
  const AV = window.AV = {
    html(w){
      if (!w || typeof w !== 'object' || !window.FACE) return '';
      const k = typeof w.k === 'string' && KEY.test(w.k) ? w.k : '', c = typeof w.c === 'string' && COL.test(w.c) ? w.c.toUpperCase() : '', p = typeof w.p === 'string' && PIC.test(w.p) ? w.p : '';
      if (!k && !p) return '';
      return '<img class="av" alt="" width="24" height="24" decoding="async"' + (k ? ' data-k="' + k + '" data-c="' + c + '"' : '') +
        (p ? ' loading="lazy" referrerpolicy="no-referrer" src="' + p + '"' : ' src="' + window.FACE(k, c) + '"') + '>';
    },
    async card(){
      const email = String((TT.myEmail && TT.myEmail()) || '').toLowerCase(); if (!email) return null;
      try { const s = JSON.parse(sessionStorage.getItem(KEPT) || 'null'); if (s && Date.now() - s.at < 6e5 && s.who === email && !(s.at < RELEASE && Date.now() >= RELEASE)) return s.v; } catch {}
      const v = { k:email.split('@')[0] };
      try { const d = await TT.api('/api/prefs', { params:{ card:'me' } }); if (d && d.pfp) v.p = d.pfp; if (d && d.colour) v.c = d.colour; if (d && Array.isArray(d.earned) && d.earned.length) v.earned = d.earned; }
      catch { return v; }                    // (not kept: asked again next time)
      try { sessionStorage.setItem(KEPT, JSON.stringify({ at:Date.now(), who:email, v })); } catch {}
      return v;
    },
    async me(){ const v = await AV.card(); if (!v) return null; const { earned, ...rest } = v; return rest; },
    drop(){ try { sessionStorage.removeItem(KEPT); } catch {} }
  };
  /* an uploaded picture that won't load: the made one instead (and tell the page that your own changed: tt:pic drops this copy) */
  document.addEventListener('error', e => {
    const i = e.target; if (!(i instanceof HTMLImageElement) || !i.classList.contains('av') || !i.dataset.k || i.dataset.fb || !window.FACE) return;
    i.dataset.fb = 1; i.src = window.FACE(i.dataset.k, i.dataset.c);
  }, true);
  addEventListener('tt:pic', () => AV.drop());
})();

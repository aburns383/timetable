/* Profile pictures: any photo, squared up, shrunk and compressed here before it's sent, so nobody has to think about file
   sizes (the owner, 14 December 2026). Redrawing it also drops what a phone writes into a photo, like where it was taken.
   Networking (finder.html) and the beta's Settings use it; the server checks what arrives and keeps it (api/_pics.js).
     PFP.compress(file) → { data, bytes }      data is a data: address, at most LIMIT bytes of picture; throws with a reason to show
     PFP.send(file), PFP.remove()              for the beta's Settings: compress and save it, or take it off. The address is kept on
                                               this device (site.pfp), which is how the beta shows you. */
(() => {
  const LIMIT = 40 * 1024, SIDES = [384, 320, 256, 192], QUALITY = [.84, .74, .62, .5];
  const say = t => new Error(t), NOT = 'That file couldn’t be opened as a picture. Try a JPEG or PNG.';

  async function open(file){
    if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation:'from-image' }); } catch {} }
    const url = URL.createObjectURL(file), img = new Image();
    try { await new Promise((yes, no) => { img.onload = yes; img.onerror = no; img.src = url; }); return img; }
    catch { throw say(NOT); }
    finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
  }
  /* the middle of a wide picture; nearer the top of a tall one, where a face usually is */
  function square(img, side){
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, s = Math.min(w, h);
    if (!s) throw say(NOT);
    let from = img, x = (w - s) / 2, y = h > w ? (h - s) * .3 : 0, size = s;
    const draw = n => {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = n; g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.imageSmoothingQuality = 'high';
      g.drawImage(from, x, y, size, size, 0, 0, n, n);
      from = c; x = y = 0; size = n;
    };
    while (size / 2 > side) draw(Math.min(2048, Math.round(size / 2)));        // in halves, or a big photo comes out jagged
    draw(Math.min(side, Math.round(s)));
    return from;
  }
  const blob = (c, type, q) => new Promise(yes => c.toBlob(yes, type, q));
  const asData = b => new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(r.result); r.onerror = no; r.readAsDataURL(b); });

  async function compress(file){
    if (!file || (file.type && !/^image\//.test(file.type))) throw say('That file isn’t a picture.');
    if (file.size > 40e6) throw say('That picture is over 40 MB. Try a smaller one.');
    const img = await open(file);
    try {
      for (const side of SIDES){
        const c = square(img, side);
        for (const q of QUALITY){
          let b = await blob(c, 'image/webp', q);
          if (!b || b.type !== 'image/webp') b = await blob(c, 'image/jpeg', q);      // Safari can't write WebP
          if (b && b.size <= LIMIT) return { data:await asData(b), bytes:b.size };
        }
      }
    } finally { if (img.close) img.close(); }
    throw say('That picture couldn’t be made small enough. Try another one.');
  }
  async function call(method, body){
    const c = JSON.parse(localStorage.getItem('tt.creds') || 'null');
    if (!c || !c.email || !c.password) throw say('Sign in first.');
    let r;
    try { r = await fetch('/api/prefs?pic=', { method, cache:'no-store', body:body && JSON.stringify(body), headers:{ 'X-School-Email':c.email, 'X-School-Password':c.password, ...(body ? { 'Content-Type':'application/json' } : {}) } }); }
    catch { throw say('Couldn’t reach the server. Check your connection.'); }
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) throw say((d && d.error) || 'The server couldn’t be reached (' + r.status + ').');
    try { sessionStorage.removeItem('msc.people'); } catch {}
    return d;
  }
  const send = async file => { const p = await compress(file), d = await call('PUT', { data:p.data }); localStorage.setItem('site.pfp', JSON.stringify(d.pfp)); return d.pfp; };
  const remove = async () => { await call('DELETE'); localStorage.removeItem('site.pfp'); };
  window.PFP = { compress, send, remove, LIMIT };
})();

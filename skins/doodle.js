/* ══════════════════════════════════════════════════════════════════
   DOODLE: a marker you can pick up.

   "Draw" picks it up, and then the whole page is paper: draw with a
   mouse, a finger or a pen. What you've drawn wobbles, three drawings
   turn about, like everything else on the page. It's kept on this device
   only, each page its own. Escape puts the marker down.
   ══════════════════════════════════════════════════════════════════ */
(() => {
const root = document.documentElement, MOST = 120, KEY = () => 'dd.ink.' + (root.dataset.pg || 'home');
const calm = () => root.dataset.fx === 'off' || matchMedia('(prefers-reduced-motion:reduce)').matches;
let on = false, cv = null, tray = null, x = null, ink = [], now = null, beat = 0, turn = 0, page = '', dpr = 1;
const midX = () => document.documentElement.clientWidth / 2;                       /* kept from the middle, so it stays beside what it was drawn by */
const read = () => { try { ink = JSON.parse(localStorage.getItem(KEY())) || []; } catch { ink = []; } if (!Array.isArray(ink)) ink = []; ink = ink.slice(-MOST).map(s => ({ w:+s.w || 5, p:(s.p || []).filter(q => Array.isArray(q) && q.length === 2) })).filter(s => s.p.length); ink.forEach(shape); };
const keep = () => { try { if (ink.length) localStorage.setItem(KEY(), JSON.stringify(ink.map(s => ({ w:s.w, p:s.p })))); else localStorage.removeItem(KEY()); } catch {} };

function shape(s){                                       /* the same stroke three times, never quite */
  s.f = [0, 1, 2].map(k => { const path = new Path2D(), q = s.p.map(([a, b], i) => { const j = k ? 1.5 : 0, n = Math.sin(i * 2.4 + k * 9.1 + s.p.length), m = Math.cos(i * 1.9 + k * 5.7 + s.p.length); return [a + n * j, b + m * j]; });
    path.moveTo(q[0][0], q[0][1]); if (q.length === 1) path.lineTo(q[0][0] + .1, q[0][1]); for (let i = 1; i < q.length - 1; i++) path.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); if (q.length > 1) path.lineTo(q[q.length - 1][0], q[q.length - 1][1]); return path; });
  const ys = s.p.map(q => q[1]); s.t = Math.min(...ys) - 12; s.b = Math.max(...ys) + 12;
}
function paint(){
  if (!cv) return; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(dpr, 0, 0, dpr, midX() * dpr, -scrollY * dpr); x.strokeStyle = getComputedStyle(root).getPropertyValue('--text').trim() || '#000'; x.lineCap = x.lineJoin = 'round';
  for (const s of now ? [...ink, now] : ink){ if (s.b < scrollY || s.t > scrollY + innerHeight) continue; x.lineWidth = s.w; x.stroke(s.f[s === now ? 0 : turn]); }
}
function size(){ if (!cv) return; dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); paint(); }
const alive = () => { clearInterval(beat); beat = 0; if (on && ink.length && !calm()) beat = setInterval(() => { if (document.hidden) return; turn = (turn + 1) % 3; paint(); }, 150); };
function buttons(){ const b = tray.children, d = cv.classList.contains('on'); b[0].hidden = b[1].hidden = !ink.length; b[2].setAttribute('aria-pressed', d); b[2].textContent = d ? 'Done' : 'Draw'; }

const at = e => [Math.round((e.clientX - midX()) * 10) / 10, Math.round((e.clientY + scrollY) * 10) / 10];
function down(e){ if (e.button) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); now = { w:e.pointerType === 'pen' && e.pressure ? 2 + e.pressure * 7 : 5, p:[at(e)] }; shape(now); paint(); }
function move(e){ if (!now) return; for (const v of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]){ const q = at(v), l = now.p[now.p.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 3.5 && now.p.length < 900) now.p.push(q); } shape(now); paint(); }
function up(){ if (!now) return; ink.push(now); if (ink.length > MOST) ink.shift(); now = null; keep(); buttons(); alive(); paint(); }
function hold(d){ cv.classList.toggle('on', d); buttons(); }
const press = e => { if (e.key === 'Escape' && cv && cv.classList.contains('on')) hold(false); else if ((e.ctrlKey || e.metaKey) && e.key === 'z' && cv.classList.contains('on') && ink.length){ e.preventDefault(); undo(); } };
function undo(){ ink.pop(); keep(); buttons(); alive(); paint(); }

function build(){
  page = root.dataset.pg; cv = document.createElement('canvas'); cv.className = 'dd-ink'; cv.setAttribute('aria-hidden', 'true'); x = cv.getContext('2d');
  tray = document.createElement('div'); tray.className = 'dd-tray'; tray.setAttribute('role', 'group'); tray.setAttribute('aria-label', 'Marker'); tray.innerHTML = '<button type="button">Rub it all out</button><button type="button">Undo</button><button type="button" aria-pressed="false">Draw</button>';
  document.body.append(cv, tray); const b = tray.children; b[0].onclick = () => { ink = []; keep(); buttons(); alive(); paint(); }; b[1].onclick = undo; b[2].onclick = () => hold(!cv.classList.contains('on'));
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  document.addEventListener('keydown', press); addEventListener('resize', size); addEventListener('scroll', paint, { passive:true }); read(); buttons(); size(); alive();
}
function end(){ clearInterval(beat); beat = 0; document.removeEventListener('keydown', press); removeEventListener('resize', size); removeEventListener('scroll', paint); if (cv) cv.remove(); if (tray) tray.remove(); cv = tray = x = now = null; ink = []; }
function look(){
  const want = root.dataset.skin === 'doodle'; if (want !== on){ on = want; if (on) build(); else end(); return; }
  if (on){ if (page !== root.dataset.pg){ page = root.dataset.pg; hold(false); read(); buttons(); } alive(); paint(); }
}
addEventListener('tt:look', look); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', look); else look();
})();

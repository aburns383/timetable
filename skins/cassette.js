/* ══════════════════════════════════════════════════════════════════
   CASSETTE FUTURISM: Home is a television, a tape player and a rack.

   Each page is a cassette. Point at one and the television shows what is
   on it; press it and it goes in the player, the reels turn, and the
   page opens. The one with no name on it has something else on it. Eject
   sends it back to its place, and so does putting another one in.
   Everything here is a photograph (tools/cassette/photos.py).

   With Animation off, or less motion asked for, a tape opens at once.
   ══════════════════════════════════════════════════════════════════ */
(() => {
const root = document.documentElement, IMG = 'images/cassette/', LAST = 'cf.tape', TINTS = ['colour', 'green', 'amber', 'blue'];
const text = (s, el) => { const n = (el || document).querySelector(s); return n ? n.textContent.trim() : ''; }, two = n => String(n).padStart(2, '0');
const calm = () => root.dataset.fx === 'off' || matchMedia('(prefers-reduced-motion:reduce)').matches;
const SHOW = { Timetable:'timetable', Calendar:'calendar', 'Free periods':'free', Networking:'network', Revision:'revision', Resources:'resources', Games:'games', 'Theme finder':'themes', 'Mahjong club':'mahjong' };
const BLANK = '(no label)';                              /* what the unnamed one is called in here */
let on = false, set = null, blank = null, scr = null, inside = '', busy = false, pass = false, clock = 0, roll = 0, hush = 0, timers = [], tint = 0;
const list = () => document.querySelector('.hubnav .qtiles'), nameOf = t => t === blank ? BLANK : text('.tname', t), later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t; };
const tapeOf = n => n === BLANK ? blank : [...list().querySelectorAll('.qtile')].find(t => nameOf(t) === n), said = n => n === BLANK ? 'No label' : n, dyeOf = t => getComputedStyle(t).getPropertyValue('--dye').trim() || '#efe9d8';

/* ── the television ──
   It always says what's really in the player: blue and NO TAPE only when it's empty */
function osd(a, b, c){ scr.querySelector('.cf-a').textContent = a || ''; scr.querySelector('.cf-b').textContent = b || ''; scr.querySelector('.cf-c').textContent = c || ''; }
function snow(ms){                                       /* a little noise between pictures */
  if (calm()) return; const c = scr.querySelector('canvas'), x = c.getContext('2d'), d = x.createImageData(c.width, c.height), end = performance.now() + ms; cancelAnimationFrame(roll); let last = 0; c.hidden = false;
  const draw = t => { if (!set) return; if (t > end){ c.hidden = true; return; } if (t - last > 60){ last = t; for (let i = 0; i < d.data.length; i += 4){ const v = 70 + Math.random() * 80; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); } roll = requestAnimationFrame(draw); }; roll = requestAnimationFrame(draw);
}
function picture(key){ const p = scr.querySelector('.cf-pic'); p.className = 'cf-pic' + (key ? ' on' : '') + (key === 'side-b' ? ' cf-film' : ''); p.style.backgroundImage = key ? 'url(' + IMG + (key === 'side-b' ? '' : 'on-') + key + '.webp)' : ''; }
const pictureOf = n => n === BLANK ? 'side-b' : SHOW[n] || '';
function idle(){
  if (!set || busy) return; clearInterval(hush); hush = 0; set.classList.remove('run'); scr.dataset.show = ''; const n = new Date();
  if (inside){ picture(pictureOf(inside)); osd('STOP ■', '', said(inside)); } else { picture(''); osd('NO TAPE', two(n.getHours()) + ':' + two(n.getMinutes()), 'Pick a cassette'); }
}
function preview(t){                                      /* pointing at one: what's on it, and what's still in the player */
  if (busy || hush || !set) return; const n = nameOf(t); if (scr.dataset.show === n) return; scr.dataset.show = n; if (n === inside) return idle();
  picture(t === blank ? '' : pictureOf(n)); if (t !== blank) snow(110); osd(inside ? 'IN: ' + said(inside) : 'CUE', '', (inside ? 'Next: ' : '') + said(n));
}

/* ── the player ── */
function put(n, t){                                       /* a tape in it, and a gap where it was */
  inside = n; const i = set.querySelector('.cf-in'); i.style.setProperty('--dye', n === BLANK ? '#fff' : dyeOf(t)); i.classList.add('on'); i.querySelector('b').textContent = n === BLANK ? '' : n; if (t) t.classList.add('in');
  const d = set.querySelector('.cf-door'); d.disabled = false; d.setAttribute('aria-label', 'Play ' + said(n)); set.classList.add('full'); set.querySelectorAll('.cf-ej').forEach(e => { e.disabled = false; e.setAttribute('aria-label', 'Eject ' + said(n)); }); try { sessionStorage.setItem(LAST, n); } catch {}
}
function take(){
  const t = inside && tapeOf(inside); if (t) t.classList.remove('in'); inside = ''; set.querySelector('.cf-in').classList.remove('on'); set.classList.remove('full', 'run'); const d = set.querySelector('.cf-door'); d.disabled = true; d.setAttribute('aria-label', 'No tape in'); set.querySelectorAll('.cf-ej').forEach(e => { e.disabled = true; }); try { sessionStorage.removeItem(LAST); } catch {}
}
function fly(t, n, out, done){                            /* between the rack and the door, whichever way */
  const door = set.querySelector('.cf-door'), a = t.getBoundingClientRect(), b = door.getBoundingClientRect(); if (calm() || !b.width || b.bottom < 0) return done();
  const f = document.createElement('div'); f.className = 'cf-tape cf-fly'; f.style.cssText = 'left:' + a.left + 'px;top:' + a.top + 'px;width:' + a.width + 'px;--dye:' + (t === blank ? '#fff' : dyeOf(t)); f.innerHTML = '<b></b>'; f.firstChild.textContent = t === blank ? '' : n; document.body.append(f);
  const k = b.width / a.width, x = b.left - a.left, y = b.top - a.top; let over = false; const fin = () => { if (over) return; over = true; f.remove(); done(); };
  const way = [{ transform:'none' }, { transform:'translate(' + x * .5 + 'px,' + (y * .5 - 40) + 'px) scale(' + (1 + (k - 1) * .3 + .12) + ') rotate(-4deg)', offset:.5 }, { transform:'translate(' + x + 'px,' + y + 'px) scale(' + k + ')' }];
  f.animate(way, { duration:out ? 290 : 350, direction:out ? 'reverse' : 'normal', easing:'cubic-bezier(.4,0,.2,1)', fill:'forwards' }).onfinish = fin; later(fin, 480);
}
function eject(then){                                     /* the door springs, the tape comes up, and it goes home */
  if (!set) return; timers.forEach(clearTimeout); timers = []; document.querySelectorAll('.cf-fly').forEach(e => e.remove()); clearInterval(hush); hush = 0; set.classList.remove('run');
  const n = inside, t = n && tapeOf(n), end = () => { busy = false; if (then) then(); else idle(); }; if (!t){ if (n) take(); return end(); }
  busy = true; picture(''); osd('EJECT ▲', '', said(n)); snow(140); if (calm()){ take(); return end(); }
  set.classList.add('pop'); later(() => { set.classList.remove('pop'); set.querySelector('.cf-in').classList.remove('on'); fly(t, n, true, () => { if (!set) return; take(); end(); }); }, 120);
}
function run(t){                                          /* it's in: play it */
  const n = nameOf(t); busy = true; set.classList.add('run'); snow(170); picture(pictureOf(n)); osd('PLAY ▶', '', t === blank ? 'NASA, April 1981' : n);
  if (t === blank){ busy = false; scr.dataset.show = n; let i = 0; const p = scr.querySelector('.cf-pic'), step = () => { p.style.backgroundPosition = '0 ' + (i % 8) * 100 / 7 + '%'; i++; }; step(); hush = setInterval(() => { snow(90); step(); }, 2200); return; }
  later(() => { busy = false; pass = true; t.click(); pass = false; later(idle, 1500); }, 400);
}
function play(t){                                         /* whatever was in comes out first */
  if (busy) return; const n = nameOf(t); if (n === inside){ clearInterval(hush); hush = 0; return run(t); } if (inside) return eject(() => play(t));
  busy = true; picture(pictureOf(n)); osd('LOAD', '', said(n)); t.classList.add('in'); fly(t, n, false, () => { if (!set) return; put(n, t); run(t); });
}

/* ── the rack ── */
function click(e){
  const t = e.target.closest('.qtile'); if (!t) return; if (pass || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button || calm()) return; e.preventDefault(); e.stopImmediatePropagation(); if (!busy) play(t);
}
const over = e => { const t = e.target.closest && e.target.closest('.qtile,.cf-blank'); if (t) preview(t); };
const away = e => { if (scr && !hush && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.qtiles'))) idle(); };
const tick = () => { if (set && !busy && !hush && !inside && !scr.dataset.show) idle(); }, show = e => { if (e.persisted && set){ busy = false; pass = false; hush = 0; idle(); } };
function build(){
  const l = list(); if (set || !l) return; const bars = '<i></i>'.repeat(8), key = '<button type="button" class="cf-ej" aria-label="Eject" disabled><span><i aria-hidden="true"></i><b>Eject</b></span></button>';      /* on the player; on a phone there's only the television, so on that */
  set = document.createElement('section'); set.className = 'cf'; set.setAttribute('aria-label', 'Television and tape player');
  set.innerHTML = '<div class="cf-tv"><div class="cf-scr" aria-hidden="true"><div class="cf-pic"></div><canvas width="160" height="122" hidden></canvas><p class="cf-a"></p><p class="cf-b"></p><p class="cf-c"></p></div><img src="' + IMG + 'tv.webp" width="1200" height="786" alt=""><button type="button" class="cf-knob" aria-label="Change the picture’s colour"></button>' + key + '</div>'
    + '<div class="cf-pl"><button type="button" class="cf-door" aria-label="No tape in" disabled><span class="cf-tape cf-in"><b></b><i></i><i></i></span></button><img src="' + IMG + 'player.webp" width="1200" height="693" alt=""><span class="cf-cone"></span><span class="cf-cone two"></span><span class="cf-lamp"></span><span class="cf-lvl">' + bars + '</span>' + key + '</div>';
  l.before(set); scr = set.querySelector('.cf-scr');
  blank = document.createElement('button'); blank.type = 'button'; blank.className = 'cf-blank'; blank.setAttribute('aria-label', 'A cassette with no label'); l.append(blank); blank.addEventListener('click', () => play(blank)); for (let i = 1; i < 6; i++){ const b = document.createElement('i'); b.className = 'cf-shelf'; b.style.setProperty('--n', i); b.setAttribute('aria-hidden', 'true'); l.append(b); }
  set.querySelectorAll('.cf-ej').forEach(e => e.addEventListener('click', () => eject()));
  set.querySelector('.cf-knob').addEventListener('click', e => { tint++; e.currentTarget.style.setProperty('--turn', tint * 90 + 'deg'); scr.dataset.tint = TINTS[tint % 4]; });
  set.querySelector('.cf-door').addEventListener('click', () => { const t = !busy && inside && tapeOf(inside); if (!t) return; if (calm() && t !== blank) t.click(); else play(t); });
  l.addEventListener('click', click, true); l.addEventListener('pointerover', over); l.addEventListener('focusin', over); l.addEventListener('pointerout', away); l.addEventListener('focusout', away);
  try { const n = sessionStorage.getItem(LAST), t = n && tapeOf(n); if (t) put(n, t); } catch {}
  root.dataset.cf = 'on'; idle(); clock = setInterval(tick, 5000); addEventListener('pageshow', show);
}
function end(){
  timers.forEach(clearTimeout); timers = []; clearInterval(clock); clearInterval(hush); cancelAnimationFrame(roll); removeEventListener('pageshow', show); const l = list();
  if (l){ l.removeEventListener('click', click, true); l.removeEventListener('pointerover', over); l.removeEventListener('focusin', over); l.removeEventListener('pointerout', away); l.removeEventListener('focusout', away); l.querySelectorAll('.in').forEach(e => e.classList.remove('in')); l.querySelectorAll('.cf-shelf').forEach(e => e.remove()); }
  document.querySelectorAll('.cf-fly').forEach(e => e.remove()); if (set) set.remove(); if (blank) blank.remove(); set = blank = scr = null; inside = ''; busy = pass = false; hush = tint = 0; delete root.dataset.cf;
}
function look(){ const want = root.dataset.skin === 'cassette' && !!list(); if (want === on) return; on = want; if (on) build(); else end(); }
addEventListener('tt:look', look); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', look); look();
})();

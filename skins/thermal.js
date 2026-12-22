/* ══════════════════════════════════════════════════════════════════
   THERMAL SCAN — the camera's own behaviour (skins/thermal.css has the
   look). Loaded once, the first time the theme is on; it watches
   html[data-skin] itself (tt:look) and tidies up when you leave.

   Two things a stylesheet can't do:

   1. THE HOTSPOT. A heat bloom follows the cursor, screen-blended over
      the page, with a reticle and a live spot reading. It is a plain
      fixed-size layer moved with transform, so it rides on the
      compositor and costs nothing per frame.
   2. THE READINGS. Every tracked target gets a stable temperature of
      its own (data-th-t, drawn by the stylesheet). Point at one and it
      warms toward body heat; leave and it cools back to its own.

   No requests, no canvas, no timers while the pointer is still.
   ══════════════════════════════════════════════════════════════════ */
(() => {
"use strict";

const ID = 'thermal';
/* what the camera tracks: the things the stylesheet brackets */
const TARGETS = '.qtile,.pcard,.gamecard,.game,.nowcard';
const AMBIENT = 21.4;   /* the room */
const BODY = 36.8;      /* what a hand reads */

let on = false, spot = null, ret = null, out = null, hiLab = null, loLab = null;
let x = -9e3, y = -9e3, raf = 0, hot = null, hotT = AMBIENT, obs = null, retag = 0;
let lo = AMBIENT, hi = AMBIENT;   /* the scale's current range */

const reduced = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch { return false; } };

/* a target's own temperature: stable for a given label, so the same tile
   always reads the same, and the spread looks like a real scene (cool
   room, warm electronics) rather than noise */
function baseTemp(el, i){
  const s = (el.textContent || '') + i;
  let h = 0;
  for (let k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) | 0;
  /* 22.0 – 30.9, one decimal */
  return AMBIENT + 0.6 + (Math.abs(h) % 90) / 10;
}
const show = t => t.toFixed(1) + '°C';

function tag(){
  if (!on) return;
  let i = 0, mn = Infinity, mx = -Infinity;
  document.querySelectorAll(TARGETS).forEach(el => {
    i++;
    let b = +el.dataset.thBase;
    if (!b){                                    /* a target we haven't read yet */
      b = baseTemp(el, i);
      el.dataset.thBase = b.toFixed(2);
      el.dataset.thT = show(b);
    }
    if (b < mn) mn = b;
    if (b > mx) mx = b;
  });
  if (mn < Infinity){ lo = mn; hi = Math.max(mx, hi); scale(); }
}
/* the rail auto-ranges to what is on screen, the way a camera's does */
function scale(){
  if (!hiLab) return;
  hiLab.textContent = hi.toFixed(1) + '°';
  loLab.textContent = lo.toFixed(1) + '°';
}
/* pages build their content after load (the hub's cards, the games grid),
   so re-read the scene when the DOM settles */
function watch(){
  if (obs || !window.MutationObserver) return;
  obs = new MutationObserver(() => { clearTimeout(retag); retag = setTimeout(tag, 120); });
  try { obs.observe(document.body, { childList:true, subtree:true }); } catch {}
}

function build(){
  if (spot) return;
  spot = document.createElement('div'); spot.className = 'th-spot'; spot.setAttribute('aria-hidden','true');
  ret  = document.createElement('div'); ret.className  = 'th-ret';  ret.setAttribute('aria-hidden','true');
  out  = document.createElement('b');   ret.appendChild(out);
  /* off-screen until the pointer actually moves, so a touch device never
     sees a hotspot it can't move */
  spot.style.transform = ret.style.transform = 'translate3d(-9999px,-9999px,0)';
  hiLab = document.createElement('div'); hiLab.className = 'th-scale hi';
  loLab = document.createElement('div'); loLab.className = 'th-scale lo';
  hiLab.setAttribute('aria-hidden','true'); loLab.setAttribute('aria-hidden','true');
  document.body.append(spot, ret, hiLab, loLab);
}
function tear(){
  cancelAnimationFrame(raf); raf = 0;
  clearTimeout(retag);
  if (obs){ obs.disconnect(); obs = null; }
  if (spot){ [spot, ret, hiLab, loLab].forEach(n => n && n.remove());
             spot = ret = out = hiLab = loLab = null; }
  lo = hi = AMBIENT;
  if (hot){ cool(hot); hot = null; }
  document.querySelectorAll('[data-th-base]').forEach(el => {
    delete el.dataset.thBase; delete el.dataset.thT;
  });
}
const cool = el => { const b = +el.dataset.thBase; if (b) el.dataset.thT = show(b); };

function frame(){
  raf = 0;
  if (!on || !spot) return;
  const t = 'translate3d(' + x + 'px,' + y + 'px,0)';
  spot.style.transform = t; ret.style.transform = t;

  /* what is under the spot, and how warm it has become */
  let el = null;
  try { el = document.elementFromPoint(x, y); } catch {}
  const tgt = el && el.closest ? el.closest(TARGETS) : null;
  if (tgt !== hot){
    if (hot) cool(hot);
    hot = tgt; hotT = tgt ? +tgt.dataset.thBase || AMBIENT : AMBIENT;
  }
  if (hot){
    /* the spot warms what it rests on, quickly at first then settling */
    hotT += (BODY - hotT) * 0.12;
    hot.dataset.thT = show(hotT);
    out.textContent = show(hotT);
    if (hotT > hi){ hi = hotT; scale(); }       /* the scale follows the hottest thing on screen */
  } else {
    out.textContent = show(AMBIENT + (y % 7) / 10);
  }
  /* keep settling while something is still warming up */
  if (hot && BODY - hotT > 0.05) raf = requestAnimationFrame(frame);
}

function move(e){
  if (!on) return;
  if (e.pointerType && e.pointerType !== 'mouse') return;   /* finger: no hotspot */
  x = e.clientX; y = e.clientY;
  if (!raf) raf = requestAnimationFrame(frame);
}

function look(){
  const want = document.documentElement.dataset.skin === ID;
  if (want === on) return;
  on = want;
  if (on){ build(); tag(); watch(); } else tear();
}

addEventListener('pointermove', move, { passive:true });
addEventListener('tt:look', look);
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', look, { once:true });
look();
})();

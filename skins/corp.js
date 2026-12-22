/* ══════════════════════════════════════════════════════════════════
   CORPORATE GRUNGE: the edit suite (skins/corp.css has the look and the
   cuts themselves). Each time you point at one of Home's adverts this
   picks three new places for the camera to land, so its TV spot never
   plays the same way twice. That is all it does.
   ══════════════════════════════════════════════════════════════════ */
(() => {
"use strict";
const root = document.documentElement;
let at = null;
const rnd = (a, b) => a + Math.random() * (b - a), side = () => Math.random() < .5 ? -1 : 1;
/* one even zoom, and a move that can't reach past the picture's edge */
const shot = (lo, hi) => { const z = rnd(lo, hi), m = (z - 1) / z * 46; return 'scale(' + z.toFixed(2) + ') translate(' + (side() * rnd(m * .5, m)).toFixed(1) + '%,' + (side() * rnd(m * .3, m)).toFixed(1) + '%)'; };
function cue(e){
  const t = root.dataset.skin === 'corp' && e.target.closest ? e.target.closest('.qtile') : null;
  if (t && t !== at){ t.style.setProperty('--a', shot(1.4, 1.8)); t.style.setProperty('--b', shot(2, 2.8)); t.style.setProperty('--c', shot(1.2, 1.5)); }
  at = t;
}
document.addEventListener('pointerover', cue, { passive:true });
document.addEventListener('focusin', cue);
addEventListener('tt:look', () => {
  if (root.dataset.skin !== 'corp') document.querySelectorAll('.qtile').forEach(t => ['--a', '--b', '--c'].forEach(p => t.style.removeProperty(p)));
});
})();

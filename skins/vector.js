/* Vectorheart: what its pages need that a stylesheet can't say (theme.js skinJs loads this; no requests but the month's
   number, one small picture). Calendar: --vh-m, the month shown, as /images/vh/m-<1..12>.svg (tools/vector/months.mjs). */
(() => {
  const root = document.documentElement, $ = id => document.getElementById(id); let on = false, mo = null;
  const MON = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'], V = '1';
  function month(){
    const l = $('mlabel'); if (!on || !l) return;
    const m = MON.findIndex(k => l.textContent.toLowerCase().includes(k)) + 1;
    if (m) root.style.setProperty('--vh-m', 'url("/images/vh/m-' + m + '.svg?v=' + V + '")'); else root.style.removeProperty('--vh-m');
  }
  function start(){
    on = true; const l = root.dataset.pg === 'calendar' ? $('mlabel') : null;
    if (l && window.MutationObserver){ mo = new MutationObserver(month); mo.observe(l, { childList:true, characterData:true, subtree:true }); }
    if (l) month();
  }
  function stop(){ on = false; if (mo){ mo.disconnect(); mo = null; } root.style.removeProperty('--vh-m'); }
  function look(){ const want = root.getAttribute('data-skin') === 'vector'; if (want !== on) want ? start() : stop(); }
  function go(){ addEventListener('tt:look', look); look(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once:true }); else go();
})();

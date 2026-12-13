/* Acid Graphix: what its pages need that a stylesheet can't say (theme.js skinJs loads this; no requests). Calendar: the
   chrome star stands behind today's square, wherever that is in the month shown (--ac-w, --ac-t, --ac-r: the object's box,
   skins/acid.css; fx/acid.js, when it moves, is told with ac:place). In a month without today it stays by the page's name. */
(() => {
  const root = document.documentElement, $ = id => document.getElementById(id), P = ['--ac-w', '--ac-t', '--ac-r']; let on = false, mo = null, ro = null, rz = 0, was = '';
  function place(){
    if (!on) return;
    const d = root.classList.contains('zen') ? null : document.querySelector('#viewhost .day.today'), st = root.style;
    document.querySelectorAll('#viewhost .day.ac-over').forEach(e => e.classList.remove('ac-over'));
    if (d){
      const all = [...d.parentNode.children], i = all.indexOf(d); [i - 7, i + 7].forEach(k => all[k] && all[k].classList.add('ac-over'));      // (their numbers stand on the star)
      const z = parseFloat(getComputedStyle(root).getPropertyValue('--ui-zoom')) || 1, r = d.getBoundingClientRect();
      const w = Math.min(r.height * 4.3, r.width * 2.5), h = w * 1.367;
      st.setProperty('--ac-w', (w / z).toFixed(1) + 'px');
      st.setProperty('--ac-t', ((r.top + scrollY + r.height / 2 - h / 2) / z).toFixed(1) + 'px');
      st.setProperty('--ac-r', ((root.clientWidth - r.left - scrollX - r.width / 2 - w / 2) / z).toFixed(1) + 'px');
    } else P.forEach(p => st.removeProperty(p));
    const now = P.map(p => st.getPropertyValue(p)).join(); if (now !== was){ was = now; dispatchEvent(new Event('ac:place')); }
  }
  const later = () => { clearTimeout(rz); rz = setTimeout(place, 60); };
  function start(){
    on = true; const v = root.dataset.pg === 'calendar' ? $('viewhost') : null; if (!v) return;
    mo = new MutationObserver(place); mo.observe(v, { childList:true }); addEventListener('resize', later); place();
    if (window.ResizeObserver){ ro = new ResizeObserver(later); ro.observe(document.body); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }
  function stop(){ on = false; if (mo){ mo.disconnect(); mo = null; } if (ro){ ro.disconnect(); ro = null; } removeEventListener('resize', later); P.forEach(p => root.style.removeProperty(p)); was = ''; }
  function look(){ const want = root.getAttribute('data-skin') === 'acid'; if (want !== on) want ? start() : stop(); else if (on) later(); }
  function go(){ addEventListener('tt:look', look); look(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once:true }); else go();
})();

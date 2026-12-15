/* The 2026 badge (the owner, 15 December 2026). The MSCU logo's square, with its two-by-two stack of letters, but 2026 where MSCU is, and drawn
   a few ways: one for the school's own blue and one each for the themes people use most. It's the badge's picture on a card, and what you look at
   when you open it, like a music kit: a sleeve with the record half out, which you turn by dragging (or with the arrow keys). Nothing moves by itself.
     BADGE.styles                     [{ id, name }]   classic, aero, y2k, vapor, synth, scifi (api/prefs.js BADGE_STYLES has the same ids)
     BADGE.svg(style)                 the picture, an <svg> (200 square)
     BADGE.mini(style, name, px)      a small button with the picture, which opens the kit when pressed (name: whose it is)
     BADGE.inspect({ style, name, mine, onPick })   the kit. mine + onPick(style): you can try the designs and keep one
     BADGE.styleFor(skin)             the design that goes with a theme (the badge you're given to start with) */
window.BADGE = (() => {
  const STYLES = [
    { id:'classic', name:'Classic' }, { id:'aero', name:'Aero' }, { id:'y2k', name:'Y2K' },
    { id:'vapor', name:'Vaporwave' }, { id:'synth', name:'Synthwave' }, { id:'scifi', name:'Techwear' }
  ];
  const known = id => STYLES.some(s => s.id === id) ? id : 'classic';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const reduced = () => document.documentElement.getAttribute('data-motion') === 'reduced' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* the numerals: centre lines of heavy strokes in a 60 by 80 box, leant over like the logo's italic letters */
  const D = {
    2:'M12,24 C12,12 21,8 31,8 C44,8 50,16 50,27 C50,38 41,46 31,54 L11,70 L52,70',
    0:'M30,8 C45,8 50,22 50,40 C50,58 45,72 30,72 C15,72 10,58 10,40 C10,22 15,8 30,8 Z',
    6:'M46,13 C41,10 36,8 30,8 C18,8 10,22 10,46 C10,60 18,72 30,72 C43,72 50,64 50,52 C50,40 43,32 30,32 C20,32 12,38 10,48'
  };
  const PLACE = [[2, 14, 6], [0, 104, 6], [2, 14, 103], [6, 104, 103]];                  // 20 over 26, the way MS sits over CU
  const SLANT = 'matrix(1 0 -0.14 1 11 0)';
  /* every digit, with the paint for it (shift: a copy moved over, for shadows) */
  const digits = (attrs, dx = 0, dy = 0) => PLACE.map(([d, x, y]) =>
    '<g transform="translate(' + (x + dx) + ' ' + (y + dy) + ') scale(1.12)"><path d="' + D[d] + '" transform="' + SLANT + '" fill="none" ' + attrs + '/></g>').join('');
  const star = (x, y, r, f) => '<path d="M' + x + ',' + (y - r) + ' Q' + x + ',' + y + ' ' + (x + r) + ',' + y + ' Q' + x + ',' + y + ' ' + x + ',' + (y + r) + ' Q' + x + ',' + y + ' ' + (x - r) + ',' + y + ' Q' + x + ',' + y + ' ' + x + ',' + (y - r) + 'Z" fill="' + f + '"/>';

  let uid = 0;
  const ART = {
    classic: () => '<rect width="200" height="200" fill="#1244a3"/>' + digits('stroke="#fff" stroke-width="17" stroke-linejoin="miter" stroke-miterlimit="2.2"'),

    aero: u => '<defs><linearGradient id="a' + u + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fe0ff"/><stop offset=".5" stop-color="#2394ff"/><stop offset="1" stop-color="#0a56c8"/></linearGradient>' +
      '<linearGradient id="a' + u + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>' +
      '<radialGradient id="a' + u + 'b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".6" stop-color="#bfeaff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></radialGradient></defs>' +
      '<rect width="200" height="200" fill="url(#a' + u + 's)"/>' +
      '<circle cx="20" cy="184" r="15" fill="url(#a' + u + 'b)" stroke="#fff" stroke-opacity=".6"/><circle cx="182" cy="172" r="10" fill="url(#a' + u + 'b)" stroke="#fff" stroke-opacity=".6"/><circle cx="160" cy="30" r="8" fill="url(#a' + u + 'b)" stroke="#fff" stroke-opacity=".6"/>' +
      digits('stroke="#06408f" stroke-opacity=".4" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"', 0, 4) +
      digits('stroke="#fff" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"') +
      '<path d="M0,0H200V86C150,112 56,110 0,78Z" fill="url(#a' + u + 'g)" opacity=".55"/><rect x="3" y="3" width="194" height="194" rx="14" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>',

    y2k: u => '<defs><linearGradient id="y' + u + 'b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7f8ff"/><stop offset=".55" stop-color="#b3bddb"/><stop offset="1" stop-color="#eef0fb"/></linearGradient>' +
      '<linearGradient id="y' + u + 'c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".42" stop-color="#8a98e8"/><stop offset=".5" stop-color="#262d6e"/><stop offset=".72" stop-color="#9aa6ff"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>' +
      '<rect width="200" height="200" fill="url(#y' + u + 'b)"/><circle cx="20" cy="20" r="70" fill="#ff7ad9" opacity=".28"/><circle cx="190" cy="190" r="80" fill="#35d4ff" opacity=".3"/>' +
      digits('stroke="#161a4a" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"') +
      digits('stroke="url(#y' + u + 'c)" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"') +
      star(176, 24, 15, '#ff3cac') + star(24, 178, 11, '#1cc8ff') + star(182, 112, 7, '#ff3cac'),

    vapor: u => '<defs><linearGradient id="v' + u + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb8e6"/><stop offset=".55" stop-color="#d3b6ff"/><stop offset="1" stop-color="#8fdcff"/></linearGradient>' +
      '<linearGradient id="v' + u + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#ff8fc0"/></linearGradient></defs>' +
      '<rect width="200" height="200" fill="url(#v' + u + 'b)"/><circle cx="100" cy="104" r="78" fill="url(#v' + u + 's)" opacity=".55"/>' +
      '<g stroke="#fff" stroke-opacity=".5" stroke-width="1.5">' + [0, 1, 2, 3, 4, 5, 6].map(i => '<path d="M' + (100 + (i - 3) * 8) + ',176 L' + (100 + (i - 3) * 40) + ',200"/>').join('') + '<path d="M0,184H200M0,193H200"/></g>' +
      digits('stroke="#27e6ff" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"', -4, -1) +
      digits('stroke="#ff4fb8" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"', 4, 3) +
      digits('stroke="#fff" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"') +
      '<rect x="4" y="4" width="192" height="192" rx="12" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>',

    synth: u => '<defs><linearGradient id="s' + u + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14002f"/><stop offset=".62" stop-color="#3b0f72"/><stop offset="1" stop-color="#8a1f95"/></linearGradient>' +
      '<linearGradient id="s' + u + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe66d"/><stop offset="1" stop-color="#ff3d8b"/></linearGradient>' +
      '<linearGradient id="s' + u + 'd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4a8"/><stop offset="1" stop-color="#ff5fb0"/></linearGradient>' +
      '<clipPath id="s' + u + 'c"><circle cx="100" cy="112" r="66"/></clipPath><filter id="s' + u + 'f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2"/></filter></defs>' +
      '<rect width="200" height="200" fill="url(#s' + u + 'b)"/><g clip-path="url(#s' + u + 'c)"><circle cx="100" cy="112" r="66" fill="url(#s' + u + 's)" opacity=".8"/>' +
      [118, 132, 146, 160].map((y, i) => '<rect x="30" y="' + y + '" width="140" height="' + (2.5 + i * 2.2) + '" fill="#2a0a55"/>').join('') + '</g>' +
      '<g stroke="#ff5fb0" stroke-opacity=".55" stroke-width="1.2"><path d="M0,178H200"/>' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => '<path d="M' + (100 + (i - 4) * 10) + ',178 L' + (100 + (i - 4) * 44) + ',200"/>').join('') + '</g>' +
      digits('stroke="#ff2fa0" stroke-width="20" stroke-linejoin="round" filter="url(#s' + u + 'f)" opacity=".8"') +
      digits('stroke="url(#s' + u + 'd)" stroke-width="16" stroke-linejoin="miter" stroke-miterlimit="2.2"') +
      '<rect x="3" y="3" width="194" height="194" rx="12" fill="none" stroke="#ff5fb0" stroke-opacity=".6" stroke-width="1.5"/>',

    scifi: () => '<rect width="200" height="200" fill="#0b0d10"/><g stroke="#2a2f36" stroke-width="1"><path d="M0,100H200M100,0V200"/></g>' +
      digits('stroke="#f1f1ec" stroke-width="16" stroke-linejoin="miter" stroke-miterlimit="2.2"') +
      '<rect x="0" y="97" width="200" height="6" fill="#0b0d10"/><path d="M0,100H200" stroke="#ffd400" stroke-width="2"/>' +
      '<g fill="none" stroke="#ffd400" stroke-width="3"><path d="M8,28V8H28"/><path d="M172,8H192V28"/><path d="M8,172V192H28"/><path d="M192,172V192H172"/></g>' +
      '<g fill="#ffd400"><rect x="186" y="98" width="8" height="4"/><rect x="6" y="98" width="8" height="4"/></g>'
  };

  const svg = style => { const id = known(style), u = ++uid;
    return '<svg class="bdgsvg" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="MSC Unofficial 2026 badge"><clipPath id="k' + u + '"><rect width="200" height="200" rx="16"/></clipPath><g clip-path="url(#k' + u + ')">' + ART[id](u) + '</g></svg>'; };
  const mini = (style, name, px) => '<button type="button" class="bdgm" data-kit="' + known(style) + '" data-name="' + esc(name || '') + '" style="--s:' + (px || 24) + 'px" title="MSC Unofficial 2026 badge" aria-label="MSC Unofficial 2026 badge, look at it">' + svg(style) + '</button>';
  const styleFor = skin => ({ aero:'aero', y2k:'y2k', vapor:'vapor', synth:'synth', scifi:'scifi' }[skin] || 'classic');

  /* the record: grooves, a label with the badge on it, a hole */
  const disc = style => { const u = ++uid; return '<svg viewBox="0 0 200 200" aria-hidden="true"><defs><radialGradient id="d' + u + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2a2a2e"/><stop offset=".3" stop-color="#101012"/><stop offset=".62" stop-color="#1b1b1f"/><stop offset="1" stop-color="#0a0a0b"/></radialGradient>' +
    '<clipPath id="dl' + u + '"><circle cx="100" cy="100" r="30"/></clipPath></defs><circle cx="100" cy="100" r="99" fill="url(#d' + u + ')"/>' +
    [92, 84, 76, 68, 60, 52, 44].map(r => '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="#fff" stroke-opacity=".06"/>').join('') +
    '<path d="M100,100 L100,4 A96,96 0 0 1 178,40Z" fill="#fff" opacity=".05"/><path d="M100,100 L100,196 A96,96 0 0 1 22,160Z" fill="#fff" opacity=".05"/>' +
    '<g clip-path="url(#dl' + u + ')"><g transform="translate(70 70) scale(.3)">' + ART[known(style)](u + 1000) + '</g></g><circle cx="100" cy="100" r="30" fill="none" stroke="#000" stroke-opacity=".5"/><circle cx="100" cy="100" r="3.5" fill="#0a0a0b"/></svg>'; };

  /* ── the kit ── */
  let dlg = null;
  function inspect(o){
    let style = known(o.style), ay = -26, ax = 7;
    if (!dlg){
      dlg = document.createElement('dialog'); dlg.className = 'newsdlg kitdlg'; dlg.setAttribute('aria-labelledby', 'kitnm');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    }
    const name = () => (STYLES.find(s => s.id === style) || STYLES[0]).name;
    dlg.innerHTML = '<div class="kitbody"><div class="kithead"><span class="kitkind">MSC Unofficial 2026</span><h2 id="kitnm"></h2><i class="kitbar" aria-hidden="true"></i></div>' +
      '<div class="kitstage" tabindex="0" role="group" aria-label="The badge. Drag, or use the arrow keys, to turn it."><div class="kitscene"><div class="kitobj"><div class="kitdisc"></div><div class="kitsleeve">' +
        '<div class="kface kfront"></div><div class="kface kback"><b>MSC Unofficial</b><span>2026</span></div><div class="kface kl"></div><div class="kface kr"></div><div class="kface kt"></div><div class="kface kb"></div></div></div></div></div>' +
      '<p class="kitwho"></p>' +
      (o.mine && o.onPick ? '<div class="kitpick" role="group" aria-label="Design">' + STYLES.map(s => '<button type="button" class="kchip" data-s="' + s.id + '" aria-pressed="false">' + esc(s.name) + '</button>').join('') + '</div>' : '') +
      '<div class="kitfoot">' + (o.mine && o.onPick ? '<button type="button" class="btn primary" data-use>Use this design</button>' : '') + '<button type="button" class="btn" data-turn>Reset</button><button type="button" class="btn' + (o.mine && o.onPick ? '' : ' primary') + '" data-close>Close</button></div></div>';
    const q = s => dlg.querySelector(s), obj = q('.kitobj'), stage = q('.kitstage');
    const pose = () => { obj.style.transform = 'rotateX(' + ax + 'deg) rotateY(' + ay + 'deg)'; };
    const paint = () => {
      q('#kitnm').textContent = name(); q('.kfront').innerHTML = svg(style);
      q('.kitdisc').innerHTML = disc(style);
      q('.kitwho').textContent = o.name ? (o.mine ? 'Yours' : 'Issued to ' + o.name) : '';
      dlg.style.setProperty('--kb', ({ classic:'#1244a3', aero:'#2394ff', y2k:'#ff3cac', vapor:'#ff4fb8', synth:'#ff2fa0', scifi:'#ffd400' })[style]);
      dlg.querySelectorAll('.kchip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === style)));
    };
    /* turning it: dragging, or the arrow keys; it stays where it's put */
    let down = null;
    stage.onpointerdown = e => { down = { x:e.clientX, y:e.clientY, ay, ax }; obj.classList.add('turning'); try { stage.setPointerCapture(e.pointerId); } catch {} };
    stage.onpointermove = e => { if (!down) return; ay = down.ay + (e.clientX - down.x) * .6; ax = Math.max(-40, Math.min(40, down.ax - (e.clientY - down.y) * .4)); pose(); };
    const up = () => { down = null; obj.classList.remove('turning'); };
    stage.onpointerup = stage.onpointercancel = up;
    stage.onkeydown = e => { const k = { ArrowLeft:[-12, 0], ArrowRight:[12, 0], ArrowUp:[0, -8], ArrowDown:[0, 8] }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); ay += k[0]; ax = Math.max(-40, Math.min(40, ax + k[1])); pose(); };
    q('[data-turn]').onclick = () => { ay = -26; ax = 7; pose(); };
    q('[data-close]').onclick = () => dlg.close();
    dlg.querySelectorAll('.kchip').forEach(b => b.onclick = () => { style = b.dataset.s; paint(); });
    const use = q('[data-use]'); if (use) use.onclick = async () => { use.disabled = true; try { await o.onPick(style); dlg.close(); } catch (e){ use.disabled = false; q('.kitwho').textContent = 'That didn’t save. Try again.'; } };
    paint(); pose();
    dlg.classList.remove('kitin'); if (!reduced()) requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('kitin'))); else dlg.classList.add('kitin');
    if (!dlg.open) dlg.showModal();
    stage.focus({ preventScroll:true });
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-kit]'); if (!b) return; e.preventDefault(); e.stopPropagation(); inspect({ style:b.dataset.kit, name:b.dataset.name }); }, true);
  return { styles:STYLES, svg, mini, inspect, styleFor };
})();

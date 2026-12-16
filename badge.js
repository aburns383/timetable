/* The 2026 sticker (the owner, 15 December 2026): a small die-cut sticker, one for each of the five most used themes (Plain, Frutiger Evil,
   Glass, Sydney, Coquette) and one for Windows XP (the owner, 16 December), each with its own finish (matte, gel, clear, lenticular, holographic,
   moulded plastic). It's picked once, when the badge is accepted,
   and can't be changed after. Pressing a small one opens it to inspect: it floats, and tilts when it's dragged (or with the arrow keys), and the
   finish answers to the tilt. Nothing moves by itself. Styles are in badge.css, loaded when the first one is drawn.
     BADGE.styles                      [{ id, name, finish }]  (api/prefs.js BADGE_STYLES has the same ids)
     BADGE.sticker(style, px)          the sticker as html (a .stkw)
     BADGE.mini(style, name, px)       a small button holding one, which opens the inspect view; its title says what it is
     BADGE.inspect({ style, name, mine, onPick })   the inspect view. mine + onPick(style): choose which one, before accepting
     BADGE.styleFor(skin)              the one that goes with a theme (what you're offered to start with) */
window.BADGE = (() => {
  const STYLES = [
    { id:'plain', name:'Plain', finish:'Holographic' }, { id:'aero', name:'Frutiger Evil', finish:'Lenticular' }, { id:'glass', name:'Glass', finish:'Clear' },
    { id:'sydney', name:'Sydney', finish:'Paper' }, { id:'coquette', name:'Coquette', finish:'Embroidered' }, { id:'xp', name:'Windows XP', finish:'Glossy plastic' }
  ];
  const known = id => STYLES.some(s => s.id === id) ? id : 'plain';
  const info = id => STYLES.find(s => s.id === known(id));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ver = () => (window.TT && TT.ASSET_V) || '';

  /* the theme's own procedural clouds and grain for Glass (theme.css --glass-a, --glass-b, --bg-img), and a paper's grain for Sydney */
  const GA = "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27240%27%20height%3D%27240%27%20viewBox%3D%270%200%20240%20240%27%3E%3Cfilter%20id%3D%27f%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0052%200.0062%27%20numOctaves%3D%272%27%20seed%3D%277%27%20result%3D%27n0%27%2F%3E%3CfeColorMatrix%20in%3D%27n0%27%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.78%200%200%200%200%200.7%200%200%200%200%201%204.4%200%200%200%20-2.0%27%20result%3D%27c0%27%2F%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0062%200.0052%27%20numOctaves%3D%272%27%20seed%3D%2719%27%20result%3D%27n1%27%2F%3E%3CfeColorMatrix%20in%3D%27n1%27%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.6%200%200%200%200%200.95%200%200%200%200%200.85%204.4%200%200%200%20-2.0%27%20result%3D%27c1%27%2F%3E%3CfeMerge%20result%3D%27m%27%3E%3CfeMergeNode%20in%3D%27c0%27%2F%3E%3CfeMergeNode%20in%3D%27c1%27%2F%3E%3C%2FfeMerge%3E%3CfeGaussianBlur%20in%3D%27m%27%20stdDeviation%3D%277%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncA%20type%3D%27table%27%20tableValues%3D%270%200.95%27%2F%3E%3C%2FfeComponentTransfer%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url(%23f)%27%2F%3E%3C%2Fsvg%3E\")", GB = "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%27240%27%20height%3D%27240%27%20viewBox%3D%270%200%20240%20240%27%3E%3Cfilter%20id%3D%27f%27%20x%3D%270%27%20y%3D%270%27%20width%3D%27100%25%27%20height%3D%27100%25%27%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0058%200.0058%27%20numOctaves%3D%272%27%20seed%3D%2731%27%20result%3D%27n0%27%2F%3E%3CfeColorMatrix%20in%3D%27n0%27%20type%3D%27matrix%27%20values%3D%270%200%200%200%201%200%200%200%200%200.7%200%200%200%200%200.84%204.4%200%200%200%20-2.0%27%20result%3D%27c0%27%2F%3E%3CfeTurbulence%20type%3D%27fractalNoise%27%20baseFrequency%3D%270.0068%200.0058%27%20numOctaves%3D%272%27%20seed%3D%2743%27%20result%3D%27n1%27%2F%3E%3CfeColorMatrix%20in%3D%27n1%27%20type%3D%27matrix%27%20values%3D%270%200%200%200%200.62%200%200%200%200%200.82%200%200%200%200%201%204.4%200%200%200%20-2.0%27%20result%3D%27c1%27%2F%3E%3CfeMerge%20result%3D%27m%27%3E%3CfeMergeNode%20in%3D%27c0%27%2F%3E%3CfeMergeNode%20in%3D%27c1%27%2F%3E%3C%2FfeMerge%3E%3CfeGaussianBlur%20in%3D%27m%27%20stdDeviation%3D%277%27%2F%3E%3CfeComponentTransfer%3E%3CfeFuncA%20type%3D%27table%27%20tableValues%3D%270%200.95%27%2F%3E%3C%2FfeComponentTransfer%3E%3C%2Ffilter%3E%3Crect%20width%3D%27100%25%27%20height%3D%27100%25%27%20filter%3D%27url(%23f)%27%2F%3E%3C%2Fsvg%3E\")", GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23g%29'/%3E%3C/svg%3E\")", PAPER = "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'160'%20height%3D'160'%3E%3Cfilter%20id%3D'p'%3E%3CfeTurbulence%20type%3D'fractalNoise'%20baseFrequency%3D'.8'%20numOctaves%3D'3'%20stitchTiles%3D'stitch'%2F%3E%3CfeColorMatrix%20values%3D'0%200%200%200%20.46%200%200%200%200%20.4%200%200%200%200%20.34%200%200%200%20.75%20-.18'%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D'100%25'%20height%3D'100%25'%20filter%3D'url(%23p)'%2F%3E%3C%2Fsvg%3E\")";
  /* what it needs: its styles, the three typefaces the themes use for it (just the digits), and the scallop for Coquette's edge */
  let ready = false;
  function ensure(){
    if (ready || !document.head) return; ready = true;
    const link = (href, extra) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; if (extra) l.dataset.badge = extra; document.head.appendChild(l); };
    link('badge.css?v=' + ver());
    const st = document.createElement('style'); st.textContent = ':root{--stk-glyph:url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path transform="translate(100 100) scale(1.12 1) translate(-100 -100)" d="' + GLYPHS + '"/></svg>') + '")'
      + ';--stk-ga:' + GA + ';--stk-gb:' + GB + ';--stk-grain:' + GRAIN + ';--stk-paper:' + PAPER + '}'; document.head.appendChild(st);
    link('https://fonts.googleapis.com/css2?family=Unbounded:wght@800&family=Space+Grotesk:wght@700&family=Playfair+Display:ital,wght@1,700&family=Hind:wght@600&text=2026&display=swap');
    const n = 6, m = 1 / (2 * n + 2), r = m; let d = 'M' + m + ',' + m;
    for (let i = 1; i <= n; i++) d += 'A' + r + ',' + r + ' 0 0 1 ' + (m + 2 * r * i) + ',' + m;
    for (let i = 1; i <= n; i++) d += 'A' + r + ',' + r + ' 0 0 1 ' + (1 - m) + ',' + (m + 2 * r * i);
    for (let i = 1; i <= n; i++) d += 'A' + r + ',' + r + ' 0 0 1 ' + (1 - m - 2 * r * i) + ',' + (1 - m);
    for (let i = 1; i <= n; i++) d += 'A' + r + ',' + r + ' 0 0 1 ' + m + ',' + (1 - m - 2 * r * i);
    const s = document.createElement('div'); s.setAttribute('aria-hidden', 'true'); s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    s.innerHTML = '<svg width="0" height="0"><clipPath id="stk-scal" clipPathUnits="objectBoundingBox"><path d="' + d + 'Z"/></clipPath></svg>';
    document.body.appendChild(s);
  }

  /* Plain is the logo itself: the blue square, the heavy italic digits stacked 20 over 26 (the outlines of the logo's own typeface, Franklin Gothic Heavy Italic) */
  const GLYPHS = 'M94.4 76.1 91.5 93.4H37L39.9 76.1Q49.5 70.8 60.9 62.8Q72.2 54.8 75.5 50.5Q78.8 46.1 78.8 42.9Q78.8 39.8 76.8 38Q74.8 36.2 71.9 36.2Q64 36.2 60.5 48.3L44.4 41.9Q52.5 19.2 73.7 19.2Q84.7 19.2 92 25.5Q99.2 31.8 99.2 41.7Q99.2 51 93.1 58.5Q86.9 66 65 76.1Z M128.6 95Q120.8 95 115.6 91.5Q110.4 88 107.1 81Q103.7 74.1 103.7 64.3Q103.7 45.8 112.6 32.4Q121.6 19 136 19Q147.5 19 154.3 27.6Q161 36.2 161 50.4Q161 67.4 152.4 81.2Q143.8 95 128.6 95ZM129.3 79.6Q133.1 79.6 135.6 75.6Q138.2 71.5 140 60.7Q141.8 49.9 141.8 43.6Q141.8 34.4 135.2 34.4Q131.1 34.4 128.9 38.3Q126.6 42.3 124.7 53.7Q122.8 65.1 122.8 69.6Q122.8 79.6 129.3 79.6Z M94.4 162.1 91.5 179.4H37L39.9 162.1Q49.5 156.8 60.9 148.8Q72.2 140.8 75.5 136.5Q78.8 132.1 78.8 128.9Q78.8 125.8 76.8 124Q74.8 122.2 71.9 122.2Q64 122.2 60.5 134.3L44.4 127.9Q52.5 105.2 73.7 105.2Q84.7 105.2 92 111.5Q99.2 117.8 99.2 127.7Q99.2 137 93.1 144.5Q86.9 152 65 162.1Z M163.4 124.8 145.8 128Q145.3 125.1 143.1 122.9Q140.8 120.7 137.5 120.7Q131.1 120.7 128 128.8Q124.9 136.9 124.7 141.5Q130.4 133.1 140.2 133.1Q148.2 133.1 154 138.7Q159.8 144.2 159.8 153.6Q159.8 164.5 152 172.5Q144.1 180.6 130.9 180.6Q117.8 180.6 110.8 172.4Q103.9 164.2 103.9 150.5Q103.9 133.3 112.9 119.3Q121.8 105.3 138.7 105.3Q148.5 105.3 155.2 110.6Q161.9 115.9 163.4 124.8ZM131.4 165.9Q135.2 165.9 137.6 162.9Q140 160 140 156.6Q140 152.2 137.6 150.1Q135.2 147.9 132.2 147.9Q128.7 147.9 126.1 150.7Q123.4 153.5 123.4 157.6Q123.4 161.7 126 163.8Q128.5 165.9 131.4 165.9Z';
  const PLAIN = '<svg viewBox="0 0 200 200" aria-hidden="true"><rect width="200" height="200" fill="#1244a3"/><path fill="#e6ecfb" transform="translate(100 100) scale(1.12 1) translate(-100 -100)" d="' + GLYPHS + '"/></svg>';
  const stack = '<span class="stk-n"><b>20</b><b>26</b></span>';
  /* Frutiger Evil's fire: the theme's own photograph of flames (cut out; images/badge/flames.webp), in three frames of it (low, tall and mirrored, tallest
     and brighter) that flip as the sticker is tilted, the way a lenticular does, each leaning against the tilt by a different amount */
  const FIRE = '<span class="stk-fire" aria-hidden="true"><i class="fr a"></i><i class="fr b"></i><i class="fr c"></i></span>';
  /* Windows XP: a little window, Luna's blue title bar and red close button over a cream body, the year in Trebuchet Bold (its outlines, so it's the same
     on a phone without the font): on one line, or stacked for the small ones beside a name. Each digit is drawn three times for the moulding: shade, light, face. */
  const XPD = (cls, box, d) => '<svg class="' + cls + '" viewBox="' + box + '" aria-hidden="true"><path class="sh" d="' + d + '"/><path class="hi" d="' + d + '"/><path class="fc" d="' + d + '"/></svg>';
  const XP = '<span class="stk-in"><span class="xp-bar"><i class="xp-x"></i></span><span class="xp-body">' + XPD('l', '4 62 192 76', 'M16.1 128.2V125.3L33.9 99.1Q39.3 91.2 39.3 85.9Q39.3 79.5 31.6 79.5Q25.8 79.5 22.2 85.7L15.5 80.4Q17.5 76.3 21.8 73.7Q26.1 71 31.3 71Q39.9 71 44.8 74.9Q49.6 78.9 49.6 85.9Q49.6 92.3 43.4 101.8L31.9 119.4H53V128.2ZM57.6 98.4Q57.6 86.9 63.2 78.9Q68.8 71 78.2 71Q97.9 71 97.9 99.6Q97.9 113 92.6 121Q87.3 129 77.7 129Q67.4 129 62.5 121.6Q57.6 114.3 57.6 98.4ZM67.9 99.1Q67.9 110.3 70.1 115.6Q72.3 120.9 77.4 120.9Q82.9 120.9 85.2 116.2Q87.5 111.4 87.5 99.1Q87.5 87.7 85.3 83.4Q83.1 79.1 78 79.1Q67.9 79.1 67.9 99.1ZM105.2 128.2V125.3L123 99.1Q128.3 91.2 128.3 85.9Q128.3 79.5 120.7 79.5Q114.9 79.5 111.3 85.7L104.6 80.4Q106.6 76.3 110.8 73.7Q115.1 71 120.3 71Q128.9 71 133.8 74.9Q138.7 78.9 138.7 85.9Q138.7 92.3 132.4 101.8L120.9 119.4H142V128.2ZM172.9 70.9 178.2 76.5Q172.5 79.5 167.8 84.4Q163.1 89.2 161.4 94Q165.4 92.2 168.3 92.2Q176.2 92.2 181.1 97.1Q185.9 102.1 185.9 110.5Q185.9 118.8 180.9 123.9Q176 129 168.5 129Q148.8 129 148.8 104.5Q148.8 94.2 156.4 83.6Q164 73.1 172.9 70.9ZM159.2 110.3Q159.2 120.5 167.9 120.5Q171.5 120.5 173.6 118Q175.7 115.4 175.7 110.8Q175.7 106.2 173.5 103.4Q171.3 100.7 167.8 100.7Q159.2 100.7 159.2 110.3Z') + XPD('s', '46 26 108 148', 'M59.1 91.2V88.2L77.5 61.1Q83 52.9 83 47.4Q83 40.8 75.1 40.8Q69.1 40.8 65.4 47.2L58.5 41.7Q60.5 37.5 65 34.8Q69.4 32 74.7 32Q83.7 32 88.7 36.1Q93.8 40.1 93.8 47.4Q93.8 54 87.3 63.9L75.4 82H97.2V91.2ZM102.4 60.4Q102.4 48.4 108.2 40.2Q114 32 123.7 32Q144 32 144 61.6Q144 75.5 138.6 83.7Q133.1 92 123.2 92Q112.5 92 107.5 84.4Q102.4 76.8 102.4 60.4ZM113.1 61.1Q113.1 72.7 115.4 78.2Q117.6 83.7 122.9 83.7Q128.6 83.7 130.9 78.7Q133.3 73.8 133.3 61.1Q133.3 49.3 131 44.8Q128.7 40.3 123.5 40.3Q113.1 40.3 113.1 61.1ZM59.1 167.2V164.2L77.5 137.1Q83 128.9 83 123.4Q83 116.8 75.1 116.8Q69.1 116.8 65.4 123.2L58.5 117.7Q60.5 113.5 65 110.8Q69.4 108 74.7 108Q83.7 108 88.7 112.1Q93.8 116.1 93.8 123.4Q93.8 130 87.3 139.9L75.4 158H97.2V167.2ZM129.6 107.9 135.1 113.7Q129.1 116.8 124.3 121.8Q119.5 126.9 117.6 131.8Q121.8 129.9 124.8 129.9Q133 129.9 138 135Q143 140.1 143 148.8Q143 157.4 137.9 162.7Q132.8 168 125 168Q104.6 168 104.6 142.6Q104.6 132 112.5 121.1Q120.3 110.2 129.6 107.9ZM115.4 148.6Q115.4 159.2 124.4 159.2Q128.1 159.2 130.3 156.6Q132.4 153.9 132.4 149.2Q132.4 144.4 130.2 141.5Q127.9 138.7 124.3 138.7Q115.4 138.7 115.4 148.6Z') + '</span></span>';
  const BODY = {
    xp: XP,
    plain: '<span class="stk-in">' + PLAIN + '<i class="stk-holo"></i></span>',
    aero: '<span class="stk-in">' + FIRE + stack + '</span>',
    glass: '<span class="stk-in"><i class="stk-gl a"></i><i class="stk-gl b"></i>' + stack + '</span>',
    sydney: '<span class="stk-in"><b class="stk-yr">2026</b></span>',
    coquette: '<span class="stk-emb" aria-hidden="true"><i class="e c"></i><i class="e l"></i><i class="e r"></i></span>'
  };
  const sticker = (style, px) => { ensure(); const id = known(style);
    return '<span class="stkw"' + (px ? ' style="--s:' + px + 'px"' : '') + '><span class="stk stk-' + id + '">' + BODY[id] + '<i class="stk-fx"></i></span></span>'; };
  const label = style => { const i = info(style); return 'MSC Unofficial 2026 badge: ' + i.name + ', ' + i.finish.toLowerCase(); };
  const mini = (style, name, px) => '<button type="button" class="bdgm" data-kit="' + known(style) + '" data-name="' + esc(name || '') + '" style="--s:' + (px || 20) + 'px" title="' + esc(label(style)) + '" aria-label="' + esc(label(style) + ', inspect') + '">' + sticker(style) + '</button>';
  const styleFor = skin => ({ plain:'plain', aero:'aero', glass:'glass', sydney:'sydney', coquette:'coquette', xp:'xp' }[skin] || 'plain');

  /* ── the inspect view ── */
  let dlg = null;
  function inspect(o){
    ensure();
    let style = known(o.style), ay = -14, ax = 6;
    const pick = !!(o.mine && o.onPick);
    if (!dlg){
      dlg = document.createElement('dialog'); dlg.className = 'newsdlg kitdlg'; dlg.setAttribute('aria-labelledby', 'kitnm');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    }
    dlg.innerHTML = '<div class="kitbody"><div class="kithead"><span class="kitkind">MSC Unofficial 2026</span><h2 id="kitnm"></h2><p class="kitfin"></p></div>' +
      '<div class="kitstage" tabindex="0" role="group" aria-label="The sticker. Drag, or use the arrow keys, to tilt it."><div class="kitsh amb"><span class="kitshs"></span></div><div class="kitsh hard"><span class="kitshs"></span></div><div class="kitsh soft"><span class="kitshs"></span></div><div class="kitobj"><span class="kitst"></span></div></div>' +
      '<p class="kitwho"></p>' +
      (pick ? '<div class="kitpick" role="group" aria-label="The designs">' + STYLES.map(s => '<button type="button" class="kthumb" data-s="' + s.id + '" aria-pressed="false" aria-label="' + esc(s.name) + '" title="' + esc(s.name) + '">' + sticker(s.id, 40) + '</button>').join('') + '</div>' : '') +
      '<div class="kitfoot">' + (pick ? '<button type="button" class="btn primary" data-use>Use this one</button>' : '') + '<button type="button" class="btn" data-turn>Reset</button><button type="button" class="btn' + (pick ? '' : ' primary') + '" data-close>Close</button></div></div>';
    const q = s => dlg.querySelector(s), obj = q('.kitobj'), stage = q('.kitstage');
    const pose = () => {
      const rot = 'perspective(900px) rotateX(' + ax + 'deg) rotateY(' + ay + 'deg)'; obj.style.transform = rot;
      /* It hangs off the panel, lit from above left, and its shadow is what the light leaves of it on the panel: the sticker's outline, every point of it
         thrown down and to the right by as much as it stands out from the panel. So the shadow is the sticker's own shape, turns with it (the edge turned
         away from you is nearer the panel, so it's thrown less) and moves as it's tilted.
         A real shadow is sharp where the thing is close to the panel and soft where it's far, so there are two of it, one crisp and one soft, faded into one another
         along the way the sticker stands out (the near edge crisp, the far edge soft; evenly mixed when it hangs flat), and a faint wide one right under it where the
         light can't get. */
      const D = Math.PI / 180, cy = Math.cos(ay * D), sy = Math.sin(ay * D), cx = Math.cos(ax * D), sx = Math.sin(ax * D), Lx = .3, Ly = .4;
      const out = [-sy * cx, sx], m = Math.min(1, Math.hypot(out[0], out[1]) * 3.4), ang = Math.atan2(out[0], -out[1]) / D;      // (which way, in its own plane, it stands further out; and how much it matters)
      dlg.querySelectorAll('.kitsh').forEach(s => { const h = s.classList.contains('amb') ? 10 : 52, near = s.classList.contains('hard') ? .5 + .5 * m : .5 - .5 * m;
        s.style.transform = 'matrix(' + [cy - sy * cx * Lx, sy * sx - sy * cx * Ly, sx * Lx, cx + sx * Ly, h * Lx, h * Ly].map(n => n.toFixed(4)).join(',') + ')';
        s.style.setProperty('--ang', ang.toFixed(1) + 'deg'); s.style.setProperty('--na', near.toFixed(3)); s.style.setProperty('--fa', (1 - near).toFixed(3)); });
      const st = q('.kitst .stk'); if (st){ st.style.setProperty('--tx', clamp(ay / 30, -1, 1).toFixed(3)); st.style.setProperty('--ty', clamp(ax / 24, -1, 1).toFixed(3)); }
    };
    const paint = () => {
      const i = info(style); q('#kitnm').textContent = i.name; q('.kitfin').textContent = i.finish;
      q('.kitst').innerHTML = sticker(style, 210); dlg.querySelectorAll('.kitshs').forEach(e => e.innerHTML = sticker(style, 210));
      q('.kitwho').textContent = pick ? 'You can\u2019t change it after you accept.' : o.mine ? 'Yours' : o.name ? 'Issued to ' + o.name : '';
      dlg.querySelectorAll('.kthumb').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.s === style)); b.classList.toggle('on', b.dataset.s === style); });
      pose();
    };
    /* tilting it: dragging, or the arrow keys; it stays where it's put */
    let down = null, kt = 0;
    stage.onpointerdown = e => { down = { x:e.clientX, y:e.clientY, ay, ax }; obj.classList.add('turning'); stage.classList.add('turn'); try { stage.setPointerCapture(e.pointerId); } catch {} };
    stage.onpointermove = e => { if (!down) return; ay = clamp(down.ay + (e.clientX - down.x) * .35, -38, 38); ax = clamp(down.ax - (e.clientY - down.y) * .3, -28, 28); pose(); };
    const up = () => { down = null; obj.classList.remove('turning'); stage.classList.remove('turn'); };
    stage.onpointerup = stage.onpointercancel = up;
    stage.onkeydown = e => { const k = { ArrowLeft:[-6, 0], ArrowRight:[6, 0], ArrowUp:[0, 5], ArrowDown:[0, -5] }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); ay = clamp(ay + k[0], -38, 38); ax = clamp(ax + k[1], -28, 28); pose(); obj.classList.add('turning'); stage.classList.add('turn'); clearTimeout(kt); kt = setTimeout(() => { obj.classList.remove('turning'); stage.classList.remove('turn'); }, 450); };
    q('[data-turn]').onclick = () => { ay = -14; ax = 6; pose(); };
    q('[data-close]').onclick = () => dlg.close();
    dlg.querySelectorAll('.kthumb').forEach(b => b.onclick = () => { style = b.dataset.s; paint(); });
    const use = q('[data-use]'); if (use) use.onclick = async () => { use.disabled = true; try { await o.onPick(style); dlg.close(); } catch (e){ use.disabled = false; q('.kitwho').textContent = 'That didn\u2019t save. Try again.'; } };
    paint();
    if (!dlg.open) dlg.showModal();
    stage.focus({ preventScroll:true });
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-kit]'); if (!b) return; e.preventDefault(); e.stopPropagation(); inspect({ style:b.dataset.kit, name:b.dataset.name }); }, true);
  return { styles:STYLES, sticker, mini, inspect, styleFor };
})();
